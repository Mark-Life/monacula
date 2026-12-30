// Makes the cases the checkers run, from Pierre's own WebAssembly.
// usage: bun cases.ts <pierre highlights folder> samples <out>
//        bun cases.ts <pierre highlights folder> random <out> <seed> <rounds>
import { isUtf8 } from 'node:buffer';
import { writeFileSync } from 'node:fs';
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

/** Three edits in the middle of Pierre's live document: its own lines, its own tokens. The staging buffer holds the
 *  edit header where the typed text is read from, so those are the bytes the document gets. */
function live(p: Pierre, lang: number, src: Uint8Array) {
  const { ex } = p.instance();
  const memory = () => new Uint8Array(ex.memory.buffer);
  const enc = new TextEncoder();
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
  // Records are of whole UTF-8 characters and lines end at LF: documents with other ends are not comparable.
  return /\r(?!\n)/.test(new TextDecoder().decode(src)) || !isUtf8(src) ? undefined : versions;
}

const isLetter = (b: number) => (b >= 65 && b <= 90) || (b >= 97 && b <= 122);

/** A sample's lines, each ending after a letter and half a character. With zeros behind it 0xd7 is no letter, with other
 *  bytes it can be one: a lexer that reads past the end shows it. */
const halves = (p: Pierre, lang: number, src: Uint8Array): Case[] => lines(src)
  .map(line => concat([line.subarray(0, line.findLastIndex(isLetter) + 1), Uint8Array.of(0xd7)]))
  .filter(line => line.length > 1)
  .slice(0, 8)
  .map(line => ({ mode: MODE.whole, lang, src: line, lines: whole(p, lang, line) }));

/** Every sample of Pierre's tests: as one line, line by line, cut in a character, and edited in a live document. */
const fromSamples = (p: Pierre): Case[] => p.samples.flatMap(({ lang, code }) => [
  { mode: MODE.whole, lang, src: code, lines: whole(p, lang, code) },
  { mode: MODE.stream, lang, src: code, lines: stream(p, lang, code).lines },
  ...halves(p, lang, code),
  ...(live(p, lang, code) ?? []),
]);

if (import.meta.main) {
  const [source, what, to, a, b] = process.argv.slice(2);
  const p = await load(source);
  const cases = what === 'samples' ? fromSamples(p) : random(p, Number(a), Number(b));
  writeFileSync(to, encode(cases));
  console.log({ cases: cases.length, to });
}
