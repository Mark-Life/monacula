// Sends keys, mouse and scrolling to our own window only, following the plan in the first argument:
// "check", "people", "shot PNG" or a list such as "single 40,repeat 60,fast 250,steady 3,fling 3,page 3,theme 3,idle 1,resize 3".
#include "probe.h"
#include <mach/mach_time.h>
#include <pthread.h>
#include <stdatomic.h>
#include <sys/event.h>
#include <sys/resource.h>
#include <dlfcn.h>

enum { MAX_POSTS = 16384 };
static double posted[MAX_POSTS], want[MAX_POSTS];
static int posts;
static NSWindow *win;
static double tick_at, tick_len, stray;
static _Atomic bool live;

@interface ProbeTick : NSObject @end
@implementation ProbeTick
- (void)tick:(CADisplayLink *)l { tick_at = l.timestamp; tick_len = l.duration; }
@end

static void on_main(void (^f)(void)) { dispatch_sync(dispatch_get_main_queue(), f); }
static void nap(double s) { [NSThread sleepForTimeInterval:s]; }
// `mach_wait_until` comes back up to 7 ms late here, to save power. A critical timer is on time.
static void until(double t) {
    static mach_timebase_info_data_t b; static int queue;
    if (!b.denom) { mach_timebase_info(&b); queue = kqueue(); }
    struct kevent64_s timer, done;
    EV_SET64(&timer, 1, EVFILT_TIMER, EV_ADD | EV_ONESHOT, NOTE_ABSOLUTE | NOTE_MACHTIME | NOTE_CRITICAL, (int64_t)(t * 1e9 * b.denom / b.numer), 0, 0, 0);
    if (t > CACurrentMediaTime()) kevent64(queue, &timer, 1, &done, 1, 0, NULL);
}
static double cpu_ms(void) {
    struct rusage u; getrusage(RUSAGE_SELF, &u);
    return (double)(u.ru_utime.tv_sec + u.ru_stime.tv_sec) * 1e3 + (double)(u.ru_utime.tv_usec + u.ru_stime.tv_usec) / 1e3;
}

static void key(unsigned short code, NSString *s, NSEventModifierFlags mods, bool again) {
    [NSApp postEvent:[NSEvent keyEventWithType:NSEventTypeKeyDown location:NSZeroPoint modifierFlags:mods timestamp:CACurrentMediaTime() windowNumber:win.windowNumber context:nil characters:s charactersIgnoringModifiers:s isARepeat:again keyCode:code] atStart:NO];
}
static void arrow(unsigned short code, unichar c, NSEventModifierFlags mods) { key(code, [NSString stringWithCharacters:&c length:1], mods | NSEventModifierFlagFunction, false); }
static NSPoint spot(double x, double y) { return NSMakePoint(x, NSHeight(win.contentView.frame) - y); }
static void mouse(NSEventType t, double x, double y, int clicks) {
    [NSApp postEvent:[NSEvent mouseEventWithType:t location:spot(x, y) modifierFlags:0 timestamp:CACurrentMediaTime() windowNumber:win.windowNumber context:nil eventNumber:0 clickCount:clicks pressure:1] atStart:NO];
}
// A trackpad event that belongs to our window. It never leaves this process.
// The window number and the place in the window have no public setter.
static void swipe(double x, double y, int right, int down, int phase, int momentum, bool notch) {
    static void (*place)(CGEventRef, CGPoint);
    if (!place) place = (void (*)(CGEventRef, CGPoint))dlsym(RTLD_DEFAULT, "CGEventSetWindowLocation");
    CGEventRef c = CGEventCreateScrollWheelEvent(NULL, notch ? kCGScrollEventUnitLine : kCGScrollEventUnitPixel, 2, -down, -right);
    if (!notch) CGEventSetIntegerValueField(c, kCGScrollWheelEventIsContinuous, 1);
    CGEventSetIntegerValueField(c, kCGScrollWheelEventScrollPhase, phase);
    CGEventSetIntegerValueField(c, kCGScrollWheelEventMomentumPhase, momentum);
    CGEventSetIntegerValueField(c, 51, win.windowNumber);
    if (place) place(c, CGPointMake(x, y));
    [NSApp postEvent:[NSEvent eventWithCGEvent:c] atStart:NO];
    CFRelease(c);
}

