// What the files for Linux share. `ui` 0.0.28 talks to the screen through libxcb and libwayland-client.
// linux.c has some functions of these two itself: they hand on, and see what `ui` leaves out.
#pragma once
#include <stddef.h>
#include <stdint.h>

// What select_wayland.c has of a window.
typedef struct {
    void *display, *registry, *manager, *seat, *device, *offer, *source;
    uint32_t serial; // of the last button
} Select;

// A window of `ui`. Each has its own connection to the screen.
typedef struct {
    const void *key;  // X11: the connection. Wayland: what `ui` gives to its listeners.
    void *display, *surface; // Wayland only
    uint64_t host;    // the number that `ui` has for it, 0 while not known
    uint32_t xwin;    // X11 only, 0 without the focus
    Select *select;   // Wayland only
    struct Frame *frame;
} Window;

// From ui_host_abi.h of `ui`.
enum { EV_SCROLL = 6, EV_TEXT = 8, WHEEL_PRECISE = 1 << 22, WHEEL_NOTCH = 1 << 23 };
uint64_t blood_ui_post_event(uint64_t host, uint64_t kind, uint64_t mods, int64_t a, int64_t b);

void select_x11_put(const uint8_t *text, size_t n);
char *select_x11_get(size_t *n);
struct wl_display;
void select_open(Select *, struct wl_display *);
void select_seat(Select *, void *seat);
void select_close(Select *);
void select_wayland_put(Select *, const uint8_t *text, size_t n);
char *select_wayland_get(Select *, size_t *n);

// letters/native/reader: see reader.h there.
typedef struct {
    void (*wake)(void);
    void (*where)(uint64_t host, float wide, float into[3]);
    uint64_t (*act)(uint64_t host, uint64_t kind, uint64_t mods, int64_t a, int64_t b);
} ReaderHooks;
void reader_listen(uint64_t on, const ReaderHooks *);

// letters/native/keys.c
int letters_caret_of(uint64_t host, float into[4]);
int letters_keys_wanted(void);
void letters_keys_to(uint64_t host, int x, int y, int w, int h, void (*ring)(void));
