// What setup.c needs of Windows: questions, folders, a shortcut, other programs.
#pragma once
#define COBJMACROS
#include <commctrl.h>
#include <shlobj.h>
#include <shellapi.h>
#include <stdarg.h>
#include <stdint.h>
#include <stdio.h>
#include <tlhelp32.h>

static int question(const wchar_t *title, const wchar_t *words, const wchar_t *icon, const TASKDIALOG_BUTTON *buttons, UINT n, int first) {
    int picked = 0;
    TASKDIALOGCONFIG c = { .cbSize = sizeof c, .dwFlags = TDF_ALLOW_DIALOG_CANCELLATION | TDF_SIZE_TO_CONTENT, .pszWindowTitle = L"Monacula", .pszMainIcon = icon, .pszMainInstruction = title, .pszContent = words, .cButtons = n, .pButtons = buttons, .nDefaultButton = first };
    return TaskDialogIndirect(&c, &picked, NULL, NULL) == S_OK ? picked : 0;
}
static void tell(const wchar_t *title, const wchar_t *words, const wchar_t *icon) { question(title, words, icon, (TASKDIALOG_BUTTON[]) { { IDCANCEL, L"OK" } }, 1, IDCANCEL); }
static bool ask(const wchar_t *title, const wchar_t *words, const wchar_t *yes) { return question(title, words, NULL, (TASKDIALOG_BUTTON[]) { { IDOK, yes }, { IDCANCEL, L"Cancel" } }, 2, IDOK) == IDOK; }
static bool ask_no(const wchar_t *title, const wchar_t *words, const wchar_t *yes, const wchar_t *no) { return question(title, words, NULL, (TASKDIALOG_BUTTON[]) { { IDOK, yes }, { IDCANCEL, no } }, 2, IDCANCEL) == IDOK; }

static bool known(const KNOWNFOLDERID *id, wchar_t *out) {
    wchar_t *s = NULL;
    bool ok = SHGetKnownFolderPath(id, 0, NULL, &s) == S_OK && wcslen(s) < MAX_PATH;
    if (ok) wcscpy(out, s);
    CoTaskMemFree(s);
    return ok;
}

static bool make_folders(const wchar_t *path) { int e = SHCreateDirectoryExW(NULL, path, NULL); return e == ERROR_SUCCESS || e == ERROR_ALREADY_EXISTS || e == ERROR_FILE_EXISTS; }

// Calls `each` for all that lies in a folder. A link is an entry like any other, and is not followed.
typedef bool Each(const wchar_t *path, const WIN32_FIND_DATAW *d, void *more);
static bool walk(const wchar_t *folder, Each *each, void *more) {
    wchar_t *path = malloc(32768 * sizeof *path);
    if (!path) return false;
    WIN32_FIND_DATAW d;
    swprintf(path, 32768, L"%ls\\*", folder);
    HANDLE h = FindFirstFileW(path, &d);
    bool ok = true;
    if (h != INVALID_HANDLE_VALUE) {
        do {
            if (!wcscmp(d.cFileName, L".") || !wcscmp(d.cFileName, L"..")) continue;
            swprintf(path, 32768, L"%ls\\%ls", folder, d.cFileName);
            ok = each(path, &d, more) && ok;
        } while (FindNextFileW(h, &d));
        FindClose(h);
    }
    free(path);
    return ok;
}
static bool is_folder(const WIN32_FIND_DATAW *d) { return (d->dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) && !(d->dwFileAttributes & FILE_ATTRIBUTE_REPARSE_POINT); }

static bool remove_tree(const wchar_t *path);
static bool remove_one(const wchar_t *path, const WIN32_FIND_DATAW *d, void *more) {
    (void)more;
    if (is_folder(d)) return remove_tree(path);
    if (d->dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) return RemoveDirectoryW(path);
    SetFileAttributesW(path, FILE_ATTRIBUTE_NORMAL);
    return DeleteFileW(path);
}
// True when it is not there any more.
static bool remove_tree(const wchar_t *path) {
    DWORD a = GetFileAttributesW(path);
    if (a == INVALID_FILE_ATTRIBUTES) return true;
    if (a & FILE_ATTRIBUTE_REPARSE_POINT) return RemoveDirectoryW(path);
    // A virus scanner can hold a file for a moment.
    for (int i = 0; i < 20; i++) { walk(path, remove_one, NULL); if (RemoveDirectoryW(path)) return true; Sleep(100); }
    return false;
}

