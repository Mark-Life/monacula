// The questions of a screen reader, in the protocol AT-SPI2. What needs the text goes to the app.
#include "reader.h"
#include <errno.h>
#include <string.h>

#define AT "org.a11y.atspi."
enum { SCREEN, WINDOW, PARENT, ACTIVATE = 17, PRESS = 1, FOCUS = 2 };

static bool is(const char *a, const char *b) { return a && !strcmp(a, b); }

static void refuse(BusMessage *m) {
    if (!bus->message_get_no_reply(m)) send_out(bus->message_new_error(m, "org.freedesktop.DBus.Error.Failed", "not here"));
}

// Where a place is, in pixels: on the screen or in the window.
static void box_of(Place p, const float in[4], uint32_t from, int32_t out[4]) {
    float at[3] = { 0, 0, 1 };
    hooks.where(p.win->host, p.win->w, at);
    const Node *up = p.node && p.node->parent ? node_of(p.win, p.node->parent) : NULL;
    float x = in[0], y = in[1];
    if (from == PARENT && up) x -= up->x, y -= up->y;
    out[0] = (int32_t)(x * at[2] + (from == SCREEN ? at[0] : 0));
    out[1] = (int32_t)(y * at[2] + (from == SCREEN ? at[1] : 0));
    out[2] = (int32_t)(in[2] * at[2] + 0.5f);
    out[3] = (int32_t)(in[3] * at[2] + 0.5f);
}
static void whole_box(Place p, uint32_t from, int32_t out[4]) {
    const Node *n = p.node;
    box_of(p, n ? (float[4]){ n->x, n->y, n->w, n->h } : (float[4]){ 0, 0, p.win->w, p.win->h }, from, out);
}
// The other way, for a point.
static void point_of(Place p, int32_t x, int32_t y, uint32_t from, double out[2]) {
    float at[3] = { 0, 0, 1 };
    hooks.where(p.win->host, p.win->w, at);
    out[0] = (x - (from == SCREEN ? at[0] : 0)) / at[2];
    out[1] = (y - (from == SCREEN ? at[1] : 0)) / at[2];
}

static Place parent_of(Place p) {
    if (p.node) return (Place){ .win = p.win, .node = node_of(p.win, p.node->parent) };
    return (Place){ .root = p.win != NULL };
}

// Child `n` of a place, or nothing. With `count` how many there are.
static Place child_of(Place p, int32_t n, int32_t *count) {
    int32_t k = 0;
    Place out = { 0 };
    if (p.root) {
        k = (int32_t)win_count;
        if (n >= 0 && n < k) out.win = &wins[n];
    } else for (size_t i = 0; i < p.win->count; i++) if (p.win->nodes[i].parent == (p.node ? p.node->id : 0) && k++ == n) out = (Place){ .win = p.win, .node = &p.win->nodes[i] };
    if (count) *count = k;
    return out;
}

static int32_t index_of(Place p) {
    if (p.root) return 0;
    if (!p.node) return (int32_t)(p.win - wins);
    int32_t at = 0;
    for (const Node *n = p.win->nodes; n < p.node; n++) at += n->parent == p.node->parent;
    return at;
}

static bool holds(const int32_t b[4], int32_t x, int32_t y) { return x >= b[0] && y >= b[1] && x < b[0] + b[2] && y < b[1] + b[3]; }

// The last and deepest node at a point.
static Place at_point(Place p, int32_t x, int32_t y, uint32_t from) {
    Place out = { 0 };
    int32_t b[4];
    whole_box(p, from, b);
    if (holds(b, x, y)) out = p;
    for (size_t i = 0; i < p.win->count; i++) {
        Place q = { .win = p.win, .node = &p.win->nodes[i] };
        bool below = !p.node;
        for (const Node *n = q.node; n && !below; n = node_of(p.win, n->parent)) below = n == p.node;
        whole_box(q, from, b);
        if (below && holds(b, x, y)) out = q;
    }
    return out;
}

static bool act(Place p, uint64_t how) { return p.node && hooks.act(p.win->host, ACTIVATE, how, (int64_t)(p.node->id & 0xffffffffu), (int64_t)(p.node->id >> 32)); }

