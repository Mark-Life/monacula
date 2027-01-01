// Does each name of our packages that the docs use in code still exist?
import { readdirSync, readFileSync } from 'node:fs'

const git = (...args: string[]) => Bun.spawnSync(['git', ...args]).stdout.toString().trim().split('\n')
const NAME = /\bmonacula\.([a-z_]+)((?:\.[A-Za-z_]+)+)/g

const publicNames = (folder: string) => new Set(readdirSync(folder).filter(f => f.endsWith('.blood')).flatMap(f =>
  [...readFileSync(`${folder}/${f}`, 'utf8').matchAll(/^pub (?:linear |shareable |extern )*(?:fn|struct|enum|const|trait|service|layer|type) ([\w.]+)/gm)].map(m => m[1]!)))

export function checkNames() {
  const known = new Map<string, Set<string>>()
  const has = (pack: string, name: string) => {
    const folder = pack.replaceAll('_', '-')
    if (!known.has(pack)) known.set(pack, publicNames(folder))
    return known.get(pack)!.has(name)
  }
  const used = git('ls-files', '*.md').flatMap(file => [...readFileSync(file, 'utf8').matchAll(/^```blood\n([\s\S]*?)^```/gm)].flatMap(([, code]) =>
    [...code!.matchAll(NAME)].map(([, pack, rest]) => ({ file, pack: pack!, parts: rest!.slice(1).split('.') }))))
  // `Theme.dark` is a function of the type, `Hit.at` a field, `Prose.Page` a layer: the first part has to be there at least.
  const wrong = used.filter(u => !has(u.pack, u.parts[0]!) && !has(u.pack, u.parts.slice(0, 2).join('.'))).map(u => `${u.file}: no monacula.${u.pack}.${u.parts.join('.')}`)
  return { wrong: [...new Set(wrong)], note: `${used.length} names in code of the docs` }
}
