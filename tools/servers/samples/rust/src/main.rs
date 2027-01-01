mod shelf;
use shelf::{Book, Shelf};

const LEAST: u32 = 2;

/// Adds up the pages of two books.
fn pages(one: &Book, two: &Book) -> u32 {
    let (fox, sum) = ("🦊 é", one.pages + two.pages);
    if sum > LEAST { sum } else { fox.len() as u32 }
}

fn main() {
    let mut shelf = Shelf::new();
    let (fox, book) = ("🦊", Book { title: "é", pages: 12 });
    let total=pages( &book, &Book { title: fox, pages: 3 });
    shelf.add(book);
    shelf.missing(total);
}
