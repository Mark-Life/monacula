from shelf import Book, Shelf

fox = "🦊 é"; shelf = Shelf()


def pages(books: list[Book], least: int = 0) -> int:
    """Adds up the pages of some books."""
    total = 0
    for book in books:
        if book.pages > least:
            total += book.pages
    return total


shelf.add(Book(title=fox, pages=12)).add(Book("b", 3))
found = ("🦊", shelf.find(fox), pages(shelf.books))
wrong: str = pages(shelf.books)
print(found, wrong)
