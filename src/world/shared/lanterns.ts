// src/world/shared/lanterns.ts
import * as THREE from 'three'

import { DAY } from './daylight.ts'
import type { Ground } from './ground.ts'
import type { Held } from './nodes.ts'
import type { Path, Waypoint } from './path.ts'
import type { Pier } from './pier.ts'
import { RING, WAYS_IN } from './ring.ts'

/**
 * A lantern of ice: how wide the block is and how tall, and how far up it
 * the floor of its hollow is. A bucket of the burn's water left out in the
 * frost, the middle poured out before it froze through, turned out on the
 * snow and a light set in the hollow.
 */
export const LANTERN = { wide: 1, tall: 1.15, hollow: 0.52 } as const

/**
 * Along the path: how far from the waterline the first one stands and how
 * far it is from each to the next (between the waymarks, never at one); how
 * near the top the last may be, where the cairn is; and how far from the
 * path's middle they are set, clear of the bare earth.
 */
const FIRST = 3.5
const GAP   = 5
const LAST  = 4.5
const ASIDE = 2.2

/**
 * On the pier: how far along its deck from the root each stands, and how
 * far off its middle line (toward its lee, or away), from the one nearest
 * the light at its head in to the beach. The round begins there.
 */
const ON_PIER = [[ 9, -1.15 ], [ 5.8, 1.15 ], [ 2.6, -1.15 ]] as const

/**
 * Beside a side way: how far in from its end the first stands and how far
 * it is from each to the next, and how far from its middle they are set. A
 * side way is one pair of feet wide, so nearer than the path's.
 */
const SIDE = { first: 2.6, gap: 5.6, aside: 1.7 } as const

/** How high over high water a lantern's foot must be: over the tide's own mark, where nothing is ever washed. */
const DRY = 0.7

/** How far up or down the path a lantern may be moved to find room, a try at a time, either side. */
const SHIFTS = [ 0, 0.9, -0.9, 1.7, -1.7, 2.4, -2.4 ] as const

/** How far a lantern keeps from the middle of any stretch of the path but its own, how much room it wants from whatever else is there, and how far from the next lantern. */
const OFF_PATH = 1.95
const ROOM     = 1
const APART    = 3.4

/** The two at the ring's way in from the path: how far round from the middle of the gap each stands, in radians, one either side. */
const AT_GAP = 0.27

/**
 * The fire in the ring: which way from the ring's middle it is laid, as an
 * angle from +x toward +z, and how far. A little west of the middle, on the
 * level top, toward the way in the low sun comes by: `hero` sees its flames
 * over the brow and the tall stones behind them lit; the tour, which comes
 * over the ring's east side to `seaward` and crosses its south side from
 * `ring` to `peats`, keeps clear of it, and the wind takes its smoke north,
 * away from both (tests).
 */
const FIRE = { toward: -2.55, out: 1.8 } as const

/** How big the fire is, as the radius of the kerb of stones round it. */
export const HEARTH = 1.35

/**
 * When they are lit and put out. Somebody goes up the path with a taper
 * before the light goes, from the landing to the ring, and comes back down
 * it in the morning: how many seconds before the day's end the first is
 * lit, how many seconds from one to the next, and the second of the day
 * the topmost is put out at, a little after sunrise. The last is alight
 * well before second ten, when the pictures are taken.
 */
const LIT_BEFORE = 24
const EACH       = 0.85
const OUT_AT     = 214

/** How strong their light on the snow is by day and in the dark, and how much it wavers. Less in the dark: there is nothing else for it to be seen against. */
const BY_DAY  = 2.5
const BY_DARK = 1.2
const FLICKER = 0.05

/** Which way a lantern stands beside: the pier's deck, the path, the ring's way in, or the peat road. */
export type Way = 'pier' | 'path' | 'ring' | 'road'

/** One lantern: where it stands, the height of what it stands on, which way it lights, and which it is in the order they are lit. On the pier's deck its light falls on no ground. */
export interface Lantern extends Waypoint {
  foot:  number
  order: number
  way:   Way
}

/** Somewhere a fire is laid on the ground. */
export interface Laid extends Waypoint {
  foot: number
}

/**
 * The lights on the longest night: a lantern of ice every few strides, in
 * along the pier from the light at its head, up the path from the landing
 * to the cairn, two at the ring's way in, and back down the peat road from
 * the moss to the house; and a fire laid in the ring. The round somebody
 * walks is lit, and nobody is seen on it.
 *
 * Where each stands is the path's; which side, whatever leaves it room.
 * DOM-free and GPU-free: the tests ask it, the waymarks lay its ice, the
 * land takes its light and the flames are `features/lanterns`.
 */
export interface Lanterns {

  /** Every lantern, in the order they are lit. */
  readonly lights: readonly Lantern[]

  /** The fire in the ring. */
  readonly fire: Laid

  /** How many are alight now, as a number that runs on between one and the next: written by `step`. */
  readonly lit: Held<number>

  /** How strong their light on the land is now: written by `step`. */
  readonly glow: Held<number>

  /** How far a place is from the nearest lantern, or from the fire's kerb. */
  distanceTo (x: number, z: number): number

