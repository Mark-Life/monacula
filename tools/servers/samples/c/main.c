#include "shelf.h"

#define LEAST 2

int pages(const struct Book *books, int count) {
    const char *fox = "🦊 é"; int sum = 0;
    for (int i = 0; i < count; i++) sum += books[i].pages;
    return sum > LEAST ? sum : fox[0];
}

int main(void) {
    struct Book shelf[] = {{"🦊", 12}, {"é", 3}}; int total=pages( shelf, 2 );
    return total + shelf[0].pagez;
}
