// The dialogs of a Linux desktop for a path: org.freedesktop.portal.FileChooser. Each runs on a thread of its own, so the windows go on.
// libdbus is loaded when somebody asks. Without it, or without a portal, the app shows a box with a field.
#include <dlfcn.h>
#include <pthread.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

void files_wake(void);

// What dbus.h says. The real ones are smaller.
typedef struct { void *room[16]; } Iter;
typedef struct Bus Bus;
typedef struct Message Message;
#define CALLS(X) \
    X(Bus *, bus_get_private, (int kind, void *error)) \
    X(const char *, bus_get_unique_name, (Bus *)) \
    X(void, bus_add_match, (Bus *, const char *rule, void *error)) \
    X(void, connection_set_exit_on_disconnect, (Bus *, uint32_t)) \
    X(Message *, connection_send_with_reply_and_block, (Bus *, Message *, int ms, void *error)) \
    X(uint32_t, connection_send, (Bus *, Message *, uint32_t *)) \
    X(uint32_t, connection_read_write, (Bus *, int ms)) \
    X(Message *, connection_pop_message, (Bus *)) \
    X(void, connection_flush, (Bus *)) \
    X(void, connection_close, (Bus *)) \
    X(void, connection_unref, (Bus *)) \
    X(Message *, message_new_method_call, (const char *to, const char *path, const char *interface, const char *method)) \
    X(void, message_unref, (Message *)) \
    X(uint32_t, message_is_signal, (Message *, const char *interface, const char *name)) \
    X(uint32_t, message_has_path, (Message *, const char *path)) \
    X(void, message_iter_init_append, (Message *, Iter *)) \
    X(uint32_t, message_iter_append_basic, (Iter *, int type, const void *)) \
    X(uint32_t, message_iter_open_container, (Iter *, int type, const char *of, Iter *in)) \
    X(uint32_t, message_iter_close_container, (Iter *, Iter *in)) \
    X(uint32_t, message_iter_init, (Message *, Iter *)) \
    X(int, message_iter_get_arg_type, (Iter *)) \
    X(void, message_iter_get_basic, (Iter *, void *)) \
    X(void, message_iter_recurse, (Iter *, Iter *in)) \
    X(uint32_t, message_iter_next, (Iter *)) \
    X(uint32_t, threads_init_default, (void))
#define DECLARE(give, name, takes) static give (*name) takes;
CALLS(DECLARE)

#define NONE UINT64_MAX

typedef struct { uint64_t turn; int save; char folder[4096], name[1024]; } Ask;
static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static uint64_t turn, answer; // 0: not yet. NONE: there is no portal. Else 1 and the length of `paths`.
static char *paths;

static int load(void) {
    static int state;
    if (state) return state > 0;
    void *lib = dlopen("libdbus-1.so.3", RTLD_NOW | RTLD_LOCAL);
    state = lib ? 1 : -1;
#define FIND(give, name, takes) if (lib && !(name = (give (*) takes)dlsym(lib, "dbus_" #name))) state = -1;
    CALLS(FIND)
    if (state > 0) threads_init_default();
    return state > 0;
}

static void put_text(Iter *to, const char *key, const char *value) {
    Iter pair, any;
    message_iter_open_container(to, 'e', NULL, &pair);
    message_iter_append_basic(&pair, 's', &key);
    message_iter_open_container(&pair, 'v', "s", &any);
    message_iter_append_basic(&any, 's', &value);
    message_iter_close_container(&pair, &any);
    message_iter_close_container(to, &pair);
}
static void put_yes(Iter *to, const char *key) {
    Iter pair, any;
    uint32_t yes = 1;
    message_iter_open_container(to, 'e', NULL, &pair);
    message_iter_append_basic(&pair, 's', &key);
    message_iter_open_container(&pair, 'v', "b", &any);
    message_iter_append_basic(&any, 'b', &yes);
    message_iter_close_container(&pair, &any);
    message_iter_close_container(to, &pair);
}
// A path is bytes with a zero behind them.
static void put_path(Iter *to, const char *key, const char *path) {
    Iter pair, any, bytes;
    message_iter_open_container(to, 'e', NULL, &pair);
    message_iter_append_basic(&pair, 's', &key);
    message_iter_open_container(&pair, 'v', "ay", &any);
    message_iter_open_container(&any, 'a', "y", &bytes);
    for (size_t i = 0; i <= strlen(path); i++) message_iter_append_basic(&bytes, 'y', &path[i]);
    message_iter_close_container(&any, &bytes);
    message_iter_close_container(&pair, &any);
    message_iter_close_container(to, &pair);
}

