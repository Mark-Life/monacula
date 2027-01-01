// Sees the input of each window before `ui` 0.0.28 does, and gives it what `ui` leaves out: the wheel to the side.
#include "linux.h"
#include <dlfcn.h>
#include <string.h>

enum { MOST = 64, NOTCH = 120 * 16 };
static Window all[MOST];
static int count;

void *linux_real(const char *name) { return dlsym(RTLD_NEXT, name); }

static Window *of(const void *key) {
    for (int i = 0; i < count; i++) if (all[i].key == key) return &all[i];
    return NULL;
}

static Window *add(const void *key, void *display) {
    if (count == MOST) return NULL;
    all[count] = (Window){ .key = key, .display = display };
    return &all[count++];
}

static void drop(const void *key, const void *display) {
    for (int i = count - 1; i >= 0; i--)
        if ((key && all[i].key == key) || (display && all[i].display == display)) { memmove(&all[i], &all[i + 1], (size_t)(--count - i) * sizeof *all); }
}

static Window *at(uint64_t host) {
    for (int i = 0; i < count; i++) if (host && all[i].host == host) return &all[i];
    return NULL;
}

// In each turn, with the windows in the order in which they were opened: a new one belongs to the oldest connection without a window.
void linux_window(uint64_t host) {
    Window *free = NULL;
    for (int i = 0; i < count; i++) {
        if (all[i].host == host) return;
        if (!all[i].host && !free) free = &all[i];
    }
    if (free) free->host = host;
}

static void sideways(const Window *w, int64_t by, uint64_t how) { if (w && w->host) blood_ui_post_event(w->host, EV_SCROLL, how, by, 0); }

#if __has_include(<xcb/xcb.h>)
#include <stdlib.h>
#include <xcb/xcb.h>

int letters_key(xcb_connection_t *, const xcb_generic_event_t *);
void linux_caret(uint64_t host, float x, float y, float w, float h, float wide);
void idle_wake(void);

void xcb_disconnect(xcb_connection_t *c) {
    static void (*real)(xcb_connection_t *);
    drop(c, NULL);
    if (real || (real = linux_real("xcb_disconnect"))) real(c);
}

// `ui` knows the wheel as the buttons 4 and 5. 6 and 7 are left and right.
xcb_generic_event_t *xcb_poll_for_event(xcb_connection_t *c) {
    static xcb_generic_event_t *(*real)(xcb_connection_t *);
    if (!real && !(real = linux_real("xcb_poll_for_event"))) return NULL;
    if (!of(c)) add(c, NULL);
    xcb_generic_event_t *e = real(c);
    if (!e) return e;
    int kind = e->response_type & 0x7f, button = ((xcb_button_press_event_t *)e)->detail;
    const xcb_focus_in_event_t *f = (const void *)e;
    if (kind == XCB_BUTTON_PRESS && (button == 6 || button == 7)) sideways(of(c), button == 6 ? NOTCH : -NOTCH, WHEEL_NOTCH);
    if ((kind == XCB_FOCUS_IN || kind == XCB_FOCUS_OUT) && f->mode != XCB_NOTIFY_MODE_GRAB && f->mode != XCB_NOTIFY_MODE_UNGRAB && f->detail != XCB_NOTIFY_DETAIL_POINTER) {
        Window *w = of(c);
        if (w) w->xwin = kind == XCB_FOCUS_IN ? f->event : 0;
        if (w && !w->xwin) linux_caret(w->host, 0, 0, 0, 0, 0);
    }
    if (letters_key(c, e)) { free(e); return xcb_poll_for_event(c); }
    return e;
}

// The caret of a field of `ui` in points, and how wide the window is. A height of 0: no such field, but then maybe an editor.
void linux_caret(uint64_t host, float x, float y, float w, float h, float wide) {
    static uint64_t active;
    static float old[5];
    const Window *me = at(host);
    float told[4];
    if (letters_caret_of(host, told) && h <= 0) x = told[0], y = told[1], w = told[2], h = told[3];
    if (!me || me->display || !letters_keys_wanted()) return;
    if (!me->xwin || h <= 0) { if (active == host) letters_keys_to(active = 0, 0, 0, 0, 0, idle_wake); return; }
    float now[5] = { x, y, w, h, wide };
    if (active == host && !memcmp(now, old, sizeof now)) return;
    memcpy(old, now, sizeof now);
    active = host;
    xcb_connection_t *c = (xcb_connection_t *)me->key;
    xcb_get_geometry_cookie_t (*ask_size)(xcb_connection_t *, xcb_drawable_t) = linux_real("xcb_get_geometry");
    xcb_get_geometry_reply_t *(*size)(xcb_connection_t *, xcb_get_geometry_cookie_t, xcb_generic_error_t **) = linux_real("xcb_get_geometry_reply");
    xcb_translate_coordinates_cookie_t (*ask_place)(xcb_connection_t *, xcb_window_t, xcb_window_t, int16_t, int16_t) = linux_real("xcb_translate_coordinates");
    xcb_translate_coordinates_reply_t *(*place)(xcb_connection_t *, xcb_translate_coordinates_cookie_t, xcb_generic_error_t **) = linux_real("xcb_translate_coordinates_reply");
    xcb_get_geometry_reply_t *g = size(c, ask_size(c, me->xwin), NULL);
    xcb_translate_coordinates_reply_t *t = g ? place(c, ask_place(c, me->xwin, g->root, 0, 0), NULL) : NULL;
    if (t && wide > 0) {
        float scale = g->width / wide;
        letters_keys_to(host, t->dst_x + (int)(x * scale), t->dst_y + (int)(y * scale), (int)(w * scale + 1), (int)(h * scale), idle_wake);
    }
    free(g);
    free(t);
}
#else
void linux_caret(uint64_t host, float x, float y, float w, float h, float wide) { (void)host; (void)x; (void)y; (void)w; (void)h; (void)wide; }
#endif

