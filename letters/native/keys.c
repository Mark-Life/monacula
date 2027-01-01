// Input methods under X11: IBus, and Fcitx 5, which answers to the same name. `ui` 0.0.28 has nothing for them there; under Wayland it does, see docs/systems.md.
// Each key goes to the input method before `ui` sees it. What is being composed is shown by the input method in its own box; the finished text comes as if typed.
// One thread talks to the bus. A key waits for its answer.
#include <stdint.h>

// The caret of the last editor that told it, in points of its window. See Pane.tell_host in monacula.view.
static float caret[4];
static uint64_t teller;
void letters_caret(uint64_t host, float x, float y, float w, float h) { teller = host; caret[0] = x, caret[1] = y, caret[2] = w, caret[3] = h; }

// Gives it once. 0: nothing takes letters there.
int letters_caret_of(uint64_t host, float into[4]) {
    if (!host || teller != host) return 0;
    teller = 0;
    for (int i = 0; i < 4; i++) into[i] = caret[i];
    return 1;
}

#if __has_include(<xcb/xcb.h>)
#include "bus.h"
#include <dlfcn.h>
#include <poll.h>
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/eventfd.h>
#include <time.h>
#include <unistd.h>
#include <xcb/xcb.h>

uint64_t blood_ui_post_event(uint64_t host, uint64_t kind, uint64_t mods, int64_t a, int64_t b);

#define CONTEXT "org.freedesktop.IBus.InputContext"
static void (*wake)(void);
enum { EV_TEXT = 8, UINT = 'u', INT = 'i', STRING = 's', PATH = 'o', BOOL = 'b', END = 0, RELEASED = 1 << 30, CAN_FOCUS = 8, WAIT_MS = 300 };

typedef struct { enum { KEY, CARET, FOCUS } what; uint32_t a, b, c, d; } Job;

static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t done = PTHREAD_COND_INITIALIZER;
static Job jobs[64];
static uint32_t put, got, answered, taken;
static int ready, bell = -1, late;
static uint64_t typing; // the window that gets the text

static const Bus *bus;
static BusConnection *wire;
static char path[256];

static BusMessage *call(const char *method) { return bus->message_new_method_call("org.freedesktop.portal.IBus", path, CONTEXT, method); }

static void tell(BusMessage *m) { if (m) { bus->connection_send(wire, m, NULL); bus->message_unref(m); } }

// An IBusText is a variant with a structure: its name, a list, the text, its looks.
static void commit(BusMessage *m) {
    BusIter all, variant, text;
    const char *s = NULL;
    if (!bus->message_iter_init(m, &all) || bus->message_iter_get_arg_type(&all) != 'v') return;
    bus->message_iter_recurse(&all, &variant);
    if (bus->message_iter_get_arg_type(&variant) != 'r') return;
    bus->message_iter_recurse(&variant, &text);
    bus->message_iter_next(&text);
    if (!bus->message_iter_next(&text) || bus->message_iter_get_arg_type(&text) != STRING) return;
    bus->message_iter_get_basic(&text, &s);
    pthread_mutex_lock(&lock);
    uint64_t host = typing;
    pthread_mutex_unlock(&lock);
    // The bus lets only well-formed UTF-8 through.
    for (const unsigned char *p = (const void *)s; host && *p;) {
        int more = *p < 0x80 ? 0 : *p < 0xe0 ? 1 : *p < 0xf0 ? 2 : 3;
        uint32_t letter = more ? *p & (0x3fu >> more) : *p;
        for (p++; more--; p++) letter = letter << 6 | (*p & 0x3f);
        blood_ui_post_event(host, EV_TEXT, 0, 0, letter);
    }
    if (wake) wake();
}

static void hear(void) {
    for (BusMessage *m; (m = bus->connection_pop_message(wire)); bus->message_unref(m))
        if (bus->message_is_signal(m, CONTEXT, "CommitText")) commit(m);
}