static int hex(char c) { return c >= '0' && c <= '9' ? c - '0' : c >= 'a' && c <= 'f' ? c - 'a' + 10 : c >= 'A' && c <= 'F' ? c - 'A' + 10 : -1; }

// "file:///a%20b" as a path with a zero behind it.
static size_t path_of(const char *uri, char *out) {
    if (strncmp(uri, "file://", 7)) return 0;
    const char *s = strchr(uri + 7, '/');
    size_t n = 0;
    for (; s && *s; s++) {
        int a = *s == '%' ? hex(s[1]) : -1, b = a >= 0 ? hex(s[2]) : -1;
        out[n++] = b >= 0 ? (char)(16 * a + b) : *s;
        if (b >= 0) s += 2;
    }
    if (n) out[n++] = 0;
    return n;
}

// The answer of the user: a number, 0 for yes, and among others the paths.
static uint64_t read_answer(Message *m, char **out) {
    Iter all, list, pair, any, uris;
    uint32_t code = 1;
    size_t n = 0;
    if (!message_iter_init(m, &all) || message_iter_get_arg_type(&all) != 'u') return 1;
    message_iter_get_basic(&all, &code);
    if (code || !message_iter_next(&all) || message_iter_get_arg_type(&all) != 'a') return 1;
    for (message_iter_recurse(&all, &list); message_iter_get_arg_type(&list) == 'e'; message_iter_next(&list)) {
        const char *key = "", *uri = "";
        message_iter_recurse(&list, &pair);
        message_iter_get_basic(&pair, &key);
        if (strcmp(key, "uris") || !message_iter_next(&pair)) continue;
        message_iter_recurse(&pair, &any);
        if (message_iter_get_arg_type(&any) != 'a') continue;
        for (message_iter_recurse(&any, &uris); message_iter_get_arg_type(&uris) == 's'; message_iter_next(&uris)) {
            message_iter_get_basic(&uris, &uri);
            char *more = realloc(*out, n + strlen(uri) + 1);
            if (!more) break;
            *out = more;
            n += path_of(uri, more + n);
        }
    }
    return n + 1;
}

static int still(const Ask *a) { pthread_mutex_lock(&lock); int yes = a->turn == turn; pthread_mutex_unlock(&lock); return yes; }

static uint64_t ask(const Ask *a, char **out) {
    Bus *bus = bus_get_private(0, NULL);
    if (!bus) return NONE;
    connection_set_exit_on_disconnect(bus, 0);
    char token[64], sender[128], path[256], rule[400];
    const char *name = bus_get_unique_name(bus), *at = path, *parent = "", *title = a->save ? "Save As" : "Open";
    snprintf(token, sizeof token, "monacula%llu", (unsigned long long)a->turn);
    snprintf(sender, sizeof sender, "%s", name && *name == ':' ? name + 1 : "");
    for (char *s = sender; *s; s++) if (*s == '.') *s = '_';
    snprintf(path, sizeof path, "/org/freedesktop/portal/desktop/request/%s/%s", sender, token);
    snprintf(rule, sizeof rule, "type='signal',interface='org.freedesktop.portal.Request',member='Response',path='%s'", at);
    bus_add_match(bus, rule, NULL);

    Message *m = message_new_method_call("org.freedesktop.portal.Desktop", "/org/freedesktop/portal/desktop", "org.freedesktop.portal.FileChooser", a->save ? "SaveFile" : "OpenFile");
    Iter all, options;
    message_iter_init_append(m, &all);
    message_iter_append_basic(&all, 's', &parent);
    message_iter_append_basic(&all, 's', &title);
    message_iter_open_container(&all, 'a', "{sv}", &options);
    put_text(&options, "handle_token", token);
    if (*a->folder) put_path(&options, "current_folder", a->folder);
    if (a->save) put_text(&options, "current_name", a->name); else put_yes(&options, "multiple");
    message_iter_close_container(&all, &options);
    Message *reply = connection_send_with_reply_and_block(bus, m, 10000, NULL);
    message_unref(m);

    uint64_t got = reply ? 0 : NONE;
    if (reply) message_unref(reply);
    while (!got && still(a)) {
        if (!connection_read_write(bus, 500)) got = 1;
        while (!got && (m = connection_pop_message(bus))) {
            if (message_is_signal(m, "org.freedesktop.portal.Request", "Response") && message_has_path(m, path)) got = read_answer(m, out);
            message_unref(m);
        }
    }
    // The user has asked again: that dialog takes the place of this one.
    if (!got && (m = message_new_method_call("org.freedesktop.portal.Desktop", path, "org.freedesktop.portal.Request", "Close"))) { connection_send(bus, m, NULL); connection_flush(bus); message_unref(m); }
    connection_close(bus);
    connection_unref(bus);
    return got;
}

