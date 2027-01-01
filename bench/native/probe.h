#pragma once
#import <AppKit/AppKit.h>
#import <Metal/Metal.h>
#import <QuartzCore/QuartzCore.h>
#include <stdint.h>

/// What the app shows: the file is `top` points down and `left` points to the right, the editor holds `len` bytes.
typedef struct { double top, left; uint64_t len, caret, anchor; } Seen;
/// Times of one frame: the first event it holds reaches the app, the app has described it, `ui` asks for a picture to draw into and waits for it, macOS has the commands, the graphics card starts and ends, the screen shows it.
typedef struct { double at, cpu, waited, shown; Seen seen; double heard, drawn, sent, gpu_from, gpu_to; } Frame;
typedef struct { double cell, row, editor, file; uint64_t lines; } Places;

enum { MAX_FRAMES = 32768 };
extern Frame frames[MAX_FRAMES];
extern _Atomic int frame_count;
extern Places places;
extern Seen seen;
extern double busy_cpu, busy_gpu;

void *drive(void *unused);
