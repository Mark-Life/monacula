// A link to a folder ("junction"), which needs no rights of an administrator. Windows turns it to another folder in one step, also while programs of the old folder run.
#pragma once
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <windows.h>
#include <winioctl.h>
#include <stdbool.h>
#include <stddef.h>
#include <string.h>
#include <wchar.h>

enum { SLOT_ROOM = 1024 };
// What the list of apps of Windows knows of it, for this user.
#define SLOT_ENTRY L"Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Monacula"

// As the Windows Driver Kit has it in ntifs.h.
typedef struct {
    DWORD tag;
    WORD size, zero, real_at, real_size, shown_at, shown_size;
    wchar_t names[2 * SLOT_ROOM + 8];
} Slot;

static bool slot_point(const wchar_t *link, const wchar_t *goal) {
    static Slot s;
    size_t n = wcslen(goal);
    if (n + 5 > SLOT_ROOM) return false;
    memset(&s, 0, sizeof s);
    wcscpy(s.names, L"\\??\\");
    wcscat(s.names, goal);
    wcscpy(s.names + n + 5, goal);
    s.tag = IO_REPARSE_TAG_MOUNT_POINT;
    s.real_size = (WORD)((n + 4) * sizeof(wchar_t));
    s.shown_at = (WORD)(s.real_size + sizeof(wchar_t));
    s.shown_size = (WORD)(n * sizeof(wchar_t));
    s.size = (WORD)(8 + s.shown_at + s.shown_size + sizeof(wchar_t));
    CreateDirectoryW(link, NULL);
    HANDLE h = CreateFileW(link, GENERIC_WRITE, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, NULL, OPEN_EXISTING, FILE_FLAG_OPEN_REPARSE_POINT | FILE_FLAG_BACKUP_SEMANTICS, NULL);
    if (h == INVALID_HANDLE_VALUE) return false;
    DWORD got = 0;
    bool done = DeviceIoControl(h, FSCTL_SET_REPARSE_POINT, &s, 8u + s.size, NULL, 0, &got, NULL);
    FlushFileBuffers(h);
    CloseHandle(h);
    return done;
}
