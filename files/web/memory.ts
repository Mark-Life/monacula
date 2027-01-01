// Bytes in and out of a program in Blood.
export type Letter = { head: Uint8Array<ArrayBuffer>, body: Uint8Array<ArrayBuffer> }

export const memory = (exports: () => any) => {
  // Only now: more memory is another buffer.
  const at = (from: number, n: number) => new Uint8Array(exports().memory.buffer as ArrayBuffer, from >>> 0, n >>> 0)
  const text = (from: number, n: number) => new TextDecoder().decode(at(from, n))
  /** Lends the program these bytes for one call. Each is a place and a length there. */
  const lend = <T>(parts: Uint8Array[], call: (...places: number[]) => T): T => {
    const e = exports(), places = parts.map(p => p.length ? e.blood_alloc(p.length, 16) >>> 0 : 0)
    if (places.some((p, i) => !p && parts[i].length)) throw new Error('no memory left')
    parts.forEach((p, i) => { if (p.length) at(places[i], p.length).set(p) })
    const given = call(...places.flatMap((p, i) => [p, parts[i].length]))
    places.forEach((p, i) => { if (p) e.blood_free(p, parts[i].length) })
    return given
  }
  return { at, text, lend }
}
