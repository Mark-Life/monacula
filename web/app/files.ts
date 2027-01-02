// The files that the user has picked or dropped, as paths for the app: `/NUMBER/NAME`. It does deeds and decides nothing: the rules are in `files/reach.blood`.
// The browser gives a handle for each file. They stay in IndexedDB, so a tab finds its file again after a reload.

type Row = { id: string, name: string, handle: FileSystemFileHandle, used: number, listed: boolean }
type Job = { release?: () => void, stream?: FileSystemWritableFileStream, opens?: boolean }
/** See `told_of` in `site.blood`. */
export type Answer = { how: number, size?: number, modified?: number, bytes?: Uint8Array }
declare global {
  interface FileSystemHandle { queryPermission(x: { mode: string }): Promise<string>, requestPermission(x: { mode: string }): Promise<string> }
}

const OVER = 0, ASK = 1, TAKE = 2, SEE = 3, READ = 4, WRITE = 5, SWAP = 6, HAND = 7
const DONE = 0, SEEN = 1, BYTES = 2, MISSING = 3, DENIED = 4, UNASKED = 5, FULL = 6, BROKEN = 7
const WHY: Record<string, number> = { NotFoundError: MISSING, NoModificationAllowedError: DENIED, NotAllowedError: DENIED, NotReadableError: DENIED, AbortError: DENIED, QuotaExceededError: FULL }
/** So many files of before the list shows, and so many handles stay. */
const RECENT = 50, KEPT = 200

/** Can this browser write into a file of the user? */
export const reaches = 'showSaveFilePicker' in globalThis

const store = () => {
  const wait = <T>(r: IDBRequest<T>) => new Promise<T>((done, fail) => { r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error) })
  let base: Promise<IDBDatabase> | undefined
  const open = () => base ??= (() => { const r = indexedDB.open('files', 1); r.onupgradeneeded = () => r.result.createObjectStore('rows', { keyPath: 'id' }); return wait(r) })()
  return async <T>(mode: IDBTransactionMode, act: (rows: IDBObjectStore) => IDBRequest<T>) => wait(act((await open()).transaction('rows', mode).objectStore('rows')))
}

/** `heard`: how a deed went. `listed`: the files of before, the last one first. */
export function files({ heard, listed }: { heard: (job: number, a: Answer) => void, listed: (paths: string[]) => void }) {
  const ask = store(), known = new Map<string, Row>(), jobs = new Map<number, Job>()
  const pathOf = (r: Row) => `/${r.id}/${r.name}`
  const all = () => ask<Row[]>('readonly', rows => rows.getAll()).catch(() => [...known.values()])
  const write = async (r: Row) => { known.set(r.id, r); await ask('readwrite', rows => rows.put(r)).catch(() => {}) }
  const tell = async () => listed((await all()).filter(r => r.listed).sort((a, b) => b.used - a.used).slice(0, RECENT).map(pathOf))
  /** While a tab has the file, no other one forgets its handle. */
  const hold = (r: Row) => { if (!known.has(r.id)) void navigator.locks.request(`open:${r.id}`, { mode: 'shared' }, () => new Promise(() => {})); known.set(r.id, r); return r }
  const held = async () => new Set((await navigator.locks.query()).held!.map(l => l.name))
  const drop = async (rows: Row[]) => { for (const r of rows) { known.delete(r.id); await ask('readwrite', all => all.delete(r.id)).catch(() => {}) } }

  /** The path of a file, the same one in all tabs. */
  const add = (handle: FileSystemFileHandle) => navigator.locks.request('files', async () => {
    const rows = await all(), here = [...known.values()].filter(r => !rows.some(x => x.id === r.id))
    for (const r of [...rows, ...here]) if (await r.handle.isSameEntry(handle)) return pathOf(hold(r))
    if (rows.length >= KEPT) { const busy = await held(); await drop(rows.sort((a, b) => a.used - b.used).filter(r => !busy.has(`open:${r.id}`)).slice(0, rows.length - KEPT + 1)) }
    const r = hold({ id: Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join(''), name: handle.name, handle, used: Date.now(), listed: false })
    await write(r)
    return pathOf(r)
  }) as Promise<string>

  const rowOf = async (path: string) => {
    const id = path.split('/')[1]!, r = known.get(id) ?? await ask<Row | undefined>('readonly', rows => rows.get(id)).catch(() => undefined)
    return r && hold(r)
  }
  const list = async (r: Row, listed: boolean) => { await write({ ...r, used: listed ? Date.now() : r.used, listed }); await tell() }
  const seen = (f: File, how: number, bytes?: Uint8Array): Answer => ({ how, size: f.size, modified: f.lastModified, bytes })
  const read = async (handle: FileSystemFileHandle, tries = 3): Promise<Answer> => {
    const f = await handle.getFile()
    // It changed between the two calls.
    try { return seen(f, BYTES, new Uint8Array(await f.arrayBuffer())) } catch (x) { if (tries > 1 && (x as Error).name === 'NotReadableError') return read(handle, tries - 1); throw x }
  }
  /** One save of a file at a time, in all tabs. */
  const lock = (job: Job, r: Row) => new Promise<void>((got, fail) => { navigator.locks.request(`save:${r.id}`, () => new Promise<void>(done => { job.release = done; got() })).catch(fail) })

  const act = async (job: Job, kind: number, path: string, bytes: Uint8Array): Promise<Answer> => {
    const r = await rowOf(path)
    if (!r) return { how: MISSING }
    const { handle } = r
    if (kind === ASK || kind === TAKE) {
      // Without a click or a key before it the browser throws.
      if (await handle.requestPermission({ mode: kind === ASK ? 'read' : 'readwrite' }).catch(() => '') !== 'granted') return { how: UNASKED }
      if (kind === TAKE) await lock(job, r); else job.opens = true
      return { how: DONE }
    }
    if (kind === SEE || kind === READ) {
      if (await handle.queryPermission({ mode: 'read' }) !== 'granted') return { how: UNASKED }
      const a = kind === SEE ? seen(await handle.getFile(), SEEN) : await read(handle)
      if (kind === READ && job.opens) await list(r, true)
      return a
    }
    if (kind === WRITE) { job.stream = await handle.createWritable(); await job.stream.write(bytes as Uint8Array<ArrayBuffer>) }
    if (kind === SWAP) { await job.stream!.close(); job.stream = undefined; await list(r, true) }
    return { how: DONE }
  }

  const hand = (name: string, bytes: Uint8Array) => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/octet-stream' }))
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
  }

  const deed = async (n: number, kind: number, path: string, bytes: Uint8Array) => {
    if (!jobs.has(n)) jobs.set(n, {})
    const job = jobs.get(n)!
    if (kind === OVER) { jobs.delete(n); await job.stream?.abort().catch(() => {}); job.release?.(); return }
    let a: Answer
    try { if (kind === HAND) { hand(path, bytes); await undefined; a = { how: DONE } } else a = await act(job, kind, path, bytes) } catch (x) {
      a = { how: WHY[(x as Error).name] ?? BROKEN }
      if (a.how === MISSING && job.opens) { const r = known.get(path.split('/')[1]!); if (r) await list(r, false) }
    }
    heard(n, a)
  }
  const forget = async () => {
    const rows = await all(), busy = await held()
    await drop(rows.filter(r => !busy.has(`open:${r.id}`)))
    for (const r of rows) if (busy.has(`open:${r.id}`)) await write({ ...r, listed: false })
    await tell()
  }
  return { add, deed, forget, tell }
}
