// What the user has set for the whole desktop, from org.freedesktop.portal.Settings: GNOME, KDE and others answer it. And whether a screen reader is on, from org.a11y.Bus. One thread asks and then listens.
#include "bus.h"
#include <pthread.h>
#include <stdatomic.h>
#include <stdbool.h>
#include <stddef.h>
#include <string.h>
#include <time.h>

enum { PATIENCE_MS = 100, READER = 1, STILL = 2, CONTRAST = 4, LIGHT = 8 };
#define DESK "org.freedesktop.portal.Desktop"
#define SETTINGS "org.freedesktop.portal.Settings"
#define READERS "org.a11y.Bus"
#define PROPERTIES "org.freedesktop.DBus.Properties"

static void (*ring)(void);
static _Atomic uint64_t wants, blink;
static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t done = PTHREAD_COND_INITIALIZER;
static bool there;

static void turn(uint64_t bit, int on) { if (on) atomic_fetch_or(&wants, bit); else atomic_fetch_and(&wants, ~bit); }

// A value may stand in a variant in a variant.
static void learn(const Bus *b, const char *space, const char *key, BusIter value) {
    BusIter in;
    int kind;
    uint32_t n = 0;
    while ((kind = b->message_iter_get_arg_type(&value)) == VARIANT) { b->message_iter_recurse(&value, &in); value = in; }
    if (kind != UINT && kind != INT && kind != BOOL) return;
    b->message_iter_get_basic(&value, &n);
    if (!strcmp(space, "org.freedesktop.appearance")) {
        // 1 is dark, 2 light, 0 as usual: that is light on these desktops.
        if (!strcmp(key, "color-scheme")) turn(LIGHT, n != 1);
        if (!strcmp(key, "contrast")) turn(CONTRAST, n == 1);
    } else if (!strcmp(space, "org.gnome.desktop.interface")) {
        if (!strcmp(key, "cursor-blink")) turn(STILL, !n);
        if (!strcmp(key, "cursor-blink-time") && n >= 100 && n <= 10000) atomic_store(&blink, n / 2);
    }
}

static void learn_all(const Bus *b, BusMessage *m) {
    BusIter top, spaces, space, keys, key;
    const char *name, *of;
    if (!b->message_iter_init(m, &top) || b->message_iter_get_arg_type(&top) != ARRAY) return;
    for (b->message_iter_recurse(&top, &spaces); b->message_iter_get_arg_type(&spaces) == ENTRY; b->message_iter_next(&spaces)) {
        b->message_iter_recurse(&spaces, &space);
        b->message_iter_get_basic(&space, &of);
        b->message_iter_next(&space);
        for (b->message_iter_recurse(&space, &keys); b->message_iter_get_arg_type(&keys) == ENTRY; b->message_iter_next(&keys)) {
            b->message_iter_recurse(&keys, &key);
            b->message_iter_get_basic(&key, &name);
            b->message_iter_next(&key);
            learn(b, of, name, key);
        }
    }
}

static void answered(void) { pthread_mutex_lock(&lock); there = true; pthread_cond_signal(&done); pthread_mutex_unlock(&lock); }

static uint32_t ask(const Bus *b, BusConnection *c, BusMessage *m) {
    uint32_t serial = 0;
    b->connection_send(c, m, &serial);
    b->message_unref(m);
    return serial;
}

// A reader sets one of the two when it starts. Where no such service runs nobody listens, and this starts none.
static const char *const SAYS[] = { "IsEnabled", "ScreenReaderEnabled" };
static void ask_reader(const Bus *b, BusConnection *c, uint32_t asked[2]) {
    for (int i = 0; i < 2; i++) {
        const char *of = "org.a11y.Status";
        BusMessage *m = b->message_new_method_call(READERS, "/org/a11y/bus", PROPERTIES, "Get");
        b->message_append_args(m, STRING, &of, STRING, &SAYS[i], END);
        b->message_set_auto_start(m, 0);
        asked[i] = ask(b, c, m);
    }
}

