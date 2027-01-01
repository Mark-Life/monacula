// Linux has no input here and no time of the screen: a frame counts as shown when the window system has it.
// Prints what input.m prints for one case, see report.ts.
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <time.h>

enum { MAX = 65536 };
static struct { double at, cpu, done; uint64_t len; } frames[MAX];
static struct { double at; uint64_t len; } marks[MAX];
static int frame_count, mark_count;
static double began, cpu_before;

static double clock_at(clockid_t c) { struct timespec t; clock_gettime(c, &t); return (double)t.tv_sec + (double)t.tv_nsec / 1e9; }

uint64_t probe_start(void) { return 0; }
uint64_t probe_heard(void) { return 0; }
uint64_t probe_place(uint64_t cell, uint64_t row, uint64_t editor, uint64_t file, uint64_t lines) { (void)cell; (void)row; (void)editor; (void)file; (void)lines; return 0; }

uint64_t probe_goes(void) {
    if (began == 0) { began = clock_at(CLOCK_MONOTONIC); cpu_before = clock_at(CLOCK_THREAD_CPUTIME_ID); frame_count = 0; }
    return 1;
}

uint64_t probe_mark(uint64_t len) {
    if (mark_count < MAX) { marks[mark_count].at = clock_at(CLOCK_MONOTONIC); marks[mark_count++].len = len; }
    return 0;
}

uint64_t probe_drawn(uint64_t top, uint64_t left, uint64_t len, uint64_t caret, uint64_t anchor) {
    (void)top; (void)left; (void)caret; (void)anchor;
    if (began > 0 && frame_count < MAX) { frames[frame_count].at = clock_at(CLOCK_MONOTONIC); frames[frame_count].len = len; }
    return 0;
}

uint64_t probe_done(void) {
    double now = clock_at(CLOCK_MONOTONIC), cpu = clock_at(CLOCK_THREAD_CPUTIME_ID);
    if (began == 0) return 0;
    if (frame_count < MAX && frames[frame_count].at > 0) { frames[frame_count].cpu = cpu - cpu_before; frames[frame_count++].done = now; cpu_before = cpu; }
    if (now - began < atof(getenv("SECONDS") ? getenv("SECONDS") : "10")) return 0;
    printf("B\tstream\t%.6f\t%.6f\t0\t%.6f\t%.6f\t%.3f\t1\n", began, now, 1.0 / 60, 1.0 / 60, clock_at(CLOCK_PROCESS_CPUTIME_ID) * 1e3);
    for (int i = 0; i < mark_count; i++) printf("P\t%.6f\t%llu\n", marks[i].at, (unsigned long long)marks[i].len);
    for (int i = 0; i < frame_count; i++) printf("F\t%.6f\t%.6f\t0\t%.6f\t%llu\n", frames[i].at, frames[i].cpu, frames[i].done, (unsigned long long)frames[i].len);
    fflush(stdout);
    _Exit(0);
}