typedef struct { BusMessage *m, *r; BusIter it; } Reply;
static Reply reply(BusMessage *m) {
    Reply r = { .m = m, .r = bus->message_new_method_return(m) };
    bus->message_iter_init_append(r.r, &r.it);
    return r;
}
static void send_reply(Reply *r) { if (bus->message_get_no_reply(r->m)) bus->message_unref(r->r); else send_out(r->r); }

static void say_ints(BusMessage *m, int n, const int32_t *all) { Reply r = reply(m); for (int i = 0; i < n; i++) put_int(&r.it, all[i]); send_reply(&r); }
static void say_int(BusMessage *m, int32_t n) { say_ints(m, 1, &n); }
static void say_uint(BusMessage *m, uint32_t n) { Reply r = reply(m); bus->message_iter_append_basic(&r.it, UINT, &n); send_reply(&r); }
static void say_bool(BusMessage *m, uint32_t yes) { Reply r = reply(m); bus->message_iter_append_basic(&r.it, BOOL, &yes); send_reply(&r); }
static void say_text(BusMessage *m, const char *s) { Reply r = reply(m); put_text(&r.it, s); send_reply(&r); }
static void say_place(BusMessage *m, Place p) { Reply r = reply(m); put_ref(&r.it, p); send_reply(&r); }
static void say_empty(BusMessage *m, const char *holds) {
    Reply r = reply(m);
    BusIter in;
    bus->message_iter_open_container(&r.it, ARRAY, holds, &in);
    bus->message_iter_close_container(&r.it, &in);
    send_reply(&r);
}

static const char *name_of(Place p) {
    if (p.root) return program_invocation_short_name;
    return p.node ? p.node->name : p.win->title;
}

// The names of what a place can do, at most six.
static int faces_of(Place p, const char *into[6]) {
    int n = 0;
    into[n++] = AT "Accessible";
    if (p.root) into[n++] = AT "Application"; else into[n++] = AT "Component";
    if (is_pressed_by(p.node)) into[n++] = AT "Action";
    if (doc_of(p.win, p.node)) into[n++] = AT "Text";
    return n;
}

static void accessible(BusMessage *m, Place p, const char *what) {
    int32_t n = 0;
    const char *name;
    if (is(what, "GetChildAtIndex")) { bus->message_get_args(m, NULL, INT, &n, END); say_place(m, child_of(p, n, NULL)); }
    else if (is(what, "GetIndexInParent")) say_int(m, index_of(p));
    else if (is(what, "GetRole")) say_uint(m, role_of(p, &name));
    else if (is(what, "GetRoleName") || is(what, "GetLocalizedRoleName")) { role_of(p, &name); say_text(m, name); }
    else if (is(what, "GetApplication")) say_place(m, (Place){ .root = true });
    else if (is(what, "GetRelationSet")) say_empty(m, "(ua(so))");
    else if (is(what, "GetAttributes")) say_empty(m, "{ss}");
    else if (is(what, "GetChildren")) {
        Reply r = reply(m);
        BusIter in;
        child_of(p, -1, &n);
        bus->message_iter_open_container(&r.it, ARRAY, "(so)", &in);
        for (int32_t i = 0; i < n; i++) put_ref(&in, child_of(p, i, NULL));
        bus->message_iter_close_container(&r.it, &in);
        send_reply(&r);
    } else if (is(what, "GetState")) {
        uint32_t bits[2] = { 0, 0 };
        if (!p.root) states_of(p, bits);
        Reply r = reply(m);
        BusIter in;
        bus->message_iter_open_container(&r.it, ARRAY, "u", &in);
        for (int i = 0; i < 2; i++) bus->message_iter_append_basic(&in, UINT, &bits[i]);
        bus->message_iter_close_container(&r.it, &in);
        send_reply(&r);
    } else if (is(what, "GetInterfaces")) {
        const char *all[6];
        n = faces_of(p, all);
        Reply r = reply(m);
        BusIter in;
        bus->message_iter_open_container(&r.it, ARRAY, "s", &in);
        for (int32_t i = 0; i < n; i++) put_text(&in, all[i]);
        bus->message_iter_close_container(&r.it, &in);
        send_reply(&r);
    } else refuse(m);
}

