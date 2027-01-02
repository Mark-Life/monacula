// What the user has set for the whole desktop, from org.freedesktop.portal.Settings: GNOME, KDE and others answer it. One thread asks and then listens.
#include "bus.h"
#include <pthread.h>
#include <stdatomic.h>
#include <stdbool.h>
#include <stddef.h>
#include <string.h>
#include <time.h>

enum { PATIENCE_MS = 100, STILL = 2, CONTRAST = 4, LIGHT = 8, ARRAY = 'a', ENTRY = 'e', VARIANT = 'v', STRING = 's', UINT = 'u', INT = 'i', BOOL = 'b', END = 0 };
#define DESK "org.freedesktop.portal.Desktop"
#define SETTINGS "org.freedesktop.portal.Settings"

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

static void listen(void) {
    const Bus *b = letters_bus();
    BusConnection *c = b ? letters_session(b) : NULL;
    if (!c) return;
    b->bus_add_match(c, "type='signal',interface='" SETTINGS "',member='SettingChanged'", NULL);
    BusMessage *m = b->message_new_method_call(DESK, "/org/freedesktop/portal/desktop", SETTINGS, "ReadAll");
    const char *spaces[] = { "org.freedesktop.appearance", "org.gnome.desktop.interface" }, **all = spaces;
    b->message_append_args(m, ARRAY, STRING, &all, 2, END);
    BusMessage *r = b->connection_send_with_reply_and_block(c, m, 25000, NULL);
    b->message_unref(m);
    if (!r) return;
    learn_all(b, r);
    b->message_unref(r);
    answered();
    ring();
    while (b->connection_read_write(c, -1)) while ((m = b->connection_pop_message(c))) {
        BusIter at;
        const char *space, *key;
        if (b->message_is_signal(m, SETTINGS, "SettingChanged") && b->message_iter_init(m, &at) && b->message_iter_get_arg_type(&at) == STRING) {
            b->message_iter_get_basic(&at, &space);
            b->message_iter_next(&at);
            if (b->message_iter_get_arg_type(&at) == STRING) {
                b->message_iter_get_basic(&at, &key);
                b->message_iter_next(&at);
                learn(b, space, key, at);
                ring();
            }
        }
        b->message_unref(m);
    }
    return;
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
