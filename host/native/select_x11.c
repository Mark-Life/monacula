// The selection of the mouse under X11, which the middle button pastes. `ui` 0.0.28 has only the clipboard.
// A connection and a window of its own, and a thread that answers other programs.
#include "linux.h"
#if __has_include(<xcb/xcb.h>)
#include <poll.h>
#include <pthread.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <xcb/xcb.h>

enum { TARGETS, UTF8, TEXT, PLAIN, PLACE, NAMES, PART = 200000, PATIENCE_MS = 300 };

static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t came = PTHREAD_COND_INITIALIZER;
static xcb_connection_t *line;
static xcb_window_t me;
static xcb_atom_t name[NAMES];
static char *mine, *theirs; // our text while we have the selection, and what another program sent
static size_t mine_len, theirs_len;
static int waiting;

static void answer(const xcb_selection_request_event_t *r) {
    xcb_selection_notify_event_t n = { .response_type = XCB_SELECTION_NOTIFY, .time = r->time, .requestor = r->requestor, .selection = r->selection, .target = r->target, .property = r->property ? r->property : r->target };
    if (r->target == name[TARGETS]) xcb_change_property(line, XCB_PROP_MODE_REPLACE, r->requestor, n.property, XCB_ATOM_ATOM, 32, 4, name);
    else if (mine && mine_len <= PART && (r->target == name[UTF8] || r->target == name[PLAIN] || r->target == name[TEXT] || r->target == XCB_ATOM_STRING))
        xcb_change_property(line, XCB_PROP_MODE_REPLACE, r->requestor, n.property, r->target, 8, (uint32_t)mine_len, mine);
    else n.property = XCB_ATOM_NONE;
    xcb_send_event(line, 0, r->requestor, 0, (const char *)&n);
}

static void take(const xcb_selection_notify_event_t *n) {
    xcb_get_property_reply_t *r = n->property ? xcb_get_property_reply(line, xcb_get_property(line, 1, me, n->property, XCB_GET_PROPERTY_TYPE_ANY, 0, PART), NULL) : NULL;
    if (r && r->type == name[UTF8] && (theirs = malloc((size_t)xcb_get_property_value_length(r) + 1))) memcpy(theirs, xcb_get_property_value(r), theirs_len = (size_t)xcb_get_property_value_length(r));
    free(r);
    waiting = 0;
    pthread_cond_signal(&came);
}

static void *serve(void *none) {
    for (xcb_generic_event_t *e; (e = xcb_wait_for_event(line)); free(e)) {
        pthread_mutex_lock(&lock);
        switch (e->response_type & 0x7f) {
            case XCB_SELECTION_REQUEST: answer((void *)e); break;
            case XCB_SELECTION_NOTIFY: take((void *)e); break;
            case XCB_SELECTION_CLEAR: free(mine); mine = NULL; break;
        }
        xcb_flush(line);
        pthread_mutex_unlock(&lock);
    }
    return none;
}

static int open_line(void) {
    static int tried;
    if (tried) return line != NULL;
    tried = 1;
    int screen;
    xcb_connection_t *c = xcb_connect(NULL, &screen);
    if (xcb_connection_has_error(c)) { xcb_disconnect(c); return 0; }
    static const char *const names[NAMES] = { "TARGETS", "UTF8_STRING", "TEXT", "text/plain;charset=utf-8", "MONACULA_SELECTION" };
    for (int i = 0; i < NAMES; i++) {
        xcb_intern_atom_reply_t *r = xcb_intern_atom_reply(c, xcb_intern_atom(c, 0, (uint16_t)strlen(names[i]), names[i]), NULL);
        if (r) name[i] = r->atom;
        free(r);
    }
    me = xcb_generate_id(c);
    xcb_create_window(c, 0, me, xcb_setup_roots_iterator(xcb_get_setup(c)).data->root, 0, 0, 1, 1, 0, XCB_WINDOW_CLASS_INPUT_ONLY, XCB_COPY_FROM_PARENT, 0, NULL);
    line = c;
    pthread_t t;
    return !pthread_create(&t, NULL, serve, NULL) && !pthread_detach(t);
}

void select_x11_put(const uint8_t *text, size_t n) {
    char *copy = malloc(n + 1);
    if (!copy || !open_line()) { free(copy); return; }
    memcpy(copy, text, n);
    pthread_mutex_lock(&lock);
    free(mine);
    mine = copy, mine_len = n;
    xcb_set_selection_owner(line, me, XCB_ATOM_PRIMARY, XCB_CURRENT_TIME);
    xcb_flush(line);
    pthread_mutex_unlock(&lock);
}

// A copy to free, or null.
char *select_x11_get(size_t *n) {
    if (!open_line()) return NULL;
    struct timespec until;
    clock_gettime(CLOCK_REALTIME, &until);
    until.tv_nsec += PATIENCE_MS * 1000000;
    if (until.tv_nsec >= 1000000000) { until.tv_sec++; until.tv_nsec -= 1000000000; }
    pthread_mutex_lock(&lock);
    if (mine) { char *copy = malloc(mine_len + 1); if (copy) memcpy(copy, mine, *n = mine_len); pthread_mutex_unlock(&lock); return copy; }
    waiting = 1;
    xcb_convert_selection(line, me, XCB_ATOM_PRIMARY, name[UTF8], name[PLACE], XCB_CURRENT_TIME);
    xcb_flush(line);
    while (waiting && !pthread_cond_timedwait(&came, &lock, &until)) {}
    char *got = theirs;
    *n = theirs_len;
    theirs = NULL;
    pthread_mutex_unlock(&lock);
    return got;
}
#else
#include <stddef.h>
void select_x11_put(const uint8_t *text, size_t n) { (void)text; (void)n; }
char *select_x11_get(size_t *n) { (void)n; return NULL; }
#endif
