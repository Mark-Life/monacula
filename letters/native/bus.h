// The part of libdbus that the files here use. It is loaded when somebody asks: without it nothing here works, and nothing breaks.
#pragma once
#include <stdint.h>

typedef struct BusConnection BusConnection;
typedef struct BusMessage BusMessage;
// As big as the one in dbus.h, or bigger.
typedef struct { void *room[16]; } BusIter;

#define BUS_CALLS(X) \
    X(uint32_t, threads_init_default, (void)) \
    X(BusConnection *, bus_get_private, (int kind, void *error)) \
    X(void, bus_add_match, (BusConnection *, const char *rule, void *error)) \
    X(void, connection_set_exit_on_disconnect, (BusConnection *, uint32_t)) \
    X(uint32_t, connection_get_unix_fd, (BusConnection *, int *)) \
    X(uint32_t, connection_read_write, (BusConnection *, int ms)) \
    X(BusMessage *, connection_pop_message, (BusConnection *)) \
    X(uint32_t, connection_send, (BusConnection *, BusMessage *, uint32_t *)) \
    X(void, connection_flush, (BusConnection *)) \
    X(BusMessage *, connection_send_with_reply_and_block, (BusConnection *, BusMessage *, int ms, void *error)) \
    X(BusMessage *, message_new_method_call, (const char *to, const char *path, const char *interface, const char *method)) \
    X(uint32_t, message_append_args, (BusMessage *, int first, ...)) \
    X(uint32_t, message_get_args, (BusMessage *, void *error, int first, ...)) \
    X(uint32_t, message_is_signal, (BusMessage *, const char *interface, const char *name)) \
    X(uint32_t, message_has_path, (BusMessage *, const char *path)) \
    X(const char *, message_get_sender, (BusMessage *)) \
    X(uint32_t, message_iter_init, (BusMessage *, BusIter *)) \
    X(int, message_iter_get_arg_type, (BusIter *)) \
    X(void, message_iter_get_basic, (BusIter *, void *)) \
    X(void, message_iter_recurse, (BusIter *, BusIter *in)) \
    X(uint32_t, message_iter_next, (BusIter *)) \
    X(void, message_unref, (BusMessage *))

typedef struct {
#define BUS_FIELD(give, name, takes) give (*name) takes;
    BUS_CALLS(BUS_FIELD)
} Bus;

// Null without libdbus. From any thread.
const Bus *letters_bus(void);
// A connection of its own to the bus of the session, for one thread. Null without a bus.
BusConnection *letters_session(const Bus *);
