// What the user has set in the system. Each is a read of a property that AppKit keeps.
#import <AppKit/AppKit.h>
#include <stdint.h>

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

// Milliseconds that the caret is on, or off. 0 when the user has set none.
uint64_t user_blink(uint64_t off) {
    double ms = [NSUserDefaults.standardUserDefaults doubleForKey:off ? @"NSTextInsertionPointBlinkPeriodOff" : @"NSTextInsertionPointBlinkPeriodOn"];
    return ms > 0 && ms < 1e9 ? (uint64_t)ms : 0;
}
