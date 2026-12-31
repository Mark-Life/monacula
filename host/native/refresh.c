// Not known here: the demo then draws as `ui` does.
#include <stdint.h>
uint64_t refresh_after(uint64_t ns) { (void)ns; return 0; }
uint64_t refresh_every(void) { return 0; }
void refresh_sleep(uint64_t until) { (void)until; }
uint64_t refresh_work(void) { return 0; }
