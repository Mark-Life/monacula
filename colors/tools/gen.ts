// Writes colors/gen (all but runtime.blood) and languages/gen from a checkout of @pierre/highlights.
// usage: bun gen.ts <path to packages/highlights, with its dependencies installed> [out folder]
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CORE, TWINS } from './core.ts';
import { kinds, names, unicode } from './tables.ts';
import { translate } from './wat2blood.ts';

const [source, to] = process.argv.slice(2);
if (!source) throw Error('usage: bun gen.ts <pierre highlights folder> [out folder]');
const root = resolve(source);
const out = resolve(to ?? new URL('../..', import.meta.url).pathname);
const build = await import(pathToFileURL(`${root}/scripts/build.ts`).href);
const src = build.transformWat(pathToFileURL(`${root}/src/highlights.wat`));
const number = (name: string): number => src.languages[name] ?? (() => { throw Error(`no language ${name}`); })();
const { core, more } = translate(src, CORE.map(number), TWINS.map(number));
core.set('names.blood', names(src, build));
core.set('kinds.blood', kinds(src, build));
core.set('unicode.blood', unicode());

const save = (folder: string, files: Map<string, string>) => {
  mkdirSync(folder, { recursive: true });
  for (const old of readdirSync(folder)) if (old.endsWith('.blood') && old !== 'runtime.blood' && !files.has(old)) rmSync(`${folder}/${old}`);
  for (const [name, text] of files) writeFileSync(`${folder}/${name}`, text);
  console.log({ folder, files: files.size, lines: [...files.values()].reduce((n, t) => n + t.split('\n').length, 0) });
};
save(`${out}/colors/gen`, core);
save(`${out}/languages/gen`, more);
