// src/world/shared/stack.ts
import { createNoise3D, createSeededRng, smoothstep } from 'threejs-scenes/primitives'

import type { Ground } from './ground.ts'
import type { Perch } from './gulls.ts'
import { RANGE } from './tide.ts'

/**
 * Where the stack stands: off the island's south-west point, in four or
 * five fathoms, what is left of a ness the sea has taken. Typed in to fit
 * `hero`: on the left of that frame, a hand's breadth left of the low sun,
 * standing up against the sound and the headland behind it (a test holds
 * it there, clear of the sun and of the tour's way).
 *
 * `radii` are its half-breadths at the water, along `yaw` and across it;
 * `tall` its height over high water; `lean` how far its top stands off its
 * foot, as the sea has cut it more on one side than the other.
 */
export const PILLAR = { x: -57, z: 89, radii: [ 5.9, 4.3 ], yaw: 0.45, tall: 30, lean: [ 1.6, -0.9 ]} as const

/**
 * The door: a fin of the same rock run out from the beach north of it,
 * the last of the ness, the sea gone through it. Its length runs along
 * `run`, from the sea to the land (so the `stack` postcard looks through
 * the hole, west into the light); `long`, `high` and `thick` are its
 * length, its height over high water and its thickness at the water; the
 * hole is `wide` across, `rise` high at its crown over high water, and
 * stands `off` its middle, a little to seaward.
 */
export const DOOR = { x: -51.5, z: 77, run: [ 0.95, -0.31 ], long: 15, high: 12, thick: 4.6, hole: { wide: 5.4, rise: 7, off: -0.4 }} as const

/** Stumps round their feet, what the sea has nearly finished with: where each stands, how big, and how high its top is over high water. */
const STUMPS = [
  { x: -51.1, z: 84.3, size: 2.6, stands: 1.6 },
  { x: -53.7, z: 94.5, size: 1.9, stands: 0.5 },
  { x: -65.1, z: 92.5, size: 1.5, stands: -0.2 },
  { x: -63.3, z: 86.5, size: 1.7, stands: 0.9 },
  { x: -61.2, z: 77.2, size: 2.2, stands: 1.1 },
  { x: -64.5, z: 80.4, size: 1.6, stands: 0.3 },
  { x: -58.2, z: 73.6, size: 1.4, stands: -0.3 },
] as const

/**
 * The door's back, along it from its seaward end to the land: highest a
 * little to seaward of its middle, falling away to both ends, and most to
 * the land, as a ness is worn down to the beach it runs from.
 */
const BACK = { peak: -2, falls: 0.3, landward: 0.5, rough: 0.7 } as const

/** The rock's beds, foot to top: how thick one is, and how far one stands out past the ones round it, in units. */
const BED = [ 0.8, 2.3 ] as const
const JUT = [ -0.38, 0.22 ] as const

/** How much more a bed stands out on one side than the other, at most: the sea has worked each its own way. */
const SKEW = 0.5

/** How far under high water the sea has cut a notch into the foot, how high over it, and how deep, as a part of the radius. */
const NOTCH = { under: 0.7, over: 1.4, deep: 0.13 } as const

/** How much narrower the top is than the foot, as a part of it; how far round the gully down its weather side runs, and how deep. */
const TAPER = 0.42
const GULLY = { at: 2.3, spread: 0.32, deep: 0.2 } as const

/** How rough its face is: the noise's reach, as a part of the radius, and how many times it changes round and up. */
const ROUGH = { amount: 0.17, round: 1.5, up: 0.11, fine: 0.09 } as const

/** How much it swells and narrows up its height, as a part of the radius, and how often. */
const WAIST = { amount: 0.12, every: 0.23 } as const

/** How far under the sea bed every part is footed, so none is seen to float from under the water. */
export const FOOTED = 1.2

/** How many kittiwakes stand on its ledges, at most, and how far apart; and how far round a ledge is looked for one. */
const LEDGE = { apart: 3.2, every: 0.37, least: 0.28 } as const

/** A bed of the rock: where it starts over high water, and how far it stands out. */
export interface Bed {
  from: number
  jut:  number

  /** How much more it stands out toward `toward`, a bearing round the stack, than away from it. */
  skew:   number
  toward: number
}

/** Something of the stack's that stands in the sea: where, and how wide at the water at high water and at low. */
export interface StackFooting {
  x:      number
  z:      number
  radius: number
  ebbed:  number
}

/** A stump: a stone of the island's shape, where, how big and how high its top stands. */
export interface Stump {
  x:    number
  z:    number
  size: number
  top:  number
  seed: number
}

/** The door's hole: its middle at the water, how wide it is and how high its crown stands over high water, how thick the fin is there, and which way across the fin it goes (a unit vector, either way). */
export interface Hole {
  readonly x:      number
  readonly z:      number
  readonly wide:   number
  readonly rise:   number
  readonly thick:  number
  readonly across: readonly [number, number]
}

