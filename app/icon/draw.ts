// bun app/icon/draw.ts: draws the icon and writes monacula.icns, monacula.ico and monacula.png beside this file.
// The letter M of Monacula: its two legs are fangs. Small sizes have a bigger letter.
// site/public/favicon.svg has the same letter.
import { deflateSync } from "node:zlib"

type Rgb = readonly [number, number, number]
type Shape = { readonly far: (x: number, y: number) => number; readonly color: Rgb | ((y: number) => Rgb) }

const hex = (s: string): Rgb => [0, 2, 4].map((i) => Number.parseInt(s.slice(i, i + 2), 16)) as unknown as Rgb
const mix = (a: Rgb, b: Rgb, t: number): Rgb => a.map((x, i) => x + (b[i] - x) * t) as unknown as Rgb

// Distances to the edge, below zero inside. The body of the icon goes from 0 to 1.
const box = (cx: number, cy: number, w: number, h: number, r: number) => (x: number, y: number) => {
  const [dx, dy] = [Math.abs(x - cx) - w / 2 + r, Math.abs(y - cy) - h / 2 + r]
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r
}
type Point = readonly [number, number]

const curve = (a: Point, b: Point, c: Point, d: Point): readonly Point[] =>
  Array.from({ length: 24 }, (_, i) => {
    const [t, u] = [i / 24, 1 - i / 24]
    const at = (k: 0 | 1) => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k]
    return [at(0), at(1)]
  })

const polygon = (points: readonly Point[]) => (x: number, y: number) => {
  let [near, inside] = [Number.POSITIVE_INFINITY, false]
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [[ax, ay], [bx, by]] = [points[i], points[j]]
    const [ex, ey, px, py] = [bx - ax, by - ay, x - ax, y - ay]
    const t = Math.min(Math.max((px * ex + py * ey) / (ex * ex + ey * ey), 0), 1)
    near = Math.min(near, Math.hypot(px - ex * t, py - ey * t))
    if (ay > y !== by > y && x < (ex * py) / ey + ax) inside = !inside
  }
  return inside ? -near : near
}

const [ROSE, WINE, IVORY] = ["ec3455", "a90f32", "f6efe0"].map(hex)

const RIGHT: readonly Point[] = [[50, 45], [67, 21], ...curve([87, 21], [90, 47], [85, 69], [71, 88]), ...curve([71, 88], [66, 76], [64, 63], [64.5, 47]), [64.5, 47], [50, 67]]
const LETTER: readonly Point[] = [...RIGHT, ...RIGHT.slice(1, -1).reverse().map(([x, y]): Point => [100 - x, y])]

const shapes = (points: number): readonly Shape[] => {
  const scale = points <= 32 ? 1.02 : 0.94
  const letter = polygon(LETTER.map(([x, y]) => [0.5 + ((x - 50) * scale) / 100, 0.5 + ((y - 51) * scale) / 100]))
  return [
    { far: box(0.5, 0.5, 1, 1, 0.2245), color: (y) => mix(ROSE, WINE, y) },
    { far: (x, y) => letter(x, y) - scale / 100, color: IVORY },
  ]
}

// `body`: how much of the picture the body takes. macOS wants 824 of 1024.
const draw = (size: number, points: number, body: number): Buffer => {
  const all = shapes(points)
  const [scale, edge] = [size * body, (size * (1 - body)) / 2]
  const out = Buffer.alloc(size * size * 4)
  for (let py = 0; py < size; py++)
    for (let px = 0; px < size; px++) {
      const [x, y] = [(px + 0.5 - edge) / scale, (py + 0.5 - edge) / scale]
      let [color, alpha]: [Rgb, number] = [WINE, 0]
      for (const s of all) {
        const cover = Math.min(Math.max(0.5 - s.far(x, y) * scale, 0), 1)
        if (cover === 0) continue
        const paint = typeof s.color === "function" ? s.color(Math.min(Math.max(y, 0), 1)) : s.color
        color = alpha === 0 ? paint : mix(color, paint, cover)
        alpha += (1 - alpha) * cover
      }
      out.set([...color.map(Math.round), Math.round(alpha * 255)], (py * size + px) * 4)
    }
  return out
}

const u32 = (n: number) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b }
const chunk = (kind: string, data: Buffer) => {
  const body = Buffer.concat([Buffer.from(kind, "latin1"), data])
  return Buffer.concat([u32(data.length), body, u32(Bun.hash.crc32(body))])
}
const png = (size: number, points: number, body: number): Buffer => {
  const [pixels, row] = [draw(size, points, body), size * 4]
  const lines = Buffer.concat(Array.from({ length: size }, (_, y) => Buffer.concat([Buffer.from([0]), pixels.subarray(y * row, (y + 1) * row)])))
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", Buffer.concat([u32(size), u32(size), Buffer.from([8, 6, 0, 0, 0])])),
    chunk("IDAT", deflateSync(lines, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ])
}

const icns = (): Buffer => {
  const kinds = [["ic11", 32, 16], ["ic12", 64, 32], ["ic07", 128, 128], ["ic13", 256, 128], ["ic08", 256, 256], ["ic14", 512, 256], ["ic09", 512, 512], ["ic10", 1024, 512]] as const
  const parts = kinds.map(([kind, size, points]) => { const p = png(size, points, 824 / 1024); return Buffer.concat([Buffer.from(kind, "latin1"), u32(p.length + 8), p]) })
  const all = Buffer.concat(parts)
  return Buffer.concat([Buffer.from("icns", "latin1"), u32(all.length + 8), all])
}

const ico = (): Buffer => {
  const pictures = [16, 20, 24, 32, 48, 64, 256].map((size) => ({ size, data: png(size, size, 1) }))
  const head = Buffer.alloc(6 + 16 * pictures.length)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(pictures.length, 4)
  pictures.reduce((at, { size, data }, i) => {
    const e = 6 + 16 * i
    head.set([size % 256, size % 256, 0, 0, 1, 0, 32, 0], e)
    head.writeUInt32LE(data.length, e + 8)
    head.writeUInt32LE(at, e + 12)
    return at + data.length
  }, head.length)
  return Buffer.concat([head, ...pictures.map((p) => p.data)])
}

await Bun.write(`${import.meta.dir}/monacula.icns`, icns())
await Bun.write(`${import.meta.dir}/monacula.ico`, ico())
await Bun.write(`${import.meta.dir}/monacula.png`, png(512, 512, 1))
