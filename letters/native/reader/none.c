// Not Linux: the system or `ui` itself talks to the screen reader.
#include <stddef.h>
#include <stdint.h>

uint64_t reader_ready(void) { return 0; }
uint64_t reader_turn(void) { return 0; }
void reader_window(uint64_t host, const uint8_t *title, size_t n, float w, float h, uint64_t active) { (void)host, (void)title, (void)n, (void)w, (void)h, (void)active; }
uint64_t reader_stale(uint64_t host, uint64_t seen, uint64_t focus) { (void)host, (void)seen, (void)focus; return 0; }
void reader_tree(uint64_t host, const void *all, size_t count, const uint8_t *text, size_t n, uint64_t seen, uint64_t focus) { (void)host, (void)all, (void)count, (void)text, (void)n, (void)seen, (void)focus; }
uint64_t reader_text(uint64_t host, uint64_t node, int64_t len, int64_t caret, int64_t from, int64_t to, uint64_t how) { (void)host, (void)node, (void)len, (void)caret, (void)from, (void)to, (void)how; return 0; }
void reader_news(uint64_t host, uint64_t node, uint64_t kind, int64_t at, int64_t n, const uint8_t *text, size_t size) { (void)host, (void)node, (void)kind, (void)at, (void)n, (void)text, (void)size; }
void reader_say(uint64_t host, const uint8_t *text, size_t n, uint64_t polite) { (void)host, (void)text, (void)n, (void)polite; }
uint64_t reader_next(uint64_t host, uint64_t node, int64_t *into, size_t n, float *at, size_t m) { (void)host, (void)node, (void)into, (void)n, (void)at, (void)m; return 0; }
void reader_answer(int64_t from, int64_t to, float x, float y, float w, float h, const uint8_t *text, size_t n) { (void)from, (void)to, (void)x, (void)y, (void)w, (void)h, (void)text, (void)n; }
