// src/world/features/boat/voyage.ts
import { DAY } from '../../shared/daylight.ts'
import type { Wind } from '../../shared/wind.ts'
import { berthAt, rideSwell } from './mooring.ts'
import type { Berth, Mooring } from './mooring.ts'

/**
 * The second of the day at which she has lost her way again, head to wind
 * over her berth: typed in to fit `hero`, so that at second ten, when every
 * postcard is taken, she is still coming in, half a length east of where
 * she lies and about to be put about, her sail full and the gulls behind
 * her. When she weighs follows from it and from how long her round is.
 */
export const HOME_AT = 17.5

/**
 * Her round of the bay, typed in to fit `hero` and the tour: the places she
 * passes between leaving her berth and coming back to it, as [x, z]. Out on
 * the starboard tack, south-east and clear of the pier's head; round, well
 * off, with the wind behind her; and home on the port tack along the shore,
 * south of the skerry and north of where `hero` stands, to round up into
 * the wind at her anchor. Deep water all the way at the bottom of the ebb,
 * and nowhere near a camera while the tour stands at it (tests hold both).
 */
const ROUND: readonly Place[] = [
  [ 63.1, 93.4 ], [ 66.6, 96.8 ], [ 73, 102.6 ], [ 85, 115 ], [ 101, 130 ], [ 121, 133 ], [ 137, 122 ], [ 142, 106 ],
  [ 135, 93.4 ], [ 119, 89.8 ], [ 100, 89.4 ], [ 86, 89.2 ], [ 77, 88.8 ], [ 70.6, 87.9 ], [ 66.3, 87.1 ], [ 63.6, 87.7 ],
]

/** How far she is hauled ahead toward her anchor before she pays off, and how far she shoots up into the wind past her berth when she comes home. */
const HAUL  = 2.4
const SHOOT = 1.7

/** World units a second: her best, out in the bay, and what she comes in along the shore at, her sheet eased. */
export const FULL = 2.4

const EASY = 1.7

/** How far from home, along her way, she is at her best still, and by where she has eased to come in. */
const EASES = [ 62, 30 ] as const

/** How fast she gathers way, and loses it when she is put head to wind, in units a second each second. */
const GATHER = 0.14
const CHECK  = 0.2

/** The least she is ever taken to be moving, so that no step of the way takes for ever. */
const CREEP = 0.14

/** Seconds over which she leaves how she lay at anchor for her way out, and takes it up again when she is home. */
const CAST   = 6
const SETTLE = 9

/** How far off the wind, in radians, her sail begins to fill, and is full. */
const FILLS = [ 0.5, 0.95 ] as const

/** How far the foot of her sail is eased off her middle line: the least, the most, and how much of the wind's angle off her bow. */
const EASED = { least: 0.3, most: 1.15, part: 0.52 } as const

/** How far she lies over with her sail full, in radians, and how far her bow lifts at her best. */
const HEEL = 0.15
const TRIM = 0.025

/** Places along each stretch of her way at which it is worked out, once. */
const FINE = 64

type Place = readonly [number, number]

/** How she is at one moment, at her anchor or under way. */
export interface Sailing extends Berth {

  /** How fast she goes through the water, as a part of her best: nothing at her anchor. */
  way: number

  /** How much her sail draws: nothing when it shakes, head to wind, and 1 when it is full. */
  set: number

  /** How far the foot of her sail is eased off her middle line, in radians, to starboard. */
  swing: number

  /** Whether her anchor is aboard: no rope leads from her stem. */
  weighed: boolean
}

/** Her round, worked out once: where she is along it at each moment of the day. */
export interface Voyage {

  /** The second of the day she leaves her berth, how many seconds she is gone, and how long it is till she next leaves it: a day. */
  readonly weighs: number
  readonly away:   number
  readonly period: number

  /** How long her way is, in world units. */
  readonly length: number

  /** Whether she is off her anchor at `time`: from the moment she casts off it to the moment she lies to it again. */
  under (time: number): boolean

  /** How she is at `time` seconds, written into `out`. */
  at (time: number, out: Sailing): Sailing
}

/** Ease that starts and ends with zero velocity and zero acceleration. */
function ease (value: number): number {
  const t = Math.min(1, Math.max(0, value))

  return t * t * t * (t * (t * 6 - 15) + 10)
}

function smoothstep (from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))

  return t * t * (3 - 2 * t)
}

/**
 * A centripetal Catmull-Rom spline through `b` and `c`, shaped by their
 * neighbours: the kind that never overshoots where the places it is drawn
 * through are far apart on one side and close on the other, as hers are
 * where the open bay gives way to the turn at her berth. (three's
 * `CatmullRomCurve3` is the same curve, for points in space and with a
 * vector made a call.)
 */
