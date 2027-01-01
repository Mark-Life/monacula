import { Shelf, type Book } from "./shelf";

const fox = "🦊 é", shelf = new Shelf();

/** Adds up the pages of some books. */
export function pages(books: Book[], least = 0): number {
  let sum = 0;
  for (const book of books) if (book.pages > least) sum += book.pages;
  return sum;
}

shelf.add({ title: fox, pages: 12 }).add({title:"b",pages:3});
const found = { emoji: "🦊", book: shelf.find(fox)?.titel };
export const total = pages(shelf.all()) + Object.keys(found).length;
