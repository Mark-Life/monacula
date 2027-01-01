// The menu bar. Its commands come from commands.blood; what belongs to every app of macOS is made here.
// A key goes first to what has the focus: with a window of ours in front the menu only shows it, and the app looks it up in its own tables.
#import <AppKit/AppKit.h>
#import <objc/runtime.h>
#include <stdint.h>
#include <string.h>

enum { APP, FILE_, RECENT, EDIT, FIND, VIEW, THEME, WINDOW, HELP, MENUS };
static NSString *const names[MENUS] = { @"", @"File", @"Open Recent", @"Edit", @"Find", @"View", @"Theme", @"Window", @"Help" };
static const int parents[MENUS] = { -1, -1, FILE_, -1, -1, -1, VIEW, -1, -1 };

static NSMenu *bar, *menus[MENUS];
static NSMutableArray<NSNumber *> *picked;
static NSMutableArray<NSEvent *> *later;
static NSArray<NSString *> *recent;
// `able` with the text of `front` before the user, else only `alone`.
static uint64_t able = ~0ull, alone = ~0ull, on;
static __weak NSWindow *front;
static NSInteger closes;
static bool trying, refused;

static bool ours(void) { return [NSApp.keyWindow.contentView isKindOfClass:NSClassFromString(@"UiMetalView")] || [NSApp.keyWindow.firstResponder isKindOfClass:NSClassFromString(@"UiMetalView")]; }

// The window that the user sees in front. One in the Dock is none.
static NSWindow *top(void) {
    __block NSWindow *found = NSApp.keyWindow;
    if (!found) [NSApp enumerateWindowsWithOptions:NSWindowListOrderedFrontToBack usingBlock:^(NSWindow *w, BOOL *stop) { if (w.visible && w.canBecomeKeyWindow) found = w, *stop = YES; }];
    return found;
}
static bool on_text(void) { NSWindow *w = top(); return w && w == front; }
static bool can(NSInteger tag) { return ((on_text() ? able : alone) & 1ull << (tag - 1)) != 0; }

static void wake(void) { [NSApp postEvent:[NSEvent otherEventWithType:NSEventTypeApplicationDefined location:NSZeroPoint modifierFlags:0 timestamp:0 windowNumber:0 context:nil subtype:0 data1:0 data2:0] atStart:NO]; }

@interface MonaculaMenu : NSMenu
@end
@implementation MonaculaMenu
- (BOOL)performKeyEquivalent:(NSEvent *)e {
    bool outer = !trying;
    if (outer) trying = ours(), refused = false;
    BOOL done = [super performKeyEquivalent:e];
    if (outer && trying) { trying = false; if (refused) return NO; }
    return done;
}
@end

@interface MonaculaPicker : NSObject <NSMenuItemValidation, NSMenuDelegate>
@end
@implementation MonaculaPicker
- (void)pick:(NSMenuItem *)item {
    if (trying) { refused = true; return; }
    // "About" has no text of ours: Close is for that panel.
    if (item.tag == closes && !on_text()) { [top() performClose:nil]; return; }
    [picked addObject:@(item.tag)];
    // `ui` reads all events at once, and the command is done after that. What was typed behind it has to wait.
    for (NSEvent *e; (e = [NSApp nextEventMatchingMask:NSEventMaskKeyDown | NSEventMaskKeyUp untilDate:nil inMode:NSDefaultRunLoopMode dequeue:YES]);) [later addObject:e];
    wake();
}
- (BOOL)validateMenuItem:(NSMenuItem *)item {
    if (trying) return YES;
    if (NSApp.modalWindow) return NO;
    if (item.tag > 1000) return YES;
    uint64_t bit = 1ull << (item.tag - 1);
    item.state = on & bit ? NSControlStateValueOn : NSControlStateValueOff;
    if (item.tag == closes && !on_text()) return (top().styleMask & NSWindowStyleMaskClosable) != 0;
    return can(item.tag);
}
- (void)menuNeedsUpdate:(NSMenu *)m {
    while (m.numberOfItems && m.itemArray[0].tag >= 1000) [m removeItemAtIndex:0];
    NSCountedSet *all = [NSCountedSet new];
    for (NSString *p in recent) [all addObject:p.lastPathComponent];
    NSInteger at = 0;
    for (NSString *p in recent) {
        NSString *name = p.lastPathComponent;
        if ([all countForObject:name] > 1) name = [p.stringByDeletingLastPathComponent.lastPathComponent stringByAppendingPathComponent:name];
        NSMenuItem *i = [[NSMenuItem alloc] initWithTitle:name action:@selector(pick:) keyEquivalent:@""];
        i.target = self, i.tag = 1001 + at, i.toolTip = p;
        [m insertItem:i atIndex:at++];
    }
    if (at) { NSMenuItem *line = NSMenuItem.separatorItem; line.tag = 1000; [m insertItem:line atIndex:at]; }
}
@end
static MonaculaPicker *picker;

