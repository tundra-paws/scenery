// src/world/shared/scarf-string.ts
import type { QualityTier } from 'threejs-scenes'
import { smoothstep } from 'threejs-scenes/primitives'

import { DAY } from './daylight.ts'

/** How many scarfs fly in the string. A phone gets the idea of them. */
const BIRDS: Record<QualityTier, number> = { mobile: 7, desktop: 11, highEnd: 12 }

/**
 * Their way, typed in: in from the open sea in the east, low past the
 * skerry and round across the mouth of the bay, south of every camera that
 * stands on it, on past the west beach and away into the sound. At second
 * ten, when the postcards are taken, a string is just coming in from far
 * out in the east, in none of them (`scarf-string.test.ts`). Each place is
 * x and z; the way is drawn smooth through them.
 */
export const WAY: readonly (readonly [number, number])[] = [
  [ 150, 95 ], [ 116, 99 ], [ 94, 109 ], [ 74, 113.5 ], [ 50, 114.5 ], [ 26, 115.5 ], [ 0, 119 ], [ -40, 126 ],
]

/**
 * How often a string goes over, in seconds: so many times a day, so every
 * day is the same; when the first leads in from the east; how fast they go,
 * in world units a second; and how far apart they fly.
 */
const PASSES = 6
const PERIOD = DAY / PASSES
const LEADS  = 8.3
const SPEED  = 6
const GAP    = 1.55

/** How high over high water they go, and how far each bird rises and falls on its way. Low: a scarf skims, and keeps to its height as the tide goes out under it. */
const HEIGHT = 1.15
const RISE   = 0.18

/** How far from either end of the way a bird is all there, so none is seen to come or go. */
const FADES = 18

/** The sun's height, in degrees, under which none goes over, and how far over it they begin to stop. */
const DARK = 0
const DUSK = 3

/** One scarf in the string: how far behind the leader it flies, how far it strays to one side, its size and its own time. */
export interface Skimmer {
  readonly behind: number
  readonly aside:  number
  readonly size:   number
  readonly phase:  number
}

/** Where a scarf of the string is at one moment. */
export interface Skim {
  x: number
  y: number
  z: number

  /** Its heading, as a turn about the upright. */
  yaw: number

  /** How much of it is there: 0 far off at either end of the way, or by night. */
  shown: number
}

/** The way as it is traced: places, x and z in turn, and how far along it each is. */
interface Traced {
  places: Float64Array
  along:  Float64Array
}

/** A string of scarfs, and where each is at a moment. */
export interface ScarfString {
  readonly birds: readonly Skimmer[]

  /** How long the way is, in world units. */
  readonly length: number

  /** Where `bird` is at `time`, the sun `elevation` degrees up. */
  at (bird: Skimmer, time: number, elevation: number, out: Skim): Skim
}

/** A centripetal Catmull-Rom spline through `b` and `c`, as the boat's way is drawn. */
function between (a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[], part: number, out: [number, number]): [number, number] {
  const t1 = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!) ** 0.5
  const t2 = t1 + Math.hypot(c[0]! - b[0]!, c[1]! - b[1]!) ** 0.5
  const t3 = t2 + Math.hypot(d[0]! - c[0]!, d[1]! - c[1]!) ** 0.5
  const t  = t1 + (t2 - t1) * part

  for (let axis = 0; axis < 2; axis += 1) {
    const a1 = (a[axis]! * (t1 - t) + b[axis]! * t) / t1
    const a2 = (b[axis]! * (t2 - t) + c[axis]! * (t - t1)) / (t2 - t1)
    const a3 = (c[axis]! * (t3 - t) + d[axis]! * (t - t2)) / (t3 - t2)
    const b1 = (a1 * (t2 - t) + a2 * t) / t2
    const b2 = (a2 * (t3 - t) + a3 * (t - t1)) / (t3 - t1)

    out[axis] = (b1 * (t2 - t) + b2 * (t - t1)) / (t2 - t1)
  }

  return out
}

/** The way, worked out once as places a unit or so apart, and how far along it each is. */
function trace (): Traced {
  const fine   = 24
  const points = [] as number[]
  const spot   = [ 0, 0 ] as [number, number]

  for (let leg = 0; leg < WAY.length - 1; leg += 1) {
    const a = WAY[Math.max(0, leg - 1)]!
    const d = WAY[Math.min(WAY.length - 1, leg + 2)]!

    // The ends have no neighbour beyond them: a place a little past each stands in.
    const before = leg === 0 ? [ 2 * WAY[0]![0] - WAY[1]![0], 2 * WAY[0]![1] - WAY[1]![1] ] : a
    const after  = leg === WAY.length - 2 ? [ 2 * WAY.at(-1)![0] - WAY.at(-2)![0], 2 * WAY.at(-1)![1] - WAY.at(-2)![1] ] : d

    for (let step = 0; step < fine; step += 1) {
      between(before, WAY[leg]!, WAY[leg + 1]!, after, step / fine, spot)
      points.push(spot[0], spot[1])
    }
  }

  points.push(...WAY.at(-1)!)

  const places = new Float64Array(points)
  const along  = new Float64Array(places.length / 2)

  for (let index = 1; index < along.length; index += 1)
    along[index] = along[index - 1]! + Math.hypot(places[index * 2]! - places[index * 2 - 2]!, places[index * 2 + 1]! - places[index * 2 - 1]!)

  return { places, along }
}

/**
 * A string of scarfs going over: black birds in a line low over the water,
 * beating hard, in from the open sea past the skerry, across the mouth of
 * the bay and away past the west beach, so many times a day.
 *
 * A layout and a clock, DOM-free and GPU-free like the seals': a pure
 * function of the time and the sun's height. None goes over by
 * night. The sea is `level` at high water.
 */
export function createScarfString (level: number, tier: QualityTier): ScarfString {
  const { places, along } = trace()
  const length            = along.at(-1)!

  const birds = Array.from({ length: BIRDS[tier] }, (_, index): Skimmer => ({
    behind: index * GAP + 0.25 * Math.sin(index * 2.1),
    aside:  0.22 * Math.sin(index * 1.7 + 0.4),
    size:   1 + 0.06 * Math.sin(index * 3.3),
    phase:  index * 0.9,
  }))

  return {
    birds,
    length,

    at (bird, time, elevation, out) {
      const into = ((time - LEADS) % PERIOD + PERIOD) % PERIOD
      const s    = into * SPEED - bird.behind

      // Where along the traced way that is, and the way it goes there.
      let index = 0

      if (s > 0)
        for (let step = along.length >> 1; step > 0; step >>= 1)
          while (index + step < along.length - 1 && along[index + step]! < s)
            index += step

      const span = Math.max(1e-6, along[index + 1]! - along[index]!)
      const part = Math.min(1, Math.max(0, (s - along[index]!) / span))
      const dx   = places[index * 2 + 2]! - places[index * 2]!
      const dz   = places[index * 2 + 3]! - places[index * 2 + 1]!
      const run  = Math.hypot(dx, dz) || 1

      out.x     = places[index * 2]! + dx * part - dz / run * bird.aside
      out.z     = places[index * 2 + 1]! + dz * part + dx / run * bird.aside
      out.y     = level + HEIGHT * bird.size + RISE * Math.sin(time * 1.3 + bird.phase)
      out.yaw   = Math.atan2(-dz, dx)
      out.shown = smoothstep(0, FADES, s) * (1 - smoothstep(length - FADES, length, s)) * smoothstep(DARK, DARK + DUSK, elevation)

      return out
    },
  }
}

// perf: trivial — the way is traced once, a few hundred places. `at` is a
// search of them and two sines.
