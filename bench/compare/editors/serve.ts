// bun serve.ts WEB FILE PORT-FILE: a page with an editor, and the file it opens, for this machine only.
const [web, file, port] = Bun.argv.slice(2)
const page = (name: string) => new Response(`<!doctype html><meta charset="utf-8"><title>${name}</title><link rel="stylesheet" href="/${name}.css"><style>html,body{margin:0;height:100%;overflow:hidden;background:#1e1e1e}</style><body><script type="module" src="/${name}.js"></script>`, { headers: { "content-type": "text/html" } })
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch: async ({ url }) => {
    const path = new URL(url).pathname
    if (path === "/codemirror" || path === "/monaco") return page(path.slice(1))
    const found = Bun.file(path === "/file" ? file : `${web}${path}`)
    return (await found.exists()) ? new Response(found) : new Response("", { status: 404 })
  },
})
await Bun.write(port, `${server.port}`)
