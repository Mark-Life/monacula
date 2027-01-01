// `ui` 0.0.28 leaves the frame to the desktop. GNOME and Weston draw none under Wayland, so this does: three more surfaces at the one of `ui`.
#include "frame.h"
#if __has_include(<wayland-client.h>)
#include "frame_paint.h"
#include "third_party/viewporter-protocol.c"
#include "third_party/viewporter-client-protocol.h"
#include <dlfcn.h>
#include <math.h>
#include <string.h>
#include <sys/mman.h>
#include <unistd.h>

enum { EACH = 4, REACH = 8, DOUBLE_MS = 400, LEFT_BUTTON = 0x110, RIGHT_BUTTON = 0x111 };
enum { TOP = 1, BOTTOM = 2, LEFT = 4, RIGHT = 8 };
// The requests of xdg-shell that are used here: `ui` has the protocol for itself.
enum { SURFACE_GEOMETRY = 3, MENU = 4, MOVE = 5, RESIZE = 6, MAXIMIZE = 9, UNMAXIMIZE = 10, MINIMIZE = 13 };
enum { STATE_MAXIMIZED = 1, STATE_FULL = 2, STATE_ACTIVE = 4, STATE_TILED = 5 };
enum { SHAPE_ARROW = 1, SHAPE_EW = 26, SHAPE_NS, SHAPE_NESW, SHAPE_NWSE };
extern const struct wl_interface wp_cursor_shape_manager_v1_interface, wp_cursor_shape_device_v1_interface;

typedef struct { struct wl_surface *on; struct wl_subsurface *sub; } Part;
struct Frame {
    struct wl_display *display;
    struct wl_surface *of_ui;
    struct wl_proxy *xdg, *top, *shapes, *shape;
    struct wl_compositor *compositor;
    struct wl_subcompositor *parts;
    struct wl_shm *shm;
    struct wp_viewporter *sizes;
    struct wp_viewport *shadow_size;
    Part bar, shadow;
    bool server, light, active, maximized, tiled, full, stale;
    int w, h, seen_w, seen_h, scale, over, held, edge;
    void *theme; // of the pointer, without `shapes`
    struct wl_surface *pointer;
    uint32_t enter, pressed_at;
    struct wl_surface *inside;
    double x, y;
    char title[256];
    size_t title_len;
};

static void o_scale(void *frame, struct wl_output *o, int32_t n) { (void)o; Frame *f = frame; if (n > f->scale) f->scale = n, f->stale = true; }
static void o_geometry(void *f, struct wl_output *o, int32_t x, int32_t y, int32_t w, int32_t h, int32_t s, const char *a, const char *b, int32_t t) { (void)f; (void)o; (void)x; (void)y; (void)w; (void)h; (void)s; (void)a; (void)b; (void)t; }
static void o_mode(void *f, struct wl_output *o, uint32_t k, int32_t w, int32_t h, int32_t r) { (void)f; (void)o; (void)k; (void)w; (void)h; (void)r; }
static void o_done(void *f, struct wl_output *o) { (void)f; (void)o; }
static const struct wl_output_listener on_output = { .geometry = o_geometry, .mode = o_mode, .done = o_done, .scale = o_scale };

static void g_add(void *frame, struct wl_registry *r, uint32_t number, const char *kind, uint32_t version) {
    Frame *f = frame;
    if (!strcmp(kind, "zxdg_decoration_manager_v1")) f->server = true;
    else if (!strcmp(kind, "wl_compositor")) f->compositor = wl_registry_bind(r, number, &wl_compositor_interface, version < 4 ? version : 4);
    else if (!strcmp(kind, "wl_subcompositor")) f->parts = wl_registry_bind(r, number, &wl_subcompositor_interface, 1);
    else if (!strcmp(kind, "wl_shm")) f->shm = wl_registry_bind(r, number, &wl_shm_interface, 1);
    else if (!strcmp(kind, "wp_viewporter")) f->sizes = wl_registry_bind(r, number, &wp_viewporter_interface, 1);
    else if (!strcmp(kind, "wp_cursor_shape_manager_v1")) f->shapes = wl_registry_bind(r, number, &wp_cursor_shape_manager_v1_interface, 1);
    else if (!strcmp(kind, "wl_output") && version >= 2) { struct wl_output *o = wl_registry_bind(r, number, &wl_output_interface, 2); if (o) wl_output_add_listener(o, &on_output, f); }
}
static void g_remove(void *f, struct wl_registry *r, uint32_t number) { (void)f; (void)r; (void)number; }
static const struct wl_registry_listener on_registry = { g_add, g_remove };

