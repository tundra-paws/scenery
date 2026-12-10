// src/world/shared/kelp.ts
import type { Ground } from './ground.ts'
import { BOD_DEEP, BOD_LONG } from './noost.ts'
import type { Noost } from './noost.ts'
import { distanceToSpan } from './path.ts'
import type { Waypoint } from './path.ts'

/**
 * Where along the west beach the kilns are dug, as the world's `x`: west of
 * the böd, where the beach runs straight and the sand lies broad under the
 * brae. Typed in, like the böd's site, because it was chosen by looking: from
 * `hero` the beach is edge-on at the frame's left, and the smoke the wind
 * takes from it lies up the brae in front of the hill's dark west flank.
 * Which of them is burning: the two west ones. The last, nearest the böd, is
 * laid and waiting: burning, its smoke would climb to lie under `summit`.
 */
const KILNS = [
  { x: -26, burning: true },
  { x: -19, burning: true },
  { x: -12, burning: false },
] as const

/** How high over high water a kiln is dug: the top of the beach, where the storm's weed is thrown up and the flood never reaches. */
const CREST = 0.8

/** Where the search down the beach for that height begins, and the stride it takes. */
const FROM   = 84
const STRIDE = 0.05

/** A kiln's radius to the outside of its stones, and how deep its pit goes under the beach. */
export const KILN_RADIUS = 0.85
export const KILN_PIT    = 0.35

/**
 * Up the beach from the kilns' line, as it is worked: the weed thrown down
 * below each kiln, on the side toward the böd; the stooks either side of it;
 * the way along the beach above them; and the stances above that, behind
 * the gap between two kilns. How far up (down, below naught), how far
 * along, how long and how wide.
 */
const HEAP   = { up: -0.9, aside: -1.6, radius: 0.75 } as const
const STOOKS = { up: 0.4, aside: 2.5 } as const
const WAY_UP = 1.8
const STANCE = { up: 3.4, half: 1.5 } as const

/** How far a downhill direction is read either way. */
const REACH = 1.5

/** A kiln: a round pit at the top of the beach, lined with stones, the weed burnt in it. */
export interface Kiln extends Waypoint {

  /** The beach's height at its middle, before it was dug. */
  readonly floor: number

  /** Unit direction down the beach, toward the sea. */
  readonly fall: readonly [number, number]

  /** Whether it is burning: smoke, and a glow in it after dark. */
  readonly burning: boolean
}

/** A stance: a low dyke along the beach the tangles are laid over to dry, from one end of its middle line to the other. */
export interface Stance {
  readonly from: Waypoint
  readonly to:   Waypoint
}

/** A heap of wrack carried up from the ebb and thrown down by a kiln, to dry before it goes in. */
export interface Heap extends Waypoint {
  readonly radius: number
}

/**
 * The kelp: what the sea casts up after a blow, worked on the west beach.
 *
 * The tangle and the wrack are carried up from the ebb and dried, the
 * tangles stood in stooks and laid over low stone dykes (the stances), the
 * wrack thrown in heaps; then burnt, a day at a time, in round pits lined
 * with stone at the top of the beach. The smoke is thick and white and goes
 * where the wind takes it: up the brae. What is left is the kelp, a grey
 * slag in the pit, broken up and shipped. Nobody is at it: two kilns are
 * burning, the third is laid and waiting, and the fork is left in a heap.
 *
 * A layout, like the böd's: the feature builds on it, the boulders, the
 * grass and the flock keep off it, and a test can ask where everything is.
 */
export interface Kelp {
  readonly kilns:   readonly Kiln[]
  readonly stances: readonly Stance[]
  readonly stooks:  readonly Waypoint[]
  readonly heaps:   readonly Heap[]

  /** The trodden way along the top of the beach, from the böd's gable past every kiln. */
  readonly way: readonly Waypoint[]

  /** How far a place is from a kiln, a stance, a stook or a heap. */
  distanceTo (x: number, z: number): number

  /** How far a place is from the middle of the way along the beach. */
  distanceToSpur (x: number, z: number): number
}