static void wheel(double x, double y, int down, int phase, int momentum, bool notch) { swipe(x, y, 0, down, phase, momentum, notch); }

static void mark(double goal) { if (posts < MAX_POSTS) { posted[posts] = CACurrentMediaTime(); want[posts++] = goal; } }

static void keys(const char *mode, int n) {
    double gap = !strcmp(mode, "fast") ? 0.008 : !strcmp(mode, "repeat") ? 0.030 : 0.075;
    double rand = !strcmp(mode, "fast") ? 0 : !strcmp(mode, "repeat") ? 0.004 : 0.05;
    uint64_t len = seen.len;
    double at = CACurrentMediaTime();
    for (int i = 0; i < n; i++) {
        until(at += gap + drand48() * rand);
        mark((double)(len + (uint64_t)i + 1));
        key(7, @"x", 0, rand == 0.004 && i);
    }
}

// The app takes the pieces of an answer itself, as long as this is set. See bench/answers.blood.
static _Atomic bool going;
uint64_t probe_goes(void) { return going; }
uint64_t probe_mark(uint64_t len) { mark((double)len); return 0; }
uint64_t probe_done(void) { return 0; }

// Points per event at the pace of the screen, for `steady` twice that. A fling fades like the one of a trackpad.
// All events of a block come at one place between two refreshes, so each block of a mode gets the next of 8 places.
static void scroll(const char *mode, double secs) {
    static int turns[3];
    bool fling = !strcmp(mode, "fling"), page = !strcmp(mode, "page");
    double every = fling || page ? tick_len : tick_len / 2, sum = seen.top;
    double place = (turns[fling ? 0 : page ? 1 : 2]++ % 8 + 0.5) / 8 * every;
    double start = tick_at + ceil((CACurrentMediaTime() - tick_at) / tick_len) * tick_len + place, at = start;
    double x = places.file + 100, y = 300;
    int turn = 0;
    for (; at < start + secs; at = start + every * ++turn) {
        until(at + stray * drand48());
        double in = fmod(at - start, 1.0);
        int d = page ? 780 : fling ? (int)(500 * exp(-in / 0.25)) : 12;
        if (d < 1) continue;
        sum += d;
        mark(sum);
        wheel(x, y, d, fling || page ? 0 : turn ? 4 : 1, fling || page ? (turn ? 2 : 1) : 0, false);
    }
}

// Command and T held down, as fast as the screen: another theme for each refresh.
static void themes(double secs) {
    double start = CACurrentMediaTime();
    for (double at = start; at < start + secs; at += tick_len) { until(at); key(17, @"t", NSEventModifierFlagCommand, at > start); }
}

static void resize(double secs) {
    __block NSRect f; on_main(^{ f = win.frame; });
    double y = NSHeight(win.contentView.frame) - 1, x = NSWidth(f) - 1;
    mouse(NSEventTypeLeftMouseDown, x, y, 1);
    nap(0.1);
    bool real = live;
    double start = CACurrentMediaTime(), at = start;
    for (; at < start + secs; at += 1.0 / 60) {
        until(at);
        double k = 0.5 - 0.5 * cos((at - start) * 2 * M_PI / 1.5), dx = 500 * k, dy = 250 * k;
        if (real) mouse(NSEventTypeLeftMouseDragged, x - dx, y - dy, 1);
        else dispatch_async(dispatch_get_main_queue(), ^{ [win setFrame:NSMakeRect(f.origin.x, f.origin.y + dy, f.size.width - dx, f.size.height - dy) display:YES]; });
    }
    mouse(NSEventTypeLeftMouseUp, x, y, 1);
    nap(0.1);
    on_main(^{ [win setFrame:f display:YES]; });
    printf("N\tresize by %s\n", real ? "a drag of the corner" : "setFrame");
}

