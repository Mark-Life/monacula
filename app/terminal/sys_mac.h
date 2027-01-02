// .app/Contents/Helpers/monacula: `open` starts the app, and brings it to the front.
#include <mach-o/dyld.h>
#include <spawn.h>

extern char **environ;

static char bundle[PATH_MAX];
static const char *state_env;

static bool sys_find(void) {
    char self[PATH_MAX];
    uint32_t room = sizeof self;
    if (_NSGetExecutablePath(self, &room) || !realpath(self, bundle)) { fail("monacula", "where is the app?"); return false; }
    for (int i = 0; i < 3; i++) *strrchr(bundle, '/') = 0;
    snprintf(app, sizeof app, "%s/Contents/MacOS/monacula", bundle);
    return true;
}

static const char *sys_state(void) {
    static char out[PATH_MAX];
    const char *home = getenv("HOME");
    if ((state_env = own_state())) return state_env;
    if (!home || !*home) return NULL;
    snprintf(out, sizeof out, "%s/Library/Application Support/Monacula", home);
    return out;
}

// Right after the app has quit, macOS still counts it as running for a moment, and `open` ends with an error (-600) instead of starting it.
static bool show(const char *state) {
    char env[2 * PATH_MAX + 32];
    snprintf(env, sizeof env, "MONACULA_STATE=%s", state ? state : "");
    char *with[] = { "open", "-a", bundle, "--env", env, NULL }, *plain[] = { "open", "-a", bundle, NULL };
    posix_spawn_file_actions_t quiet;
    posix_spawn_file_actions_init(&quiet);
    posix_spawn_file_actions_addopen(&quiet, STDERR_FILENO, "/dev/null", O_WRONLY, 0);
    int end = 1;
    for (int tries = 20; end && tries >= 0; tries--) {
        pid_t p;
        if (posix_spawn(&p, "/usr/bin/open", tries ? &quiet : NULL, NULL, state ? with : plain, environ) || waitpid(p, &end, 0) != p) end = 1;
        if (end && tries) usleep(100000);
    }
    posix_spawn_file_actions_destroy(&quiet);
    return end == 0;
}
static bool no_place;
static void sys_start(void) { if (!(no_place = !line_fits())) show(state_env); }
static void sys_front(void) { show(NULL); }
static int sys_failed(void) { return no_place ? LINE_NO_DOOR : 0; }
