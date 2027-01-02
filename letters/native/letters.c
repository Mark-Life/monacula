// The fonts of a Linux system for letters that the font of a text lacks. `ui` 0.0.28 looks into one other font only, and draws no color.
#include "fonts.h"
#include <ft2build.h>
#include FT_FREETYPE_H
#include <hb-ft.h>
#include <stdio.h>
#include <stdlib.h>

uint64_t blood_ui_font(uint64_t host, uint64_t face, const uint8_t *spec, uint64_t spec_len, uint64_t weight);

enum { USER = 16, OWN = 64, SLOTS = 256, WINDOWS = 16, FITS = 16384, NONE = 1 };

// `spec` and `weight`: how `ui` is told of it. `family` and `slant`: what it really is. A letter of the first plane that it has is a bit in `plane`.
typedef struct { char spec[512], family[128]; FcChar8 *file; int index, slant; uint32_t weight; FcCharSet *set; uint8_t *plane; } Font;
// All fonts of the system, the best ones for this style and language first. `slots`: what became of each, 0 when nobody has asked for it yet.
typedef struct { char family[128]; const char *lang; int slant; uint32_t weight; FcPattern *ask; FcFontSet *all; FcCharSet *any; uint8_t *slots; } Order;
// What fitted a painted text, in the order in which they came: most of them are there in the next frame again, one after the other, so that memory is read in a row. `next` leads to the one before with the same place in `heads`.
typedef struct { uint64_t key; uint32_t face, next; float size, y; } Fit;
typedef struct { uint64_t host, used; bool told[SLOTS]; } Window;

static Font fonts[SLOTS];
static uint32_t own = OWN;
// For each font of a text and each letter that it lacks: who has it. Kept in pages of 256 letters.
static uint8_t *answers[OWN][0x110000 >> 8];
static Order *orders;
static uint32_t order_count;
static Fit fits[FITS];
static uint32_t heads[FITS], fit_count, asked;
static Window windows[WINDOWS];
static uint64_t turn;

static void forget_fits(void) { memset(heads, 0, sizeof heads); fit_count = 0; }

static Window *window_of(uint64_t host) {
    Window *old = windows;
    for (Window *w = windows; w < windows + WINDOWS; w++) {
        if (w->host == host) { w->used = ++turn; return w; }
        if (w->used < old->used) old = w;
    }
    *old = (Window){ .host = host, .used = ++turn };
    return old;
}

static const int WEIGHTS[4] = { FC_WEIGHT_REGULAR, FC_WEIGHT_MEDIUM, FC_WEIGHT_SEMIBOLD, FC_WEIGHT_BOLD };

FcPattern *letters_match(const char *object, const char *name, int weight) {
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
    FcPattern *m = letters_match(FC_FAMILY, spec, weight);
    if (is_called(m, FC_FAMILY, spec) || !strcmp(spec, "monospace") || !strcmp(spec, "sans-serif")) return m;
    if (m) FcPatternDestroy(m);
    m = letters_match(FC_POSTSCRIPT_NAME, spec, -1);
    if (is_called(m, FC_POSTSCRIPT_NAME, spec)) return m;
    if (m) FcPatternDestroy(m);
    return NULL;
}

