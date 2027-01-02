// Emoji in color, several that stand side by side in one picture: `ui` 0.0.28 holds 1,024 pictures for a window.
#include "fonts.h"
#include <dlfcn.h>
#include <ft2build.h>
#include FT_FREETYPE_H
#include <hb-ft.h>
#include <math.h>
#include <stdlib.h>

uint64_t blood_ui_image(uint64_t host, uint64_t image, const uint8_t *rgba, uint64_t rgba_len, uint64_t w, uint64_t h);
uint64_t blood_ui_image_release(uint64_t host, uint64_t image);

// MANY: from here on those that the last frame did not show go. MOST: the rest of 1,024 is for the program.
enum { PLACES = 2048, MANY = 512, MOST = 900, WINDOWS = 16, LONGEST = 64 };

// `drawn`: a bit for each emoji that the system has.
typedef struct { uint64_t key; uint32_t image, drawn; uint64_t frame; } Picture;
typedef struct { uint64_t host, frame, used; Picture all[PLACES]; uint32_t count; } Album;
static Album *albums[WINDOWS];
static uint64_t turn;

static Album *album_of(uint64_t host) {
    Album **old = albums;
    for (Album **a = albums; a < albums + WINDOWS; a++) {
        if (*a && (*a)->host == host) { (*a)->used = ++turn; return *a; }
        if (!*a || (*old && (*a)->used < (*old)->used)) old = a;
    }
    free(*old);
    if ((*old = calloc(1, sizeof(Album)))) (*old)->host = host, (*old)->used = ++turn;
    return *old;
}

// Cairo knows all kinds of color fonts. Each desktop has it, and without it a picture is a gray letter.
typedef struct { unsigned long index; double x, y; } Glyph;
typedef struct { double left, top, wide, high, x, y; } Extents;
static struct {
    void *(*surface)(int, int, int), *(*begin)(void *), *(*font)(FT_Face, int);
    void (*set_font)(void *, void *), (*set_size)(void *, double), (*show)(void *, const Glyph *, int), (*extents)(void *, const Glyph *, int, Extents *), (*end)(void *), (*flush)(void *), (*drop)(void *), (*drop_font)(void *), (*scale)(void *, double, double), (*move)(void *, double, double);
    uint8_t *(*pixels)(void *);
    int (*stride)(void *);
} cairo;

static void *color_font;
static hb_font_t *color_shape;
static const double DESIGN = 100.0;

static bool open_color(void) {
    static int ready;
    if (ready) return ready > 0;
    ready = -1;
    void *lib = dlopen("libcairo.so.2", RTLD_NOW | RTLD_LOCAL);
    if (!lib) return false;
    const struct { const char *name; void *at; } wanted[] = {
        { "cairo_image_surface_create", &cairo.surface }, { "cairo_create", &cairo.begin }, { "cairo_ft_font_face_create_for_ft_face", &cairo.font }, { "cairo_set_font_face", &cairo.set_font }, { "cairo_set_font_size", &cairo.set_size },
        { "cairo_show_glyphs", &cairo.show }, { "cairo_glyph_extents", &cairo.extents }, { "cairo_destroy", &cairo.end }, { "cairo_surface_flush", &cairo.flush }, { "cairo_surface_destroy", &cairo.drop }, { "cairo_font_face_destroy", &cairo.drop_font },
        { "cairo_scale", &cairo.scale }, { "cairo_translate", &cairo.move }, { "cairo_image_surface_get_data", &cairo.pixels }, { "cairo_image_surface_get_stride", &cairo.stride },
    };
    for (size_t i = 0; i < sizeof wanted / sizeof *wanted; i++) {
        void *at = dlsym(lib, wanted[i].name);
        if (!at) return false;
        memcpy(wanted[i].at, &at, sizeof at);
    }
    FcPattern *m = letters_match(FC_FAMILY, "emoji", FC_WEIGHT_REGULAR);
    FT_Library ft;
    FT_Face face;
    FcChar8 *file;
    int index = 0;
    if (m && is_color(m) && FcPatternGetString(m, FC_FILE, 0, &file) == FcResultMatch && !FT_Init_FreeType(&ft)) {
        FcPatternGetInteger(m, FC_INDEX, 0, &index);
        if (!FT_New_Face(ft, (const char *)file, index, &face)) {
            hb_face_t *shape = hb_ft_face_create_referenced(face);
            color_shape = hb_font_create(shape);
            hb_font_set_scale(color_shape, 6400, 6400);
            hb_face_destroy(shape);
            color_font = cairo.font(face, 0);
            ready = 1;
        }
    }
    if (m) FcPatternDestroy(m);
    return ready > 0;
}

