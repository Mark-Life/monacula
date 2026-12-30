// Writes colors/gen (all but runtime.blood) from a checkout of @pierre/highlights.
// usage: bun gen.ts <path to packages/highlights, with its dependencies installed> [out folder]
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { kinds, names, unicode } from './tables.ts';
import { translate } from './wat2blood.ts';

const [source, to] = process.argv.slice(2);
if (!source) throw Error('usage: bun gen.ts <pierre highlights folder> [out folder]');
const root = resolve(source);
const out = resolve(to ?? new URL('../gen', import.meta.url).pathname);
const build = await import(pathToFileURL(`${root}/scripts/build.ts`).href);
const src = build.transformWat(pathToFileURL(`${root}/src/highlights.wat`));
const files = translate(src);
files.set('names.blood', names(src, build));
files.set('kinds.blood', kinds(src, build));
files.set('unicode.blood', unicode());

mkdirSync(out, { recursive: true });
for (const old of readdirSync(out)) if (old.endsWith('.blood') && old !== 'runtime.blood' && !files.has(old)) rmSync(`${out}/${old}`);
for (const [name, text] of files) writeFileSync(`${out}/${name}`, text);
console.log({ files: files.size, lines: [...files.values()].reduce((n, t) => n + t.split('\n').length, 0) });