static int open_context(void) {
    const char *name = "monacula", *at = NULL;
    BusMessage *m = bus->message_new_method_call("org.freedesktop.portal.IBus", "/org/freedesktop/IBus", "org.freedesktop.IBus.Portal", "CreateInputContext");
    bus->message_append_args(m, STRING, &name, END);
    BusMessage *r = bus->connection_send_with_reply_and_block(wire, m, 5000, NULL);
    bus->message_unref(m);
    if (!r) return 0;
    char rule[400];
    if (bus->message_get_args(r, NULL, PATH, &at, END)) snprintf(path, sizeof path, "%s", at);
    bus->message_unref(r);
    if (!*path) return 0;
    snprintf(rule, sizeof rule, "type='signal',interface='" CONTEXT "',path='%s'", path);
    bus->bus_add_match(wire, rule, NULL);
    uint32_t can = CAN_FOCUS;
    m = call("SetCapabilities");
    bus->message_append_args(m, UINT, &can, END);
    tell(m);
    return 1;
}

static void work(const Job *j) {
    if (j->what == FOCUS) tell(call(j->a ? "FocusIn" : "FocusOut"));
    static Job place;
    if (j->what == CARET) place = *j;
    if (j->what != FOCUS) {
        // With each key: IBus forgets a place that came before its first one.
        BusMessage *m = call("SetCursorLocation");
        bus->message_append_args(m, INT, &place.a, INT, &place.b, INT, &place.c, INT, &place.d, END);
        tell(m);
    }
    if (j->what == KEY) {
        uint32_t yes = 0;
        BusMessage *m = call("ProcessKeyEvent");
        bus->message_append_args(m, UINT, &j->a, UINT, &j->b, UINT, &j->c, END);
        BusMessage *r = bus->connection_send_with_reply_and_block(wire, m, 2000, NULL);
        bus->message_unref(m);
        if (r) { bus->message_get_args(r, NULL, BOOL, &yes, END); bus->message_unref(r); }
        // The text that came before the answer has to be there before the next key.
        hear();
        pthread_mutex_lock(&lock);
        answered = j->d, taken = yes;
        if (!r) ready = -1;
        pthread_cond_signal(&done);
        pthread_mutex_unlock(&lock);
    }
}

static void *talk(void *none) {
    (void)none;
    int fd = -1;
    int ok = (bus = letters_bus()) && (wire = letters_session(bus)) && open_context() && bus->connection_get_unix_fd(wire, &fd);
    pthread_mutex_lock(&lock);
    ready = ok ? 1 : -1;
    pthread_mutex_unlock(&lock);
    while (ok) {
        struct pollfd on[2] = { { .fd = fd, .events = POLLIN }, { .fd = bell, .events = POLLIN } };
        bus->connection_flush(wire);
        poll(on, 2, -1);
        if (on[1].revents) (void)!read(bell, &(uint64_t){ 0 }, 8);
        for (;;) {
            pthread_mutex_lock(&lock);
            int any = got != put;
            Job j = jobs[got % 64];
            if (any) got++;
            pthread_mutex_unlock(&lock);
            if (!any) break;
            work(&j);
        }
        ok = bus->connection_read_write(wire, 0) != 0;
        hear();
    }
    return NULL;
}

// Does this desktop use one? So nothing is started for those who have none.
int letters_keys_wanted(void) {
    if (ready < 0) return 0;
    const char *im = getenv("XMODIFIERS"), *desk = getenv("XDG_CURRENT_DESKTOP");
    return (im && (strstr(im, "ibus") || strstr(im, "fcitx"))) || (desk && strstr(desk, "GNOME"));
}

static void ask(Job j) {
    pthread_mutex_lock(&lock);
    if (put - got < 64) jobs[put++ % 64] = j;
    pthread_mutex_unlock(&lock);
    (void)!write(bell, &(uint64_t){ 1 }, 8);
}

