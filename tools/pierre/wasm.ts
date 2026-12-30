// Builds only the all-language module; Pierre's build script also builds one for each language.
// usage: bun wasm.ts <pierre highlights folder>
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(process.argv[2]);
const { transformWat, wat2wasm, optimizeWasm } = await import(pathToFileURL(`${root}/scripts/build.ts`).href);
const source = pathToFileURL(`${root}/src/highlights.wat`);
mkdirSync(`${root}/dist`, { recursive: true });
writeFileSync(`${root}/dist/highlights.wasm`, optimizeWasm(wat2wasm(source.pathname, transformWat(source).code)));
