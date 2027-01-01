#pragma once
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

// Points.
enum { BAR = 34, BUTTON = 32, CORNER = 10, SHADOW = 20 };
enum { NOTHING, SMALL, BIG, CLOSE };
// `flat`: the window lies at edges of the screen.
typedef struct { const uint8_t *title; size_t title_len; bool light, active, flat; int over; } Bar;

// Pixels are ARGB with the color multiplied by alpha.
void paint_bar(uint32_t *to, int w, int scale, const Bar *);
void paint_shadow(uint32_t *to, int w, int h, int each, bool active);