/** The land's downhill direction at a place. */
function fallAt (ground: Ground, x: number, z: number): readonly [number, number] {
  const dx    = ground.heightAt(x + REACH, z) - ground.heightAt(x - REACH, z)
  const dz    = ground.heightAt(x, z + REACH) - ground.heightAt(x, z - REACH)
  const grade = Math.hypot(dx, dz) || 1

  return [ -dx / grade, -dz / grade ]
}

/** Down the beach at `x` from `FROM` until the land is no higher than `height` over the water. */
function findHeight (ground: Ground, x: number, height: number): Waypoint {
  let z = FROM

  while (ground.heightAt(x, z) > ground.waterLevel + height && z < FROM + 30)
    z += STRIDE

  return { x, z }
}

/** A place moved up the beach from `at` by `up`, against `fall`, and along it by `aside`. */
function moved (at: Waypoint, fall: readonly [number, number], up: number, aside = 0): Waypoint {
  return { x: at.x - fall[0] * up - fall[1] * aside, z: at.z - fall[1] * up + fall[0] * aside }
}

export function createKelp (ground: Ground, noost: Noost): Kelp {
  const kilns = KILNS.map(({ x, burning }): Kiln => {
    const site = findHeight(ground, x, CREST)

    return { ...site, floor: ground.heightAt(site.x, site.z), fall: fallAt(ground, site.x, site.z), burning }
  })

  // A stance up the beach behind each gap between two kilns, along the shore.
  const stances = kilns.slice(1).map((east, index): Stance => {
    const west   = kilns[index]!
    const middle = moved({ x: (west.x + east.x) / 2, z: (west.z + east.z) / 2 }, east.fall, STANCE.up)
    const run    = Math.hypot(east.x - west.x, east.z - west.z)
    const along  = [ (east.x - west.x) / run, (east.z - west.z) / run ] as const

    return {
      from: { x: middle.x - along[0] * STANCE.half, z: middle.z - along[1] * STANCE.half },
      to:   { x: middle.x + along[0] * STANCE.half, z: middle.z + along[1] * STANCE.half },
    }
  })

  // The stooks either side of each kiln; the heap below it, bigger by the one not yet lit.
  const stooks = kilns.flatMap(kiln => [ -1, 1 ].map(hand => moved(kiln, kiln.fall, STOOKS.up, hand * STOOKS.aside)))
  const heaps  = kilns.map((kiln): Heap => ({ ...moved(kiln, kiln.fall, HEAP.up, HEAP.aside), radius: HEAP.radius * (kiln.burning ? 1 : 1.35) }))

  // From the böd's west gable down onto the beach, and west along its top above every kiln.
  const gable = noost.bod.place(BOD_DEEP / 2 + 0.9, -(BOD_LONG / 2 + 0.8))
  const way   = [ gable, ...kilns.toReversed().map(kiln => moved(kiln, kiln.fall, WAY_UP)) ]

  return {
    kilns,
    stances,
    stooks,
    heaps,
    way,

    distanceTo (x, z) {
      let nearest = Infinity

      for (const kiln of kilns)
        nearest = Math.min(nearest, Math.hypot(x - kiln.x, z - kiln.z) - KILN_RADIUS)

      for (const stance of stances)
        nearest = Math.min(nearest, distanceToSpan(x, z, stance.from, stance.to) - 0.35)

      for (const stook of stooks)
        nearest = Math.min(nearest, Math.hypot(x - stook.x, z - stook.z) - 0.4)

      for (const heap of heaps)
        nearest = Math.min(nearest, Math.hypot(x - heap.x, z - heap.z) - heap.radius)

      return nearest
    },

    distanceToSpur (x, z) {
      let nearest = Infinity

      for (let index = 1; index < way.length; index += 1)
        nearest = Math.min(nearest, distanceToSpan(x, z, way[index - 1]!, way[index]!))

      return nearest
    },
  }
}

// perf: trivial — a few hundred ground samples, once. `distanceTo` is a
// dozen distances; `distanceToSpur` three spans.
