// The app's end of the line: what terminals and later starts ask for. See line.h.
#include "line.h"
#include <stdlib.h>

void files_wake(void);

enum { MOST = 257 << 20, VISITS = 256 };

typedef struct Item { struct Item *next; int visit; size_t len; char bytes[]; } Item;
// `queued`: not taken by the app yet. `left`: not closed yet.
typedef struct { Line line; int queued, left; bool used, waits, told, bad; } Visit;

static Visit visits[VISITS];
static Item *asked, **last = &asked;

#ifdef _WIN32
static SRWLOCK lock = SRWLOCK_INIT;
static void enter(void) { AcquireSRWLockExclusive(&lock); }
static void leave(void) { ReleaseSRWLockExclusive(&lock); }
#define THREAD static DWORD WINAPI
static bool spawn(LPTHREAD_START_ROUTINE f, void *x) { HANDLE t = CreateThread(NULL, 0, f, x, 0, NULL); if (t) CloseHandle(t); return t; }
static void rest(void) { Sleep(10); }
#else
#include <pthread.h>
static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static void enter(void) { pthread_mutex_lock(&lock); }
static void leave(void) { pthread_mutex_unlock(&lock); }
#define THREAD static void *
static bool spawn(void *(*f)(void *), void *x) { pthread_t t; bool ok = !pthread_create(&t, NULL, f, x); if (ok) pthread_detach(t); return ok; }
static void rest(void) { usleep(10000); }
#endif

static bool read_all(Line l, char *into, size_t n) {
    for (size_t k; n; into += k, n -= k) if (!(k = line_read(l, into, n))) return false;
    return true;
}

// All of a request, or nothing of it.
static bool put(Line line, const char *s, size_t len) {
    bool waits = len > 1 && s[0] == 'w' && !s[1];
    Item *first = NULL, **end = &first;
    int count = 0, v = 0;
    bool ok = true;
    for (size_t at = waits ? 2 : 0; at < len;) {
        size_t to = s[at] == 't' ? len : at + strnlen(s + at, len - at);
        // `door_next` gives 0 for "nothing there", so an item is never empty.
        Item *x = to > at ? malloc(sizeof *x + to - at) : NULL;
        if (!x) { ok = false; break; }
        *x = (Item){ .len = to - at };
        memcpy(x->bytes, s + at, to - at);
        *end = x, end = &x->next, count++;
        at = to + 1;
    }
    enter();
    while (v < VISITS && visits[v].used) v++;
    ok = ok && v < VISITS && count;
    if (ok) {
        visits[v] = (Visit){ line, count, count, true, waits, false, false };
        for (Item *x = first; x; x = x->next) x->visit = v;
        *last = first, last = end;
    }
    leave();
    if (!ok) for (Item *x; (x = first); free(x)) first = x->next;
    return ok;
}

// One line that hangs holds up no other.
THREAD hear(void *arg) {
    Line l = (Line)(intptr_t)arg;
    uint8_t head[8];
    uint64_t n = 0;
    char *all = NULL;
    bool ok = read_all(l, (char *)head, 8);
    for (int i = 0; ok && i < 8; i++) n |= (uint64_t)head[i] << 8 * i;
    ok = ok && n && n < MOST && (all = malloc(n)) && read_all(l, all, n) && put(l, all, n);
    free(all);
    if (ok) files_wake(); else line_close(l);
    return 0;
}

static _Atomic bool owned;

THREAD serve(void *arg) {
    (void)arg;
    // On a Mac: the disk may be slow, and the app of before may still be ending.
    for (int i = 0; !owned && !(owned = line_own()); i++) { if (i == 500) return 0; rest(); }
    for (;;) { Line l = line_accept(); if (!spawn(hear, (void *)(intptr_t)l)) line_close(l); }
}

// `folder`: with a zero behind it. 1: this is the app from now on. 0: another one has the door. 2: there can be none.
uint64_t door_open(const uint8_t *folder, size_t n) {
    if (n < 2 || !line_name((const char *)folder)) return 2;
#ifndef __APPLE__
    bool refused = false;
    if (!(owned = line_own())) {
        for (int i = 0; i < 100 && !refused; i++) {
            Line l = line_knock(&refused);
            if (l != LINE_NONE) { line_close(l); return 0; }
            if ((owned = line_own())) break;
            rest();
        }
        if (!owned) return 2;
    }
#endif
    return spawn(serve, NULL) ? 1 : 2;
}

// To the app that has the door. 0 or 1: done, and that is how it ended. 2: there is no such app any more.
uint64_t door_ask(const uint8_t *request, size_t n) {
    bool refused = false;
    Line l = line_knock(&refused);
    return l == LINE_NONE ? LINE_LOST : (uint64_t)line_ask(l, (const char *)request, n, NULL);
}

// The length of the next one: "n", "f" and a path, or "t" and a text. 0: none. `room` may be too small: then nothing is taken.
// `visit`: for `door_leave`, 0 when nobody waits.
uint64_t door_next(uint8_t *into, size_t room, uint64_t *visit, size_t one) {
    enter();
    Item *x = asked;
    size_t n = x ? x->len : 0;
    if (x && n <= room && one) {
        memcpy(into, x->bytes, n);
        visits[x->visit].queued--;
        *visit = visits[x->visit].waits ? (uint64_t)x->visit + 1 : 0;
        if (!(asked = x->next)) last = &asked;
        free(x);
    }
    leave();
    return n;
}

// The app has windows for all that it took.
void door_took(void) {
    enter();
    for (Visit *v = visits; v < visits + VISITS; v++) {
        if (!v->used || v->told || v->queued) continue;
        v->told = true;
        line_send(v->line, "+", 1);
        if (!v->waits) { line_close(v->line); v->used = false; }
    }
    leave();
}

// One of its texts is closed, or never came (`good` is 0). With the last one the command ends.
void door_leave(uint64_t visit, uint64_t good) {
    if (!visit || visit > VISITS) return;
    enter();
    Visit *v = &visits[visit - 1];
    if (!good) v->bad = true;
    if (v->used && --v->left == 0) { line_send(v->line, v->told ? "" : "+", !v->told); line_send(v->line, v->bad ? "1" : "0", 1); line_close(v->line); v->used = false; }
    leave();
}

void door_close(void) { if (owned) line_end(); }
