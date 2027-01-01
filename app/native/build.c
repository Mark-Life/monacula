// What the scripts that build the app have written into `built.h`: see ../built.sh and ../name.blood.
#include <stddef.h>
#include <stdint.h>
#include <string.h>
#if __has_include("built.h")
#include "built.h"
#endif
#ifndef MONACULA_BUILT
#define MONACULA_BUILT "", "", ""
#endif
#ifndef MONACULA_TEST
#define MONACULA_TEST "", "", ""
#endif
uint64_t build_word(uint64_t which, uint8_t *into, size_t room) {
    static const char *const words[] = { MONACULA_BUILT, MONACULA_TEST };
    const char *s = which < sizeof words / sizeof *words ? words[which] : "";
    size_t n = strlen(s);
    if (n > room) return 0;
    memcpy(into, s, n);
    return n;
}