static bool in_front(void) {
    __block bool r;
    on_main(^{ r = NSApp.isActive && (win.occlusionState & NSWindowOcclusionStateVisible); });
    return r;
}

static void block(const char *mode, double amount, CADisplayLink *link) {
    bool front = in_front();
    on_main(^{ link.paused = NO; }); nap(0.15); on_main(^{ link.paused = YES; });
    double t0 = tick_at, c0 = cpu_ms(), begin = CACurrentMediaTime();
    int f0 = frame_count, p0 = posts;
    if (!strcmp(mode, "single") || !strcmp(mode, "repeat") || !strcmp(mode, "fast")) keys(mode, (int)amount);
    else if (!strcmp(mode, "resize")) resize(amount);
    else if (!strcmp(mode, "theme")) themes(amount);
    else if (!strcmp(mode, "idle")) nap(amount);
    else if (!strcmp(mode, "stream")) { going = true; nap(amount); going = false; }
    else scroll(mode, amount);
    double end = CACurrentMediaTime(), c1 = cpu_ms();
    nap(0.25);
    on_main(^{ link.paused = NO; }); nap(0.06); on_main(^{ link.paused = YES; });
    front = front && in_front();
    bool on_text = !strcmp(mode, "single") || !strcmp(mode, "repeat") || !strcmp(mode, "fast") || !strcmp(mode, "stream");
    printf("B\t%s\t%.6f\t%.6f\t%.6f\t%.6f\t%.6f\t%.3f\t%d\n", mode, begin, end, t0, tick_at, tick_len, c1 - c0, front);
    for (int i = p0; i < posts; i++) printf("P\t%.6f\t%.3f\n", posted[i], want[i]);
    for (int i = f0; i < frame_count; i++) printf("F\t%.6f\t%.6f\t%.6f\t%.6f\t%.3f\t%.6f\t%.6f\t%.6f\t%.6f\t%.6f\n", frames[i].at, frames[i].cpu, frames[i].waited, frames[i].shown, on_text ? (double)frames[i].seen.len : frames[i].seen.top,
        frames[i].heard, frames[i].drawn, frames[i].sent, frames[i].gpu_from, frames[i].gpu_to);
}

static int bad;
static void expect(const char *what, uint64_t len, uint64_t anchor, uint64_t caret) {
    nap(0.12);
    bool ok = seen.len == len && seen.anchor == anchor && seen.caret == caret;
    bad += !ok;
    printf("C\t%s\t%s\tlength %llu anchor %llu caret %llu", ok ? "ok" : "BAD", what, seen.len, seen.anchor, seen.caret);
    printf(ok ? "\n" : "\twanted %llu %llu %llu\n", len, anchor, caret);
}
static void expect_top(const char *what, double top) {
    nap(0.12);
    bool ok = fabs(seen.top - top) < 0.6;
    bad += !ok;
    printf("C\t%s\t%s\ttop %.1f, wanted %.1f\n", ok ? "ok" : "BAD", what, seen.top, top);
}
static void expect_left(const char *what, double left, bool sane) {
    nap(0.12);
    bool ok = sane && fabs(seen.left - left) < 0.6;
    bad += !ok;
    printf("C\t%s\t%s\tleft %.1f, wanted %.1f\n", ok ? "ok" : "BAD", what, seen.left, left);
}
static double column(int n) { return places.editor + n * places.cell + 1; }
// The bar, and the demo's space above and below the text (pad_y).
static const double BAR = 34, PAD = 8;
static double line(int n) { return BAR + PAD + (n + 0.5) * places.row; }
static void press(double x, double y, int clicks) { mouse(NSEventTypeLeftMouseDown, x, y, clicks); mouse(NSEventTypeLeftMouseUp, x, y, clicks); }

#include "people.h"

