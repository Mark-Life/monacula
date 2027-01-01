#include "drop.h"
#include <fcntl.h>
#include <poll.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

void blood_linux_wake_ui(void);
void idle_wake(void);

enum { MOST = 1 << 20, PATIENCE_MS = 500 };
static const char KIND[] = "text/uri-list";
static char *list;
static size_t len, at;

static int hex(char c) { return c >= '0' && c <= '9' ? c - '0' : (c | 32) >= 'a' && (c | 32) <= 'f' ? (c | 32) - 'a' + 10 : -1; }

static void took(char *text, size_t n) {
    free(list);
    list = text, len = n, at = 0;
    blood_linux_wake_ui();
    idle_wake();
}

// Each line is an address, `file://` with an optional name of this computer, and signs as %20.
uint64_t linux_dropped(uint8_t *into, size_t room) {
    while (at < len) {
        const char *line = list + at, *end = memchr(line, '\n', len - at);
        size_t n = end ? (size_t)(end - line) : len - at, k = 0;
        at += n + 1;
        while (n && (line[n - 1] == '\r' || !line[n - 1])) n--;
        const char *path = n > 7 && !memcmp(line, "file://", 7) ? memchr(line + 7, '/', n - 7) : NULL;
        if (!path) continue;
        for (const char *c = path; c < line + n && k < room; c++) {
            bool coded = *c == '%' && c + 2 < line + n && hex(c[1]) >= 0 && hex(c[2]) >= 0;
            into[k++] = coded ? (uint8_t)(hex(c[1]) << 4 | hex(c[2])) : (uint8_t)*c;
            if (coded) c += 2;
        }
        if (k < room && !memchr(into, 0, k)) return k + 1;
    }
    free(list);
    list = NULL, len = at = 0;
    return 0;
}

#if __has_include(<xcb/xcb.h>)
#include <xcb/xcb.h>

enum { AWARE, ENTER, POSITION, STATUS, LEAVE, DROP, FINISHED, SELECTION, COPY, TYPES, URIS, PLACE, ATOMS };
static xcb_atom_t atoms[ATOMS];
static xcb_window_t from;
static bool has_files;

static void know(xcb_connection_t *c) {
    static const char *names[ATOMS] = { "XdndAware", "XdndEnter", "XdndPosition", "XdndStatus", "XdndLeave", "XdndDrop", "XdndFinished", "XdndSelection", "XdndActionCopy", "XdndTypeList", KIND, "MONACULA_DROP" };
    xcb_intern_atom_cookie_t asked[ATOMS];
    if (atoms[AWARE]) return;
    for (int i = 0; i < ATOMS; i++) asked[i] = xcb_intern_atom(c, 0, (uint16_t)strlen(names[i]), names[i]);
    for (int i = 0; i < ATOMS; i++) { xcb_intern_atom_reply_t *r = xcb_intern_atom_reply(c, asked[i], NULL); atoms[i] = r ? r->atom : XCB_ATOM_NONE; free(r); }
}

static bool offers_files(xcb_connection_t *c, const uint32_t data[5]) {
    for (int i = 2; i < 5; i++) if (data[i] == atoms[URIS]) return true;
    if (!(data[1] & 1)) return false;
    xcb_get_property_reply_t *r = xcb_get_property_reply(c, xcb_get_property(c, 0, data[0], atoms[TYPES], XCB_ATOM_ATOM, 0, 1024), NULL);
    bool found = false;
    for (int i = 0; r && i < xcb_get_property_value_length(r) / 4; i++) found |= ((xcb_atom_t *)xcb_get_property_value(r))[i] == atoms[URIS];
    free(r);
    return found;
}

static void answer(xcb_connection_t *c, xcb_window_t me, int what, bool yes) {
    xcb_client_message_event_t e = { .response_type = XCB_CLIENT_MESSAGE, .format = 32, .window = from, .type = atoms[what], .data.data32 = { me, yes } };
    e.data.data32[what == STATUS ? 4 : 2] = yes ? atoms[COPY] : XCB_ATOM_NONE;
    xcb_send_event(c, 0, from, XCB_EVENT_MASK_NO_EVENT, (const char *)&e);
    xcb_flush(c);
}

bool drop_x11(xcb_connection_t *c, const void *event) {
    const xcb_generic_event_t *e = event;
    int kind = e->response_type & 0x7f;
    if (kind == XCB_MAP_NOTIFY) {
        know(c);
        const uint32_t version = 5;
        xcb_change_property(c, XCB_PROP_MODE_REPLACE, ((const xcb_map_notify_event_t *)event)->window, atoms[AWARE], XCB_ATOM_ATOM, 32, 1, &version);
        xcb_flush(c);
    }
    if (kind == XCB_SELECTION_NOTIFY && atoms[PLACE] && ((const xcb_selection_notify_event_t *)event)->selection == atoms[SELECTION]) {
        const xcb_selection_notify_event_t *s = event;
        xcb_get_property_reply_t *r = s->property ? xcb_get_property_reply(c, xcb_get_property(c, 1, s->requestor, s->property, XCB_ATOM_ANY, 0, MOST / 4), NULL) : NULL;
        size_t n = r ? (size_t)xcb_get_property_value_length(r) : 0;
        char *text = n ? malloc(n) : NULL;
        if (text) took(memcpy(text, xcb_get_property_value(r), n), n);
        free(r);
        answer(c, s->requestor, FINISHED, text);
        return true;
    }
    if (kind != XCB_CLIENT_MESSAGE || !atoms[AWARE]) return false;
    const xcb_client_message_event_t *m = event;
    const uint32_t *data = m->data.data32;
    if (m->type == atoms[ENTER]) from = data[0], has_files = offers_files(c, data);
    else if (m->type == atoms[LEAVE]) has_files = false;
    else if (m->type == atoms[POSITION]) from = data[0], answer(c, m->window, STATUS, has_files);
    else if (m->type == atoms[DROP]) {
        if (has_files) { xcb_convert_selection(c, m->window, atoms[SELECTION], atoms[URIS], atoms[PLACE], data[2]); xcb_flush(c); }
        else answer(c, m->window, FINISHED, false);
    } else return false;
    return true;
}
#endif

#if __has_include(<wayland-client.h>)
#include <wayland-client.h>

void drop_over(struct wl_data_offer *o, uint32_t serial) { if (o) wl_data_offer_accept(o, serial, KIND); }

void drop_here(struct wl_data_offer *o, void *display) {
    int ends[2];
    if (!o || pipe2(ends, O_CLOEXEC)) return;
    wl_data_offer_receive(o, KIND, ends[1]);
    wl_display_flush(display);
    close(ends[1]);
    char *text = malloc(MOST);
    size_t n = 0;
    struct pollfd on = { .fd = ends[0], .events = POLLIN };
    while (text && n < MOST && poll(&on, 1, PATIENCE_MS) > 0) { ssize_t k = read(ends[0], text + n, MOST - n); if (k <= 0) break; n += (size_t)k; }
    close(ends[0]);
    if (n) took(text, n); else free(text);
}
#endif
