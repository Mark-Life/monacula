// Input methods under X11: IBus, and Fcitx 5, which answers to the same name. `ui` 0.0.28 has nothing for them there; under Wayland it does, see docs/systems.md.
// Each key goes to the input method before `ui` sees it. What is being composed is shown by the input method in its own box; the finished text comes as if typed.
// One thread talks to the bus. A key waits for its answer, and what comes after it waits behind it: so no letter comes twice or in a wrong place, however slow the answer is.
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
#include <poll.h>
#include <stdbool.h>
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/eventfd.h>
#include <time.h>
#include <unistd.h>
#include <xcb/xcb.h>

uint64_t blood_ui_post_event(uint64_t host, uint64_t kind, uint64_t mods, int64_t a, int64_t b);

#define SERVICE "org.freedesktop.portal.IBus"
#define CONTEXT "org.freedesktop.IBus.InputContext"
static void (*wake)(void);
enum { EV_TEXT = 8, UINT = 'u', INT = 'i', STRING = 's', PATH = 'o', BOOL = 'b', END = 0, RELEASED = 1 << 30, CAN_FOCUS = 8 };
// STILL_MS: so long the window stands still for an answer. Most come sooner, then a letter is in the next frame. HANG_MS: after that the input method hangs, and the key is for `ui`.
enum { STILL_MS = 50, HANG_MS = 3000, PAUSE_MS = 1000, LONGEST_PAUSE_MS = 30000, JOBS = 256 };

typedef struct { enum { KEY, CARET, FOCUS, OPEN } what; uint32_t a, b, c, d; } Job;

static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t done = PTHREAD_COND_INITIALIZER;
static Job jobs[JOBS];
static uint32_t put, got, answered;
static uint8_t taken[JOBS];
// 1: an input method listens. 0: none yet, or it went away. -1: there is no bus, so there never is one.
static _Atomic int ready;
static int bell = -1;
static uint64_t typing; // the window that gets the text
// Text of the input method on its way to `ui`. `number`: of the key that it belongs to, or that was there before it.
typedef struct Said { struct Said *next; uint64_t host; uint32_t number, at; char text[]; } Said;
static Said *said, **said_last = &said;
static uint32_t current; // the key that the input method has now, or had last

static const Bus *bus;
static BusConnection *wire;
static char path[256], owner[64];
static uint64_t pause_ms = PAUSE_MS, next_try;

static BusMessage *call(const char *method) { return bus->message_new_method_call(SERVICE, path, CONTEXT, method); }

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
    Said *x = malloc(sizeof *x + strlen(s) + 1);
    if (!x) return;
    *x = (Said){ .number = current };
    strcpy(x->text, s);
    pthread_mutex_lock(&lock);
    x->host = typing;
    *said_last = x;
    said_last = &x->next;
    pthread_mutex_unlock(&lock);
    if (wake) wake();
}

// Gives `ui` what was said up to this key. False when it has no room for all of it now.
static bool give(uint32_t upto) {
    bool full = false;
    pthread_mutex_lock(&lock);
    while (said && (int32_t)(said->number - upto) <= 0) {
        Said *x = said;
        // The bus lets only well-formed UTF-8 through.
        for (const unsigned char *p = (const void *)(x->text + x->at); x->host && *p; x->at = (uint32_t)((const char *)p - x->text)) {
            int more = *p < 0x80 ? 0 : *p < 0xe0 ? 1 : *p < 0xf0 ? 2 : 3;
            uint32_t letter = more ? *p & (0x3fu >> more) : *p;
            for (p++; more--; p++) letter = letter << 6 | (*p & 0x3f);
            if (!blood_ui_post_event(x->host, EV_TEXT, 0, 0, letter)) { full = true; break; }
        }
        if (full) break;
        said = x->next;
        if (!said) said_last = &said;
        free(x);
    }
    pthread_mutex_unlock(&lock);
    return !full;
}

static uint64_t now_ms(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return (uint64_t)t.tv_sec * 1000 + (uint64_t)t.tv_nsec / 1000000; }

// What this input method still sends is for nobody: its keys have gone to `ui`.
static void lose(void) { path[0] = owner[0] = 0; ready = 0; next_try = now_ms() + pause_ms; }

static void open_context(void) {
    const char *name = "monacula", *at = NULL;
    pause_ms = pause_ms * 2 > LONGEST_PAUSE_MS ? LONGEST_PAUSE_MS : pause_ms * 2;
    BusMessage *m = bus->message_new_method_call(SERVICE, "/org/freedesktop/IBus", "org.freedesktop.IBus.Portal", "CreateInputContext");
    bus->message_append_args(m, STRING, &name, END);
    BusMessage *r = bus->connection_send_with_reply_and_block(wire, m, 5000, NULL);
    bus->message_unref(m);
    if (!r) { lose(); return; }
    if (bus->message_get_args(r, NULL, PATH, &at, END)) {
        char rule[400];
        snprintf(path, sizeof path, "%s", at);
        snprintf(owner, sizeof owner, "%s", bus->message_get_sender(r));
        snprintf(rule, sizeof rule, "type='signal',interface='" CONTEXT "',path='%s'", path);
        bus->bus_add_match(wire, rule, NULL);
        uint32_t can = CAN_FOCUS;
        m = call("SetCapabilities");
        bus->message_append_args(m, UINT, &can, END);
        tell(m);
        pthread_mutex_lock(&lock);
        int focus = typing != 0;
        pthread_mutex_unlock(&lock);
        if (focus) tell(call("FocusIn"));
        ready = 1;
    }
    bus->message_unref(r);
}

