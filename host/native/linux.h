// What the files for Linux share. `ui` 0.0.28 talks to the screen through libxcb and libwayland-client.
// linux.c has some functions of these two itself: they hand on, and see what `ui` leaves out.
#pragma once
#include <stdint.h>

// A window of `ui`. Each has its own connection to the screen.
typedef struct {
    const void *key;  // X11: the connection. Wayland: what `ui` gives to its listeners.
    void *display;    // Wayland only
    uint64_t host;    // the number that `ui` has for it, 0 while not known
    uint32_t xwin;    // X11 only, 0 without the focus
} Window;

// From ui_host_abi.h of `ui`.
enum { EV_SCROLL = 6, EV_TEXT = 8, WHEEL_PRECISE = 1 << 22, WHEEL_NOTCH = 1 << 23 };
uint64_t blood_ui_post_event(uint64_t host, uint64_t kind, uint64_t mods, int64_t a, int64_t b);

// The function of that name in the libraries. Null without the library.
void *linux_real(const char *name);

// letters/native/keys.c
int letters_caret_of(uint64_t host, float into[4]);
int letters_keys_wanted(void);
void letters_keys_to(uint64_t host, int x, int y, int w, int h, void (*ring)(void));
