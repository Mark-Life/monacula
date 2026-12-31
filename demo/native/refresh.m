// When the screen of our window refreshes, and an exact sleep. Main thread only. Times are nanoseconds of the host clock.
#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
#include <mach/mach_time.h>
#include <stdint.h>
#include <sys/event.h>
#include <time.h>

static _Atomic double at, every, used;

@interface Refresh : NSObject @end
@implementation Refresh
- (void)tick:(CADisplayLink *)link {
    at = link.timestamp;
    every = link.targetTimestamp - link.timestamp;
    link.paused = CACurrentMediaTime() > used + 1;
}
@end

// The first refresh at or after `ns`, 0 when not known. The link rests when nobody has asked for a second.
uint64_t refresh_after(uint64_t ns) {
    static CADisplayLink *link; static __weak NSWindow *of;
    NSWindow *w = NSApp.keyWindow ?: NSApp.mainWindow ?: NSApp.windows.firstObject;
    if (![w respondsToSelector:@selector(displayLinkWithTarget:selector:)]) return 0; // before macOS 14
    if (w != of) {
        [link invalidate];
        of = w; every = 0;
        link = [w displayLinkWithTarget:[Refresh new] selector:@selector(tick:)];
        // On its own thread: a tick that waits for the main thread tells the time it was handed over, not that of the refresh.
        CADisplayLink *fresh = link;
        [NSThread detachNewThreadWithBlock:^{
            [fresh addToRunLoop:NSRunLoop.currentRunLoop forMode:NSRunLoopCommonModes];
            CFRunLoopRun();
        }];
    }
    used = CACurrentMediaTime();
    link.paused = NO;
    double t = (double)ns / 1e9;
    return every > 0 ? (uint64_t)((at + ceil((t - at) / every) * every) * 1e9) : 0;
}

// Waiting is not in it.
uint64_t refresh_work(void) { return clock_gettime_nsec_np(CLOCK_THREAD_CPUTIME_ID); }

uint64_t refresh_every(void) { return (uint64_t)(every * 1e9); }

// `mach_wait_until` may come back 5 to 10 ms late, to save power. A critical timer does not.
void refresh_sleep(uint64_t until) {
    static int queue; static mach_timebase_info_data_t b;
    if (!queue) { queue = kqueue(); mach_timebase_info(&b); }
    struct kevent64_s timer, done;
    EV_SET64(&timer, 1, EVFILT_TIMER, EV_ADD | EV_ONESHOT, NOTE_ABSOLUTE | NOTE_MACHTIME | NOTE_CRITICAL, (int64_t)((__uint128_t)until * b.denom / b.numer), 0, 0, 0);
    kevent64(queue, &timer, 1, &done, 1, 0, NULL);
}