static void component(BusMessage *m, Place p, const char *what) {
    int32_t x = 0, y = 0, b[4];
    uint32_t from = 0;
    if (p.root) { refuse(m); return; }
    if (is(what, "GetExtents")) {
        bus->message_get_args(m, NULL, UINT, &from, END);
        whole_box(p, from, b);
        Reply r = reply(m);
        BusIter in;
        bus->message_iter_open_container(&r.it, STRUCT, NULL, &in);
        for (int i = 0; i < 4; i++) put_int(&in, b[i]);
        bus->message_iter_close_container(&r.it, &in);
        send_reply(&r);
    } else if (is(what, "GetPosition")) { bus->message_get_args(m, NULL, UINT, &from, END); whole_box(p, from, b); say_ints(m, 2, b); }
    else if (is(what, "GetSize")) { whole_box(p, WINDOW, b); say_ints(m, 2, b + 2); }
    else if (is(what, "Contains") || is(what, "GetAccessibleAtPoint")) {
        bus->message_get_args(m, NULL, INT, &x, INT, &y, UINT, &from, END);
        whole_box(p, from, b);
        if (what[0] == 'C') say_bool(m, holds(b, x, y)); else say_place(m, at_point(p, x, y, from));
    } else if (is(what, "GetLayer")) say_uint(m, p.node ? 3 : 7);
    else if (is(what, "GetMDIZOrder")) { Reply r = reply(m); int16_t none = -1; bus->message_iter_append_basic(&r.it, SHORT, &none); send_reply(&r); }
    else if (is(what, "GetAlpha")) { Reply r = reply(m); double all = 1; bus->message_iter_append_basic(&r.it, DOUBLE, &all); send_reply(&r); }
    else if (is(what, "GrabFocus")) say_bool(m, act(p, FOCUS));
    else refuse(m);
}

static void action(BusMessage *m, Place p, const char *what) {
    if (!is_pressed_by(p.node)) refuse(m);
    else if (is(what, "DoAction")) say_bool(m, act(p, PRESS));
    else if (is(what, "GetName") || is(what, "GetLocalizedName")) say_text(m, "click");
    else if (is(what, "GetDescription") || is(what, "GetKeyBinding")) say_text(m, "");
    else if (is(what, "GetActions")) {
        Reply r = reply(m);
        BusIter in, one;
        bus->message_iter_open_container(&r.it, ARRAY, "(sss)", &in);
        bus->message_iter_open_container(&in, STRUCT, NULL, &one);
        put_text(&one, "click"), put_text(&one, ""), put_text(&one, "");
        bus->message_iter_close_container(&in, &one);
        bus->message_iter_close_container(&r.it, &in);
        send_reply(&r);
    } else refuse(m);
}

// The properties. Writes a variant.
static bool property(BusIter *it, Place p, const char *of, const char *what) {
    BusIter in;
    const char *s = NULL;
    int32_t n = 0;
    const Doc *d = doc_of(p.win, p.node);
    if (is(of, AT "Accessible")) {
        if (is(what, "Parent")) {
            bus->message_iter_open_container(it, VARIANT, "(so)", &in);
            if (p.root) put_none(&in); else put_ref(&in, parent_of(p));
            bus->message_iter_close_container(it, &in);
            return true;
        }
        if (is(what, "Name")) s = name_of(p);
        else if (is(what, "Description")) s = p.node && !d ? p.node->value : "";
        else if (is(what, "Locale") || is(what, "AccessibleId") || is(what, "HelpText")) s = "";
        else if (is(what, "ChildCount")) child_of(p, -1, &n);
        else return false;
    } else if (is(of, AT "Application") && p.root) {
        if (is(what, "ToolkitName")) s = "monacula";
        else if (is(what, "Version") || is(what, "ToolkitVersion")) s = "0.1";
        else if (is(what, "AtspiVersion")) s = "2.1";
        else if (!is(what, "Id")) return false;
    } else if (is(of, AT "Action") && is_pressed_by(p.node) && is(what, "NActions")) n = 1;
    else if (is(of, AT "Text") && d && is(what, "CharacterCount")) n = d->len;
    else if (is(of, AT "Text") && d && is(what, "CaretOffset")) n = d->caret;
    else if (is(what, "version")) { bus->message_iter_open_container(it, VARIANT, "u", &in); bus->message_iter_append_basic(&in, UINT, &(uint32_t){ 1 }); bus->message_iter_close_container(it, &in); return true; }
    else return false;
    bus->message_iter_open_container(it, VARIANT, s ? "s" : "i", &in);
    if (s) put_text(&in, s); else put_int(&in, n);
    bus->message_iter_close_container(it, &in);
    return true;
}

