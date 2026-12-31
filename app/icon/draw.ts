// bun app/icon/draw.ts: draws the icon and writes monacula.icns, monacula.ico and monacula.png beside this file.
// A monocle on its chain, and in it the caret between two pieces of colored code. Small sizes have fewer parts and thicker lines.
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
const ring = (cx: number, cy: number, r: number, w: number) => (x: number, y: number) => Math.abs(Math.hypot(x - cx, y - cy) - r) - w / 2

const [NIGHT, INK, GLASS, IVORY] = ["343a4b", "12141b", "1d212c", "f4efe2"].map(hex)
const [ROSE, TEAL, GOLD] = ["ff5f7e", "4fd6be", "ffc777"].map(hex)

const shapes = (points: number): readonly Shape[] => {
  const small = points <= 32
  const [r, w] = small ? [0.27, 0.105] : [0.265, 0.06]
  const [cx, cy] = [0.47, 0.45]
  const chain = Array.from({ length: small ? 1 : 4 }, (_, i): Shape => {
    const at = r + (small ? 0.15 : 0.068 + i * 0.066)
    const [x, y] = [cx + at * Math.SQRT1_2, cy + at * Math.SQRT1_2]
    return { far: small ? (px, py) => Math.hypot(px - x, py - y) - 0.075 : ring(x, y, 0.026, 0.02), color: IVORY }
  })
  const code: readonly Shape[] = small
    ? []
    : [
        { far: box(cx - 0.115, cy, 0.12, 0.055, 0.0275), color: TEAL },
        { far: box(cx + 0.125, cy, 0.14, 0.055, 0.0275), color: GOLD },
      ]
  return [
    { far: box(0.5, 0.5, 1, 1, 0.2245), color: (y) => mix(NIGHT, INK, y) },
    { far: (x, y) => Math.hypot(x - cx, y - cy) - r, color: GLASS },
    ...chain,
    ...code,
    { far: box(cx, cy, small ? 0.1 : 0.05, small ? 0.27 : 0.28, 0.025), color: ROSE },
    { far: ring(cx, cy, r, w), color: IVORY },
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
      let [color, alpha]: [Rgb, number] = [INK, 0]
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