// `ring` ends the sleep of the loop.
void letters_keys_to(uint64_t host, int x, int y, int w, int h, void (*ring)(void)) {
    wake = ring;
    static pthread_t thread;
    static Job before;
    if (host && bell < 0) {
        bell = eventfd(0, EFD_NONBLOCK | EFD_CLOEXEC);
        ready = letters_keys_wanted() && !pthread_create(&thread, NULL, talk, NULL) ? 0 : -1;
    }
    if (bell < 0 || ready < 0) return;
    pthread_mutex_lock(&lock);
    uint64_t was = typing;
    typing = host;
    pthread_mutex_unlock(&lock);
    if (was != host) ask((Job){ .what = FOCUS, .a = host != 0 });
    Job at = { CARET, (uint32_t)x, (uint32_t)y, (uint32_t)w, (uint32_t)h };
    if (host && (was != host || memcmp(&at, &before, sizeof at))) { before = at; ask(at); }
}

// What a key means, from the table of the server. Enough for an input method: two levels, a second pair with AltGr, two layouts.
static uint32_t sign(xcb_connection_t *c, const xcb_key_press_event_t *e, int fresh) {
    static xcb_get_keyboard_mapping_reply_t *map;
    static uint8_t first;
    if (fresh || !map) {
        xcb_get_keyboard_mapping_cookie_t (*want)(xcb_connection_t *, xcb_keycode_t, uint8_t) = dlsym(RTLD_DEFAULT, "xcb_get_keyboard_mapping");
        xcb_get_keyboard_mapping_reply_t *(*reply)(xcb_connection_t *, xcb_get_keyboard_mapping_cookie_t, xcb_generic_error_t **) = dlsym(RTLD_DEFAULT, "xcb_get_keyboard_mapping_reply");
        free(map);
        map = NULL;
        first = 8;
        if (fresh || !want || !reply || !(map = reply(c, want(c, first, 248), NULL))) return 0;
    }
    int per = map->keysyms_per_keycode, group = e->state >> 13 & 1, shift = e->state & XCB_MOD_MASK_SHIFT ? 1 : 0;
    const uint32_t *all = (const uint32_t *)(map + 1) + (e->detail - first) * per;
    int at = group * 2 + (e->state & XCB_MOD_MASK_5 && per > 4 ? 4 : 0);
    if (at + 1 >= per || !all[at]) at = 0;
    uint32_t low = all[at], high = at + 1 < per && all[at + 1] ? all[at + 1] : low;
    if (e->state & XCB_MOD_MASK_LOCK && low >= 'a' && low <= 'z') shift ^= 1;
    return shift ? high : low;
}

// Did the input method take the key? Then it is not for `ui`.
int letters_key(xcb_connection_t *c, const xcb_generic_event_t *e) {
    int kind = e->response_type & 0x7f;
    if (kind == XCB_MAPPING_NOTIFY) { sign(c, NULL, 1); return 0; }
    if ((kind != XCB_KEY_PRESS && kind != XCB_KEY_RELEASE) || !typing || ready != 1) return 0;
    const xcb_key_press_event_t *k = (const void *)e;
    static uint32_t number;
    Job j = { KEY, sign(c, k, 0), k->detail - 8u, k->state | (kind == XCB_KEY_RELEASE ? RELEASED : 0), ++number };
    if (!j.a) return 0;
    ask(j);
    if (kind == XCB_KEY_RELEASE) return 0;
    struct timespec until;
    clock_gettime(CLOCK_REALTIME, &until);
    until.tv_nsec += WAIT_MS * 1000000;
    if (until.tv_nsec >= 1000000000) { until.tv_sec++; until.tv_nsec -= 1000000000; }
    pthread_mutex_lock(&lock);
    while (answered != j.d && ready == 1 && !pthread_cond_timedwait(&done, &lock, &until)) {}
    int yes = answered == j.d && taken;
    late = answered == j.d ? 0 : late + 1;
    if (late > 2) ready = -1; // It hangs: better none.
    pthread_mutex_unlock(&lock);
    return yes;
}
#else
int letters_keys_wanted(void) { return 0; }
void letters_keys_to(uint64_t host, int x, int y, int w, int h, void (*ring)(void)) { (void)ring; (void)host; (void)x; (void)y; (void)w; (void)h; }
#endif
