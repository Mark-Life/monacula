// The servers, where `get.sh` puts them, and what is done with each. `~` in a place stands for the caret.
import { existsSync } from "node:fs";

export type Plan = {
  name: string; command: string[]; sample: string; file: string; language: string; settings?: unknown; names?: boolean;
  hover?: string; define?: string; away?: string; at?: string; typed?: string; item?: string; call?: string;
  wrong?: string; fix?: string; title?: string; rename?: string; to?: string; format?: boolean; marks?: boolean;
};

const windows = process.platform === "win32";
const exe = windows ? ".exe" : "";

const typescript: Partial<Plan> = {
  sample: "typescript", file: "main.ts", language: "typescript", names: true, marks: true, format: true,
  hover: "= pa~ges(", define: "= pa~ges(", away: "new She~lf", at: "\n  return sum;~", typed: "\n  books.fi", item: "filter", call: "\n  pages(books, ",
  wrong: '\n  const wrong: number = "x";', rename: "least~ = 0", to: "floor",
};

const python: Partial<Plan> = {
  sample: "python", file: "main.py", language: "python", marks: true,
  hover: "str = pa~ges(", define: "str = pa~ges(", away: "shelf = She~lf", at: "\n    return total~", typed: "\n    books.ap", item: "append", call: "\n    pages(books, ",
  wrong: '\n    bad: int = "x"', rename: "pages(books: list[Book], lea~st", to: "floor",
};

export function plans(dir: string, tools: { node: string; go?: string; clangd?: string; blood?: string }): Plan[] {
  const js = (path: string) => [tools.node, `${dir}/node_modules/${path}`, "--stdio"];
  const all: (Partial<Plan> & { name: string; command: string[] })[] = [
    { name: "typescript-language-server", command: js("typescript-language-server/lib/cli.mjs"), ...typescript, fix: "?.tit~el", title: "title" },
    { name: "typescript-native", command: [`${dir}/node_modules/@typescript/typescript-${process.platform}-${process.arch}/lib/tsc${exe}`, "--lsp", "--stdio"], ...typescript },
    { name: "pyright", command: js("pyright/langserver.index.js"), ...python },
    { name: "basedpyright", command: js("basedpyright/langserver.index.js"), ...python, names: true },
    {
      name: "rust-analyzer", command: [`${dir}/rust-analyzer${exe}`], sample: "rust", file: "src/main.rs", language: "rust", names: true, marks: true, format: true,
      hover: "total=pa~ges(", define: "total=pa~ges(", away: "use shelf::{Book, She~lf", at: "shelf.add(book);~", typed: "\n    shelf.ad", item: "add(…)", call: "\n    pages(&book, ",
      wrong: "\n    let = ;", fix: "shelf.miss~ing(", title: "Extract into variable", rename: "let (fox, s~um", to: "both",
    },
    {
      name: "gopls", command: [`${dir}/bin/gopls${exe}`], sample: "go", file: "main.go", language: "go", names: true, marks: true, format: true, settings: { semanticTokens: true },
      hover: "string = pa~ges(", define: "string = pa~ges(", away: "&She~lf", at: "println(wrong)~", typed: "\n\tshelf.Ad", item: "Add", call: "\n\tpages(nil, ",
      wrong: "\n\tmissing()", fix: "Add( Bo~ok{", title: "Inline call", rename: "[]Book, lea~st", to: "floor",
    },
    {
      name: "clangd", command: [tools.clangd ?? ""], sample: "c", file: "main.c", language: "c", names: true, marks: true, format: true,
      hover: "total=pa~ges(", define: "return sum > LEA~ST", away: "struct Bo~ok shelf", at: "return total +~", typed: " shel", item: " shelf", call: "pages(shelf, ",
      wrong: " missing +", fix: "total ~+ shelf", title: "Swap operands", rename: "fox = \"🦊 é\"; int s~um", to: "both",
    },
    {
      // It knows nothing about a file with an error in it, so there is none at the start.
      name: "blood", command: [tools.blood ?? "", "lsp"], sample: "blood", file: "shelf.blood", language: "blood",
      hover: "\n    pa~ges(books", define: "\n    pa~ges(books", at: "sum + fox.len()~", wrong: " + nothing_here",
    },
  ];
  return all.filter((p) => existsSync(p.command[0]) && existsSync(p.command[1]?.includes("/") ? p.command[1] : p.command[0])) as Plan[];
}
