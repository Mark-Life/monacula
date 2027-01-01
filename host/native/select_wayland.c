// The selection of the mouse under Wayland, which the middle button pastes. It has to come through the connection of the window that has the focus: that of `ui`.
#include "linux.h"
#if __has_include(<wayland-client.h>)
#include "third_party/primary-selection-unstable-v1-protocol.c"
#include "third_party/primary-selection-unstable-v1-client-protocol.h"
#include <errno.h>
#include <fcntl.h>
#include <poll.h>
#include <pthread.h>
#include <string.h>
#include <unistd.h>

typedef struct zwp_primary_selection_device_manager_v1 Manager;
typedef struct zwp_primary_selection_device_v1 Device;
typedef struct zwp_primary_selection_offer_v1 Offer;
typedef struct zwp_primary_selection_source_v1 Source;
typedef struct { size_t n; int fd; char text[]; } Parcel;

enum { MOST = 200000, PATIENCE_MS = 300 };
static const char PLAIN[] = "text/plain;charset=utf-8";

// Of all windows: the text of the last selection here, while no other program has one.
static Source *ours;
static Parcel *mine;

static Parcel *parcel(const void *text, size_t n) {
    Parcel *p = malloc(sizeof *p + n);
    if (p) { p->n = n; memcpy(p->text, text, n); }
    return p;
}

// The other program may read slowly, so each answer has a thread.
static void *hand_over(void *x) {
    Parcel *p = x;
    for (size_t i = 0; i < p->n;) { ssize_t k = write(p->fd, p->text + i, p->n - i); if (k > 0) i += (size_t)k; else if (errno != EINTR) break; }
    close(p->fd);
    free(p);
    return NULL;
}

static void s_send(void *none, Source *s, const char *kind, int32_t fd) {
    (void)none; (void)kind;
    pthread_t t;
    Parcel *p = s == ours && mine ? parcel(mine->text, mine->n) : NULL;
    if (p) { p->fd = fd; if (!pthread_create(&t, NULL, hand_over, p)) { pthread_detach(t); return; } free(p); }
    close(fd);
}
static void s_cancelled(void *none, Source *s) { (void)none; if (s == ours) ours = NULL; zwp_primary_selection_source_v1_destroy(s); }
static const struct zwp_primary_selection_source_v1_listener on_source = { s_send, s_cancelled };

// An offer without text is forgotten: its number is 0 then.
static void o_offer(void *none, Offer *o, const char *kind) { (void)none; if (!strcmp(kind, PLAIN)) wl_proxy_set_user_data((struct wl_proxy *)o, o); }
static const struct zwp_primary_selection_offer_v1_listener on_offer = { o_offer };

static void d_offer(void *w, Device *d, Offer *o) { (void)w; (void)d; zwp_primary_selection_offer_v1_add_listener(o, &on_offer, NULL); }
static void d_selection(void *w, Device *d, Offer *o) {
    (void)d;
    Select *s = w;
    if (s->offer) zwp_primary_selection_offer_v1_destroy(s->offer);
    s->offer = o;
}
static const struct zwp_primary_selection_device_v1_listener on_device = { d_offer, d_selection };

static void ready(Select *s) {
    if (!s->manager || !s->seat || s->device) return;
    s->device = zwp_primary_selection_device_manager_v1_get_device(s->manager, s->seat);
    zwp_primary_selection_device_v1_add_listener(s->device, &on_device, s);
}

static void g_add(void *w, struct wl_registry *r, uint32_t number, const char *kind, uint32_t version) {
    (void)version;
    Select *s = w;
    if (strcmp(kind, zwp_primary_selection_device_manager_v1_interface.name)) return;
    s->manager = wl_registry_bind(r, number, &zwp_primary_selection_device_manager_v1_interface, 1);
    ready(s);
}
static void g_remove(void *w, struct wl_registry *r, uint32_t number) { (void)w; (void)r; (void)number; }
static const struct wl_registry_listener on_registry = { g_add, g_remove };

void select_open(Select *s, struct wl_display *d) {
    s->display = d;
    s->registry = wl_display_get_registry(d);
    if (s->registry) wl_registry_add_listener(s->registry, &on_registry, s);
}

void select_seat(Select *s, void *seat) { s->seat = seat; ready(s); }

void select_close(Select *s) {
    if (s->offer) zwp_primary_selection_offer_v1_destroy(s->offer);
    if (s->device) zwp_primary_selection_device_v1_destroy(s->device);
    if (s->manager) zwp_primary_selection_device_manager_v1_destroy(s->manager);
    if (s->registry) wl_registry_destroy(s->registry);
    if (s->source && s->source == ours) { zwp_primary_selection_source_v1_destroy(ours); ours = NULL; }
    *s = (Select){ 0 };
}

void select_wayland_put(Select *s, const uint8_t *text, size_t n) {
    if (!s->device) return;
    Parcel *p = parcel(text, n);
    if (!p) return;
    free(mine);
    mine = p;
    ours = s->source = zwp_primary_selection_device_manager_v1_create_source(s->manager);
    zwp_primary_selection_source_v1_add_listener(ours, &on_source, NULL);
    zwp_primary_selection_source_v1_offer(ours, PLAIN);
    zwp_primary_selection_source_v1_offer(ours, "UTF8_STRING");
    zwp_primary_selection_source_v1_offer(ours, "text/plain");
    zwp_primary_selection_device_v1_set_selection(s->device, ours, s->serial);
    wl_display_flush(s->display);
}

char *select_wayland_get(Select *s, size_t *n) {
    if (ours && mine) { char *copy = malloc(mine->n + 1); if (copy) memcpy(copy, mine->text, *n = mine->n); return copy; }
    int ends[2];
    if (!s->offer || !wl_proxy_get_user_data(s->offer) || pipe2(ends, O_CLOEXEC)) return NULL;
    zwp_primary_selection_offer_v1_receive(s->offer, PLAIN, ends[1]);
    wl_display_flush(s->display);
    close(ends[1]);
    char *text = malloc(MOST);
    struct pollfd on = { .fd = ends[0], .events = POLLIN };
    for (*n = 0; text && *n < MOST && poll(&on, 1, PATIENCE_MS) > 0;) { ssize_t k = read(ends[0], text + *n, MOST - *n); if (k <= 0) break; *n += (size_t)k; }
    close(ends[0]);
    return text;
}
#endif