static void properties(BusMessage *m, Place p, const char *what) {
    static const char *const ALL[] = { "Name", "Description", "Parent", "ChildCount", "Locale", "AccessibleId", "HelpText", "ToolkitName", "Version", "ToolkitVersion", "AtspiVersion", "Id", "NActions", "CharacterCount", "CaretOffset", "version" };
    const char *of = NULL, *name = NULL;
    if (is(what, "Get") && bus->message_get_args(m, NULL, STRING, &of, STRING, &name, END)) {
        Reply r = reply(m);
        if (property(&r.it, p, of, name)) { send_reply(&r); return; }
        bus->message_unref(r.r);
        refuse(m);
    } else if (is(what, "GetAll") && bus->message_get_args(m, NULL, STRING, &of, END)) {
        Reply r = reply(m);
        BusIter in, one;
        bus->message_iter_open_container(&r.it, ARRAY, "{sv}", &in);
        for (size_t i = 0; i < sizeof ALL / sizeof *ALL; i++) {
            // Asked twice: an entry that was begun cannot be taken back.
            BusMessage *try = bus->message_new_method_return(m);
            BusIter t;
            bus->message_iter_init_append(try, &t);
            bool there = property(&t, p, of, ALL[i]);
            bus->message_unref(try);
            if (!there) continue;
            bus->message_iter_open_container(&in, ENTRY, NULL, &one);
            put_text(&one, ALL[i]);
            property(&one, p, of, ALL[i]);
            bus->message_iter_close_container(&in, &one);
        }
        bus->message_iter_close_container(&r.it, &in);
        send_reply(&r);
    } else if (is(what, "Set")) { Reply r = reply(m); send_reply(&r); } // the registry gives us a number that nobody needs
    else refuse(m);
}

static void spans(BusMessage *m, int32_t len) {
    Reply r = reply(m);
    BusIter in;
    bus->message_iter_open_container(&r.it, ARRAY, "{ss}", &in);
    bus->message_iter_close_container(&r.it, &in);
    put_int(&r.it, 0);
    put_int(&r.it, len);
    send_reply(&r);
}

static bool text(BusMessage *m, Place p, const char *what, Question *q) {
    const Doc *d = doc_of(p.win, p.node);
    int32_t a = 0, b = 0, c = 0;
    uint32_t kind = 0;
    if (!d) { refuse(m); return false; }
#define IN(x) ((x) < 0 || (x) > d->len ? d->len : (x))
    if (is(what, "GetNSelections")) say_int(m, d->from < d->to);
    else if (is(what, "GetSelection")) say_ints(m, 2, (int32_t[2]){ d->from < d->to ? d->from : 0, d->from < d->to ? d->to : 0 });
    else if (is(what, "GetDefaultAttributes") || is(what, "GetDefaultAttributeSet")) say_empty(m, "{ss}");
    else if (is(what, "GetAttributes") || is(what, "GetAttributeRun")) spans(m, d->len);
    else if (is(what, "GetAttributeValue")) say_text(m, "");
    else if (is(what, "GetText")) { bus->message_get_args(m, NULL, INT, &a, INT, &b, END); *q = (Question){ .kind = READ, .a = IN(a), .b = IN(b) }; return true; }
    else if (is(what, "GetCharacterAtOffset")) { bus->message_get_args(m, NULL, INT, &a, END); *q = (Question){ .kind = AROUND, .a = IN(a) }; return true; }
    else if (is(what, "GetStringAtOffset")) {
        static const int8_t PARTS[] = { 0, 1, 3, 2, 3 }; // letter, word, sentence, line, paragraph: a sentence is a line here
        bus->message_get_args(m, NULL, INT, &a, UINT, &kind, END);
        *q = (Question){ .kind = AROUND, .a = IN(a), .b = PARTS[kind < 5 ? kind : 0] };
        return true;
    } else if (is(what, "GetTextAtOffset") || is(what, "GetTextBeforeOffset") || is(what, "GetTextAfterOffset")) {
        static const int8_t PARTS[] = { 0, 1, 1, 3, 3, 2, 2 };
        bus->message_get_args(m, NULL, INT, &a, UINT, &kind, END);
        *q = (Question){ .kind = AROUND, .a = IN(a), .b = PARTS[kind < 7 ? kind : 0], .c = what[7] == 'B' ? 1 : what[7] == 'A' && what[8] == 'f' ? 2 : 0 };
        return true;
    } else if (is(what, "GetCharacterExtents") || is(what, "GetRangeExtents")) {
        if (what[3] == 'C') { bus->message_get_args(m, NULL, INT, &a, UINT, &kind, END); b = a + 1; } else bus->message_get_args(m, NULL, INT, &a, INT, &b, UINT, &kind, END);
        *q = (Question){ .kind = EXTENT, .a = IN(a), .b = IN(b) };
        return true;
    } else if (is(what, "GetOffsetAtPoint")) {
        double at[2];
        bus->message_get_args(m, NULL, INT, &a, INT, &b, UINT, &kind, END);
        point_of(p, a, b, kind, at);
        *q = (Question){ .kind = UNDER, .x = at[0], .y = at[1] };
        return true;
    } else if (is(what, "SetCaretOffset")) { bus->message_get_args(m, NULL, INT, &a, END); *q = (Question){ .kind = GO, .a = IN(a), .b = IN(a) }; return true; }
    else if (is(what, "AddSelection")) { bus->message_get_args(m, NULL, INT, &a, INT, &b, END); *q = (Question){ .kind = GO, .a = IN(a), .b = IN(b) }; return true; }
    else if (is(what, "SetSelection")) { bus->message_get_args(m, NULL, INT, &c, INT, &a, INT, &b, END); *q = (Question){ .kind = GO, .a = IN(a), .b = IN(b) }; return true; }
    else if (is(what, "RemoveSelection")) { *q = (Question){ .kind = GO, .a = d->caret, .b = d->caret }; return true; }
    else refuse(m);
    return false;
}

