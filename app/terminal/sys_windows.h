// It lies in `bin` below the folder of the app.
#include <fcntl.h>
#include <io.h>
#include <shellapi.h>
#include <stdlib.h>

static wchar_t app[ROOM];
static PROCESS_INFORMATION started;

static void sys_nap(void) { Sleep(5); }
static void sys_front(void) {}

static char *utf8(const wchar_t *w) {
    int n = WideCharToMultiByte(CP_UTF8, 0, w, -1, NULL, 0, NULL, NULL);
    char *s = calloc((size_t)n + 1, 1);
    if (s) WideCharToMultiByte(CP_UTF8, 0, w, -1, s, n, NULL, NULL);
    return s;
}

static char **sys_words(int *n) {
    wchar_t **w = CommandLineToArgvW(GetCommandLineW(), n);
    char **all = calloc((size_t)*n + 1, sizeof *all);
    for (int i = 0; i < *n; i++) all[i] = utf8(w[i]);
    _setmode(_fileno(stdin), _O_BINARY);
    return all;
}

static bool sys_find(void) {
    if (!IsProcessorFeaturePresent(PF_AVX2_INSTRUCTIONS_AVAILABLE)) { fail("this computer", "its processor is too old: Monacula needs AVX2, which Intel has since 2013 and AMD since 2015"); return false; }
    DWORD n = GetModuleFileNameW(NULL, app, ROOM - 32);
    for (int i = 0; i < 2 && n; i++) { wchar_t *at = wcsrchr(app, L'\\'); if (at) *at = 0; }
    wcscat(app, L"\\Monacula.exe");
    if (GetFileAttributesW(app) == INVALID_FILE_ATTRIBUTES) { fail("Monacula.exe", "it has to lie in the folder above this program. Unpack the whole folder again"); return false; }
    return true;
}

// The app has no console, so its words come through a pipe.
static int sys_run(int n, char **all) {
    (void)n, (void)all;
    const wchar_t *rest = GetCommandLineW();
    bool quoted = false;
    for (; *rest && (quoted || (*rest != L' ' && *rest != L'\t')); rest++) if (*rest == L'"') quoted = !quoted;
    static wchar_t line[32768];
    if (swprintf(line, 32768, L"\"%ls\"%ls", app, rest) < 0) return fail("the command line", "it is too long");
    HANDLE from, to;
    SECURITY_ATTRIBUTES inherit = { sizeof inherit, NULL, TRUE };
    if (!CreatePipe(&from, &to, &inherit, 0)) return fail("Monacula.exe", "no pipe");
    SetHandleInformation(from, HANDLE_FLAG_INHERIT, 0);
    STARTUPINFOW s = { .cb = sizeof s, .dwFlags = STARTF_USESTDHANDLES, .hStdInput = GetStdHandle(STD_INPUT_HANDLE), .hStdOutput = to, .hStdError = to };
    PROCESS_INFORMATION p;
    if (!CreateProcessW(app, line, NULL, NULL, TRUE, 0, NULL, NULL, &s, &p)) return fail("Monacula.exe", "it does not start");
    CloseHandle(to);
    char b[4096];
    for (DWORD k; ReadFile(from, b, sizeof b, &k, NULL) && k;) fwrite(b, 1, k, stdout), fflush(stdout);
    DWORD end = 1;
    WaitForSingleObject(p.hProcess, INFINITE);
    GetExitCodeProcess(p.hProcess, &end);
    return (int)end;
}

// As `state_folder` in places.blood.
static const char *sys_state(void) {
    static wchar_t whole[ROOM + 16];
    const wchar_t *own = _wgetenv(L"MONACULA_STATE"), *local = _wgetenv(L"LOCALAPPDATA");
    if (own && *own) { GetFullPathNameW(own, ROOM, whole, NULL); SetEnvironmentVariableW(L"MONACULA_STATE", whole); }
    else if (local && *local) swprintf(whole, ROOM + 16, L"%ls\\Monacula", local);
    else return NULL;
    return utf8(whole);
}

static const char *sys_whole(const char *name, char *out, size_t room) {
    static wchar_t w[ROOM], full[ROOM], bare[ROOM];
    if (!MultiByteToWideChar(CP_UTF8, 0, name, -1, w, ROOM)) return "this name is too long";
    DWORD n = GetFullPathNameW(w, ROOM, full, NULL);
    if (!n || n >= ROOM) return "this is no name of a file";
    wcscpy(bare, full);
    for (int i = 0; i < 2; i++) {
        wchar_t *at = wcsrchr(bare, L':');
        if (at && at > bare + 1 && at[1] && wcsspn(at + 1, L"0123456789") == wcslen(at + 1)) *at = 0;
    }
    DWORD a = GetFileAttributesW(bare);
    if (a == INVALID_FILE_ATTRIBUTES) return "there is no such file";
    if (a & FILE_ATTRIBUTE_DIRECTORY) return "this is a folder";
    return WideCharToMultiByte(CP_UTF8, 0, full, -1, out, (int)room, NULL, NULL) ? NULL : "this name is too long";
}

static void sys_start(void) {
    static wchar_t line[ROOM + 16];
    swprintf(line, ROOM + 16, L"\"%ls\" --door", app);
    STARTUPINFOW s = { .cb = sizeof s };
    if (CreateProcessW(app, line, NULL, NULL, FALSE, DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP, NULL, NULL, &s, &started)) AllowSetForegroundWindow(started.dwProcessId);
}

static int sys_failed(void) {
    DWORD end = 0;
    if (!started.hProcess) { fail("Monacula.exe", "it does not start"); return 1; }
    // Another one was a moment faster. It takes the files.
    if (WaitForSingleObject(started.hProcess, 0) != WAIT_OBJECT_0 || !GetExitCodeProcess(started.hProcess, &end) || end == 0) return 0;
    if (end == LINE_NO_DOOR) return LINE_NO_DOOR;
    fprintf(stderr, "monacula: Monacula.exe has ended with %lu\n", end);
    return 1;
}