// The editor holds "alpha beta\ngamma delta\nepsilon\n".
static void check(void) {
    press(column(6), line(1), 1); expect("click between two letters", 31, 17, 17);
    key(7, @"x", 0, false); expect("type a letter", 32, 18, 18);
    key(49, @" ", 0, false); expect("space", 33, 19, 19);
    key(0, @"\u00e9", 0, false); expect("a letter of two bytes", 35, 21, 21);
    key(51, @"\x7f", 0, false); expect("backspace takes the whole letter", 33, 19, 19);
    key(51, @"\x7f", 0, false); expect("backspace", 32, 18, 18);
    arrow(123, NSLeftArrowFunctionKey, 0); expect("left", 32, 17, 17);
    arrow(124, NSRightArrowFunctionKey, 0); expect("right", 32, 18, 18);
    arrow(126, NSUpArrowFunctionKey, 0); expect("up keeps the column", 32, 7, 7);
    arrow(125, NSDownArrowFunctionKey, 0); expect("down", 32, 18, 18);
    arrow(124, NSRightArrowFunctionKey, NSEventModifierFlagShift); arrow(124, NSRightArrowFunctionKey, NSEventModifierFlagShift); expect("shift and right select", 32, 18, 20);
    key(7, @"y", 0, false); expect("typing replaces the selection", 31, 19, 19);
    key(6, @"z", NSEventModifierFlagCommand, false); expect("undo, with the selection", 32, 18, 20);
    key(6, @"z", NSEventModifierFlagCommand | NSEventModifierFlagShift, false); expect("redo", 31, 19, 19);
    arrow(123, NSLeftArrowFunctionKey, NSEventModifierFlagCommand); expect("start of the line", 31, 11, 11);
    arrow(124, NSRightArrowFunctionKey, NSEventModifierFlagOption); expect("next word", 31, 16, 16);
    key(36, @"\r", 0, false); expect("enter", 32, 17, 17);
    key(48, @"\t", 0, false); expect("tab", 36, 21, 21);
    mouse(NSEventTypeLeftMouseDown, column(0), line(0), 1); mouse(NSEventTypeLeftMouseDragged, column(3), line(0), 1); nap(0.03);
    mouse(NSEventTypeLeftMouseDragged, column(5), line(0), 1); mouse(NSEventTypeLeftMouseUp, column(5), line(0), 1); expect("drag selects", 36, 0, 5);
    nap(0.5);
    press(column(7), line(0), 1); press(column(7), line(0), 2); expect("double click selects a word", 36, 6, 10);
    nap(0.5);
    press(column(1), line(0), 1); expect("click drops the selection", 36, 1, 1);
    press(column(9) + 0.6 * places.cell, line(0), 1); press(column(9) + 0.6 * places.cell, line(0), 2); expect("double click on the right half of the last letter", 36, 6, 10);
    nap(0.5);
    press(column(5) + 0.4 * places.cell, line(0), 1); press(column(5) + 0.4 * places.cell, line(0), 2); expect("double click on a blank", 36, 5, 6);
    nap(0.5);
    press(column(0), line(0), 1); key(0, @"\u65e5", 0, false); expect("a letter two cells wide", 39, 3, 3);
    press(column(3), line(0), 1); expect("click after the wide letter", 39, 4, 4);
    press(column(0) + 0.6 * places.cell, line(0), 1); expect("click on its left half", 39, 0, 0);
    press(column(1) + 0.2 * places.cell, line(0), 1); expect("click on its right half", 39, 3, 3);
    key(3, @"f", NSEventModifierFlagCommand, false); key(14, @"e", 0, false); key(35, @"p", 0, false); key(1, @"s", 0, false); expect("command and f, then letters: the hit is selected", 39, 31, 34);
    key(53, @"\x1b", 0, false); key(12, @"q", 0, false); expect("escape ends the search, the pane has the focus", 37, 32, 32);
    double x = places.file + 50;
    wheel(x, 200, 60, 1, 0, false); wheel(x, 200, 40, 2, 0, false); expect_top("trackpad down", 100);
    wheel(x, 200, -30, 2, 0, false); expect_top("trackpad up", 70);
    wheel(x, 200, 200, 0, 2, false); expect_top("trackpad after the fingers are up", 270);
    wheel(x, 200, -1000, 0, 2, false); expect_top("stops at the start", 0);
    wheel(x, 200, 1000000, 0, 2, false); expect_top("stops at the end", (double)places.lines * places.row - NSHeight(win.contentView.frame) + BAR + 2 * PAD);
    wheel(x, 200, -30, 0, 2, false); expect_top("and turns back at once", (double)places.lines * places.row - NSHeight(win.contentView.frame) + BAR + 2 * PAD - 30);
    wheel(x, 200, -1000000, 0, 2, false); expect_top("back to the start", 0);
    swipe(x, 200, 100000, 0, 0, 2, false); nap(0.12); double end = seen.left;
    swipe(x, 200, 100000, 0, 0, 2, false); expect_left("sideways stops at the end of the widest line", end, end > 0 && end < 1000);
    swipe(x, 200, -100000, 0, 0, 2, false); expect_left("sideways back to the start", 0, true);
    wheel(x, 200, 2, 0, 0, true); nap(0.3); printf("C\tnote\twheel, two notches down\ttop %.1f\n", seen.top);
}

