// All of a file but its bytes, given to another file. 1: all of it is there. 0: something could not be given.
#if defined(__linux__) && !defined(_GNU_SOURCE)
#define _GNU_SOURCE
#endif
#include <stddef.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#ifdef _WIN32
#include <windows.h>
#include <aclapi.h>

static wchar_t *wide(const uint8_t *p, size_t n) {
    int len = MultiByteToWideChar(CP_UTF8, 0, (const char *)p, (int)n, NULL, 0);
    wchar_t *w = len > 0 ? calloc((size_t)len + 1, sizeof *w) : NULL;
    if (w) MultiByteToWideChar(CP_UTF8, 0, (const char *)p, (int)n, w, len);
    return w;
}

// Data beside the main data of the file, such as the mark of a download.
static int has_streams(const wchar_t *path) {
    WIN32_FIND_STREAM_DATA data;
    HANDLE h = FindFirstStreamW(path, FindStreamInfoStandard, &data, 0);
    if (h == INVALID_HANDLE_VALUE) return 0;
    int more = FindNextStreamW(h, &data);
    FindClose(h);
    return more;
}

static uint32_t give(const wchar_t *from, const wchar_t *to) {
    PACL list = NULL;
    PSECURITY_DESCRIPTOR all = NULL;
    SECURITY_DESCRIPTOR_CONTROL control = 0;
    DWORD revision, marks = GetFileAttributesW(from);
    if (marks == INVALID_FILE_ATTRIBUTES || (marks & (FILE_ATTRIBUTE_ENCRYPTED | FILE_ATTRIBUTE_COMPRESSED)) || has_streams(from)) return 0;
    if (GetNamedSecurityInfoW(from, SE_FILE_OBJECT, DACL_SECURITY_INFORMATION, NULL, NULL, &list, NULL, &all)) return 0;
    GetSecurityDescriptorControl(all, &control, &revision);
    SECURITY_INFORMATION what = DACL_SECURITY_INFORMATION | (control & SE_DACL_PROTECTED ? PROTECTED_DACL_SECURITY_INFORMATION : UNPROTECTED_DACL_SECURITY_INFORMATION);
    DWORD bad = SetNamedSecurityInfoW((wchar_t *)to, SE_FILE_OBJECT, what, NULL, NULL, list, NULL);
    LocalFree(all);
    return !bad && SetFileAttributesW(to, marks);
}

uint32_t monacula_files_copy_extras(const uint8_t *from, size_t from_len, const uint8_t *to, size_t to_len) {
    wchar_t *a = wide(from, from_len), *b = wide(to, to_len);
    uint32_t ok = a && b ? give(a, b) : 0;
    free(a);
    free(b);
    return ok;
}
#else
#include <errno.h>
#include <fcntl.h>
#include <sys/stat.h>
#include <sys/time.h>
#include <sys/xattr.h>
#include <unistd.h>

#ifdef __APPLE__
#include <copyfile.h>
#include <sys/attr.h>
#include <sys/param.h>

static uint32_t give(int from, int to, const struct stat *old) {
    // A list of rights may forbid to remove the file. A new file with that list could not be cleaned away.
    char path[MAXPATHLEN];
    if (fcntl(from, F_GETPATH, path) || access(path, _DELETE_OK)) return 0;
    if (fcopyfile(from, to, NULL, COPYFILE_METADATA)) return 0;
    // It gives the times too: the text is of now, the day of birth stays.
    struct attrlist list = {.bitmapcount = ATTR_BIT_MAP_COUNT, .commonattr = ATTR_CMN_CRTIME};
    struct timespec birth = old->st_birthtimespec;
    (void)fsetattrlist(to, &list, &birth, sizeof birth, 0);
    struct stat new;
    return !futimes(to, NULL) && !fstat(to, &new) && new.st_uid == old->st_uid && new.st_gid == old->st_gid && new.st_mode == old->st_mode && new.st_flags == old->st_flags;
}
#else
#define RIGHTS "system.posix_acl_access"

static int give_one(int from, int to, const char *name) {
    ssize_t n = fgetxattr(from, name, NULL, 0);
    if (n < 0) return 0;
    char *a = malloc((size_t)n + 1), *b = malloc((size_t)n + 1);
    int ok = a && b && fgetxattr(from, name, a, (size_t)n) == n;
    ok = ok && ((fgetxattr(to, name, b, (size_t)n) == n && !memcmp(a, b, (size_t)n)) || !fsetxattr(to, name, a, (size_t)n, 0));
    free(a);
    free(b);
    return ok;
}

static uint32_t give(int from, int to, const struct stat *old) {
    struct stat new;
    if (fstat(to, &new)) return 0;
    if ((new.st_uid != old->st_uid || new.st_gid != old->st_gid) && fchown(to, old->st_uid, old->st_gid)) return 0;
    ssize_t n = flistxattr(from, NULL, 0);
    if (n < 0 && errno != ENOTSUP) return 0;
    int ok = 1, listed = 0;
    if (n > 0) {
        char *names = malloc((size_t)n);
        ok = names && flistxattr(from, names, (size_t)n) == n;
        for (ssize_t at = 0; ok && at < n; at += (ssize_t)strlen(names + at) + 1) {
            ok = give_one(from, to, names + at);
            listed |= !strcmp(names + at, RIGHTS);
        }
        free(names);
    }
    // The folder may have given it a list that the old file did not have.
    if (ok && !listed) (void)fremovexattr(to, RIGHTS);
    return ok && !fchmod(to, old->st_mode & 07777) && !fstat(to, &new) && new.st_mode == old->st_mode;
}
#endif

static int open_at(const uint8_t *p, size_t n, int how) {
    char *path = malloc(n + 1);
    if (!path) return -1;
    memcpy(path, p, n);
    path[n] = 0;
    int fd = open(path, how | O_CLOEXEC | O_NONBLOCK);
    free(path);
    return fd;
}

uint32_t monacula_files_copy_extras(const uint8_t *from, size_t from_len, const uint8_t *to, size_t to_len) {
    int a = open_at(from, from_len, O_RDONLY), b = open_at(to, to_len, O_RDWR);
    struct stat old;
    uint32_t ok = a >= 0 && b >= 0 && !fstat(a, &old) ? give(a, b, &old) : 0;
    if (a >= 0) close(a);
    if (b >= 0) close(b);
    return ok;
}
#endif
