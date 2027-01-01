// bun files/web/check.ts FOLDER [chromium | firefox | webkit] [KILLS]: is typed text safe in this browser? FOLDER: files/web/build.sh. The browsers: sh web/check/get.sh chromium
// SMALL: a folder on a disk of its own of about 200 MB, which is filled to the last byte. On Linux without any rights:
//   unshare -rm sh -c 'mount -t tmpfs -o size=200m tmpfs .deps/small && SMALL=.deps/small bun files/web/check.ts .deps/drafts firefox'
import { resolve } from 'node:path'
import { kills, times } from './check/kill.ts'
import { cleared, clearedThenTyped, full, hangs, quota, refused, torn } from './check/store.ts'
import { orders } from './check/order.ts'
import { hidden, tabs } from './check/tabs.ts'
import { room, score, serve, type Kind } from './rig.ts'

const [folder, kind = 'chromium', count = '5'] = process.argv.slice(2) as [string, Kind?, string?]
const server = serve(resolve(folder)), profiles = room()
try {
  await tabs(kind, server, profiles)
  await orders(kind, server, profiles)
  await hidden(kind, server, profiles)
  await torn(kind, server, profiles)
  await cleared(kind, server, profiles)
  await clearedThenTyped(kind, server, profiles)
  await hangs(kind, server, profiles)
  await refused(kind, server, profiles)
  if (kind === 'chromium') await quota(server, profiles)
  if (process.env.SMALL) await full(kind, server, resolve(process.env.SMALL))
  await kills(kind, server, profiles, Number(count))
  await times(kind, server, profiles)
} finally { server.stop() }
const { steps, bad } = score()
console.log(`${steps - bad} of ${steps} right`)
process.exit(bad ? 1 : 0)