static bool add_size(const wchar_t *path, const WIN32_FIND_DATAW *d, void *sum) {
    if (is_folder(d)) return walk(path, add_size, sum);
    *(uint64_t *)sum += (uint64_t)d->nFileSizeHigh << 32 | d->nFileSizeLow;
    return true;
}
static uint64_t tree_size(const wchar_t *path) { uint64_t n = 0; walk(path, add_size, &n); return n; }

// Where a link to a folder leads.
static void real_path(const wchar_t *link, wchar_t *out) {
    HANDLE h = CreateFileW(link, 0, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, NULL, OPEN_EXISTING, FILE_FLAG_BACKUP_SEMANTICS, NULL);
    if (h == INVALID_HANDLE_VALUE) return;
    DWORD n = GetFinalPathNameByHandleW(h, out, SLOT_ROOM, 0);
    if (!n || n >= SLOT_ROOM) *out = 0;
    CloseHandle(h);
}

static bool begin(wchar_t *line, PROCESS_INFORMATION *p) { STARTUPINFOW s = { .cb = sizeof s }; return CreateProcessW(NULL, line, NULL, NULL, FALSE, CREATE_NO_WINDOW, NULL, NULL, &s, p); }
static bool start(wchar_t *line) { PROCESS_INFORMATION p; if (!begin(line, &p)) return false; CloseHandle(p.hThread); CloseHandle(p.hProcess); return true; }
// Its end, or 1.
static DWORD run(wchar_t *line) {
    PROCESS_INFORMATION p;
    DWORD end = 1;
    if (!begin(line, &p)) return end;
    WaitForSingleObject(p.hProcess, INFINITE);
    GetExitCodeProcess(p.hProcess, &end);
    CloseHandle(p.hThread);
    CloseHandle(p.hProcess);
    return end;
}

// Does a program out of `a`, `b` or `current` run?
static bool runs_from(const wchar_t *root) {
    bool found = false;
    HANDLE all = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
    PROCESSENTRY32W e = { .dwSize = sizeof e };
    size_t n = wcslen(root);
    for (BOOL more = Process32FirstW(all, &e); more && !found; more = Process32NextW(all, &e)) {
        if (_wcsicmp(e.szExeFile, L"Monacula.exe")) continue;
        HANDLE p = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, e.th32ProcessID);
        wchar_t path[SLOT_ROOM];
        DWORD room = SLOT_ROOM;
        found = p && QueryFullProcessImageNameW(p, 0, path, &room) && room > n && !_wcsnicmp(path, root, n) && path[n] == L'\\';
        if (p) CloseHandle(p);
    }
    CloseHandle(all);
    return found;
}

static bool make_shortcut(const wchar_t *at, const wchar_t *program, const wchar_t *folder) {
    IShellLinkW *link = NULL;
    IPersistFile *file = NULL;
    bool ok = SUCCEEDED(CoInitializeEx(NULL, COINIT_APARTMENTTHREADED)) && SUCCEEDED(CoCreateInstance(&CLSID_ShellLink, NULL, CLSCTX_INPROC_SERVER, &IID_IShellLinkW, (void **)&link));
    ok = ok && SUCCEEDED(IShellLinkW_SetPath(link, program)) && SUCCEEDED(IShellLinkW_SetWorkingDirectory(link, folder)) && SUCCEEDED(IShellLinkW_QueryInterface(link, &IID_IPersistFile, (void **)&file)) && SUCCEEDED(IPersistFile_Save(file, at, TRUE));
    if (file) IPersistFile_Release(file);
    if (link) IShellLinkW_Release(link);
    return ok;
}

static bool set_text(HKEY k, const wchar_t *name, const wchar_t *form, ...) {
    wchar_t s[2 * SLOT_ROOM];
    va_list v;
    va_start(v, form);
    int n = vswprintf(s, 2 * SLOT_ROOM, form, v);
    va_end(v);
    return n > 0 && !RegSetValueExW(k, name, 0, REG_SZ, (const BYTE *)s, (DWORD)(n + 1) * sizeof *s);
}
