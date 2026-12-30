// Random texts and edits, with what Pierre gives for them.
import { stream, whole } from './cases.ts';
import { concat, lines, MODE, type Case } from './expect.ts';
import type { Pierre } from './pierre.ts';

const PIECES = ['`', '${', '"', "'", '/*', '*/', '<!--', '-->', '```js\n', '```\n', '{{', '}}', '\\', '\0', '\r', '\r\n', '\n', '(', ')', '[', ']', '{', '}',
  '<', '>', '</', '/>', '<script>', '<style>', '#', '//', '--', '=', ':', ';', ',', '.', ' ', '  ', '\t', '<<EOF\n', 'EOF\n', '@"', '"""', "'''", 'r#"', '[[', ']]',
  '%{', '?>', '<?php ', '{-', '-}', '(*', '*)', '=begin\n', '=end\n', '- ', '| ', '> ', '\u{1F388}', 'é', '漢', ' ', '﻿'];

export function random(p: Pierre, seed: number, rounds: number): Case[] {
  let state = seed >>> 0 || 1;
  const rnd = (n: number) => { state ^= state << 13; state >>>= 0; state ^= state >>> 17; state ^= state << 5; state >>>= 0; return state % n; };
  const enc = new TextEncoder();
  const pool = p.samples.map(s => s.code).filter(c => c.length < 6000);
  const piece = () => enc.encode(PIECES[rnd(PIECES.length)]);
  const part = (own: Uint8Array) => {
    const from = rnd(3) ? own : pool[rnd(pool.length)];
    const a = rnd(from.length);
    return from.subarray(a, a + 1 + rnd(rnd(4) ? 120 : 1500));
  };
  const text = (own: Uint8Array): Uint8Array => concat(Array.from({ length: 1 + rnd(8) }, () => {
    const what = rnd(16);
    if (what < 8) return part(own);
    if (what < 12) return piece();
    // Deep nesting, long runs and long lines.
    if (what === 12) return concat(Array(1 + rnd(rnd(5) ? 40 : 700)).fill(piece()));
    if (what === 13) return part(own).map(c => (c === 10 || c === 13 ? 32 : c));
    if (what === 14) return Uint8Array.from({ length: 1 + rnd(40) }, () => rnd(256));
    return part(own).map(c => (rnd(20) ? c : 32 + rnd(95)));
  }));
  const edit = (src: Uint8Array, own: Uint8Array) => {
    const a = rnd(src.length + 1), b = Math.min(src.length, a + (rnd(3) ? 0 : rnd(rnd(5) ? 20 : 400)));
    const insert = rnd(4) === 0 ? new Uint8Array() : rnd(2) ? piece() : text(own).subarray(0, rnd(200));
    return concat([src.subarray(0, a), insert, src.subarray(b)]);
  };
  const out: Case[] = [];
  for (let round = 0; round < rounds; round++) {
    for (let lang = 0; lang < p.count; lang++) {
      const own = p.samples.find(s => s.lang === lang)?.code ?? pool[rnd(pool.length)];
      let src = text(own);
      const one = p.instance();
      out.push({ mode: MODE.whole, lang, src, lines: whole(p, lang, src) });
      out.push({ mode: MODE.stream, lang, src, lines: stream(p, lang, src, one).lines });
      for (let k = 0; k < 4; k++) {
        src = edit(src, own);
        if (!lines(src).length) break;
        out.push({ mode: MODE.next, lang, src, lines: stream(p, lang, src).lines });
      }
    }
  }
  return out;
}
