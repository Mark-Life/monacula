// Draws a frame of `ui` on a canvas: rectangles, then text. The demo has nothing else.
import { NO_CLIP, QUAD, QUAD_CLIP_INDEX, STRIDE, CLIP } from './ui/abi.js'
import { decodeHalf, readRuns } from './ui/render.js'

/** `title`: for the large letters of a page. They take the place of bold ones, so this gives the whole font for a size. */
export const fonts = {
  mono: '"DejaVu Sans Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  page: 'Verdana, "DejaVu Sans", system-ui, sans-serif',
  title: undefined as ((size: number) => string) | undefined,
}
const LARGE = 21
const STYLES = ['', 'bold ', 'italic ', 'italic bold ']
/** The faces of `monacula.host` for code, those of `monacula.markdown` for a page, and the ones of `ui`. */
const font = (face: number, size: number) => face === 25 && size > LARGE && fonts.title ? fonts.title(size) : face >= 24 ? `${STYLES[face - 24] ?? ''}${size}px ${fonts.page}` : face >= 16 ? `${STYLES[face - 16] ?? ''}${size}px ${fonts.mono}` : `${face === 1 ? 500 : 400} ${size}px system-ui, sans-serif`

export type Plane = { at: number, n: number }
export type Planes = { quads: Plane, runs: Plane, clips: Plane, words: Plane }
type Box = [number, number, number, number]

/** Measures on a canvas of its own, so the one on screen keeps its font. */
const ruler = document.createElement('canvas').getContext('2d')
let ruled = ''
const measure = (s: string, size: number, face: number) => {
  const wanted = font(face, size)
  if (wanted !== ruled) ruler!.font = ruled = wanted
  return ruler!.measureText(s)
}
export const widthOf = (s: string, size: number, face: number) => measure(s, size, face).width
export const ascentOf = (size: number, face: number) => measure('M', size, face).fontBoundingBoxAscent
export const descentOf = (size: number, face: number) => measure('M', size, face).fontBoundingBoxDescent
export const cellOf = (size: number) => widthOf('M'.repeat(100), size, 16) / 100

const toByte = (c: number) => Math.round(255 * Math.min(1, c < 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055))

function colorAt(d: DataView, p: number): string {
  const [r, g, b, a] = [0, 2, 4, 6].map(k => decodeHalf(d.getUint16(p + k, true)))
  return a > 0 ? `rgba(${toByte(r / a)},${toByte(g / a)},${toByte(b / a)},${Math.min(1, a)})` : ''
}

const boxAt = (d: DataView, p: number): Box => [0, 4, 8, 12].map(k => d.getFloat32(p + k, true)) as Box

function cut([x, y, w, h]: Box, [cx, cy, cw, ch]: Box): Box {
  const left = Math.max(x, cx), top = Math.max(y, cy)
  return [left, top, Math.min(x + w, cx + cw) - left, Math.min(y + h, cy + ch) - top]
}

/** A number for what is drawn and where. */
export const traceOf = (memory: ArrayBuffer, { quads, runs }: Planes) =>
  [new Uint32Array(memory, quads.at, quads.n * STRIDE.quad / 4), new Uint32Array(memory, runs.at, runs.n * STRIDE.run / 4)].reduce((sum, part) => part.reduce((n, x) => Math.imul(n ^ x, 16777619), sum), 0)

/** Gives the box of the caret, if it is a bar: an input method opens its window there. */
export function paint(ink: CanvasRenderingContext2D, memory: ArrayBuffer, p: Planes, w: number, h: number, scale: number): Box | undefined {
  let caret: Box | undefined
  ink.setTransform(scale, 0, 0, scale, 0, 0)
  const d = new DataView(memory)
  for (let i = 0; i < p.quads.n; i++) {
    const q = p.quads.at + i * STRIDE.quad
    const fill = colorAt(d, q + QUAD.fill)
    const line = decodeHalf(d.getUint16(q + QUAD.border, true)), lined = line > 0 ? colorAt(d, q + QUAD.secondInk) : ''
    if (!fill && !lined) continue
    const flags = d.getUint32(q + QUAD.flags, true)
    const slot = flags & QUAD_CLIP_INDEX ? flags >>> 16 : NO_CLIP
    const whole = boxAt(d, q + QUAD.rect)
    const clip = slot !== NO_CLIP ? boxAt(d, p.clips.at + slot * STRIDE.clip + CLIP.rect) : boxAt(d, q + QUAD.clip)
    const [x, y, bw, bh] = clip[2] > 0 ? cut(whole, clip) : whole
    if (!(bw > 0 && bh > 0)) continue
    if (whole[2] === 2 && whole[3] > 4) caret = whole
    const radius = decodeHalf(d.getUint16(q + QUAD.radii, true))
    if (fill) ink.fillStyle = fill
    if (fill && radius > 0) { ink.beginPath(); ink.roundRect(x, y, bw, bh, radius); ink.fill() } else if (fill) ink.fillRect(x, y, bw, bh)
    if (lined) { ink.strokeStyle = lined; ink.lineWidth = line; ink.beginPath(); ink.roundRect(x + line / 2, y + line / 2, bw - line, bh - line, Math.max(radius - line / 2, 0)); ink.stroke() }
  }
  const clips = new Uint8Array(memory, p.clips.at, p.clips.n * STRIDE.clip)
  let within = '', face = -1, size = 0, below = 0
  ink.save()
  for (const r of readRuns(memory, p.runs.at, p.runs.n, p.words.at, p.words.n, clips, p.clips.n)) {
    const box = [...r.bounds].join()
    if (box !== within) {
      ink.restore()
      ink.save()
      within = box
      face = -1
      if (r.bounds[2] > 0) { ink.beginPath(); ink.rect(...(r.bounds as Box)); ink.clip() }
    }
    if (r.face !== face || r.size !== size) {
      ;[face, size] = [r.face, r.size]
      ink.font = font(face, size)
      const m = ink.measureText('M')
      below = (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2
    }
    ink.fillStyle = r.ink
    // Desktop hosts put the letters at the top of a box that is a little higher than a line of text.
    ink.fillText(r.text, r.x, Math.round((r.y + (r.h) / 2 + below) * scale) / scale)
  }
  ink.restore()
  return caret
}
