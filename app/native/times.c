// See times.m. Here the frame on the screen is not known, and the start is that of `main`.
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <time.h>

void times_mark(uint64_t point) {
    static const char *const names[] = { "asked", "main", "window", "file", "fonts", "drawn" };
    const char *path = getenv("MONACULA_TIMES");
    struct timespec t;
    if (!path || point >= sizeof names / sizeof *names) return;
    timespec_get(&t, TIME_UTC);
    FILE *out = fopen(path, "a");
    if (!out) return;
    fprintf(out, "%s\t%.3f\n", names[point], (double)t.tv_sec * 1e3 + (double)t.tv_nsec / 1e6);
    fclose(out);
}
