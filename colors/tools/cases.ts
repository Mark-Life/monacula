// Makes the cases the checker runs, from Pierre's own WebAssembly.
// usage: bun cases.ts <pierre highlights folder> ref <out> <reference.bin>   (records written by bench/port: every one is made again and compared)
//        bun cases.ts <pierre highlights folder> random <out> <seed> <rounds>
import { isUtf8 } from 'node:buffer';
import { readFileSync, writeFileSync } from 'node:fs';
import { BLANKS_FREE, concat, encode, fromRecords, inkEnd, lines, MODE, tokens, type Case, type Token } from './expect.ts';
import { load, type Pierre } from './pierre.ts';
import { random } from './random.ts';

export const stream = (p: Pierre, lang: number, src: Uint8Array, h = p.instance()) => {
  const records = lines(src).map((line, i) => h.chunk(lang, line, i === 0));
  return { records: concat(records), lines: lines(src).map((line, i) => fromRecords(line, records[i])) };
};

/** A text as one line: only a break at its very end is left out. */
export const whole = (p: Pierre, lang: number, src: Uint8Array): Token[][] => [fromRecords(src, p.instance().whole(lang, src))];

/** UTF-16 column to byte offset, counted as Pierre counts it: also for bytes that are no UTF-8. */
function byteColumns(line: Uint8Array): (units: number) => number {
  const at = [0];
  line.forEach((b, i) => {
    if ((b & 0xc0) === 0x80) return;
    let next = i + 1;
    while (next < line.length && (line[next] & 0xc0) === 0x80) next++;
    at.push(...(b >= 0xf0 ? [next, next] : [next]));
  });
  return units => at[Math.min(units, at.length - 1)];
}

/** The three edits of the reference, made again in Pierre's live document: its own lines, its own tokens. The reference
 *  passes the edit header as the typed text, so those are the bytes the documents hold. */
function live(p: Pierre, lang: number, src: Uint8Array, expected: Uint8Array) {
  const { ex } = p.instance();
  const memory = () => new Uint8Array(ex.memory.buffer);
  const enc = new TextEncoder();
  const made: Uint8Array[] = [];
  const versions: Case[] = [];
  const look = (mode: number) => {
    const rows: Uint8Array[] = [], expectedLines: Token[][] = [];
    const count = ex.liveLineCount();
    for (let i = 0; i < count; i++) {
      const n = ex.liveLineTokCount(i), length = ex.liveLineLen(i), wide = (ex.liveLineFlags(i) & 4) !== 0, term = ex.liveLineFlags(i) & 3;
      const text = ex.liveLineTextPtr(i), tokenAt = ex.liveLineTokPtr(i);
      const content = memory().slice(text, text + ex.liveLineByteLen(i));
      const tail = i === count - 1 ? [] : term === 2 ? [13, 10] : [10];
      rows.push(concat([content, Uint8Array.from(tail)]));
      const head = new Uint32Array([length, n]);
      made.push(new Uint8Array(head.buffer), memory().slice(tokenAt, tokenAt + n * (wide ? 8 : 4)));
      const view = new DataView(ex.memory.buffer);
      const column = byteColumns(content);
      expectedLines.push(tokens(rows[i], Array.from({ length: n }, (_, k): [number, number] => {
        const x = view.getUint32(tokenAt + k * (wide ? 8 : 4), true);
        const end = wide ? x : x & 0xffffff, kind = wide ? view.getUint32(tokenAt + k * 8 + 4, true) & 0xffff : x >>> 24;
        return [column(end), kind === 255 ? 0xffff : kind];
      })));
    }
    const code = concat(rows);
    versions.push({ mode: mode | BLANKS_FREE, lang, src: code, lines: expectedLines.slice(0, lines(code).length) });
  };
  let at = ex.liveStage(src.length);
  memory().set(src, at); ex.liveInitDoc(at, src.length, lang); ex.liveRun(0x7fffffff, 0, 0); look(MODE.stream);
  for (const insert of ['"', '/*', '\n<x>`${']) {
    const t = enc.encode(insert), row = ex.liveLineCount() >> 1;
    at = ex.liveStage(28 + t.length);
    const view = new DataView(ex.memory.buffer);
    [1, row, 0, row, 0, 0, t.length].forEach((v, i) => view.setUint32(at + i * 4, v, true));
    memory().set(t, at + 28);
    ex.liveApplyEdits(at, 0); ex.liveRun(0x7fffffff, 0, 0); look(MODE.next);
  }
  if (!Buffer.from(concat(made)).equals(Buffer.from(expected))) throw Error('live: made again, the dump differs');
  // Records are of whole UTF-8 characters and lines end at LF: documents with other ends are not comparable.
  return /\r(?!\n)/.test(new TextDecoder().decode(src)) || !isUtf8(src) ? undefined : versions;
}

function fromReference(p: Pierre, file: string): Case[] {
  const b = new Uint8Array(readFileSync(file)), view = new DataView(b.buffer);
  const out: Case[] = []; const skipped = { lineRecords: 0, liveOtherLineEnds: 0, pierreDependsOnHistory: 0 }; const same = { stream: 0, whole: 0, live: 0 };
  let at = 4;
  for (let i = 0; i < view.getUint32(0, true); i++) {
    const [kind, lang, n, m] = [0, 4, 8, 12].map(k => view.getUint32(at + k, true));
    const src = b.slice(at + 16, at + 16 + n), rec = b.slice(at + 16 + n, at + 16 + n + m);
    at += 16 + n + m;
    if (kind === 2) { skipped.lineRecords++; continue; }
    if (kind === 3) { const v = live(p, lang, src, rec); if (v) { out.push(...v); same.live++; } else skipped.liveOtherLineEnds++; continue; }
    const made = kind === 1 ? stream(p, lang, src) : { records: p.instance().whole(lang, src), lines: whole(p, lang, src) };
    if (Buffer.from(made.records).equals(Buffer.from(rec))) same[kind === 1 ? 'stream' : 'whole']++;
    // Pierre's whole mode can depend on what its instance ran before: the case keeps what a new instance gives.
    else if (kind === 0) skipped.pierreDependsOnHistory++;
    else throw Error(`case ${i}: made again, the records differ`);
    out.push({ mode: kind === 1 ? MODE.stream : MODE.whole, lang, src, lines: made.lines });
  }
  console.log({ file, cases: out.length, recordsEqualToReference: same, skipped });
  return out;
}

if (import.meta.main) {
  const [source, what, to, a, b] = process.argv.slice(2);
  const p = await load(source);
  const cases = what === 'ref' ? fromReference(p, a) : random(p, Number(a), Number(b));
  writeFileSync(to, encode(cases));
  console.log({ cases: cases.length, to });
}
