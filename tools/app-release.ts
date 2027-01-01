// bun tools/app-release.ts key              once in a life: makes the key that signs new versions, on this computer, and writes its public half into app/name.blood
// bun tools/app-release.ts version 0.2.0    writes the version into the app, and a title for it into app/NEWS.md
// bun tools/app-release.ts make FOLDER      FOLDER has the files of the draft: checks them, writes notes.md and the signed latest.json beside them
// bun tools/app-release.ts dry FOLDER       the same with a key that it throws away. The files are the "downloads" of a run of app.yml for this commit.
// It sends nothing anywhere. What the owner does with the results: docs/release.md. What the app reads: app/feed.blood.
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify, type KeyObject } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'

// The same words as in app/feed.blood.
const PURPOSE = 'monacula release 1\n'
const CHANNEL = 'stable'
const ROOT = resolve(import.meta.dirname, '..')
const NAMES = join(ROOT, 'app/name.blood'), SPEC = join(ROOT, 'app/package.blood'), NEWS = join(ROOT, 'app/NEWS.md')
const KEY_FILE = join(homedir(), '.config/monacula-release/key.pem')
const DOWNLOADS = 'https://github.com/Mark-Life/monacula/releases/download'

// `program`: where the app itself lies in the archive.
export const SYSTEMS = [
  { system: 'macos-arm64', file: 'Monacula-macos-arm64.zip', program: 'Monacula.app/Contents/MacOS/monacula' },
  { system: 'windows-x64', file: 'Monacula-windows-x64.zip', program: 'Monacula/Monacula.exe' },
  { system: 'linux-x64', file: 'Monacula-linux-x64.tar.gz', program: 'monacula-linux-x64/lib/monacula' },
] as const
const SETUP = 'Monacula-Setup.exe'

export type Parcel = { system: string; url: string; size: number; sha256: string }
export type Release = { version: string; channel: string; date: string; notes: string; made: number; files: Parcel[] }

const read = (file: string) => readFileSync(file, 'utf8')
const fail = (why: string): never => { console.error(why); process.exit(1) }
const sumOf = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const isVersion = (v: string) => /^(0|[1-9]\d{0,8})(\.(0|[1-9]\d{0,8})){2}$/.test(v)
const word = (name: string, text = read(NAMES)) => text.match(new RegExp(`^pub const ${name}: str = "(.*)"$`, 'm'))?.[1] ?? fail(`app/name.blood has no ${name}`)
const git = (...args: string[]) => spawnSync('git', ['-C', ROOT, ...args], { encoding: 'utf8' }).stdout.trim()

export const publicHex = (key: KeyObject) => Buffer.from(createPublicKey(key).export({ format: 'jwk' }).x ?? '', 'base64url').toString('hex')
export const newKey = () => generateKeyPairSync('ed25519').privateKey

export const parcelOf = (system: string, url: string, bytes: Uint8Array): Parcel => ({ system, url, size: bytes.length, sha256: sumOf(bytes) })

// The list, signed as a whole.
export const seal = (release: Release, key: KeyObject) => {
  const text = JSON.stringify(release)
  return `${JSON.stringify({ signature: sign(null, Buffer.from(PURPOSE + text), key).toString('hex'), release: text })}\n`
}

const isSealed = (list: string, key: KeyObject) => {
  const { signature, release } = JSON.parse(list)
  return verify(null, Buffer.from(PURPOSE + release), createPublicKey(key), Buffer.from(signature, 'hex'))
}

