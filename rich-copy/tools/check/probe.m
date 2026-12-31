// What macOS makes of the three forms on a clipboard with a name. Never touches the one of the user.
#import <AppKit/AppKit.h>

static NSAttributedString *seen;

static NSPasteboard *board(const uint8_t *name, size_t n) { return [NSPasteboard pasteboardWithName:[[NSString alloc] initWithBytes:name length:n encoding:NSUTF8StringEncoding]]; }

// The number of changes of the clipboard of the user: a read of a number, not of what is on it.
uint64_t probe_changes(void) { return (uint64_t)NSPasteboard.generalPasteboard.changeCount; }

void probe_free(const uint8_t *name, size_t n) { [board(name, n) releaseGlobally]; }

// 0: plain, 1: RTF, 2: HTML. Gives the bytes of its text, or -1.
int64_t probe_read(const uint8_t *name, size_t n, uint32_t form, uint8_t *out, size_t room) {
    @autoreleasepool {
        NSPasteboard *b = board(name, n);
        if (form == 0) { NSString *s = [b stringForType:NSPasteboardTypeString]; seen = s ? [[NSAttributedString alloc] initWithString:s] : nil; }
        else {
            NSData *d = [b dataForType:form == 1 ? NSPasteboardTypeRTF : NSPasteboardTypeHTML];
            seen = d ? [[NSAttributedString alloc] initWithData:d options:@{ NSDocumentTypeDocumentAttribute : form == 1 ? NSRTFTextDocumentType : NSHTMLTextDocumentType } documentAttributes:nil error:nil] : nil;
        }
        NSData *u = [seen.string dataUsingEncoding:NSUTF8StringEncoding];
        if (!u) return -1;
        memcpy(out, u.bytes, MIN(u.length, room));
        return (int64_t)u.length;
    }
}

// The look of a UTF-16 unit of what was read last: sRGB, then bold, italic, underline.
uint32_t probe_look(uint64_t at) {
    if (at >= seen.length) return UINT32_MAX;
    NSDictionary *a = [seen attributesAtIndex:at effectiveRange:NULL];
    NSColor *c = [a[NSForegroundColorAttributeName] colorUsingColorSpace:NSColorSpace.sRGBColorSpace];
    NSFontTraitMask t = [NSFontManager.sharedFontManager traitsOfFont:a[NSFontAttributeName]];
    uint32_t rgb = (uint32_t)lround(c.redComponent * 255) << 16 | (uint32_t)lround(c.greenComponent * 255) << 8 | (uint32_t)lround(c.blueComponent * 255);
    return rgb | (t & NSBoldFontMask ? 1u << 24 : 0) | (t & NSItalicFontMask ? 1u << 25 : 0) | ([a[NSUnderlineStyleAttributeName] intValue] ? 1u << 26 : 0);
}
