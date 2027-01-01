// The fonts of a Linux system for letters that the font of a text lacks. `ui` 0.0.28 looks into one other font only, and draws no color.
#include <dlfcn.h>
#include <fontconfig/fontconfig.h>
#include <ft2build.h>
#include FT_FREETYPE_H
#include <hb-ft.h>
#include <math.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

uint64_t blood_ui_font(uint64_t host, uint64_t face, const uint8_t *spec, uint64_t spec_len, uint64_t weight);
uint64_t blood_ui_image(uint64_t host, uint64_t image, const uint8_t *rgba, uint64_t rgba_len, uint64_t w, uint64_t h);
uint64_t blood_ui_image_release(uint64_t host, uint64_t image);

enum { USER = 16, OWN = 64, SLOTS = 256, WINDOWS = 16, ANSWERS = 2048, PICTURES = 512, EAST = 1, NONE = 1, LONGEST = 64 };

// `spec` and `weight`: how `ui` is told of it. A letter of the first plane that it has is a bit in `plane`.
typedef struct { char spec[512]; FcChar8 *file; int index; uint32_t weight; FcCharSet *set; uint8_t *plane; } Font;
typedef struct { uint64_t key; uint8_t face; } Answer;
typedef struct { uint64_t key; uint32_t image; } Picture;
typedef struct { uint64_t host, used; bool told[SLOTS]; Picture pictures[PICTURES]; uint32_t count; } Window;

static Font fonts[SLOTS];
static uint32_t own = OWN;
static Answer answers[ANSWERS];
// What fitted a painted text: most of them are there in the next frame again. `form` is its face, and how it stands in its box.
typedef struct { uint64_t key; float size, y; uint64_t face; } Fit;
static Fit fits[4096], *asked;
static Window *windows[WINDOWS];
static uint64_t turn;

static uint64_t hash(uint64_t h, const void *p, size_t n) {
    const uint8_t *b = p;
    for (size_t i = 0; i < n; i++) h = (h ^ b[i]) * 0x100000001B3ull;
    return h ^ h >> 29;
}

static Window *window_of(uint64_t host) {
    uint32_t old = 0;
    for (uint32_t i = 0; i < WINDOWS; i++) {
        if (windows[i] && windows[i]->host == host) { windows[i]->used = ++turn; return windows[i]; }
        if (!windows[i] || (windows[old] && windows[i]->used < windows[old]->used)) old = i;
    }
    if (!windows[old]) windows[old] = malloc(sizeof(Window));
    if (!windows[old]) return NULL;
    *windows[old] = (Window){ .host = host, .used = ++turn };
    return windows[old];
}

static const int WEIGHTS[4] = { FC_WEIGHT_REGULAR, FC_WEIGHT_MEDIUM, FC_WEIGHT_SEMIBOLD, FC_WEIGHT_BOLD };

static FcPattern *match(const char *object, const char *name, int weight) {
    FcPattern *ask = FcPatternBuild(NULL, object, FcTypeString, (const FcChar8 *)name, (char *)NULL);
    if (!ask) return NULL;
    if (weight >= 0) { FcPatternAddInteger(ask, FC_WEIGHT, weight); FcConfigSubstitute(NULL, ask, FcMatchPattern); }
    else FcPatternAddBool(ask, FC_VARIABLE, FcFalse);
    FcDefaultSubstitute(ask);
    FcResult r;
    FcPattern *m = FcFontMatch(NULL, ask, &r);
    FcPatternDestroy(ask);
    return m;
}

static bool is_called(FcPattern *m, const char *object, const char *name) {
    FcChar8 *s;
    for (int i = 0; m && FcPatternGetString(m, object, i, &s) == FcResultMatch; i++) if (!FcStrCmpIgnoreCase(s, (const FcChar8 *)name)) return true;
    return false;
}

static bool same_file(FcPattern *m, const FcChar8 *file, int index) {
    FcChar8 *f;
    int i = 0;
    if (!m || FcPatternGetString(m, FC_FILE, 0, &f) != FcResultMatch) return false;
    FcPatternGetInteger(m, FC_INDEX, 0, &i);
    return i == index && !FcStrCmp(f, file);
}

