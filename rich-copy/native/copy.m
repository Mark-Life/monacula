// One item with up to three forms of the same text. Main thread only. `name`: a clipboard of its own, for tests.
#import <AppKit/AppKit.h>

static BOOL add(NSPasteboardItem *item, NSPasteboardType type, const uint8_t *p, size_t n) {
    return n == 0 || [item setData:[NSData dataWithBytes:p length:n] forType:type];
}

uint32_t rich_copy_put(const uint8_t *name, size_t name_len, const uint8_t *text, size_t text_len, const uint8_t *html, size_t html_len, const uint8_t *rtf, size_t rtf_len) {
    @autoreleasepool {
        NSPasteboardItem *item = [NSPasteboardItem new];
        if (!add(item, NSPasteboardTypeString, text, text_len) || !add(item, NSPasteboardTypeHTML, html, html_len) || !add(item, NSPasteboardTypeRTF, rtf, rtf_len)) return 0;
        NSPasteboard *board = name_len == 0 ? NSPasteboard.generalPasteboard : [NSPasteboard pasteboardWithName:[[NSString alloc] initWithBytes:name length:name_len encoding:NSUTF8StringEncoding]];
        [board clearContents];
        return [board writeObjects:@[item]];
    }
}
