// Waits until something comes for any window of this program. Reads nothing: that is for `ui`.
// Gives 1 when something came, 0 when the time is over, 2 when it cannot tell here: then `ui` has to look by itself.
#include <stdint.h>

#ifdef _WIN32
#define WIN32_LEAN_AND_MEAN
#include <windows.h>

void blood_win_wake_ui(void);
static DWORD loop;

// Ends the wait, also that of `ui`, or the next one. From any thread.
void idle_ring(void) { blood_win_wake_ui(); if (loop) PostThreadMessageW(loop, WM_NULL, 0, 0); }

uint64_t idle_wait(uint64_t ms, uint64_t windows) {
    (void)windows;
    loop = GetCurrentThreadId();
    DWORD got = MsgWaitForMultipleObjectsEx(0, NULL, (DWORD)ms, QS_ALLINPUT, MWMO_INPUTAVAILABLE);
    return got == WAIT_OBJECT_0 ? 1 : got == WAIT_TIMEOUT ? 0 : 2;
}
#else
#include <poll.h>
#include <pthread.h>
#include <stddef.h>
#include <string.h>
#include <sys/eventfd.h>
#include <sys/socket.h>
#include <sys/un.h>
#include <unistd.h>

// Each window of `ui` 0.0.28 has its own connection to the X server or to the Wayland compositor.
static int to_screen(int fd) {
    struct sockaddr_un at;
    socklen_t n = sizeof at;
    memset(&at, 0, sizeof at);
    if (getpeername(fd, (struct sockaddr *)&at, &n) || at.sun_family != AF_UNIX) return 0;
    // An abstract name starts with a zero.
    const char *name = at.sun_path[0] ? at.sun_path : at.sun_path + 1;
    if (strnlen(name, sizeof at.sun_path - 1) == sizeof at.sun_path - 1) return 0;
    return strstr(name, "/.X11-unix/") || strstr(name, "/wayland-");
}

static pthread_once_t once = PTHREAD_ONCE_INIT;
static int bell = -1;
static void hang_bell(void) { bell = eventfd(0, EFD_NONBLOCK | EFD_CLOEXEC); }

// Ends the wait. From any thread: `ui` 0.0.28 has a bell too, but that one rings only while `ui` waits.
void idle_wake(void) { pthread_once(&once, hang_bell); (void)!write(bell, &(uint64_t){ 1 }, 8); }

void blood_linux_wake_ui(void);
void idle_ring(void) { blood_linux_wake_ui(); idle_wake(); }

uint64_t idle_wait(uint64_t ms, uint64_t windows) {
    struct pollfd all[65];
    nfds_t n = 0;
    pthread_once(&once, hang_bell);
    for (int fd = 3; fd < 1024 && n < 64; fd++) if (to_screen(fd)) all[n++] = (struct pollfd){ .fd = fd, .events = POLLIN };
    if (n < windows || n == 64) return 2;
    all[n++] = (struct pollfd){ .fd = bell, .events = POLLIN };
    int got = poll(all, n, ms > 60000 ? 60000 : (int)ms);
    if (all[n - 1].revents) (void)!read(bell, &(uint64_t){ 0 }, 8);
    return got > 0 ? 1 : got == 0 ? 0 : 2;
}
#endif
