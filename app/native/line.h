// The line between the command `monacula` in a terminal, or a second start, and the app that runs. Only this user can reach it.
// A request: 8 bytes with the length of the rest, "w" when it waits, then "n", or "f" and a path, each with a zero behind it, or "t" and a text up to the end.
// The answer: "+" when the app has all of it. To one that waits, "0" or "1" when its last text is closed.
#pragma once
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

#ifdef _WIN32
#include "line_windows.h"
#else
#include "line_posix.h"
#endif

// LINE_NO_DOOR: so ends an app for the command that finds no place for its door.
enum { LINE_LOST = 2, LINE_NO_DOOR = 3 };

// Gives 0 or 1, the end of the request, or LINE_LOST when the app has ended before it took it.
// `then`: called as soon as the app has it.
static int line_ask(Line l, const char *request, size_t n, void (*then)(void)) {
    uint8_t head[8], answer = 0;
    for (int i = 0; i < 8; i++) head[i] = (uint8_t)((uint64_t)n >> 8 * i);
    bool took = line_send(l, head, 8) && line_send(l, request, n) && line_read(l, &answer, 1) == 1;
    if (took && then) then();
    bool waits = n > 1 && request[0] == 'w' && !request[1];
    if (took && waits) answer = line_read(l, &answer, 1) == 1 ? answer : '1';
    line_close(l);
    return !took ? LINE_LOST : waits && answer != '0';
}
