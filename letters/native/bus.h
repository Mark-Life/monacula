// The part of libdbus that the files here use. It is loaded when somebody asks: without it nothing here works, and nothing breaks.
#pragma once
#include <stdint.h>

typedef struct BusConnection BusConnection;
typedef struct BusMessage BusMessage;
// As big as the one in dbus.h, or bigger.
typedef struct { void *room[16]; } BusIter;

enum { ARRAY = 'a', ENTRY = 'e', STRUCT = 'r', VARIANT = 'v', STRING = 's', PATH = 'o', UINT = 'u', INT = 'i', SHORT = 'n', DOUBLE = 'd', BOOL = 'b', END = 0, CALL = 1, ANSWER = 2 };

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
    X(uint32_t, bus_register, (BusConnection *, void *error)) \
    X(const char *, bus_get_unique_name, (BusConnection *)) \
    X(BusConnection *, connection_open_private, (const char *address, void *error)) \
    X(int, connection_get_dispatch_status, (BusConnection *)) \
    X(void, connection_close, (BusConnection *)) \
    X(void, connection_unref, (BusConnection *)) \
    X(BusMessage *, message_new_method_return, (BusMessage *)) \
    X(BusMessage *, message_new_error, (BusMessage *, const char *name, const char *words)) \
    X(BusMessage *, message_new_signal, (const char *path, const char *interface, const char *name)) \
    X(int, message_get_type, (BusMessage *)) \
    X(const char *, message_get_path, (BusMessage *)) \
    X(const char *, message_get_interface, (BusMessage *)) \
    X(const char *, message_get_member, (BusMessage *)) \
    X(uint32_t, message_get_no_reply, (BusMessage *)) \
    X(void, message_iter_init_append, (BusMessage *, BusIter *)) \
    X(uint32_t, message_iter_append_basic, (BusIter *, int kind, const void *)) \
    X(uint32_t, message_iter_open_container, (BusIter *, int kind, const char *holds, BusIter *in)) \
    X(uint32_t, message_iter_close_container, (BusIter *, BusIter *in)) \
    X(void, message_set_auto_start, (BusMessage *, uint32_t)) \
    X(uint32_t, message_get_reply_serial, (BusMessage *)) \
    X(void, message_unref, (BusMessage *))

typedef struct {
#define BUS_FIELD(give, name, takes) give (*name) takes;
    BUS_CALLS(BUS_FIELD)
} Bus;

// Null without libdbus. From any thread.
const Bus *letters_bus(void);
// A connection of its own to the bus of the session, for one thread. Null without a bus.
BusConnection *letters_session(const Bus *);
