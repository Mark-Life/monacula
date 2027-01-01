// Finds the number `mix` for a word table: with it no two words share one of the 256 places. See `words.blood`.
// usage: bun mix.ts word word ...
const words = [...new Set(process.argv.slice(2).flatMap(w => w.split(/\s+/)).filter(Boolean))];
const key = (w: string) => { const b = Buffer.from(w).subarray(0, 8); return b.reduceRight((k, x) => (k << 8n) | BigInt(x), 0n) << BigInt(64 - 8 * b.length); };
const keys = words.map(key);
const twins = words.filter((_, i) => keys.indexOf(keys[i]) !== i);
if (twins.length) throw Error(`the first eight letters are not enough: ${twins}`);
if (words.some(w => w.length < 2 || w.length > 16)) throw Error('a word has 2 to 16 letters');
let state = 88172645463325252n;
const next = () => { for (const by of [13n, -7n, 17n]) state = BigInt.asUintN(64, state ^ (by > 0n ? state << by : state >> -by)); return state | 1n; };
for (let tries = 1; ; tries++) {
  const mix = next();
  if (new Set(keys.map(k => BigInt.asUintN(64, k * mix) >> 56n)).size === keys.length) { console.log(words.length, 'words,', tries, 'tries: 0x' + mix.toString(16).padStart(16, '0').replace(/(.{4})(?=.)/g, '$1_')); break; }
}
