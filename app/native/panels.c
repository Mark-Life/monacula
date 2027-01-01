// Windows: see panels.m. Linux: portal.c.
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <commdlg.h>
#include <shellapi.h>
#include <stddef.h>
#include <stdint.h>

void *blood_win_hwnd_for_host(uint64_t host);

static wchar_t wide_folder[4096], chosen[32768];

static void widen(const uint8_t *s, size_t n, wchar_t *out, int room) {
    int k = n ? MultiByteToWideChar(CP_UTF8, 0, (const char *)s, (int)n, out, room - 1) : 0;
    out[k] = 0;
}
// The window of the text is the owner, so the dialog stands in front of it.
static uint64_t give(uint64_t host, int save, const uint8_t *folder, size_t n, uint8_t *into, size_t room) {
    widen(folder, n, wide_folder, 4096);
    OPENFILENAMEW o = { .lStructSize = sizeof o, .hwndOwner = blood_win_hwnd_for_host(host), .lpstrFile = chosen, .nMaxFile = 32768, .lpstrInitialDir = n ? wide_folder : NULL };
    o.Flags = OFN_EXPLORER | OFN_NOCHANGEDIR | OFN_HIDEREADONLY | (save ? OFN_OVERWRITEPROMPT : OFN_FILEMUSTEXIST);
    if (!(save ? GetSaveFileNameW(&o) : GetOpenFileNameW(&o))) return 1;
    int k = WideCharToMultiByte(CP_UTF8, 0, chosen, -1, (char *)into, (int)room, NULL, NULL);
    return (uint64_t)k + 1;
}
uint64_t panels_open(uint64_t host, const uint8_t *folder, size_t n, uint8_t *into, size_t room) { chosen[0] = 0; return give(host, 0, folder, n, into, room); }
uint64_t panels_save(uint64_t host, const uint8_t *folder, size_t n, const uint8_t *name, size_t m, uint8_t *into, size_t room) { widen(name, m, chosen, 32768); return give(host, 1, folder, n, into, room); }
uint64_t panels_next(uint8_t *into, size_t room) { (void)into, (void)room; return 0; }
// The app gives only addresses of http, https and mailto.
uint64_t menu_site(const uint8_t *url, size_t n) {
    static wchar_t address[8192];
    if (!n || n >= 8192) return 0;
    widen(url, n, address, 8192);
    return (INT_PTR)ShellExecuteW(NULL, L"open", address, NULL, NULL, SW_SHOWNORMAL) > 32;
}
