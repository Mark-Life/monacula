// The command `monacula` in a terminal. It hands files to the app that runs, or starts it.
//   monacula [--wait] FILE[:LINE[:COLUMN]]... | -
// With --wait it ends when their windows are closed: 0, or 1 when the app ended before. `-` is what comes through the pipe.
// All other options go to the program of the app itself.
#include <errno.h>
#include <limits.h>
#include <mach-o/dyld.h>
#include <signal.h>
#include <spawn.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/un.h>
#include <sys/wait.h>
#include <unistd.h>

extern char **environ;

static int fail(const char *what, const char *why) { fprintf(stderr, "monacula: %s: %s\n", what, why); return 1; }

// The end of the name in "NAME:12" or "NAME:12:5", or NULL.
static char *spot(char *s) {
    char *at = strrchr(s, ':');
    return at && at != s && at[1] && strspn(at + 1, "0123456789") == strlen(at + 1) ? at : NULL;
}

// The app looks from another folder, so it gets whole paths. The file may be new to it, but it has to be there.
static bool whole(const char *name, char *out, size_t room) {
    char s[PATH_MAX], real[PATH_MAX], place[64] = "";
    if (strlen(name) >= sizeof s) return false;
    strcpy(s, name);
    for (int i = 0; !realpath(s, real); i++) {
        char *at = i < 2 && errno == ENOENT ? spot(s) : NULL, was[64];
        if (!at || strlen(at) + strlen(place) >= sizeof was) return false;
        snprintf(was, sizeof was, "%s%s", at, place);
        strcpy(place, was);
        *at = 0;
    }
    struct stat st;
    if (stat(real, &st)) return false;
    if (S_ISDIR(st.st_mode)) { errno = EISDIR; return false; }
    return (size_t)snprintf(out, room, "%s%s", real, place) < room;
}

static bool send_all(int fd, const void *p, size_t n) {
    for (const char *s = p; n;) {
        ssize_t k = write(fd, s, n);
        if (k < 0 && errno == EINTR) continue;
        if (k <= 0) return false;
        s += k, n -= (size_t)k;
    }
    return true;
}

static int knock(const struct sockaddr_un *a) {
    int fd = socket(AF_UNIX, SOCK_STREAM, 0);
    if (fd >= 0 && connect(fd, (const struct sockaddr *)a, sizeof *a) == 0) return fd;
    if (fd >= 0) close(fd);
    return -1;
}

// Starts the app, or brings it to the front.
static void raise_app(const char *app, const char *state) {
    char env[2 * PATH_MAX + 32];
    snprintf(env, sizeof env, "MONACULA_STATE=%s", state ? state : "");
    char *with[] = { "open", "-a", (char *)app, "--env", env, NULL }, *plain[] = { "open", "-a", (char *)app, NULL };
    pid_t p;
    if (posix_spawn(&p, "/usr/bin/open", NULL, NULL, state ? with : plain, environ) == 0) waitpid(p, &(int){ 0 }, 0);
}

int main(int n, char **all) {
    char self[PATH_MAX], real[PATH_MAX], app[PATH_MAX], main_program[PATH_MAX + 32];
    uint32_t room = sizeof self;
    if (_NSGetExecutablePath(self, &room) || !realpath(self, real)) return fail(all[0], "where is the app?");
    strcpy(app, real);
    for (int i = 0; i < 3; i++) *strrchr(app, '/') = 0; // .app/Contents/Helpers/monacula
    snprintf(main_program, sizeof main_program, "%s/Contents/MacOS/monacula", app);

    bool waits = n > 1 && !strcmp(all[1], "--wait");
    int first = waits ? 2 : 1;
    if (n > first && all[first][0] == '-' && all[first][1]) { all[0] = main_program; execv(main_program, all); return fail(main_program, strerror(errno)); }

    const char *state = getenv("MONACULA_STATE"), *home = getenv("HOME");
    if (state && !*state) state = NULL;
    // The app runs in another folder.
    char here[PATH_MAX], own[2 * PATH_MAX];
    if (state && *state != '/') {
        if (!getcwd(here, sizeof here)) return fail(state, strerror(errno));
        snprintf(own, sizeof own, "%s/%s", here, state);
        state = own;
    }
    struct sockaddr_un a = { .sun_family = AF_UNIX };
    int len = state ? snprintf(a.sun_path, sizeof a.sun_path, "%s/door", state) : snprintf(a.sun_path, sizeof a.sun_path, "%s/Library/Application Support/Monacula/door", home ? home : "");
    if (len >= (int)sizeof a.sun_path) return fail(a.sun_path, "this name is too long for a socket");
    if (n == first) { raise_app(app, state); return 0; }

    char *paths = calloc((size_t)n, PATH_MAX + 2);
    size_t size = 0;
    bool pipe = false;
    if (!paths) return fail("memory", strerror(errno));
    for (int i = first; i < n; i++) {
        if (!strcmp(all[i], "-")) { pipe = true; continue; }
        paths[size] = 'f';
        if (!whole(all[i], paths + size + 1, PATH_MAX)) return fail(all[i], strerror(errno));
        size += strlen(paths + size) + 1;
    }
    // All of the pipe is read before the app is asked: it may take long.
    char *text = NULL;
    size_t have = 0, most = 0;
    while (pipe) {
        if (have == most && !(text = realloc(text, most = most ? 2 * most : 1 << 16))) return fail("-", strerror(errno));
        ssize_t k = read(0, text + have, most - have);
        if (k < 0 && errno != EINTR) return fail("-", strerror(errno));
        if (k == 0) break;
        if (k > 0) have += (size_t)k;
    }
    if (have >= 256u << 20) return fail("-", "more than 256 MB");

    signal(SIGPIPE, SIG_IGN);
    int fd = knock(&a);
    bool runs = fd >= 0;
    if (!runs) raise_app(app, state);
    for (int i = 0; fd < 0 && i < 1000; i++) { usleep(10000); fd = knock(&a); }
    if (fd < 0) return fail(app, "the app does not answer");
    bool sent = (!waits || send_all(fd, "w", 2)) && send_all(fd, paths, size) && (!pipe || (send_all(fd, "t", 1) && send_all(fd, text, have)));
    if (!sent || shutdown(fd, SHUT_WR)) return fail(app, "the app has ended");
    // The end of the connection says that the app has all of it.
    char answer = 0;
    if (runs) {
        if (!waits) (void)!read(fd, &answer, 1);
        raise_app(app, NULL);
    }
    if (!waits) return 0;
    while (read(fd, &answer, 1) < 0 && errno == EINTR) {}
    return answer == '0' ? 0 : 1;
}