// Draws an emoji into a square of so many pixels, in a picture with rows of `wide`: false when the font has none for it.
static bool paint(const uint8_t *text, size_t n, int side, uint8_t *into, size_t wide) {
    hb_buffer_t *buffer = hb_buffer_create();
    hb_buffer_add_utf8(buffer, (const char *)text, (int)n, 0, (int)n);
    hb_buffer_guess_segment_properties(buffer);
    hb_shape(color_shape, buffer, NULL, 0);
    unsigned count = 0;
    const hb_glyph_info_t *info = hb_buffer_get_glyph_infos(buffer, &count);
    const hb_glyph_position_t *at = hb_buffer_get_glyph_positions(buffer, &count);
    Glyph glyphs[8];
    double x = 0.0;
    bool whole = count > 0 && count <= 8;
    for (unsigned i = 0; whole && i < count; i++) {
        whole = info[i].codepoint != 0;
        glyphs[i] = (Glyph){ info[i].codepoint, x + at[i].x_offset / 64.0, -at[i].y_offset / 64.0 };
        x += at[i].x_advance / 64.0;
    }
    hb_buffer_destroy(buffer);
    if (!whole) return false;
    void *surface = cairo.surface(0, side, side), *c = cairo.begin(surface);
    cairo.set_font(c, color_font);
    cairo.set_size(c, DESIGN);
    Extents e;
    cairo.extents(c, glyphs, (int)count, &e);
    bool seen = e.wide > 0.0 && e.high > 0.0;
    if (seen) {
        double zoom = side / fmax(fmax(e.wide, e.high), DESIGN * 1.1);
        cairo.move(c, (side - e.wide * zoom) / 2.0, (side - e.high * zoom) / 2.0);
        cairo.scale(c, zoom, zoom);
        cairo.move(c, -e.left, -e.top);
        cairo.show(c, glyphs, (int)count);
        cairo.flush(surface);
        const uint8_t *from = cairo.pixels(surface);
        int stride = from ? cairo.stride(surface) : 0;
        for (int y = 0; from && y < side; y++) {
            for (int i = 0; i < side; i++) {
                uint32_t p;
                memcpy(&p, from + y * stride + i * 4, 4);
                uint32_t a = p >> 24, half = a / 2;
                uint8_t *to = into + ((size_t)y * wide + (size_t)i) * 4;
                if (!a) continue;
                to[3] = (uint8_t)a;
                for (int k = 0; k < 3; k++) to[k] = (uint8_t)(((p >> (16 - 8 * k) & 255) * 255 + half) / a);
            }
        }
        seen = from != NULL;
    }
    cairo.end(c);
    cairo.drop(surface);
    return seen;
}

// The place of a picture, or the free one for it.
static Picture *place_of(Album *a, uint64_t key) {
    uint32_t i = key % PLACES;
    while (a->all[i].key && a->all[i].key != key) i = (i + 1) % PLACES;
    return &a->all[i];
}

void letters_frame(uint64_t host) {
    Album *a = album_of(host);
    if (!a || ++a->frame < 2 || a->count <= MANY) return;
    static Picture kept[PLACES];
    uint32_t n = 0;
    for (uint32_t i = 0; i < PLACES; i++) {
        const Picture *p = &a->all[i];
        if (!p->key) continue;
        if (p->frame + 1 >= a->frame) kept[n++] = *p;
        else if (p->image) blood_ui_image_release(host, p->image);
    }
    if (n == a->count) return;
    memset(a->all, 0, sizeof a->all);
    a->count = n;
    for (uint32_t i = 0; i < n; i++) *place_of(a, kept[i].key) = kept[i];
}

// One picture, `side` pixels high, for the emoji in `text`, each with a zero behind it. `at`: the left edge of each. The lower half is the picture, the upper one a bit for each that the system has.
uint64_t letters_picture(uint64_t host, const uint8_t *text, size_t n, const uint32_t *at, size_t count, uint64_t side) {
    if (!count || count > 32 || side < 4 || side > 512) return 0;
    Album *a = album_of(host);
    if (!a) return 0;
    uint64_t key = hash(hash(hash(START, text, n), at, count * sizeof *at), &side, sizeof side) | 1;
    Picture *p = place_of(a, key);
    if (!p->key) {
        size_t wide = at[count - 1] + side;
        uint8_t *pixels = a->count < MOST && open_color() ? calloc(wide * side, 4) : NULL;
        if (!pixels) return 0;
        uint32_t drawn = 0;
        for (size_t i = 0; i < count && n; i++) {
            size_t len = strnlen((const char *)text, n);
            if (len <= LONGEST && paint(text, len, (int)side, pixels + at[i] * 4, wide)) drawn |= 1u << i;
            text += len + 1, n -= len + 1;
        }
        *p = (Picture){ .key = key, .drawn = drawn };
        p->image = drawn ? (uint32_t)blood_ui_image(host, 0, pixels, wide * side * 4, wide, side) : 0;
        free(pixels);
        a->count++;
    }
    p->frame = a->frame;
    return p->image ? (uint64_t)p->drawn << 32 | p->image : 0;
}