Frame *frame_open(struct wl_display *d, struct wl_surface *of_ui) {
    Frame *f = calloc(1, sizeof *f);
    struct wl_registry *r = f ? wl_display_get_registry(d) : NULL;
    if (!r) { free(f); return NULL; }
    *f = (Frame){ .display = d, .of_ui = of_ui, .scale = 1, .active = true };
    wl_registry_add_listener(r, &on_registry, f);
    return f;
}

void frame_surface(Frame *f, struct wl_proxy *s) { f->xdg = s; f->stale = true; }
void frame_toplevel(Frame *f, struct wl_proxy *t) { f->top = t; }
// The desktop draws no frame, and has what this needs for one.
static bool whole(const Frame *f) { return !f->server && f->compositor && f->parts && f->shm && f->xdg && f->top; }

static void freed(void *none, struct wl_buffer *b) { (void)none; wl_buffer_destroy(b); }
static const struct wl_buffer_listener on_buffer = { freed };

static uint32_t *canvas(Frame *f, int w, int h, struct wl_buffer **buffer) {
    size_t n = (size_t)w * (size_t)h * 4;
    int fd = memfd_create("frame", MFD_CLOEXEC);
    uint32_t *at = fd < 0 || ftruncate(fd, (off_t)n) ? MAP_FAILED : mmap(NULL, n, PROT_READ | PROT_WRITE, MAP_SHARED, fd, 0);
    if (at != MAP_FAILED) {
        struct wl_shm_pool *pool = wl_shm_create_pool(f->shm, fd, (int32_t)n);
        *buffer = wl_shm_pool_create_buffer(pool, 0, w, h, w * 4, WL_SHM_FORMAT_ARGB8888);
        wl_buffer_add_listener(*buffer, &on_buffer, NULL);
        wl_shm_pool_destroy(pool);
    }
    if (fd >= 0) close(fd);
    return at == MAP_FAILED ? NULL : at;
}

static void part(Frame *f, Part *p) {
    if (p->on) return;
    p->on = wl_compositor_create_surface(f->compositor);
    p->sub = wl_subcompositor_get_subsurface(f->parts, p->on, f->of_ui);
}

static void put(Part *p, struct wl_buffer *b, int scale) {
    if (b) wl_surface_set_buffer_scale(p->on, scale);
    wl_surface_attach(p->on, b, 0, 0);
    wl_surface_damage(p->on, 0, 0, INT32_MAX, INT32_MAX);
    wl_surface_commit(p->on);
}

static void draw_bar(Frame *f) {
    struct wl_buffer *b;
    uint32_t *to = canvas(f, f->w * f->scale, BAR * f->scale, &b);
    if (!to) return;
    paint_bar(to, f->w, f->scale, &(Bar){ .title = (const uint8_t *)f->title, .title_len = f->title_len, .light = f->light, .active = f->active, .flat = f->maximized || f->tiled, .over = f->over });
    munmap(to, (size_t)(f->w * BAR * f->scale * f->scale) * 4);
    put(&f->bar, b, f->scale);
}

static void draw_shadow(Frame *f) {
    if (!f->sizes) return;
    part(f, &f->shadow);
    if (!f->shadow_size) f->shadow_size = wp_viewporter_get_viewport(f->sizes, f->shadow.on);
    int wide = f->w + 2 * SHADOW, high = f->h + BAR + 2 * SHADOW, w = (wide + EACH - 1) / EACH, h = (high + EACH - 1) / EACH;
    struct wl_buffer *b;
    uint32_t *to = canvas(f, w, h, &b);
    if (!to) return;
    paint_shadow(to, w, h, EACH, f->active);
    munmap(to, (size_t)(w * h) * 4);
    wp_viewport_set_destination(f->shadow_size, wide, high);
    struct wl_region *pull = wl_compositor_create_region(f->compositor);
    wl_region_add(pull, SHADOW - REACH, SHADOW - REACH, f->w + 2 * REACH, f->h + BAR + 2 * REACH);
    wl_surface_set_input_region(f->shadow.on, pull);
    wl_region_destroy(pull);
    wl_subsurface_set_position(f->shadow.sub, -SHADOW, -SHADOW - BAR);
    wl_subsurface_place_below(f->shadow.sub, f->of_ui);
    put(&f->shadow, b, 1);
}

