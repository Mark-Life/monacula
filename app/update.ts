// What app/update.sh runs: real updates of the unpacked or installed app, over a server on this computer.
// bun app/update.ts key FOLDER                       makes a key for the test, prints its public half
// bun app/update.ts run FOLDER APP NEW NEWER BROKEN   APP runs as version 9.0.1. NEW, NEWER: the archives of 9.0.2 and of a 9.0.3 that does not start
import { createPrivateKey } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { newKey, parcelOf, publicHex, seal } from '../tools/app-release.ts'
import { front, isInFront, isRunning, kill, listed, picture, press, type } from './update_hands.ts'

const PORT = 8917
const [what, where = '', given = '', good = '', broken = ''] = process.argv.slice(2)
const folder = resolve(where)
const keyFile = join(folder, 'key.pem')

if (what === 'key') {
  const key = newKey()
  mkdirSync(folder, { recursive: true })
  writeFileSync(keyFile, key.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 })
  console.log(publicHex(key))
  process.exit(0)
}

const os = { linux: 'linux', darwin: 'macos', win32: 'windows' }[process.platform as string] ?? 'linux'
const at = { linux: ['linux-x64', 'monacula', 'lib/monacula'], macos: ['macos-arm64', 'Contents/Helpers/monacula', 'Contents/MacOS/monacula'], windows: ['windows-x64', 'bin/monacula.exe', 'Monacula.exe'] }[os] ?? []
const [system = '', helper = '', main = ''] = at
const app = resolve(given)
const command = join(app, helper), program = join(app, main)
const room = os === 'windows' ? resolve(app, '../update') : resolve(app, '..', `.${app.split('/').pop()}-update`)
const work = join(folder, 'work'), state = join(work, 'state')
const env = { ...process.env, MONACULA_STATE: state }
const key = createPrivateKey(readFileSync(keyFile, 'utf8'))

let steps = 0, bad = 0
const want = (name: string, expected: string, found: string) => {
  steps++
  if (expected === found) { console.log(`ok    ${name}`); return }
  bad++
  console.log(`WRONG ${name}: wanted ${JSON.stringify(expected)}, found ${JSON.stringify(found)}`)
  picture(join(folder, `wrong-${steps}.png`))
}
const nap = (ms: number) => Bun.sleep(ms)
const soon = async (is: () => boolean | Promise<boolean>, seconds = 30) => {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await nap(50)) if (await is()) return true
  return false
}

// The server. `offer` says what it has now.
let offer = { version: '', archive: '' }
const asked: { path: string; words: string; at: number }[] = []
Bun.serve({
  port: PORT, hostname: '127.0.0.1',
  async fetch(request) {
    const path = new URL(request.url).pathname
    asked.push({ path, words: [...request.headers].map(([k, v]) => `${k}: ${v}`).sort().join(', '), at: Date.now() })
    if (!offer.version) return new Response('nothing here', { status: 404 })
    const bytes = readFileSync(offer.archive)
    if (path !== '/latest.json') return new Response(bytes)
    return new Response(seal({ version: offer.version, channel: 'stable', date: '2027-01-31', notes: 'A test.', made: 4102444800, files: [parcelOf(system, `http://127.0.0.1:${PORT}/${offer.version}`, bytes)] }, key))
  },
})
const was = (path: string) => asked.filter((a) => a.path === path).length

// The app that the command starts would keep a pipe open.
const open = (...files: string[]) => Bun.spawnSync([command, ...files], { env, cwd: work, timeout: 30_000, stdio: ['ignore', 'ignore', 'ignore'] }).exitCode
// By its name: where the one that came between has its place depends on the system.
const tab = async (file: string) => { open(file); await front(app); await nap(1000) }
const version = () => Bun.spawnSync([command, '--version'], { env, cwd: work, timeout: 30_000 }).stdout.toString().split(' ')[1] ?? ''
const stands = (v: string) => existsSync(program) && !existsSync(join(room, 'trial')) && isRunning(app) && version() === v
const text = (name: string) => readFileSync(join(work, name), 'utf8')
const has = (name: string, words: string) => soon(() => text(name).includes(words), 5)

const look = async () => {
  const before = was('/latest.json')
  await press('mod+shift+p'); await nap(400)
  await type('look for a new'); await nap(300)
  await press('enter')
  return soon(() => was('/latest.json') > before, 10)
}

