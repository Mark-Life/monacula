// Files that the system asks for: a double click, "Open With", the Dock. Main thread only.
// `ui` 0.0.28 has an application delegate without these two methods, so they are added to it before it is made.
#import <AppKit/AppKit.h>
#import <Metal/Metal.h>
#import <QuartzCore/QuartzCore.h>
#import <objc/runtime.h>
#include <stdint.h>
#include <string.h>

static NSMutableArray<NSData *> *waiting;
static IMP fronted;

void times_mark(uint64_t point);

// NULL only wakes the loop, also from another thread.
void files_ask(const char *path) {
    if (path) [waiting addObject:[NSData dataWithBytes:path length:strlen(path)]];
    // The loop waits for events, so it gets one.
    [NSApp postEvent:[NSEvent otherEventWithType:NSEventTypeApplicationDefined location:NSZeroPoint modifierFlags:0 timestamp:0 windowNumber:0 context:nil subtype:0 data1:0 data2:0] atStart:NO];
}

void files_wake(void) { files_ask(NULL); }

static void open_urls(id self, SEL cmd, NSApplication *app, NSArray<NSURL *> *urls) {
    (void)self, (void)cmd, (void)app;
    times_mark(0);
    // An address of a website is no file: then as if nothing was named.
    for (NSURL *u in urls) files_ask(u.isFileURL ? u.fileSystemRepresentation : "");
}

static BOOL open_untitled(id self, SEL cmd, NSApplication *app) {
    (void)self, (void)cmd, (void)app;
    files_ask("");
    return YES;
}

static void quit(id self, SEL cmd, id sender) { (void)self, (void)cmd; [NSApp terminate:sender]; }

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

// `ui` 0.0.28 hides the title of its windows. To show it again later would cost time and jump.
static IMP hide_title;
static void keep_title(id self, SEL cmd, NSWindowTitleVisibility v) { if (object_getClass(self) != NSWindow.class) ((void (*)(id, SEL, NSWindowTitleVisibility))hide_title)(self, cmd, v); }

// Gives 1 when the system will ask, 0 when it never does.
int32_t files_start(void) {
    Class delegate = NSClassFromString(@"UiAppDelegate");
    if (!delegate) return 0;
    waiting = [NSMutableArray new];
    class_addMethod(delegate, @selector(application:openURLs:), (IMP)open_urls, "v@:@@");
    class_addMethod(delegate, @selector(applicationOpenUntitledFile:), (IMP)open_untitled, "B@:@");
    // "Quit" of `ui` 0.0.28 tells only the windows, so without one it does nothing. `terminate:` tells them too, or ends the app.
    method_setImplementation(class_getInstanceMethod(delegate, NSSelectorFromString(@"cmdQuit:")), (IMP)quit);
    // The program reads its own arguments: without the first line AppKit would open them a second time.
    // Without the second a new window takes a quarter of a second to grow to its size.
    @autoreleasepool { [NSUserDefaults.standardUserDefaults registerDefaults:@{ @"NSTreatUnknownArgumentsAsOpen" : @"NO", @"NSAutomaticWindowAnimationsEnabled" : @NO }]; }
    // Such a window goes to the system with the next turn of the main loop, which can be the next blink of the caret: so at once.
    fronted = method_setImplementation(class_getInstanceMethod(NSWindow.class, @selector(makeKeyAndOrderFront:)), (IMP)to_front);
    hide_title = method_setImplementation(class_getInstanceMethod(NSWindow.class, @selector(setTitleVisibility:)), (IMP)keep_title);
    // The driver of the graphics card and the font system load while AppKit starts.
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INTERACTIVE, 0), ^{ warm(); });
    return 1;
}

// Puts the next path into `into`. Gives its length and 1 more, so that 1 is a text without a file and 0 is nothing.
uint64_t files_next(uint8_t *into, size_t room) {
    while (waiting.count) {
        NSData *path = waiting.firstObject;
        [waiting removeObjectAtIndex:0];
        if (path.length > room) continue;
        memcpy(into, path.bytes, path.length);
        return path.length + 1;
    }
    return 0;
}
