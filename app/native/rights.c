// What `std` 0.0.28 does not ask the system.
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <stdlib.h>

#ifdef _WIN32
#define WIN32_LEAN_AND_MEAN
#include <windows.h>

// `path` is UTF-8 and ends with a zero.
uint32_t rights_write(const uint8_t *path, size_t len) {
    wchar_t wide[32768];
    if (!len || !MultiByteToWideChar(CP_UTF8, 0, (const char *)path, (int)len, wide, 32768)) return 1;
    DWORD a = GetFileAttributesW(wide);
    return a == INVALID_FILE_ATTRIBUTES || !(a & FILE_ATTRIBUTE_READONLY);
}
static DWORD WINAPI end(void *ms) { Sleep((DWORD)(uintptr_t)ms); ExitProcess(0); }
void rights_leave(uint64_t ms) { HANDLE t = CreateThread(NULL, 0, end, (void *)(uintptr_t)ms, 0, NULL); if (t) CloseHandle(t); }
uint64_t rights_memory(void) {
    MEMORYSTATUSEX m = { .dwLength = sizeof m };
    return GlobalMemoryStatusEx(&m) ? m.ullAvailPageFile : 0;
}
// Who may write beside an installed app may change the app too, so its owner is not asked for.
uint32_t rights_owns(const uint8_t *path, size_t len) {
    wchar_t wide[32768];
    if (!len || !MultiByteToWideChar(CP_UTF8, 0, (const char *)path, (int)len, wide, 32768)) return 0;
    DWORD a = GetFileAttributesW(wide);
    return a != INVALID_FILE_ATTRIBUTES && (a & FILE_ATTRIBUTE_DIRECTORY) && !(a & FILE_ATTRIBUTE_REPARSE_POINT);
}
uint64_t rights_began(uint64_t pid) {
    HANDLE p = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, (DWORD)pid);
    FILETIME began, ended, kernel, user;
    bool ok = p && GetProcessTimes(p, &began, &ended, &kernel, &user);
    if (p) CloseHandle(p);
    return ok ? (uint64_t)began.dwHighDateTime << 32 | began.dwLowDateTime : 0;
}
#else
#include <pthread.h>
#include <stdio.h>
#include <string.h>
#include <sys/stat.h>
#include <time.h>
#include <unistd.h>

uint32_t rights_write(const uint8_t *path, size_t len) { return !len || access((const char *)path, W_OK) == 0; }
uint32_t rights_owns(const uint8_t *path, size_t len) {
    struct stat s;
    return len && !lstat((const char *)path, &s) && S_ISDIR(s.st_mode) && s.st_uid == geteuid() && !(s.st_mode & (S_IWGRP | S_IWOTH));
}
static void *end(void *ms) {
    uint64_t n = (uint64_t)(uintptr_t)ms;
    nanosleep(&(struct timespec){ .tv_sec = (time_t)(n / 1000), .tv_nsec = (long)(n % 1000) * 1000000 }, NULL);
    _exit(0);
}
void rights_leave(uint64_t ms) {
    pthread_t t;
    if (!pthread_create(&t, NULL, end, (void *)(uintptr_t)ms)) pthread_detach(t);
}

// 0: not known.
#ifdef __APPLE__
#include <libproc.h>
#include <sys/sysctl.h>
uint64_t rights_memory(void) {
    uint64_t all = 0;
    int percent = 0;
    size_t a = sizeof all, b = sizeof percent;
    if (sysctlbyname("hw.memsize", &all, &a, NULL, 0) || sysctlbyname("kern.memorystatus_level", &percent, &b, NULL, 0) || percent < 0) return 0;
    return all / 100 * (uint64_t)percent;
}
uint64_t rights_began(uint64_t pid) {
    struct proc_bsdinfo p;
    return proc_pidinfo((int)pid, PROC_PIDTBSDINFO, 0, &p, sizeof p) == (int)sizeof p ? p.pbi_start_tvsec * 1000000 + p.pbi_start_tvusec : 0;
}
#else
uint64_t rights_memory(void) {
    FILE *f = fopen("/proc/meminfo", "re");
    if (!f) return 0;
    char line[128];
    unsigned long long n, sum = 0;
    while (fgets(line, sizeof line, f)) if (sscanf(line, "MemAvailable: %llu", &n) == 1 || sscanf(line, "SwapFree: %llu", &n) == 1) sum += n;
    fclose(f);
    return sum * 1024;
}
// The 22nd word of `stat`. The second one is the name of the program, in brackets, and may have any signs in it.
uint64_t rights_began(uint64_t pid) {
    char path[48], line[1024];
    snprintf(path, sizeof path, "/proc/%llu/stat", (unsigned long long)pid);
    FILE *f = fopen(path, "re");
    if (!f) return 0;
    line[fread(line, 1, sizeof line - 1, f)] = 0;
    fclose(f);
    const char *at = strrchr(line, ')');
    for (int i = 2; at && i < 22; i++) at = strchr(at + 1, ' ');
    return at ? strtoull(at, NULL, 10) : 0;
}
#endif
#endif