// The new side with its caret: `seen.anchor` is the length of the text then.
static void edit_changes(double top) {
    NSEventModifierFlags cmd = NSEventModifierFlagCommand, shift = NSEventModifierFlagShift;
    wheel(places.file + 50, 200, -100000, 0, 2, false); nap(0.12);
    press(places.file + 5 * places.cell, top + 1.5 * places.row, 1); nap(0.12);
    uint64_t high = seen.len, n = seen.anchor, at = seen.caret;
    printf("C\t%s\ta click puts the caret into the new text\tbyte %llu of %llu\n", n > 300 && at > 5 ? "ok" : "BAD", at, n); bad += !(n > 300 && at > 5);
    key(7, @"x", 0, false); expect("a letter", high, n + 1, at + 1);
    compose(@"\u304b"); nap(0.05); expect_place("the list of an input method", places.file + 8 * places.cell, top + places.row);
    commit(@"\u304b"); expect("its text", high, n + 4, at + 4);
    key(36, @"\r", 0, false); expect("a new line is a new row", high + (uint64_t)places.row, n + 5, at + 5);
    for (int i = 0; i < 4 && seen.anchor != n; i++) { key(6, @"z", cmd, false); nap(0.12); }
    expect("command and z, some times", high, n, at);
    key(98, @"\uf70a", NSEventModifierFlagFunction, false); nap(0.12);
    key(51, @"\x7f", cmd | shift, false); nap(0.12);
    printf("C\t%s\tthe change is put back\t%llu bytes, before %llu\n", seen.anchor != n ? "ok" : "BAD", seen.anchor, n); bad += seen.anchor == n;
    key(6, @"z", cmd, false); expect("and comes again", high, n, seen.caret);
    key(15, @"r", cmd, false); nap(0.12); key(15, @"r", cmd, false); expect("wrap on and off", high, n, seen.caret);
    key(53, @"\x1b", 0, false); nap(0.12); printf("C\t%s\tescape: the text is read again\t%llu\n", seen.anchor == 0 ? "ok" : "BAD", seen.anchor); bad += seen.anchor != 0;
}

