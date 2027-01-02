// bun table.ts RAW [OUT.md]: the middle one of the rounds, for each editor and step.
import { readdirSync, readFileSync, writeFileSync } from "node:fs"

const [raw = ".", out] = Bun.argv.slice(2)
const names = { monacula: "Monacula", vscodium: "VSCodium", sublime: "Sublime Text", gedit: "gedit", codemirror: "CodeMirror 6", monaco: "Monaco" }
const shown = Object.entries(names).filter(([name]) => readdirSync(raw).includes(`${name}.tsv`))

type Row = { file: string; step: string; values: string[] }
/** The same step twice in one start is numbered: `keys m`, `keys m 2`. */
const rows = (name: string) => {
  const seen = new Map<string, number>()
  return readFileSync(`${raw}/${name}.tsv`, "utf8").trim().split("\n").map((line): Row => {
    const [file = "", step = "", ...values] = line.split("\t")
    if (file === "size") return { file, step: "", values: [step] }
    if (step === "open") for (const key of [...seen.keys()]) if (key.startsWith(file)) seen.delete(key)
    const count = (seen.get(`${file} ${step}`) ?? 0) + 1
    seen.set(`${file} ${step}`, count)
    return { file, step: count > 1 ? `${step} ${count}` : step, values }
  })
}
const all = new Map(shown.map(([name]) => [name, rows(name)]))
const middle = (name: string, file: string, step: string, column: number) => {
  const found = (all.get(name) ?? []).filter((r) => r.file === file && r.step === step).map((r) => Number(r.values[column]))
  if (!found.length || found.some(Number.isNaN)) return "did not"
  const sorted = found.sort((a, b) => a - b)
  const value = sorted[Math.floor(sorted.length / 2)] ?? 0
  return value < 100 ? `${Math.round(value)}` : Number(value.toPrecision(3)).toLocaleString("en")
}
const wanted: [string, string, string, number][] = [
  ["The very first start to the text, caches empty, one run, ms", "first", "open", 0],
  ["Until the picture is complete, ms", "first", "open", 1],
  ["Start to the text after that, a small file, ms", "small", "open", 0],
  ["Until the picture is complete, with its colors, ms", "small", "open", 1],
  ["Until it rests, ms", "small", "calm", 0],
  ["Memory with that file, MB", "small", "memory", 0],
  ["A letter, ms", "small", "keys m", 0],
  ["Page down, ms", "small", "keys Page_Down", 0],
  ["**100 MB:** start to the text, ms", "large", "open", 0],
  ["Until the picture is complete, ms", "large", "open", 1],
  ["Until it rests, ms", "large", "calm", 0],
  ["Memory, MB", "large", "memory", 0],
  ["A letter at the top, ms", "large", "keys m", 0],
  ["Page down, ms", "large", "keys Page_Down", 0],
  ["To the end of the file: first change, ms", "large", "once ctrl+End", 0],
  ["To the end of the file: last change, ms", "large", "once ctrl+End", 1],
  ["A letter at the end, ms", "large", "keys m 2", 0],
  ["**One line of 10 MB:** start to the text, ms", "line", "open", 0],
  ["Until the picture is complete, ms", "line", "open", 1],
  ["Until it rests, ms", "line", "calm", 0],
  ["Memory, MB", "line", "memory", 0],
  ["A letter at its start, ms", "line", "keys m", 0],
  ["To its end: first change, ms", "line", "once End", 0],
  ["To its end: last change, ms", "line", "once End", 1],
  ["A letter at its end, ms", "line", "keys m 2", 0],
  ["**Size on disk,** MB", "size", "", 0],
]
const line = (cells: string[]) => `| ${cells.join(" | ")} |`
const text = [
  line(["What", ...shown.map(([, name]) => name)]),
  `|---|${shown.map(() => "---:|").join("")}`,
  ...wanted.map(([label, ...at]) => line([label, ...shown.map(([name]) => middle(name, ...at))])),
].join("\n")
console.log(text)
if (out) writeFileSync(out, `${text}\n`)
