// src/world/shared/yair.ts
import type { Burn } from './burn.ts'
import type { Ground } from './ground.ts'
import { distanceToSpan } from './path.ts'
import type { Waypoint } from './path.ts'

/**
 * Where the yair lies: the middle of the half-round its wall goes about,
 * the way the shore runs there, and how far the wall stands from that
 * middle along the shore and out to sea.
 *
 * Typed in, like the pier, because it was chosen by looking, and by what
 * was there already: it lies across the mouth of the burn, in the pocket of
 * strand between the west beach and the landing, where the fish come in on
 * the flood to the fresh water. Its seaward arc is on the lip the ebb just
 * bares; its east arm stops short of the landing's row of stones and of the
 * way the tour walks in; from `hero` that arm is the near one, left of the
 * light (`yair.test.ts` holds all of that).
 */
export const SITE = { x: 35.3, z: 94.2, shore: [ 0.912, -0.41 ], half: 5.2, out: 6.2 } as const

/**
 * How high over high water the wall's top is: a hand, level all the way
 * round, so the last of the flood goes over it by the open shoreward side
 * and the ebb is held behind it.
 */
export const CREST = 0.12

/** Half the wall's breadth at its foot: a dyke a stride and a half through. */
export const HALF_WALL = 0.62

/** How much lower than the crest the land must be for the wall to be built on it: its arms end where the beach comes up to its top. */
const BUILT_FROM = 0.14

/** How far apart along the wall its line is told. */
const STRIDE = 0.25

/** Half the gap the burn is let out by: the eye, shut with a hurdle. */
const EYE_HALF = 0.75

/**
 * The fence on the wall: stakes driven beside its seaward arc with a net
 * between them, so the flood does not carry the fish back over the top.
 * How far either side of the eye it runs, along the wall; how far apart the
 * stakes stand; how high over the crest their heads are, give or take; and
 * how high the net's rope.
 */
const FENCE = { before: 5.9, after: 5.2, apart: 1.55, over: 1.5, uneven: 0.09, rope: 1.28 } as const

/**
 * How far under high water the pool is held when the sea has gone from
 * round the wall: the height of the hurdle's sill in the eye. The strand
 * inside the wall that lies lower than this is under water at the bottom of
 * the ebb, and gives back the sky.
 */
export const HELD = 0.74

/**
 * Where a wading bird works inside the wall, as places along it from its
 * east tip and how far in from its middle line: from the pool under the
 * east arm, clear of the fence, up the strand to the beach's foot.
 */
const WADE = { deep: [ 5.7, 1.6 ], top: [ 1.6, 1.5 ]} as const

/** A place on the wall's middle line. */
export interface WallPoint extends Waypoint {

  /** How far along the wall from its east tip. */
  readonly along: number

  /** The land's height under it. */
  readonly bed: number

  /** Unit direction out of the yair, square to the wall. */
  readonly out: readonly [number, number]
}

/** A stake of the fence: where it stands, the land at its foot, and the height of its head. */
export interface Stake extends Waypoint {
  readonly along: number
  readonly foot:  number
  readonly top:   number
}

/**
 * The yair: a fish trap as old as the pier's stones. A crescent of dry
 * wall on the strand, open to the shore, its top level with the tide's last
 * hand: the flood covers it, the fish come in over it to the burn, and the
 * ebb leaves them in the pool it holds.
 *
 * A layout, DOM-free and GPU-free like the pier's: the feature builds on it,
 * the sea breaks on it at high water, the land is told where its pool
 * stands, the waders keep off its wall, and a test can ask where it is.
 */
export interface Yair {

  /** World height of the wall's top, and of the pool the ebb leaves behind it. */
  readonly crest: number
  readonly held:  number

  /** The wall's middle line from its east tip round by the sea to its west one, a quarter of a unit apart. */
  readonly wall:   readonly WallPoint[]
  readonly length: number

  /** Where the burn goes out through it, and half the gap's width along the wall. */
  readonly eye: WallPoint & { readonly half: number }

  /** The fence's stakes, in the wall's order; and how high over the crest the net's rope is made fast to them. */
  readonly stakes: readonly Stake[]
  readonly rope:   number

  /** The line a wading bird keeps to within the wall: from the pool up to the beach's foot. */
  readonly wade: readonly [Waypoint, Waypoint]

  /** The place `along` the wall from its east tip, and `off` its middle line outward. */
  place (along: number, off?: number): Waypoint

  /** How far a place is from the wall's middle line. */
  distanceTo (x: number, z: number): number

  /** Whether a place is within the wall's round. */
  holds (x: number, z: number): boolean
}

/** The place on the half-round at `turn` radians from the shore's line, east to west by the sea. */
function around (turn: number): Waypoint {
  const [ sx, sz ] = SITE.shore
  const along      = Math.cos(turn) * SITE.half
  const out        = Math.sin(turn) * SITE.out

  // Seaward of a shore that runs (sx, sz) with the sea on its right hand is (-sz, sx).
  return { x: SITE.x + sx * along - sz * out, z: SITE.z + sz * along + sx * out }
}

