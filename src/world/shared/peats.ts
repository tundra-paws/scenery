// src/world/shared/peats.ts
import type { Ground } from './ground.ts'
import { distanceToSpan, findWay } from './path.ts'
import type { Waypoint } from './path.ts'
import { SHELTER_DEEP } from './shelter.ts'
import type { Shelter } from './shelter.ts'

/**
 * Where the banks are cut: the moss on the shoulder between the cairn's hill
 * and the hill east of it, above the path's last long leg. Each is the middle
 * of its face and how long the face runs.
 *
 * Typed in, like the stacks, because they were chosen by looking: this is
 * the one gentle, wet ground on the island that faces `hero`, so every face
 * looks at its camera and the drying ground above it is tipped toward it. A
 * test holds each face in that frame. Which way a face looks is read from
 * the land: downhill, so the water drains out of the cutting.
 */
const BANKS: readonly (Waypoint & { long: number })[] = [
  { x: 38.2, z: 38.2, long: 6.5 },
  { x: 45.1, z: 36.8, long: 5.5 },
  { x: 42, z: 45.3, long: 9 },
]

/** Half the distance over which the fall of the land at a bank is measured. */
const REACH = 3

/**
 * A bank's cutting, in its own frame (`across` from the face downhill, `along`
 * it): how deep the face stands, how far out the floor runs before it meets
 * the moss again, and how much of that is the rise back up to it.
 */
export const BANK = { deep: 1.15, floor: 2.4, rise: 0.9 } as const

/** How far inside a cutting's edge the land is left out: the cutting's own edges stand a little proud over it. */
export const INSIDE = 0.02

/**
 * The drying ground on the bank's top, uphill of the face: where the peats
 * are thrown as they come off the spade and lie flat, from and to. Where the
 * rickles stand that were raised from last week's: on the old cut-over below
 * the floor. And below them, last week's still lying, turned to dry their
 * other side: the drier ground the visitor coming up the brae sees first.
 */
export const SPREAD  = [ -3.1, -0.45 ] as const
export const RICKLES = BANK.floor + 0.95
export const TURNED  = [ BANK.floor + 1.6, BANK.floor + 3.4 ] as const

/**
 * The stack at the house, in the shelter's own frame: against its downhill
 * wall, at the gable end away from the door, where the split birch is not.
 * Where its middle is along the wall, half its length, its width out from
 * the wall, and its height.
 */
export const STACK = { along: -1.95, half: 1.75, wide: 1.7, high: 1.75, off: 0.1 } as const

/**
 * The kiln's own stack, of the peats its fire is fed with: free-standing on
 * the shelf beside the fire-hole, the way round from the mouth away from the
 * path. Where its middle is, as an angle round the kiln from +x toward +z and
 * how far out; and its measures, a little smaller than the house's. Typed in
 * for `hero`, where it stands on the lit green left of the kiln's fire.
 */
export const BY_KILN = { angle: 1.78, out: 3.45, half: 1.45, wide: 1.45, high: 1.45 } as const

/**
 * The road home: which bank it comes down from, and at which end (-1 or 1
 * along the face), and how far out of that end it starts. It is worn down
 * the brae to the stack at the house the way the path was found up the hill,
 * in slanting legs, and comes in round the house's back gable. Typed in for
 * `hero`, where it is a pale zigzag on the dark brae behind the house.
 */
const ROAD   = { bank: 2, side: -1 } as const
const COMING = 1.4

/** How far beyond the stack's end the road comes in to it, and the room it leaves round the house, the stacks and the trees. */
const HOME = 0.9
const ROOM = 2

/** How much the road minds the brae's steepest ground: not at all; the grade alone sets its legs. */
const CLIMB = 0

/** One bank: a straight face along the contour, its cutting below it and its drying ground above. */
export interface Bank extends Waypoint {

  /** Half the face's length. */
  readonly half: number

  /** Unit direction along the face. */
  readonly along: readonly [number, number]

  /** Unit direction out of the face, downhill, over the floor. */
  readonly face: readonly [number, number]

  /** World height of the moss at the middle of the face's top. */
  readonly lip: number
}

/** A stack of peats: a long loaf, built against a wall or standing free. */
export interface PeatStack extends Waypoint {

  /** Unit direction along it. */
  readonly along: readonly [number, number]

  /** Unit direction across it: out from the wall, where it has one. */
  readonly across: readonly [number, number]

  /** World height of its foot, at its middle. */
  readonly foot: number

  /** Half its length, its width and its height. */
  readonly half: number
  readonly wide: number
  readonly high: number

  /** Whether one long side is built against a wall, and so is never seen. */
  readonly against: boolean
}

/**
 * The peats, as places on the ground: the banks they are cut from, the
 * stack at the house they end in, and the road between.
 *
 * DOM-free and GPU-free, like the yard: the feature builds on it, the
 * terrain leaves the land out where it is cut, everything that grows or
 * grazes keeps off it, and a test can ask where it is.
 */
export interface Peats {
  readonly banks: readonly Bank[]

  /** The year's stack at the house, which the road comes home to. */
  readonly stack: PeatStack

  /** Every stack: the house's, and the kiln's. */
  readonly stacks: readonly PeatStack[]

