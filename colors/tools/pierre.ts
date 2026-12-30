// Pierre's own WebAssembly in the current runtime: the reference every case is made from.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const classes = [/^\p{ID_Start}$/u, /^\p{ID_Continue}$/u];

export async function load(source: string) {
  const root = resolve(source);
  const module = new WebAssembly.Module(readFileSync(`${root}/dist/highlights.wasm`));
  const languages: Record<string, number> = (await import(pathToFileURL(`${root}/lib/languages.ts`).href)).default;
  const exports = await import(pathToFileURL(`${root}/test/_samples.ts`).href);
  const samples = Object.entries((exports.samples ?? exports.default) as Record<string, any>)
    .map(([name, v]) => ({ lang: languages[name], code: new TextEncoder().encode(v.code ?? v.source ?? v) }))
    .filter(s => s.lang !== undefined);
  const instance = () => {
    let ex: any;
    const is = (p: number, n: number, k: number) => {
      const b = new Uint8Array(ex.memory.buffer);
      const cp = n === 2 ? ((b[p] & 31) << 6) | (b[p + 1] & 63)
        : n === 3 ? ((b[p] & 15) << 12) | ((b[p + 1] & 63) << 6) | (b[p + 2] & 63)
        : ((b[p] & 7) << 18) | ((b[p + 1] & 63) << 12) | ((b[p + 2] & 63) << 6) | (b[p + 3] & 63);
      return cp <= 0x10ffff && classes[k].test(String.fromCodePoint(cp)) ? 1 : 0;
    };
    ex = new WebAssembly.Instance(module, { env: {
      lex_line: () => 0, fence_language: () => 0, fence_lex: () => 0,
      is_id_start: (p: number, n: number) => is(p, n, 0), is_id_continue: (p: number, n: number) => is(p, n, 1),
    } }).exports;
    const at = ex.inputPtr.value as number;
    const run = (lang: number, src: Uint8Array, call: () => void) => {
      const need = at + src.length + 96 - ex.memory.buffer.byteLength;
      if (need > 0) ex.memory.grow(Math.ceil(need / 65536));
      const u = new Uint8Array(ex.memory.buffer), view = new DataView(ex.memory.buffer);
      u.set(src, at); u.fill(0, at + src.length, at + src.length + 32);
      u[0] = lang; u[1] = 5; view.setUint32(2, src.length, true);
      call();
      const out = new DataView(ex.memory.buffer);
      return new Uint8Array(ex.memory.buffer.slice(out.getUint32(6, true), out.getUint32(6, true) + out.getUint32(10, true)));
    };
    return {
      ex,
      whole: (lang: number, src: Uint8Array) => run(lang, src, () => ex.highlight()),
      chunk: (lang: number, src: Uint8Array, reset: boolean) => run(lang, src, () => ex.highlightStream(reset ? 1 : 0)),
    };
  };
  return { languages, samples, instance, count: Math.max(...Object.values(languages)) + 1 };
}

export type Pierre = Awaited<ReturnType<typeof load>>;
