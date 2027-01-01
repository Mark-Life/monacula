// bun files/web/check.ts FOLDER [chromium | firefox | webkit] [KILLS]: is typed text safe in this browser? FOLDER: files/web/build.sh. The browsers: sh web/check/get.sh chromium
import { resolve } from 'node:path'
import { kills, times } from './check/kill.ts'
import { cleared, full, quota, refused, torn } from './check/store.ts'
import { tabs } from './check/tabs.ts'
import { room, score, serve, type Kind } from './rig.ts'

const [folder, kind = 'chromium', count = '5'] = process.argv.slice(2) as [string, Kind?, string?]
const server = serve(resolve(folder)), profiles = room()
try {
  await tabs(kind, server, profiles)
  await torn(kind, server, profiles)
  await cleared(kind, server, profiles)
  await refused(kind, server, profiles)
  if (kind === 'chromium') await quota(server, profiles)
  if (process.env.SMALL) await full(kind, server, resolve(process.env.SMALL))
  await kills(kind, server, profiles, Number(count))
  await times(kind, server, profiles)
} finally { server.stop() }
const { steps, bad } = score()
console.log(`${steps - bad} of ${steps} right`)
process.exit(bad ? 1 : 0)