  /** The way from the stack's end up the brae to a bank's end, worn into the turf and the moss. */
  readonly road: readonly Waypoint[]

  /** A place in a bank's own frame: `across` downhill of the face, `along` it from its middle. */
  place (bank: Bank, across: number, along: number): Waypoint

  /** Whether a place is in a bank's cutting, from its face out to where the floor meets the moss. */
  inCut (x: number, z: number): boolean

  /** How far a place is from what was dug or laid out: a bank, its floor, its drying ground and its rickles, or a stack. Nothing, inside. */
  distanceTo (x: number, z: number): number

  /** How far a place is from the middle of the road. */
  distanceToSpur (x: number, z: number): number
}

/** Where a place is in a bank's frame. */
function frame (bank: Bank, x: number, z: number): readonly [number, number] {
  return [ (x - bank.x) * bank.face[0] + (z - bank.z) * bank.face[1], (x - bank.x) * bank.along[0] + (z - bank.z) * bank.along[1] ]
}

/** How far a place is from a box in a frame, given as the place's two measures and the box's bounds. */
function outside (across: number, along: number, from: number, to: number, half: number): number {
  return Math.hypot(Math.max(0, from - across, across - to), Math.max(0, Math.abs(along) - half))
}

function lay (ground: Ground, site: Waypoint & { long: number }): Bank {
  const dx    = ground.heightAt(site.x + REACH, site.z) - ground.heightAt(site.x - REACH, site.z)
  const dz    = ground.heightAt(site.x, site.z + REACH) - ground.heightAt(site.x, site.z - REACH)
  const grade = Math.hypot(dx, dz) || 1
  const face  = [ -dx / grade, -dz / grade ] as const

  return {
    x:     site.x,
    z:     site.z,
    half:  site.long / 2,
    face,
    along: [ -face[1], face[0] ],
    lip:   ground.heightAt(site.x, site.z),
  }
}

export function createPeats (ground: Ground, shelter: Shelter, kiln: Waypoint, taken: (x: number, z: number) => number): Peats {
  const banks = BANKS.map(site => lay(ground, site))
  const place = (bank: Bank, across: number, along: number): Waypoint => ({
    x: bank.x + bank.face[0] * across + bank.along[0] * along,
    z: bank.z + bank.face[1] * across + bank.along[1] * along,
  })

  const middle = shelter.place(SHELTER_DEEP / 2 + STACK.off + STACK.wide / 2, STACK.along)
  const stack  = {
    ...middle,
    along:   shelter.door,
    across:  shelter.fall,
    foot:    ground.heightAt(middle.x, middle.z),
    half:    STACK.half,
    wide:    STACK.wide,
    high:    STACK.high,
    against: true,
  }

  const out    = [ Math.cos(BY_KILN.angle), Math.sin(BY_KILN.angle) ] as const
  const beside = { x: kiln.x + out[0] * BY_KILN.out, z: kiln.z + out[1] * BY_KILN.out }
  const stacks = [ stack, {
    ...beside,
    along:   [ -out[1], out[0] ] as const,
    across:  out,
    foot:    ground.heightAt(beside.x, beside.z),
    half:    BY_KILN.half,
    wide:    BY_KILN.wide,
    high:    BY_KILN.high,
    against: false,
  }]

  // From the stack's far end, round the house and up the brae to the end of
  // the bank's rickle row, clear of the walls, the yard and the trees.
  const bank = banks[ROAD.bank]!
  const home = { x: stack.x - stack.along[0] * (stack.half + HOME), z: stack.z - stack.along[1] * (stack.half + HOME) }
  const road = findWay(ground, home, place(bank, RICKLES, ROAD.side * (bank.half + COMING)), (x, z) => taken(x, z) < ROOM, CLIMB)

  return {
    banks,
    stack,
    stacks,
    road,
    place,

    inCut (x, z) {
      return banks.some(bank => {
        const [ across, along ] = frame(bank, x, z)

        return across > -0.2 && across < BANK.floor && Math.abs(along) < bank.half + 0.2
      })
    },

    distanceTo (x, z) {
      let nearest = Infinity

      for (const bank of banks) {
        const [ across, along ] = frame(bank, x, z)

        nearest = Math.min(nearest, outside(across, along, SPREAD[0], TURNED[1] + 0.3, bank.half + 0.3))
      }

      for (const one of stacks) {
        const across = (x - one.x) * one.across[0] + (z - one.z) * one.across[1]
        const along  = (x - one.x) * one.along[0] + (z - one.z) * one.along[1]

        nearest = Math.min(nearest, outside(across, along, -one.wide / 2, one.wide / 2, one.half))
      }

      return nearest
    },

    distanceToSpur (x, z) {
      let nearest = Infinity

      for (let index = 1; index < road.length; index += 1)
        nearest = Math.min(nearest, distanceToSpan(x, z, road[index - 1]!, road[index]!))

      return nearest
    },
  }
}

// perf: cheap — a dozen ground samples, and a search for the road over a
// grid of some forty corners a side, once. `distanceTo` is five boxes; `distanceToSpur`
// ten spans: ask it at build time, not per frame.
