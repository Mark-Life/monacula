// Files that the system asks for: a double click, "Open With", the Dock. Main thread only.
// `ui` 0.0.28 has an application delegate without these two methods, so they are added to it before it is made.
#import <AppKit/AppKit.h>
#import <Metal/Metal.h>
#import <QuartzCore/QuartzCore.h>
#import <objc/runtime.h>
#include <fcntl.h>
#include <stdint.h>
#include <string.h>
#include <unistd.h>

static NSMutableArray<NSData *> *waiting;
static IMP fronted;
static int bell[2] = { -1, -1 };

void times_mark(uint64_t point);

static void ask(const char *path) {
    [waiting addObject:[NSData dataWithBytes:path length:strlen(path)]];
    (void)!write(bell[1], "", 1);
}

static void open_urls(id self, SEL cmd, NSApplication *app, NSArray<NSURL *> *urls) {
    (void)self, (void)cmd, (void)app;
    times_mark(0);
    // An address of a website is no file: then as if nothing was named.
    for (NSURL *u in urls) ask(u.isFileURL ? u.fileSystemRepresentation : "");
}

static BOOL open_untitled(id self, SEL cmd, NSApplication *app) {
    (void)self, (void)cmd, (void)app;
    ask("");
    return YES;
}

static void warm(void) {
    (void)MTLCreateSystemDefaultDevice();
    CTFontRef f = CTFontCreateWithName(CFSTR("Menlo"), 13, NULL);
    CGGlyph g; UniChar c = 'a';
    if (CTFontGetGlyphsForCharacters(f, &c, &g, 1)) CGPathRelease(CTFontCreatePathForGlyph(f, g, NULL));
    CFRelease(f);
}

static void to_front(id self, SEL cmd, id sender) {
    ((void (*)(id, SEL, id))fronted)(self, cmd, sender);
    [CATransaction flush];
}

// Gives a file descriptor that can be read when a path waits, -1 when the system never asks.
int32_t files_start(void) {
    Class delegate = NSClassFromString(@"UiAppDelegate");
    if (!delegate || pipe(bell)) return -1;
    for (int i = 0; i < 2; i++) { fcntl(bell[i], F_SETFL, O_NONBLOCK); fcntl(bell[i], F_SETFD, FD_CLOEXEC); }
    waiting = [NSMutableArray new];
    class_addMethod(delegate, @selector(application:openURLs:), (IMP)open_urls, "v@:@@");
    class_addMethod(delegate, @selector(applicationOpenUntitledFile:), (IMP)open_untitled, "B@:@");
    // The program reads its own arguments: without the first line AppKit would open them a second time.
    // Without the second a new window takes a quarter of a second to grow to its size.
    @autoreleasepool { [NSUserDefaults.standardUserDefaults registerDefaults:@{ @"NSTreatUnknownArgumentsAsOpen" : @"NO", @"NSAutomaticWindowAnimationsEnabled" : @NO }]; }
    // Such a window goes to the system with the next turn of the main loop, which can be the next blink of the caret: so at once.
    fronted = method_setImplementation(class_getInstanceMethod(NSWindow.class, @selector(makeKeyAndOrderFront:)), (IMP)to_front);
    // The driver of the graphics card and the font system load while AppKit starts.
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INTERACTIVE, 0), ^{ warm(); });
    return bell[0];
}

// Puts the next path into `into`. Gives its length and 1 more, so that 1 is a text without a file and 0 is nothing.
uint64_t files_next(uint8_t *into, size_t room) {
    char rung[64];
    while (read(bell[0], rung, sizeof rung) > 0) {}
    while (waiting.count) {
        NSData *path = waiting.firstObject;
        [waiting removeObjectAtIndex:0];
        if (path.length > room) continue;
        memcpy(into, path.bytes, path.length);
        return path.length + 1;
    }
    return 0;
}
