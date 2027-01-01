// The link `current` of an installed Monacula on Windows. See slots.h and ../home.blood.
#include <stddef.h>
#include <stdint.h>
#ifdef _WIN32
#include "slots.h"
static bool wide(const uint8_t *s, size_t n, wchar_t *out) { return n && MultiByteToWideChar(CP_UTF8, 0, (const char *)s, (int)n, out, SLOT_ROOM); }
uint32_t slots_point(const uint8_t *link, size_t a, const uint8_t *goal, size_t b) {
    static wchar_t l[SLOT_ROOM], g[SLOT_ROOM];
    return wide(link, a, l) && wide(goal, b, g) && slot_point(l, g);
}
#else
uint32_t slots_point(const uint8_t *link, size_t a, const uint8_t *goal, size_t b) { (void)link, (void)a, (void)goal, (void)b; return 0; }
#endif
