// What the user has set in the system. Each is a read of a property that AppKit keeps.
#import <AppKit/AppKit.h>
#include <stdint.h>
#include <objc/runtime.h>

// Bit 0: a screen reader is on. Bit 1: less motion. Bit 2: more contrast.
uint64_t user_wants(void) {
    NSWorkspace *w = NSWorkspace.sharedWorkspace;
    return w.voiceOverEnabled | w.accessibilityDisplayShouldReduceMotion << 1 | w.accessibilityDisplayShouldIncreaseContrast << 2;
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
