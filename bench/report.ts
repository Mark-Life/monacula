// bun bench/report.ts FILE... : one row per app and case, all blocks in the files together, then the state of the Mac in each run.
type Frame = { at: number; cpu: number; waited: number; shown: number; value: number; heard: number; drawn: number; sent: number; from: number; to: number }
type Block = { app: string; mode: string; begin: number; end: number; tick: number; period: number; cpu: number; front: boolean; posts: [number, number][]; frames: Frame[] }

const blocks: Block[] = []
const states: string[] = []
for (const path of process.argv.slice(2)) {
  let app = '?'
  for (const line of (await Bun.file(path).text()).split('\n')) {
    const f = line.split('\t')
    const n = f.slice(1).map(Number)
    if (line.startsWith('== ') && !line.startsWith('== exit')) app = line.slice(3).split('/').pop() ?? '?'
    if (f[0] === 'B') blocks.push({ app, mode: f[1], begin: n[1], end: n[2], tick: n[3], period: (n[4] - n[3]) / Math.round((n[4] - n[3]) / n[5]), cpu: n[6], front: n[7] === 1, posts: [], frames: [] })
    if (f[0] === 'W' || (f[0] === 'N' && f[1].includes('Power'))) states.push([app, ...f.slice(1)].join('  '))
    if (f[0] === 'P') blocks.at(-1)?.posts.push([n[0], n[1]])
    if (f[0] === 'F') blocks.at(-1)?.frames.push({ at: n[0], cpu: n[1], waited: n[2], shown: n[3], value: n[4], heard: n[5] ?? 0, drawn: n[6] ?? 0, sent: n[7] ?? 0, from: n[8] ?? 0, to: n[9] ?? 0 })
  }
}

const at = (v: number[], p: number) => v.toSorted((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * p))] ?? NaN
const ms = (x: number) => (x * 1e3).toFixed(1)
/** macOS gives no shown time for frames of a window that changes size: there the time of drawing has to do. */
const seen = (b: Block, f: Frame) => (b.mode === 'resize' ? f.at : f.shown)
const during = (b: Block) => b.frames.filter(f => seen(b, f) > b.begin + 0.1 && seen(b, f) <= b.end)

/** Event to the first frame on screen that holds it. */
const delays = (b: Block) => {
  const shown = b.frames.filter(f => f.shown > 0).toSorted((x, y) => x.shown - y.shown)
  return b.posts.flatMap(([t, want]) => {
    const f = shown.find(f => f.at >= t && f.value >= want - 0.6)
    return f ? [f.shown - t] : []
  })
}
/** A frame handed over before a refresh shows at the refresh after it: the least delay, if drawing took no time. */
const least = (b: Block) => b.posts.map(([t]) => (Math.ceil((t - b.tick) / b.period) + 1) * b.period + b.tick - t)
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
const steps = (b: Block) => {
  const f = during(b).toSorted((x, y) => seen(b, x) - seen(b, y))
  return f.slice(1).map((x, i) => ({ refreshes: Math.round((seen(b, x) - seen(b, f[i])) / b.period), moved: x.value - f[i].value }))
}
const missed = (b: Block) => steps(b).reduce((n, x) => n + Math.max(0, x.refreshes - 1), 0)
const off = (b: Block) => (b.mode === 'resize' ? [] : during(b)).filter(f => { const k = (f.shown - b.tick) / b.period; return Math.abs(k - Math.round(k)) > 0.05 && Math.abs(k - Math.round(k)) < 0.95 }).length

const row = (app: string, mode: string, all: Block[]) => {
  const d = all.flatMap(delays), lost = all.reduce((n, b) => n + b.posts.length, 0) - d.length
  const s = all.flatMap(steps), refreshes = s.reduce((n, x) => n + x.refreshes, 0)
  const frames = all.flatMap(b => b.frames.filter(f => f.at >= b.begin && f.at <= b.end))
  const cpu = all.flatMap(b => b.frames.filter(f => f.at > b.begin + 0.1 && f.at <= b.end).map(f => f.cpu))
  const typing = ['single', 'repeat', 'fast', 'stream'].includes(mode)
  return [
    app, mode, all.length, all.filter(b => b.front).length, d.length, lost,
    ...[0.5, 0.9, 0.99].map(p => ms(at(d, p))),
    all.map(b => ms(at(delays(b), 0.5))).join(' '),
    frames.length, frames.filter(f => f.shown === 0).length,
    typing && mode !== 'fast' ? '-' : `${all.reduce((n, b) => n + missed(b), 0)}/${refreshes}`,
    typing && mode !== 'fast' ? '-' : all.map(missed).join(' '),
    typing && mode !== 'fast' ? '-' : Math.max(0, ...s.map(x => x.refreshes)),
    mode === 'steady' ? `${Math.round(100 * s.filter(x => x.refreshes === 1 && Math.abs(x.moved - 24) < 1).length / s.length)}%` : '-',
    all.reduce((n, b) => n + off(b), 0),
    ms(at(cpu, 0.5)), ms(at(cpu, 0.99)),
    Math.round(all.reduce((n, b) => n + b.cpu, 0) / all.reduce((n, b) => n + b.end - b.begin, 0)),
    `${Math.round(100 * frames.filter(f => f.waited > 0.005).length / frames.length)}%`,
    ms(mean(d)), ms(at(all.flatMap(least), 0.5)), ms(mean(all.flatMap(least))),
    ms(Math.max(...d)), ms(Math.max(...cpu)), cpu.filter(x => x > 0.016).length,
  ].join('\t')
}

/** Where the time of an event goes, medians. The frame that is done is taken at a refresh and shown one later. */
const parts = (all: Block[]) => {
  const ways = all.flatMap(b => b.posts.flatMap(([t, want]) => {
    const f = b.frames.filter(f => f.shown > 0).toSorted((x, y) => x.shown - y.shown).find(f => f.at >= t && f.value >= want - 0.6)
    return f && f.to > 0 && f.heard > 0 ? [[Math.max(0, f.heard - t), (f.drawn || f.heard) - f.heard, f.at - (f.drawn || f.heard), f.sent - f.at, f.to - f.sent, f.to - f.from, f.shown - b.period - f.to, f.shown - t]] : []
  }))
  return ways.length ? [ways.length, ...ways[0].map((_, i) => ms(at(ways.map(w => w[i]), 0.5)))] : []
}

console.log(['app', 'case', 'blocks', 'in front', 'events', 'lost', 'p50', 'p90', 'p99', 'p50 of each block', 'frames', 'replaced', 'missed/refreshes', 'missed in each block', 'longest gap', 'even steps', 'off grid', 'cpu p50', 'cpu p99', 'cpu ms a second, all threads', 'waited over 5 ms', 'mean', 'least p50', 'least mean', 'slowest', 'cpu slowest', 'cpu over 16 ms'].join('\t'))
for (const mode of new Set(blocks.map(b => b.mode))) for (const app of [...new Set(blocks.map(b => b.app))].toSorted()) {
  const all = blocks.filter(b => b.app === app && b.mode === mode)
  if (all.length) console.log(row(app, mode, all))
}
console.log(['\napp', 'case', 'events', 'until the app hears it', 'the app', 'layout and list', 'to the card', 'the card, with its queue', 'the card alone', 'until a refresh takes it, then 1 more', 'all'].join('\t'))
for (const mode of new Set(blocks.map(b => b.mode))) for (const app of [...new Set(blocks.map(b => b.app))].toSorted()) {
  const p = parts(blocks.filter(b => b.app === app && b.mode === mode))
  if (p.length) console.log([app, mode, ...p].join('\t'))
}
console.log(states.join('\n'))
