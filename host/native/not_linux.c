// `ui` has all of this by itself here.
#include <stddef.h>
#include <stdint.h>
void linux_window(uint64_t host) { (void)host; }
void linux_caret(uint64_t host, float x, float y, float w, float h, float wide) { (void)host; (void)x; (void)y; (void)w; (void)h; (void)wide; }
void linux_select(uint64_t host, const uint8_t *text, size_t n) { (void)host; (void)text; (void)n; }
uint64_t linux_selected(uint64_t host) { (void)host; return 0; }
void linux_selected_text(uint8_t *into, size_t room) { (void)into; (void)room; }
void linux_frame(uint64_t host, float w, float h, uint64_t light, const uint8_t *title, size_t n) { (void)host; (void)w; (void)h; (void)light; (void)title; (void)n; }
