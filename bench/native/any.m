// The same measuring for a program that knows nothing of it, such as the app or `demo --page`:
//   PLAN="single 40,fling 2" DYLD_INSERT_LIBRARIES=any.dylib PROGRAM FILE
// What a frame shows is what the program was given before it: letters, or points of scrolling.
#include "probe.h"
#import <objc/runtime.h>

uint64_t probe_start(void), probe_heard(void);
static IMP next_event;

static NSEvent *taken(id app, SEL cmd, NSEventMask mask, NSDate *until, NSRunLoopMode mode, BOOL take) {
    NSEvent *e = ((NSEvent *(*)(id, SEL, NSEventMask, NSDate *, NSRunLoopMode, BOOL))next_event)(app, cmd, mask, until, mode, take);
    if (!take || !e || (e.type != NSEventTypeKeyDown && e.type != NSEventTypeScrollWheel)) return e;
    if (e.type == NSEventTypeScrollWheel) seen.top -= e.scrollingDeltaY;
    else if ([e.characters isEqualToString:@"x"]) seen.len++;
    probe_heard();
    return e;
}

__attribute__((constructor)) static void begin(void) {
    if (!getenv("PLAN")) return;
    next_event = method_setImplementation(class_getInstanceMethod(NSApplication.class, @selector(nextEventMatchingMask:untilDate:inMode:dequeue:)), (IMP)taken);
    [NSNotificationCenter.defaultCenter addObserverForName:NSApplicationDidFinishLaunchingNotification object:nil queue:nil usingBlock:^(NSNotification *n) {
        (void)n;
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC), dispatch_get_main_queue(), ^{ probe_start(); });
    }];
}
