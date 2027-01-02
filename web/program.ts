// A part of the demo as a program: WebAssembly with memory that both sides use.
import { ABI_VERSION, HEADER, HEADER_BYTES, HEADER_WORDS, STRIDE } from './ui/abi.js'
import { ascentOf, cellOf, descentOf, widthOf, type Plane, type Planes } from './paint.ts'

/** `app` is the whole editor, the others are parts of the demo. */
export type Part = 'code' | 'changes' | 'chat' | 'page'
export type Name = Part | 'app'
/** The texts of each part: `old/a.ts` is the file `old/a.ts.txt`, and its name is `a.ts`. A browser takes .ts for a film. */
export type Files = { program: string, texts: string[] }
export type Parts = Partial<Record<Name, Files>>
/** Functions that the program calls. `exports` is there when it does. */
export type Imports = Record<string, (...given: number[]) => unknown>
export type Frame = { flags: number, deadline: number, undrawn: number }
export type Worn = { theme: number, style: number, ground: number, ink: number, dark: boolean }

const encoder = new TextEncoder(), decoder = new TextDecoder()

/** What `demo.html` has asked for before this script was there. Each answer can be read once. */
const early: Record<string, Promise<Response> | undefined> = (globalThis as any).early ?? {}
const load = async (path: string) => {
  const asked = early[path]
  delete early[path]
  const r = await (asked ?? fetch(new URL(path, import.meta.url)))
  if (!r.ok) throw new Error(`${path}: ${r.status}`)
  return r
}

/** Some servers do not know the type of a `.wasm` file, and the browser then refuses to read it while it arrives. */
const start = async (path: string, imports: WebAssembly.Imports) => {
  const r = await load(path)
  return r.headers.get('content-type')?.startsWith('application/wasm')
    ? WebAssembly.instantiateStreaming(r, imports)
    : WebAssembly.instantiate(await r.arrayBuffer(), imports)
}

/** Bytes of the program that both sides use. They grow, and move when they do. */
function room(e: any, stride: number) {
  let at = 0, size = 0
  const fit = (n: number) => {
    if (n > size) {
      if (at) e.blood_free(at, size * stride)
      size = Math.max(n, 2 * size, 64)
      at = e.blood_alloc(size * stride, 16) >>> 0
      if (!at) throw new Error('no memory left')
    }
    return at
  }
  const read = (give: (at: number, size: number) => number): Plane => {
    let n = give(fit(64), size)
    if (n > size) { fit(n); n = give(at, size) }
    return { at, n }
  }
  const put = (b: Uint8Array): [number, number] => {
    fit(b.length)
    // Only now: more memory is another buffer.
    new Uint8Array(e.memory.buffer, at, b.length).set(b)
    return [at, b.length]
  }
  return { fit, read, put }
}

const joined = (names: string[], texts: ArrayBuffer[]) => {
  const parts = names.flatMap((name, i) => [encoder.encode(`${name.replace(/.*\//, '')}\0`), new Uint8Array(texts[i]), new Uint8Array(1)])
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  parts.reduce((at, p) => { all.set(p, at); return at + p.length }, 0)
  return all
}

