// The sounds of the site. Nothing loads and nothing is heard before somebody presses a button with `data-sound`. site/sounds.ts makes the files.
const KEY = 'sound'
/** The part of projector.mp3 that repeats, in seconds. */
export const LOOP = { from: 0.1, to: 7.1 }

/** A film on the screen, and its place in seconds. */
export type Scene = { name: string, time: number }
type Voice = { source: AudioBufferSourceNode, gain: GainNode, began: number }

const stored = () => { try { return localStorage.getItem(KEY) === 'on' } catch { return false } }
const store = (on: boolean) => { try { localStorage.setItem(KEY, on ? 'on' : 'off') } catch {} }

/** Wires the buttons, the tabs and the copy buttons of the page. `early` are the sounds to fetch at once when it is switched on. */
export function sounds(early: string[] = []) {
  let on = stored(), context: AudioContext | undefined
  const files = new Map<string, AudioBuffer | undefined>(), voices = new Map<string, Voice>()
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-sound]')]

  const load = async (name: string) => {
    if (files.has(name)) return
    files.set(name, undefined)
    try {
      const answer = await fetch(`/sounds/${name}.mp3`)
      if (!answer.ok) throw new Error(`${answer.status}`)
      files.set(name, await context!.decodeAudioData(await answer.arrayBuffer()))
    } catch (e) { console.warn(`no sound ${name}: ${e}`) }
  }
  const ready = () => on && context?.state === 'running'
  const start = (name: string, time: number, soft: number, loop = false) => {
    const buffer = files.get(name)
    if (!buffer || !context) return void load(name)
    const source = new AudioBufferSourceNode(context, { buffer, loop, loopStart: LOOP.from, loopEnd: LOOP.to }), gain = context.createGain(), now = context.currentTime
    gain.gain.setValueAtTime(soft ? 0 : 1, now)
    if (soft) gain.gain.linearRampToValueAtTime(1, now + soft)
    source.connect(gain).connect(context.destination)
    source.start(now, time)
    return { source, gain, began: now - time }
  }
  const end = (name: string) => {
    const { source, gain } = voices.get(name)!, now = context!.currentTime
    gain.gain.setTargetAtTime(0, now, 0.06)
    source.stop(now + 0.4)
    voices.delete(name)
  }
  /** Each film has the sound of its name, and below all of them runs the projector. */
  const follow = (scenes: Scene[]) => {
    const wanted = new Map(ready() && scenes.length ? [['projector', LOOP.from] as const, ...scenes.map(s => [s.name, s.time] as const)] : [])
    for (const [name, { began }] of voices) {
      const time = wanted.get(name)
      // A film that had to wait for its data is behind its sound.
      if (time === undefined || name !== 'projector' && Math.abs(context!.currentTime - began - time) > 0.3) end(name)
    }
    for (const [name, time] of wanted) if (!voices.has(name)) { const voice = start(name, time, 0.15, name === 'projector'); if (voice) voices.set(name, voice) }
  }
  const once = (name: string) => { if (ready()) start(name, 0, 0) }

  const show = () => { for (const b of buttons) { b.textContent = on ? 'Mute' : 'Sound'; b.hidden = false } }
  const wake = async () => {
    context ??= new AudioContext()
    const all = ['tab', 'copy', ...early].map(load)
    await context.resume()
    return Promise.all(all)
  }
  const turn = (to: boolean) => {
    store(on = to)
    show()
    if (on) void wake().then(() => once('tab')); else for (const name of [...voices.keys()]) end(name)
  }
  for (const b of buttons) b.addEventListener('click', () => turn(!on))
  show()

  // A browser lets a page be heard only after a press, also when the sound was on at the last visit.
  const presses = ['click', 'keydown'] as const
  const pressed = () => { if (on) void wake(); if (ready()) for (const p of presses) removeEventListener(p, pressed, true) }
  for (const p of presses) addEventListener(p, pressed, true)
  document.addEventListener('visibilitychange', () => { if (document.hidden) void context?.suspend(); else if (on) void context?.resume() })

  document.addEventListener('click', e => { if ((e.target as Element).closest('.copy')) once('copy') })
  // A tab can be chosen by a press, by its own keys or by those of the page.
  const chosen = new MutationObserver(all => { if (all.some(m => m.oldValue !== 'true' && (m.target as Element).ariaSelected === 'true')) once('tab') })
  for (const list of document.querySelectorAll('[role=tablist]')) chosen.observe(list, { subtree: true, attributeFilter: ['aria-selected'], attributeOldValue: true })

  if (on && document.querySelector('.lost')) void wake().then(() => load('lost')).then(() => once('lost'))
  return { follow }
}