static void fill(Font *f, FcPattern *m) {
    FcChar8 *file, *family;
    FcCharSet *set;
    f->index = f->slant = 0;
    FcPatternGetInteger(m, FC_INDEX, 0, &f->index);
    FcPatternGetInteger(m, FC_SLANT, 0, &f->slant);
    if (FcPatternGetString(m, FC_FAMILY, 0, &family) == FcResultMatch) snprintf(f->family, sizeof f->family, "%s", (char *)family);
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
    if (f->file) {
        forget_fits();
        for (uint32_t i = 0; i < 0x110000 >> 8; i++) { free(answers[face][i]); answers[face][i] = NULL; }
    }
    forget(f);
    memcpy(f->spec, name, n);
    f->weight = face & 1 || weight > 3 ? 3 : (uint32_t)weight;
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
    if (!m) m = letters_match(FC_FAMILY, is_mono(face) ? "monospace" : "sans-serif", WEIGHTS[f->weight]);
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

// The language of a script: the rules of a system name fonts for languages. Without it a font for English that has some of the letters wins.
static const struct { uint32_t from, to; const char *lang; } SCRIPTS[] = {
    { 0x0530, 0x058F, "hy" }, { 0x0590, 0x05FF, "he" }, { 0x0600, 0x06FF, "ar" }, { 0x0750, 0x077F, "ar" }, { 0x08A0, 0x08FF, "ar" }, { 0x0900, 0x097F, "hi" }, { 0x0980, 0x09FF, "bn" }, { 0x0A00, 0x0A7F, "pa" }, { 0x0A80, 0x0AFF, "gu" },
    { 0x0B00, 0x0B7F, "or" }, { 0x0B80, 0x0BFF, "ta" }, { 0x0C00, 0x0C7F, "te" }, { 0x0C80, 0x0CFF, "kn" }, { 0x0D00, 0x0D7F, "ml" }, { 0x0D80, 0x0DFF, "si" }, { 0x0E00, 0x0E7F, "th" }, { 0x0E80, 0x0EFF, "lo" }, { 0x0F00, 0x0FFF, "bo" },
    { 0x1000, 0x109F, "my" }, { 0x10A0, 0x10FF, "ka" }, { 0x1100, 0x11FF, "ko" }, { 0x1200, 0x139F, "am" }, { 0x1780, 0x17FF, "km" }, { 0x3040, 0x30FF, "ja" }, { 0x3130, 0x318F, "ko" }, { 0x31F0, 0x31FF, "ja" },
    { 0xAC00, 0xD7FF, "ko" }, { 0xFB1D, 0xFB4F, "he" }, { 0xFB50, 0xFDFF, "ar" }, { 0xFE70, 0xFEFC, "ar" }, { 0xFF65, 0xFF9F, "ja" },
};

// One sign stands for several forms in China, Japan and Korea: the user's language says which, and not the letters around it.
static const char *east(void) {
    static char found[16];
    if (found[0]) return found;
    FcStrSet *all = FcGetDefaultLangs();
    FcStrList *one = all ? FcStrListCreate(all) : NULL;
    for (FcChar8 *s; !found[0] && one && (s = FcStrListNext(one));) if (!memcmp(s, "zh", 2) || !memcmp(s, "ja", 2) || !memcmp(s, "ko", 2)) snprintf(found, sizeof found, "%s", (char *)s);
    if (one) FcStrListDone(one);
    if (all) FcStrSetDestroy(all);
    if (!found[0]) snprintf(found, sizeof found, "zh-cn");
    return found;
}

static const char *lang_of(uint32_t c) {
    for (size_t i = 0; i < sizeof SCRIPTS / sizeof *SCRIPTS; i++) if (c >= SCRIPTS[i].from && c <= SCRIPTS[i].to) return SCRIPTS[i].lang;
    return (c >= 0x2E80 && c <= 0x9FFF) || (c >= 0xF900 && c <= 0xFAFF) || (c >= 0xFF00 && c <= 0xFFEF) || (c >= 0x20000 && c < 0x40000) ? east() : NULL;
}

// The fonts of the system in the order in which to look for letters that `f` lacks.
static Order *order_of(const Font *f, const char *lang) {
    // Fonts for code have letters of other scripts thin and wide, if at all.
    bool script = lang && memcmp(lang, "zh", 2) && memcmp(lang, "ja", 2) && memcmp(lang, "ko", 2);
    const char *family = script ? "sans-serif" : f->family;
    for (Order *o = orders; o < orders + order_count; o++) if (o->lang == lang && o->slant == f->slant && o->weight == f->weight && !strcmp(o->family, family)) return o;
    Order *more = realloc(orders, (order_count + 1) * sizeof *orders);
    if (!more) return NULL;
    orders = more;
    FcPattern *ask = FcPatternBuild(NULL, FC_FAMILY, FcTypeString, family, FC_SLANT, FcTypeInteger, f->slant, FC_WEIGHT, FcTypeInteger, WEIGHTS[f->weight], FC_COLOR, FcTypeBool, FcFalse, (char *)NULL);
    if (lang) FcPatternAddString(ask, FC_LANG, (const FcChar8 *)lang);
    FcConfigSubstitute(NULL, ask, FcMatchPattern);
    FcDefaultSubstitute(ask);
    FcResult r;
    FcCharSet *any = NULL;
    FcFontSet *all = FcFontSort(NULL, ask, FcTrue, &any, &r);
    uint8_t *slots = all ? calloc((size_t)all->nfont + 1, 1) : NULL;
    if (!slots) { FcPatternDestroy(ask); return NULL; }
    Order *o = &orders[order_count++];
    *o = (Order){ .lang = lang, .slant = f->slant, .weight = f->weight, .ask = ask, .all = all, .any = any, .slots = slots };
    snprintf(o->family, sizeof o->family, "%s", family);
    return o;
}

static uint32_t look_up(const Font *f, uint32_t c) {
    Order *o = order_of(f, lang_of(c));
    if (!o || (o->any && !FcCharSetHasChar(o->any, c))) return NONE;
    for (int i = 0; i < o->all->nfont; i++) {
        FcCharSet *set;
        if (o->slots[i] == NONE || FcPatternGetCharSet(o->all->fonts[i], FC_CHARSET, 0, &set) != FcResultMatch || !FcCharSetHasChar(set, c)) continue;
        if (!o->slots[i]) {
            FcPattern *m = is_color(o->all->fonts[i]) ? NULL : FcFontRenderPrepare(NULL, o->ask, o->all->fonts[i]);
            uint32_t slot = m ? slot_of(m, f->weight) : 0;
            if (m) FcPatternDestroy(m);
            o->slots[i] = slot ? (uint8_t)slot : NONE;
        }
        if (o->slots[i] != NONE) return o->slots[i];
    }
    return NONE;
}

// The font with a letter that the font of `face` lacks, or NONE. Each letter is looked up once.
static uint32_t answer(uint64_t face, uint32_t c) {
    uint8_t **page = &answers[face][c >> 8];
    if (!*page && !(*page = calloc(256, 1))) return NONE;
    uint8_t *known = *page + (c & 255);
    if (!*known) *known = (uint8_t)look_up(&fonts[face], c);
    return *known;
}

// Signs that change how others look, and are not seen themselves.
static bool is_silent(uint32_t c) { return c < 0xA0 || (c >= 0x200B && c <= 0x200F) || (c >= 0x202A && c <= 0x202E) || (c >= 0x2060 && c <= 0x206F) || (c >= 0xFE00 && c <= 0xFE0F) || c == 0xFEFF || c >= 0xE0000; }

// The face that draws `text`: the same one when it has all the letters, or when no font has them.
uint64_t letters_face(uint64_t host, uint64_t face, const uint8_t *text, size_t n) {
    if (face >= OWN || !FcInit()) return face;
    const Font *f = first((uint32_t)face);
    uint32_t best = 0, one = 0, c;
    for (size_t i = 0; i < n;) {
        if (text[i] < 0x80) { i++; continue; }
        int len = FcUtf8ToUcs4(text + i, &c, (int)(n - i));
        if (len <= 0) break;
        i += (size_t)len;
        if (is_silent(c) || has(f, c) || (best && has(&fonts[best], c))) continue;
        uint32_t other = answer(face, c);
        // Of two fonts the one that has both letters.
        if (other != NONE && (!best || has(&fonts[other], one))) { if (!best) one = c; best = other; }
    }
    if (!best) return face;
    Window *w = host ? window_of(host) : NULL;
    if (w && !w->told[best]) {
        const Font *x = &fonts[best];
        w->told[best] = true;
        blood_ui_font(host, best, (const uint8_t *)x->spec, strlen(x->spec), x->weight);
    }
    return best;
}

// One more than the face, and size and place in `into`. 0: not known yet, `letters_keep` has to follow.
uint64_t letters_kept(uint64_t host, const uint8_t *text, size_t n, uint64_t form, float size, float w, float *into, size_t room) {
    (void)room;
    struct { uint64_t host, form; float size, w; } all = { host, form, size, w };
    uint64_t key = hash(hash(START, text, n), &all, sizeof all);
    if (asked + 1 < fit_count && fits[asked + 1].key == key) asked++;
    else {
        uint32_t i = heads[key % FITS];
        while (i && fits[i].key != key) i = fits[i].next;
        if (!i) {
            if (!fit_count || fit_count == FITS) { forget_fits(); fit_count = 1; }
            asked = fit_count++;
            fits[asked] = (Fit){ .key = key, .next = heads[key % FITS] };
            heads[key % FITS] = asked;
            return 0;
        }
        asked = i;
    }
    into[0] = fits[asked].size, into[1] = fits[asked].y;
    return fits[asked].face;
}

void letters_keep(uint64_t face, float size, float y) { Fit *f = &fits[asked]; f->face = (uint32_t)face + 1, f->size = size, f->y = y; }

// A line of text for the frame of a window, half bold, as a mask of `w` x `h` pixels. Answers how long it is.
uint64_t letters_line(const uint8_t *text, size_t n, uint64_t size, uint8_t *into, uint64_t w, uint64_t h) {
    static FT_Library ft;
    if (!FcInit() || (!ft && FT_Init_FreeType(&ft))) return 0;
    int x = 0, base = (int)(h / 2 + size * 36 / 100), len = 1;
    for (size_t from = 0, to = 0; to < n && len > 0; from = to) {
        uint64_t face = SLOTS;
        for (uint32_t c; to < n && (len = FcUtf8ToUcs4(text + to, &c, (int)(n - to))) > 0; to += (size_t)len) {
            uint64_t its = face < SLOTS && (c == ' ' || (c >= 0xA0 && is_silent(c))) ? face : letters_face(0, 2, text + to, (size_t)len);
            if (face < SLOTS && its != face) break;
            face = its;
        }
        FT_Face font;
        const Font *f = to > from ? first((uint32_t)face) : NULL;
        if (!f || !f->file || FT_New_Face(ft, (const char *)f->file, f->index, &font)) break;
        FT_Set_Pixel_Sizes(font, 0, (FT_UInt)size);
        hb_font_t *shape = hb_ft_font_create_referenced(font);
        hb_ft_font_set_load_flags(shape, FT_LOAD_DEFAULT);
        hb_buffer_t *row = hb_buffer_create();
        hb_buffer_add_utf8(row, (const char *)text, (int)n, (unsigned)from, (int)(to - from));
        hb_buffer_guess_segment_properties(row);
        hb_shape(shape, row, NULL, 0);
        unsigned count;
        const hb_glyph_info_t *info = hb_buffer_get_glyph_infos(row, &count);
        const hb_glyph_position_t *at = hb_buffer_get_glyph_positions(row, &count);
        for (unsigned i = 0; i < count; i++) {
            int step = at[i].x_advance >> 6;
            if (x + step > (int)w) { to = n; break; }
            const FT_GlyphSlot g = font->glyph;
            if (!FT_Load_Glyph(font, info[i].codepoint, FT_LOAD_RENDER) && g->bitmap.pixel_mode == FT_PIXEL_MODE_GRAY) for (int y = 0; y < (int)g->bitmap.rows; y++) for (int k = 0; k < (int)g->bitmap.width; k++) {
                int px = x + (at[i].x_offset >> 6) + g->bitmap_left + k, py = base - (at[i].y_offset >> 6) - g->bitmap_top + y;
                uint8_t ink = g->bitmap.buffer[y * g->bitmap.pitch + k];
                if (px >= 0 && px < (int)w && py >= 0 && py < (int)h && ink > into[(uint64_t)py * w + (uint64_t)px]) into[(uint64_t)py * w + (uint64_t)px] = ink;
            }
            x += step;
        }
        hb_buffer_destroy(row);
        hb_font_destroy(shape);
        FT_Done_Face(font);
    }
    return (uint64_t)x;
}
