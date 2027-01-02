// What the files here share. They are one unit, reader.c, so that no name of theirs meets another one in the program.
// All but the thread in link.c runs on the thread of the windows.
#pragma once
#include "../bus.h"
#include <stdbool.h>
#include <stddef.h>

// As `Role` and `A11yNode` of `ui`.
enum { GROUP, GRID, SCROLL, LIST, LIST_ITEM, HEADING, LABEL, BUTTON, FIELD, SWITCH, DIALOG, EMBED, RADIO, IMAGE };
typedef struct {
    uint64_t id, parent;
    float x, y, w, h; // from the corner of the parent, in points
    uint32_t label_at, label_len, value_at, value_len, pos_in_set, set_size;
    uint8_t role, flags;
    uint16_t reserved;
    uint32_t pad;
} UiNode;

typedef struct {
    uint64_t id, parent; // parent 0: the window
    float x, y, w, h;    // from the corner of the window, in points
    uint8_t role, flags;
    char *name, *value;
} Node;

// A text that the app reads to us: the text field `node`, or what else has the caret. Another text in the same field has another `age`, and so another path: readers keep what a path was.
typedef struct { uint64_t node, turn, age; int32_t len, caret, from, to; bool edits, lines; } Doc;

enum { DOCS = 8 };
typedef struct {
    uint64_t host, turn, focus, seen, seen_focus;
    char *title;
    float w, h;
    bool active;
    int owes; // nobody knows yet that a field has the focus: so many turns are left for its text, which makes a reader say another thing
    Node *nodes;
    size_t count;
    Doc docs[DOCS];
} Win;

// Where a path points: nothing, the program, a window, or a node in it.
typedef struct { Win *win; const Node *node; bool root; } Place;

// What the window gives. `wake` ends its sleep, from any thread. `where`: its corner on the screen and the pixels of a point; nothing where nobody knows, as under Wayland.
// `act` posts an event of `ui`.
typedef struct {
    void (*wake)(void);
    void (*where)(uint64_t host, float wide, float into[3]);
    uint64_t (*act)(uint64_t host, uint64_t kind, uint64_t mods, int64_t a, int64_t b);
} Hooks;

static Hooks hooks;
static const Bus *bus;
static BusConnection *line; // null until a reader is on and the bus knows us
static Win *wins;
static size_t win_count;
static uint64_t turn;

// link.c
static void send_out(BusMessage *);
static void flush(void);
static char *copied(const char *, size_t);

// tree.c
enum { NAME = 200 };
#define ROOT "/org/a11y/atspi/accessible/root"
static void path_of(char into[NAME], Place);
static Place place_of(const char *path);
static void drop_win(size_t);
static void forget_all(void);
static const Node *node_of(const Win *, uint64_t id);
static Doc *doc_of(const Win *, const Node *);
static void put_text(BusIter *, const char *);
static void put_int(BusIter *, int32_t);
static void put_ref(BusIter *, Place);
static void put_none(BusIter *);
static BusMessage *event(Place, const char *kind, const char *name, const char *detail, int32_t a, int32_t b, BusIter *);
static void tell(Place, const char *kind, const char *name, const char *detail, int32_t a, int32_t b, const char *text);

// words.c: what a node is in the words of AT-SPI.
static uint32_t role_of(Place, const char **name);
static void states_of(Place, uint32_t bits[2]);
static bool is_pressed_by(const Node *);

// answer.c
// The numbers are used in host/tell.blood too.
enum { READ = 1, AROUND, EXTENT, UNDER, GO };
typedef struct { int64_t kind, a, b, c; double x, y; } Question;
// True when the app has to answer: then `q` says what, and `reply` waits for it.
static bool answer(BusMessage *, Question *q);
static void answer_text(BusMessage *, int32_t from, int32_t to, const float box[4], const char *text);
static void refuse(BusMessage *);
