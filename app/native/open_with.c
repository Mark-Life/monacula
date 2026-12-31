// "Open with" of the Windows Explorer, for this user only. It adds a name to that list and changes no default.
#include <stddef.h>
#include <stdint.h>
#ifdef _WIN32
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <shlobj.h>
#include <wchar.h>

#define CLASSES L"Software\\Classes\\"
static const wchar_t *const keys[] = { CLASSES L"Applications\\Monacula.exe", CLASSES L"*\\OpenWithList\\Monacula.exe" };

static bool put(const wchar_t *key, const wchar_t *name, const wchar_t *value) {
    return RegSetKeyValueW(HKEY_CURRENT_USER, key, name, REG_SZ, value, (DWORD)((wcslen(value) + 1) * sizeof *value)) == ERROR_SUCCESS;
}

uint32_t open_with_set(uint32_t on) {
    static wchar_t self[32768], call[32800];
    bool ok = true;
    if (on) {
        HKEY k;
        GetModuleFileNameW(NULL, self, 32768);
        swprintf(call, 32800, L"\"%ls\" \"%%1\"", self);
        ok = put(CLASSES L"Applications\\Monacula.exe\\shell\\open\\command", NULL, call) && put(keys[0], L"FriendlyAppName", L"Monacula")
            && RegCreateKeyExW(HKEY_CURRENT_USER, keys[1], 0, NULL, 0, KEY_WRITE, NULL, &k, NULL) == ERROR_SUCCESS && RegCloseKey(k) == ERROR_SUCCESS;
    } else {
        for (int i = 0; i < 2; i++) { LSTATUS s = RegDeleteTreeW(HKEY_CURRENT_USER, keys[i]); ok = ok && (s == ERROR_SUCCESS || s == ERROR_FILE_NOT_FOUND); }
    }
    SHChangeNotify(SHCNE_ASSOCCHANGED, SHCNF_IDLIST, NULL, NULL);
    return ok;
}
#else
uint32_t open_with_set(uint32_t on) { (void)on; return 0; }
#endif
