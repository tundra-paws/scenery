// src/world/shared/noost.ts
import type { Ground } from './ground.ts'
import { distanceToSpan } from './path.ts'
import type { Waypoint } from './path.ts'

/**
 * Where the böd stands: on the bank at the top of the west beach, between
 * the head-dyke's foot and the burn, across the bay from the pier.
 *
 * Typed in, like the shelter's site, because it was chosen by looking: from
 * `hero` it stands left of the light's tower, its seaward wall and its east
 * gable lit by the low sun, against the inbye's green and the rust of the
 * bracken over it. How it sits there (which way it faces, how high its floor
 * is) is read from the land.
 */
const BOD_SITE: Waypoint = { x: 15.4, z: 91.2 }

/** The böd's walls' outer line: along its ridge, and across it. */
export const BOD_LONG = 7.4
export const BOD_DEEP = 4.8

/**
 * Its height over its floor: two low storeys to the eaves, and the ridge.
 * The floor is laid this far over the land at the foot of its seaward wall:
 * a bank this steep is dug into at the back and built up at the front.
 */
export const BOD_EAVE  = 3.6
export const BOD_RIDGE = 5.7

const PLINTH           = 0.9

/** The door in the seaward wall: its middle along the wall from the ridge's middle, toward the noost, and half its width. */
export const BOD_DOOR      = 1.4
export const BOD_DOOR_HALF = 0.55

/**
 * The noost: a hollow dug into the bank above the tide, the shape of the
 * boat it holds, its sides lined with stone. Where its mouth is, how far it
 * reaches up the beach, half its width, and how far it is turned from
 * straight up the beach toward the böd (so it climbs the bank on a slant,
 * as a boat is hauled up one).
 */
const NOOST = { x: 23, z: 94.1, length: 6.6, half: 1.5, skew: -0.42 } as const

/** How much its floor climbs for each stride in: a boat's keel lies near level in it. */
export const NOOST_RISE = 0.24

/** How far under the land at its mouth the noost's floor begins. */
const MOUTH_SUNK = 0.15

/**
 * The slip: timbers laid across the beach below the noost's mouth, for the
 * keel to run down on to the tide. How far down the beach they reach, and
 * how far apart they lie.
 */
export const SLIP = { reach: 5.4, apart: 0.9 } as const

/** Half the distance over which the fall of the land is measured. */
const REACH = 3

/** How far out of the door its step lies, and spans a way is drawn in. */
const STEP  = 0.9
const SPANS = 8

/** The böd: a store for the fishing, of the house's stone, roofed with flags. */
export interface Bod extends Waypoint {

  /** World height of its floor. */
  readonly floor: number

  /** Unit direction across its ridge, the way the land falls: out of its seaward wall. */
  readonly fall: readonly [number, number]

  /** Unit direction along its ridge, toward the noost. */
  readonly along: readonly [number, number]

  /** A place in its own frame: `across` toward the sea, `along` toward the noost, from the middle of its floor. */
  place (across: number, along: number): Waypoint
}

/** The noost, in its own frame: `along` from its mouth up the beach, `across` from its middle line. */
export interface Hollow extends Waypoint {

  /** Unit direction up it, from the mouth, and across it. */
  readonly up:     readonly [number, number]
  readonly aside:  readonly [number, number]
  readonly length: number
  readonly half:   number

  /** World height of its floor at its mouth. */
  readonly mouth: number

  /** A place in its frame. */
  place (along: number, across: number): Waypoint

  /** World height of its floor, `along` it. */
  floorAt (along: number): number
}

/**
 * The shore the island's boats are kept on: the böd for the gear, the noost
 * with the old boat in it, and the slip below it.
 *
 * DOM-free and GPU-free, like the yard: the feature builds on it, everything
 * that grows or grazes keeps off it, the terrain leaves its land out of the
 * hollow and wears the way to the door, and a test can ask where it is.
 */
export interface Noost {
  readonly bod:   Bod
  readonly noost: Hollow

  /** The trodden way from the böd's door along the top of the beach to the noost's mouth. */
  readonly way: readonly Waypoint[]

  /** How far a place is from the böd's walls or the noost's lining. Nothing, inside either. */
  distanceTo (x: number, z: number): number

