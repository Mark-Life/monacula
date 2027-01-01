// Monacula-Setup.exe and, without its load, uninstall.exe. For one user, without rights of an administrator. /S: no questions.
//   %LOCALAPPDATA%\Programs\Monacula\current    a link to `a` or `b`, where the app lies. ../home.blood turns it for an update
//                                   \uninstall.exe
// package.sh writes the archive of the app behind this program, then 16 bytes: its size, and MARK.
#include "../native/slots.h"
#include "setup.h"

static const char MARK[8] = "MNCLLOAD";

static wchar_t self[SLOT_ROOM], root[SLOT_ROOM], current[SLOT_ROOM], update[SLOT_ROOM], remover[SLOT_ROOM], shortcut[SLOT_ROOM], state[SLOT_ROOM];
static bool silent;

static int fail(const wchar_t *why) {
    if (!silent) tell(L"This did not work", why, TD_ERROR_ICON);
    return 1;
}

// The size of the load, 0: none. `mine`: how long this program is without it.
static uint64_t load_size(HANDLE f, uint64_t *mine) {
    LARGE_INTEGER all;
    struct { uint64_t size; char mark[8]; } end;
    DWORD got = 0;
    if (!GetFileSizeEx(f, &all) || all.QuadPart < 16) return 0;
    *mine = (uint64_t)all.QuadPart;
    if (!SetFilePointerEx(f, (LARGE_INTEGER) { .QuadPart = all.QuadPart - 16 }, NULL, FILE_BEGIN) || !ReadFile(f, &end, 16, &got, NULL) || got != 16) return 0;
    if (memcmp(end.mark, MARK, 8) || end.size > *mine - 16) return 0;
    *mine -= end.size + 16;
    return end.size;
}

static bool copy_part(HANDLE from, uint64_t at, uint64_t size, const wchar_t *to) {
    static char b[1 << 16];
    HANDLE f = CreateFileW(to, GENERIC_WRITE, 0, NULL, CREATE_ALWAYS, 0, NULL);
    if (f == INVALID_HANDLE_VALUE) return false;
    bool ok = SetFilePointerEx(from, (LARGE_INTEGER) { .QuadPart = (LONGLONG)at }, NULL, FILE_BEGIN);
    while (ok && size) {
        DWORD want = size < sizeof b ? (DWORD)size : sizeof b, got = 0, put = 0;
        ok = ReadFile(from, b, want, &got, NULL) && got && WriteFile(f, b, got, &put, NULL) && put == got;
        size -= got;
    }
    ok = ok && FlushFileBuffers(f);
    CloseHandle(f);
    return ok;
}

static bool set_entry(DWORD size) {
    HKEY k;
    if (RegCreateKeyExW(HKEY_CURRENT_USER, SLOT_ENTRY, 0, NULL, 0, KEY_WRITE, NULL, &k, NULL)) return false;
    DWORD one = 1;
    bool ok = set_text(k, L"DisplayName", L"Monacula") && set_text(k, L"DisplayVersion", VERSION) && set_text(k, L"Publisher", L"Mark-Life")
        && set_text(k, L"URLInfoAbout", L"https://github.com/Mark-Life/monacula") && set_text(k, L"InstallLocation", root)
        && set_text(k, L"DisplayIcon", L"%ls\\Monacula.exe", current) && set_text(k, L"UninstallString", L"\"%ls\"", remover) && set_text(k, L"QuietUninstallString", L"\"%ls\" /S", remover)
        && !RegSetValueExW(k, L"NoModify", 0, REG_DWORD, (BYTE *)&one, 4) && !RegSetValueExW(k, L"NoRepair", 0, REG_DWORD, (BYTE *)&one, 4) && !RegSetValueExW(k, L"EstimatedSize", 0, REG_DWORD, (BYTE *)&size, 4);
    RegCloseKey(k);
    return ok;
}