#if __has_include(<wayland-client.h>)
#include <wayland-client.h>

static struct wl_display *last;

struct wl_display *wl_display_connect(const char *name) {
    static struct wl_display *(*real)(const char *);
    return real || (real = linux_real("wl_display_connect")) ? last = real(name) : NULL;
}

void wl_display_disconnect(struct wl_display *d) {
    static void (*real)(struct wl_display *);
    drop(NULL, d);
    if (real || (real = linux_real("wl_display_disconnect"))) real(d);
}

// Stands before the listener of `ui` for the pointer. `ui` leaves out the axis to the side.
typedef struct { const struct wl_pointer_listener *ui; int fine, notches; } Pointer;
static Pointer pointer;
#define TO_UI(call, ...) static void p_##call(void *w, struct wl_pointer *p __VA_OPT__(,) __VA_ARGS__)
TO_UI(enter, uint32_t n, struct wl_surface *s, wl_fixed_t x, wl_fixed_t y) { pointer.ui->enter(w, p, n, s, x, y); }
TO_UI(leave, uint32_t n, struct wl_surface *s) { pointer.ui->leave(w, p, n, s); }
TO_UI(motion, uint32_t t, wl_fixed_t x, wl_fixed_t y) { pointer.ui->motion(w, p, t, x, y); }
TO_UI(button, uint32_t n, uint32_t t, uint32_t b, uint32_t on) { pointer.ui->button(w, p, n, t, b, on); }
TO_UI(axis_stop, uint32_t t, uint32_t axis) { pointer.ui->axis_stop(w, p, t, axis); }
TO_UI(frame) { pointer.notches = 0; pointer.ui->frame(w, p); }
TO_UI(axis_source, uint32_t from) {
    pointer.fine = from == WL_POINTER_AXIS_SOURCE_FINGER || from == WL_POINTER_AXIS_SOURCE_CONTINUOUS;
    pointer.ui->axis_source(w, p, from);
}
TO_UI(axis_discrete, uint32_t axis, int32_t n) {
    if (axis == WL_POINTER_AXIS_HORIZONTAL_SCROLL) pointer.notches += n;
    pointer.ui->axis_discrete(w, p, axis, n);
}
// As far as `ui` goes up and down.
TO_UI(axis, uint32_t t, uint32_t axis, wl_fixed_t v) {
    if (axis != WL_POINTER_AXIS_HORIZONTAL_SCROLL) { pointer.ui->axis(w, p, t, axis, v); return; }
    int notches = pointer.notches;
    pointer.notches = 0;
    if (pointer.fine) sideways(of(w), -v / 16, WHEEL_PRECISE);
    else sideways(of(w), notches ? -notches * NOTCH : -v * 12 / 16, WHEEL_NOTCH);
}

int wl_proxy_add_listener(struct wl_proxy *p, void (**listener)(void), void *data) {
    static int (*real)(struct wl_proxy *, void (**)(void), void *);
    if (!real && !(real = linux_real("wl_proxy_add_listener"))) return -1;
    const char *kind = wl_proxy_get_class(p);
    if (!strcmp(kind, "wl_surface") && !of(data)) add(data, last);
    if (!strcmp(kind, "wl_pointer") && (!pointer.ui || pointer.ui == (void *)listener)) {
        static const struct wl_pointer_listener ours = {
            .enter = p_enter, .leave = p_leave, .motion = p_motion, .button = p_button, .axis = p_axis, .frame = p_frame,
            .axis_source = p_axis_source, .axis_stop = p_axis_stop, .axis_discrete = p_axis_discrete,
        };
        pointer.ui = (const void *)listener;
        listener = (void (**)(void))&ours;
    }
    return real(p, listener, data);
}
#endif
