// bun site/serve.ts FOLDER [PORT]: the site on this machine only, with the rules of Cloudflare: `_headers`, no .html in an address, the 404 page, gzip.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join, normalize } from 'node:path'

type Rule = { test: RegExp, pairs: [string, string][] }
const rulesOf = (text: string): Rule[] => text.split('\n').filter(l => l.trim()).reduce<Rule[]>((all, line) => {
  if (!line.startsWith(' ')) return [...all, { test: new RegExp(`^${line.trim().replace(/[.+?^${}()|[\]\\]/g, '\\$&').replaceAll('*', '.*')}$`), pairs: [] }]
  const at = line.indexOf(':')
  all.at(-1)?.pairs.push([line.slice(0, at).trim(), line.slice(at + 1).trim()])
  return all
}, [])
const isFile = (path: string) => existsSync(path) && statSync(path).isFile()

export function serve(folder: string, port = 0) {
  const rules = rulesOf(readFileSync(join(folder, '_headers'), 'utf8'))
  const find = (path: string): { file?: string, to?: string } => {
    const full = join(folder, normalize(path))
    if (path.endsWith('/index.html')) return { to: path.slice(0, -10) }
    if (path.endsWith('.html')) return { to: path.slice(0, -5) }
    if (path.endsWith('/')) return { file: join(full, 'index.html') }
    if (isFile(full)) return { file: full }
    if (isFile(`${full}.html`)) return { file: `${full}.html` }
    return isFile(join(full, 'index.html')) ? { to: `${path}/` } : {}
  }
  return Bun.serve({
    hostname: '127.0.0.1', port,
    fetch(request) {
      const url = new URL(request.url)
      const { file, to } = find(decodeURIComponent(url.pathname))
      if (to) return new Response(null, { status: 307, headers: { location: to + url.search } })
      const ok = file !== undefined && isFile(file)
      const body = Bun.file(ok ? file : join(folder, '404.html'))
      const headers = new Headers({ 'content-type': body.type, 'cache-control': 'public, max-age=0, must-revalidate' })
      for (const r of rules) if (r.test.test(url.pathname)) for (const [k, v] of r.pairs) headers.set(k, v)
      const small = /text|javascript|json|wasm|svg/.test(body.type) && request.headers.get('accept-encoding')?.includes('gzip')
      if (small) headers.set('content-encoding', 'gzip')
      return new Response(small ? body.stream().pipeThrough(new CompressionStream('gzip')) : body, { status: ok ? 200 : 404, headers })
    },
  })
}

if (import.meta.main) {
  const [folder, port] = process.argv.slice(2)
  console.log(`http://127.0.0.1:${serve(folder!, Number(port ?? 8124)).port}`)
}
