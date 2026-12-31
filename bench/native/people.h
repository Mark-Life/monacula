// Part of input.m. The plan "people": what an input method and a screen reader of the system ask of our window, asked by our own process.
// No input source and no setting is changed, so what a dead key gives depends on the keyboard that is chosen: that one is only noted.
static const NSRange NONE = { NSNotFound, 0 };

static void said(const char *what, bool ok, NSString *more) {
    bad += !ok;
    printf("C\t%s\t%s\t%s\n", ok ? "ok" : "BAD", what, more.UTF8String);
}

static NSView<NSTextInputClient> *field(void) { return (NSView<NSTextInputClient> *)win.firstResponder; }
static void compose(NSString *s) { on_main(^{ [field() setMarkedText:s selectedRange:NSMakeRange(s.length, 0) replacementRange:NONE]; }); }
static void commit(NSString *s) { on_main(^{ [field() insertText:s replacementRange:NONE]; }); }
static bool marked(void) { __block bool r; on_main(^{ r = field().hasMarkedText; }); return r; }

// The place of the list of an input method, from the left and the top of the text of the window.
static void expect_place(const char *what, double x, double y) {
    nap(0.12);
    __block NSRect r;
    on_main(^{ r = [win convertRectFromScreen:[field() firstRectForCharacterRange:NSMakeRange(0, 0) actualRange:NULL]]; });
    double top = NSHeight(win.contentView.frame) - NSMaxY(r);
    said(what, fabs(r.origin.x - x) < 2 && fabs(top - y) < 2 && fabs(r.size.height - places.row) < 1, [NSString stringWithFormat:@"%.1f %.1f, wanted %.1f %.1f", r.origin.x, top, x, y]);
}

// A key as the keyboard sends it, with the letter that the chosen layout gives it. It never leaves this process.
static NSEvent *hard_key(unsigned short code, CGEventFlags flags, bool again) {
    CGEventRef c = CGEventCreateKeyboardEvent(NULL, code, true);
    CGEventSetFlags(c, flags);
    CGEventSetIntegerValueField(c, kCGKeyboardEventAutorepeat, again);
    CGEventSetIntegerValueField(c, 51, win.windowNumber);
    NSEvent *e = [NSEvent eventWithCGEvent:c];
    CFRelease(c);
    return e;
}

static void picture(const char *png);

static void check_composing(void) {
    press(column(6), line(1), 1); expect("click between two letters", 31, 17, 17);
    expect_place("the list of an input method is at the caret", column(6), line(1) - places.row / 2);
    compose(@"n"); compose(@"ni"); expect("letters on their way are not in the text", 31, 17, 17);
    expect_place("and the list follows them", column(8), line(1) - places.row / 2);
    said("the system knows them", marked(), @"");
    commit(@"\u65e5\u672c"); expect("they are taken", 37, 23, 23);
    said("and gone as marked text", !marked(), @"");
    key(6, @"z", NSEventModifierFlagCommand, false); expect("one undo takes them back", 31, 17, 17);
    compose(@"x"); compose(@""); expect("a cancel leaves nothing", 31, 17, 17);
    compose(@"ab"); nap(0.1); press(column(1), line(0), 1); expect("a click elsewhere takes them as they are", 33, 1, 1);
    said("and the input method forgets them", !marked(), @"");
    key(6, @"z", NSEventModifierFlagCommand, false); nap(0.1);
    arrow(124, NSRightArrowFunctionKey, NSEventModifierFlagCommand); nap(0.1);
    uint64_t len = seen.len;
    [NSApp postEvent:hard_key(14, kCGEventFlagMaskAlternate, false) atStart:NO]; nap(0.2);
    bool dead = marked();
    [NSApp postEvent:hard_key(14, 0, false) atStart:NO]; nap(0.2);
    // In ABC and U.S. a dead key: then `e` with an accent, two bytes.
    if (dead) said("a dead key waits for its letter", seen.len == len + 2 && !marked(), [NSString stringWithFormat:@"%llu bytes", seen.len - len]);
    else printf("C\tnote\tOption and E is no dead key here: %llu bytes\n", seen.len - len);
    if (dead) {
        len = seen.len;
        [NSApp postEvent:hard_key(14, kCGEventFlagMaskAlternate, false) atStart:NO]; [NSApp postEvent:hard_key(53, 0, false) atStart:NO]; nap(0.2);
        said("escape behind a dead key leaves nothing on its way", !marked() && seen.len <= len + 2, [NSString stringWithFormat:@"%llu bytes", seen.len - len]);
    }
    len = seen.len;
    // With another layout the letter has two bytes.
    __block uint64_t one;
    on_main(^{ one = [hard_key(14, 0, false).characters lengthOfBytesUsingEncoding:NSUTF8StringEncoding]; });
    for (int i = 0; i < 4; i++) { [NSApp postEvent:hard_key(14, 0, i > 0) atStart:NO]; nap(i ? 0.05 : 0.5); }
    nap(0.3);
    said("a held key repeats: ui cannot put an accent in the place of its letter", seen.len == len + 4 * one, [NSString stringWithFormat:@"%llu bytes", seen.len - len]);
    len = seen.len;
    compose(@"n"); compose(@"ni"); nap(0.1); press(100, line(1), 1); nap(0.2);
    said("a click in another pane takes them too", seen.len == len + 2, [NSString stringWithFormat:@"%llu bytes", seen.len - len]);
    said("and nothing is left for the next field", !marked(), @"");
    press(column(6), line(1), 1); nap(0.1);
    if (!getenv("SHOT")) return;
    commit(@"\n\"\u05e9\u05dc\u05d5\u05dd 12\", \"\u0645\u0631\u062d\u0628\u0627 \u0628\u0643\", = "); compose(@"\u306b\u307b\u3093\u3054"); nap(0.3);
    picture(getenv("SHOT"));
}

static int count_nodes(NSArray *all, NSMutableArray *out) {
    int n = 0;
    for (id e in all) { [out addObject:e]; n += 1 + count_nodes([e accessibilityChildren], out); }
    return n;
}

// Needs READER=1: the demo then does what it does when a screen reader is on.
static void check_reader(void) {
    press(column(6), line(1), 1); nap(0.3);
    on_main(^{
        NSMutableArray *all = [NSMutableArray new];
        count_nodes([field() accessibilityChildren], all);
        id e = [field() accessibilityFocusedUIElement];
        NSString *value = [[e accessibilityValue] description];
        said("the editor has the focus and a role", [[e accessibilityRole] isEqual:NSAccessibilityTextFieldRole] || [[e accessibilityRole] isEqual:NSAccessibilityTextAreaRole], [e accessibilityRole]);
        said("its value is the text", [value hasPrefix:@"alpha beta\ngamma"], [NSString stringWithFormat:@"%lu letters", value.length]);
        NSRange r = [e accessibilitySelectedTextRange];
        said("the caret is told", r.location == 17 && r.length == 0, NSStringFromRange(r));
        int numbered = 0;
        for (id x in all) { NSString *s = [[x accessibilityValue] description]; numbered += [s hasPrefix:@"1: "]; }
        said("the first lines of the file and of the stream are nodes with their number", numbered == 2, [NSString stringWithFormat:@"%lu nodes", all.count]);
        NSRect f = [e accessibilityFrame], w = win.frame;
        said("the editor is inside of the window", NSContainsRect(NSInsetRect(w, -1, -1), f), NSStringFromSize(f.size));
    });
}

static void check_people(void) { if (getenv("READER")) check_reader(); else check_composing(); }
