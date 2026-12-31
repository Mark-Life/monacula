// This system names files only on the command line.
#include <stddef.h>
#include <stdint.h>
int32_t files_start(void) { return -1; }
uint64_t files_next(uint8_t *into, size_t room) { (void)into, (void)room; return 0; }
