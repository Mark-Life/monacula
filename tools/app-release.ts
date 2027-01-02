// bun tools/app-release.ts key              once in a life: makes the key that signs new versions, on this computer, and writes its public half into app/name.blood. Again: writes only the public half
// bun tools/app-release.ts version 0.2.0    writes the version into the app, and a title for it into app/NEWS.md
// bun tools/app-release.ts make FOLDER      FOLDER has the files of the draft: checks them, and writes the signed latest.json beside them
// bun tools/app-release.ts dry FOLDER       the same with a key that it throws away. The files are the "downloads" of a run of app.yml for this commit
// bun tools/app-release.ts site FOLDER      puts that latest.json and its version into site/, when the files in it can be downloaded
// bun tools/app-release.ts back 0.1.0       takes that version off site/ again: the site then offers the one of before, or none
// bun tools/app-release.ts notes            prints the words for the release on GitHub
// bun tools/app-release.ts check            do all places have the same version, and does the list of the site fit the key?
// bun tools/app-release.ts check release    may this commit get its tag? It is the main of GitHub, and has the public half of the key on this computer
// It sends nothing anywhere, and only `site` asks the net. What the owner does: docs/release.md. What the app reads: app/feed.blood.
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify, type KeyObject } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { changesOf, partOf } from './notes.ts'

// The same words as in app/feed.blood.
const PURPOSE = 'monacula release 1\n'
const CHANNEL = 'stable'
const ROOT = resolve(import.meta.dirname, '..')
const NAMES = join(ROOT, 'app/name.blood'), SPEC = join(ROOT, 'app/package.blood'), NEWS = join(ROOT, 'app/NEWS.md')
const SITE_LIST = join(ROOT, 'site/public/releases/latest.json'), SITE_PAGE = join(ROOT, 'site/pages/release.blood')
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

const publicKey = (hex: string) => createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: Buffer.from(hex, 'hex').toString('base64url') }, format: 'jwk' })

// What the list says, if the key with this public half has signed it.
export const unseal = (list: string, hex: string): Release => {
  const { signature, release } = JSON.parse(list)
  if (!/^[0-9a-f]{64}$/.test(hex) || !verify(null, Buffer.from(PURPOSE + release), publicKey(hex), Buffer.from(signature, 'hex'))) fail('This list is not signed with the key of app/name.blood')
  return JSON.parse(release)
}

export const notesOf = (version: string, news = read(NEWS)) => {
  const notes = partOf(news, version)
  return /\p{L}/u.test(notes) ? notes : fail(`app/NEWS.md has no words under "## ${version}"`)
}

const pageNotes = (version: string) => changesOf(`The editor, ${version}`, `app-v${version}`) || notesOf(version)