static bool answer(BusMessage *m, Question *q) {
    const char *of = bus->message_get_interface(m), *what = bus->message_get_member(m);
    Place p = place_of(bus->message_get_path(m));
    if (is(of, "org.freedesktop.DBus.Peer")) { Reply r = reply(m); send_reply(&r); }
    else if (is(of, "org.freedesktop.DBus.Introspectable")) say_text(m, "<node/>");
    // Empty: then a reader asks for each thing by itself.
    else if (is(of, AT "Cache") && is(what, "GetItems")) say_empty(m, "((so)(so)(so)iiassusau)");
    else if (!p.root && !p.win) refuse(m);
    else if (is(of, AT "Accessible")) accessible(m, p, what);
    else if (is(of, AT "Component")) component(m, p, what);
    else if (is(of, AT "Action")) action(m, p, what);
    else if (is(of, AT "Text")) return text(m, p, what, q);
    else if (is(of, "org.freedesktop.DBus.Properties")) properties(m, p, what);
    else if (is(of, AT "Application") && p.root && is(what, "GetLocale")) say_text(m, "");
    else refuse(m);
    return false;
}

static int32_t first_letter(const char *s) {
    const uint8_t *b = (const uint8_t *)s;
    if (b[0] < 0xC0) return b[0];
    int more = b[0] < 0xE0 ? 1 : b[0] < 0xF0 ? 2 : 3;
    int32_t c = b[0] & (0x3F >> more);
    for (int i = 1; i <= more; i++) c = c << 6 | (b[i] & 0x3F);
    return c;
}

// What the app says to a question of `text`.
static void answer_text(BusMessage *m, int32_t from, int32_t to, const float box[4], const char *s) {
    const char *what = bus->message_get_member(m);
    Place p = place_of(bus->message_get_path(m));
    if (!p.node) { refuse(m); return; }
    if (is(what, "GetText")) say_text(m, s);
    else if (is(what, "GetCharacterAtOffset")) say_int(m, first_letter(s));
    else if (is(what, "GetOffsetAtPoint")) say_int(m, from);
    else if (is(what, "GetCharacterExtents") || is(what, "GetRangeExtents")) {
        int32_t a, b, out[4];
        uint32_t kind = 0;
        if (what[3] == 'C') bus->message_get_args(m, NULL, INT, &a, UINT, &kind, END); else bus->message_get_args(m, NULL, INT, &a, INT, &b, UINT, &kind, END);
        box_of(p, box, kind, out);
        say_ints(m, 4, out);
    } else if (what[0] == 'G') {
        Reply r = reply(m);
        put_text(&r.it, s);
        put_int(&r.it, from);
        put_int(&r.it, to);
        send_reply(&r);
    } else say_bool(m, true);
}