export const notesOf = (version: string, news = read(NEWS)) => {
  const notes = news.split(/^## /m).find((part) => part.startsWith(`${version}\n`))?.slice(version.length).trim() ?? ''
  return /\p{L}/u.test(notes) ? notes : fail(`app/NEWS.md has no words under "## ${version}"`)
}

const makeKey = () => {
  const old = word('UPDATE_KEY')
  if (existsSync(KEY_FILE)) fail(`There is a key already: ${KEY_FILE}. Installed apps take new versions of this key only, so it is never made twice.`)
  if (old) fail(`app/name.blood has a key already, and ${KEY_FILE} is not here. Bring that file from the computer that has it.`)
  const key = newKey()
  mkdirSync(dirname(KEY_FILE), { recursive: true, mode: 0o700 })
  writeFileSync(KEY_FILE, key.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600, flag: 'wx' })
  writeFileSync(NAMES, read(NAMES).replace(/^(pub const UPDATE_KEY: str = ").*"$/m, `$1${publicHex(key)}"`))
  console.log(`The key:          ${KEY_FILE}\nIts public half:  app/name.blood, commit this file\n\nPut a copy of the key into your password manager now. Without it no installed app takes a new version ever again.\nWhoever has it can put a program on the computer of each user: no chat, no mail, no CI, no repository.`)
}

const setVersion = (version = '') => {
  if (!isVersion(version)) fail('Which version? Three numbers, as 0.2.0')
  const old = word('VERSION')
  writeFileSync(NAMES, read(NAMES).replace(`VERSION: str = "${old}"`, `VERSION: str = "${version}"`))
  writeFileSync(SPEC, read(SPEC).replace(`version: "${old}"`, `version: "${version}"`))
  const news = read(NEWS)
  if (!news.includes(`## ${version}\n`)) writeFileSync(NEWS, news.replace(/^## /m, `## ${version}\n\n- \n\n## `))
  console.log(`${old} -> ${version}. Now write in app/NEWS.md what is new: the first line stands in the question of the app.`)
}

const checkSums = (folder: string) => {
  const sums = new Map(read(join(folder, 'SHA256SUMS')).trim().split('\n').map((l) => l.trim().split(/\s+\*?/)).map(([sum, name]) => [name, sum]))
  for (const name of [...SYSTEMS.map((s) => s.file), SETUP]) {
    if (!existsSync(join(folder, name))) fail(`${name} is not in ${folder}`)
    if (sums.get(name) !== sumOf(readFileSync(join(folder, name)))) fail(`${name} is not the file of SHA256SUMS`)
  }
}

const programIn = (folder: string, { file, program }: (typeof SYSTEMS)[number]) => {
  const [tool, args] = file.endsWith('.zip') ? ['unzip', ['-p', join(folder, file), program]] : ['tar', ['-xzOf', join(folder, file), program]]
  const { stdout, status } = spawnSync(tool as string, args as string[], { maxBuffer: 1 << 29 })
  return status === 0 && stdout.length > 0 ? stdout : fail(`${file} has no ${program}`)
}

// As app/windows/package.sh writes it: the program, the archive, the size of the archive in 8 bytes, 8 letters.
const loadOf = (setup: Buffer) => {
  const end = setup.length - 16
  if (end < 0 || setup.toString('latin1', end + 8) !== 'MNCLLOAD') return fail(`${SETUP} has no app in it`)
  return setup.subarray(Math.max(0, end - Number(setup.readBigUInt64LE(end))), end)
}

// A program of another commit, or without the key, would be the last version that its users ever get. `key` is null in a dry run.
const checkPrograms = (folder: string, key: string | null, commit: string) => {
  for (const s of SYSTEMS) {
    const bytes = programIn(folder, s)
    if (!bytes.includes(`${commit}\0`)) fail(`${s.file} is not of the commit ${commit}`)
    if (key === null) continue
    if (!bytes.includes(key)) fail(`${s.file} does not know the key of app/name.blood`)
    if (!bytes.includes('release\0')) fail(`${s.file} is no build for a release`)
  }
  const zip = SYSTEMS.find((s) => s.system === 'windows-x64')?.file ?? ''
  if (!loadOf(readFileSync(join(folder, SETUP))).equals(readFileSync(join(folder, zip)))) fail(`${SETUP} does not install the app of ${zip}`)
}

const make = (folder: string, dry: boolean) => {
  if (!folder || !existsSync(folder)) fail('Which folder has the files?')
  const version = word('VERSION'), tag = `app-v${version}`
  const commit = git('rev-parse', '--short=7', dry ? 'HEAD' : `${tag}^{commit}`)
  if (!commit) fail(`There is no tag ${tag}`)
  checkSums(folder)
  if (!dry && !existsSync(KEY_FILE)) fail(`There is no key: ${KEY_FILE}`)
  const key = dry ? newKey() : createPrivateKey(read(KEY_FILE))
  if (!dry) {
    if ((statSync(KEY_FILE).mode & 0o077) !== 0) fail(`Others can read ${KEY_FILE}: chmod 600`)
    const inTag = word('UPDATE_KEY', git('show', `${tag}:app/name.blood`))
    if (word('VERSION', git('show', `${tag}:app/name.blood`)) !== version) fail(`The tag ${tag} has another version`)
    if (publicHex(key) !== inTag) fail('The key in app/name.blood is not the public half of yours')
    checkPrograms(folder, inTag, commit)
  } else checkPrograms(folder, null, commit)
  const notes = notesOf(version)
  const release: Release = {
    version, channel: CHANNEL, date: new Date().toISOString().slice(0, 10), notes, made: Number(git('log', '-1', '--format=%ct', commit)),
    files: SYSTEMS.map(({ system, file }) => parcelOf(system, `${DOWNLOADS}/${tag}/${file}`, readFileSync(join(folder, file)))),
  }
  const list = seal(release, key)
  if (!isSealed(list, key)) fail('The signature is wrong')
  writeFileSync(join(folder, 'notes.md'), `${notes}\n`)
  writeFileSync(join(folder, 'latest.json'), list)
  for (const f of release.files) console.log(`${f.system.padEnd(12)} ${String(f.size).padStart(10)} ${f.sha256}`)
  console.log(dry
    ? `\nA dry run: ${join(folder, 'latest.json')} is signed with a key that nobody has any more. No app takes it.`
    : `\nNothing is online yet. Next, and in this order:\n  1. gh release edit ${tag} --notes-file ${join(folder, 'notes.md')} --draft=false\n  2. open one of the addresses in latest.json: the file has to come\n  3. put ${join(folder, 'latest.json')} at ${word('FEED')}\nFrom then on each app asks its user.`)
}

if (import.meta.main) {
  const [what, arg] = process.argv.slice(2)
  if (what === 'key') makeKey()
  else if (what === 'version') setVersion(arg)
  else if (what === 'make' || what === 'dry') make(arg ?? '', what === 'dry')
  else fail(read(import.meta.path).split('\n').slice(0, 5).map((l) => l.slice(3)).join('\n'))
}
