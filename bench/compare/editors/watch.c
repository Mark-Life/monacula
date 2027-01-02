// watch [-c CORES] STEPS -- COMMAND...: starts a program on $DISPLAY and looks at it from outside, as a camera would.
// It reads the middle of the screen over and over and compares pictures. It presses keys with XTEST. It knows nothing of the program.
//   open S       waits until text stands there and nothing has moved for S seconds: when did the text come, when the last picture?
//   keys NAME N  presses a key N times: how long until the picture changes?
//   once NAME S  presses it once: until the first change, and until nothing has moved for S seconds
//   press NAME N presses it N times and waits until the picture stands still. Nothing is said.
//   calm         waits until the program takes less than 30% of one core for a second: when did that begin?
//   memory S     waits S seconds: PSS of the program and all that it has started
//   shot FILE    the whole screen as PPM
// NAME: an X key, with `ctrl+` before it if you want. Output: one line for each step, ms or MB. `-` is "did not happen".
#define _GNU_SOURCE
#include <X11/Xlib.h>
#include <X11/Xutil.h>
#include <X11/extensions/XShm.h>
#include <X11/extensions/XTest.h>
#include <dirent.h>
#include <sched.h>
#include <signal.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ipc.h>
#include <sys/prctl.h>
#include <sys/shm.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

enum { FRAMES = 3000, LIMIT = 120 };
typedef struct { double at; uint32_t *px; } Frame;

static Display *dpy;
static XImage *img;
static XShmSegmentInfo seg;
static int X, Y, W, H;
static double began;
static pid_t child;

static double now(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec * 1e3 + t.tv_nsec / 1e6; }
static void nap(double ms) { struct timespec t = { (time_t)(ms / 1e3), (long)((ms - 1e3 * (long)(ms / 1e3)) * 1e6) }; nanosleep(&t, 0); }
static size_t bytes(void) { return (size_t)W * H * 4; }

static uint32_t *look(void) {
    XShmGetImage(dpy, DefaultRootWindow(dpy), img, X, Y, AllPlanes);
    return (uint32_t *)img->data;
}

// A caret that blinks is no change: at least 5 points wide.
static int differs(const uint32_t *a, const uint32_t *b) {
    if (!memcmp(a, b, bytes())) return 0;
    int lo = W, hi = -1;
    for (int y = 0; y < H; y++) {
        const uint32_t *p = a + (size_t)y * W, *q = b + (size_t)y * W;
        if (!memcmp(p, q, (size_t)W * 4)) continue;
        for (int x = 0; x < W; x++) if ((p[x] ^ q[x]) & 0xffffff) { if (x < lo) lo = x; if (x > hi) hi = x; }
        if (hi - lo >= 4) return 1;
    }
    return 0;
}

static uint32_t ground(const uint32_t *p) {
    uint32_t best = 0, pick = 0;
    for (int i = 0; i < 64; i++) {
        uint32_t c = p[(size_t)i * W * H / 64] & 0xffffff, n = 0;
        for (size_t k = 0; k < (size_t)W * H; k += 97) n += (p[k] & 0xffffff) == c;
        if (n > best) { best = n; pick = c; }
    }
    return pick;
}

static int inked(uint32_t p, uint32_t g) {
    for (int s = 0; s < 24; s += 8) if (abs((int)(p >> s & 255) - (int)(g >> s & 255)) > 40) return 1;
    return 0;
}

static double ink(const uint32_t *p) {
    uint32_t g = ground(p); size_t n = 0;
    for (size_t k = 0; k < (size_t)W * H; k++) n += inked(p[k], g);
    return (double)n / ((double)W * H);
}

// The letters of the last picture stand in this one too, in whatever color.
static int same_text(const uint32_t *p, const uint32_t *last) {
    uint32_t g = ground(p), e = ground(last); size_t both = 0, one = 0, all = 0;
    for (size_t k = 0; k < (size_t)W * H; k++) { int a = inked(p[k], g), b = inked(last[k], e); both += a && b; one += a && !b; all += b; }
    return both >= 0.9 * all && one <= 0.2 * all;
}

static int gone(void) { return waitpid(child, 0, WNOHANG) == child; }

// Its processes are ours too, also those whose parent has ended.
static int ours(int pid) {
    for (int i = 0; i < 64 && pid > 1; i++) {
        if (pid == getpid()) return 1;
        char path[64], line[512]; snprintf(path, sizeof path, "/proc/%d/stat", pid);
        FILE *f = fopen(path, "r");
        if (!f) return 0;
        char *end = fgets(line, sizeof line, f) ? strrchr(line, ')') : 0;
        fclose(f);
        if (!end || sscanf(end + 1, " %*c %d", &pid) != 1) return 0;
    }
    return 0;
}