const makeKey = () => {
  const old = word('UPDATE_KEY'), there = existsSync(KEY_FILE)
  if (!there && old) fail(`app/name.blood has a key already, and ${KEY_FILE} is not here. Take that file out of your password manager.`)
  const key = there ? createPrivateKey(read(KEY_FILE)) : newKey(), half = publicHex(key)
  if (there && old && old !== half) fail(`app/name.blood has another key than ${KEY_FILE}. Installed apps take new versions of the key in app/name.blood only: take it out of your password manager.`)
  if (!there) {
    mkdirSync(dirname(KEY_FILE), { recursive: true, mode: 0o700 })
    writeFileSync(KEY_FILE, key.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600, flag: 'wx' })
  }
  writeFileSync(NAMES, read(NAMES).replace(/^(pub const UPDATE_KEY: str = ").*"$/m, `$1${half}"`))
  console.log(`${there ? 'You had a key. It is the same as before' : 'The key'}: ${KEY_FILE}\nIts public half, in app/name.blood: ${half}\n\nIs a copy of the key in your password manager? Without it no installed app takes a new version ever again.\nWhoever has it can put a program on the computer of each user: no chat, no mail, no CI, no repository.`)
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
// app/built.sh writes "release of COMMIT" into a build for everybody.
const checkPrograms = (folder: string, key: string | null, commit: string, forAll: boolean) => {
  for (const s of SYSTEMS) {
    const bytes = programIn(folder, s)
    if (!bytes.includes(`${commit}\0`)) fail(`${s.file} is not of the commit ${commit}`)
    if (key !== null && !bytes.includes(key)) fail(`${s.file} does not know the key of app/name.blood`)
    if (forAll && !bytes.includes(`release of ${commit}\0`)) fail(`${s.file} is no build for a release`)
  }
  const zip = SYSTEMS.find((s) => s.system === 'windows-x64')?.file ?? ''
  if (!loadOf(readFileSync(join(folder, SETUP))).equals(readFileSync(join(folder, zip)))) fail(`${SETUP} does not install the app of ${zip}`)
}

const make = (folder: string, dry: boolean) => {
  if (!folder || !existsSync(folder)) fail('Which folder has the files?')
  const version = word('VERSION'), tag = `app-v${version}`
  const commit = git('rev-parse', '-q', '--verify', dry ? 'HEAD' : `refs/tags/${tag}^{commit}`).slice(0, 7)
  if (!commit) fail(`There is no tag ${tag} here: git fetch --tags`)
  checkSums(folder)
  if (!dry && !existsSync(KEY_FILE)) fail(`There is no key: ${KEY_FILE}`)
  const key = dry ? newKey() : createPrivateKey(read(KEY_FILE))
  if (!dry) {
    if ((statSync(KEY_FILE).mode & 0o077) !== 0) fail(`Others can read ${KEY_FILE}: chmod 600`)
    const inTag = word('UPDATE_KEY', git('show', `${tag}:app/name.blood`))
    if (word('VERSION', git('show', `${tag}:app/name.blood`)) !== version) fail(`The tag ${tag} has another version`)
    if (!inTag) fail(`The tag ${tag} is older than the key: set it again`)
    if (publicHex(key) !== inTag) fail('The key in app/name.blood is not the public half of yours')
    checkPrograms(folder, inTag, commit, true)
  } else checkPrograms(folder, null, commit, process.env.MONACULA_KIND === 'release')
  const notes = notesOf(version)
  const release: Release = {
    version, channel: CHANNEL, date: new Date().toISOString().slice(0, 9), notes, made: Number(git('log', '-1', '--format=%ct', commit)),
    files: SYSTEMS.map(({ system, file }) => parcelOf(system, `${DOWNLOADS}/${tag}/${file}`, readFileSync(join(folder, file)))),
  }
  const list = seal(release, key)
  unseal(list, publicHex(key))
  writeFileSync(join(folder, 'latest.json'), list)
  for (const f of release.files) console.log(`${f.system.padEnd(12)} ${String(f.size).padStart(10)} ${f.sha256}`)
  console.log(dry
    ? `\nA dry run: ${join(folder, 'latest.json')} is signed with a key that nobody has any more. No app takes it.`
    : `\nSigned: ${join(folder, 'latest.json')}\nNothing is online yet. Next: try the app, then publish the draft. See docs/release.md.`)
}

const versionIn = (page: string) => page.match(/^pub const VERSION: str = "(.*)"$/m)?.[1] ?? fail('site/pages/release.blood has no VERSION')
const versionOnSite = () => versionIn(read(SITE_PAGE))

const offer = (version: string, list: string) => {
  if (list) {
    mkdirSync(dirname(SITE_LIST), { recursive: true })
    writeFileSync(SITE_LIST, list)
  } else rmSync(SITE_LIST, { force: true })
  writeFileSync(SITE_PAGE, read(SITE_PAGE).replace(/^(pub const VERSION: str = ").*"$/m, `$1${version}"`))
  console.log(`The site will offer: ${version || 'no release'}`)
}

const toSite = async (folder: string) => {
  if (!existsSync(join(folder, 'latest.json'))) fail(`${folder || 'That folder'} has no latest.json: sign first, step 5 of docs/release.md`)
  const list = read(join(folder, 'latest.json')), { version, files } = unseal(list, word('UPDATE_KEY'))
  if (version !== word('VERSION')) fail(`${folder}/latest.json is of ${version}, and the app is ${word('VERSION')}: sign first, step 5 of docs/release.md`)
  for (const f of files) {
    const answer = await fetch(f.url)
    if (!answer.ok) fail(`${f.url}: ${answer.status}. Publish the release first.`)
    if (sumOf(new Uint8Array(await answer.arrayBuffer())) !== f.sha256) fail(`${f.url} is another file than the one that was signed`)
    console.log(`ok    ${f.url}`)
  }
  offer(version, list)
}

const takeBack = (version = '') => {
  const now = versionOnSite()
  if (!isVersion(version)) fail('Which version is bad? Three numbers, as 0.1.0')
  if (now !== version) return console.log(`The site offers ${now || 'no release'}, not ${version}: nothing to take back here`)
  const since = git('log', '-1', '--first-parent', '--format=%H', '--', SITE_LIST)
  const before = versionIn(git('show', `${since}^1:site/pages/release.blood`))
  offer(before, before && `${git('show', `${since}^1:site/public/releases/latest.json`)}\n`)
}

const mayTag = () => {
  const key = word('UPDATE_KEY')
  if (!key) fail('The app has no key for updates: steps 1 and 2 of docs/release.md')
  if (!existsSync(KEY_FILE)) fail(`There is no key: ${KEY_FILE}. Take it out of your password manager`)
  if (publicHex(createPrivateKey(read(KEY_FILE))) !== key) fail('The key in app/name.blood is not the public half of yours')
  if (git('status', '--porcelain', '--untracked-files=no') || git('rev-parse', 'HEAD') !== git('rev-parse', 'origin/main')) fail('GitHub does not have all that is here. To see it: git status. Is it the key? Then step 2 of docs/release.md')
}

const check = () => {
  const version = word('VERSION'), onSite = versionOnSite()
  if (!read(SPEC).includes(`    version: "${version}"\n`)) fail('app/package.blood and app/name.blood have two versions')
  notesOf(version)
  pageNotes(version)
  const listed = existsSync(SITE_LIST) ? unseal(read(SITE_LIST), word('UPDATE_KEY')).version : ''
  if (listed !== onSite) fail(`site/public/releases/latest.json is of "${listed}", and site/pages/release.blood says "${onSite}"`)
  console.log(`The app: ${version}. The site offers: ${onSite || 'none'}. Key for updates: ${word('UPDATE_KEY') || 'none'}`)
}

if (import.meta.main) {
  const [what, arg] = process.argv.slice(2)
  if (what === 'key') makeKey()
  else if (what === 'version') setVersion(arg)
  else if (what === 'make' || what === 'dry') make(arg ?? '', what === 'dry')
  else if (what === 'site') await toSite(arg ?? '')
  else if (what === 'notes') console.log(pageNotes(word('VERSION')))
  else if (what === 'back') takeBack(arg)
  else if (what === 'check') {
    check()
    if (arg === 'release') mayTag()
  }
  else fail(read(import.meta.path).split('\n').slice(0, 9).map((l) => l.slice(3)).join('\n'))
}