static NSString *app_name(void) { return [NSBundle.mainBundle objectForInfoDictionaryKey:@"CFBundleName"] ?: NSProcessInfo.processInfo.processName; }

static NSMenu *menu(uint64_t n) {
    if (menus[n]) return menus[n];
    menus[n] = [[MonaculaMenu alloc] initWithTitle:n ? names[n] : app_name()];
    NSMenuItem *head = [[NSMenuItem alloc] initWithTitle:menus[n].title action:nil keyEquivalent:@""];
    head.submenu = menus[n];
    [parents[n] < 0 ? bar : menu(parents[n]) addItem:head];
    return menus[n];
}

// An item that AppKit does itself.
static NSMenuItem *stock(uint64_t n, NSString *title, SEL does, NSString *key, NSEventModifierFlags mods) {
    NSMenuItem *i = [menu(n) addItemWithTitle:title action:does keyEquivalent:key];
    i.keyEquivalentModifierMask = mods;
    return i;
}

static void gap(uint64_t n) { [menu(n) addItem:NSMenuItem.separatorItem]; }

static SEL edit_action(NSString *label) {
    NSDictionary *all = @{ @"Undo" : @"undo:", @"Redo" : @"redo:", @"Cut" : @"cut:", @"Copy" : @"copy:", @"Paste" : @"paste:", @"Select All" : @"selectAll:" };
    return all[label] ? NSSelectorFromString(all[label]) : nil;
}

// In the order of the menus. `key`: a letter, or the number that AppKit has for a key without one. `mods`: 1 Command, 2 Shift, 4 Option, 8 Control.
void menu_add(uint64_t n, const uint8_t *label, size_t len, uint64_t key, uint64_t mods, uint64_t line, uint64_t tag) {
    @autoreleasepool {
        if (n >= MENUS) return;
        if (!bar) {
            bar = [NSMenu new], picker = [MonaculaPicker new], picked = [NSMutableArray new], later = [NSMutableArray new];
            stock(APP, [@"About " stringByAppendingString:app_name()], @selector(orderFrontStandardAboutPanel:), @"", 0);
            gap(APP);
        }
        if (n == WINDOW && !menus[WINDOW]) {
            stock(WINDOW, @"Minimize", @selector(performMiniaturize:), @"m", NSEventModifierFlagCommand);
            stock(WINDOW, @"Zoom", @selector(performZoom:), @"", 0);
            gap(WINDOW);
        }
        NSString *title = [[NSString alloc] initWithBytes:label length:len encoding:NSUTF8StringEncoding];
        if (line) gap(n);
        unichar c = (unichar)key;
        SEL own = edit_action(title);
        NSMenuItem *i = stock(n, title, own ?: @selector(pick:), key ? [NSString stringWithCharacters:&c length:1] : @"",
            (mods & 1 ? NSEventModifierFlagCommand : 0) | (mods & 2 ? NSEventModifierFlagShift : 0) | (mods & 4 ? NSEventModifierFlagOption : 0) | (mods & 8 ? NSEventModifierFlagControl : 0));
        i.tag = (NSInteger)tag;
        if ([title isEqualToString:@"Close"]) closes = i.tag;
        // Undo and the like go to what has the focus: a text of ours, or the field of a panel.
        if (!own) i.target = picker;
        if (n == RECENT) menu(n).delegate = picker;
    }
}