// All of it is seen with the next frame of `ui`, so that the window has one size.
static void dress(Frame *f) {
    if (!whole(f) || f->w <= 0 || f->h <= 0) return;
    f->stale = false;
    int bar = f->full ? 0 : BAR;
    wl_proxy_marshal_flags(f->xdg, SURFACE_GEOMETRY, NULL, wl_proxy_get_version(f->xdg), 0, 0, -bar, f->w, f->h + bar);
    part(f, &f->bar);
    if (f->full) { put(&f->bar, NULL, 1); } else { wl_subsurface_set_position(f->bar.sub, 0, -BAR); draw_bar(f); }
    if (f->full || f->maximized || f->tiled) { if (f->shadow.on) put(&f->shadow, NULL, 1); } else draw_shadow(f);
}

int frame_configure(Frame *f, int w, int h, const struct wl_array *states) {
    bool active = false, maximized = false, tiled = false, full = false;
    const uint32_t *s;
    wl_array_for_each(s, states) {
        active |= *s == STATE_ACTIVE, maximized |= *s == STATE_MAXIMIZED, full |= *s == STATE_FULL;
        tiled |= *s >= STATE_TILED && *s < STATE_TILED + 4;
    }
    bool same = active == f->active && maximized == f->maximized && tiled == f->tiled && full == f->full;
    f->active = active, f->maximized = maximized, f->tiled = tiled, f->full = full;
    if (!whole(f)) return h;
    int left = h > 0 && !full ? h - BAR : h;
    if (h > 0 && left < 1) left = 1;
    bool sized = w > 0 && h > 0 && (w != f->w || left != f->h);
    if (sized) f->w = w, f->h = left;
    f->stale |= !same || sized;
    if (sized) dress(f);
    return left;
}

static void now(Frame *f) {
    if (f->stale) dress(f); else draw_bar(f);
    wl_surface_commit(f->of_ui);
    wl_display_flush(f->display);
}

void frame_show(Frame *f, int w, int h, bool light, const uint8_t *title, size_t n) {
    if (n > sizeof f->title) n = sizeof f->title;
    if (!whole(f) || w <= 0 || h <= 0) return;
    if (w != f->seen_w || h != f->seen_h) {
        f->seen_w = w, f->seen_h = h;
        if (w != f->w || h != f->h) f->w = w, f->h = h, f->stale = true;
    }
    if (!f->stale && light == f->light && n == f->title_len && !memcmp(title, f->title, n)) return;
    f->light = light, f->title_len = n;
    memcpy(f->title, title, n);
    now(f);
}

static int button_at(const Frame *f) {
    double from = f->w - 6 - 3 * BUTTON;
    return f->inside != f->bar.on || f->x < from || f->x >= f->w - 6 || f->y < 0 || f->y >= BAR ? NOTHING : SMALL + (int)((f->x - from) / BUTTON);
}

static int edge_at(const Frame *f) {
    if (f->inside != f->shadow.on) return 0;
    double x = f->x - SHADOW, y = f->y - SHADOW, far = 2 * REACH;
    return (y < far ? TOP : y > f->h + BAR - far ? BOTTOM : 0) | (x < far ? LEFT : x > f->w - far ? RIGHT : 0);
}

// Without the protocol for shapes `ui` leaves the pointer as the last program had it: the theme has an arrow.
static struct {
    void *(*load)(const char *, int, struct wl_shm *), *(*named)(void *, const char *), (*drop)(void *);
    struct wl_buffer *(*buffer)(void *);
} cursors;

static bool has_cursors(void) {
    static void *lib;
    if (!lib && (lib = dlopen("libwayland-cursor.so.0", RTLD_NOW | RTLD_LOCAL))) cursors.load = dlsym(lib, "wl_cursor_theme_load"), cursors.named = dlsym(lib, "wl_cursor_theme_get_cursor"), cursors.buffer = dlsym(lib, "wl_cursor_image_get_buffer"), cursors.drop = dlsym(lib, "wl_cursor_theme_destroy");
    return cursors.load && cursors.named && cursors.buffer && cursors.drop;
}

