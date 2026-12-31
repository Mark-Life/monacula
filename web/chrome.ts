// Chrome without a window, with a profile folder of its own, driven through its debugging port.
import { mkdirSync, rmSync } from 'node:fs'

export async function chrome(program: string, profile: string, width: number, height: number) {
  rmSync(profile, { recursive: true, force: true })
  mkdirSync(profile, { recursive: true })
  const child = Bun.spawn([program, '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--disable-extensions', '--no-proxy-server', `--window-size=${width},${height}`, 'about:blank'], { stderr: 'pipe', stdout: 'ignore' })
  let address = ''
  for await (const part of child.stderr.pipeThrough(new TextDecoderStream())) {
    address = /ws:\/\/\S+/.exec(part)?.[0] ?? ''
    if (address) break
  }
  const pages = await (await fetch(`http://${new URL(address).host}/json`)).json() as { type: string, webSocketDebuggerUrl: string }[]
  const socket = new WebSocket(pages.find(p => p.type === 'page')!.webSocketDebuggerUrl)
  await new Promise(done => socket.addEventListener('open', done))
  const waiting = new Map<number, { done: (x: any) => void, fail: (x: Error) => void }>()
  const errors: string[] = []
  let last = 0
  socket.addEventListener('message', m => {
    const d = JSON.parse(String(m.data))
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text)
    const w = waiting.get(d.id)
    waiting.delete(d.id)
    if (w) d.error ? w.fail(new Error(d.error.message)) : w.done(d.result)
  })
  const send = (method: string, params: object = {}): Promise<any> => new Promise((done, fail) => {
    waiting.set(++last, { done, fail })
    socket.send(JSON.stringify({ id: last, method, params }))
  })
  await send('Runtime.enable')
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
  const run = async (expression: string) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
    return r.result.value
  }
  const close = async () => { socket.close(); child.kill(); await child.exited; rmSync(profile, { recursive: true, force: true }) }
  return { send, run, errors, close }
}
