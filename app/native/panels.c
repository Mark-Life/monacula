// See panels.m.
#include <stddef.h>
#include <stdint.h>

#ifdef _WIN32
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <commdlg.h>

static wchar_t wide_folder[4096], chosen[32768];

static void widen(const uint8_t *s, size_t n, wchar_t *out, int room) {
    int k = n ? MultiByteToWideChar(CP_UTF8, 0, (const char *)s, (int)n, out, room - 1) : 0;
    out[k] = 0;
}
static uint64_t give(int save, const uint8_t *folder, size_t n, uint8_t *into, size_t room) {
    widen(folder, n, wide_folder, 4096);
    OPENFILENAMEW o = { .lStructSize = sizeof o, .hwndOwner = GetActiveWindow(), .lpstrFile = chosen, .nMaxFile = 32768, .lpstrInitialDir = n ? wide_folder : NULL };
    o.Flags = OFN_EXPLORER | OFN_NOCHANGEDIR | OFN_HIDEREADONLY | (save ? OFN_OVERWRITEPROMPT : OFN_FILEMUSTEXIST);
    if (!(save ? GetSaveFileNameW(&o) : GetOpenFileNameW(&o))) return 1;
    int k = WideCharToMultiByte(CP_UTF8, 0, chosen, -1, (char *)into, (int)room, NULL, NULL);
    return (uint64_t)k + 1;
}
uint64_t panels_open(const uint8_t *folder, size_t n, uint8_t *into, size_t room) { chosen[0] = 0; return give(0, folder, n, into, room); }
uint64_t panels_save(const uint8_t *folder, size_t n, const uint8_t *name, size_t m, uint8_t *into, size_t room) { widen(name, m, chosen, 32768); return give(1, folder, n, into, room); }
#else
uint64_t panels_open(const uint8_t *folder, size_t n, uint8_t *into, size_t room) { (void)folder, (void)n, (void)into, (void)room; return 0; }
uint64_t panels_save(const uint8_t *folder, size_t n, const uint8_t *name, size_t m, uint8_t *into, size_t room) { (void)folder, (void)n, (void)name, (void)m, (void)into, (void)room; return 0; }
#endif
