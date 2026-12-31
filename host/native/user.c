// See user.m. Windows tells only if apps look light, Linux nothing.
#include <stddef.h>
#include <stdint.h>
#ifdef _WIN32
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
uint64_t user_wants(void) {
    DWORD light = 0, size = sizeof light;
    RegGetValueW(HKEY_CURRENT_USER, L"Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize", L"AppsUseLightTheme", RRF_RT_REG_DWORD, NULL, &light, &size);
    return light ? 8 : 0;
}
#else
uint64_t user_wants(void) { return 0; }
#endif
uint64_t user_blink(uint64_t off) { (void)off; return 0; }
uint64_t user_font(const uint8_t *family, size_t n, uint64_t style, uint8_t *into, size_t room) { (void)family, (void)n, (void)style, (void)into, (void)room; return 0; }
