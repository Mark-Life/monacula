package main

const Least = 2

// pages adds up the pages of some books.
func pages(books []Book, least int) int {
	fox, sum := "🦊 é", 0
	for _, book := range books {
		if book.Pages > least {
			sum += book.Pages
		}
	}
	return sum + len(fox)
}

func main() {
	fox, shelf := "🦊", &Shelf{}
	shelf.Add(Book{Title: fox, Pages: 12}).Add( Book{"b",3} )
	println(fox, pages(shelf.Books, Least))
	var wrong string = pages(shelf.Books, 0)
	println(wrong)
}
