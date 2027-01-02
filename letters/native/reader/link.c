// The way to the bus of the screen readers. A thread opens it and then only says when something has come: all else happens on the thread of the windows.
#include "reader.h"
#include <poll.h>
#include <pthread.h>
#include <stdatomic.h>
#include <stdlib.h>
#include <string.h>
#include <sys/eventfd.h>
#include <unistd.h>

enum { PATIENCE_MS = 2000, WAITING = 32, HAS_ASKED = 1, HAS_MOVED = 2 };

static BusConnection *opened; // by the thread, for `line`
static _Atomic bool ready, news, lost;
static int again = -1;        // rings when all that came was read, or when it is over
static _Atomic bool over;
static pthread_t thread;
static bool on;
static struct { BusMessage *m; Question q; uint64_t node, host, turn; } waiting[WAITING];
static size_t waits;
static BusMessage *asked;
static int64_t asked_kind;
static uint64_t had; // HAS_ASKED, HAS_MOVED

// The address of the other bus, that only readers and programs are on. Null: there is none.
static char *address(void) {
    BusConnection *c = letters_session(bus);
    if (!c) return NULL;
    BusMessage *m = bus->message_new_method_call("org.a11y.Bus", "/org/a11y/bus", "org.a11y.Bus", "GetAddress");
    BusMessage *r = bus->connection_send_with_reply_and_block(c, m, PATIENCE_MS, NULL);
    const char *at = NULL;
    if (r) bus->message_get_args(r, NULL, STRING, &at, END);
    char *out = at && *at ? strdup(at) : NULL;
    if (r) bus->message_unref(r);
    bus->message_unref(m);
    bus->connection_close(c);
    bus->connection_unref(c);
    return out;
}

static void leave(BusConnection *c) { if (c) { bus->connection_close(c); bus->connection_unref(c); } }

static BusConnection *enter(void) {
    char *at = address();
    BusConnection *c = at ? bus->connection_open_private(at, NULL) : NULL;
    free(at);
    if (!c) return NULL;
    bus->connection_set_exit_on_disconnect(c, 0);
    if (bus->bus_register(c, NULL)) return c;
    leave(c);
    return NULL;
}

static void *run(void *none) {
    (void)none;
    opened = enter();
    int fd = -1;
    if (!opened || !bus->connection_get_unix_fd(opened, &fd)) { atomic_store(&lost, true); return NULL; }
    atomic_store(&ready, true);
    hooks.wake();
    struct pollfd all[2] = { { .fd = fd, .events = POLLIN }, { .fd = again, .events = POLLIN } };
    while (!atomic_load(&over)) {
        if (poll(all, 2, -1) < 0) continue;
        if (all[1].revents) (void)!read(again, &(uint64_t){ 0 }, 8);
        if (!(all[0].revents)) continue;
        atomic_store(&news, true);
        hooks.wake();
        struct pollfd done = { .fd = again, .events = POLLIN };
        while (atomic_load(&news) && !atomic_load(&over)) if (poll(&done, 1, -1) > 0) (void)!read(again, &(uint64_t){ 0 }, 8);
    }
    return NULL;
}

static char *copied(const char *from, size_t n) {
    char *s = malloc(n + 1);
    if (!s) return NULL;
    memcpy(s, from, n);
    s[n] = 0;
    // A string of the bus ends at the first zero.
    for (size_t i = 0; i < n; i++) if (!s[i]) s[i] = ' ';
    return s;
}

static void hang_up(void) {
    while (waits) bus->message_unref(waiting[--waits].m);
    if (asked) bus->message_unref(asked);
    asked = NULL;
    forget_all();
    leave(line);
    line = NULL;
}

// Says when a reader comes and goes.
void reader_listen(uint64_t now, const Hooks *given) {
    if (on == (now != 0) || !(bus = letters_bus())) return;
    if (now) {
        hooks = *given;
        if (again < 0) again = eventfd(0, EFD_NONBLOCK | EFD_CLOEXEC);
        atomic_store(&over, false), atomic_store(&ready, false), atomic_store(&news, false), atomic_store(&lost, false);
        opened = NULL;
        if (pthread_create(&thread, NULL, run, NULL)) return;
    } else {
        atomic_store(&over, true);
        (void)!write(again, &(uint64_t){ 1 }, 8);
        pthread_join(thread, NULL);
        if (!line) line = opened;
        hang_up();
    }
    on = now;
}

