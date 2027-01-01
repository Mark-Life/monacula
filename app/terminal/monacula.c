// The command `monacula` in a terminal. It hands files to the app that runs, or starts it.
//   monacula [--wait] FILE[:LINE[:COLUMN]]... | -
// With --wait it ends when their windows are closed: 0, or 1 when the app ended before. `-` is what comes through the pipe.
// All other options go to the program of the app itself.
#include "../native/line.h"
#include <stdlib.h>

enum { ROOM = 4096, PIPED = 256 << 20 };

static int fail(const char *what, const char *why) { fprintf(stderr, "monacula: %s: %s\n", what, why); return 1; }

// Each system gives:
//   bool sys_find(void)                      the app. False: it has said why not
//   int sys_run(int n, char **all)           its program, with these words
//   const char *sys_state(void)              its folder, NULL when there is none
//   const char *sys_whole(name, out, room)   a whole path, because the app looks from another folder. The file may be new to it, but has to be there. Else why not
//   void sys_start(void), int sys_failed(void)   starts it with an open door; 1 when it has ended and has said why, LINE_NO_DOOR when it found no place for the door
//   void sys_front(void)                     an app that ran before comes to the front, if it cannot do so by itself
//   void sys_nap(void)                       a moment
#ifdef _WIN32
#include "sys_windows.h"
#else
#include "sys_posix.h"
#ifdef __APPLE__
#include "sys_mac.h"
#else
#include "sys_linux.h"
#endif
#endif

typedef struct { char *s; size_t n, most; } Bytes;
static bool room_for(Bytes *b, size_t more) {
    if (b->n + more > b->most) {
        size_t most = 2 * (b->n + more);
        char *s = realloc(b->s, most);
        if (!s) return false;
        b->s = s, b->most = most;
    }
    return true;
}
static bool push(Bytes *b, const char *s) {
    size_t n = strlen(s) + 1;
    if (!room_for(b, n)) return false;
    memcpy(b->s + b->n, s, n);
    b->n += n;
    return true;
}

static int hand_over(const Bytes *b) {
    bool started = false;
    // An app that ends just now takes nothing any more: then a new one does.
    for (int i = 0; i < 2000; i++) {
        bool refused = false;
        Line l = line_knock(&refused);
        int end = l == LINE_NONE ? LINE_LOST : line_ask(l, b->s, b->n, started ? NULL : sys_front);
        if (end != LINE_LOST) return end;
        if (refused) return fail("the app that runs", "it belongs to another user, or to an administrator");
        if (!started) { sys_start(); started = true; }
        int failed = sys_failed();
        if (failed) return failed;
        sys_nap();
    }
    return fail("the app", "it does not answer");
}

int main(int n, char **all) {
#ifdef _WIN32
    all = sys_words(&n);
#endif
    if (!sys_find()) return 1;
    bool waits = n > 1 && !strcmp(all[1], "--wait");
    int first = waits ? 2 : 1;
    if (n > first && all[first][0] == '-' && all[first][1]) return sys_run(n, all);
    const char *state = sys_state();
    if (!state) return fail("the folder of the app", "this user has no home folder");
    if (!line_name(state)) return fail(state, "this name is too long");

    Bytes b = { 0 };
    bool pipe = false, ok = !waits || push(&b, "w");
    if (n == first) {
        if (waits) return fail("--wait", "for which file?");
#ifdef __APPLE__
        sys_start();
        return 0;
#endif
        ok = ok && push(&b, "n");
    }
    for (int i = first; i < n; i++) {
        char path[ROOM + 80] = "f";
        if (!strcmp(all[i], "-")) { pipe = true; continue; }
        const char *why = sys_whole(all[i], path + 1, sizeof path - 1);
        if (why) return fail(all[i], why);
        ok = ok && push(&b, path);
    }
    // All of the pipe is read before the app is asked: it may take long.
    if (pipe) {
        ok = ok && room_for(&b, 1 << 16);
        if (ok) b.s[b.n++] = 't';
        size_t from = b.n;
        for (size_t k = 1; ok && k; b.n += k) { ok = room_for(&b, 1 << 16); k = ok ? fread(b.s + b.n, 1, 1 << 16, stdin) : 0; if (b.n - from > PIPED) return fail("-", "more than 256 MB"); }
    }
    if (!ok) return fail("memory", "there is not enough");
    int end = hand_over(&b);
    if (end != LINE_NO_DOOR) return end;
    if (pipe) return fail(state, "the app cannot use this folder. MONACULA_STATE=FOLDER names another one");
    // Then without a door: this terminal waits until the app ends.
    fprintf(stderr, "monacula: %s: the app cannot use this folder, so unsaved texts may be lost. MONACULA_STATE=FOLDER names another one\n", state);
    return sys_run(n, all);
}