// The font that `ui` takes for this name.
static FcPattern *named(const char *spec, int weight) {
    FcPattern *m = match(FC_FAMILY, spec, weight);
    if (is_called(m, FC_FAMILY, spec) || !strcmp(spec, "monospace") || !strcmp(spec, "sans-serif")) return m;
    if (m) FcPatternDestroy(m);
    m = match(FC_POSTSCRIPT_NAME, spec, -1);
    if (is_called(m, FC_POSTSCRIPT_NAME, spec)) return m;
    if (m) FcPatternDestroy(m);
    return NULL;
}

static void fill(Font *f, FcPattern *m) {
    FcChar8 *file;
    FcCharSet *set;
    f->index = 0;
    FcPatternGetInteger(m, FC_INDEX, 0, &f->index);
    if (FcPatternGetString(m, FC_FILE, 0, &file) == FcResultMatch) f->file = FcStrCopy(file);
    if (FcPatternGetCharSet(m, FC_CHARSET, 0, &set) != FcResultMatch) return;
    f->set = FcCharSetCopy(set);
    f->plane = calloc(0x10000 / 8, 1);
    FcChar32 map[FC_CHARSET_MAP_SIZE], next;
    for (FcChar32 base = FcCharSetFirstPage(set, map, &next); f->plane && base != FC_CHARSET_DONE && base < 0x10000; base = FcCharSetNextPage(set, map, &next))
        for (uint32_t i = 0; i < 256; i++) if (map[i / 32] >> i % 32 & 1) f->plane[(base + i) / 8] |= 1u << (base + i) % 8;
}

static bool has(const Font *f, uint32_t c) {
    if (c < 0x10000) return f->plane && f->plane[c / 8] >> c % 8 & 1;
    return f->set && FcCharSetHasChar(f->set, c);
}

static void forget(Font *f) {
    if (f->file) FcStrFree(f->file);
    if (f->set) FcCharSetDestroy(f->set);
    free(f->plane);
    *f = (Font){ 0 };
}

// What to tell `ui`, so that it opens this very font. Its file is the last way, without one of several fonts in it.
static bool tell(FcPattern *m, uint32_t weight, char *spec, size_t room) {
    FcChar8 *file, *family = NULL, *exact = NULL;
    int index = 0;
    if (FcPatternGetString(m, FC_FILE, 0, &file) != FcResultMatch) return false;
    FcPatternGetInteger(m, FC_INDEX, 0, &index);
    FcPatternGetString(m, FC_FAMILY, 0, &family);
    FcPatternGetString(m, FC_POSTSCRIPT_NAME, 0, &exact);
    const char *names[] = { (char *)family, (char *)exact };
    for (int i = 0; i < 2; i++) {
        if (!names[i] || strlen(names[i]) >= room) continue;
        FcPattern *got = named(names[i], WEIGHTS[weight]);
        bool fits = same_file(got, file, index);
        if (got) FcPatternDestroy(got);
        if (fits) { snprintf(spec, room, "%s", names[i]); return true; }
    }
    return (index & 0xFFFF) == 0 && snprintf(spec, room, "%s", (char *)file) < (int)room;
}

// Quicker than to ask for the best font, and there are some names to ask for before the first frame.
static bool is_there(const char *name) {
    FcConfig *all = FcConfigReference(NULL);
    bool there = name[0] == '/' || !strcmp(name, "monospace") || !strcmp(name, "sans-serif");
    for (int set = FcSetSystem; !there && set <= FcSetApplication; set++) {
        FcFontSet *x = FcConfigGetFonts(all, (FcSetName)set);
        for (int i = 0; x && !there && i < x->nfont; i++) there = is_called(x->fonts[i], FC_FAMILY, name) || is_called(x->fonts[i], FC_POSTSCRIPT_NAME, name);
    }
    FcConfigDestroy(all);
    return there;
}

static bool is_mono(uint32_t face) { return face == 4 || face == 6 || (face >= USER && face < USER + 4); }

