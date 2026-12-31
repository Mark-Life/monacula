// bun web/serve.ts FOLDER [PORT]: shows the folder on this machine only.
const [folder, port] = process.argv.slice(2)
const server = Bun.serve({
  hostname: '127.0.0.1',
  port: Number(port ?? 8123),
  async fetch(request) {
    const name = new URL(request.url).pathname.slice(1) || 'index.html'
    const file = Bun.file(`${folder}/${name}`)
    if (!/^[\w.-]+$/.test(name) || !(await file.exists())) return new Response('not there', { status: 404 })
    return new Response(file)
  },
})
console.log(`http://127.0.0.1:${server.port}`)
