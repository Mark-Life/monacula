# Three outputs of bench/times to Markdown. `row` and `plain` name the lines that matter; a name that is not there stops with an error.
function middle(a, b, c) { return a > b ? (b > c ? b : (a > c ? c : a)) : (a > c ? a : (b > c ? c : b)) }
function of(name, col,    i) {
    for (i = 1; i <= 3; i++) if (!((i, name, col) in v)) { print "bench/all.awk: run " i " has no \"" name "\"" > "/dev/stderr"; bad = 1; return 0 }
    return middle(v[1, name, col], v[2, name, col], v[3, name, col])
}
function time(us) { return us >= 100000 ? sprintf("%.0f ms", us / 1000) : us >= 1000 ? sprintf("%.1f ms", us / 1000) : us >= 100 ? sprintf("%.0f us", us) : us >= 10 ? sprintf("%.1f us", us) : sprintf("%.2f us", us) }
function lexer(what, name) { printf "| %s | %d | %d |\n", what, of("lexer " name, 2), of("lexer " name, 3) }
function row(what, name) { printf "| %s | %s | %s |\n", what, time(of(name, 2)), time(of(name, 3)) }
function long(what, name, col) { printf "| %s | %s | |\n", what, time(of(name, col)) }
FNR == 1 { run++ }
{ for (i = 2; i <= NF; i++) { x = $i; sub(/^[^0-9]*/, "", x); v[run, $1, i] = x + 0 } }
END {
    print "| Lexer, MB/s | Line by line, with the state after each line | The whole text at once |\n|---|---:|---:|"
    lexer("TypeScript", "typescript"); lexer("JSON with comments", "json"); lexer("CSS", "css"); lexer("Python", "python"); lexer("Shell", "shellscript")
    lexer("Rust", "rust"); lexer("Go", "go"); lexer("Blood", "blood"); lexer("Markdown chat with code", "markdown"); lexer("HTML, translated", "html")
    print "\n| What | Median | Slowest 1% |\n|---|---:|---:|"
    row("1,000,000 lines: open, ready to draw", "1M lines: open only")
    row("The same: first colors of a far screen", "1M lines: first colors of a far screen")
    row("The same: all colors", "1M lines: open and color all")
    row("100,000 lines: open and all colors", "100k lines: open and color all")
    row("A key at a random place, text and colors", "100k lines: key at a random place to colors")
    row("Typing at one place, text and colors", "100k lines: typing at one place to colors")
    row("A backtick in line 3: colors of the screen", "100k lines: backtick in line 3, first step")
    row("The same: colors of all lines below", "100k lines: backtick in line 3, whole file")
    row("A piece of 20 bytes from a stream, text and colors", "100k lines: chunk of 20 bytes to colors")
    row("1 MB in one line: a key in the middle, text and colors", "1 MB line: key in the middle to colors")
    long("16 MB in one line: caret left at its end", "16 MB ascii", 3)
    long("The same: describe and lay out a frame", "16 MB ascii", 8)
    row("1,000,000 lines: describe and lay out a frame", "1M lines, no wrap: describe a frame")
    row("The same, long lines wrapped", "1M lines, wrap: describe a frame")
    row("A chat with 500 blocks of code: all heights and places after a piece", "500 blocks: a chunk, colors and all places")
    row("Find `return` in 1,000,000 lines, 116,161 hits", "a common word: all of it")
    row("The same with the pattern `\\w+\\(`, 415,548 hits", "regex: names before a bracket: all of it")
    row("One step of that", "regex: names before a bracket: one step")
    row("Diff of 10,000 lines, all changed, side by side: two texts to the first picture", "10,000 lines, each with a word more, side by side: texts to the first picture")
    row("Diff of 1,000,000 lines, one of 20 changed: compare", "1M lines, one of 20 changed, nothing folded: compare")
    row("A frame at a far place in it", "1M lines: frame at a far place")
    row("Patch of 1,000 files, 15 MB: first picture", "patch of 1,000 files: to the first picture")
    printf "\nMemory: a new lexer engine %d KB. Colors of 1,000,000 lines %.1f MB, beside %.1f MB of text.\n", of("engine bytes", 2) / 1024, of("1M", 5) / 1e6, of("1M", 3) / 1e6
    exit bad
}