// Of a font that the program gave a number, `ui` is to be told this name and weight: the same ones, or those of the usual font of the system in this style when it has no such font.
// The first bit of its number is for bold, the second one for italic.
uint64_t letters_known(uint64_t face, const uint8_t *name, size_t n, uint64_t weight, uint8_t *into, size_t room) {
    if (face < USER || face >= OWN || n >= sizeof fonts[0].spec || !FcInit()) return 0;
    Font *f = &fonts[face];
    forget(f);
    memcpy(f->spec, name, n);
    f->weight = face & 1 || weight > 3 ? 3 : (uint32_t)weight;
    memset(answers, 0, sizeof answers);
    memset(fits, 0, sizeof fits);
    if (is_there(f->spec)) return 0;
    FcPattern *ask = FcPatternBuild(NULL, FC_FAMILY, FcTypeString, is_mono((uint32_t)face) ? "monospace" : "sans-serif", FC_WEIGHT, FcTypeInteger, WEIGHTS[f->weight], FC_SLANT, FcTypeInteger, face & 2 ? FC_SLANT_ITALIC : FC_SLANT_ROMAN, (char *)NULL);
    FcConfigSubstitute(NULL, ask, FcMatchPattern);
    FcDefaultSubstitute(ask);
    FcResult r;
    FcPattern *m = FcFontMatch(NULL, ask, &r);
    FcPatternDestroy(ask);
    bool told = m && tell(m, f->weight, f->spec, sizeof f->spec) && strlen(f->spec) <= room;
    if (m) FcPatternDestroy(m);
    if (!told) return 0;
    memcpy(into, f->spec, strlen(f->spec));
    return (uint64_t)strlen(f->spec) << 8 | f->weight;
}

static const Font *first(uint32_t face) {
    Font *f = &fonts[face];
    if (f->file) return f;
    if (!f->spec[0]) { snprintf(f->spec, sizeof f->spec, "%s", is_mono(face) ? "monospace" : "sans-serif"); f->weight = face < 4 ? face : 0; }
    FcPattern *m = named(f->spec, WEIGHTS[f->weight]);
    if (!m) m = match(FC_FAMILY, is_mono(face) ? "monospace" : "sans-serif", WEIGHTS[f->weight]);
    if (m) { fill(f, m); FcPatternDestroy(m); }
    return f;
}

// A slot for a font that fontconfig gave. 0 when `ui` has no way to open it.
static uint32_t slot_of(FcPattern *m, uint32_t weight) {
    FcChar8 *file;
    int index = 0;
    if (FcPatternGetString(m, FC_FILE, 0, &file) != FcResultMatch) return 0;
    FcPatternGetInteger(m, FC_INDEX, 0, &index);
    for (uint32_t i = OWN; i < own; i++) if (fonts[i].index == index && !FcStrCmp(fonts[i].file, file)) return i;
    if (own == SLOTS || !tell(m, weight, fonts[own].spec, sizeof fonts[own].spec)) return 0;
    fonts[own].weight = weight;
    fill(&fonts[own], m);
    return own++;
}

static bool is_color(FcPattern *m) {
    FcBool color = FcFalse;
    return FcPatternGetBool(m, FC_COLOR, 0, &color) == FcResultMatch && color;
}

// The language of a script: the rules of a system name fonts for languages. Without it a font for English that has some of the letters wins.
static const struct { uint32_t from, to; const char *lang; } SCRIPTS[] = {
    { 0x0530, 0x058F, "hy" }, { 0x0590, 0x05FF, "he" }, { 0x0600, 0x06FF, "ar" }, { 0x0750, 0x077F, "ar" }, { 0x08A0, 0x08FF, "ar" }, { 0x0900, 0x097F, "hi" }, { 0x0980, 0x09FF, "bn" }, { 0x0A00, 0x0A7F, "pa" }, { 0x0A80, 0x0AFF, "gu" },
    { 0x0B00, 0x0B7F, "or" }, { 0x0B80, 0x0BFF, "ta" }, { 0x0C00, 0x0C7F, "te" }, { 0x0C80, 0x0CFF, "kn" }, { 0x0D00, 0x0D7F, "ml" }, { 0x0D80, 0x0DFF, "si" }, { 0x0E00, 0x0E7F, "th" }, { 0x0E80, 0x0EFF, "lo" }, { 0x0F00, 0x0FFF, "bo" },
    { 0x1000, 0x109F, "my" }, { 0x10A0, 0x10FF, "ka" }, { 0x1200, 0x139F, "am" }, { 0x1780, 0x17FF, "km" }, { 0xFB1D, 0xFB4F, "he" }, { 0xFB50, 0xFDFF, "ar" }, { 0xFE70, 0xFEFC, "ar" },
};

