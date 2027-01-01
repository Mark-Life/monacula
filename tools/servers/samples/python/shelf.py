from dataclasses import dataclass, field


@dataclass
class Book:
    title: str
    pages: int


@dataclass
class Shelf:
    """Keeps books in the order in which they came."""

    books: list[Book] = field(default_factory=list)

    def add(self, book: Book) -> "Shelf":
        """Puts a book behind the others."""
        self.books.append(book)
        return self

    def find(self, title: str) -> Book | None:
        return next((b for b in self.books if b.title == title), None)
