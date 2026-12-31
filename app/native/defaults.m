// Which app opens a kind of file. Only for the commands that the user calls: the app itself never asks for it.
#import <AppKit/AppKit.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>
#include <stdint.h>
#include <string.h>

static uint64_t give(NSString *s, uint8_t *into, size_t room) {
    const char *b = s.UTF8String;
    size_t n = b ? strlen(b) : 0;
    if (n > room) return 0;
    if (n) memcpy(into, b, n);
    return n;
}
static NSString *text(const uint8_t *s, size_t n) { return [[NSString alloc] initWithBytes:s length:n encoding:NSUTF8StringEncoding]; }
static UTType *type_of(const uint8_t *ending, size_t n) { return [UTType typeWithFilenameExtension:text(ending, n)]; }

// What the system calls files with this ending, without the dot.
uint64_t defaults_kind(const uint8_t *ending, size_t n, uint8_t *into, size_t room) {
    @autoreleasepool {
        UTType *t = type_of(ending, n);
        return give(t.localizedDescription ?: t.identifier, into, room);
    }
}
// The app that opens them now.
uint64_t defaults_app(const uint8_t *ending, size_t n, uint8_t *into, size_t room) {
    @autoreleasepool {
        UTType *t = type_of(ending, n);
        return t ? give([NSWorkspace.sharedWorkspace URLForApplicationToOpenContentType:t].path, into, room) : 0;
    }
}
// This app, or nothing when the program is not in one.
uint64_t defaults_self(uint8_t *into, size_t room) {
    @autoreleasepool { return NSBundle.mainBundle.bundleIdentifier ? give(NSBundle.mainBundle.bundlePath, into, room) : 0; }
}
// The system may ask the user first. Gives 1 when it is done.
uint32_t defaults_set(const uint8_t *ending, size_t n, const uint8_t *app, size_t m) {
    @autoreleasepool {
        UTType *t = type_of(ending, n);
        if (!t) return 0;
        __block int done = 0;
        [NSWorkspace.sharedWorkspace setDefaultApplicationAtURL:[NSURL fileURLWithPath:text(app, m)] toOpenContentType:t completionHandler:^(NSError *e) { dispatch_async(dispatch_get_main_queue(), ^{ done = e ? 2 : 1; }); }];
        NSDate *late = [NSDate dateWithTimeIntervalSinceNow:120];
        while (!done && late.timeIntervalSinceNow > 0) [NSRunLoop.mainRunLoop runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.1]];
        return done == 1;
    }
}