// The registry asks us before it has answered, so this must not wait on the thread of the windows with anything but this line.
static void join_in(void) {
    Place root = { .root = true };
    BusMessage *m = bus->message_new_method_call("org.a11y.atspi.Registry", ROOT, "org.a11y.atspi.Socket", "Embed");
    BusIter it;
    bus->message_iter_init_append(m, &it);
    put_ref(&it, root);
    bus->connection_send(line, m, NULL);
    bus->message_unref(m);
    bus->connection_flush(line);
}

static void send_out(BusMessage *m) { if (m) { bus->connection_send(line, m, NULL); bus->message_unref(m); } }

uint64_t reader_ready(void) {
    if (!on) return 0;
    if (!line && atomic_load(&ready)) { line = opened; join_in(); }
    return line && !atomic_load(&lost);
}

// To write all, libdbus reads too. What came with that does not ring again.
static void flush(void) {
    bus->connection_flush(line);
    if (!bus->connection_get_dispatch_status(line)) hooks.wake();
}

static void drain(void) {
    if (!bus->connection_read_write(line, 0)) { atomic_store(&lost, true); return; }
    for (BusMessage *m; (m = bus->connection_pop_message(line));) {
        Question q = { 0 };
        if (bus->message_get_type(m) == CALL) had |= HAS_ASKED;
        if (bus->message_get_type(m) == CALL && answer(m, &q)) {
            Place p = place_of(bus->message_get_path(m));
            if (waits < WAITING) { waiting[waits].m = m, waiting[waits].q = q, waiting[waits].node = p.node->id, waiting[waits].host = p.win->host, waiting[waits++].turn = turn; hooks.wake(); continue; }
            refuse(m);
        }
        bus->message_unref(m);
    }
}

// Reads all that has come, and answers what needs no text.
static void pump(void) {
    if (atomic_load(&lost)) return;
    do { atomic_store(&news, false); drain(); } while (atomic_load(&news));
    // Without the other end the thread has nothing more to say, and sleeps until the reader is off.
    if (atomic_load(&lost)) { atomic_store(&news, true); return; }
    (void)!write(again, &(uint64_t){ 1 }, 8);
    flush();
}

// Once in each turn, after the windows were told: those that were not are gone. What nobody has answered since the last turn gets a no. What was since the last time?
uint64_t reader_turn(void) {
    if (!line) return 0;
    for (size_t i = win_count; i-- > 0;) if (wins[i].turn != turn) drop_win(i);
    turn++;
    size_t kept = 0;
    for (size_t i = 0; i < waits; i++) if (waiting[i].turn + 2 < turn) { refuse(waiting[i].m); bus->message_unref(waiting[i].m); } else waiting[kept++] = waiting[i];
    waits = kept;
    pump();
    uint64_t out = had;
    had = 0;
    return out;
}

// The next question for a text of the app, 0 for none. `into`: kind, a, b, c. `at`: a point, in points from the corner of the window.
uint64_t reader_next(uint64_t host, uint64_t node, int64_t *into, size_t n, float *at, size_t m) {
    if (!line || n < 4 || m < 2) return 0;
    for (int look = 0; look < 2; look++) {
        for (size_t i = 0; i < waits; i++) if (waiting[i].host == host && waiting[i].node == node) {
            Question q = waiting[i].q;
            asked = waiting[i].m, asked_kind = q.kind;
            memmove(&waiting[i], &waiting[i + 1], (--waits - i) * sizeof *waiting);
            into[0] = q.kind, into[1] = q.a, into[2] = q.b, into[3] = q.c;
            at[0] = (float)q.x, at[1] = (float)q.y;
            return 1;
        }
        if (!look) pump();
    }
    return 0;
}

// The box is in points from the corner of the window.
void reader_answer(int64_t from, int64_t to, float x, float y, float w, float h, const uint8_t *text, size_t n) {
    if (!asked) return;
    char *s = copied((const char *)text, n);
    if (s) answer_text(asked, (int32_t)from, (int32_t)to, (float[4]){ x, y, w, h }, s); else refuse(asked);
    free(s);
    if (asked_kind == GO) { had |= HAS_MOVED; hooks.wake(); }
    bus->message_unref(asked);
    asked = NULL;
    flush();
}
