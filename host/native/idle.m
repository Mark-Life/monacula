// Waits until something comes for any window of this program. Reads nothing: that is for `ui`.
// Gives 1 when something came, 0 when the time is over, 2 when it cannot tell here: then `ui` has to look by itself.
#import <AppKit/AppKit.h>
#include <stdint.h>

uint64_t idle_wait(uint64_t ms, uint64_t windows) {
    (void)windows;
    if (!NSThread.isMainThread || !NSApp) return 2;
    @autoreleasepool {
        NSDate *until = [NSDate dateWithTimeIntervalSinceNow:(double)ms / 1000];
        return [NSApp nextEventMatchingMask:NSEventMaskAny untilDate:until inMode:NSDefaultRunLoopMode dequeue:NO] != nil;
    }
}
