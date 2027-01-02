// bun web/app/check.ts FOLDER [chromium | firefox | webkit] [KILLS] [FOLDER FOR PICTURES]: does the app do the right thing in this browser? FOLDER: web/app.sh.
// The browsers: sh web/check/get.sh chromium
import { resolve } from 'node:path'
import { room, serve } from '../../files/web/rig.ts'
import { score, type Kind } from '../check/rig.ts'
import { kills, returns, tabs, unkept } from './check/drafts.ts'
import { asked, cuts, downloads, failed, full, others, saves, speed } from './check/files.ts'
import { early, large, start } from './check/times.ts'
import { commands, copies, keyboards, leaves, macKeys, phones, systems, writes } from './check/work.ts'

const [folder, kind = 'chromium', count = '3', pictures] = process.argv.slice(2) as [string, Kind?, string?, string?]
const server = serve(resolve(folder)), of = { kind, url: server.url, own: server.own, profiles: room(), pictures: pictures && resolve(pictures) }
try {
  await start(of)
  await early(of)
  await writes(of)
  await commands(of)
  await copies(of)
  if (kind === 'chromium') { await saves(of); await others(of); await asked(of); await failed(of); await full(of) } else await downloads(of)
  await macKeys(of)
  await keyboards(of)
  await leaves(of)
  await phones(of)
  await systems(of)
  await returns(of)
  await tabs(of)
  await unkept(of)
  await kills(of, Number(count))
  if (kind === 'chromium') { await cuts(of, Number(count)); await speed(of) }
  await large(of)
} finally { server.stop() }
const { steps, bad } = score()
console.log(`${steps - bad} of ${steps} right`)
process.exit(bad ? 1 : 0)