static void hear(void) {
    const char *name, *old, *new;
    for (BusMessage *m; (m = bus->connection_pop_message(wire)); bus->message_unref(m)) {
        if (*path && bus->message_is_signal(m, CONTEXT, "CommitText") && bus->message_has_path(m, path)) commit(m);
        // An input method came or went. Our own one is no news.
        if (!bus->message_is_signal(m, "org.freedesktop.DBus", "NameOwnerChanged") || !bus->message_get_args(m, NULL, STRING, &name, STRING, &old, STRING, &new, END) || strcmp(name, SERVICE) || !strcmp(new, owner)) continue;
        pause_ms = PAUSE_MS;
        lose();
        if (*new) open_context();
    }
}

static void work(const Job *j) {
    static Job place;
    if (j->what == CARET) place = *j;
    if (!*path && now_ms() >= next_try) open_context();
    if (*path && j->what == FOCUS) tell(call(j->a ? "FocusIn" : "FocusOut"));
    if (*path && (j->what == CARET || j->what == KEY)) {
        // With each key: IBus forgets a place that came before its first one.
        BusMessage *m = call("SetCursorLocation");
        bus->message_append_args(m, INT, &place.a, INT, &place.b, INT, &place.c, INT, &place.d, END);
        tell(m);
    }
    if (j->what != KEY) return;
    uint32_t yes = 0;
    pthread_mutex_lock(&lock);
    current = j->d;
    pthread_mutex_unlock(&lock);
    if (*path) {
        BusMessage *m = call("ProcessKeyEvent");
        bus->message_append_args(m, UINT, &j->a, UINT, &j->b, UINT, &j->c, END);
        BusMessage *r = bus->connection_send_with_reply_and_block(wire, m, HANG_MS, NULL);
        bus->message_unref(m);
        if (r) {
            bus->message_get_args(r, NULL, BOOL, &yes, END);
            bus->message_unref(r);
            pause_ms = PAUSE_MS;
            // The text that came before the answer has to be there before the next key.
            hear();
        } else lose();
    }
    pthread_mutex_lock(&lock);
    answered = j->d, taken[j->d % JOBS] = yes != 0;
    pthread_cond_signal(&done);
    pthread_mutex_unlock(&lock);
    if (wake) wake();
}

static void *talk(void *none) {
    (void)none;
    int fd = -1, ok = (bus = letters_bus()) && (wire = letters_session(bus)) && bus->connection_get_unix_fd(wire, &fd);
    if (ok) {
        bus->bus_add_match(wire, "type='signal',sender='org.freedesktop.DBus',member='NameOwnerChanged',arg0='" SERVICE "'", NULL);
        open_context();
    }
    while (ok) {
        struct pollfd on[2] = { { .fd = fd, .events = POLLIN }, { .fd = bell, .events = POLLIN } };
        bus->connection_flush(wire);
        poll(on, 2, -1);
        if (on[1].revents) (void)!read(bell, &(uint64_t){ 0 }, 8);
        for (;;) {
            pthread_mutex_lock(&lock);
            int any = got != put;
            Job j = jobs[got % JOBS];
            if (any) got++;
            pthread_mutex_unlock(&lock);
            if (!any) break;
            work(&j);
        }
        ok = bus->connection_read_write(wire, 0) != 0;
        hear();
    }
    ready = -1;
    if (wake) wake();
    return NULL;
}

// Does this desktop use one? So nothing is started for those who have none.
int letters_keys_wanted(void) {
    if (ready < 0) return 0;
    const char *im = getenv("XMODIFIERS"), *desk = getenv("XDG_CURRENT_DESKTOP");
    return (im && (strstr(im, "ibus") || strstr(im, "fcitx"))) || (desk && strstr(desk, "GNOME"));
}

static int ask(Job j) {
    pthread_mutex_lock(&lock);
    int room = put - got < JOBS;
    if (room) jobs[put++ % JOBS] = j;
    pthread_mutex_unlock(&lock);
    (void)!write(bell, &(uint64_t){ 1 }, 8);
    return room;
}

