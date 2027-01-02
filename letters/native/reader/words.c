// What a node of `ui` is in the words of AT-SPI. The numbers are those of its protocol.
#include "reader.h"

enum { CHECKED = 1, EXPANDED = 2, SELECTED = 4, DISABLED = 8, SELECTABLE = 16, READ_ONLY = 32 };

static const struct { uint32_t role; const char *name; } ROLES[] = {
    [GROUP] = { 39, "panel" }, [GRID] = { 39, "panel" }, [SCROLL] = { 49, "scroll pane" }, [LIST] = { 31, "list" }, [LIST_ITEM] = { 32, "list item" }, [HEADING] = { 83, "heading" }, [LABEL] = { 29, "label" },
    [BUTTON] = { 43, "button" }, [FIELD] = { 79, "entry" }, [SWITCH] = { 7, "check box" }, [DIALOG] = { 16, "dialog" }, [EMBED] = { 78, "embedded" }, [RADIO] = { 44, "radio button" }, [IMAGE] = { 27, "image" },
};

static uint32_t role_of(Place p, const char **name) {
    if (!p.node) { *name = p.win ? "frame" : "application"; return p.win ? 23 : 75; }
    const Doc *d = doc_of(p.win, p.node);
    if (d && d->lines) { *name = "text"; return 61; }
    // `ui` 0.0.28 has no word for a tab: one is a text or a button that can be selected.
    if (p.node->flags & SELECTABLE && p.node->role != LIST_ITEM) { *name = "page tab"; return 37; }
    uint8_t role = p.node->role <= IMAGE ? p.node->role : GROUP;
    *name = ROLES[role].name;
    return ROLES[role].role;
}

static bool is_pressed_by(const Node *n) { return n && (n->role == BUTTON || n->role == SWITCH || n->role == RADIO || n->role == LIST_ITEM || n->flags & SELECTABLE); }

static void states_of(Place p, uint32_t bits[2]) {
    enum { S_ACTIVE = 1, S_CHECKED = 4, S_EDITABLE = 7, S_ENABLED, S_EXPANDABLE, S_EXPANDED, S_FOCUSABLE, S_FOCUSED, S_MODAL = 16, S_MULTI_LINE, S_SELECTABLE = 22, S_SELECTED, S_SENSITIVE, S_SHOWING, S_SINGLE_LINE, S_VISIBLE = 30, S_SELECTABLE_TEXT = 38, S_CHECKABLE = 41, S_READ_ONLY = 43 };
    uint64_t all = 0;
#define ADD(state, when) if (when) all |= 1ull << (state)
    const Node *n = p.node;
    uint8_t flags = n ? n->flags : 0;
    const Doc *d = n ? doc_of(p.win, n) : NULL;
    ADD(S_VISIBLE, true);
    ADD(S_SHOWING, true);
    ADD(S_ENABLED, !(flags & DISABLED));
    ADD(S_SENSITIVE, !(flags & DISABLED));
    ADD(S_ACTIVE, p.win && !n && p.win->active);
    if (n) {
        bool focus = n->id == p.win->focus;
        ADD(S_FOCUSED, focus && p.win->active);
        ADD(S_FOCUSABLE, focus || d || is_pressed_by(n) || n->role == FIELD);
        ADD(S_CHECKABLE, n->role == SWITCH || n->role == RADIO);
        ADD(S_CHECKED, flags & CHECKED);
        ADD(S_EXPANDABLE, flags & EXPANDED);
        ADD(S_EXPANDED, flags & EXPANDED);
        ADD(S_SELECTABLE, flags & SELECTABLE);
        ADD(S_SELECTED, flags & SELECTED);
        ADD(S_MODAL, n->role == DIALOG);
        ADD(S_EDITABLE, d ? d->edits : n->role == FIELD);
        ADD(S_READ_ONLY, d ? !d->edits : flags & READ_ONLY);
        ADD(S_SELECTABLE_TEXT, d);
        ADD(S_MULTI_LINE, d && d->lines);
        ADD(S_SINGLE_LINE, d ? !d->lines : n->role == FIELD);
    }
    bits[0] = (uint32_t)all;
    bits[1] = (uint32_t)(all >> 32);
}
