// src/world/shared/wreck.ts
import { createSeededRng } from 'threejs-scenes/primitives'

import type { Ground } from './ground.ts'

/**
 * Where the wreck lies: on the strand in the lee of the pier, between its
 * root and the low-water mark, where the sea put her down long ago and the
 * sand has had her since. Typed in to fit `hero`: broadside to it at the
 * foot of the frame, between the pier and the boat, her stem toward the
 * pier; `along` is the way her keel runs, from her stern to her stem, along
 * the shore. She is bigger than the boat at anchor, a decked trader's
 * length (`long`), `beam` across at her widest and `depth` from her keel to
 * where her frames' heads were; she lies over on her seaward side by `heel`
 * radians, `sunk` into the sand at her keel.
 */
export const WRECK = { x: 61, z: 81.85, along: [ -0.66, 0.75 ], long: 12.5, beam: 4.2, depth: 2.8, heel: 0.2, sunk: 0.3 } as const

/** How far apart the discs she stands in the sea as are along her keel. */
const FOOTING_EVERY = 1.8

/** How far apart her frames stand along her keel, and how far in from her ends the first and last are. */
const FRAME_EVERY = 0.72
const FRAME_IN    = 0.75

/** How much of a frame is left, at least, on her high side and her low one: the sand keeps the low side whole, the sea has had the high side's heads. */
const LEFT_HIGH = [ 0.28, 0.95 ] as const
const LEFT_LOW  = [ 0.55, 1 ] as const

/** How much higher than her frames' heads her stem stands, how far forward of her keel's end its head curves, and how much of her sternpost is left. */
const STEM_OVER  = 1.1
const STEM_RAKE  = 1.15
const STERN_LEFT = 0.62

/**
 * The stump of her mast, still stepped in her: how far forward of her
 * middle, how much of it is left over her keel, how much further than her
 * heel it leans to seaward (its wedges gone), and how far it leans forward.
 * And the yard that came down with it, lying across her: where along her,
 * how long, and how far it is turned off square to her.
 */
const MAST = { at: 1.6, tall: 7, over: 0.12, forward: 0.55 } as const
const YARD = { at: 3.2, long: 5.4, turn: 0.95 } as const

/** The strakes of planking still on her: which side (1 her low, seaward side, -1 her high one), how far up the frame each runs (0 at the keel, 1 at the head), and between which frames, as parts of her length from her stern. */
const STRAKES = [
  { side: 1, up: 0.3, from: 0.06, to: 0.92 },
  { side: 1, up: 0.44, from: 0.1, to: 0.88 },
  { side: 1, up: 0.58, from: 0.16, to: 0.7 },
  { side: 1, up: 0.58, from: 0.76, to: 0.86 },
  { side: 1, up: 0.72, from: 0.24, to: 0.58 },
  { side: 1, up: 0.86, from: 0.34, to: 0.46 },
  { side: -1, up: 0.3, from: 0.12, to: 0.62 },
  { side: -1, up: 0.44, from: 0.3, to: 0.5 },
] as const

/** A point on her: x and z on the ground, y over the world's zero. */
export type Point = readonly [number, number, number]

/** One of her frames: where it crosses the keel, and the points up each side of it, keel first, as far as it is left. */
export interface Frame {
  readonly at:   number
  readonly high: readonly Point[]
  readonly low:  readonly Point[]
}

/** The wreck: her keel's two ends, her frames, her stem, what is left of her sternpost and of her mast (each a run of points from the keel up), her yard's two ends, and her strakes (runs of points along her). */
export interface Wreck {
  readonly x:       number
  readonly z:       number
  readonly along:   readonly [number, number]
  readonly keel:    readonly [Point, Point]
  readonly frames:  readonly Frame[]
  readonly stem:    readonly Point[]
  readonly stern:   readonly Point[]
  readonly mast:    readonly [Point, Point]
  readonly yard:    readonly [Point, Point]
  readonly strakes: readonly (readonly Point[])[]

  /** Where she stands in the sea at high water, as discs along her keel, for the sea to break round: none of it at low water. */
  readonly footings: readonly { x: number, z: number, radius: number }[]

  /** How far a place on the ground is from her keel's line, and so from anything of her (a walker's or a wader's test). */
  distanceTo (x: number, z: number): number
}

/**
 * The bones of a ship on the strand (`features/wreck`): her keel in the
 * sand, her frames standing up out of it in pairs, most of the high side's
 * broken short, strakes of planking still on her low side and a few on
 * her high one, her stem
 * standing whole and curving up toward the pier, her sternpost broken.
 * The ebb bares her; the flood comes back over all but her stem and her
 * frames' heads.
 *
 * A layout, DOM-free and GPU-free: every point is in the world's frame, so
 * the gear is boards between them.
 */
