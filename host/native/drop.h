// Files that are dropped on a window. `ui` 0.0.28 takes none on Linux.
#pragma once
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

struct xcb_connection_t;
struct wl_data_offer;
// X11: true when the event was for this.
bool drop_x11(struct xcb_connection_t *, const void *event);
// Wayland: a drag over a window, and its end there.
void drop_over(struct wl_data_offer *, uint32_t serial);
void drop_here(struct wl_data_offer *, void *display);
// The next path into `into`: its length and 1 more, 0 when there is none.
uint64_t linux_dropped(uint8_t *into, size_t room);
