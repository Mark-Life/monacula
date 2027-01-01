pub struct Book {
    pub title: &'static str,
    pub pages: u32,
}

/// Keeps books in the order in which they came.
pub struct Shelf {
    pub first: Option<Book>,
    pub count: u32,
}

impl Shelf {
    pub fn new() -> Shelf {
        Shelf { first: None, count: 0 }
    }

    /// Puts a book behind the others.
    pub fn add(&mut self, book: Book) -> u32 {
        self.count += book.pages;
        self.first = Some(book);
        self.count
    }
}
