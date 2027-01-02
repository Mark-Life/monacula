// Sees the input of each window before `ui` 0.0.28 does, and gives it what `ui` leaves out: the wheel to the side.
#include "linux.h"
#include "frame.h"
#include "drop.h"
#include <dlfcn.h>
#include <glob.h>
#include <stdlib.h>
#include <string.h>

enum { MOST = 64, NOTCH = 120 * 16 };
static Window all[MOST];
static int count;

static void *real_one(const char *name) { return dlsym(RTLD_NEXT, name); }

static Window *of(const void *key) {
    for (int i = 0; i < count; i++) if (all[i].key == key) return &all[i];
    return NULL;
}

static Window *add(const void *key, void *display) {
    if (count == MOST) return NULL;
    all[count] = (Window){ .key = key, .display = display };
    return &all[count++];
}

#if !__has_include(<wayland-client.h>)
void select_close(Select *s) { (void)s; }
void select_wayland_put(Select *s, const uint8_t *text, size_t n) { (void)s; (void)text; (void)n; }
char *select_wayland_get(Select *s, size_t *n) { (void)s; (void)n; return NULL; }
void frame_close(Frame *f) { (void)f; }
void frame_show(Frame *f, int w, int h, bool light, const uint8_t *title, size_t n) { (void)f; (void)w; (void)h; (void)light; (void)title; (void)n; }
#endif

// `ui` 0.0.28 makes OpenGL ready beside Vulkan, and Vulkan opens the driver of each kind of card. Where no card is, both are work for nothing at each start.
// So both hear that they shall leave it, when they ask for these variables. `setenv` would do too, but other threads read the variables at that time, and a program that we start would get them.
static const char *const SAID[][2] = { { "__EGL_VENDOR_LIBRARY_FILENAMES", "/dev/null" }, { "VK_LOADER_DRIVERS_DISABLE", "*intel*,*radeon*,*nouveau*,*nvidia*,*virtio*,*gfxstream*,*asahi*,*broadcom*,*panfrost*,*powervr*,*dzn*" } };

static bool has_card(void) {
    glob_t found = { 0 };
    for (const char *const *at = (const char *const[]){ "/dev/dri/render*", "/dev/nvidia*", "/dev/dxg", NULL }; *at; at++) glob(*at, found.gl_pathc ? GLOB_APPEND : 0, NULL, &found);
    bool any = found.gl_pathc > 0;
    globfree(&found);
    return any;
}

static char *told(char *given, const char *name) {
    for (int i = 0; i < 2; i++) if (!given && !strcmp(name, SAID[i][0]) && !has_card()) return (char *)SAID[i][1];
    return given;
}

typedef char *Ask(const char *);
char *getenv(const char *name) { static Ask *_Atomic real; if (!real) real = real_one("getenv"); return told(real(name), name); }
// The loader of Vulkan asks with this one.
char *secure_getenv(const char *name) { static Ask *_Atomic real; if (!real) real = real_one("secure_getenv"); return told(real(name), name); }

static void let_go(Window *w) {
    if (w->select) select_close(w->select);
    free(w->select);
    frame_close(w->frame);
}

static void drop(const void *key, const void *display) {
    for (int i = count - 1; i >= 0; i--)
        if ((key && all[i].key == key) || (display && all[i].display == display)) { let_go(&all[i]); memmove(&all[i], &all[i + 1], (size_t)(--count - i) * sizeof *all); }
}

static Window *at(uint64_t host) {
    for (int i = 0; i < count; i++) if (host && all[i].host == host) return &all[i];
    return NULL;
}

// In each turn, with the windows in the order in which they were opened: a new one belongs to the oldest connection without a window.
void linux_window(uint64_t host) {
    Window *next = NULL;
    for (int i = 0; i < count; i++) {
        if (all[i].host == host) return;
        if (!all[i].host && !next) next = &all[i];
    }
    if (next) next->host = host;
}

// What the frame of a window says, where the desktop draws none.
void linux_frame(uint64_t host, float w, float h, uint64_t light, const uint8_t *title, size_t n) {
    const Window *x = at(host);
    if (x && x->frame) frame_show(x->frame, (int)(w + 0.5f), (int)(h + 0.5f), light, title, n);
}

// The text that the mouse has selected in a window: the middle button pastes it, here and in other programs.
void linux_select(uint64_t host, const uint8_t *text, size_t n) {
    const Window *w = at(host);
    if (!w || !n) return;
    if (w->select) select_wayland_put(w->select, text, n); else if (!w->display) select_x11_put(text, n);
}

static char *held;
static size_t held_len;

// How long it is, then the text itself.
uint64_t linux_selected(uint64_t host) {
    const Window *w = at(host);
    free(held);
    held_len = 0;
    held = !w ? NULL : w->select ? select_wayland_get(w->select, &held_len) : w->display ? NULL : select_x11_get(&held_len);
    return held ? held_len : 0;
}
void linux_selected_text(uint8_t *into, size_t room) { if (held && room >= held_len) memcpy(into, held, held_len); free(held); held = NULL; }