function between (a: Place, b: Place, c: Place, d: Place, part: number, out: [number, number]): [number, number] {
  const t1 = Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5
  const t2 = t1 + Math.hypot(c[0] - b[0], c[1] - b[1]) ** 0.5
  const t3 = t2 + Math.hypot(d[0] - c[0], d[1] - c[1]) ** 0.5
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

/**
 * The boat's day: at her anchor through the night and the morning, and in
 * the afternoon a round of the bay under sail, home before the sun is down.
 *
 * A pure function of the time, like the anchor's. She is hauled up to her
 * anchor, pays off on the starboard tack and stands out to the south-east;
 * goes round with the wind behind her; comes home along the shore, past the
 * skerry, on the other tack; and is put head to wind over her berth, where
 * she loses her way, her sail shaking, and falls back to lie as she lay.
 * Her way is one smooth line through the places typed above, gone along at
 * a pace that gathers, eases as she nears home, and is checked at the end.
 * Under way her sail is full on whichever side the wind puts it, eased as
 * far as the wind is off her bow; she lies over from it, and rides the same
 * swell (`rideSwell`).
 */
export function createVoyage (mooring: Mooring, wind: Wind): Voyage {
  const [ wx, wz ] = wind.direction
  const { rest }   = mooring

  // Up the wind's own line through her berth at both ends: out of it ahead,
  // toward her anchor, and into it from the side, to stop a little past it.
  const along  = (far: number): Place => [ rest.x - wx * far, rest.z - wz * far ]
  const places = [ along(-HAUL), along(0), along(HAUL), ...ROUND, along(SHOOT), along(SHOOT + HAUL) ]
  const count  = (places.length - 3) * FINE + 1
  const xs     = new Float64Array(count)
  const zs     = new Float64Array(count)
  const heads  = new Float64Array(count)
  const paces  = new Float64Array(count)
  const times  = new Float64Array(count)
  const gone   = new Float64Array(count)

  const place: [number, number] = [ 0, 0 ]

  for (let index = 0; index < count; index += 1) {
    const stretch = Math.min(places.length - 4, Math.floor(index / FINE))

    between(places[stretch]!, places[stretch + 1]!, places[stretch + 2]!, places[stretch + 3]!, index / FINE - stretch, place)

    xs[index]   = place[0]
    zs[index]   = place[1]
    gone[index] = index ? gone[index - 1]! + Math.hypot(place[0] - xs[index - 1]!, place[1] - zs[index - 1]!) : 0
  }

  // Her heading at each place, as three turns her: along the way from the
  // place before to the place after, and kept from winding back on itself.
  for (let index = 0; index < count; index += 1) {
    const before = Math.max(0, index - 1)
    const after  = Math.min(count - 1, index + 1)
    const head   = Math.atan2(zs[before]! - zs[after]!, xs[after]! - xs[before]!)
    const last   = index ? heads[index - 1]! : head

    heads[index] = last + Math.atan2(Math.sin(head - last), Math.cos(head - last))
  }

  const length = gone[count - 1]!

  // Her pace at each place: what she has gathered, what she is eased to as
  // she nears home, and what is left her when she is put head to wind.
  for (let index = 0; index < count; index += 1) {
    const left  = length - gone[index]!
    const going = EASY + (FULL - EASY) * smoothstep(EASES[1], EASES[0], left)

    paces[index] = Math.max(CREEP, Math.min(Math.sqrt(2 * GATHER * gone[index]!), going, Math.sqrt(2 * CHECK * left)))
    times[index] = index ? times[index - 1]! + (gone[index]! - gone[index - 1]!) * 2 / (paces[index]! + paces[index - 1]!) : 0
  }

  const away   = times[count - 1]!
  const weighs = ((HOME_AT - away) % DAY + DAY) % DAY

  /** Seconds since she weighed, at `time`. */
  const since = (time: number): number => ((time - weighs) % DAY + DAY) % DAY

  /** The last place worked out that she has passed `spent` seconds after weighing. */
  function passed (spent: number): number {
    let low  = 0
    let high = count - 1

    while (high - low > 1) {
      const middle = low + high >> 1

      if (times[middle]! <= spent)
        low = middle
      else
        high = middle
    }

    return low
  }

  return {
    weighs,
    away,
    length,
    period: DAY,

    under (time) {
      return since(time) < away + SETTLE
    },

    at (time, out) {
      berthAt(mooring, wind, time, out)

      out.way     = 0
      out.set     = 0
      out.swing   = 0
      out.weighed = false

      const spent = since(time)

      if (spent >= away + SETTLE)
        return out

      // On her way: between two places worked out, and as much of it as she
      // has left her anchor for.
      const index = passed(Math.min(spent, away))
      const next  = Math.min(count - 1, index + 1)
      const part  = next === index ? 0 : Math.min(1, (Math.min(spent, away) - times[index]!) / (times[next]! - times[index]!))
      const taken = ease(spent / CAST) * (1 - ease((spent - away) / SETTLE))
      const head  = heads[index]! + (heads[next]! - heads[index]!) * part

      out.x   += (xs[index]! + (xs[next]! - xs[index]!) * part - out.x) * taken
      out.z   += (zs[index]! + (zs[next]! - zs[index]!) * part - out.z) * taken
      out.yaw += Math.atan2(Math.sin(head - out.yaw), Math.cos(head - out.yaw)) * taken

      // The wind on her: how far off her bow it comes from, and the part of
      // it that blows across her to starboard.
      const off    = Math.acos(Math.max(-1, Math.min(1, -(wx * Math.cos(out.yaw) - wz * Math.sin(out.yaw)))))
      const across = wx * Math.sin(out.yaw) + wz * Math.cos(out.yaw)
      const side   = Math.max(-1, Math.min(1, across / 0.3))

      out.set     = taken * smoothstep(FILLS[0], FILLS[1], off)
      out.swing   = side * out.set * Math.max(EASED.least, Math.min(EASED.most, off * EASED.part))
      out.way     = spent < away ? taken * (paces[index]! + (paces[next]! - paces[index]!) * part) / FULL : 0
      out.weighed = spent > CAST * 0.4 && spent < away + SETTLE * 0.35

      rideSwell(wind, mooring.level, time, out)

      out.roll  += HEEL * out.set * side * (0.75 + 0.25 * wind.gustAt(out.x, out.z, time))
      out.pitch += TRIM * out.way

      return out
    },
  }
}

// perf: trivial — her way is worked out once, some nine hundred places. A
// step at her anchor is the anchor's own; under way a search of ten steps,
// a dozen sines and one question more to the wind.
