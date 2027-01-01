// bun site/check.ts FOLDER [chromium | firefox | webkit | none] [FOLDER FOR PICTURES]: links, sizes, names, then the site in a browser.
// The browsers: sh web/check/get.sh chromium
import { resolve } from 'node:path'
import { checkFiles } from './check/files.ts'
import { checkNames } from './check/names.ts'
import type { Kind } from '../web/check/rig.ts'

const [folder, kind = 'chromium', pictures] = process.argv.slice(2) as [string, (Kind | 'none')?, string?]
const results = [checkFiles(resolve(folder)), checkNames()]
for (const r of results) { console.log(`note  ${r.note}`); for (const w of r.wrong) console.log(`WRONG ${w}`) }
const good = results.every(r => r.wrong.length === 0)
const seen = kind === 'none' || await (await import('./check/browser.ts')).checkBrowser(resolve(folder), kind, pictures)
process.exit(good && seen ? 0 : 1)