/** The stack, the door and the stumps: where each is, and the rock they are cut from. */
export interface Stack {
  readonly pillar: { readonly x: number, readonly z: number, readonly foot: number, readonly top: number }
  readonly door:   { readonly x: number, readonly z: number, readonly foot: number, readonly top: number }
  readonly hole:   Hole
  readonly beds:   readonly Bed[]
  readonly stumps: readonly Stump[]

  /** Everything that stands in the sea, for the sea to break round and the spray to be thrown off. */
  readonly footings: readonly StackFooting[]

  /** The places on its ledges a bird can stand, highest first. */
  readonly ledges: readonly Perch[]
  readonly seed:   number

  /** The stack's middle at a height over high water: where its lean has carried it. */
  middleAt (height: number): [number, number]

  /** How far out its face stands at a bearing round its middle and a height over high water. */
  radiusAt (angle: number, height: number): number

  /** The bed a height over high water lies in. */
  bedAt (height: number): Bed

  /** How high over high water the door's back is, at a place along it from its middle (toward the land). */
  doorTopAt (along: number): number

  /** The highest top of the rock within `reach` of a place, on the level, over the world's zero: nothing there, minus infinity. */
  topNear (x: number, z: number, reach: number): number
}

/** Lay the beds from the sea bed to the top, each its own thickness and jut. */
function layBeds (from: number, to: number, seed: number): Bed[] {
  const rng  = createSeededRng(seed).fork('stack:beds')
  const beds = [] as Bed[]

  for (let at = from; at < to; at += rng.range(...BED))
    beds.push({ from: at, jut: rng.range(...JUT), skew: rng.range(0, SKEW), toward: rng.range(0, Math.PI * 2) })

  return beds
}

/** Where its stumps lie, each of the island's own stone shape. */
function layStumps (ground: Ground, seed: number): Stump[] {
  const rng = createSeededRng(seed).fork('stack:stumps')

  return STUMPS.map(({ x, z, size, stands }) => ({ x, z, size, top: ground.waterLevel + stands, seed: rng.int(1, 1_000_000) }))
}

/**
 * The stack (`features/stack`): a pillar of the island's rock standing
 * alone in the sea off its south-west point, twenty-eight units over high
 * water, in beds that stand out and fall back, a notch cut in its foot, a
 * gully down its weather side, and a cap of turf nobody has stood on; the
 * door, a fin of the same rock between it and the shore, holed through; and
 * the stumps of the rest round their feet. Kittiwakes stand on its ledges.
 *
 * A layout, DOM-free and GPU-free: what it is, for the features that draw
 * it, the birds on it and the sea round it.
 */
