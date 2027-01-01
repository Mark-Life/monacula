export type Book = { title: string; pages: number };

/** Keeps books in the order in which they came. */
export class Shelf {
  private books: Book[] = [];

  add(book: Book): this {
    this.books.push(book);
    return this;
  }

  find(title: string): Book | undefined {
    return this.books.find((b) => b.title === title);
  }

  all(): Book[] {
    return [...this.books];
  }
}
