// Keeps the drafts of one tab in the private store of the browser. The rules are in Blood: desk.blood. Here is what has to wait:
// each job opens what it needs first, then the program runs without a break, then names are removed.
import { memory, type Letter } from './memory.ts'

type Access = { truncate(n: number): void, read(b: Uint8Array, o: { at: number }): number, write(b: Uint8Array, o: { at: number }): number, flush(): void, getSize(): number, close(): void }
type Open = { path: string, access: Access, at: number, written: number }
const DIR = 'drafts', EXISTS = 1, FULL = 2, DENIED = 3, MISSING = 4, OTHER = 5
/** So often we look if somebody has deleted our drafts: nobody tells us. */
const LOOK_EACH = 10_000
/** A tab that is just going away holds its drafts a moment longer. One that holds them after that is alive. */
const TRIES = 12, TRY_EACH = 120

const open = new Map<number, Open>()
/** What is open for the next call of the program, by path. */
const ready = new Map<string, number>()
/** What the program lets go of. `drop`: the draft goes away too. */
let leaving: (Open & { drop: boolean })[] = [], out: Letter[] = [], last = 0, looks = 0, e: any, desk: bigint
const wait = (ms: number) => new Promise(done => setTimeout(done, ms))

// A draft that another tab holds is an `InvalidStateError` in WebKit.
const trouble = (x: unknown) => ({ NoModificationAllowedError: EXISTS, InvalidStateError: EXISTS, QuotaExceededError: FULL, NotFoundError: MISSING, SecurityError: DENIED, NotAllowedError: DENIED } as Record<string, number>)[(x as Error)?.name] ?? OTHER
const unless = (act: () => void) => { try { act(); return 0 } catch (x) { return trouble(x) } }

let known: FileSystemDirectoryHandle | undefined
/** Each time anew: the folder may have been deleted since. */
const folder = async () => {
  try {
    return known = await (await navigator.storage.getDirectory()).getDirectoryHandle(DIR, { create: true })
  } catch (x) {
    // There may be no store, as in a private window, and each browser has other words for that.
    throw trouble(x) === FULL ? x : new DOMException('', 'NotAllowedError')
  }
}
const nameOf = (path: string) => path.slice(DIR.length + 1)
const isThere = async (path: string) => { try { await (await folder()).getFileHandle(nameOf(path)); return true } catch (x) { return trouble(x) !== MISSING } }
const hold = (path: string, access: Access, written: number) => { open.set(++last, { path, access, written, at: access.getSize() }); ready.set(path, last) }

/** In as few steps as it goes: each waits for the page in WebKit, and a page that draws a large text is slow to answer. */
const create = async (path: string) => {
  try {
    const make = (dir: FileSystemDirectoryHandle) => dir.getFileHandle(nameOf(path), { create: true })
    // If the folder is not that one any more, this fails, or `look` finds no file.
    const file: any = known ? await make(known).catch(async () => make(await folder())) : await make(await folder())
    hold(path, await file.createSyncAccessHandle(), 0)
    // The name was taken. An empty one is nobody's.
    if (open.get(last)!.at) { letGo(last, false); ready.set(path, -EXISTS) }
  } catch (x) { ready.set(path, -trouble(x)) }
}

/** Chromium 161 never comes back from `close` of a file whose site was cleared, so that one is left as it is. */
const leave = async ({ path, access, drop }: Open & { drop: boolean }) => {
  if (!await isThere(path)) return
  // Between the close and the end of its name another tab can open it. It must not find the old text there.
  if (drop) unless(() => { access.truncate(0); access.flush() })
  unless(() => access.close())
  if (drop) await remove(path)
}

/** We have emptied it. If it has text again, another tab has opened it for a draft of its own. */
const remove = async (path: string) => {
  for (let i = 0; i < TRIES; i++) {
    try {
      const dir = await folder()
      if ((await (await dir.getFileHandle(nameOf(path))).getFile()).size) return
      return await dir.removeEntry(nameOf(path))
    } catch (x) { if (trouble(x) !== EXISTS) return }
    // Another tab looks at it just now.
    await wait(TRY_EACH)
  }
}