const main_ = async () => {
  rmSync(work, { recursive: true, force: true })
  mkdirSync(state, { recursive: true })
  const lines = Array.from({ length: 400 }, (_, i) => `line ${i + 1}`)
  writeFileSync(join(work, 'one.txt'), `${lines.join('\n')}\n`)
  writeFileSync(join(work, 'two.txt'), 'two\n')
  writeFileSync(join(work, 'three.txt'), 'three\n')

  offer = { version: '', archive: '' }
  const began = Date.now()
  want('the old version starts', '9.0.1, 0', `${version()}, ${open('one.txt', 'two.txt')}`)
  await front(app); await nap(1000)
  want('it looks by itself, some seconds after the start', 'yes', (await soon(() => was('/latest.json') > 0, 15)) ? 'yes' : 'no')
  const waited = (asked[0]?.at ?? 0) - began
  want('not before three seconds', 'yes', waited > 3000 ? 'yes' : `${waited} ms`)
  console.log(`      ${waited} ms after the command; the request says: ${asked[0]?.words}`)

  await type('mine '); await press('mod+1'); await nap(300)
  await press('mod+l'); await nap(300); await type('200'); await press('enter'); await press('end'); await type(' mine'); await nap(500)
  offer = { version: '9.0.2', archive: good }
  want('asked: it looks', 'yes', (await look()) ? 'yes' : 'no')
  await nap(1500); picture(join(folder, 'question.png'))
  want('and installs nothing before the answer', '0, 9.0.1', `${was('/9.0.2')}, ${version()}`)
  const clicked = Date.now()
  await press('enter')
  await soon(() => was('/9.0.2') > 0, 10)
  // A second start at the worst moment.
  await soon(() => existsSync(join(room, 'trial')), 60)
  const other = open('three.txt')
  want('a file from the terminal while it changes', '0', String(other))
  want('the new version stands', 'yes', (await soon(() => stands('9.0.2'), 60)) ? 'yes' : `no: ${version()}`)
  console.log(`      ${Date.now() - clicked} ms from "Update"`)
  want('nobody has saved for the user', 'line 200, two', `${text('one.txt').split('\n')[199]}, ${text('two.txt').trim()}`)
  await nap(1000)
  want('its window stands in front', 'yes', isInFront(app) ? 'yes' : 'no')
  if (os === 'windows') want('the list of apps shows the new number', '9.0.2', listed())
  // The third one came in front of them.
  await front(app); await nap(1500); picture(join(folder, 'after.png'))
  await press('mod+1'); await nap(500); await type('X'); await press('mod+s'); await has('one.txt', 'mineX')
  want('the text of the first tab, and its caret', 'line 200 mineX', text('one.txt').split('\n')[199] ?? '')
  await tab('two.txt'); await type('Y'); await press('mod+s'); await has('two.txt', 'Y')
  want('and of the second one', 'mine Ytwo\n', text('two.txt'))
  await tab('three.txt'); await type('Z'); await press('mod+s'); await has('three.txt', 'Z')
  want('and the one that came between', 'Zthree\n', text('three.txt'))
  want('the old version is gone from the disk', 'yes', (await soon(() => !existsSync(room), 20)) ? 'yes' : 'no')

  await type('again '); await nap(500)
  offer = { version: '9.0.3', archive: broken }
  await look(); await nap(1500); await press('enter')
  await soon(() => was('/9.0.3') > 0, 10)
  want('one that does not start: tried', 'yes', (await soon(() => existsSync(join(room, 'trial')) || existsSync(join(room, 'failed')), 30)) ? 'yes' : 'no')
  want('and the one of before is back', 'yes', (await soon(() => stands('9.0.2'), 60)) ? 'yes' : `no: ${version()}`)
  await front(app)
  want('it knows which one failed', 'yes', (await soon(() => text('state/recent.json').includes('"later":"9.0.3"'), 20)) ? 'yes' : 'no')
  await nap(1000); picture(join(folder, 'back.png'))
  await type('on '); await press('mod+s'); await has('three.txt', 'on ')
  want('with the unsaved text', 'Zagain on three\n', text('three.txt'))
  want('and nothing is left of it', 'yes', (await soon(() => !existsSync(room), 20)) ? 'yes' : 'no')
  want('no request had more in it', '1', String(new Set(asked.map((a) => a.words)).size))
  await press('mod+q')
  want('and it ends', 'yes', (await soon(() => !isRunning(app), 10)) ? 'yes' : 'no')
}

try { await main_() } catch (e) { bad++; console.log(`WRONG ${e}`); picture(join(folder, 'wrong.png')) }
kill(app)
console.log(`${steps - bad} of ${steps} right`)
process.exit(bad ? 1 : 0)
