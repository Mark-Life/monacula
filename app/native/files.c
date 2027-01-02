// Linux and Windows name files on the command line. Here are those dropped on a window, and the bell for the loop.
#include <stddef.h>
#include <stdint.h>
#include <string.h>

int32_t files_start(void) { return 0; }

#ifdef _WIN32
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <shellapi.h>

void blood_win_wake_ui(void);

static DWORD loop;
static HDROP dropped[64];
static UINT count, at;

// Before all else, also before the code of Blood, which needs AVX2.
__attribute__((constructor)) static void check(void) {
    loop = GetCurrentThreadId();
    if (IsProcessorFeaturePresent(PF_AVX2_INSTRUCTIONS_AVAILABLE)) return;
    MessageBoxW(NULL, L"The processor of this computer is too old: Monacula needs AVX2, which Intel has since 2013 and AMD since 2015.", L"Monacula", MB_ICONERROR);
    ExitProcess(1);
}

// From any thread.
void files_wake(void) { blood_win_wake_ui(); PostThreadMessageW(loop, WM_NULL, 0, 0); }

uint64_t files_next(uint8_t *into, size_t room) {
    static wchar_t w[32768];
    while (count) {
        UINT n = DragQueryFileW(dropped[0], at++, w, 32768);
        if (!n) { DragFinish(dropped[0]); memmove(dropped, dropped + 1, --count * sizeof *dropped); at = 0; continue; }
        int k = WideCharToMultiByte(CP_UTF8, 0, w, (int)n, (char *)into, (int)room, NULL, NULL);
        if (k > 0) return (uint64_t)k + 1;
    }
    return 0;
}

static WNDPROC before;
static LRESULT CALLBACK with_drops(HWND h, UINT m, WPARAM w, LPARAM l) {
    if (m != WM_DROPFILES) return CallWindowProcW(before, h, m, w, l);
    if (count < 64) dropped[count++] = (HDROP)w; else DragFinish((HDROP)w);
    SetForegroundWindow(h);
    files_wake();
    return 0;
}

void *blood_win_hwnd_for_host(uint64_t host);
void dress_window(uint64_t host, const uint8_t *path, size_t n, uint64_t changed) {
    (void)path, (void)n, (void)changed;
    HWND h = blood_win_hwnd_for_host(host);
    WNDPROC now = h ? (WNDPROC)GetWindowLongPtrW(h, GWLP_WNDPROC) : NULL;
    if (!now || now == with_drops) return;
    before = now;
    SetWindowLongPtrW(h, GWLP_WNDPROC, (LONG_PTR)with_drops);
    DragAcceptFiles(h, TRUE);
}

void dress_front(uint64_t host, const uint8_t *title, size_t n) { (void)host, (void)title, (void)n; }
uint64_t dress_ctrl(void) { return GetAsyncKeyState(VK_CONTROL) & 0x8000 ? 1 : 0; }

uint64_t dress_program(uint8_t *into, size_t room) {
    static wchar_t w[32768];
    DWORD n = GetModuleFileNameW(NULL, w, 32768);
    return (uint64_t)WideCharToMultiByte(CP_UTF8, 0, w, (int)n, (char *)into, (int)room, NULL, NULL);
}

void dress_tell(const uint8_t *words, size_t n) {
    HANDLE err = GetStdHandle(STD_ERROR_HANDLE);
    wchar_t w[2048];
    int k = MultiByteToWideChar(CP_UTF8, 0, (const char *)words, (int)n, w, 2047);
    w[k] = 0;
    if (!err || err == INVALID_HANDLE_VALUE) MessageBoxW(NULL, w, L"Monacula", MB_ICONERROR | MB_SETFOREGROUND);
}
#else
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>

void blood_linux_wake_ui(void);
void idle_wake(void);

void files_wake(void) { blood_linux_wake_ui(); idle_wake(); }
uint64_t linux_dropped(uint8_t *into, size_t room);
uint64_t files_next(uint8_t *into, size_t room) { return linux_dropped(into, room); }
void dress_window(uint64_t host, const uint8_t *path, size_t n, uint64_t changed) { (void)host, (void)path, (void)n, (void)changed; }
void dress_tell(const uint8_t *words, size_t n) { (void)words, (void)n; }

uint64_t dress_program(uint8_t *into, size_t room) {
    ssize_t n = readlink("/proc/self/exe", (char *)into, room);
    return n > 0 ? (uint64_t)n : 0;
}

