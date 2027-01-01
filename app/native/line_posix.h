// A socket in the folder of the app. The lock beside it says whose it is, and goes with its program.
#include <errno.h>
#include <fcntl.h>
#include <sys/file.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/un.h>
#include <unistd.h>

typedef int Line;
enum { LINE_NONE = -1 };
#ifndef MSG_NOSIGNAL
#define MSG_NOSIGNAL 0
#endif

static struct sockaddr_un line_at = { .sun_family = AF_UNIX };

// All folders on the way to this file.
static inline void line_folders(char *path) { for (char *s = path + 1; (s = strchr(s, '/')); s++) { *s = 0; mkdir(path, 0700); *s = '/'; } }

static inline bool line_name(const char *folder) {
    if ((size_t)snprintf(line_at.sun_path, sizeof line_at.sun_path, "%s/door", folder) < sizeof line_at.sun_path) return true;
#ifdef __linux__
    // A socket has room for 107 bytes. The folder has a short name too.
    char all[4096];
    if ((size_t)snprintf(all, sizeof all, "%s/", folder) >= sizeof all) return false;
    line_folders(all);
    int at = open(folder, O_PATH | O_DIRECTORY | O_CLOEXEC);
    return at >= 0 && snprintf(line_at.sun_path, sizeof line_at.sun_path, "/proc/self/fd/%d/door", at) > 0;
#else
    return false;
#endif
}

static inline void line_close(Line l) { close(l); }

static inline bool line_send(Line l, const void *p, size_t n) {
    for (const char *s = p; n;) {
        ssize_t k = send(l, s, n, MSG_NOSIGNAL);
        if (k < 0 && errno == EINTR) continue;
        if (k <= 0) return false;
        s += k, n -= (size_t)k;
    }
    return true;
}

static inline size_t line_read(Line l, void *p, size_t n) {
    ssize_t k;
    do k = read(l, p, n); while (k < 0 && errno == EINTR);
    return k > 0 ? (size_t)k : 0;
}

static inline Line line_new(void) {
    int s = socket(AF_UNIX, SOCK_STREAM, 0);
    if (s < 0) return LINE_NONE;
    fcntl(s, F_SETFD, FD_CLOEXEC);
#ifdef SO_NOSIGPIPE
    setsockopt(s, SOL_SOCKET, SO_NOSIGPIPE, &(int){ 1 }, sizeof(int));
#endif
    return s;
}

static inline Line line_knock(bool *refused) {
    int s = line_new();
    if (s >= 0 && connect(s, (struct sockaddr *)&line_at, sizeof line_at) == 0) return s;
    *refused = s >= 0 && errno == EACCES;
    if (s >= 0) close(s);
    return LINE_NONE;
}

static int line_door = LINE_NONE, line_lock = -1;

// The app only. False: another one has it, or there is no place for it.
static inline bool line_own(void) {
    char lock[sizeof line_at.sun_path + 8];
    snprintf(lock, sizeof lock, "%s", line_at.sun_path);
    line_folders(lock);
    strcat(lock, ".lock");
    int l = open(lock, O_CREAT | O_RDWR | O_CLOEXEC, 0600);
    if (l < 0) return false;
    if (flock(l, LOCK_EX | LOCK_NB)) { int why = errno; close(l); errno = why; return false; }
    int s = line_new();
    unlink(line_at.sun_path);
    if (s >= 0 && !bind(s, (struct sockaddr *)&line_at, sizeof line_at) && !chmod(line_at.sun_path, 0600) && !listen(s, 64)) { line_door = s, line_lock = l; return true; }
    if (s >= 0) close(s);
    close(l);
    return false;
}

// The command only, before it starts an app that cannot tell it so: is there a place for a door? Yes, if somebody is at it just now.
static inline bool line_fits(void) {
    errno = 0;
    if (!line_own()) return errno == EWOULDBLOCK;
    unlink(line_at.sun_path);
    close(line_door), close(line_lock);
    return true;
}

static inline bool line_is_ours(int fd) {
#ifdef __APPLE__
    uid_t user; gid_t group;
    return getpeereid(fd, &user, &group) == 0 && user == geteuid();
#else
    struct ucred who;
    return getsockopt(fd, SOL_SOCKET, SO_PEERCRED, &who, &(socklen_t){ sizeof who }) == 0 && who.uid == geteuid();
#endif
}

static inline Line line_accept(void) {
    for (;;) {
        int fd = accept(line_door, NULL, NULL);
        if (fd < 0 && errno != EINTR && errno != ECONNABORTED) usleep(100000);
        if (fd < 0) continue;
        fcntl(fd, F_SETFD, FD_CLOEXEC);
#ifdef SO_NOSIGPIPE
        setsockopt(fd, SOL_SOCKET, SO_NOSIGPIPE, &(int){ 1 }, sizeof(int));
#endif
        if (line_is_ours(fd)) return fd;
        close(fd);
    }
}

static inline void line_end(void) { if (line_door >= 0) unlink(line_at.sun_path); }
