// The pictures of the frame: a bar with a title and three buttons, and a shadow.
#include "frame_paint.h"
#include <math.h>
#include <stdlib.h>

uint64_t letters_line(const uint8_t *text, size_t n, uint64_t size, uint8_t *into, uint64_t w, uint64_t h);

static float clamp(float x) { return x < 0.0f ? 0.0f : x > 1.0f ? 1.0f : x; }

static uint32_t mix(uint32_t under, uint32_t over, float how) {
    uint32_t out = 0;
    for (int k = 0; k < 24; k += 8) out |= (uint32_t)((float)(under >> k & 255) * (1.0f - how) + (float)(over >> k & 255) * how + 0.5f) << k;
    return out;
}

// How far a point is outside of a sign, in points. 0 is the middle of the button.
static float away(int button, bool flat, float x, float y) {
    float ax = fabsf(x), ay = fabsf(y);
    if (button == SMALL) return fmaxf(ax - 4.5f, fabsf(y - 3.5f) - 0.55f);
    if (button == BIG) return fabsf(fmaxf(ax, ay) - (flat ? 3.0f : 4.0f)) - 0.55f;
    return fmaxf(fabsf(ax - ay) * 0.7071f - 0.6f, fmaxf(ax, ay) - 4.5f);
}

void paint_bar(uint32_t *to, int w, int scale, const Bar *b) {
    int wide = w * scale, high = BAR * scale;
    uint32_t ground = b->light ? 0xEDEDF0 : 0x2B2B2F, ink = b->light ? 0x2E2E34 : 0xF2F2F4;
    if (!b->active) ground = b->light ? 0xF6F6F8 : 0x232326, ink = mix(ground, ink, 0.5f);
    for (int i = 0; i < wide * high; i++) to[i] = ground;
    int room = wide - 2 * (3 * BUTTON + 12) * scale;
    uint8_t *mask = room > 0 ? calloc((size_t)room, (size_t)high) : NULL;
    if (mask) {
        int at = 0, long_ = (int)letters_line(b->title, b->title_len, (uint64_t)(13 * scale), mask, (uint64_t)room, (uint64_t)high);
        at = (wide - long_) / 2;
        for (int y = 0; y < high; y++) for (int x = 0; x < long_; x++) if (mask[y * room + x]) to[y * wide + at + x] = mix(ground, ink, mask[y * room + x] / 255.0f);
    }
    free(mask);
    for (int button = SMALL; button <= CLOSE; button++) {
        float mid = ((float)w - 6.0f - ((float)(CLOSE - button) + 0.5f) * BUTTON), line = BAR / 2.0f;
        for (int y = 0; y < high; y++) for (int x = (int)((mid - BUTTON / 2.0f) * (float)scale); x < (int)((mid + BUTTON / 2.0f) * (float)scale); x++) {
            if (x < 0 || x >= wide) continue;
            float px = ((float)x + 0.5f) / (float)scale - mid, py = ((float)y + 0.5f) / (float)scale - line;
            float round = clamp(0.5f - (hypotf(px, py) - 12.0f) * (float)scale), sign = clamp(0.5f - away(button, b->flat, px, py) * (float)scale);
            uint32_t *p = &to[y * wide + x];
            *p = mix(mix(*p, ink, round * (b->over == button ? 0.17f : 0.07f)), ink, sign);
        }
    }
    for (int i = 0; i < wide * high; i++) to[i] |= 0xFF000000u;
    for (int y = 0; !b->flat && y < CORNER * scale; y++) for (int x = 0; x < CORNER * scale && x < wide; x++) {
        float r = (float)(CORNER * scale), in = clamp(0.5f + r - hypotf(r - (float)x - 0.5f, r - (float)y - 0.5f));
        uint32_t a = (uint32_t)(in * 255.0f + 0.5f), c = a << 24 | mix(0, to[y * wide + x] & 0xFFFFFF, in);
        to[y * wide + x] = to[y * wide + wide - 1 - x] = c;
    }
}

// One pixel for so many points: the desktop draws it larger, and it is soft anyway.
void paint_shadow(uint32_t *to, int w, int h, int each, bool active) {
    for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
        float px = ((float)x + 0.5f) * (float)each, py = ((float)y + 0.5f) * (float)each, r = CORNER;
        float dx = fmaxf(fmaxf(SHADOW + r - px, px - ((float)(w * each) - SHADOW - r)), 0.0f), dy = fmaxf(fmaxf(SHADOW + r - py, py - ((float)(h * each) - SHADOW - r)), 0.0f);
        float left = clamp(1.0f - (hypotf(dx, dy) - r) / SHADOW);
        to[y * w + x] = (uint32_t)(left * left * (active ? 0.34f : 0.2f) * 255.0f) << 24;
    }
}
