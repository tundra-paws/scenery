// src/world/shared/swell.ts
import { cos, dot, sin, vec2, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'

/**
 * The swell: long, low waves the wind has raised out on the open sea, running
 * in before it and breaking on whatever shore they meet.
 *
 * Two trains, as plane waves: one straight down the wind, and a shorter,
 * lower one a little off it, so no two crests are alike. Each is a turn off
 * the wind's heading, a length from crest to crest, a height (half the rise
 * from trough to crest) and a phase. They run at the speed deep water lets a
 * wave of that length run, so the long one overtakes the short.
 *
 * The sea's shader reads it in its surface and its surf, and the boat rides
 * it: one swell, on the CPU and the GPU alike, as the wind is.
 */
const TRAINS: readonly Train[] = [
  { turn: 0, length: 21, height: 0.15, phase: 0 },
  { turn: 0.5, length: 11.5, height: 0.06, phase: 2.2 },
]


/** Gravity, for how fast a wave of a given length runs in deep water. */
const GRAVITY = 9.8

/** The most the swell stands over the water's level in deep water: every train's crest at once. */
export const HIGHEST = TRAINS.reduce((sum, train) => sum + train.height, 0)

/** Seconds from one crest of the long train to the next, at a place. */
export const PERIOD = Math.PI * 2 / Math.sqrt(GRAVITY * Math.PI * 2 / TRAINS[0]!.length)

/** One train of waves, as `TRAINS` lists them. */
interface Train {
  turn:   number
  length: number
  height: number
  phase:  number
}

/** A train's wave number, and how fast its phase turns in radians a second. */
interface Motion {
  k:     number
  omega: number
}

/** The long train's last crest at a place: how many seconds ago it passed, and which it was (a whole number, one more each crest). */
export interface Crest {
  ago:   number
  crest: number
}

/** The sea's surface at one place and moment. */
export interface Swell {

  /** Height over the water's level. */
  height: number

  /** How much it rises for each unit along x, and along z. */
  slopeX: number
  slopeZ: number
}

/** A train's wave number and how fast its phase turns, from its length. */
function motion ({ length }: Train): Motion {
  const k = Math.PI * 2 / length

  return { k, omega: Math.sqrt(GRAVITY * k) }
}

/**
 * The swell at a place and moment, written into `out`, for a wind blowing
 * along `wind` (a unit vector on the ground). The same sums as `SWELL_GLSL`.
 */
export function swellAt (wind: readonly [number, number], x: number, z: number, time: number, out: Swell): Swell {
  out.height = 0
  out.slopeX = 0
  out.slopeZ = 0

  for (const train of TRAINS) {
    const { k, omega } = motion(train)
    const ax           = wind[0] * Math.cos(train.turn) - wind[1] * Math.sin(train.turn)
    const az           = wind[0] * Math.sin(train.turn) + wind[1] * Math.cos(train.turn)
    const phase        = (x * ax + z * az) * k - time * omega + train.phase
    const rise         = train.height * k * Math.cos(phase)

    out.height += train.height * Math.sin(phase)
    out.slopeX += rise * ax
    out.slopeZ += rise * az
  }

  return out
}

/**
 * The swell for a node material: the height of the sea over its level at a
 * place (`xz`) and a time, and how steep it is there along x and along z, as
 * one vector. The same sums as `swellAt`.
 */
export function swellNode (wind: readonly [number, number], at: Node<'vec2'>, time: Node<'float'>): Node<'vec3'> {
  let swell: Node<'vec3'> = vec3(0)

  for (const train of TRAINS) {
    const { k, omega } = motion(train)
    const ax           = wind[0] * Math.cos(train.turn) - wind[1] * Math.sin(train.turn)
    const az           = wind[0] * Math.sin(train.turn) + wind[1] * Math.cos(train.turn)
    const phase        = dot(at, vec2(ax, az)).mul(k)
      .sub(time.mul(omega))
      .add(train.phase)
    const rise         = cos(phase).mul(train.height * k)

    swell = swell.add(vec3(sin(phase).mul(train.height), rise.mul(ax), rise.mul(az)))
  }

  return swell
}

/**
 * Where the long train is in its round at a place and moment, in radians:
 * its crest is at a quarter turn (`sin` is 1), and the turn grows the way
 * the swell runs, so the face it breaks on is just past a quarter.
 */
export function leadNode (wind: readonly [number, number], at: Node<'vec2'>, time: Node<'float'>): Node<'float'> {
  const train        = TRAINS[0]!
  const { k, omega } = motion(train)

  return dot(at, vec2(wind[0], wind[1])).mul(k)
    .sub(time.mul(omega))
    .add(train.phase)
}

/**
 * How long ago the long train's last crest passed a place, in seconds, and
 * which crest that was (a whole number, growing): what a rock the swell
 * breaks on times its spray by. The same phase as `leadNode`.
 */
export function lastCrest (wind: readonly [number, number], x: number, z: number, time: number): Crest {
  const train        = TRAINS[0]!
  const { k, omega } = motion(train)
  const turns        = ((x * wind[0] + z * wind[1]) * k - time * omega + train.phase - Math.PI / 2) / (Math.PI * 2)
  const crest        = Math.ceil(turns)

  return { ago: (crest - turns) * Math.PI * 2 / omega, crest: -crest }
}

// perf: trivial — two sines and two cosines a call. The boat asks three
// times a step; the sea once a pixel.
