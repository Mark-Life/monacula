// The menu bar and the places of windows are for macOS. Elsewhere nothing calls them.
#include <stddef.h>
#include <stdint.h>
void menu_add(uint64_t n, const uint8_t *label, size_t len, uint64_t key, uint64_t mods, uint64_t line, uint64_t tag) { (void)n, (void)label, (void)len, (void)key, (void)mods, (void)line, (void)tag; }
void menu_show(void) {}
void menu_state(uint64_t can, uint64_t alone, uint64_t marks, uint64_t front) { (void)can, (void)alone, (void)marks, (void)front; }
void menu_recent(const uint8_t *paths, size_t n) { (void)paths, (void)n; }
uint64_t menu_next(void) { return 0; }
void menu_site(const uint8_t *url, size_t n) { (void)url, (void)n; }
uint64_t dress_frame(uint64_t host, double *into, size_t room) { (void)host, (void)into, (void)room; return 0; }
uint64_t dress_place(double *frame, size_t room, uint64_t beside) { (void)frame, (void)room, (void)beside; return 0; }
uint64_t dress_bundle(uint8_t *into, size_t room) { (void)into, (void)room; return 0; }
