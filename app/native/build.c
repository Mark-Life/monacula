// Which commit this program is of. The scripts that make the downloads write `built.h`.
#include <stddef.h>
#include <stdint.h>
#include <string.h>
#if __has_include("built.h")
#include "built.h"
#else
#define MONACULA_BUILT ""
#endif
uint64_t build_commit(uint8_t *into, size_t room) {
    size_t n = strlen(MONACULA_BUILT);
    if (n > room) return 0;
    memcpy(into, MONACULA_BUILT, n);
    return n;
}