#if __has_include(<xcb/xcb.h>)
#include <xcb/xcb.h>
static xcb_atom_t atom(xcb_connection_t *c, const char *name) {
    xcb_intern_atom_reply_t *r = xcb_intern_atom_reply(c, xcb_intern_atom(c, 0, (uint16_t)strlen(name), name), NULL);
    xcb_atom_t a = r ? r->atom : XCB_ATOM_NONE;
    free(r);
    return a;
}

uint64_t blood_ui_set_title(uint64_t host, const uint8_t *title, uint64_t n);

static xcb_window_t named(xcb_connection_t *c, xcb_window_t root, const char *title) {
    xcb_window_t found = 0;
    xcb_atom_t name = atom(c, "_NET_WM_NAME");
    xcb_get_property_reply_t *all = xcb_get_property_reply(c, xcb_get_property(c, 0, root, atom(c, "_NET_CLIENT_LIST"), XCB_ATOM_WINDOW, 0, 4096), NULL);
    for (int i = 0; all && !found && i < xcb_get_property_value_length(all) / 4; i++) {
        xcb_window_t w = ((xcb_window_t *)xcb_get_property_value(all))[i];
        xcb_get_property_reply_t *t = xcb_get_property_reply(c, xcb_get_property(c, 0, w, name, XCB_ATOM_ANY, 0, 32), NULL);
        size_t n = t ? (size_t)xcb_get_property_value_length(t) : 0;
        if (n == strlen(title) && !memcmp(xcb_get_property_value(t), title, n)) found = w;
        free(t);
    }
    free(all);
    return found;
}

// A window that is there already comes to the front. `ui` 0.0.28 cannot do that under X11, and nobody can under Wayland.
// Nor does it say which window of X11 is `host`, and two files can have one title. So for a moment the title is one that no other window has.
void dress_front(uint64_t host, const uint8_t *title, size_t n) {
    if (getenv("WAYLAND_DISPLAY") || !getenv("DISPLAY")) return;
    xcb_connection_t *c = xcb_connect(NULL, NULL);
    if (!xcb_connection_has_error(c)) {
        char mark[64];
        snprintf(mark, sizeof mark, "Monacula %d %llu", getpid(), (unsigned long long)host);
        xcb_window_t root = xcb_setup_roots_iterator(xcb_get_setup(c)).data->root, found = 0;
        blood_ui_set_title(host, (const uint8_t *)mark, strlen(mark));
        // It goes over the line of `ui`, so it may come a moment later than the question.
        for (int i = 0; i < 100 && !(found = named(c, root, mark)); i++) usleep(1000);
        blood_ui_set_title(host, title, n);
        if (found) {
            // As a pager says it: else a window manager may think that the app wants to steal the keys.
            xcb_client_message_event_t e = { .response_type = XCB_CLIENT_MESSAGE, .format = 32, .window = found, .type = atom(c, "_NET_ACTIVE_WINDOW"), .data.data32 = { 2, XCB_CURRENT_TIME } };
            xcb_send_event(c, 0, root, XCB_EVENT_MASK_SUBSTRUCTURE_NOTIFY | XCB_EVENT_MASK_SUBSTRUCTURE_REDIRECT, (const char *)&e);
            free(xcb_get_input_focus_reply(c, xcb_get_input_focus(c), NULL));
        }
    }
    xcb_disconnect(c);
}

// Nobody can ask that under Wayland.
uint64_t dress_ctrl(void) {
    static xcb_connection_t *c;
    if (getenv("WAYLAND_DISPLAY") || !getenv("DISPLAY")) return 2;
    if (!c) c = xcb_connect(NULL, NULL);
    if (xcb_connection_has_error(c)) return 2;
    xcb_query_pointer_reply_t *r = xcb_query_pointer_reply(c, xcb_query_pointer(c, xcb_setup_roots_iterator(xcb_get_setup(c)).data->root), NULL);
    uint64_t held = r ? (r->mask & XCB_MOD_MASK_CONTROL ? 1 : 0) : 2;
    free(r);
    return held;
}
#else
void dress_front(uint64_t host, const uint8_t *title, size_t n) { (void)host, (void)title, (void)n; }
uint64_t dress_ctrl(void) { return 2; }
#endif
#endif
