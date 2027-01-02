// Keys, titles and pictures for the checks, from inside of the app: macOS lets a program do that to itself without a right, also over ssh.
// app/mac/hands.sh builds it, puts it into a copy of the app and asks it. Never part of a build for others.
#import <AppKit/AppKit.h>
#import <Carbon/Carbon.h>
#include <dlfcn.h>
#include <pthread.h>

typedef CGImageRef (*Take)(CGRect, uint32_t, uint32_t, uint32_t);
static NSString *folder;
static NSWindow *front(void) { return NSApp.keyWindow ?: NSApp.mainWindow; }

static unsigned short code_of(NSString *s) {
    static const char keys[] = "asdfhgzxcv\0bqweryt123465=97-80]ou[ip\0lj'k;\\,/nm.";
    unichar c = [s.lowercaseString characterAtIndex:0];
    if (c == ' ') return kVK_Space;
    for (unsigned short i = 0; i < sizeof keys - 1; i++) if (keys[i] && keys[i] == c) return i;
    return 0;
}
static void key(NSString *s, NSEventModifierFlags mods, unsigned short code) {
    NSString *shown = mods & NSEventModifierFlagShift ? s.uppercaseString : s;
    for (int up = 0; up < 2; up++)
        [NSApp postEvent:[NSEvent keyEventWithType:up ? NSEventTypeKeyUp : NSEventTypeKeyDown location:NSZeroPoint modifierFlags:mods timestamp:NSProcessInfo.processInfo.systemUptime windowNumber:front().windowNumber context:nil characters:shown charactersIgnoringModifiers:shown isARepeat:NO keyCode:code] atStart:NO];
}
static void press(NSString *keys) {
    NSArray<NSString *> *all = [keys componentsSeparatedByString:@"+"];
    NSEventModifierFlags mods = 0;
    for (NSString *m in all) {
        if ([m isEqual:@"mod"]) mods |= NSEventModifierFlagCommand;
        if ([m isEqual:@"shift"]) mods |= NSEventModifierFlagShift;
    }
    if ([all.lastObject isEqual:@"enter"]) key(@"\r", mods, kVK_Return);
    else if ([all.lastObject isEqual:@"end"]) key(@"\uF703", NSEventModifierFlagCommand | NSEventModifierFlagFunction | NSEventModifierFlagNumericPad, kVK_RightArrow);
    else key(all.lastObject, mods, code_of(all.lastObject));
}
static void picture(NSString *file) {
    Take take = (Take)dlsym(RTLD_DEFAULT, "CGWindowListCreateImage");
    CGImageRef image = take ? take(CGRectNull, kCGWindowListOptionIncludingWindow, (uint32_t)front().windowNumber, kCGWindowImageBoundsIgnoreFraming) : NULL;
    if (!image) return;
    [[[[NSBitmapImageRep alloc] initWithCGImage:image] representationUsingType:NSBitmapImageFileTypePNG properties:@{}] writeToFile:file atomically:YES];
    CGImageRelease(image);
}
static NSString *titles(void) {
    NSMutableArray *all = [NSMutableArray new];
    for (NSWindow *w in NSApp.windows) if (w.isVisible && w.title.length) [all addObject:w.title];
    return [all componentsJoinedByString:@", "];
}
static NSString *answer(NSString *verb, NSString *rest) {
    if ([verb isEqual:@"titles"]) return titles();
    if ([verb isEqual:@"owner"]) return @(getpid()).stringValue;
    if ([verb isEqual:@"front"]) [NSApp activateIgnoringOtherApps:YES];
    if ([verb isEqual:@"press"]) press(rest);
    if ([verb isEqual:@"picture"]) picture(rest);
    if ([verb isEqual:@"type"]) for (NSUInteger i = 0; i < rest.length; i++) { NSString *c = [rest substringWithRange:NSMakeRange(i, 1)]; key(c, 0, code_of(c)); }
    return @"";
}
// A question is for the app in front, or for the process that `front` names. Whoever renames the file has it.
static void look(void) {
    NSString *ask = [folder stringByAppendingPathComponent:@"ask"], *mine = [NSString stringWithFormat:@"%@.%d", ask, getpid()];
    NSString *line = [NSString stringWithContentsOfFile:ask encoding:NSUTF8StringEncoding error:nil];
    if (!line) return;
    NSRange gap = [line rangeOfString:@" "];
    NSString *verb = gap.length ? [line substringToIndex:gap.location] : line, *rest = gap.length ? [line substringFromIndex:gap.location + 1] : @"";
    if ([verb isEqual:@"front"] ? rest.intValue != getpid() : !NSApp.active) return;
    if (rename(ask.fileSystemRepresentation, mine.fileSystemRepresentation)) return;
    NSString *said = answer(verb, rest);
    unlink(mine.fileSystemRepresentation);
    [said writeToFile:[folder stringByAppendingPathComponent:@"answer"] atomically:YES encoding:NSUTF8StringEncoding error:nil];
}
static void *watch(void *unused) {
    for (;;) @autoreleasepool {
        usleep(10000);
        if (!access([folder stringByAppendingPathComponent:@"ask"].fileSystemRepresentation, F_OK)) dispatch_sync(dispatch_get_main_queue(), ^{ look(); });
    }
    return unused;
}
__attribute__((constructor)) static void begin(void) {
    const char *at = getenv("MONACULA_HANDS");
    if (!at) return;
    folder = @(at);
    [NSNotificationCenter.defaultCenter addObserverForName:NSApplicationDidFinishLaunchingNotification object:nil queue:nil usingBlock:^(NSNotification *n) {
        (void)n;
        pthread_t t;
        pthread_create(&t, NULL, watch, NULL);
    }];
}
