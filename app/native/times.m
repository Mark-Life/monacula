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
static bool text;
static IMP launched, made, device_set, fronted, next;

static double now(void) { struct timeval t; gettimeofday(&t, NULL); return (double)t.tv_sec * 1e3 + (double)t.tv_usec / 1e3; }
static void put(const char *name, double at) { dprintf(out, "%s\t%.3f\n", name, at); }

static void hook(Class c, SEL s, IMP with, IMP *was) { *was = method_setImplementation(class_getInstanceMethod(c, s), with); }

static void launching(id self, SEL cmd) { ((void (*)(id, SEL))launched)(self, cmd); put("appkit", now()); }
static id make(id self, SEL cmd, NSRect at, NSWindowStyleMask style, NSBackingStoreType store, BOOL later) {
    id w = ((id (*)(id, SEL, NSRect, NSWindowStyleMask, NSBackingStoreType, BOOL))made)(self, cmd, at, style, store, later);
    put("window", now());
    return w;
}
static void device_found(id self, SEL cmd, id device) { put("device", now()); ((void (*)(id, SEL, id))device_set)(self, cmd, device); }

// Asks the window server each millisecond until it has the window on the screen.
static void watch(CGWindowID window) {
    const void *one = (const void *)(uintptr_t)window;
    CFArrayRef list = CFArrayCreate(NULL, &one, 1, NULL);
    for (int i = 0; i < 2000; i++, usleep(1000)) {
        @autoreleasepool {
            NSArray<NSDictionary *> *found = CFBridgingRelease(CGWindowListCreateDescriptionFromArray(list));
            if ([found.firstObject[(id)kCGWindowIsOnscreen] boolValue]) { put("seen", now()); break; }
        }
    }
    CFRelease(list);
}

// `ui` shows a window as soon as its first frame is with the graphics card.
static void to_front(NSWindow *self, SEL cmd, id sender) {
    put("drawn", now());
    CGWindowID window = (CGWindowID)self.windowNumber;
    ((void (*)(id, SEL, id))fronted)(self, cmd, sender);
    put("front", now());
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INTERACTIVE, 0), ^{ watch(window); });
}

// The first picture with a new text is on the screen. Also that of a tab, which makes no window.
static id drawable(id self, SEL cmd) {
    id<CAMetalDrawable> d = ((id (*)(id, SEL))next)(self, cmd);
    if (text && d) {
        text = false;
        put("frame", now());
        [d addPresentedHandler:^(id<MTLDrawable> x) { if (x.presentedTime > 0) put("shown", now() - (CACurrentMediaTime() - x.presentedTime) * 1e3); }];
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
    hook(NSWindow.class, @selector(initWithContentRect:styleMask:backing:defer:), (IMP)make, &made);
    hook(CAMetalLayer.class, @selector(nextDrawable), (IMP)drawable, &next);
    hook(NSWindow.class, @selector(makeKeyAndOrderFront:), (IMP)to_front, &fronted);
}

void times_mark(uint64_t point) {
    static const char *const names[] = { "asked", "main", "file", "fonts", "text" };
    if (out < 0 || point >= sizeof names / sizeof *names) return;
    put(names[point], now());
    if (point == 4) text = true;
}
