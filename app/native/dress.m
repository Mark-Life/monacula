// What makes a window one of macOS: the dot for text that is not saved, the icon of the file, its place on the screen, files dropped on it.
#import <AppKit/AppKit.h>
#import <objc/runtime.h>
#include <stdint.h>

void *blood_mac_nswindow(uint64_t host);
void files_ask(const char *path);

static NSArray<NSURL *> *files_in(id<NSDraggingInfo> drag) {
    return [drag.draggingPasteboard readObjectsForClasses:@[NSURL.class] options:@{ NSPasteboardURLReadingFileURLsOnlyKey : @YES }];
}
static NSDragOperation entered(id self, SEL cmd, id<NSDraggingInfo> drag) { (void)self, (void)cmd; return files_in(drag).count ? NSDragOperationCopy : NSDragOperationNone; }
static BOOL dropped(id self, SEL cmd, id<NSDraggingInfo> drag) {
    (void)self, (void)cmd;
    NSArray<NSURL *> *all = files_in(drag);
    for (NSURL *u in all) files_ask(u.fileSystemRepresentation);
    [NSApp activate];
    return all.count > 0;
}

static NSView *text_view(NSView *v) {
    if ([v isKindOfClass:NSClassFromString(@"UiMetalView")]) return v;
    for (NSView *w in v.subviews) { NSView *found = text_view(w); if (found) return found; }
    return nil;
}

static void later(double ms, dispatch_queue_t on, dispatch_block_t work) { dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(ms * NSEC_PER_MSEC)), on, work); }

// The icon comes from the disk.
static void name_file(NSWindow *w, NSURL *file) {
    if (file == w.representedURL || [file isEqual:w.representedURL]) return;
    w.representedURL = file;
    if (file) later(0, dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
        NSImage *icon = [NSWorkspace.sharedWorkspace iconForFile:file.path];
        later(0, dispatch_get_main_queue(), ^{ if ([w.representedURL isEqual:file]) [w standardWindowButton:NSWindowDocumentIconButton].image = icon; });
    });
}

// Once for each change. `path`: empty for a text without a file. A new window gets it a moment after its first picture, or that would come later.
void dress_window(uint64_t host, const uint8_t *path, size_t n, uint64_t changed) {
    @autoreleasepool {
        NSWindow *w = (__bridge NSWindow *)blood_mac_nswindow(host);
        if (!w) return;
        NSURL *file = n ? [NSURL fileURLWithPath:[[NSString alloc] initWithBytes:path length:n encoding:NSUTF8StringEncoding] ?: @"" isDirectory:NO] : nil;
        w.documentEdited = changed != 0;
        NSView *v = text_view(w.contentView);
        if (!v || v.registeredDraggedTypes.count) { name_file(w, file); return; }
        later(50, dispatch_get_main_queue(), ^{
            class_addMethod(v.class, @selector(draggingEntered:), (IMP)entered, "Q@:@");
            class_addMethod(v.class, @selector(performDragOperation:), (IMP)dropped, "B@:@");
            [v registerForDraggedTypes:@[NSPasteboardTypeFileURL]];
            name_file(w, file);
        });
    }
}

// Width, height, left and bottom of a window. 0: it has none that a new one could take over.
uint64_t dress_frame(uint64_t host, double *into, size_t room) {
    @autoreleasepool {
        NSWindow *w = (__bridge NSWindow *)blood_mac_nswindow(host);
        if (!w || !w.visible || room < 4 || w.styleMask & NSWindowStyleMaskFullScreen) return 0;
        NSRect f = w.frame;
        into[0] = f.size.width, into[1] = f.size.height, into[2] = f.origin.x, into[3] = f.origin.y;
        return 1;
    }
}

// Where a window like the one in `frame` opens: there, or with `beside` a little lower and to the right. Always whole on a screen; `frame` gets smaller where it has to.
uint64_t dress_place(double *frame, size_t room, uint64_t beside) {
    @autoreleasepool {
        if (room < 4) return 0;
        NSRect f = NSMakeRect(frame[2], frame[3], frame[0], frame[1]);
        NSScreen *screen = nil;
        CGFloat most = 0;
        for (NSScreen *s in NSScreen.screens) {
            NSRect both = NSIntersectionRect(s.visibleFrame, f);
            if (both.size.width * both.size.height > most) most = both.size.width * both.size.height, screen = s;
        }
        if (!screen) return 0;
        NSRect all = screen.visibleFrame;
        f.origin.x += beside ? 24 : 0;
        f.origin.y -= beside ? 24 : 0;
        f.size.width = MIN(f.size.width, all.size.width);
        f.size.height = MIN(f.size.height, all.size.height);
        // Over the edge: again from the upper left corner.
        if (NSMaxX(f) > NSMaxX(all) || f.origin.x < all.origin.x) f.origin.x = beside ? all.origin.x : MIN(MAX(f.origin.x, all.origin.x), NSMaxX(all) - f.size.width);
        if (f.origin.y < all.origin.y || NSMaxY(f) > NSMaxY(all)) f.origin.y = beside ? NSMaxY(all) - f.size.height : MIN(MAX(f.origin.y, all.origin.y), NSMaxY(all) - f.size.height);
        frame[0] = f.size.width, frame[1] = f.size.height, frame[2] = f.origin.x, frame[3] = f.origin.y;
        return 1;
    }
}

// The path of the app. 0: it runs without a bundle.
uint64_t dress_bundle(uint8_t *into, size_t room) {
    @autoreleasepool {
        NSBundle *b = NSBundle.mainBundle;
        const char *p = b.bundleIdentifier ? b.bundlePath.fileSystemRepresentation : NULL;
        size_t n = p ? strlen(p) : 0;
        if (!n || n > room) return 0;
        memcpy(into, p, n);
        return n;
    }
}

uint64_t dress_ctrl(void) { return NSEvent.modifierFlags & NSEventModifierFlagControl ? 1 : 0; }

// Only for the other systems.
void dress_front(uint64_t host, const uint8_t *title, size_t n) { (void)host, (void)title, (void)n; }
void dress_tell(const uint8_t *words, size_t n) { (void)words, (void)n; }
uint64_t dress_program(uint8_t *into, size_t room) { (void)into, (void)room; return 0; }
