// A new version that says its version, and then does not start. For app/update.ts.
#include <stdio.h>
#include <string.h>
int main(int n, char **all) {
    if (n == 2 && !strcmp(all[1], "--version")) { puts("Monacula " VERSION); return 0; }
    return 3;
}