static void *run(void *arg) {
    Ask *a = arg;
    char *found = NULL;
    uint64_t got = ask(a, &found);
    pthread_mutex_lock(&lock);
    if (a->turn == turn) { answer = got; free(paths); paths = found; found = NULL; }
    pthread_mutex_unlock(&lock);
    free(found);
    free(a);
    files_wake();
    return NULL;
}

static uint64_t start(int save, const uint8_t *folder, size_t n, const uint8_t *name, size_t m) {
    Ask *a = getenv("DBUS_SESSION_BUS_ADDRESS") || getenv("XDG_RUNTIME_DIR") ? calloc(1, sizeof *a) : NULL;
    if (!a || !load() || n >= sizeof a->folder || m >= sizeof a->name) { free(a); return 0; }
    a->save = save;
    memcpy(a->folder, folder, n);
    memcpy(a->name, name, m);
    pthread_mutex_lock(&lock);
    a->turn = ++turn, answer = 0;
    pthread_mutex_unlock(&lock);
    pthread_t t;
    if (pthread_create(&t, NULL, run, a)) { free(a); return 0; }
    pthread_detach(t);
    return NONE;
}

static void *show(void *address) {
    Bus *bus = bus_get_private(0, NULL);
    if (bus) {
        connection_set_exit_on_disconnect(bus, 0);
        const char *parent = "", *uri = address;
        Message *m = message_new_method_call("org.freedesktop.portal.Desktop", "/org/freedesktop/portal/desktop", "org.freedesktop.portal.OpenURI", "OpenURI");
        Iter all, options;
        message_iter_init_append(m, &all);
        message_iter_append_basic(&all, 's', &parent);
        message_iter_append_basic(&all, 's', &uri);
        message_iter_open_container(&all, 'a', "{sv}", &options);
        message_iter_close_container(&all, &options);
        Message *reply = connection_send_with_reply_and_block(bus, m, 10000, NULL);
        message_unref(m);
        if (reply) message_unref(reply);
        connection_close(bus);
        connection_unref(bus);
    }
    free(address);
    return NULL;
}

// The browser or the mail program of the desktop. 0: there is no desktop to ask. What it says later nobody hears.
uint64_t menu_site(const uint8_t *url, size_t n) {
    char *address = getenv("DBUS_SESSION_BUS_ADDRESS") || getenv("XDG_RUNTIME_DIR") ? calloc(1, n + 1) : NULL;
    pthread_t t;
    if (!address || !load() || pthread_create(&t, NULL, show, memcpy(address, url, n))) { free(address); return 0; }
    pthread_detach(t);
    return 1;
}

// The biggest number: the answer comes later, from `panels_next`.
uint64_t panels_open(uint64_t host, const uint8_t *folder, size_t n, uint8_t *into, size_t room) { (void)host, (void)into, (void)room; return start(0, folder, n, (const uint8_t *)"", 0); }
uint64_t panels_save(uint64_t host, const uint8_t *folder, size_t n, const uint8_t *name, size_t m, uint8_t *into, size_t room) { (void)host, (void)into, (void)room; return start(1, folder, n, name, m); }

// 0: the user has not answered yet. The biggest number: there is no dialog here. Else as `panels_open` elsewhere.
uint64_t panels_next(uint8_t *into, size_t room) {
    pthread_mutex_lock(&lock);
    uint64_t got = answer;
    answer = 0;
    if (got && got != NONE && got - 1 > room) got = 1;
    if (got > 1 && got != NONE) memcpy(into, paths, got - 1);
    pthread_mutex_unlock(&lock);
    return got;
}