const letGo = (n: number, drop: boolean) => { const f = open.get(n); open.delete(n); if (f) leaving.push({ ...f, drop }) }
const bytes = memory(() => e)
const encoder = new TextEncoder()
let names = new Uint8Array()
const store = {
  store_post: (h: number, hn: number, b: number, bn: number) => { out.push({ head: bytes.at(h, hn).slice(), body: bytes.at(b, bn).slice() }) },
  store_names: (at: number, n: number) => { if (names.length <= n) bytes.at(at, n).set(names); return names.length },
  store_make: (at: number, n: number) => { const path = bytes.text(at, n), got = ready.get(path) ?? -OTHER; ready.delete(path); return got },
  store_take: (at: number, n: number) => { const path = bytes.text(at, n), got = ready.get(path) ?? 0; ready.delete(path); return got },
  store_size: (n: number) => open.get(n)!.access.getSize(),
  store_read: (n: number, at: number, size: number) => { let got = 0; const bad = unless(() => { got = open.get(n)!.access.read(bytes.at(at, size), { at: 0 }) }); return bad ? 0 : got },
  store_written: (n: number) => open.get(n)!.written,
  store_add: (n: number, at: number, size: number) => {
    const f = open.get(n)!
    let got = 0
    const bad = unless(() => { got = f.access.write(bytes.at(at, size), { at: f.at }) })
    f.at += got
    return bad || (got < size ? FULL : 0)
  },
  store_settle: (n: number) => unless(() => open.get(n)!.access.flush()),
  store_close: (n: number) => letGo(n, false),
  store_drop: (n: number) => letGo(n, true),
}

/** What the program did not take goes back, and what it has let go of is closed. */
const tidy = () => {
  for (const n of ready.values()) if (n > 0) letGo(n, false)
  ready.clear()
  const all = leaving
  leaving = []
  return Promise.all(all.map(leave))
}
/** `done`: one letter of the page is dealt with, also when there is no answer to it. */
const send = (done = false) => {
  const letters = out
  out = []
  if (letters.length || done) postMessage({ letters, drafts: open.size, done }, { transfer: letters.flatMap(l => [l.head.buffer, l.body.buffer]) })
}

/** All drafts that no other tab holds. Gives the number of those that one holds. */
const find = async () => {
  const ours = new Set([...open.values()].map(f => f.path)), all: string[] = [], held = new Set<string>()
  try {
    for await (const [name, file] of (await folder() as any).entries()) {
      const path = `${DIR}/${name}`
      if (file.kind !== 'file' || ours.has(path)) continue
      all.push(name)
      try { hold(path, await file.createSyncAccessHandle(), (await file.getFile()).lastModified) } catch (x) { if (trouble(x) === EXISTS) held.add(name.slice(0, name.lastIndexOf('-'))) }
    }
  } catch { /* There is no store, so there are no drafts. The first one that is refused says why. */ }
  names = encoder.encode(all.map(n => `${n}\n`).join(''))
  e.desk_find(desk)
  await tidy()
  return held.size
}
/** Letters go in between: none waits for a tab that is going away. A later look takes over from an earlier one. */
const findAll = async (left = TRIES, look = ++looks) => {
  if (look !== looks) return
  const held = await find()
  if (held && left) setTimeout(() => then(() => findAll(left - 1, look)), TRY_EACH)
  else e.desk_elsewhere(held)
  send()
}

/** A write into a file that was deleted meanwhile is no error, at least in Chromium. */
const look = async (all: [number, Open][]) => {
  for (const [n, f] of all) if (!await isThere(f.path)) {
    open.delete(n)
    bytes.lend([encoder.encode(f.path)], (at, size) => e.desk_lost(desk, at, size))
  }
}

const act = async ({ head, body }: Letter) => {
  const room = e.blood_alloc(512, 16) >>> 0
  for (let turn = 0; turn < 100; turn++) {
    const n = bytes.lend([head], (at, size) => e.desk_wants(desk, at, size, turn, room, 512))
    if (!n) break
    const path = bytes.text(room, n)
    await create(path)
    if (ready.get(path) !== -EXISTS) break
  }
  e.blood_free(room, 512)
  const before = new Map([...open].map(([n, f]) => [n, f.at]))
  bytes.lend([head, body], (h, hn, b, bn) => e.desk_do(desk, h, hn, b, bn))
  await look([...open].filter(([n, f]) => before.get(n) !== f.at))
  send()
  await tidy()
  send(true)
}

/** One after the other. A program that broke is of no use any more: the page starts another worker. */
let line: Promise<unknown> = (async () => {
  const r = await fetch(new URL('drafts.wasm', self.location.href))
  if (!r.ok) throw new Error(`drafts.wasm: ${r.status}`)
  e = (await WebAssembly.instantiate(await r.arrayBuffer(), { env: store })).instance.exports
  desk = e.desk_open()
})()
// The first letter tells the page. Until it comes this is no error of the page.
line.catch(() => {})
const then = (f: () => Promise<unknown>) => { line = line.then(f).catch(x => { postMessage({ broken: String(x) }); self.close() }) }

onmessage = ({ data }: MessageEvent<Letter | 'find' | 'bye'>) => then(
  data === 'find' ? () => findAll() : data === 'bye' ? async () => { e.desk_close(desk); await tidy(); self.close() } : () => act(data))
setInterval(() => { if (open.size) then(async () => { await look([...open]); send() }) }, LOOK_EACH)
