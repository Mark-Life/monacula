// bun web/app/check.ts FOLDER [chromium | firefox | webkit] [KILLS] [FOLDER FOR PICTURES]: does the app do the right thing in this browser? FOLDER: web/app.sh.
// The browsers: sh web/check/get.sh chromium
import { resolve } from 'node:path'
import { room, serve } from '../../files/web/rig.ts'
import { score, type Kind } from '../check/rig.ts'
import { kills, returns, tabs, unkept } from './check/drafts.ts'
import { early, large, start } from './check/times.ts'
import { commands, files, keyboards, leaves, macKeys, phones, systems, writes } from './check/work.ts'

const [folder, kind = 'chromium', count = '3', pictures] = process.argv.slice(2) as [string, Kind?, string?, string?]
const server = serve(resolve(folder)), of = { kind, url: server.url, own: server.own, profiles: room(), pictures: pictures && resolve(pictures) }
try {
  await start(of)
  await early(of)
  await writes(of)
  await commands(of)
  await files(of)
  await macKeys(of)
  await keyboards(of)
  await leaves(of)
  await phones(of)
  await systems(of)
  await returns(of)
  await tabs(of)
  await unkept(of)
  await kills(of, Number(count))
  await large(of)
} finally { server.stop() }
const { steps, bad } = score()
console.log(`${steps - bad} of ${steps} right`)
process.exit(bad ? 1 : 0)
