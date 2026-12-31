// The panels of the system for a path. They run on their own: nothing else of the app goes on until the user is done.
#import <AppKit/AppKit.h>
#include <stdint.h>
#include <string.h>

static NSString *text(const uint8_t *s, size_t n) { return [[NSString alloc] initWithBytes:s length:n encoding:NSUTF8StringEncoding] ?: @""; }
static uint64_t give(NSArray<NSURL *> *all, uint8_t *into, size_t room) {
    size_t n = 0;
    for (NSURL *u in all) {
        const char *p = u.fileSystemRepresentation;
        size_t m = p ? strlen(p) + 1 : 0;
        if (n + m > room) break;
        if (m) memcpy(into + n, p, m);
        n += m;
    }
    return n + 1;
}

// Gives 0 where there is no panel, else 1 and the length of what is in `into`: paths, each with a zero behind it.
uint64_t panels_open(uint64_t host, const uint8_t *folder, size_t n, uint8_t *into, size_t room) {
    (void)host;
    @autoreleasepool {
        NSOpenPanel *p = NSOpenPanel.openPanel;
        p.allowsMultipleSelection = YES;
        if (n) p.directoryURL = [NSURL fileURLWithPath:text(folder, n)];
        return [p runModal] == NSModalResponseOK ? give(p.URLs, into, room) : 1;
    }
}
uint64_t panels_save(uint64_t host, const uint8_t *folder, size_t n, const uint8_t *name, size_t m, uint8_t *into, size_t room) {
    (void)host;
    @autoreleasepool {
        NSSavePanel *p = NSSavePanel.savePanel;
        p.canCreateDirectories = YES;
        p.nameFieldStringValue = text(name, m);
        if (n) p.directoryURL = [NSURL fileURLWithPath:text(folder, n)];
        return [p runModal] == NSModalResponseOK && p.URL ? give(@[p.URL], into, room) : 1;
    }
}
uint64_t panels_next(uint8_t *into, size_t room) { (void)into, (void)room; return 0; }
