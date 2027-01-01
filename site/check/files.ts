// The folder itself: does each link lead somewhere, is the first page light, does all of it fit Cloudflare?
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

// Workers, static assets, free plan: https://developers.cloudflare.com/workers/platform/limits/#static-assets
const LARGEST = 25 * 1024 * 1024, MOST = 20_000, LONGEST_RULE = 2_000
/** With gzip. The demo is not in it: it comes only when somebody starts it. `TOP`: what the first screen needs, without the pictures further down. */
const TOP = 80_000, FIRST_PAGE = 240_000, DOCS_PAGE = 60_000

const all = (folder: string) => readdirSync(folder, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => join(f.parentPath, f.name).slice(folder.length))
const attributes = (html: string, name: string) => [...html.matchAll(new RegExp(`\\s${name}="([^"]*)"`, 'g'))].map(m => m[1]!.replaceAll('&amp;', '&'))

export function checkFiles(folder: string) {
  const files = new Set(all(folder)), read = (f: string) => readFileSync(folder + f, 'utf8')
  const size = (f: string) => /\.(webp|png|jpg)$/.test(f) ? statSync(folder + f).size : gzipSync(readFileSync(folder + f), { level: 9 }).length
  const pages = [...files].filter(f => f.endsWith('.html'))
  const fileOf = (path: string) => [path, `${path}.html`, `${path}index.html`].find(f => files.has(f))
  const ids = new Map(pages.map(f => [f, new Set(attributes(read(f), 'id'))]))

  const broken = pages.flatMap(page => [...attributes(read(page), 'href'), ...attributes(read(page), 'src')].flatMap(link => {
    if (/^(https?:|mailto:|data:)/.test(link)) return []
    const to = new URL(link, `http://x${page.replace(/index\.html$/, '')}`), file = fileOf(to.pathname)
    if (!file) return [`${page}: nothing at ${link}`]
    // The parts of the demo are names for its script.
    const id = decodeURIComponent(to.hash.slice(1))
    return !id || file === '/demo/demo.html' || ids.get(file)?.has(id) ? [] : [`${page}: no place ${link}`]
  }))

  const shape = pages.filter(p => !p.startsWith('/demo/')).flatMap(page => {
    const html = read(page), count = (html.match(/<h1[ >]/g) ?? []).length
    return [
      count !== 1 && `${page}: ${count} titles`,
      /<img(?![^>]*\salt=)/.test(html) && `${page}: a picture without words`,
      !/<html[^>]*lang="en"/.test(html) && `${page}: no language`,
      !/<meta name="description"/.test(html) && `${page}: no description`,
    ].filter(x => typeof x === 'string')
  })

  /** What a browser fetches before anybody does anything, for one theme. */
  const weight = (page: string, leave: RegExp) => {
    const parts = [page, ...attributes(read(page), 'href').filter(h => h.endsWith('.css')), ...attributes(read(page), 'src').filter(s => !leave.test(s))].map(f => f.replace(/[?#].*/, ''))
    return [...new Set(parts)].reduce((sum, f) => sum + size(fileOf(f)!), 0)
  }
  const top = weight('/index.html', /-light|\/demo\/|(demo|changes|chat|markdown|themes)[.-]/), first = weight('/index.html', /-light|\/demo\//), docs = weight('/docs/find/index.html', /png/)
  const rules = read('/_headers').split('\n')
  const limits = [
    top > TOP && `the first screen weighs ${top} bytes, more than ${TOP}`,
    first > FIRST_PAGE && `the first page weighs ${first} bytes, more than ${FIRST_PAGE}`,
    docs > DOCS_PAGE && `a page of the docs weighs ${docs} bytes, more than ${DOCS_PAGE}`,
    files.size > MOST && `${files.size} files`,
    ...[...files].filter(f => statSync(folder + f).size > LARGEST).map(f => `${f} is too large`),
    ...rules.filter(r => r.length > LONGEST_RULE).map(r => `a rule in _headers is too long: ${r.slice(0, 40)}`),
  ].filter(x => typeof x === 'string')
  return { wrong: [...broken, ...shape, ...limits], note: `${pages.length} pages, ${files.size} files; with gzip the first screen ${top} bytes, all of the first page ${first}, /docs/find/ ${docs} bytes before its search` }
}