static void sideways(const Window *w, int64_t by, uint64_t how) { if (w && w->host) blood_ui_post_event(w->host, EV_SCROLL, how, by, 0); }

#if __has_include(<xcb/xcb.h>)
#include <xcb/xcb.h>

int letters_key(xcb_connection_t *, xcb_generic_event_t *);
xcb_generic_event_t *letters_next(xcb_connection_t *, int *gave);
void letters_closed(uint64_t host, xcb_connection_t *);
void linux_caret(uint64_t host, float x, float y, float w, float h, float wide);
void idle_wake(void);

void xcb_disconnect(xcb_connection_t *c) {
    static void (*real)(xcb_connection_t *);
    const Window *w = of(c);
    letters_closed(w ? w->host : 0, c);
    drop(c, NULL);
    if (real || (real = real_one("xcb_disconnect"))) real(c);
}

// `ui` knows the wheel as the buttons 4 and 5. 6 and 7 are left and right.
xcb_generic_event_t *xcb_poll_for_event(xcb_connection_t *c) {
    static xcb_generic_event_t *(*real)(xcb_connection_t *);
    if (!real && !(real = real_one("xcb_poll_for_event"))) return NULL;
    if (!of(c)) add(c, NULL);
    static int gave;
    for (;;) {
        xcb_generic_event_t *e = letters_next(c, &gave);
        if (e) { gave = 1; return e; }
        if (gave == 2 || !(e = real(c))) { gave = 0; return NULL; }
        int kind = e->response_type & 0x7f, button = ((xcb_button_press_event_t *)e)->detail;
        const xcb_focus_in_event_t *f = (const void *)e;
        if (kind == XCB_BUTTON_PRESS && (button == 6 || button == 7)) sideways(of(c), button == 6 ? NOTCH : -NOTCH, WHEEL_NOTCH);
        if ((kind == XCB_FOCUS_IN || kind == XCB_FOCUS_OUT) && f->mode != XCB_NOTIFY_MODE_GRAB && f->mode != XCB_NOTIFY_MODE_UNGRAB && f->detail != XCB_NOTIFY_DETAIL_POINTER) {
            Window *w = of(c);
            if (w) w->xwin = kind == XCB_FOCUS_IN ? f->event : 0;
            if (w && !w->xwin) linux_caret(w->host, 0, 0, 0, 0, 0);
        }
        if (letters_key(c, e)) continue;
        if (!drop_x11(c, e)) { gave = 1; return e; }
        free(e);
    }
}

// The corner of a window on the screen, and the pixels of a point.
static void where(uint64_t host, float wide, float into[3]) {
    const Window *w = at(host);
    if (!w || w->display || !w->xwin || wide <= 0) return;
    xcb_connection_t *c = (xcb_connection_t *)w->key;
    xcb_get_geometry_reply_t *g = xcb_get_geometry_reply(c, xcb_get_geometry(c, w->xwin), NULL);
    xcb_translate_coordinates_reply_t *t = g ? xcb_translate_coordinates_reply(c, xcb_translate_coordinates(c, w->xwin, g->root, 0, 0), NULL) : NULL;
    if (t) into[0] = t->dst_x, into[1] = t->dst_y, into[2] = g->width / wide;
    free(g);
    free(t);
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
    float at[3] = { 0, 0, 0 };
    where(host, wide, at);
    if (at[2] > 0) letters_keys_to(host, (int)at[0] + (int)(x * at[2]), (int)at[1] + (int)(y * at[2]), (int)(w * at[2] + 1), (int)(h * at[2]), idle_wake);
}
#else
static void where(uint64_t host, float wide, float into[3]) { (void)host; (void)wide; (void)into; }
void linux_caret(uint64_t host, float x, float y, float w, float h, float wide) { (void)host; (void)x; (void)y; (void)w; (void)h; (void)wide; }
#endif

void idle_ring(void);
void linux_reader(uint64_t on) { reader_listen(on, &(ReaderHooks){ idle_ring, where, blood_ui_post_event }); }

#if __has_include(<wayland-client.h>)
#include <wayland-client.h>

static struct wl_display *last;
static const void *seat_of; // `ui` has the seat before the window
static void *seat;

struct wl_display *wl_display_connect(const char *name) {
    static struct wl_display *(*real)(const char *);
    return real || (real = real_one("wl_display_connect")) ? last = real(name) : NULL;
}

void wl_display_disconnect(struct wl_display *d) {
    static void (*real)(struct wl_display *);
    drop(NULL, d);
    if (real || (real = real_one("wl_display_disconnect"))) real(d);
}

