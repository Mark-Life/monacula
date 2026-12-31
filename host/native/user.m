// What the user has set in the system. Each is a read of a property that AppKit keeps.
#import <AppKit/AppKit.h>
#include <stdint.h>
#include <objc/runtime.h>
#include <string.h>

// Before there is an app, its settings tell.
static bool is_light(void) {
    NSString *name = NSApp ? NSApp.effectiveAppearance.name : [NSUserDefaults.standardUserDefaults stringForKey:@"AppleInterfaceStyle"];
    return ![name containsString:@"Dark"];
}

// Bit 0: a screen reader is on. Bit 1: less motion. Bit 2: more contrast. Bit 3: a light look.
uint64_t user_wants(void) {
    NSWorkspace *w = NSWorkspace.sharedWorkspace;
    return w.voiceOverEnabled | w.accessibilityDisplayShouldReduceMotion << 1 | w.accessibilityDisplayShouldIncreaseContrast << 2 | is_light() << 3;
}

// The window with accents for a held key puts the accent in the place of the letter. `ui` 0.0.28 would leave both, "eé",
// so a held key repeats in this app. Nothing is written to the settings.
__attribute__((constructor)) static void keys_repeat(void) {
    @autoreleasepool { [NSUserDefaults.standardUserDefaults registerDefaults:@{ @"ApplePressAndHoldEnabled" : @NO }]; }
}

// With a Russian or Greek keyboard `ui` 0.0.28 names the key of F in Command and F by its letter there, so no command is found.
// macOS knows the letter that a key gives with Command, a Latin one in all these layouts: `ui` gets that.
@implementation NSEvent (CommandLetters)
- (NSString *)command_letters:(NSEventModifierFlags)mods {
    NSString *s = [self command_letters:mods];
    bool other = s.length && [s characterAtIndex:0] > 127;
    if (mods || !(self.modifierFlags & (other ? NSEventModifierFlagCommand | NSEventModifierFlagControl : NSEventModifierFlagCommand))) return s;
    NSString *latin = [self command_letters:NSEventModifierFlagCommand];
    return latin.length ? latin : s;
}
@end
__attribute__((constructor)) static void commands_in_all_layouts(void) {
    method_exchangeImplementations(class_getInstanceMethod(NSEvent.class, @selector(charactersByApplyingModifiers:)), class_getInstanceMethod(NSEvent.class, @selector(command_letters:)));
}

// Milliseconds that the caret is on, or off. 0 when the user has set none.
uint64_t user_blink(uint64_t off) {
    double ms = [NSUserDefaults.standardUserDefaults doubleForKey:off ? @"NSTextInsertionPointBlinkPeriodOff" : @"NSTextInsertionPointBlinkPeriodOn"];
    return ms > 0 && ms < 1e9 ? (uint64_t)ms : 0;
}

// The exact name of a font of this family, for `ui`. Style: 1 is bold, 2 is italic, 3 is both. 0: the family has none, or nobody knows it.
uint64_t user_font(const uint8_t *family, size_t n, uint64_t style, uint8_t *into, size_t room) {
    @autoreleasepool {
        NSString *name = [[NSString alloc] initWithBytes:family length:n encoding:NSUTF8StringEncoding];
        if (!name.length) return 0;
        NSFontTraitMask want = (style & 1 ? NSBoldFontMask : 0) | (style & 2 ? NSItalicFontMask : 0);
        NSString *found = nil;
        NSInteger off = NSIntegerMax;
        for (NSArray *m in [NSFontManager.sharedFontManager availableMembersOfFontFamily:name]) {
            NSFontTraitMask traits = [m[3] unsignedIntegerValue] & (NSBoldFontMask | NSItalicFontMask);
            NSInteger far = labs([m[2] integerValue] - (style & 1 ? 9 : 5)); // 5 is a usual weight, 9 a bold one
            if (traits == want && far < off) { off = far; found = m[0]; }
        }
        if (!found && !style) found = [NSFont fontWithName:name size:12].fontName;
        const char *s = found.UTF8String;
        size_t len = s ? strlen(s) : 0;
        if (!len || len > room) return 0;
        memcpy(into, s, len);
        return len;
    }
}