static long ticks(void) {
    long sum = 0;
    DIR *d = opendir("/proc");
    for (struct dirent *e; (e = readdir(d));) {
        int pid = atoi(e->d_name);
        if (pid <= 1 || pid == getpid() || !ours(pid)) continue;
        char path[64], line[512]; snprintf(path, sizeof path, "/proc/%d/stat", pid);
        FILE *f = fopen(path, "r");
        if (!f) continue;
        long user = 0, kernel = 0;
        char *end = fgets(line, sizeof line, f) ? strrchr(line, ')') : 0;
        if (end && sscanf(end + 1, " %*c %*d %*d %*d %*d %*d %*u %*u %*u %*u %*u %ld %ld", &user, &kernel) == 2) sum += user + kernel;
        fclose(f);
    }
    closedir(d);
    return sum;
}

// Looks four times a second how much it has worked. `busy`: the last time that it was more than 30% of one core.
static double busy, sampled;
static long worked;
static void sample(void) {
    double t = now();
    if (t - sampled < 250) return;
    long is = ticks();
    if ((double)(is - worked) * 1e3 / (double)sysconf(_SC_CLK_TCK) > 0.3 * (t - sampled)) busy = t;
    worked = is; sampled = t;
}

static void calm_step(void) {
    for (double from = now(); now() - busy < 1000; nap(50)) {
        sample();
        if (now() - from > LIMIT * 1e3) { puts("calm\t-"); return; }
    }
    printf("calm\t%.0f\n", busy - began);
}

static void open_step(double still) {
    Frame *f = calloc(FRAMES, sizeof *f);
    int n = 0;
    for (;;) {
        uint32_t *p = look(); double t = now();
        if (!n || (n < FRAMES && differs(p, f[n - 1].px))) { f[n].at = t; f[n].px = malloc(bytes()); memcpy(f[n++].px, p, bytes()); }
        else if (t - f[n - 1].at > still * 1e3 && ink(f[n - 1].px) > 0.03) break;
        if (gone()) { puts("open\t-\t-"); exit(1); }
        if (t - began > LIMIT * 1e3) { puts("open\t-\t-"); exit(1); }
        sample();
        nap(1);
    }
    int text = n - 1;
    for (int i = 0; i < n; i++) if (ink(f[i].px) > 0.01 && same_text(f[i].px, f[n - 1].px)) { text = i; break; }
    printf("open\t%.0f\t%.0f\n", f[text].at - began, f[n - 1].at - began);
    for (int i = 0; i < n; i++) free(f[i].px);
    free(f);
}

static void press(const char *name) {
    int ctrl = !strncmp(name, "ctrl+", 5);
    KeyCode c = XKeysymToKeycode(dpy, XStringToKeysym(name + (ctrl ? 5 : 0))), m = XKeysymToKeycode(dpy, XStringToKeysym("Control_L"));
    if (ctrl) XTestFakeKeyEvent(dpy, m, True, 0);
    XTestFakeKeyEvent(dpy, c, True, 0);
    XTestFakeKeyEvent(dpy, c, False, 0);
    if (ctrl) XTestFakeKeyEvent(dpy, m, False, 0);
    XFlush(dpy);
}

// Until nothing has moved for `still` seconds. Gives the time of the last change.
static double rest(double still, uint32_t *was) {
    double last = now(), from = last;
    for (;;) {
        uint32_t *p = look(); double t = now();
        if (differs(p, was)) { memcpy(was, p, bytes()); last = t; }
        if (t - last > still * 1e3 || t - from > LIMIT * 1e3) return last;
        nap(2);
    }
}

static double until_change(const char *name, uint32_t *was) {
    memcpy(was, look(), bytes());
    double a = now();
    press(name);
    for (;;) {
        uint32_t *p = look(); double t = now();
        if (differs(p, was)) { memcpy(was, p, bytes()); return t - a; }
        if (t - a > 20e3) return -1;
        nap(0.5);
    }
}

static int by_size(const void *a, const void *b) { double x = *(const double *)a, y = *(const double *)b; return (x > y) - (x < y); }

static void keys_step(const char *name, int n) {
    uint32_t *was = malloc(bytes());
    double *all = calloc((size_t)n, sizeof *all);
    int missed = 0;
    for (int i = 0; i < n && missed < 2; i++) {
        memcpy(was, look(), bytes());
        rest(0.15, was);
        // Not always at the same place between two refreshes.
        nap(i * 7 % 17);
        all[i] = until_change(name, was);
        if (all[i] < 0) { missed++; all[i] = 20e3; }
    }
    if (missed > 1) printf("keys %s\t-\t-\n", name);
    else { qsort(all, (size_t)n, sizeof *all, by_size); printf("keys %s\t%.1f\t%.1f\n", name, all[n / 2], all[n - 1]); }
    free(all);
    free(was);
}

static void once_step(const char *name, double still) {
    uint32_t *was = malloc(bytes());
    double a = now(), first = until_change(name, was);
    if (first < 0) printf("once %s\t-\t-\n", name); else printf("once %s\t%.0f\t%.0f\n", name, first, rest(still, was) - a);
    free(was);
}

