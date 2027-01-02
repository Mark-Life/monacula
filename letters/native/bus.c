#include "bus.h"
#include <dlfcn.h>
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>

static Bus bus;
static int found;

static void load(void) {
    void *lib = dlopen("libdbus-1.so.3", RTLD_NOW | RTLD_LOCAL);
    if (!lib) return;
#define BUS_FIND(give, name, takes) if (!(bus.name = (give (*) takes)dlsym(lib, "dbus_" #name))) return;
    BUS_CALLS(BUS_FIND)
    found = bus.threads_init_default() != 0;
}

const Bus *letters_bus(void) {
    static pthread_once_t once = PTHREAD_ONCE_INIT;
    pthread_once(&once, load);
    return found ? &bus : NULL;
}

BusConnection *letters_session(const Bus *b) {
    // Without one libdbus would start a bus.
    const char *run = getenv("XDG_RUNTIME_DIR");
    char path[200];
    if (!getenv("DBUS_SESSION_BUS_ADDRESS") && (!run || snprintf(path, sizeof path, "%s/bus", run) >= (int)sizeof path || access(path, F_OK))) return NULL;
    BusConnection *c = b->bus_get_private(0, NULL);
    if (c) b->connection_set_exit_on_disconnect(c, 0);
    return c;
}