static void themed(Frame *f, struct wl_pointer *p, int shape) {
    static const char *names[] = { "left_ptr", "sb_h_double_arrow", "sb_v_double_arrow", "fd_double_arrow", "bd_double_arrow" };
    typedef struct { uint32_t w, h, x, y; } Image;
    typedef struct { unsigned count; Image **images; } Cursor;
    if (!f->shm || !f->compositor || !has_cursors()) return;
    if (!f->theme) {
        const char *size = getenv("XCURSOR_SIZE");
        int n = size ? atoi(size) : 0;
        f->theme = cursors.load(getenv("XCURSOR_THEME"), (n > 0 && n < 200 ? n : 24) * f->scale, f->shm);
        f->pointer = wl_compositor_create_surface(f->compositor);
    }
    Cursor *c = f->theme ? cursors.named(f->theme, names[shape == SHAPE_ARROW ? 0 : shape - SHAPE_EW + 1]) : NULL;
    if (!c && f->theme) c = cursors.named(f->theme, "left_ptr");
    struct wl_buffer *b = c && c->count ? cursors.buffer(c->images[0]) : NULL;
    if (!b) return;
    wl_surface_set_buffer_scale(f->pointer, f->scale);
    wl_surface_attach(f->pointer, b, 0, 0);
    wl_surface_damage(f->pointer, 0, 0, INT32_MAX, INT32_MAX);
    wl_surface_commit(f->pointer);
    wl_pointer_set_cursor(p, f->enter, f->pointer, (int)c->images[0]->x / f->scale, (int)c->images[0]->y / f->scale);
}

void frame_close(Frame *f) {
    if (f && f->theme) cursors.drop(f->theme);
    free(f);
}

static void point(Frame *f, struct wl_pointer *p) {
    static const int shapes[] = { [0] = SHAPE_ARROW, [TOP] = SHAPE_NS, [BOTTOM] = SHAPE_NS, [LEFT] = SHAPE_EW, [RIGHT] = SHAPE_EW, [TOP | LEFT] = SHAPE_NWSE, [BOTTOM | RIGHT] = SHAPE_NWSE, [TOP | RIGHT] = SHAPE_NESW, [BOTTOM | LEFT] = SHAPE_NESW };
    if (!f->shapes) { themed(f, p, shapes[f->edge]); return; }
    if (!f->shape) f->shape = wl_proxy_marshal_flags(f->shapes, 1, &wp_cursor_shape_device_v1_interface, 1, 0, NULL, p);
    if (f->shape) wl_proxy_marshal_flags(f->shape, 1, NULL, 1, 0, f->enter, shapes[f->edge]);
}

static void hover(Frame *f, struct wl_pointer *p, bool entered) {
    int over = button_at(f), edge = edge_at(f);
    if (edge != f->edge || entered) { f->edge = edge; point(f, p); }
    if (over != f->over) { f->over = over; now(f); }
}

bool frame_enter(Frame *f, struct wl_pointer *p, struct wl_surface *s, uint32_t serial, double x, double y) {
    bool ours = s && (s == f->bar.on || s == f->shadow.on);
    f->enter = serial, f->x = x, f->y = y, f->inside = ours ? s : NULL;
    if (ours) hover(f, p, true); else if (!f->shapes) { f->edge = 0; themed(f, p, SHAPE_ARROW); }
    return ours;
}

bool frame_leave(Frame *f) {
    bool ours = f->inside;
    f->inside = NULL, f->edge = 0;
    if (f->over) { f->over = NOTHING; now(f); }
    return ours;
}

bool frame_motion(Frame *f, struct wl_pointer *p, double x, double y) {
    if (!f->inside) return false;
    f->x = x, f->y = y;
    hover(f, p, false);
    return true;
}

bool frame_button(Frame *f, void *seat, uint32_t serial, uint32_t ms, uint32_t button, bool down, bool *close) {
    if (!f->inside) return false;
    #define ASK(what, ...) wl_proxy_marshal_flags(f->top, what, NULL, wl_proxy_get_version(f->top), 0 __VA_OPT__(,) __VA_ARGS__)
    if (button == RIGHT_BUTTON && down && f->inside == f->bar.on) ASK(MENU, seat, serial, (int)f->x, (int)f->y - BAR);
    if (button != LEFT_BUTTON) return true;
    int on = button_at(f);
    if (on || (!down && f->held)) {
        int held = f->held;
        f->held = down ? on : NOTHING;
        if (down || on != held) return true;
        if (on == CLOSE) *close = true;
        else if (on == SMALL) ASK(MINIMIZE);
        else ASK(f->maximized ? UNMAXIMIZE : MAXIMIZE);
    } else if (down && f->edge) ASK(RESIZE, seat, serial, f->edge);
    else if (down) {
        bool twice = f->pressed_at && ms - f->pressed_at < DOUBLE_MS;
        f->pressed_at = twice ? 0 : ms;
        if (twice) ASK(f->maximized ? UNMAXIMIZE : MAXIMIZE); else ASK(MOVE, seat, serial);
    }
    wl_display_flush(f->display);
    return true;
}
#endif