static const char *lang_of(uint32_t c) {
    for (size_t i = 0; i < sizeof SCRIPTS / sizeof *SCRIPTS; i++) if (c >= SCRIPTS[i].from && c <= SCRIPTS[i].to) return SCRIPTS[i].lang;
    return NULL;
}

// One sign stands for several forms in China, Japan and Korea: the user's language says which.
static const char *east_of(uint32_t c) {
    static char found[16];
    if (c >= 0x3040 && c <= 0x30FF) return "ja";
    if (c >= 0xAC00 && c <= 0xD7AF) return "ko";
    FcStrSet *all = FcGetDefaultLangs();
    FcStrList *one = all ? FcStrListCreate(all) : NULL;
    for (FcChar8 *s; !found[0] && one && (s = FcStrListNext(one));) if (!memcmp(s, "zh", 2) || !memcmp(s, "ja", 2) || !memcmp(s, "ko", 2)) snprintf(found, sizeof found, "%s", (char *)s);
    if (one) FcStrListDone(one);
    if (all) FcStrSetDestroy(all);
    if (!found[0]) snprintf(found, sizeof found, "zh-cn");
    return found;
}

// The best font of the system with these letters, in the style of `f`.
static uint32_t look_up(const Font *f, FcCharSet *set, const char *lang) {
    FcPattern *ask = FcPatternCreate(), *own_font = named(f->spec, WEIGHTS[f->weight]);
    FcChar8 *family;
    int slant;
    // Fonts for code have such letters thin and wide, if at all.
    bool script = lang && memcmp(lang, "zh", 2) && memcmp(lang, "ja", 2) && memcmp(lang, "ko", 2);
    if (own_font && FcPatternGetString(own_font, FC_FAMILY, 0, &family) == FcResultMatch) FcPatternAddString(ask, FC_FAMILY, script ? (const FcChar8 *)"sans-serif" : family);
    if (lang) FcPatternAddString(ask, FC_LANG, (const FcChar8 *)lang);
    if (own_font && FcPatternGetInteger(own_font, FC_SLANT, 0, &slant) == FcResultMatch) FcPatternAddInteger(ask, FC_SLANT, slant);
    FcPatternAddInteger(ask, FC_WEIGHT, WEIGHTS[f->weight]);
    FcPatternAddCharSet(ask, FC_CHARSET, set);
    FcPatternAddBool(ask, FC_COLOR, FcFalse);
    FcConfigSubstitute(NULL, ask, FcMatchPattern);
    FcDefaultSubstitute(ask);
    FcResult r;
    FcPattern *m = FcFontMatch(NULL, ask, &r);
    uint32_t slot = 0;
    if (m && !is_color(m)) slot = slot_of(m, f->weight);
    else if (m) {
        FcFontSet *all = FcFontSort(NULL, ask, FcTrue, NULL, &r);
        for (int i = 0; all && !slot && i < all->nfont; i++) {
            FcCharSet *there;
            if (is_color(all->fonts[i]) || FcPatternGetCharSet(all->fonts[i], FC_CHARSET, 0, &there) != FcResultMatch || !FcCharSetIntersectCount(set, there)) continue;
            FcPattern *one = FcFontRenderPrepare(NULL, ask, all->fonts[i]);
            if (one) { slot = slot_of(one, f->weight); FcPatternDestroy(one); }
        }
        if (all) FcFontSetDestroy(all);
    }
    if (m) FcPatternDestroy(m);
    if (own_font) FcPatternDestroy(own_font);
    FcPatternDestroy(ask);
    return slot;
}

