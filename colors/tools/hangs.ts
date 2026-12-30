// Looks for inputs that make one of Pierre's lexers loop for ever: the translation would loop too.
// usage: bun hangs.ts <pierre highlights folder> [languages from] [languages to]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { load } from './pierre.ts';

const SPECIAL = [0, 1, 9, 11, 12, 13, 26, 27, 32, 127, 128, 160, 194, 239, 255, ...Array.from('"\'`\\<>{}()[]*/#$%&|^~!?=+-:;,.@_', c => c.charCodeAt(0))];
const BEFORE = ['', 'a', 'a ', '  ', 'a_', 'Y_', 'a b_', 'x = ', '- ', '.. ', '# ', '<a ', '"', "'", '/* ', '{{ ', '`', '$', '\\', '1', '::', 'a.', '@', '%'];
const NESTS = ['(', '[', '{', '<li>', '<li>N', '<a ', '${', '`', '`${', '#{', '"#{', '/*', '(*', '{-', '<!--', '[[', '{{', '{%', '%{', '$(', '<<', '- ', '> ', ' @try', '@if (a) {', ')', ']', '}', '>', '"', "'", '\n'];
const AFTER = ['', 'a', ' a', '\n'];

async function inputs(source: string, lang: number) {
  const p = await load(source);
  const own = p.samples.find(s => s.lang === lang)?.code ?? new Uint8Array();
  let seed = lang + 1;
  const rnd = (n: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return n ? (seed >>> 8) % n : 0; };
  const enc = new TextEncoder();
  const made: Uint8Array[] = [];
  for (const a of BEFORE) for (const s of SPECIAL) for (const b of AFTER) made.push(Uint8Array.from([...enc.encode(a), s, ...enc.encode(b)]));
  for (const s of SPECIAL) for (const t of SPECIAL) made.push(Uint8Array.from([97, 95, s, t]), Uint8Array.from([s, t, 97]));
  for (let i = 0; i < 3000 && own.length; i++) {
    const a = rnd(own.length), from = own.lastIndexOf(10, a) + 1;
    made.push(Uint8Array.from([...own.subarray(from, a), SPECIAL[rnd(SPECIAL.length)], ...(rnd(3) ? [] : [SPECIAL[rnd(SPECIAL.length)]]), ...own.subarray(a, a + rnd(60))]));
  }
  const piece = () => { const a = rnd(own.length); return own.length && rnd(2) ? own.subarray(a, a + 1 + rnd(12)) : enc.encode(NESTS[rnd(NESTS.length)]); };
  // Deep nesting: over the 512 or 1,024 levels that the lexers keep, then a random end.
  for (let i = 0; i < 1200; i++) {
    const part = Buffer.concat(Array.from({ length: 1 + rnd(3) }, piece));
    const end = own.length ? rnd(own.length) : 0;
    made.push(Uint8Array.from([...Buffer.concat(Array(rnd(3) ? 520 : 1030).fill(part)), ...piece(), ...own.subarray(end, end + rnd(120)), ...piece()]));
  }
  return { p, made };
}

if (isMainThread) {
  const [source, first, last] = process.argv.slice(2);
  const count = (await load(source)).count;
  const found: { lang: number; input: string }[] = [];
  for (let lang = Number(first ?? 0); lang < Math.min(count, Number(last ?? count)); lang++) {
    for (let from = 0, tries = 0; from >= 0 && tries < 4; tries++) {
      const at = new Int32Array(new SharedArrayBuffer(4));
      from = await new Promise<number>(done => {
        const w = new Worker(new URL(import.meta.url), { workerData: { source, lang, from, at } });
        let seen = -1;
        const watch = setInterval(() => {
          const now = Atomics.load(at, 0);
          if (now !== seen) { seen = now; return; }
          clearInterval(watch);
          w.terminate();
          inputs(source, lang).then(({ made }) => { found.push({ lang, input: JSON.stringify(Buffer.from(made[now]).toString('latin1')).replace(/^(.{60}).*(.{60})$/, `$1 ... ${made[now].length} bytes ... $2`) }); console.log(found.at(-1)); done(now + 1); });
        }, 1500);
        w.on('message', () => { clearInterval(watch); done(-1); });
      });
    }
  }
  console.log({ hangs: found.length, languages: [...new Set(found.map(f => f.lang))] });
} else {
  const { source, lang, from, at } = workerData;
  const { p, made } = await inputs(source, lang);
  const h = p.instance();
  for (let i = from; i < made.length; i++) { Atomics.store(at, 0, i); h.chunk(lang, made[i], true); }
  parentPort!.postMessage('done');
}
