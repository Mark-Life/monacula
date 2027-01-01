// It lies in the folder of the app, with the app in `lib`. This program runs on each x86-64 processor and needs only the C library, so it can say what the app lacks.
#include <sys/auxv.h>
#include <sys/mman.h>

static pid_t started;
static int words = -1;

// The folder of this program may have changed its place with a new version since its start: see ../home.blood. `/.NAME-update/new/NAME/` is `/NAME/` then.
// Unless it was called there: so the app asks a new version for its number.
static void to_place(char *path) {
    static const char aside[] = "-update/new/";
    const char *called = (const char *)getauxval(AT_EXECFN);
    if (called && strstr(called, aside)) return;
    char *at = strstr(path, aside), *dot = at;
    while (dot && dot > path && *dot != '/') dot--;
    if (!at || dot[1] != '.') return;
    char *name = at + sizeof aside - 1;
    size_t n = (size_t)(at - dot - 2);
    if (!strncmp(dot + 2, name, n) && name[n] == '/') memmove(dot + 1, name, strlen(name) + 1);
}

static bool sys_find(void) {
    if (!__builtin_cpu_supports("avx2") || !__builtin_cpu_supports("bmi2") || !__builtin_cpu_supports("fma")) { fail("this computer", "its processor is too old: Monacula needs AVX2, which Intel has since 2013 and AMD since 2015"); return false; }
    ssize_t n = readlink("/proc/self/exe", app, PATH_MAX - 1);
    if (n <= 0) { fail("/proc/self/exe", strerror(errno)); return false; }
    app[n] = 0;
    to_place(app);
    strcpy(strrchr(app, '/'), "/lib/monacula");
    if (access(app, X_OK)) { fail(app, "this file is missing. Unpack the whole folder again"); return false; }
    return true;
}

// As `state_folder` in places.blood.
static const char *sys_state(void) {
    static char out[2 * PATH_MAX];
    const char *own = own_state(), *base = getenv("XDG_STATE_HOME"), *home = getenv("HOME");
    if (own) return own;
    if (base && *base == '/') snprintf(out, sizeof out, "%s/monacula", base);
    else if (home && *home) snprintf(out, sizeof out, "%s/.local/state/monacula", home);
    else return NULL;
    return out;
}

static void sys_front(void) {}

static void sys_start(void) {
    // What it says stays here until this program ends: later no terminal shows it any more.
    words = memfd_create("monacula", 0);
    started = fork();
    if (started) return;
    setsid();
    int nothing = open("/dev/null", O_RDWR);
    dup2(nothing, 0), dup2(words < 0 ? nothing : words, 1), dup2(words < 0 ? nothing : words, 2);
    execl(app, app, "--door", (char *)NULL);
    _exit(127);
}

// Of Debian and its relatives.
static const char *const packages[][2] = {
    { "libwayland-client.so.0", "libwayland-client0" }, { "libxkbcommon.so.0", "libxkbcommon0" }, { "libxcb.so.1", "libxcb1" }, { "libxcb-randr.so.0", "libxcb-randr0" },
    { "libharfbuzz.so.0", "libharfbuzz0b" }, { "libfontconfig.so.1", "libfontconfig1" }, { "libfreetype.so.6", "libfreetype6" }, { "libdbus-1.so.3", "libdbus-1-3" }, { "libgcc_s.so.1", "libgcc-s1" },
};

// From a desktop nobody sees what a program writes.
static void say(const char *text) {
    fputs(text, stderr);
    if (isatty(2)) return;
    const char *const ways[][5] = { { "zenity", "--error", "--no-markup", "--text" }, { "kdialog", "--error" }, { "xmessage" }, { "notify-send", "Monacula" } };
    for (size_t i = 0; i < sizeof ways / sizeof *ways; i++) {
        pid_t p = fork();
        if (p == 0) {
            const char *with[6];
            int n = 0;
            for (; n < 5 && ways[i][n]; n++) with[n] = ways[i][n];
            with[n] = text, with[n + 1] = NULL;
            dup2(open("/dev/null", O_RDWR), 2);
            execvp(with[0], (char **)with);
            _exit(127);
        }
        int end = 0;
        if (p > 0 && waitpid(p, &end, 0) == p && WIFEXITED(end) && WEXITSTATUS(end) != 127) return;
    }
}

static void add(char *to, size_t room, const char *a, const char *b) { size_t n = strlen(to); snprintf(to + n, room - n, "%s%s", a, b); }

static void explain(int code) {
    char said[8192] = "", all[1024] = "", install[1024] = "", out[12000] = "", line[1024];
    ssize_t n = words < 0 ? 0 : pread(words, said, sizeof said - 1, 0);
    said[n > 0 ? n : 0] = 0;
    bool old = strstr(said, "GLIBC_"), driver = strstr(said, "Vulkan") || strstr(said, "no adapter");
    if (strstr(said, "shared librar") && !old) {
        // The loader of the system names all that is missing, not only the first.
        char call[PATH_MAX + 80];
        snprintf(call, sizeof call, "LD_TRACE_LOADED_OBJECTS=1 '%s' 2>/dev/null", app);
        FILE *f = strchr(app, '\'') ? NULL : popen(call, "r");
        while (f && fgets(line, sizeof line, f)) {
            char *end = strstr(line, " => not found"), *name = line + strspn(line, " \t");
            if (!end) continue;
            *end = 0;
            add(all, sizeof all, "  ", name), add(all, sizeof all, "\n", "");
            for (size_t i = 0; i < sizeof packages / sizeof *packages; i++) if (!strcmp(name, packages[i][0])) add(install, sizeof install, " ", packages[i][1]);
        }
        if (f) pclose(f);
    }
    add(out, sizeof out, "Monacula cannot start.\n", "");
    if (old) add(out, sizeof out, "This Linux is too old for it. It needs Debian 13, Ubuntu 24.04, or another one from 2024 or later.\n", "");
    else if (*all) add(out, sizeof out, "These libraries are missing:\n", all);
    else if (driver) { add(out, sizeof out, "There is no Vulkan driver for the graphics card.\n", ""); add(install, sizeof install, " mesa-vulkan-drivers", ""); }
    else if (!getenv("DISPLAY") && !getenv("WAYLAND_DISPLAY")) add(out, sizeof out, "There is no screen: DISPLAY and WAYLAND_DISPLAY are not set.\n", "");
    else if (code == 128 + SIGILL) add(out, sizeof out, "The processor does not know an instruction that it needs.\n", "");
    if (*install) { add(out, sizeof out, "On Debian and Ubuntu this installs what is missing:\n  sudo apt install", install); add(out, sizeof out, "\n", ""); }
    if (!*all) add(out, sizeof out, "It said:\n", *said ? said : "nothing\n");
    say(out);
}

static int sys_failed(void) {
    int end = 0;
    if (started <= 0 || waitpid(started, &end, WNOHANG) != started) return 0;
    started = 0;
    // Another one was a moment faster. It takes the files.
    if (WIFEXITED(end) && WEXITSTATUS(end) == 0) return 0;
    if (WIFEXITED(end) && WEXITSTATUS(end) == LINE_NO_DOOR) return LINE_NO_DOOR;
    explain(WIFSIGNALED(end) ? 128 + WTERMSIG(end) : WEXITSTATUS(end));
    return 1;
}
