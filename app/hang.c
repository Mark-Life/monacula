// LD_PRELOAD on Linux: each call for a path that has HANG_PATH in it waits for ever while the file HANG_FLAG is there.
#define _GNU_SOURCE
#include <dlfcn.h>
#include <fcntl.h>
#include <stdarg.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <sys/syscall.h>
#include <unistd.h>

static void hold(const char *path) {
    const char *flag = getenv("HANG_FLAG"), *part = getenv("HANG_PATH");
    if (!path || !flag || !part || !strstr(path, part)) return;
    while (syscall(SYS_faccessat, AT_FDCWD, flag, F_OK) == 0) usleep(20000);
}

#define NEXT(name) __typeof__(&name) next = (__typeof__(&name))dlsym(RTLD_NEXT, #name)

int open(const char *path, int flags, ...) {
    va_list more;
    va_start(more, flags);
    mode_t mode = flags & (O_CREAT | O_TMPFILE) ? va_arg(more, mode_t) : 0;
    va_end(more);
    hold(path);
    NEXT(open);
    return next(path, flags, mode);
}
int openat(int dir, const char *path, int flags, ...) {
    va_list more;
    va_start(more, flags);
    mode_t mode = flags & (O_CREAT | O_TMPFILE) ? va_arg(more, mode_t) : 0;
    va_end(more);
    hold(path);
    NEXT(openat);
    return next(dir, path, flags, mode);
}
int fstatat(int dir, const char *restrict path, struct stat *restrict to, int flags) { hold(path); NEXT(fstatat); return next(dir, path, to, flags); }
int lstat(const char *restrict path, struct stat *restrict to) { hold(path); NEXT(lstat); return next(path, to); }
int stat(const char *restrict path, struct stat *restrict to) { hold(path); NEXT(stat); return next(path, to); }
int rename(const char *from, const char *to) { hold(from); hold(to); NEXT(rename); return next(from, to); }
int access(const char *path, int mode) { hold(path); NEXT(access); return next(path, mode); }
char *realpath(const char *restrict path, char *restrict to) { hold(path); NEXT(realpath); return next(path, to); }