static void memory_step(double wait) {
    nap(wait * 1e3);
    long kb = 0; int count = 0, hidden = 0;
    DIR *d = opendir("/proc");
    for (struct dirent *e; (e = readdir(d));) {
        int pid = atoi(e->d_name);
        if (pid <= 1 || pid == getpid() || !ours(pid)) continue;
        char path[64], line[256]; snprintf(path, sizeof path, "/proc/%d/smaps_rollup", pid);
        long got = -1;
        FILE *f = fopen(path, "r");
        if (f) { while (fgets(line, sizeof line, f)) if (sscanf(line, "Pss: %ld", &got) == 1) break; fclose(f); }
        if (got < 0) hidden++; else { kb += got; count++; }
    }
    closedir(d);
    printf("memory\t%.1f\t%d%s\n", kb / 1024.0, count, hidden ? " and hidden ones" : "");
}

static void shot(const char *file) {
    Screen *s = DefaultScreenOfDisplay(dpy);
    XImage *i = XGetImage(dpy, DefaultRootWindow(dpy), 0, 0, (unsigned)s->width, (unsigned)s->height, AllPlanes, ZPixmap);
    FILE *f = fopen(file, "wb");
    fprintf(f, "P6 %d %d 255\n", s->width, s->height);
    for (int y = 0; y < s->height; y++) for (int x = 0; x < s->width; x++) { unsigned long p = XGetPixel(i, x, y); fputc((int)(p >> 16 & 255), f); fputc((int)(p >> 8 & 255), f); fputc((int)(p & 255), f); }
    fclose(f);
    XDestroyImage(i);
}

static void stop(void) {
    signal(SIGTERM, SIG_IGN);
    for (int turn = 0; turn < 50; turn++) {
        int left = 0;
        DIR *d = opendir("/proc");
        for (struct dirent *e; (e = readdir(d));) { int pid = atoi(e->d_name); if (pid > 1 && pid != getpid() && ours(pid)) { kill(pid, turn < 30 ? SIGTERM : SIGKILL); left++; } }
        closedir(d);
        while (waitpid(-1, 0, WNOHANG) > 0) {}
        if (!left) return;
        nap(100);
    }
}

int main(int argc, char **argv) {
    int i = 1, end = 1;
    while (end < argc && strcmp(argv[end], "--")) end++;
    if (end + 1 >= argc || !(dpy = XOpenDisplay(0))) { fputs("usage: DISPLAY=:N watch [-c CORES] STEPS -- COMMAND...\n", stderr); return 2; }
    cpu_set_t cores; int pin = 0;
    if (!strcmp(argv[1], "-c")) { int a, b; if (sscanf(argv[2], "%d-%d", &a, &b) != 2) return 2; CPU_ZERO(&cores); for (; a <= b; a++) CPU_SET(a, &cores); pin = 1; i = 3; }
    Screen *s = DefaultScreenOfDisplay(dpy);
    X = s->width * 30 / 100; W = s->width * 40 / 100; Y = s->height * 15 / 100; H = s->height * 70 / 100;
    img = XShmCreateImage(dpy, DefaultVisualOfScreen(s), (unsigned)DefaultDepthOfScreen(s), ZPixmap, 0, &seg, (unsigned)W, (unsigned)H);
    seg.shmid = shmget(IPC_PRIVATE, (size_t)img->bytes_per_line * H, IPC_CREAT | 0600);
    seg.shmaddr = img->data = shmat(seg.shmid, 0, 0);
    XShmAttach(dpy, &seg); XSync(dpy, False); shmctl(seg.shmid, IPC_RMID, 0);
    setvbuf(stdout, 0, _IOLBF, 0);
    prctl(PR_SET_CHILD_SUBREAPER, 1);
    began = busy = sampled = now();
    child = fork();
    if (!child) { dup2(2, 1); if (pin) sched_setaffinity(0, sizeof cores, &cores); execvp(argv[end + 1], argv + end + 1); _exit(127); }
    atexit(stop);
    while (i < end) {
        char *step = argv[i++];
        if (!strcmp(step, "open")) open_step(atof(argv[i++]));
        else if (!strcmp(step, "keys")) { keys_step(argv[i], atoi(argv[i + 1])); i += 2; }
        else if (!strcmp(step, "once")) { once_step(argv[i], atof(argv[i + 1])); i += 2; }
        else if (!strcmp(step, "press")) { uint32_t *was = malloc(bytes()); memcpy(was, look(), bytes()); for (int k = atoi(argv[i + 1]); k-- > 0; nap(30)) press(argv[i]); i += 2; rest(0.3, was); free(was); }
        else if (!strcmp(step, "calm")) calm_step();
        else if (!strcmp(step, "memory")) memory_step(atof(argv[i++]));
        else if (!strcmp(step, "shot")) shot(argv[i++]);
        else { fprintf(stderr, "no step: %s\n", step); return 2; }
    }
    return 0;
}
