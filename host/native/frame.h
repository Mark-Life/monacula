// The frame of a window under Wayland, where the desktop draws none, as GNOME: bar, buttons, shadow, and edges to pull at.
#pragma once
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

typedef struct Frame Frame;
struct wl_display; struct wl_surface; struct wl_proxy; struct wl_pointer; struct wl_array;

Frame *frame_open(struct wl_display *, struct wl_surface *of_ui);
void frame_close(Frame *);
void frame_surface(Frame *, struct wl_proxy *xdg_surface);
void frame_toplevel(Frame *, struct wl_proxy *xdg_toplevel);
// The system gives the window a size and its states. What is left of the height for `ui` is the answer.
int frame_configure(Frame *, int w, int h, const struct wl_array *states);
// What `ui` shows now.
void frame_show(Frame *, int w, int h, bool light, const uint8_t *title, size_t n);
// True when the event is for the frame and not for `ui`.
bool frame_enter(Frame *, struct wl_pointer *, struct wl_surface *, uint32_t serial, double x, double y);
bool frame_leave(Frame *);
bool frame_motion(Frame *, struct wl_pointer *, double x, double y);
bool frame_button(Frame *, void *seat, uint32_t serial, uint32_t ms, uint32_t button, bool down, bool *close);
