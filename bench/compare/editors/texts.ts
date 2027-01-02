// bun texts.ts FOLDER: the three files. All rows are about 95 letters wide, so that a key at the start of a row moves letters in the middle of the window.
import { existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs"

const folder = Bun.argv[2] ?? "."
const row = (i: number) => {
  const n = `${i}`.padStart(8, "0")
  return [
    `export const total_${n} = (items) => items.reduce((sum, item) => sum + item.price, ${i % 97})`,
    `function label_${n}(name) { return \`\${name.trim()} of ${n}\` } // one more`,
    `if (total_${n}(basket) > ${i % 1000}) console.log("more than the limit", label_${n}("basket"))`,
  ][i % 3]
}
const rows = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => row(from + i)).join("\n")
const files = {
  "small.js": () => rows(0, 200),
  "large.js": () => grown(100_000_000, "\n"),
  // Some rows above the long one and below it: else there is next to nothing to see.
  "line.js": () => [rows(0, 13), grown(10_000_000, ";"), rows(13, 60)].join("\n"),
}
const grown = (size: number, between: string) => {
  const parts: string[] = []
  for (let i = 0, n = 0; n < size; i++) {
    const r = between === ";" ? `total_${i}=items.reduce((sum,item)=>sum+item.price,${i % 97})` : row(i)
    parts.push(r)
    n += r.length + 1
  }
  return parts.join(between)
}
mkdirSync(folder, { recursive: true })
for (const [name, make] of Object.entries(files)) {
  const to = `${folder}/${name}`
  if (existsSync(to)) continue
  writeFileSync(`${to}.part`, make())
  renameSync(`${to}.part`, to)
}