  /** Set `lit` and `glow` for `time` seconds, by day (`night` 0) or in the dark (1). */
  step (time: number, night: number): void
}

/** The place `distance` along a line of points, and the unit direction the line runs there. */
function along (line: readonly Waypoint[], distance: number): { x: number, z: number, ahead: readonly [number, number]} | null {
  let left = distance

  for (let index = 1; index < line.length; index += 1) {
    const from = line[index - 1]!
    const to   = line[index]!
    const span = Math.hypot(to.x - from.x, to.z - from.z)

    if (left <= span && span > 0)
      return { x: from.x + (to.x - from.x) * left / span, z: from.z + (to.z - from.z) * left / span, ahead: [ (to.x - from.x) / span, (to.z - from.z) / span ]}

    left -= span
  }

  return null
}

/** `value` brought into 0 to `span`. */
function wrap (value: number, span: number): number {
  return (value % span + span) % span
}

/**
 * How many of `count` lanterns are alight at `time`, as a number that runs
 * on: 3.4 is three alight and the taper on its way to the fourth. They are
 * lit from the first up and put out from the last down, so those alight
 * are always the first so many.
 */
export function litAt (time: number, count: number): number {
  const since = wrap(time + LIT_BEFORE, DAY)
  const gone  = wrap(time - OUT_AT, DAY)

  // Whichever was begun last is what is going on: the lighting, or the putting out.
  return since < gone ? Math.min(since / EACH, count) : Math.max(count - gone / EACH, 0)
}

/** How many flames there are to draw for a count that runs on: one is alight from halfway to its number. */
export function alight (lit: number): number {
  return Math.floor(lit + 0.5)
}

/** How bright a flame is at `time`, about one: a wick in a hollow of ice, out of the wind, hardly wavers. */
export function waver (time: number): number {
  return 1 + FLICKER * Math.sin(time * 6.1) * Math.sin(time * 2.7 + 0.9)
}

export function createLanterns (ground: Ground, path: Path, pier: Pier, road: readonly Waypoint[], room: (x: number, z: number) => number): Lanterns {
  const lights: Lantern[] = []
  const lit               = { value: 0 }
  const glow              = { value: 0 }

  // One either side of the ring's way in from the path, at the stones' feet.
  const gate = [ -1, 1 ].map(hand => {
    const angle = WAYS_IN[0].at + hand * AT_GAP

    return { x: RING.x + Math.cos(angle) * RING.radius, z: RING.z + Math.sin(angle) * RING.radius }
  })

  /** Whether a lantern may stand here: on dry land, off the path, clear of what is built, and of the ones already set. */
  const free = (x: number, z: number): boolean => ground.heightAt(x, z) >= ground.waterLevel + DRY && path.distanceTo(x, z) >= OFF_PATH && room(x, z) >= ROOM && [ ...lights, ...gate ].every(light => Math.hypot(light.x - x, light.z - z) >= APART)

  const set = ({ x, z }: Waypoint, way: Way): void => {
    lights.push({ x, z, foot: ground.heightAt(x, z), order: lights.length, way })
  }

  /** Lanterns beside a way, from its first point on: on one side and then the other, wherever there is room. */
  const light = (way: Way, at: (distance: number) => ReturnType<typeof along>, first: number, gap: number, aside: number): void => {
    for (let distance = first, side = 1; at(distance); distance += gap, side = -side) {
      const tries = SHIFTS.flatMap(shift => [ side, -side ].flatMap(hand => {
        const stretch = at(distance + shift)

        return stretch ? [{ x: stretch.x - stretch.ahead[1] * aside * hand, z: stretch.z + stretch.ahead[0] * aside * hand }] : []
      }))
      const found = tries.find(spot => free(spot.x, spot.z))

      if (found)
        set(found, way)
    }
  }

  // In along the pier, on one edge of its deck and then the other.
  for (const [ far, across ] of ON_PIER)
    lights.push({ ...pier.place(far, across), foot: pier.jetty.deck, order: lights.length, way: 'pier' })

  // Then up the path, to the ring, and home by the peat road.
  light('path', distance => distance <= path.length - LAST ? path.at(distance) : null, FIRST, GAP, ASIDE)
  gate.forEach(spot => set(spot, 'ring'))
  light('road', distance => along(road, distance), SIDE.first, SIDE.gap, SIDE.aside)

  const fx   = RING.x + Math.cos(FIRE.toward) * FIRE.out
  const fz   = RING.z + Math.sin(FIRE.toward) * FIRE.out
  const fire = { x: fx, z: fz, foot: ground.heightAt(fx, fz) }

  return {
    lights,
    fire,
    lit,
    glow,

    distanceTo (x, z) {
      return lights.reduce((nearest, light) => Math.min(nearest, Math.hypot(light.x - x, light.z - z)), Math.hypot(fire.x - x, fire.z - z) - HEARTH)
    },

    step (time, night) {
      lit.value  = litAt(time, lights.length)
      glow.value = THREE.MathUtils.lerp(BY_DAY, BY_DARK, night) * waver(time)
    },
  }
}

// perf: trivial — some twenty places found once, each a few questions of the
// path and of what is built; a step is two sines and a division.
