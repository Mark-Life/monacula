// What the windows show, as the app has told it last, and the signals for what is new in it.
#include "reader.h"
#include <inttypes.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>


static Win *win_of(uint64_t host) {
    for (size_t i = 0; i < win_count; i++) if (wins[i].host == host) return &wins[i];
    return NULL;
}

static const Node *node_of(const Win *w, uint64_t id) {
    for (size_t i = 0; w && id && i < w->count; i++) if (w->nodes[i].id == id) return &w->nodes[i];
    return NULL;
}

static Doc *doc_of(const Win *w, const Node *n) {
    for (int i = 0; w && n && i < DOCS; i++) if (w->docs[i].node == n->id) return (Doc *)&w->docs[i];
    return NULL;
}

#define HERE "/org/a11y/atspi/accessible/"
static void path_of(char into[NAME], Place p) {
    const Doc *d = doc_of(p.win, p.node);
    if (d) snprintf(into, NAME, HERE "%" PRIu64 "/%" PRIu64 "/%" PRIu64, p.win->host, d->node, d->age);
    else if (p.node) snprintf(into, NAME, HERE "%" PRIu64 "/%" PRIu64, p.win->host, p.node->id);
    else if (p.win) snprintf(into, NAME, HERE "%" PRIu64, p.win->host);
    else snprintf(into, NAME, "%s", p.root ? ROOT : "/org/a11y/atspi/null");
}

static Place place_of(const char *path) {
    uint64_t host = 0, id = 0, age = 0;
    int end = 0;
    if (!path) return (Place){ 0 };
    if (!strcmp(path, ROOT)) return (Place){ .root = true };
    int got = sscanf(path, HERE "%" SCNu64 "%n/%" SCNu64 "%n/%" SCNu64 "%n", &host, &end, &id, &end, &age, &end);
    Place p = { .win = got > 0 && !path[end] ? win_of(host) : NULL };
    if (got < 2 || !p.win) return p;
    p.node = node_of(p.win, id);
    const Doc *d = doc_of(p.win, p.node);
    if (!p.node || (got == 3 && (!d || d->age != age))) return (Place){ 0 };
    return p;
}

static void put_text(BusIter *it, const char *s) { s = s ? s : ""; bus->message_iter_append_basic(it, STRING, &s); }
static void put_int(BusIter *it, int32_t n) { bus->message_iter_append_basic(it, INT, &n); }

static void put_address(BusIter *it, const char *who, const char *path) {
    BusIter in;
    bus->message_iter_open_container(it, STRUCT, NULL, &in);
    bus->message_iter_append_basic(&in, STRING, &who);
    bus->message_iter_append_basic(&in, PATH, &path);
    bus->message_iter_close_container(it, &in);
}

static void put_ref(BusIter *it, Place p) {
    char path[NAME];
    path_of(path, p);
    put_address(it, p.root || p.win ? bus->bus_get_unique_name(line) : "", path);
}
// The parent of a program: the desktop.
static void put_none(BusIter *it) { put_address(it, "org.a11y.atspi.Registry", ROOT); }

// A signal, up to its value. The caller puts that into `any`, and sends it.
static BusMessage *event(Place p, const char *kind, const char *name, const char *detail, int32_t a, int32_t b, BusIter *any) {
    char path[NAME], interface[64];
    path_of(path, p);
    snprintf(interface, sizeof interface, "org.a11y.atspi.Event.%s", kind);
    BusMessage *m = bus->message_new_signal(path, interface, name);
    bus->message_iter_init_append(m, any);
    put_text(any, detail);
    put_int(any, a);
    put_int(any, b);
    return m;
}

static void finish(BusMessage *m, BusIter *it) {
    BusIter in;
    bus->message_iter_open_container(it, ARRAY, "{sv}", &in);
    bus->message_iter_close_container(it, &in);
    send_out(m);
}

static void tell(Place p, const char *kind, const char *name, const char *detail, int32_t a, int32_t b, const char *text) {
    BusIter it, in;
    BusMessage *m = event(p, kind, name, detail, a, b, &it);
    bus->message_iter_open_container(&it, VARIANT, "s", &in);
    put_text(&in, text);
    bus->message_iter_close_container(&it, &in);
    finish(m, &it);
}

static void child(Place of, const char *how, int32_t at, Place p) {
    BusIter it, in;
    BusMessage *m = event(of, "Object", "ChildrenChanged", how, at, 0, &it);
    bus->message_iter_open_container(&it, VARIANT, "(so)", &in);
    put_ref(&in, p);
    bus->message_iter_close_container(&it, &in);
    finish(m, &it);
}