// Signs that change how others look, and are not seen themselves.
static bool is_silent(uint32_t c) { return c < 0xA0 || (c >= 0x200B && c <= 0x200F) || (c >= 0x202A && c <= 0x202E) || (c >= 0x2060 && c <= 0x206F) || (c >= 0xFE00 && c <= 0xFE0F) || c == 0xFEFF || c >= 0xE0000; }

static uint32_t kind_of(uint32_t c) { return (c >= 0x2E80 && c <= 0x9FFF) || (c >= 0xAC00 && c <= 0xD7AF) || (c >= 0xF900 && c <= 0xFAFF) || (c >= 0xFF00 && c <= 0xFFEF) || (c >= 0x20000 && c < 0x40000) ? EAST : c >> 7 | 0x80000000u; }

// The place of an answer, empty when it was for another question.
static Answer *answer_to(uint64_t key) {
    Answer *a = &answers[(key ^ key >> 17 ^ key >> 40) * 31 % ANSWERS];
    if (a->key != key) *a = (Answer){ .key = key };
    return a;
}

// The face that draws `text`: the same one when it has all the letters, or when no font has them.
uint64_t letters_face(uint64_t host, uint64_t face, const uint8_t *text, size_t n) {
    if (face >= OWN || !FcInit()) return face;
    const Font *f = first((uint32_t)face);
    uint32_t c, one = 0;
    for (size_t i = 0; i < n;) {
        if (text[i] < 0x80) { i++; continue; }
        int len = FcUtf8ToUcs4(text + i, &c, (int)(n - i));
        if (len <= 0) break;
        i += (size_t)len;
        if (!is_silent(c) && !has(f, c)) { one = c; break; }
    }
    if (!one) return face;
    Answer *a = answer_to((uint64_t)kind_of(one) << 8 | face), *none = answer_to(1ull << 48 | (uint64_t)one << 8 | face);
    if (none->face == NONE) return face;
    if (!a->face || !has(&fonts[a->face], one)) {
        FcCharSet *set = FcCharSetCreate();
        for (size_t i = 0; i < n;) {
            int len = FcUtf8ToUcs4(text + i, &c, (int)(n - i));
            if (len <= 0) break;
            i += (size_t)len;
            if (!is_silent(c) && !has(f, c) && kind_of(c) == kind_of(one)) FcCharSetAddChar(set, c);
        }
        uint32_t slot = look_up(f, set, kind_of(one) == EAST ? east_of(one) : lang_of(one));
        FcCharSetDestroy(set);
        if (!slot || !has(&fonts[slot], one)) { none->face = NONE; return face; }
        a->face = (uint8_t)slot;
    }
    Window *w = host ? window_of(host) : NULL;
    if (!w) return a->face;
    if (!w->told[a->face]) {
        const Font *x = &fonts[a->face];
        w->told[a->face] = true;
        blood_ui_font(host, a->face, (const uint8_t *)x->spec, strlen(x->spec), x->weight);
    }
    return a->face;
}


// One more than the face, and size and place in `into`. 0: not known yet, `letters_keep` has to follow.
uint64_t letters_kept(uint64_t host, const uint8_t *text, size_t n, uint64_t form, float size, float w, float *into, size_t room) {
    (void)room;
    struct { uint64_t host, form; float size, w; } all = { host, form, size, w };
    uint64_t key = hash(hash(0xCBF29CE484222325ull, text, n), &all, sizeof all);
    asked = &fits[key % 4096];
    if (asked->key != key) { *asked = (Fit){ .key = key }; return 0; }
    into[0] = asked->size, into[1] = asked->y;
    return asked->face;
}

void letters_keep(uint64_t face, float size, float y) { asked->face = face + 1, asked->size = size, asked->y = y; }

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
    FcPattern *m = match(FC_FAMILY, "emoji", FC_WEIGHT_REGULAR);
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

