// A named pipe. Its first end belongs to the app that made it, and goes with its program.
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <windows.h>
#include <aclapi.h>
#include <sddl.h>
#include <wchar.h>

typedef HANDLE Line;
#define LINE_NONE NULL

static wchar_t line_at[96];

// For each folder and each desktop session one name.
static inline bool line_name(const char *folder) {
    uint64_t h = 14695981039346656037u;
    DWORD session = 0;
    wchar_t w[4096];
    int n = MultiByteToWideChar(CP_UTF8, 0, folder, -1, w, 4096);
    if (!n) return false;
    CharLowerBuffW(w, (DWORD)n);
    for (int i = 0; w[i]; i++) h = (h ^ (w[i] == L'/' ? L'\\' : w[i])) * 1099511628211u;
    ProcessIdToSessionId(GetCurrentProcessId(), &session);
    swprintf(line_at, 96, L"\\\\.\\pipe\\monacula-%lu-%016llx", session, (unsigned long long)h);
    return true;
}

static inline void line_close(Line l) { CloseHandle(l); }

static inline bool line_send(Line l, const void *p, size_t n) {
    for (const char *s = p; n;) {
        DWORD k = 0;
        if (!WriteFile(l, s, n > 1 << 20 ? 1 << 20 : (DWORD)n, &k, NULL) || !k) return false;
        s += k, n -= k;
    }
    return true;
}

static inline size_t line_read(Line l, void *p, size_t n) {
    DWORD k = 0;
    return ReadFile(l, p, n > 1 << 20 ? 1 << 20 : (DWORD)n, &k, NULL) ? k : 0;
}

typedef union { TOKEN_USER user; char room[256]; } LineUser;
static inline PSID line_me(LineUser *t) {
    HANDLE me = NULL;
    DWORD n = 0;
    bool ok = OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &me) && GetTokenInformation(me, TokenUser, t, sizeof *t, &n);
    if (me) CloseHandle(me);
    return ok ? t->user.User.Sid : NULL;
}

// Another user could have made a pipe of this name.
static inline bool line_is_ours(HANDLE l) {
    LineUser t;
    PSID owner = NULL, me = line_me(&t);
    PSECURITY_DESCRIPTOR all = NULL;
    bool yes = me && GetSecurityInfo(l, SE_KERNEL_OBJECT, OWNER_SECURITY_INFORMATION, &owner, NULL, NULL, NULL, &all) == ERROR_SUCCESS && EqualSid(owner, me);
    if (all) LocalFree(all);
    return yes;
}

static inline Line line_knock(bool *refused) {
    for (int i = 0; i < 10; i++) {
        HANDLE h = CreateFileW(line_at, GENERIC_READ | GENERIC_WRITE, 0, NULL, OPEN_EXISTING, SECURITY_SQOS_PRESENT | SECURITY_IDENTIFICATION, NULL);
        if (h != INVALID_HANDLE_VALUE) {
            ULONG app = 0;
            // The app may come to the front, as this program could.
            if (line_is_ours(h)) { if (GetNamedPipeServerProcessId(h, &app)) AllowSetForegroundWindow(app); return h; }
            CloseHandle(h);
            *refused = true;
            return LINE_NONE;
        }
        *refused = GetLastError() == ERROR_ACCESS_DENIED;
        if (GetLastError() != ERROR_PIPE_BUSY) break;
        WaitNamedPipeW(line_at, 500);
    }
    return LINE_NONE;
}

static HANDLE line_door;

// The user is named as the owner: for an administrator Windows may take the group, and `git` then sees another owner than the desktop.
static inline HANDLE line_make(DWORD first) {
    static SECURITY_ATTRIBUTES only = { sizeof only, NULL, FALSE };
    LineUser t;
    LPWSTR me = NULL;
    if (!only.lpSecurityDescriptor && line_me(&t) && ConvertSidToStringSidW(t.user.User.Sid, &me)) {
        wchar_t s[600];
        swprintf(s, 600, L"O:%lsD:P(A;;GA;;;%ls)", me, me);
        ConvertStringSecurityDescriptorToSecurityDescriptorW(s, SDDL_REVISION_1, &only.lpSecurityDescriptor, NULL);
        LocalFree(me);
    }
    if (!only.lpSecurityDescriptor) return NULL;
    HANDLE h = CreateNamedPipeW(line_at, PIPE_ACCESS_DUPLEX | first, PIPE_TYPE_BYTE | PIPE_WAIT | PIPE_REJECT_REMOTE_CLIENTS, PIPE_UNLIMITED_INSTANCES, 1 << 16, 1 << 16, 0, &only);
    return h == INVALID_HANDLE_VALUE ? NULL : h;
}

// The app only. False: another one has it.
static inline bool line_own(void) { return (line_door = line_make(FILE_FLAG_FIRST_PIPE_INSTANCE)) != NULL; }

static inline Line line_accept(void) {
    for (;;) {
        HANDLE here = line_door;
        bool came = ConnectNamedPipe(here, NULL) || GetLastError() == ERROR_PIPE_CONNECTED;
        // There is always one more end, or the name would be free.
        while (!(line_door = line_make(0))) Sleep(100);
        if (came) return here;
        CloseHandle(here);
    }
}

static inline void line_end(void) {}
