#pragma once

/// One book.
struct Book {
    const char *title;
    int pages;
};

/// Adds up the pages of some books.
int pages(const struct Book *books, int count);
