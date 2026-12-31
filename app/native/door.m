// The other end of the command `monacula` in a terminal (mac/monacula.c): a socket that only this user can reach.
// One request for each connection: "w" when it waits, then "f" and a path, each with a zero behind it, or "t" and a text up to the end.
#import <Foundation/Foundation.h>
#include <errno.h>
#include <fcntl.h>
#include <pthread.h>
#include <stdint.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/un.h>
#include <unistd.h>

void files_ask(const char *path);

enum { MOST = 256 << 20 };

typedef struct { int fd, left; bool bad; } Visit;
static Visit visits[256];
static NSMutableArray<NSArray *> *asked; // [kind and bytes, number of the visit]
static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static char place[sizeof(((struct sockaddr_un *)0)->sun_path)];

// One connection that hangs holds up no other.
static void *hear(void *arg) {
    int fd = (int)(intptr_t)arg;
    uid_t user; gid_t group;
    @autoreleasepool {
        NSMutableData *all = [NSMutableData new];
        char b[65536];
        ssize_t n = 0;
        while (getpeereid(fd, &user, &group) == 0 && user == geteuid() && all.length < MOST && (n = read(fd, b, sizeof b)) > 0) [all appendBytes:b length:(size_t)n];
        const char *s = all.bytes;
        size_t len = all.length, at = 0;
        bool waits = len >= 2 && s[0] == 'w';
        if (waits) at = 2;
        pthread_mutex_lock(&lock);
        int v = 0;
        for (int i = 1; waits && !v && i < 256; i++) if (!visits[i].fd) v = i;
        int count = 0;
        while (at < len && len < MOST) {
            size_t end = s[at] == 't' ? len : at + strnlen(s + at, len - at);
            if (s[at] == 't' || end < len) [asked addObject:@[[all subdataWithRange:NSMakeRange(at, end - at)], @(v)]], count++;
            at = end + 1;
        }
        if (v && count) visits[v] = (Visit){ fd, count, false };
        pthread_mutex_unlock(&lock);
        if (!v || !count) close(fd);
        if (count) files_ask(NULL);
    }
    return NULL;
}

static void *listen_all(void *arg) {
    int s = (int)(intptr_t)arg;
    for (int fd; (fd = accept(s, NULL, NULL)) >= 0 || errno == EINTR || errno == ECONNABORTED;) {
        pthread_t t;
        if (fd < 0) continue;
        fcntl(fd, F_SETFD, FD_CLOEXEC);
        setsockopt(fd, SOL_SOCKET, SO_NOSIGPIPE, &(int){ 1 }, sizeof(int));
        if (pthread_create(&t, NULL, hear, (void *)(intptr_t)fd) == 0) pthread_detach(t); else close(fd);
    }
    return NULL;
}

// `path`: with a zero behind it. 0: there is no door, or another app of this kind has it.
uint64_t door_open(const uint8_t *path, size_t n) {
    struct sockaddr_un a = { .sun_family = AF_UNIX };
    if (n < 2 || n > sizeof a.sun_path) return 0;
    memcpy(a.sun_path, path, n);
    int s = socket(AF_UNIX, SOCK_STREAM, 0);
    if (s < 0) return 0;
    fcntl(s, F_SETFD, FD_CLOEXEC);
    if (connect(s, (struct sockaddr *)&a, sizeof a) == 0) { close(s); return 0; }
    close(s);
    unlink(a.sun_path);
    s = socket(AF_UNIX, SOCK_STREAM, 0);
    fcntl(s, F_SETFD, FD_CLOEXEC);
    pthread_t t;
    if (s < 0 || bind(s, (struct sockaddr *)&a, sizeof a) || chmod(a.sun_path, 0600) || listen(s, 16) || (asked = [NSMutableArray new], pthread_create(&t, NULL, listen_all, (void *)(intptr_t)s))) { close(s); return 0; }
    pthread_detach(t);
    memcpy(place, a.sun_path, sizeof place);
    return 1;
}

// The length of the next one: "f" and a path, or "t" and a text. 0: none. `room` may be too small: then nothing is taken.
uint64_t door_next(uint8_t *into, size_t room, uint64_t *visit, size_t one) {
    pthread_mutex_lock(&lock);
    NSArray *x = asked.firstObject;
    NSData *d = x[0];
    size_t n = d.length;
    if (n && n <= room && one) { memcpy(into, d.bytes, n); *visit = [x[1] unsignedLongLongValue]; [asked removeObjectAtIndex:0]; }
    pthread_mutex_unlock(&lock);
    return n;
}

// One of its texts is closed, or never came (`good` is 0). With the last one the command ends.
void door_leave(uint64_t visit, uint64_t good) {
    pthread_mutex_lock(&lock);
    Visit *v = &visits[visit < 256 ? visit : 0];
    if (!good) v->bad = true;
    if (visit && v->fd && --v->left == 0) { (void)!write(v->fd, v->bad ? "1" : "0", 1); close(v->fd); v->fd = 0; }
    pthread_mutex_unlock(&lock);
}

void door_close(void) { if (place[0]) unlink(place); }
