// What `std` 0.0.28 does not ask the system.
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
#else
#include <pthread.h>
#include <stdio.h>
#include <time.h>
#include <unistd.h>

uint32_t rights_write(const uint8_t *path, size_t len) { return !len || access((const char *)path, W_OK) == 0; }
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
#include <sys/sysctl.h>
uint64_t rights_memory(void) {
    uint64_t all = 0;
    int percent = 0;
    size_t a = sizeof all, b = sizeof percent;
    if (sysctlbyname("hw.memsize", &all, &a, NULL, 0) || sysctlbyname("kern.memorystatus_level", &percent, &b, NULL, 0) || percent < 0) return 0;
    return all / 100 * (uint64_t)percent;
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
#endif
#endif
