// The words of a release, out of CHANGELOG.md. Its page on GitHub is no folder of the repo, so each link gets its whole address.
import { readFileSync } from 'node:fs'
import { join, posix, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const REPO = 'https://github.com/Mark-Life/monacula'

export const partOf = (text: string, title: string) => text.split(/^## /m).find((part) => part.startsWith(`${title}\n`))?.slice(title.length).trim() ?? ''

export const withAddresses = (text: string, tag: string) => text.replace(/\]\((?!https?:|mailto:)([^)\s]+)\)/g, (_, link: string) => {
  if (link.startsWith('#')) return `](${REPO}/blob/${tag}/CHANGELOG.md${link})`
  return `](${REPO}/${/\.(png|jpg)$/.test(link) ? 'raw' : 'blob'}/${tag}/${posix.normalize(link)})`
})

export const changesOf = (title: string, tag: string) => withAddresses(partOf(readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8'), title), tag)