export function createWreck (ground: Ground, seed: number): Wreck {
  const rng        = createSeededRng(seed).fork('wreck:frames')
  const [ ax, az ] = WRECK.along
  const [ sx, sz ] = [ az, -ax ]
  const half       = WRECK.long / 2
  const lean       = Math.sin(WRECK.heel)
  const upright    = Math.cos(WRECK.heel)
  const footAt     = (along: number): number => ground.heightAt(WRECK.x + ax * along, WRECK.z + az * along) - WRECK.sunk
  const seaward    = ground.heightAt(WRECK.x + sx * 2, WRECK.z + sz * 2) < ground.heightAt(WRECK.x - sx * 2, WRECK.z - sz * 2) ? 1 : -1
  const [ ox, oz ] = [ sx * seaward, sz * seaward ]
  const fullnessAt = (along: number): number => Math.max(0.12, 1 - (along / half) ** 2) ** 0.55

  // A point of the hull's section at a place along her: `side` 1 to
  // seaward, `up` 0 at the keel and 1 at the head, laid over by her heel.
  const hullAt = (along: number, side: number, up: number): Point => {
    const out    = side * WRECK.beam / 2 * fullnessAt(along) * Math.sin(up * Math.PI / 2) ** 0.75
    const rise   = WRECK.depth * up ** 1.35 * (1 + 0.18 * (Math.abs(along) / half) ** 2)
    const across = out * upright + rise * lean
    const height = rise * upright - out * lean

    return [ WRECK.x + ax * along + ox * across, footAt(along) + height, WRECK.z + az * along + oz * across ]
  }

  const run = (along: number, side: number, left: number): Point[] => [ 0, 0.25, 0.5, 0.75, 1 ].filter(up => up <= left + 0.001).concat(left % 0.25 > 0.01 ? [ left ] : [])
    .map(up => hullAt(along, side, up))

  const frames = [] as Frame[]

  for (let along = -half + FRAME_IN; along <= half - FRAME_IN + 0.001; along += FRAME_EVERY) {
    const whole = 1 - Math.abs(along) / half * 0.35

    frames.push({
      at:   along,
      high: run(along, -1, rng.range(...LEFT_HIGH) * whole),
      low:  run(along, 1, Math.min(1, rng.range(...LEFT_LOW) * (whole + 0.2))),
    })
  }

  // The stem: up from the keel's forward end, raking forward and curving
  // to stand over the frames' heads; the sternpost straighter, broken.
  const stemFoot = footAt(half)
  const stem     = [ 0, 0.2, 0.4, 0.6, 0.8, 1 ].map(up => {
    const forward = half + STEM_RAKE * up ** 2
    const height  = (WRECK.depth + STEM_OVER) * up
    const across  = height * lean

    return [ WRECK.x + ax * forward + ox * across, stemFoot + height * upright, WRECK.z + az * forward + oz * across ] as Point
  })
  const sternFoot = footAt(-half)
  const stern     = [ 0, 0.5, 1 ].map(up => {
    const back   = half + 0.35 * up
    const height = WRECK.depth * STERN_LEFT * up
    const across = height * lean

    return [ WRECK.x - ax * back + ox * across, sternFoot + height * upright, WRECK.z - az * back + oz * across ] as Point
  })

  // The mast: up from her keel, over with her and further, broken short.
  const mastFoot = footAt(MAST.at)
  const mastOver = WRECK.heel + MAST.over
  const mastTop  = [
    WRECK.x + ax * (MAST.at + MAST.tall * Math.sin(MAST.forward)) + ox * MAST.tall * Math.sin(mastOver),
    mastFoot + MAST.tall * Math.cos(mastOver) * Math.cos(MAST.forward),
    WRECK.z + az * (MAST.at + MAST.tall * Math.sin(MAST.forward)) + oz * MAST.tall * Math.sin(mastOver),
  ] as Point

  // The yard: across her landward of her keel, one end up on her high
  // side's frames, the other down in the sand beyond her low side.
  const yardMiddle = hullAt(YARD.at, -1, 0.15)
  const yardWay    = [ ox * Math.cos(YARD.turn) + ax * Math.sin(YARD.turn), oz * Math.cos(YARD.turn) + az * Math.sin(YARD.turn) ] as const
  const yardEnd    = (sign: number): Point => {
    const x = yardMiddle[0] + yardWay[0] * sign * YARD.long / 2
    const z = yardMiddle[2] + yardWay[1] * sign * YARD.long / 2

    return [ x, sign < 0 ? yardMiddle[1] + WRECK.depth * 0.45 : ground.heightAt(x, z) + 0.05, z ]
  }

  const strakes = STRAKES.map(({ side, up, from, to }) => frames
    .filter(frame => {
      const part = (frame.at + half) / WRECK.long

      return part >= from && part <= to && (side > 0 || frame.high.length > 1 + up * 4)
    })
    .map(frame => hullAt(frame.at, side, up)))
    .filter(strake => strake.length > 1)

  const footings = [] as { x: number, z: number, radius: number }[]

  for (let along = -half; along <= half + 0.001; along += FOOTING_EVERY)
    footings.push({ x: WRECK.x + ax * along, z: WRECK.z + az * along, radius: WRECK.beam / 2 * fullnessAt(along) * 0.85 })

  return {
    x:     WRECK.x,
    z:     WRECK.z,
    along: WRECK.along,
    keel:  [[ WRECK.x - ax * half, footAt(-half) + 0.08, WRECK.z - az * half ], [ WRECK.x + ax * half, footAt(half) + 0.08, WRECK.z + az * half ]],
    frames,
    stem,
    stern,
    mast:  [[ WRECK.x + ax * MAST.at, mastFoot, WRECK.z + az * MAST.at ], mastTop ],
    yard:  [ yardEnd(-1), yardEnd(1) ],
    strakes,
    footings,

    distanceTo (x, z) {
      const dx    = x - WRECK.x
      const dz    = z - WRECK.z
      const along = Math.max(-half - STEM_RAKE, Math.min(half + STEM_RAKE, dx * ax + dz * az))

      return Math.max(0, Math.hypot(dx - ax * along, dz - az * along) - WRECK.beam / 2)
    },
  }
}

// perf: trivial — laid out once: a dozen frames of a few points a side,
// the stem, the sternpost and five strakes.
