// Turns Pierre's output into the tokens a line must have: the form `colors` promises.
export type Token = { kind: number; len: number };

const GAP = 0xffff;

export function lines(src: Uint8Array): Uint8Array[] {
  const r: Uint8Array[] = [];
  for (let a = 0; a < src.length;) { let b = src.indexOf(10, a); b = b < 0 ? src.length : b + 1; r.push(src.subarray(a, b)); a = b; }
  return r;
}

export function inkEnd(line: Uint8Array): number {
  let n = line.length;
  if (n && line[n - 1] === 10) { n--; if (n && line[n - 1] === 13) n--; }
  return n;
}

/** Byte ends and ids to tokens: ends move to a character boundary, a gap takes the kind before it, equal neighbours join. */
export function tokens(line: Uint8Array, ends: [number, number][]): Token[] {
  const out: Token[] = []; const stop = inkEnd(line); let done = 0;
  for (const [to, id] of ends) {
    let end = Math.min(to, stop);
    while (end < stop && (line[end] & 0xc0) === 0x80) end++;
    if (end <= done) continue;
    const kind = id !== GAP ? id & 255 : (out.at(-1)?.kind ?? 0);
    const last = out.at(-1);
    if (last && last.kind === kind) last.len += end - done; else out.push({ kind, len: end - done });
    done = end;
  }
  return out;
}

export function fromRecords(line: Uint8Array, records: Uint8Array): Token[] {
  const view = new DataView(records.buffer, records.byteOffset, records.length);
  return tokens(line, Array.from({ length: records.length / 6 }, (_, i) => [view.getUint32(i * 6, true), view.getUint16(i * 6 + 4, true)]));
}

export const concat = (xs: Uint8Array[]) => {
  const out = new Uint8Array(xs.reduce((n, x) => n + x.length, 0));
  xs.reduce((at, x) => (out.set(x, at), at + x.length), 0);
  return out;
};
const words = (xs: number[]) => new Uint8Array(new Uint32Array(xs).buffer);

/** `stream`: a text lexed line by line. `whole`: the text as one line. `next`: the text of the case before, edited. */
export const MODE = { stream: 0, whole: 1, next: 2 } as const;
/** Added to a mode: the kind of the blanks a line starts with is not compared. Pierre's live documents give them the kind
 *  the line above ended with, its streams give none, and `colors` follows the streams. */
export const BLANKS_FREE = 4;
export type Case = { mode: number; lang: number; src: Uint8Array; lines: Token[][] };

export function encode(cases: Case[]): Uint8Array {
  return concat([words([cases.length]), ...cases.flatMap(c => [
    words([c.mode, c.lang, c.src.length, c.lines.length]), c.src,
    words(c.lines.flatMap(l => [l.length, ...l.flatMap(t => [t.kind, t.len])])),
  ])]);
}
