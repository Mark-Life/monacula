// bun bench/frames.ts FILM WIDTH HEIGHT [still]: does text that is complete ever change or jump? FILM: raw frames, 4 bytes a pixel.
// Between two frames the picture may only move up as a whole. All above the last line has to be the same pixels then, and the text may not end higher up. `still`: nothing at all may change.
// Not compared, as buttons, the thumb and the name of a file do not go along with the text: the 90 points at the right and the 44 at the top, with `still` the 14 at the right.
// Nor what changes inside of the last line, and shades less than 8 of 255 apart. bench/film.sh makes the film.
const [film, w, h, mode] = process.argv.slice(2)
const [W, H] = [Number(w), Number(h)]
const RIGHT = mode === 'still' ? 14 : 90
const LINE = 18
const TOP = mode === 'still' ? 0 : 44
const file = Bun.file(film)
const size = W * H * 4
const count = Math.floor(file.size / size)

type Picture = { hash: number[]; ink: boolean[]; data: Uint32Array }
const read = async (i: number): Promise<Picture> => {
  const data = new Uint32Array(await file.slice(i * size, (i + 1) * size).arrayBuffer())
  const rows = Array.from({ length: H }, (_, y) => data.subarray(y * W, (y + 1) * W - RIGHT))
  return { data, hash: rows.map(r => Number(Bun.hash.cityHash32(new Uint8Array(r.buffer, r.byteOffset, r.byteLength)))), ink: rows.map(r => { const c = new Set<number>(); for (const p of r) { c.add(p); if (c.size > 5) return true } return false }) }
}

/** How far up the picture has moved: what most rows with text say. */
const shift = (a: Picture, b: Picture): number => {
  const where = Map.groupBy(b.hash.keys().filter(y => b.ink[y]), y => b.hash[y])
  const votes = new Map<number, number>()
  for (let y = 0; y < H; y++) if (a.ink[y]) for (const to of where.get(a.hash[y]) ?? []) if (to <= y) votes.set(y - to, (votes.get(y - to) ?? 0) + 1)
  return [...votes].toSorted((x, y) => y[1] - x[1] || x[0] - y[0])[0]?.[0] ?? 0
}

const apart = (p: number, q: number) => [0, 8, 16].some(k => Math.abs(((p >> k) & 255) - ((q >> k) & 255)) >= 8)
const differs = (a: Picture, y: number, b: Picture, z: number) => a.hash[y] === b.hash[z] ? [] : Array.from({ length: W - RIGHT }, (_, x) => x).filter(x => apart(a.data[y * W + x], b.data[z * W + x]))

let [pairs, moves, faults, most] = [0, 0, 0, 0]
let was = await read(0)
for (let i = 1; i < count; i++) {
  const now = await read(i)
  if (now.hash.every((x, y) => x === was.hash[y])) continue
  pairs++
  const by = mode === 'still' ? 0 : shift(was, now)
  const end = mode === 'still' ? H : was.ink.lastIndexOf(true) - LINE
  const bad = Array.from({ length: Math.max(0, end - by - TOP) }, (_, k) => k + by + TOP).filter(y => differs(was, y, now, y - by).length > 0)
  if (by) { moves++; most = Math.max(most, by) }
  if (bad.length) {
    faults++
    const x = bad.flatMap(y => differs(was, y, now, y - by)).toSorted((p, q) => p - q)
    console.log(`frame ${i}: moved by ${by}, rows ${bad[0]} to ${bad.at(-1)} are not the same (${bad.length}), from ${x[0]} to ${x.at(-1)}, text ended at ${end + LINE}`)
  }
  const [before, after] = [was.ink.lastIndexOf(true) - by, now.ink.lastIndexOf(true)]
  if (!bad.length && mode !== 'still' && after < before - 4) {
    faults++
    console.log(`frame ${i}: moved by ${by}, the text ends at ${after}, before at ${before}`)
  }
  was = now
}
console.log(`${count} frames, ${pairs} with something new, ${moves} moved up, by ${most} points at most, ${faults} changed what was complete`)
