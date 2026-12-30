// bun bench/report.ts FILE... : one row per app and case, all rounds in the files together.
type Frame = { at: number; cpu: number; waited: number; shown: number; value: number }
type Block = { app: string; mode: string; begin: number; end: number; tick: number; period: number; cpu: number; posts: [number, number][]; frames: Frame[] }

const blocks: Block[] = []
for (const path of process.argv.slice(2)) {
  let app = '?'
  for (const line of (await Bun.file(path).text()).split('\n')) {
    const f = line.split('\t')
    const n = f.slice(1).map(Number)
    if (line.startsWith('== ') && !line.startsWith('== exit')) app = line.slice(3).split('/').pop() ?? '?'
    if (f[0] === 'B') blocks.push({ app, mode: f[1], begin: n[1], end: n[2], tick: n[3], period: (n[4] - n[3]) / Math.round((n[4] - n[3]) / n[5]), cpu: n[6], posts: [], frames: [] })
    if (f[0] === 'P') blocks.at(-1)?.posts.push([n[0], n[1]])
    if (f[0] === 'F') blocks.at(-1)?.frames.push({ at: n[0], cpu: n[1], waited: n[2], shown: n[3], value: n[4] })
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
const steps = (b: Block) => {
  const f = during(b).toSorted((x, y) => seen(b, x) - seen(b, y))
  return f.slice(1).map((x, i) => ({ refreshes: Math.round((seen(b, x) - seen(b, f[i])) / b.period), moved: x.value - f[i].value }))
}
const off = (b: Block) => (b.mode === 'resize' ? [] : during(b)).filter(f => { const k = (f.shown - b.tick) / b.period; return Math.abs(k - Math.round(k)) > 0.05 && Math.abs(k - Math.round(k)) < 0.95 }).length

const row = (app: string, mode: string, all: Block[]) => {
  const d = all.flatMap(delays), lost = all.reduce((n, b) => n + b.posts.length, 0) - d.length
  const s = all.flatMap(steps), refreshes = s.reduce((n, x) => n + x.refreshes, 0)
  const frames = all.flatMap(b => b.frames.filter(f => f.at >= b.begin && f.at <= b.end))
  const cpu = all.flatMap(b => b.frames.filter(f => f.at > b.begin + 0.1 && f.at <= b.end).map(f => f.cpu))
  const typing = ['single', 'repeat', 'fast'].includes(mode)
  return [
    app, mode, all.length, d.length, lost,
    ...[0.5, 0.9, 0.99].map(p => ms(at(d, p))),
    all.map(b => ms(at(delays(b), 0.5))).join(' '),
    frames.length, frames.filter(f => f.shown === 0).length,
    typing && mode !== 'fast' ? '-' : `${s.reduce((n, x) => n + Math.max(0, x.refreshes - 1), 0)}/${refreshes}`,
    typing && mode !== 'fast' ? '-' : Math.max(0, ...s.map(x => x.refreshes)),
    mode === 'steady' ? `${Math.round(100 * s.filter(x => x.refreshes === 1 && Math.abs(x.moved - 24) < 1).length / s.length)}%` : '-',
    all.reduce((n, b) => n + off(b), 0),
    ms(at(cpu, 0.5)), ms(at(cpu, 0.99)),
    (all.reduce((n, b) => n + b.cpu, 0) / frames.length).toFixed(1),
    ms(at(frames.map(f => f.waited), 0.5)), ms(at(frames.map(f => f.waited), 0.99)),
  ].join('\t')
}

console.log(['app', 'case', 'runs', 'events', 'lost', 'p50', 'p90', 'p99', 'p50 of each run', 'frames', 'replaced', 'missed/refreshes', 'longest gap', 'even steps', 'off grid', 'cpu p50', 'cpu p99', 'cpu all threads', 'wait p50', 'wait p99'].join('\t'))
for (const mode of new Set(blocks.map(b => b.mode))) for (const app of [...new Set(blocks.map(b => b.app))].toSorted()) {
  const all = blocks.filter(b => b.app === app && b.mode === mode)
  if (all.length) console.log(row(app, mode, all))
}