export async function program(name: Name, { program, texts: names }: Files, width: number, height: number, size: number, own: (exports: () => any) => Imports = () => ({})) {
  let e: any
  const bytes = (at: number, n: number) => decoder.decode(new Uint8Array(e.memory.buffer, at >>> 0, n >>> 0))
  const env: Imports = {
    ...own(() => e),
    web_width: (at: number, n: number, size: number, face: number) => widthOf(bytes(at, n), size, face),
    web_ascent: (size: number, face: number) => ascentOf(size, face),
    web_descent: (size: number, face: number) => descentOf(size, face),
  }
  // `ui` names functions of a real window too. Nothing here calls them.
  const all = new Proxy(env, { get: (own, what) => own[what as string] ?? (() => { throw new Error(`${String(what)}: not in a browser`) }) })
  const [{ instance }, ...texts] = await Promise.all([start(`${program}.wasm`, { env: all }), ...names.map(f => load(`${f}.txt`).then(r => r.arrayBuffer()))])
  e = instance.exports
  const ready = performance.now()
  const input = room(e, 1), head = room(e, HEADER_BYTES), numbers = room(e, 4)
  const planes = { quads: room(e, STRIDE.quad), runs: room(e, STRIDE.run), clips: room(e, STRIDE.clip), words: room(e, 1) }
  const handle: bigint = e.web_open(width, height, cellOf(size), ...input.put(joined(names, texts)))
  const of = (give: (handle: bigint, at: number, size: number) => number) => (at: number, size: number) => give(handle, at, size)
  const string = (give: (at: number, size: number) => number) => { const { at, n } = input.read(give); return n ? bytes(at, n) : '' }
  const words = (n: number, give: (handle: bigint, at: number, size: number) => number) => {
    const at = numbers.fit(n)
    return give(handle, at, n) ? [...new Uint32Array(e.memory.buffer, at, n)] : undefined
  }

  return {
    name, ready, handle,
    exports: () => e,
    id: BigInt.asUintN(64, e.web_id()) as bigint,
    memory: (): ArrayBuffer => e.memory.buffer,
    step(kind: number, mods: number, a: number, b: number): Frame {
      const at = head.fit(1)
      if (!e.web_step(handle, BigInt(Math.round(performance.now() * 1e6)), kind, mods, a, b, at, HEADER_WORDS)) throw new Error('no frame')
      const d = new DataView(e.memory.buffer, at, HEADER_BYTES)
      if (d.getUint32(HEADER.abi, true) !== ABI_VERSION) throw new Error('another version of ui.web')
      return {
        flags: d.getUint32(HEADER.flags, true), deadline: Number(d.getBigUint64(HEADER.deadlineNs, true)) / 1e6,
        undrawn: [HEADER.tris, HEADER.icons, HEADER.glyphs, HEADER.strokes, HEADER.images].reduce((n, k) => n + d.getUint32(k, true), 0),
      }
    },
    resize(w: number, h: number) { if (w !== width || h !== height) e.web_size(handle, width = w, height = h) },
    letters: () => e.web_letters(handle) / 64 as number,
    cell: (size: number) => e.web_cell(handle, cellOf(size)),
    write: (s: string, typed: boolean) => !!(s && e.web_text(handle, ...input.put(encoder.encode(s.replaceAll('\r\n', '\n'))), typed ? 1 : 0)),
    /** Both ends in UTF-16 units from the start of the selection. */
    select: (from: number, to: number) => !!e.web_select(handle, from, to),
    selected: () => string(of(e.web_selected)),
    html: () => string(of(e.web_html)),
    wish: () => string(of(e.web_wish)),
    /** What can be written: its name, the text around the caret and the selection in it. */
    field() {
      const [, from, to, label, value] = /^(\d+) (\d+) (.*)\n([^]*)$/.exec(string(of(e.web_field))) ?? []
      return value === undefined ? undefined : { label, value, from: Number(from), to: Number(to) }
    },
    /** What a finger would press there. */
    under: (x: number, y: number) => (['text', 'button', 'fixed'] as const)[e.web_under(handle, x, y)]!,
    tree: () => string(of(e.web_tree)),
    themes: () => string(e.web_themes),
    wear: (theme: number, style: number) => e.web_wear(handle, theme, style),
    worn(): Worn { const [theme, style, ground, ink, dark] = words(5, e.web_worn)!; return { theme, style, ground, ink, dark: !!dark } },
    planes: (): Planes => ({ quads: planes.quads.read(of(e.web_quads)), runs: planes.runs.read(of(e.web_runs)), clips: planes.clips.read(of(e.web_clips)), words: planes.words.read(of(e.web_words)) }),
  }
}
export type Program = Awaited<ReturnType<typeof program>>