export function createStack (ground: Ground, seed: number): Stack {
  const rng    = createSeededRng(seed)
  const noise  = createNoise3D(rng.fork('stack:face').int(1, 1_000_000))
  const back   = createNoise3D(rng.fork('stack:door').int(1, 1_000_000))
  const level  = ground.waterLevel
  const floor  = ground.heightAt(PILLAR.x, PILLAR.z)
  const beds   = layBeds(floor - FOOTED - level, PILLAR.tall + 1, seed)
  const stumps = layStumps(ground, seed)

  const bedAt = (height: number): Bed => {
    let found = beds[0]!

    for (const one of beds) {
      if (one.from > height)
        break

      found = one
    }

    return found
  }

  const middleAt = (height: number): [number, number] => {
    const up = Math.max(0, height / PILLAR.tall) ** 1.5

    return [ PILLAR.x + PILLAR.lean[0] * up, PILLAR.z + PILLAR.lean[1] * up ]
  }

  const radiusAt = (angle: number, height: number): number => {
    const along   = Math.cos(angle - PILLAR.yaw)
    const across  = Math.sin(angle - PILLAR.yaw)
    const ellipse = 1 / Math.hypot(along / PILLAR.radii[0], across / PILLAR.radii[1])
    const up      = Math.max(0, height / PILLAR.tall)
    const taper   = 1 - TAPER * up ** 1.2
    const notch   = height > -NOTCH.under && height < NOTCH.over ? 1 - NOTCH.deep * Math.sin(Math.PI * (height + NOTCH.under) / (NOTCH.under + NOTCH.over)) : 1
    const turn    = Math.atan2(Math.sin(angle - GULLY.at), Math.cos(angle - GULLY.at))
    const gully   = 1 - GULLY.deep * Math.exp(-((turn / GULLY.spread) ** 2)) * Math.min(1, up * 3)
    const rough   = 1 + ROUGH.amount * noise.sample(Math.cos(angle) * ROUGH.round, height * ROUGH.up, Math.sin(angle) * ROUGH.round) +
      ROUGH.fine * noise.sample(Math.cos(angle) * ROUGH.round * 2.6, height * ROUGH.up * 4, Math.sin(angle) * ROUGH.round * 2.6 + 9)
    const waist = 1 + WAIST.amount * Math.sin(height * WAIST.every + 1.1)
    const bed   = bedAt(height)

    return Math.max(0.6, ellipse * taper * waist * notch * gully * rough + bed.jut + bed.skew * Math.cos(angle - bed.toward))
  }

  const doorTopAt = (along: number): number => {
    const half = DOOR.long / 2

    return DOOR.high * (1 - BACK.falls * ((along - BACK.peak) / half) ** 2 - BACK.landward * smoothstep(1, half - 1, along)) + BACK.rough * back.sample(along * 0.3, 0, 7)
  }

  const doorCos   = DOOR.run[0]
  const doorSin   = DOOR.run[1]
  const doorFoot  = ground.heightAt(DOOR.x, DOOR.z)
  const footOfAll = Math.min(floor, doorFoot)

  // The sea's width round the pillar, at high water and at low.
  const pillarAt = (height: number): number => {
    let sum = 0

    for (let step = 0; step < 12; step += 1)
      sum += radiusAt(step / 12 * Math.PI * 2, height)

    return sum / 12
  }

  // The door's two legs, each a footing; the hole between them is the sea's.
  const legs = [ -1, 1 ].map(end => {
    const out = end < 0 ? (DOOR.hole.off - DOOR.hole.wide / 2 - DOOR.long / 2) / 2 : (DOOR.hole.off + DOOR.hole.wide / 2 + DOOR.long / 2) / 2
    const len = end < 0 ? DOOR.hole.off - DOOR.hole.wide / 2 + DOOR.long / 2 : DOOR.long / 2 - DOOR.hole.off - DOOR.hole.wide / 2

    return { x: DOOR.x + doorCos * out, z: DOOR.z + doorSin * out, radius: Math.max(DOOR.thick, len) * 0.5 }
  })

  const footings: StackFooting[] = [
    { x: PILLAR.x, z: PILLAR.z, radius: pillarAt(0), ebbed: pillarAt(-RANGE) },
    ...legs.map(leg => ({ ...leg, ebbed: leg.radius * 1.08 })),
    ...stumps.map(stump => ({ x: stump.x, z: stump.z, radius: Math.max(0, stump.size * 0.8 * Math.min(1, (stump.top - level) / stump.size + 0.4)), ebbed: stump.size * 0.85 })),
  ]

  // Ledges: where a bed stands out past the one over it, far enough for a bird's feet.
  const ledges = [] as Perch[]

  for (let index = beds.length - 1; index > 0; index -= 1) {
    const over  = beds[index]!
    const under = beds[index - 1]!

    if (over.from < 3 || over.from > PILLAR.tall - 1 || under.jut - over.jut < LEDGE.least)
      continue

    for (let angle = index * 0.9; angle < index * 0.9 + Math.PI * 2; angle += LEDGE.every) {
      const reach      = (radiusAt(angle, over.from - 0.05) + radiusAt(angle, over.from + 0.05)) / 2
      const [ mx, mz ] = middleAt(over.from)
      const perch      = [ mx + Math.cos(angle) * reach, level + over.from, mz + Math.sin(angle) * reach ] as const

      if (ledges.every(other => Math.hypot(other[0] - perch[0], other[1] - perch[1], other[2] - perch[2]) > LEDGE.apart))
        ledges.push(perch)
    }
  }

  return {
    pillar: { x: PILLAR.x, z: PILLAR.z, foot: footOfAll - FOOTED, top: level + PILLAR.tall },
    door:   { x: DOOR.x, z: DOOR.z, foot: doorFoot - FOOTED, top: level + DOOR.high },
    hole:   { x: DOOR.x + doorCos * DOOR.hole.off, z: DOOR.z + doorSin * DOOR.hole.off, wide: DOOR.hole.wide, rise: DOOR.hole.rise, thick: DOOR.thick, across: [ -doorSin, doorCos ]},
    beds,
    stumps,
    footings,
    ledges,
    seed,
    middleAt,
    radiusAt,
    bedAt,
    doorTopAt,

    topNear (x, z, reach) {
      const [ mx, mz ] = middleAt(0)
      const tops       = [] as number[]

      if (Math.hypot(x - mx, z - mz) < Math.max(...PILLAR.radii) + 0.5 + reach)
        tops.push(level + PILLAR.tall + 1)

      for (const one of stumps)
        if (Math.hypot(x - one.x, z - one.z) < one.size + reach)
          tops.push(one.top)

      // Along the door, the highest of its back over the stretch within reach.
      const dx     = x - DOOR.x
      const dz     = z - DOOR.z
      const along  = dx * doorCos + dz * doorSin
      const across = Math.abs(dz * doorCos - dx * doorSin)

      if (across < DOOR.thick / 2 + reach)
        for (let at = Math.max(-DOOR.long / 2, along - reach); at <= Math.min(DOOR.long / 2, along + reach); at += 0.25)
          tops.push(level + doorTopAt(at))

      return Math.max(-Infinity, ...tops)
    },
  }
}

// perf: trivial — laid out once: a few dozen beds, the ledges looked for
// round each, a dozen stumps.
