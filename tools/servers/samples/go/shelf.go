package main

// Book is one book.
type Book struct {
	Title string
	Pages int
}

// Shelf keeps books in the order in which they came.
type Shelf struct{ Books []Book }

// Add puts a book behind the others.
func (s *Shelf) Add(b Book) *Shelf {
	s.Books = append(s.Books, b)
	return s
}
