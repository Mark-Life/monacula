// Draws films as dots of two inks. <canvas data-films="a:0.2 b">: one scene after the other, and each melts into the next.
// After the name of a scene: its part of the height and of the width that stays when it is cut (0 to 1), a power that makes it darker, and `flip`.

/** The order in which the dots of a square of 8 by 8 come up: Bayer's matrix. */
const ORDER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21]
/** Points of the page for each dot, seconds of a change, how long before it the next film is fetched, and the time between two pictures. */
const DOT = 2, MELT = 0.9, AHEAD = 2.5, BEAT = 80

type Scene = { name: string, y: number, x: number, flip: boolean, level: Float32Array, video?: Promise<HTMLVideoElement> }
/** Hears which scenes run, and where they are. */
type Follow = (scenes: { name: string, time: number }[]) => void
type Film = { draw: () => void, go: () => void }

/** From a grey of the film to a place in `ORDER`. */
const levels = (power: number) => Float32Array.from({ length: 256 }, (_, i) => ((i / 255) ** power * 1.12 - 0.04) * 64)
const sceneOf = (text: string): Scene => {
  const [name, y = '0.5', power = '1', x = '0.5', flip] = text.split(':')
  return { name: name!, y: Number(y), x: Number(x), flip: flip === 'flip', level: levels(Number(power)) }
}
const bytesOf = (color: string) => { const [r, g, b] = color.match(/[\d.]+/g)!.map(Number); return (255 << 24 | b! << 16 | g! << 8 | r!) >>> 0 }

const files = new Map<string, Promise<string>>()
/** As a whole: some servers give no parts of a file, and Safari then plays none. */
const fileOf = (name: string) => {
  const file = files.get(name) ?? fetch(`/films/${name}.mp4`).then(async answer => { if (!answer.ok) throw new Error(`${name}: ${answer.status}`); return URL.createObjectURL(await answer.blob()) })
  files.set(name, file)
  return file
}
/** Safari plays only what is in the page, so the film lies below its canvas. */
async function fetched(name: string, canvas: HTMLCanvasElement) {
  const video = Object.assign(document.createElement('video'), { className: 'reel', ariaHidden: 'true', muted: true, playsInline: true, src: await fileOf(name), preload: 'auto' })
  canvas.before(video)
  await new Promise((done, failed) => { video.addEventListener('loadeddata', done, { once: true }); video.addEventListener('error', failed, { once: true }); video.load() })
  return video
}

/** What changes while a film runs. */
async function film(canvas: HTMLCanvasElement, paused: () => boolean, follow: Follow = () => {}): Promise<Film> {
  const named = canvas.dataset.films!.split(' ')
  // A film alone melts into itself.
  const scenes = (named.length > 1 ? named : [...named, ...named]).map(sceneOf), pen = canvas.getContext('2d', { willReadFrequently: true })!
  const video = (i: number) => scenes[i]!.video ??= fetched(scenes[i]!.name, canvas)
  /** A short film has a short change. */
  const melt = () => Math.min(MELT, now.duration / 4)
  const after = (i: number) => (i + 1) % scenes.length
  let at = 0, now = await video(0), next: HTMLVideoElement | undefined, seen = false, last = -1, busy = false

  const read = (v: HTMLVideoElement, { x, y, flip }: Scene, w: number, h: number) => {
    const k = Math.max(w / v.videoWidth, h / v.videoHeight), [vw, vh] = [v.videoWidth * k, v.videoHeight * k]
    if (flip) pen.setTransform(-1, 0, 0, 1, w, 0)
    pen.drawImage(v, (w - vw) * x, (h - vh) * y, vw, vh)
    pen.resetTransform()
    return pen.getImageData(0, 0, w, h)
  }
  const draw = () => {
    const w = Math.max(1, Math.round(canvas.clientWidth / DOT)), h = Math.max(1, Math.round(canvas.clientHeight / DOT))
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    const { color, backgroundColor } = getComputedStyle(canvas), [lit, dark] = [bytesOf(color), bytesOf(backgroundColor)]
    const picture = read(now, scenes[at]!, w, h), dots = new Uint32Array(picture.data.buffer), level = scenes[at]!.level
    const mix = next ? Math.min(1, next.currentTime / melt()) : 0
    const over = next && mix > 0 ? new Uint32Array(read(next, scenes[after(at)]!, w, h).data.buffer) : undefined, above = scenes[after(at)]!.level
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const was = level[dots[i]! & 255]!, t = over ? was * (1 - mix) + above[over[i]! & 255]! * mix : was
      dots[i] = t > ORDER[(y & 7) * 8 + (x & 7)]! + 0.5 ? lit : dark
    }
    pen.putImageData(picture, 0, 0)
  }
  const tell = () => follow(seen && !paused() ? [{ name: scenes[at]!.name, time: now.currentTime }, ...next ? [{ name: scenes[after(at)]!.name, time: next.currentTime }] : []] : [])
  const go = () => {
    for (const v of [now, next]) if (v) { if (seen && !paused()) v.play().catch(() => {}); else v.pause() }
    tell()
  }

  /** Fetches, starts and takes over the next scene at its time. */
  async function turn() {
    const left = now.duration - now.currentTime, to = after(at)
    if (next) { if (next.currentTime >= melt()) { now.pause(); now.currentTime = 0; [now, next, at] = [next, undefined, to] } return }
    if (left < AHEAD) { const v = await video(to); if (now.duration - now.currentTime < melt()) { v.currentTime = 0; next = v; go() } }
  }
  const beat = async () => {
    if (!seen || paused() || now.currentTime === last && !next) return
    last = now.currentTime
    if (!busy) { busy = true; await turn().catch(() => {}); busy = false }
    draw()
    tell()
  }
  new IntersectionObserver(all => { seen = all.at(-1)!.isIntersecting; go() }).observe(canvas)
  new ResizeObserver(draw).observe(canvas)
  setInterval(beat, BEAT)
  return { draw, go }
}

/** Starts each film when it comes near. `heard` are those that `follow` is told of. `stop` pauses or plays all of them and says whether they stand. */
export function films(still: boolean, heard = '', follow?: Follow) {
  const all: Film[] = []
  let paused = still
  const near = new IntersectionObserver(seen => { for (const e of seen) if (e.isIntersecting) {
    near.unobserve(e.target)
    film(e.target as HTMLCanvasElement, () => paused, heard && e.target.matches(heard) ? follow : undefined).then(f => { all.push(f) }, e => console.warn(`no film: ${e}`))
  } }, { rootMargin: '600px' })
  document.querySelectorAll<HTMLCanvasElement>('canvas[data-films]').forEach(c => near.observe(c))
  return {
    stop(yes = paused) { paused = yes; for (const f of all) f.go(); return paused },
  }
}
