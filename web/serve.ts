// bun web/serve.ts FOLDER [PORT]: shows the folder on this machine only, the same under any name in front: /some/where/demo.html.
const [folder, port] = process.argv.slice(2)
const PARTS = /^\/(?:.*\/)?([\w.-]*)$/
const server = Bun.serve({
  hostname: '127.0.0.1',
  port: Number(port ?? 8123),
  async fetch(request) {
    const name = PARTS.exec(new URL(request.url).pathname)?.[1]
    const file = Bun.file(`${folder}/${name || 'index.html'}`)
    return name !== undefined && await file.exists() ? new Response(file) : new Response('not there', { status: 404 })
  },
})
console.log(`http://127.0.0.1:${server.port}`)
