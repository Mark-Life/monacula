// As user.m. What the desktop says comes from `monacula.letters`, which has the connection.
#include <stddef.h>
#include <stdint.h>

void idle_ring(void);
void linux_reader(uint64_t on);
uint64_t letters_desk_wants(void (*changed)(void));
uint64_t letters_desk_blink(void);

uint64_t user_wants(void) {
    uint64_t wants = letters_desk_wants(idle_ring);
    linux_reader(wants & 1);
    return wants;
}
uint64_t user_blink(uint64_t off) { (void)off; return letters_desk_blink(); }
uint64_t user_font(const uint8_t *family, size_t n, uint64_t style, uint8_t *into, size_t room) { (void)family, (void)n, (void)style, (void)into, (void)room; return 0; }
