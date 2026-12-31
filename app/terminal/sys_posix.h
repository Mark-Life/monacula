// macOS and Linux.
#include <errno.h>
#include <limits.h>
#include <sys/wait.h>

static char app[PATH_MAX + 64];

static void sys_nap(void) { usleep(5000); }

static int sys_run(int n, char **all) { (void)n; all[0] = app; execv(app, all); return fail(app, strerror(errno)); }

// Where the app keeps its things. Also for the program that is started from here.
static const char *own_state(void) {
    static char out[2 * PATH_MAX];
    const char *s = getenv("MONACULA_STATE");
    char here[PATH_MAX];
    if (!s || !*s) return NULL;
    if (*s != '/' && getcwd(here, sizeof here)) snprintf(out, sizeof out, "%s/%s", here, s); else snprintf(out, sizeof out, "%s", s);
    setenv("MONACULA_STATE", out, 1);
    return out;
}

// The end of the name in "NAME:12" or "NAME:12:5", or NULL.
static char *spot(char *s) {
    char *at = strrchr(s, ':');
    return at && at != s && at[1] && strspn(at + 1, "0123456789") == strlen(at + 1) ? at : NULL;
}

static const char *sys_whole(const char *name, char *out, size_t room) {
    char s[PATH_MAX], real[PATH_MAX], place[64] = "";
    if (strlen(name) >= sizeof s) return strerror(ENAMETOOLONG);
    strcpy(s, name);
    for (int i = 0; !realpath(s, real); i++) {
        char *at = i < 2 && errno == ENOENT ? spot(s) : NULL, was[64];
        if (!at || strlen(at) + strlen(place) >= sizeof was) return strerror(errno);
        snprintf(was, sizeof was, "%s%s", at, place);
        strcpy(place, was);
        *at = 0;
    }
    struct stat st;
    if (stat(real, &st)) return strerror(errno);
    if (S_ISDIR(st.st_mode)) return strerror(EISDIR);
    return (size_t)snprintf(out, room, "%s%s", real, place) < room ? NULL : strerror(ENAMETOOLONG);
}