// VIEW=changes with docs/sample/before/queue.ts and docs/sample/queue.ts, side by side. See bench/changes.blood for what `seen` and `places` hold.
static void check_changes(void) {
    double row = places.row, head = round(row * 1.8), top = BAR + head, x = places.file + 50;
    uint64_t high = seen.len;
    expect("the first change is the current one or none is", high, 0, seen.caret);
    wheel(x, 200, 60, 1, 0, false); wheel(x, 200, 40, 2, 0, false); expect_top("trackpad down", 100);
    wheel(x, 200, -1000, 0, 2, false); expect_top("stops at the start", 0);
    swipe(x, 200, 200, 0, 0, 2, false); expect_left("no way sideways while all lines fit", 0, true);
    key(2, @"d", NSEventModifierFlagCommand, false); nap(0.12); said("one column has more rows", seen.len > high, [NSString stringWithFormat:@"%llu, before %llu", seen.len, high]);
    key(2, @"d", NSEventModifierFlagCommand, false); expect("side by side again", high, 0, seen.caret);
    press(places.editor - 5 * places.cell, top + 1.5 * row, 1); nap(0.12); printf("C\t%s\ta click on a number\tline %llu\n", places.lines == 2 ? "ok" : "BAD", places.lines); bad += places.lines != 2;
    said("a comment opens under its line", seen.len > high, [NSString stringWithFormat:@"%llu, before %llu", seen.len, high]);
    nap(0.5);
    press(places.editor - 5 * places.cell, top + 1.5 * row, 1); nap(0.12); said("the next click closes it", seen.len == high, [NSString stringWithFormat:@"%llu", seen.len]);
    mouse(NSEventTypeLeftMouseDown, places.editor + 1, top + 1.5 * row, 1); mouse(NSEventTypeLeftMouseDragged, places.editor + 3 * places.cell, top + 1.5 * row, 1); nap(0.03);
    mouse(NSEventTypeLeftMouseDragged, places.editor + 6 * places.cell, top + 1.5 * row, 1); mouse(NSEventTypeLeftMouseUp, places.editor + 6 * places.cell, top + 1.5 * row, 1); expect("a drag selects in one half", high, 6, seen.caret);
    nap(0.5);
    press(places.file + 20 * places.cell, top + 23.5 * row, 1); expect("a click on a bar opens its 4 lines", high + (uint64_t)(3 * row), seen.anchor, seen.caret);
    nap(0.5);
    press(2 * places.cell, BAR + head / 2, 1); nap(0.12); said("a click on the head closes the file", seen.len <= 2 * head, [NSString stringWithFormat:@"%llu points high", seen.len]);
    nap(0.5);
    press(2 * places.cell, BAR + head / 2, 1); expect("and opens it", high + (uint64_t)(3 * row), seen.anchor, seen.caret);
    uint64_t was = seen.caret;
    arrow(125, NSDownArrowFunctionKey, NSEventModifierFlagOption); nap(0.12); printf("C\t%s\tnext change\trow %llu, before %llu\n", seen.caret > was ? "ok" : "BAD", seen.caret, was); bad += seen.caret <= was;
    arrow(125, NSDownArrowFunctionKey, NSEventModifierFlagOption); nap(0.12); was = seen.caret;
    arrow(126, NSUpArrowFunctionKey, NSEventModifierFlagOption); nap(0.12); printf("C\t%s\tthe change before\trow %llu, before %llu\n", seen.caret < was ? "ok" : "BAD", seen.caret, was); bad += seen.caret >= was;
    edit_changes(top);
}

// Only our own window. The call is out of the SDK, but still there.
static void picture(const char *png) {
    typedef CGImageRef (*Take)(CGRect, uint32_t, uint32_t, uint32_t);
    Take take = (Take)dlsym(RTLD_DEFAULT, "CGWindowListCreateImage");
    __block bool ok = false;
    on_main(^{
        CGImageRef i = take ? take(CGRectNull, 1u << 3, (uint32_t)win.windowNumber, 1u | 1u << 3) : NULL;
        if (!i) return;
        NSBitmapImageRep *rep = [[NSBitmapImageRep alloc] initWithCGImage:i];
        ok = [[rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}] writeToFile:@(png) atomically:YES];
        printf("N\tpicture %ld x %ld\n", (long)rep.pixelsWide, (long)rep.pixelsHigh);
        CGImageRelease(i);
    });
    bad += !ok;
}