// The same of the clipboard, which brings dropped files too.
static const struct wl_data_device_listener *device;
static struct wl_data_offer *over;
static void *over_display;
#define D_UI(call, ...) static void d_##call(void *w, struct wl_data_device *d __VA_OPT__(,) __VA_ARGS__)
D_UI(data_offer, struct wl_data_offer *o) { device->data_offer(w, d, o); }
D_UI(enter, uint32_t n, struct wl_surface *s, wl_fixed_t x, wl_fixed_t y, struct wl_data_offer *o) {
    device->enter(w, d, n, s, x, y, o);
    for (int i = 0; i < count; i++) if (all[i].surface == s) over_display = all[i].display;
    drop_over(over = o, n);
}
D_UI(leave) { over = NULL; device->leave(w, d); }
D_UI(motion, uint32_t t, wl_fixed_t x, wl_fixed_t y) { device->motion(w, d, t, x, y); }
D_UI(drop) { if (over_display) drop_here(over, over_display); over = NULL; device->drop(w, d); }
D_UI(selection, struct wl_data_offer *o) { device->selection(w, d, o); }

// The same of xdg-shell. `ui` gets the size without the bar.
typedef struct { void (*configure)(void *, struct wl_proxy *, int32_t, int32_t, struct wl_array *), (*close)(void *, struct wl_proxy *); } Toplevel;
static const Toplevel *toplevel;
static void t_configure(void *w, struct wl_proxy *t, int32_t wide, int32_t high, struct wl_array *states) {
    const Window *x = of(w);
    toplevel->configure(w, t, wide, x && x->frame ? frame_configure(x->frame, wide, high, states) : high, states);
}
static void t_close(void *w, struct wl_proxy *t) { toplevel->close(w, t); }

// Stands before the listener of `ui` for the pointer. `ui` leaves out the axis to the side.
typedef struct { const struct wl_pointer_listener *ui; int fine, notches; } Pointer;
static Pointer pointer;
#define TO_UI(call, ...) static void p_##call(void *w, struct wl_pointer *p __VA_OPT__(,) __VA_ARGS__)
static Frame *framed(void *w) { const Window *x = of(w); return x ? x->frame : NULL; }
TO_UI(enter, uint32_t n, struct wl_surface *s, wl_fixed_t x, wl_fixed_t y) {
    Frame *f = framed(w);
    if (!f || !frame_enter(f, p, s, n, wl_fixed_to_double(x), wl_fixed_to_double(y))) pointer.ui->enter(w, p, n, s, x, y);
}
TO_UI(leave, uint32_t n, struct wl_surface *s) { Frame *f = framed(w); if (!f || !frame_leave(f)) pointer.ui->leave(w, p, n, s); }
TO_UI(motion, uint32_t t, wl_fixed_t x, wl_fixed_t y) {
    Frame *f = framed(w);
    if (!f || !frame_motion(f, p, wl_fixed_to_double(x), wl_fixed_to_double(y))) pointer.ui->motion(w, p, t, x, y);
}
TO_UI(button, uint32_t n, uint32_t t, uint32_t b, uint32_t on) {
    Window *x = of(w);
    bool close = false;
    if (x && x->select) x->select->serial = n;
    if (!x || !x->frame || !frame_button(x->frame, x->select ? x->select->seat : NULL, n, t, b, on, &close)) pointer.ui->button(w, p, n, t, b, on);
    if (close) toplevel->close(w, NULL);
}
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
    if (!real && !(real = real_one("wl_proxy_add_listener"))) return -1;
    const char *kind = wl_proxy_get_class(p);
    Window *w = of(data);
    if (!strcmp(kind, "wl_surface") && !w) {
        w = add(data, last);
        if (w && (w->select = calloc(1, sizeof *w->select))) { select_open(w->select, last); if (seat_of == data) select_seat(w->select, seat); }
        if (w) w->surface = p, w->frame = frame_open(last, (struct wl_surface *)p);
    }
    if (!strcmp(kind, "wl_seat")) { if (w && w->select) select_seat(w->select, p); else seat = p, seat_of = data; }
    if (!strcmp(kind, "wl_pointer") && (!pointer.ui || pointer.ui == (void *)listener)) {
        static const struct wl_pointer_listener ours = {
            .enter = p_enter, .leave = p_leave, .motion = p_motion, .button = p_button, .axis = p_axis, .frame = p_frame,
            .axis_source = p_axis_source, .axis_stop = p_axis_stop, .axis_discrete = p_axis_discrete,
        };
        pointer.ui = (const void *)listener;
        listener = (void (**)(void))&ours;
    }
    if (!strcmp(kind, "wl_data_device") && (!device || device == (void *)listener)) {
        static const struct wl_data_device_listener ours = { d_data_offer, d_enter, d_leave, d_motion, d_drop, d_selection };
        device = (const void *)listener;
        listener = (void (**)(void))&ours;
    }
    if (!strcmp(kind, "xdg_surface") && w && w->frame) frame_surface(w->frame, p);
    if (!strcmp(kind, "xdg_toplevel") && w && w->frame && (!toplevel || toplevel == (void *)listener)) {
        static const struct { Toplevel ours; void *none[2]; } ours = { { t_configure, t_close }, { NULL, NULL } };
        toplevel = (const void *)listener;
        listener = (void (**)(void))&ours;
        frame_toplevel(w->frame, p);
    }
    return real(p, listener, data);
}
#endif