// Draws an emoji into a square of so many pixels: false when the font has none for it.
static bool paint(const uint8_t *text, size_t n, int side, uint8_t *into) {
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
                uint8_t *to = into + (y * side + i) * 4;
                to[3] = (uint8_t)a;
                for (int k = 0; k < 3; k++) to[k] = a ? (uint8_t)(((p >> (16 - 8 * k) & 255) * 255 + half) / a) : 0;
            }
        }
        seen = from != NULL;
    }
    cairo.end(c);
    cairo.drop(surface);
    return seen;
}

// A new frame: with too many pictures they all start anew.
void letters_frame(uint64_t host) {
    Window *w = window_of(host);
    if (!w || w->count < PICTURES / 2) return;
    for (uint32_t i = 0; i < PICTURES; i++) if (w->pictures[i].image) blood_ui_image_release(host, w->pictures[i].image);
    memset(w->pictures, 0, sizeof w->pictures);
    w->count = 0;
}

// The picture of an emoji in a window, `side` pixels wide and high. 0: this system has none.
uint64_t letters_picture(uint64_t host, const uint8_t *text, size_t n, uint64_t side) {
    if (n == 0 || n > LONGEST || side < 4 || side > 512) return 0;
    Window *w = window_of(host);
    if (!w) return 0;
    uint64_t key = hash(hash(0xCBF29CE484222325ull, text, n), &side, sizeof side);
    for (uint32_t i = key % PICTURES;; i = (i + 1) % PICTURES) {
        Picture *p = &w->pictures[i];
        if (p->key == key) return p->image;
        if (p->key) continue;
        if (w->count >= PICTURES * 3 / 4) return 0;
        uint8_t *pixels = open_color() ? malloc(side * side * 4) : NULL;
        uint64_t image = pixels && paint(text, n, (int)side, pixels) ? blood_ui_image(host, 0, pixels, side * side * 4, side, side) : 0;
        free(pixels);
        *p = (Picture){ key, (uint32_t)image };
        w->count++;
        return image;
    }
}

// A line of text for the frame of a window, half bold, as a mask of `w` x `h` pixels. Answers how long it is.
uint64_t letters_line(const uint8_t *text, size_t n, uint64_t size, uint8_t *into, uint64_t w, uint64_t h) {
    static FT_Library ft;
    if (!FcInit() || (!ft && FT_Init_FreeType(&ft))) return 0;
    FT_Face font = NULL;
    uint64_t face = SLOTS;
    int x = 0, base = (int)(h / 2 + size * 36 / 100), len;
    uint32_t c;
    for (size_t i = 0; i < n && (len = FcUtf8ToUcs4(text + i, &c, (int)(n - i))) > 0; i += (size_t)len) {
        uint64_t its = letters_face(0, 2, text + i, (size_t)len);
        const Font *f = first((uint32_t)its);
        if (its != face) {
            if (font) FT_Done_Face(font);
            font = NULL, face = its;
            if (!f->file || FT_New_Face(ft, (const char *)f->file, f->index, &font)) { font = NULL; break; }
            FT_Set_Pixel_Sizes(font, 0, (FT_UInt)size);
        }
        if (FT_Load_Char(font, c, FT_LOAD_RENDER)) continue;
        const FT_GlyphSlot g = font->glyph;
        int step = (int)(g->advance.x >> 6);
        if (x + step > (int)w) break;
        for (int y = 0; g->bitmap.pixel_mode == FT_PIXEL_MODE_GRAY && y < (int)g->bitmap.rows; y++) for (int k = 0; k < (int)g->bitmap.width; k++) {
            int px = x + g->bitmap_left + k, py = base - g->bitmap_top + y;
            uint8_t ink = g->bitmap.buffer[y * g->bitmap.pitch + k];
            if (px >= 0 && px < (int)w && py >= 0 && py < (int)h && ink > into[(uint64_t)py * w + (uint64_t)px]) into[(uint64_t)py * w + (uint64_t)px] = ink;
        }
        x += step;
    }
    if (font) FT_Done_Face(font);
    return (uint64_t)x;
}
