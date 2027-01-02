// What the files about fonts and pictures share.
#pragma once
#include <fontconfig/fontconfig.h>
#include <stdbool.h>
#include <stdint.h>
#include <string.h>

FcPattern *letters_match(const char *object, const char *name, int weight);

static inline bool is_color(FcPattern *m) {
    FcBool color = FcFalse;
    return FcPatternGetBool(m, FC_COLOR, 0, &color) == FcResultMatch && color;
}

static const uint64_t START = 0xCBF29CE484222325ull;
static inline uint64_t hash(uint64_t h, const void *p, size_t n) {
    const uint8_t *b = p;
    for (uint64_t x; n; b += n < 8 ? n : 8, n -= n < 8 ? n : 8) {
        x = 0;
        memcpy(&x, b, n < 8 ? n : 8);
        h = (h ^ x) * 0x9E3779B97F4A7C15ull;
        h ^= h >> 32;
    }
    return h;
}
