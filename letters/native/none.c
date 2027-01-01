// macOS and Windows find the letters themselves.
#include <stddef.h>
#include <stdint.h>
uint64_t letters_face(uint64_t host, uint64_t face, const uint8_t *text, size_t n) { (void)host, (void)text, (void)n; return face; }
uint64_t letters_picture(uint64_t host, const uint8_t *text, size_t n, uint64_t side) { (void)host, (void)text, (void)n, (void)side; return 0; }
uint64_t letters_known(uint64_t face, const uint8_t *name, size_t n, uint64_t weight, uint8_t *into, size_t room) { (void)face, (void)name, (void)n, (void)weight, (void)into, (void)room; return 0; }
void letters_frame(uint64_t host) { (void)host; }