  /** How far a place is from the middle of the way, or of the slip. */
  distanceToSpur (x: number, z: number): number
}

/** How far a place is outside a rectangle, given as its middle, a unit direction along it, and its half-measures. */
function outside (x: number, z: number, middle: Waypoint, along: readonly [number, number], halfAlong: number, halfAcross: number): number {
  const a = (x - middle.x) * along[0] + (z - middle.z) * along[1]
  const c = (x - middle.x) * -along[1] + (z - middle.z) * along[0]

  return Math.hypot(Math.max(0, Math.abs(a) - halfAlong), Math.max(0, Math.abs(c) - halfAcross))
}

/** The land's downhill direction at a place, read over `REACH` either way. */
function fallAt (ground: Ground, x: number, z: number): readonly [number, number] {
  const dx    = ground.heightAt(x + REACH, z) - ground.heightAt(x - REACH, z)
  const dz    = ground.heightAt(x, z + REACH) - ground.heightAt(x, z - REACH)
  const grade = Math.hypot(dx, dz) || 1

  return [ -dx / grade, -dz / grade ]
}

export function createNoost (ground: Ground): Noost {
  const fall  = fallAt(ground, BOD_SITE.x, BOD_SITE.z)
  const along = [ fall[1], -fall[0] ] as const
  const where = (across: number, run: number): Waypoint => ({ x: BOD_SITE.x + fall[0] * across + along[0] * run, z: BOD_SITE.z + fall[1] * across + along[1] * run })
  const front = where(BOD_DEEP / 2, 0)

  const bod: Bod = { ...BOD_SITE, fall, along, place: where, floor: ground.heightAt(front.x, front.z) + PLINTH }

  // Up the beach from the mouth, turned on a slant.
  const down   = fallAt(ground, NOOST.x, NOOST.z)
  const turn   = NOOST.skew
  const up     = [ -(down[0] * Math.cos(turn) - down[1] * Math.sin(turn)), -(down[0] * Math.sin(turn) + down[1] * Math.cos(turn)) ] as const
  const aside  = [ -up[1], up[0] ] as const
  const at     = (run: number, off: number): Waypoint => ({ x: NOOST.x + up[0] * run + aside[0] * off, z: NOOST.z + up[1] * run + aside[1] * off })
  const mouth  = ground.heightAt(NOOST.x, NOOST.z) - MOUTH_SUNK
  const middle = at(NOOST.length / 2, 0)

  const noost: Hollow = {
    x:       NOOST.x,
    z:       NOOST.z,
    up,
    aside,
    length:  NOOST.length,
    half:    NOOST.half,
    mouth,
    place:   at,
    floorAt: run => mouth + Math.max(0, run) * NOOST_RISE,
  }

  // Out of the door, along under the böd's seaward wall, to the noost's mouth.
  const step  = where(BOD_DEEP / 2 + STEP, BOD_DOOR)
  const end   = at(-0.6, -NOOST.half - 0.6)
  const round = { x: (step.x + end.x) / 2 + fall[0] * 0.8, z: (step.z + end.z) / 2 + fall[1] * 0.8 }

  const way = Array.from({ length: SPANS + 1 }, (_, index) => {
    const t = index / SPANS

    return {
      x: step.x * (1 - t) ** 2 + round.x * 2 * t * (1 - t) + end.x * t ** 2,
      z: step.z * (1 - t) ** 2 + round.z * 2 * t * (1 - t) + end.z * t ** 2,
    }
  })

  const slipFrom = at(0, 0)
  const slipTo   = at(-SLIP.reach, 0)

  return {
    bod,
    noost,
    way,

    distanceTo (x, z) {
      return Math.min(
        outside(x, z, bod, along, BOD_LONG / 2, BOD_DEEP / 2),
        outside(x, z, middle, up, NOOST.length / 2 + 0.3, NOOST.half + 0.6),
      )
    },

    distanceToSpur (x, z) {
      let nearest = distanceToSpan(x, z, slipFrom, slipTo)

      for (let index = 1; index < way.length; index += 1)
        nearest = Math.min(nearest, distanceToSpan(x, z, way[index - 1]!, way[index]!))

      return nearest
    },
  }
}

// perf: trivial — a dozen ground samples, once. `distanceTo` is two
// rectangles; `distanceToSpur` nine spans.