static void shot(const char *png) {
    arrow(125, NSDownArrowFunctionKey, NSEventModifierFlagCommand);
    for (const char *s = "const typed = [1, 2, `${greet('you')}`]"; *s; s++) {
        if (*s == ' ') key(49, @" ", 0, false); else key(0, [NSString stringWithFormat:@"%c", *s], 0, false);
        nap(0.02);
    }
    mouse(NSEventTypeLeftMouseDown, places.file + 2 * places.cell + 1, line(8), 1);
    mouse(NSEventTypeLeftMouseDragged, places.file + 7 * places.cell + 1, line(11), 1);
    mouse(NSEventTypeLeftMouseUp, places.file + 7 * places.cell + 1, line(11), 1);
    nap(0.3);
    press(places.editor + 41 * places.cell, line(9), 1);
    nap(1.5);
    picture(png);
}

void *drive(void *unused) {
    (void)unused;
    @autoreleasepool {
        pthread_set_qos_class_self_np(QOS_CLASS_USER_INTERACTIVE, 0);
        srand48(7);
        busy_cpu = atof(getenv("PROBE_CPU_MS") ?: "0") / 1e3; busy_gpu = atof(getenv("PROBE_GPU_MS") ?: "0") / 1e3; stray = atof(getenv("PROBE_STRAY_MS") ?: "0") / 1e3;
        double opened = CACurrentMediaTime();
        id act = [NSProcessInfo.processInfo beginActivityWithOptions:NSActivityUserInitiated | NSActivityLatencyCritical reason:@"timing"];
        nap(0.5);
        __block CADisplayLink *link;
        on_main(^{
            for (NSWindow *w in NSApp.windows) if (w.isVisible) win = w;
            if (NSApp.keyWindow) win = NSApp.keyWindow;
            double w, h;
            if (sscanf(getenv("SIZE") ?: "", "%lfx%lf", &w, &h) == 2) [win setContentSize:NSMakeSize(w, h)];
            win.level = NSFloatingWindowLevel; [win orderFrontRegardless];
            if (getenv("PROBE_ACTIVE")) { [NSApp activateIgnoringOtherApps:YES]; [win makeKeyAndOrderFront:nil]; }
            [NSNotificationCenter.defaultCenter addObserverForName:NSWindowWillStartLiveResizeNotification object:win queue:nil usingBlock:^(NSNotification *n) { (void)n; live = true; }];
            link = [win displayLinkWithTarget:[ProbeTick new] selector:@selector(tick:)]; link.paused = YES;
            [link addToRunLoop:NSRunLoop.mainRunLoop forMode:NSRunLoopCommonModes];
        });
        nap(1.0);
        char *plan = strdup(getenv("PLAN") ?: NSProcessInfo.processInfo.arguments[1].UTF8String), *one;
        if (!strcmp(plan, "check")) { if (getenv("VIEW")) check_changes(); else check(); }
        else if (!strcmp(plan, "people")) check_people();
        else if (!strncmp(plan, "shot ", 5)) shot(plan + 5);
        else {
            // macOS gives no shown time for the first frame we watch.
            key(7, @"x", 0, false); nap(0.4);
            while ((one = strsep(&plan, ","))) {
                char mode[16]; double amount;
                if (sscanf(one, "%15s %lf", mode, &amount) == 2) block(mode, amount, link);
            }
        }
        on_main(^{
            printf("W\t%.0f x %.0f\t%ld Hz\tvisible %d\tkey %d\tactive %d\tlow power mode %d\topen %.1f s\n", NSWidth(win.contentView.frame), NSHeight(win.contentView.frame), (long)win.screen.maximumFramesPerSecond, (win.occlusionState & NSWindowOcclusionStateVisible) != 0, win.isKeyWindow, NSApp.isActive, NSProcessInfo.processInfo.lowPowerModeEnabled, CACurrentMediaTime() - opened);
        });
        (void)act;
    }
    fflush(stdout);
    _exit(bad ? 1 : 0);
}