// `ring` ends the sleep of the loop.
void letters_keys_to(uint64_t host, int x, int y, int w, int h, void (*ring)(void)) {
    wake = ring;
    static pthread_t thread;
    static Job before;
    if (host && bell < 0) {
        bell = eventfd(0, EFD_NONBLOCK | EFD_CLOEXEC);
        if (!letters_keys_wanted() || pthread_create(&thread, NULL, talk, NULL)) ready = -1;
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
        free(map);
        map = NULL;
        first = 8;
        if (fresh || !(map = xcb_get_keyboard_mapping_reply(c, xcb_get_keyboard_mapping(c, first, 248), NULL))) return 0;
    }
    int per = map->keysyms_per_keycode, group = e->state >> 13 & 1, shift = e->state & XCB_MOD_MASK_SHIFT ? 1 : 0;
    const uint32_t *all = (const uint32_t *)(map + 1) + (e->detail - first) * per;
    int at = group * 2 + (e->state & XCB_MOD_MASK_5 && per > 4 ? 4 : 0);
    if (at + 1 >= per || !all[at]) at = 0;
    uint32_t low = all[at], high = at + 1 < per && all[at + 1] ? all[at + 1] : low;
    if (e->state & XCB_MOD_MASK_LOCK && low >= 'a' && low <= 'z') shift ^= 1;
    return shift ? high : low;
}

// What waits for an answer, or behind something that does. `number` 0: it needs no answer itself.
typedef struct Held { struct Held *next; xcb_connection_t *c; xcb_generic_event_t *e; uint32_t number; struct timespec until; } Held;
static Held *first, **last = &first;

static void let_go(Held **h) {
    Held *x = *h;
    *h = x->next;
    if (last == &x->next) last = h;
    free(x);
}

// A window is gone, and what was for it.
void letters_closed(uint64_t host, xcb_connection_t *c) {
    pthread_mutex_lock(&lock);
    for (Said *x = said; x; x = x->next) if (x->host == host) x->host = 0;
    pthread_mutex_unlock(&lock);
    for (Held **h = &first; *h;) if ((*h)->c == c) { free((*h)->e); let_go(h); } else h = &(*h)->next;
}

// Takes a key that the input method sees first, and the keys and the mouse behind it. Then the event is not for `ui` yet, see `letters_next`.
int letters_key(xcb_connection_t *c, xcb_generic_event_t *e) {
    static uint32_t number;
    int kind = e->response_type & 0x7f;
    uint32_t wait = 0;
    if (kind == XCB_MAPPING_NOTIFY) sign(c, NULL, 1);
    if (kind < XCB_KEY_PRESS || kind > XCB_MOTION_NOTIFY) return 0;
    if (kind <= XCB_KEY_RELEASE && typing && ready == 1) {
        const xcb_key_press_event_t *k = (const void *)e;
        Job j = { KEY, sign(c, k, 0), k->detail - 8u, k->state | (kind == XCB_KEY_RELEASE ? RELEASED : 0), number + 1 };
        // Zero means that there is nothing to wait for.
        if (!j.d) j.d++;
        if (j.a && ask(j)) { number = j.d; wait = kind == XCB_KEY_PRESS ? number : 0; }
    } else if (kind == XCB_KEY_PRESS && typing && !ready && put == got) ask((Job){ .what = OPEN });
    Held *h = wait || first ? malloc(sizeof *h) : NULL;
    if (!h) return 0;
    *h = (Held){ .c = c, .e = e, .number = wait };
    clock_gettime(CLOCK_REALTIME, &h->until);
    h->until.tv_nsec += STILL_MS * 1000000;
    if (h->until.tv_nsec >= 1000000000) { h->until.tv_sec++; h->until.tv_nsec -= 1000000000; }
    *last = h;
    last = &h->next;
    return 1;
}

// The next of them that `ui` shall see, and the text of the input method, both in the order of the keys. `gave`: has `ui` got anything since it last began to read? Then it has to stop before more text, which would come in front of that. 2 says so.
xcb_generic_event_t *letters_next(xcb_connection_t *c, int *gave) {
    static uint32_t through;
    for (;;) {
        Held *h = first;
        pthread_mutex_lock(&lock);
        uint32_t upto = h ? through : current;
        int text = said && (int32_t)(said->number - upto) <= 0;
        pthread_mutex_unlock(&lock);
        if (*gave && (text || (h && h->number))) { *gave = 2; wake(); return NULL; }
        if (text && !give(upto)) { *gave = 2; wake(); return NULL; }
        if (!h || h->c != c) return NULL;
        xcb_generic_event_t *e = h->e;
        if (!h->number) { let_go(&first); return e; }
        pthread_mutex_lock(&lock);
        while ((int32_t)(answered - h->number) < 0 && ready >= 0 && !pthread_cond_timedwait(&done, &lock, &h->until)) {}
        int there = (int32_t)(answered - h->number) >= 0, yes = there && taken[h->number % JOBS];
        pthread_mutex_unlock(&lock);
        if (!there && ready >= 0) return NULL;
        through = h->number, h->number = 0;
        if (yes) { let_go(&first); free(e); }
    }
}
#else
int letters_keys_wanted(void) { return 0; }
void letters_keys_to(uint64_t host, int x, int y, int w, int h, void (*ring)(void)) { (void)ring; (void)host; (void)x; (void)y; (void)w; (void)h; }
#endif
