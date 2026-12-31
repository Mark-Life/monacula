// With MONACULA_TIMES=FILE each step of the start adds a line to that file: its name and the time of day in milliseconds. Else nothing happens.
#import <AppKit/AppKit.h>
#import <Metal/Metal.h>
#import <QuartzCore/QuartzCore.h>
#import <objc/runtime.h>
#include <fcntl.h>
#include <stdint.h>
#include <sys/sysctl.h>
#include <sys/time.h>
#include <unistd.h>

static int out = -1;
static _Atomic bool wanted;
static IMP launched, device_set, next_drawable, fronted;

static double now(void) { struct timeval t; gettimeofday(&t, NULL); return (double)t.tv_sec * 1e3 + (double)t.tv_usec / 1e3; }
static void put(const char *name, double at) { dprintf(out, "%s\t%.3f\n", name, at); }

static void hook(Class c, SEL s, IMP with, IMP *was) { *was = method_setImplementation(class_getInstanceMethod(c, s), with); }

static void launching(id self, SEL cmd) { ((void (*)(id, SEL))launched)(self, cmd); put("appkit", now()); }
static void device_found(id self, SEL cmd, id device) { put("device", now()); ((void (*)(id, SEL, id))device_set)(self, cmd, device); }
static void to_front(id self, SEL cmd, id sender) { ((void (*)(id, SEL, id))fronted)(self, cmd, sender); put("front", now()); }

// The first frame after the file was read. Its time on the screen comes from the system.
static id drawable(id layer, SEL cmd) {
    id<CAMetalDrawable> d = ((id (*)(id, SEL))next_drawable)(layer, cmd);
    if (d && wanted) {
        wanted = false;
        [d addPresentedHandler:^(id<MTLDrawable> done) {
            if (done.presentedTime > 0) put("shown", now() - (CACurrentMediaTime() - done.presentedTime) * 1e3);
            else { put("unseen", now()); wanted = true; }
        }];
    }
    return d;
}

__attribute__((constructor)) static void start(void) {
    const char *path = getenv("MONACULA_TIMES");
    if (!path || (out = open(path, O_WRONLY | O_CREAT | O_APPEND | O_CLOEXEC, 0644)) < 0) return;
    struct kinfo_proc me; size_t n = sizeof me;
    if (!sysctl((int[]){ CTL_KERN, KERN_PROC, KERN_PROC_PID, getpid() }, 4, &me, &n, NULL, 0)) put("start", (double)me.kp_proc.p_starttime.tv_sec * 1e3 + (double)me.kp_proc.p_starttime.tv_usec / 1e3);
    hook(NSApplication.class, @selector(finishLaunching), (IMP)launching, &launched);
    hook(CAMetalLayer.class, @selector(setDevice:), (IMP)device_found, &device_set);
    hook(CAMetalLayer.class, @selector(nextDrawable), (IMP)drawable, &next_drawable);
    hook(NSWindow.class, @selector(makeKeyAndOrderFront:), (IMP)to_front, &fronted);
}

void times_mark(uint64_t point) {
    static const char *const names[] = { "asked", "main", "window", "file", "fonts", "drawn" };
    if (out < 0 || point >= sizeof names / sizeof *names) return;
    put(names[point], now());
    if (point == 3) wanted = true;
}