static BOOL validate_edit(id self, SEL cmd, NSMenuItem *item) {
    (void)cmd;
    // macOS adds items of its own, such as those for a dictation.
    if (item.menu != menus[EDIT] || !item.tag) return [self validateUserInterfaceItem:item];
    return trying || can(item.tag);
}

void menu_show(void) {
    @autoreleasepool {
        if (!bar || !NSApp) return;
        NSMenuItem *services = stock(APP, @"Services", nil, @"", 0);
        services.submenu = NSApp.servicesMenu = [[NSMenu alloc] initWithTitle:@"Services"];
        gap(APP);
        stock(APP, [@"Hide " stringByAppendingString:app_name()], @selector(hide:), @"h", NSEventModifierFlagCommand);
        stock(APP, @"Hide Others", @selector(hideOtherApplications:), @"h", NSEventModifierFlagCommand | NSEventModifierFlagOption);
        stock(APP, @"Show All", @selector(unhideAllApplications:), @"", 0);
        gap(APP);
        stock(APP, [@"Quit " stringByAppendingString:app_name()], @selector(terminate:), @"q", NSEventModifierFlagCommand);
        gap(VIEW);
        stock(VIEW, @"Enter Full Screen", @selector(toggleFullScreen:), @"f", NSEventModifierFlagCommand | NSEventModifierFlagControl);
        gap(WINDOW);
        stock(WINDOW, @"Bring All to Front", @selector(arrangeInFront:), @"", 0);
        [menus[HELP] setTitle:@"Help"];
        // Help is the last one.
        NSInteger at = [bar indexOfItemWithSubmenu:menus[HELP]];
        NSMenuItem *help = bar.itemArray[(NSUInteger)at];
        [bar removeItemAtIndex:at], [bar addItem:help];
        Class view = NSClassFromString(@"UiMetalView");
        if (view) class_addMethod(view, @selector(validateMenuItem:), (IMP)validate_edit, "B@:@");
        NSApp.mainMenu = bar;
        NSApp.windowsMenu = menus[WINDOW];
        NSApp.helpMenu = menus[HELP];
    }
}

void *blood_mac_nswindow(uint64_t host);
void menu_state(uint64_t now, uint64_t without, uint64_t marks, uint64_t host) { able = now, alone = without, on = marks, front = host ? (__bridge NSWindow *)blood_mac_nswindow(host) : nil; }

// Paths, each with a zero behind it.
void menu_recent(const uint8_t *paths, size_t n) {
    @autoreleasepool {
        NSMutableArray *all = [NSMutableArray new];
        for (size_t at = 0; at < n; at += strnlen((const char *)paths + at, n - at) + 1) {
            NSString *p = [NSString stringWithUTF8String:(const char *)paths + at];
            if (p.length) [all addObject:p];
        }
        recent = all;
    }
}

// The number of the command that was picked, 1000 and more for a recent file. 0: none.
uint64_t menu_next(void) {
    if (!picked.count) {
        for (NSEvent *e in later.reverseObjectEnumerator) [NSApp postEvent:e atStart:YES];
        [later removeAllObjects];
        return 0;
    }
    uint64_t n = picked[0].unsignedLongLongValue;
    [picked removeObjectAtIndex:0];
    return n;
}

uint64_t menu_site(const uint8_t *url, size_t n) {
    @autoreleasepool {
        NSString *words = [[NSString alloc] initWithBytes:url length:n encoding:NSUTF8StringEncoding];
        NSURL *to = words ? [NSURL URLWithString:words] : nil;
        return to && [NSWorkspace.sharedWorkspace openURL:to];
    }
}