static void state(Place p, const char *name, bool now) { tell(p, "Object", "StateChanged", name, now, 0, ""); }

static bool same(const char *a, const uint8_t *b, size_t n) { return a && strlen(a) == n && !memcmp(a, b, n); }

static void forget(Win *w) {
    for (size_t i = 0; i < w->count; i++) { free(w->nodes[i].name); free(w->nodes[i].value); }
    free(w->nodes);
    free(w->title);
}

static void forget_all(void) { while (win_count) forget(&wins[--win_count]); }

enum { PATIENCE = 5 };
static void focus_now(Win *w) {
    Place p = { .win = w, .node = node_of(w, w->focus) };
    bool early = p.node && w->active && p.node->role == FIELD && !doc_of(w, p.node);
    w->owes = !early ? 0 : w->owes ? w->owes - 1 : PATIENCE;
    if (w->owes) hooks.wake(); else if (p.node && w->active) state(p, "focused", true);
}

// In each turn, for each window.
void reader_window(uint64_t host, const uint8_t *title, size_t n, float w, float h, uint64_t active) {
    Win *x = win_of(host);
    if (!line) return;
    if (!x) {
        Win *more = realloc(wins, (win_count + 1) * sizeof *wins);
        if (!more) return;
        wins = more;
        x = &wins[win_count++];
        *x = (Win){ .host = host, .title = copied((const char *)title, n) };
        child((Place){ .root = true }, "add", (int32_t)win_count - 1, (Place){ .win = x });
        tell((Place){ .win = x }, "Window", "Create", "", 0, 0, x->title);
    }
    Place p = { .win = x };
    x->turn = turn, x->w = w, x->h = h;
    if (x->owes) focus_now(x);
    if (!same(x->title, title, n)) {
        free(x->title);
        x->title = copied((const char *)title, n);
        tell(p, "Object", "PropertyChange", "accessible-name", 0, 0, x->title);
    }
    // Before its first tree there is nothing to go to.
    if (x->count && x->active != (active != 0)) {
        x->active = active;
        tell(p, "Window", active ? "Activate" : "Deactivate", "", 0, 0, x->title);
        state(p, "active", active);
        focus_now(x);
    }
}

// Is the tree of this window another one than the last that came here?
uint64_t reader_stale(uint64_t host, uint64_t seen, uint64_t focus) {
    const Win *w = win_of(host);
    return w && (!w->count || w->seen != seen || w->focus != focus);
}

static int32_t index_in(const Node *all, size_t n, const Node *x) {
    int32_t at = 0;
    for (size_t i = 0; i < n && &all[i] != x; i++) at += all[i].parent == x->parent;
    return at;
}

static const Node *find(const Node *all, size_t n, uint64_t id, size_t near) {
    if (near < n && all[near].id == id) return &all[near];
    for (size_t i = 0; i < n; i++) if (all[i].id == id) return &all[i];
    return NULL;
}

static void compare(Win *w, const Node *old, size_t count) {
    size_t hint = 0;
    for (size_t i = 0; i < count; i++) if (!find(w->nodes, w->count, old[i].id, i) && (!old[i].parent || node_of(w, old[i].parent)))
        child((Place){ .win = w, .node = node_of(w, old[i].parent) }, "remove", index_in(old, count, &old[i]), (Place){ .win = w, .node = &old[i] });
    for (size_t i = 0; i < w->count; i++) {
        const Node *n = &w->nodes[i], *was = find(old, count, n->id, hint);
        Place p = { .win = w, .node = n };
        if (!was) {
            // One in a new node comes with that one.
            if (!n->parent || find(old, count, n->parent, 0)) child((Place){ .win = w, .node = node_of(w, n->parent) }, "add", index_in(w->nodes, w->count, n), p);
            continue;
        }
        hint = (size_t)(was - old) + 1;
        // The name of a text has the number of its lines: nobody wants to hear that with each Enter.
        if (strcmp(n->name, was->name) && !doc_of(w, n)) tell(p, "Object", "PropertyChange", "accessible-name", 0, 0, n->name);
        uint8_t other = n->flags ^ was->flags;
        static const char *const NAMES[] = { "checked", "expanded", "selected", "enabled" };
        for (int k = 0; k < 4; k++) if (other & 1 << k) state(p, NAMES[k], (n->flags >> k & 1) ^ (k == 3));
    }
}

