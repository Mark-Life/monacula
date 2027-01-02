// bun site/sounds.ts BLOOD_SOUND: draws public/sounds anew. BLOOD_SOUND is a checkout of github.com/anomalyco/blood-sound (MIT), v0.4.0, in which
// `./scripts/sounds sfx --list` has run once. It makes each sound by code, without recordings. Needs ffmpeg.
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { $ } from 'bun'
import { LOOP } from './scripts/sound.ts'

const lab = `${resolve(process.argv[2]!)}/target/lab`, into = `${import.meta.dir}/public/sounds`, work = `${import.meta.dir}/../.deps/build/sounds`
const RATE = 48_000, SIDES = 2
const at = (seconds: number) => Math.round(seconds * RATE) * SIDES

/** A sound, when it begins, and how loud it is. */
type Cue = [name: string, from: number, gain: number]
/** Its length, and how long it comes and goes at its ends. */
type Track = { length: number, soft: number, cues: Cue[] }

/** Those of the films are as long as the film of that name. */
const TRACKS: Record<string, Track> = {
  stairs: { length: 4.5, soft: 0.4, cues: [...[0.35, 1.2, 2.05, 2.85].map((t): Cue => ['wood_floor', t, 0.45]), ['door_creak', 2.95, 0.3]] },
  ship: { length: 5.5, soft: 0.8, cues: [['ocean_surf', 0, 0.45], ['wind_howl', 0, 0.2], ['rope_pull', 1.6, 0.2], ['rope_pull', 3.6, 0.15]] },
  coffin: { length: 4, soft: 0.4, cues: [['cave_drips', 0.3, 0.4]] },
  stare: { length: 8.5, soft: 0.4, cues: [...Array.from({ length: 8 }, (_, i): Cue => ['heartbeat', 0.3 + i * 1.05, 0.5 + 0.04 * i]), ['bowed_cymbal', 3.5, 0.22]] },
  tab: { length: 0.12, soft: 0, cues: [['detent', 0, 0.5]] },
  copy: { length: 0.45, soft: 0, cues: [['single_drip', 0, 0.5]] },
  lost: { length: 3.8, soft: 0, cues: [['wolf_howl', 0, 0.4]] },
}

const LONG = ['film_projector', 'ocean_surf', 'wind_howl']
async function sound(name: string) {
  const file = `${work}/${name}.wav`
  await $`${lab} sfx ${name} ${file} --seed 7 ${LONG.includes(name) ? ['--dur', '8'] : []} ${LONG.slice(1).includes(name) ? ['--loop'] : []}`.quiet()
  return new Float32Array(await $`ffmpeg -v error -i ${file} -f f32le -ac ${SIDES} -ar ${RATE} -`.arrayBuffer())
}

function mixed({ length, soft, cues }: Track, sounds: Map<string, Float32Array>) {
  const out = new Float32Array(at(length)), edge = at(soft)
  for (const [name, from, gain] of cues) sounds.get(name)!.forEach((v, i) => { if (at(from) + i < out.length) out[at(from) + i]! += v * gain })
  return out.map((v, i) => edge ? v * Math.min(1, i / edge, (out.length - i) / edge) : v)
}

/** The end melts into the start. Before and after the part that repeats lies a piece of the same, as a decoder may shift an mp3 a little. */
function endless(sound: Float32Array, gain: number) {
  const length = at(LOOP.to - LOOP.from), melt = at(1), ahead = at(LOOP.from)
  const round = Float32Array.from({ length }, (_, i) => gain * (i < melt ? sound[i]! * i / melt + sound[length + i]! * (1 - i / melt) : sound[i]!))
  return Float32Array.from({ length: length + 2 * ahead }, (_, i) => round[(i - ahead + length) % length]!)
}

const write = (name: string, sound: Float32Array) => $`ffmpeg -v error -y -f f32le -ac ${SIDES} -ar ${RATE} -i - -b:a 64k -map_metadata -1 -fflags +bitexact -flags:a +bitexact ${into}/${name}.mp3 < ${Buffer.from(sound.buffer)}`

for (const folder of [into, work]) mkdirSync(folder, { recursive: true })
const names = [...new Set(['film_projector', ...Object.values(TRACKS).flatMap(t => t.cues.map(c => c[0]))])]
const sounds = new Map(await Promise.all(names.map(async n => [n, await sound(n)] as const)))
await write('projector', endless(sounds.get('film_projector')!, 0.16))
for (const [name, track] of Object.entries(TRACKS)) await write(name, mixed(track, sounds))