static bool is_yes(const Bus *b, BusMessage *m) {
    BusIter at, in;
    uint32_t yes = 0;
    if (b->message_get_type(m) != ANSWER || !b->message_iter_init(m, &at) || b->message_iter_get_arg_type(&at) != VARIANT) return false;
    b->message_iter_recurse(&at, &in);
    if (b->message_iter_get_arg_type(&in) == BOOL) b->message_iter_get_basic(&in, &yes);
    return yes;
}

static void changed(const Bus *b, BusMessage *m) {
    BusIter at;
    const char *space, *key;
    if (!b->message_iter_init(m, &at) || b->message_iter_get_arg_type(&at) != STRING) return;
    b->message_iter_get_basic(&at, &space);
    b->message_iter_next(&at);
    if (b->message_iter_get_arg_type(&at) != STRING) return;
    b->message_iter_get_basic(&at, &key);
    b->message_iter_next(&at);
    learn(b, space, key, at);
    ring();
}

static void listen(void) {
    const Bus *b = letters_bus();
    BusConnection *c = b ? letters_session(b) : NULL;
    if (!c) return;
    b->bus_add_match(c, "type='signal',interface='" SETTINGS "',member='SettingChanged'", NULL);
    b->bus_add_match(c, "type='signal',path='/org/a11y/bus',interface='" PROPERTIES "'", NULL);
    b->bus_add_match(c, "type='signal',sender='org.freedesktop.DBus',member='NameOwnerChanged',arg0='" READERS "'", NULL);
    BusMessage *m = b->message_new_method_call(DESK, "/org/freedesktop/portal/desktop", SETTINGS, "ReadAll");
    const char *spaces[] = { "org.freedesktop.appearance", "org.gnome.desktop.interface" }, **all = spaces;
    b->message_append_args(m, ARRAY, STRING, &all, 2, END);
    uint32_t desk = ask(b, c, m), reader[2];
    bool on[2] = { false, false };
    ask_reader(b, c, reader);
    while (b->connection_read_write(c, -1)) while ((m = b->connection_pop_message(c))) {
        uint32_t to = b->message_get_reply_serial(m);
        if (to && to == desk) {
            if (b->message_get_type(m) == ANSWER) learn_all(b, m);
            answered();
            ring();
        }
        for (int i = 0; i < 2; i++) if (to && to == reader[i]) {
            on[i] = is_yes(b, m);
            if (on[0] || on[1] || atomic_load(&wants) & READER) { turn(READER, on[0] || on[1]); ring(); }
        }
        if (b->message_is_signal(m, SETTINGS, "SettingChanged")) changed(b, m);
        if (b->message_is_signal(m, PROPERTIES, "PropertiesChanged") || b->message_is_signal(m, "org.freedesktop.DBus", "NameOwnerChanged")) ask_reader(b, c, reader);
        b->message_unref(m);
    }
}

static void *run(void *none) { listen(); answered(); return none; }

// The first window shall have the right look at once, so this waits for the answer, but not for a desktop that is slow.
static void start(void) {
    pthread_t t;
    if (pthread_create(&t, NULL, run, NULL)) return;
    pthread_detach(t);
    struct timespec until;
    clock_gettime(CLOCK_REALTIME, &until);
    until.tv_nsec += PATIENCE_MS * 1000000;
    if (until.tv_nsec >= 1000000000) { until.tv_sec++; until.tv_nsec -= 1000000000; }
    pthread_mutex_lock(&lock);
    while (!there && !pthread_cond_timedwait(&done, &lock, &until)) {}
    pthread_mutex_unlock(&lock);
}

// The bits of `user_wants` in host. Nothing until the desktop has answered: a dark look. `changed` is called from another thread.
uint64_t letters_desk_wants(void (*changed)(void)) {
    static pthread_once_t once = PTHREAD_ONCE_INIT;
    ring = changed;
    pthread_once(&once, start);
    return atomic_load(&wants);
}
uint64_t letters_desk_blink(void) { return atomic_load(&blink); }