export function createYair (ground: Ground, burn: Burn): Yair {
  const crest = ground.waterLevel + CREST
  const low   = (turn: number): boolean => {
    const { x, z } = around(turn)

    return ground.heightAt(x, z) < crest - BUILT_FROM
  }

  // From the apex each way to where the beach has come up to the crest.
  let from = Math.PI / 2
  let to   = Math.PI / 2

  while (from > -Math.PI / 2 && low(from - 0.01))
    from -= 0.01

  while (to < Math.PI * 1.5 && low(to + 0.01))
    to += 0.01

  // The line, finely, and then a quarter of a unit apart along it.
  const fine = Array.from({ length: 721 }, (_, index) => around(from + (to - from) * index / 720))
  const run  = [ 0 ]

  for (let index = 1; index < fine.length; index += 1)
    run.push(run[index - 1]! + Math.hypot(fine[index]!.x - fine[index - 1]!.x, fine[index]!.z - fine[index - 1]!.z))

  const length = run.at(-1)!
  const count  = Math.round(length / STRIDE)

  /** The line's place `along` it, between the fine points. */
  const lineAt = (along: number): Waypoint => {
    const far  = Math.min(Math.max(along, 0), length)
    let index  = Math.min(fine.length - 2, Math.floor(far / length * (fine.length - 1)))

    while (index > 0 && run[index]! > far)
      index -= 1

    while (index < fine.length - 2 && run[index + 1]! < far)
      index += 1

    const part = (far - run[index]!) / Math.max(run[index + 1]! - run[index]!, 1e-9)

    return { x: fine[index]!.x + (fine[index + 1]!.x - fine[index]!.x) * part, z: fine[index]!.z + (fine[index + 1]!.z - fine[index]!.z) * part }
  }

  const pointAt = (along: number): WallPoint => {
    const { x, z } = lineAt(along)
    const before   = lineAt(along - 0.05)
    const after    = lineAt(along + 0.05)
    const span     = Math.hypot(after.x - before.x, after.z - before.z)

    // East to west by the sea: out of the yair is on the left hand, seaward at the apex.
    return { x, z, along, bed: ground.heightAt(x, z), out: [ (after.z - before.z) / span, -(after.x - before.x) / span ]}
  }

  const wall = Array.from({ length: count + 1 }, (_, index) => pointAt(index / count * length))

  // The eye is where the burn crosses the wall.
  const eye = wall.reduce((best, point) => burn.distanceTo(point.x, point.z) < burn.distanceTo(best.x, best.z) ? point : best)

  // One either side of the eye, and from those outward along the wall.
  const offs = [] as number[]

  for (let off = EYE_HALF; off <= FENCE.before; off += FENCE.apart)
    offs.unshift(-off)

  for (let off = EYE_HALF; off <= FENCE.after; off += FENCE.apart)
    offs.push(off)

  const stakes = offs.map(off => eye.along + off).filter(along => along > 0.5 && along < length - 0.5)
    .map((along, index): Stake => {
      const { x, z } = lineAt(along)

      return { x, z, along, foot: ground.heightAt(x, z), top: crest + FENCE.over + FENCE.uneven * Math.sin(index * 2.4 + 1) }
    })

  const within = (along: number, inward: number): Waypoint => {
    const point = pointAt(along)

    return { x: point.x - point.out[0] * inward, z: point.z - point.out[1] * inward }
  }

  return {
    crest,
    held: ground.waterLevel - HELD,
    wade: [ within(WADE.deep[0], WADE.deep[1]), within(WADE.top[0], WADE.top[1]) ],
    wall,
    length,
    eye:  { ...eye, half: EYE_HALF },
    stakes,
    rope: FENCE.rope,

    place (along, off = 0) {
      const point = pointAt(along)

      return { x: point.x + point.out[0] * off, z: point.z + point.out[1] * off }
    },

    distanceTo (x, z) {
      let nearest = Infinity

      for (let index = 4; index < wall.length; index += 4)
        nearest = Math.min(nearest, distanceToSpan(x, z, wall[index - 4]!, wall[index]!))

      return Math.min(nearest, distanceToSpan(x, z, wall[wall.length - 1 - (wall.length - 1) % 4]!, wall.at(-1)!))
    },

    holds (x, z) {
      const [ sx, sz ] = SITE.shore
      const along      = (x - SITE.x) * sx + (z - SITE.z) * sz
      const out        = -(x - SITE.x) * sz + (z - SITE.z) * sx

      return (along / SITE.half) ** 2 + (out / SITE.out) ** 2 < 1
    },
  }
}

// perf: trivial — some seven hundred ground samples, once. `distanceTo` is
// two dozen spans; `holds` two products.