static int install(HANDLE f, uint64_t mine, uint64_t size) {
    if (!IsProcessorFeaturePresent(PF_AVX2_INSTRUCTIONS_AVAILABLE)) return fail(L"The processor of this computer is too old: Monacula needs AVX2, which Intel has since 2013 and AMD since 2015.");
    if (!silent && !ask(L"Install Monacula " VERSION L"?", L"For you alone, in your own folder for programs. It needs no administrator and changes no setting.", L"Install")) return 1;
    if (!make_folders(update)) return fail(L"The folder for programs of this user cannot be written.");
    wchar_t pack[SLOT_ROOM], fresh[SLOT_ROOM], goal[SLOT_ROOM], line[3 * SLOT_ROOM], system[MAX_PATH];
    swprintf(pack, SLOT_ROOM, L"%ls\\setup.zip", update);
    swprintf(fresh, SLOT_ROOM, L"%ls\\new", update);
    remove_tree(fresh);
    if (!CreateDirectoryW(fresh, NULL) || !copy_part(f, mine, size, pack)) return fail(L"The files cannot be written. Is the disk full?");
    GetSystemDirectoryW(system, MAX_PATH);
    swprintf(line, 3 * SLOT_ROOM, L"\"%ls\\tar.exe\" -xf \"%ls\" -C \"%ls\"", system, pack, fresh);
    if (run(line) != 0) return fail(L"The files cannot be unpacked. Is the disk full?");
    wcscat(fresh, L"\\Monacula");
    // The folder that `current` does not point to: an app that runs keeps its files until it ends.
    wchar_t now[SLOT_ROOM] = L"";
    real_path(current, now);
    size_t n = wcslen(now);
    swprintf(goal, SLOT_ROOM, L"%ls\\%ls", root, n > 2 && !wcscmp(now + n - 2, L"\\a") ? L"b" : L"a");
    if (!remove_tree(goal) || !MoveFileExW(fresh, goal, MOVEFILE_WRITE_THROUGH)) return fail(L"Monacula runs from an older folder. Close it and start this again.");
    if (!slot_point(current, goal)) return fail(L"The link to the new folder cannot be made.");
    remove_tree(update);
    if (*now && !runs_from(root)) remove_tree(now);
    wchar_t program[SLOT_ROOM];
    swprintf(program, SLOT_ROOM, L"%ls\\Monacula.exe", current);
    if (!copy_part(f, 0, mine, remover) || !make_shortcut(shortcut, program, current) || !set_entry((DWORD)(tree_size(goal) >> 10))) return fail(L"Monacula is there, but its entry in the Start menu or in the list of apps is not.");
    if (!silent) ShellExecuteW(NULL, L"open", program, NULL, NULL, SW_SHOWNORMAL);
    return 0;
}

static int uninstall(void) {
    if (!silent && !ask(L"Remove Monacula?", L"The app goes from this computer.", L"Remove")) return 1;
    while (runs_from(root)) if (silent || !ask(L"Monacula is open", L"Close it first. Unsaved texts are kept.", L"Try again")) return 1;
    bool all = !silent && ask_no(L"Delete your unsaved texts and settings too?", L"They lie in a folder of their own, and another installation would find them again. Files that you have saved stay in any case.", L"Delete them too", L"Keep them");
    wchar_t line[3 * SLOT_ROOM], name[SLOT_ROOM], system[MAX_PATH];
    swprintf(line, 3 * SLOT_ROOM, L"\"%ls\\bin\\monacula.exe\" --unregister", current);
    run(line);
    DeleteFileW(shortcut);
    // Only the link itself goes.
    RemoveDirectoryW(current);
    bool ok = remove_tree(update);
    for (const wchar_t *slot = L"ab"; *slot; slot++) { swprintf(name, SLOT_ROOM, L"%ls\\%lc", root, *slot); ok = remove_tree(name) && ok; }
    if (all) ok = remove_tree(state) && ok;
    if (!ok) return fail(L"Some files cannot be deleted. Close Monacula and start this again.");
    RegDeleteKeyW(HKEY_CURRENT_USER, SLOT_ENTRY);
    // A program cannot delete itself.
    GetSystemDirectoryW(system, MAX_PATH);
    swprintf(line, 3 * SLOT_ROOM, L"\"%ls\\cmd.exe\" /d /c \"\"%ls\\ping.exe\" -n 3 127.0.0.1 >nul & del \"%ls\" & rmdir \"%ls\"\"", system, system, remover, root);
    SetCurrentDirectoryW(system);
    return start(line) ? 0 : 1;
}

int WINAPI wWinMain(HINSTANCE a, HINSTANCE b, LPWSTR words, int show) {
    (void)a, (void)b, (void)show;
    silent = !wcscmp(words, L"/S");
    wchar_t local[MAX_PATH], menu[MAX_PATH];
    if (!known(&FOLDERID_LocalAppData, local) || !known(&FOLDERID_Programs, menu)) return fail(L"This user has no folder for programs.");
    GetModuleFileNameW(NULL, self, SLOT_ROOM);
    swprintf(root, SLOT_ROOM, L"%ls\\Programs\\Monacula", local);
    swprintf(current, SLOT_ROOM, L"%ls\\current", root);
    swprintf(update, SLOT_ROOM, L"%ls\\update", root);
    swprintf(remover, SLOT_ROOM, L"%ls\\uninstall.exe", root);
    swprintf(state, SLOT_ROOM, L"%ls\\Monacula", local);
    swprintf(shortcut, SLOT_ROOM, L"%ls\\Monacula.lnk", menu);
    HANDLE f = CreateFileW(self, GENERIC_READ, FILE_SHARE_READ, NULL, OPEN_EXISTING, 0, NULL);
    uint64_t mine = 0, size = f == INVALID_HANDLE_VALUE ? 0 : load_size(f, &mine);
    // Cut on the way: a download without its end must not take the app away.
    if (!size && _wcsicmp(self, remover)) return fail(L"This file is not whole. Download it again.");
    int end = size ? install(f, mine, size) : uninstall();
    CloseHandle(f);
    return end;
}
