#include <stdint.h>
#include <stddef.h>

#ifdef _WIN32
#include <windows.h>
#include <string.h>

// With a zero at the end, as readers want it.
static HGLOBAL bytes_of(const uint8_t *p, size_t n) {
    HGLOBAL h = GlobalAlloc(GMEM_MOVEABLE | GMEM_ZEROINIT, n + 1);
    void *to = h ? GlobalLock(h) : NULL;
    if (!to) { if (h) GlobalFree(h); return NULL; }
    memcpy(to, p, n);
    GlobalUnlock(h);
    return h;
}

static HGLOBAL wide_of(const uint8_t *p, size_t n) {
    int wide = MultiByteToWideChar(CP_UTF8, 0, (const char *)p, (int)n, NULL, 0);
    HGLOBAL h = wide > 0 ? GlobalAlloc(GMEM_MOVEABLE | GMEM_ZEROINIT, ((size_t)wide + 1) * sizeof(wchar_t)) : NULL;
    wchar_t *to = h ? GlobalLock(h) : NULL;
    if (!to) { if (h) GlobalFree(h); return NULL; }
    MultiByteToWideChar(CP_UTF8, 0, (const char *)p, (int)n, to, wide);
    GlobalUnlock(h);
    return h;
}

// Windows owns what it takes.
static BOOL give(UINT format, HGLOBAL h) {
    if (!h) return FALSE;
    if (SetClipboardData(format, h)) return TRUE;
    GlobalFree(h);
    return FALSE;
}

// The owner is the window of this thread, as when `ui` copies. Another program can hold the clipboard for a moment.
static BOOL open_for(HWND window) {
    for (DWORD wait = 1; wait <= 32; wait *= 2) { if (OpenClipboard(window)) return TRUE; Sleep(wait); }
    return FALSE;
}

uint32_t rich_copy_put(const uint8_t *name, size_t name_len, const uint8_t *text, size_t text_len, const uint8_t *html, size_t html_len, const uint8_t *rtf, size_t rtf_len) {
    (void)name; (void)name_len;
    HWND window = GetActiveWindow();
    if (!window || text_len > INT32_MAX || !open_for(window)) return 0;
    BOOL ok = EmptyClipboard() && give(CF_UNICODETEXT, wide_of(text, text_len));
    if (ok && html_len) give(RegisterClipboardFormatA("HTML Format"), bytes_of(html, html_len));
    if (ok && rtf_len) give(RegisterClipboardFormatA("Rich Text Format"), bytes_of(rtf, rtf_len));
    CloseClipboard();
    return ok ? 1 : 0;
}
#else
// The program that shows the text has to own it on Linux, and that is `ui`.
uint32_t rich_copy_put(const uint8_t *name, size_t name_len, const uint8_t *text, size_t text_len, const uint8_t *html, size_t html_len, const uint8_t *rtf, size_t rtf_len) {
    (void)name; (void)name_len; (void)text; (void)text_len; (void)html; (void)html_len; (void)rtf; (void)rtf_len;
    return 0;
}
#endif