// The whole tree, each node behind its parent. `seen` is a number that is another one for another tree.
void reader_tree(uint64_t host, const UiNode *all, size_t count, const uint8_t *text, size_t n, uint64_t seen, uint64_t focus) {
    Win *w = win_of(host);
    Node *nodes = w ? calloc(count + 1, sizeof *nodes) : NULL;
    if (!nodes) return;
    for (size_t i = 0; i < count; i++) {
        const UiNode *u = &all[i];
        const Node *up = NULL;
        for (size_t k = i; u->parent && !up && k-- > 0;) if (nodes[k].id == u->parent) up = &nodes[k];
        bool fits = (size_t)u->label_at + u->label_len <= n && (size_t)u->value_at + u->value_len <= n;
        nodes[i] = (Node){ .id = u->id, .parent = up ? up->id : 0, .x = u->x + (up ? up->x : 0), .y = u->y + (up ? up->y : 0), .w = u->w, .h = u->h, .role = u->role, .flags = u->flags,
            .name = copied((const char *)text + (fits ? u->label_at : 0), fits ? u->label_len : 0), .value = copied((const char *)text + (fits ? u->value_at : 0), fits ? u->value_len : 0) };
    }
    Node *old = w->nodes;
    size_t was = w->count;
    uint64_t left = w->focus;
    w->nodes = nodes, w->count = count, w->seen = seen, w->focus = focus;
    for (int i = 0; i < DOCS; i++) if (!node_of(w, w->docs[i].node)) w->docs[i] = (Doc){ 0 };
    if (was) compare(w, old, was);
    if (left != focus) {
        w->owes = 0;
        Place p = { .win = w, .node = node_of(w, left) };
        if (p.node) state(p, "focused", false);
        focus_now(w);
    }
    for (size_t i = 0; i < was; i++) { free(old[i].name); free(old[i].value); }
    free(old);
}

// A text that the app reads to us, in characters. `node` 0: what has the focus. Gives the node, or 0 when the window does not show it.
uint64_t reader_text(uint64_t host, uint64_t node, int64_t len, int64_t caret, int64_t from, int64_t to, uint64_t how) {
    Win *w = win_of(host);
    const Node *n = w ? node_of(w, node ? node : w->focus) : NULL;
    if (!line || !n) return 0;
    Doc *d = doc_of(w, n);
    Place p = { .win = w, .node = n }, up = { .win = w, .node = node_of(w, n->parent) };
    bool other = !d || how & 4;
    static uint64_t ages;
    if (other) child(up, "remove", index_in(w->nodes, w->count, n), p);
    if (!d) { d = &w->docs[0]; for (int i = 1; i < DOCS; i++) if (w->docs[i].turn < d->turn) d = &w->docs[i]; }
    *d = (Doc){ .node = n->id, .turn = turn + 1, .age = other ? ++ages : d->age, .len = (int32_t)len, .caret = (int32_t)caret, .from = (int32_t)from, .to = (int32_t)to, .edits = how & 1, .lines = how & 2 };
    if (other) {
        child(up, "add", index_in(w->nodes, w->count, n), p);
        w->owes = 0;
        if (n->id == w->focus) focus_now(w);
    }
    return n->id;
}

enum { GONE, CAME, MOVED, CHOSEN };
// What is new in a text, in this order.
void reader_news(uint64_t host, uint64_t node, uint64_t kind, int64_t at, int64_t n, const uint8_t *text, size_t size) {
    Win *w = win_of(host);
    Place p = { .win = w, .node = node_of(w, node) };
    if (!line || !p.node || !w->active || w->focus != node) return;
    char *s = copied((const char *)text, size);
    switch (kind) {
        case GONE: tell(p, "Object", "TextChanged", "delete", (int32_t)at, (int32_t)n, s); break;
        case CAME: tell(p, "Object", "TextChanged", "insert", (int32_t)at, (int32_t)n, s); break;
        case MOVED: tell(p, "Object", "TextCaretMoved", "", (int32_t)at, 0, ""); break;
        default: tell(p, "Object", "TextSelectionChanged", "", 0, 0, "");
    }
    free(s);
}

// Words that are in no node. 1 is polite, 2 breaks in.
void reader_say(uint64_t host, const uint8_t *text, size_t n, uint64_t polite) {
    Win *w = win_of(host);
    Place p = { .win = w, .node = node_of(w, w ? w->focus : 0) };
    if (!line || !w || !n) return;
    char *s = copied((const char *)text, n);
    tell(p, "Object", "Announcement", "", polite ? 1 : 2, 0, s);
    free(s);
    flush();
}

// The window is gone.
static void drop_win(size_t i) {
    Place p = { .win = &wins[i] };
    child((Place){ .root = true }, "remove", (int32_t)i, p);
    tell(p, "Window", "Destroy", "", 0, 0, p.win->title);
    forget(p.win);
    memmove(&wins[i], &wins[i + 1], (--win_count - i) * sizeof *wins);
}
