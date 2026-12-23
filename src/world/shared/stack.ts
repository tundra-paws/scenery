// src/world/shared/stack.ts
import type { QualityTier, SeededRng } from 'threejs-scenes'
import { createNoise3D, createSeededRng, smoothstep } from 'threejs-scenes/primitives'

import { cutRock, layJoints } from './bedrock.ts'
import type { Cut } from './bedrock.ts'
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

/**
 * The pillar's blocks (`shared/bedrock.ts`). Its joints stand round it, by
 * their bearing, so far apart in radians; a block's face stands on one of
 * `shells`, so far out from the pillar's smooth outline or in from it, in
 * units: a bed that juts is a shell or two proud of the one over it, and
 * the step between them is a ledge. A phone gets fewer of both, and of the
 * flags: the same rock, cut coarser. `odd` is how far a block stands off
 * its bed's own line, and `flag` a flag off its bed's; `core` is the least
 * of the outline anything is cut back to.
 */
const BLOCKS = {
  apart:   { mobile: [ 0.42, 0.8 ], desktop: [ 0.24, 0.52 ], highEnd: [ 0.24, 0.52 ]},
  shells:  { mobile: [ -0.9, -0.45, -0.05, 0.35, 0.7 ], desktop: [ -0.9, -0.6, -0.34, -0.1, 0.14, 0.4, 0.7 ], highEnd: [ -0.9, -0.6, -0.34, -0.1, 0.14, 0.4, 0.7 ]},
  odd:     0.3,
  flag:    0.13,
  core:    0.45,
  knocked: { x: 0.035, y: 0.05, z: 0.03 },
} as const

/**
 * The door's and the stumps' joints: two sets square to each other, one
 * along the door's run, as the sea found them when it cut the door through;
 * how far apart one is from the next, and how far a block's corner is
 * knocked off the lattice.
 */
const JOINTS = { apart: { mobile: [ 1.4, 2.7 ], desktop: [ 0.95, 2.1 ], highEnd: [ 0.95, 2.1 ]}, knocked: { x: 0.2, y: 0.05, z: 0.2 }} as const

/**
 * The beds are in flags: no bed is left thicker than `thick`, and under
 * `under` over high water, where the sea works along every parting, than
 * `tidal`: the rock goes down to the tide in steps. What lies deeper than
 * `sunk` under high water is never seen, and is one block.
 */
const FLAGS = {
  thick: { mobile: 1.7, desktop: 1.15, highEnd: 1.15 },
  tidal: { mobile: 1.1, desktop: 0.7, highEnd: 0.7 },
  under: 3.4,
  sunk:  RANGE + 0.8,
} as const

/** How much thinner the door is at its top than at the water, and at its ends than its middle; how much of a bed's jut thickens it; the least it is anywhere, half through; and how much wider and higher its hole is cut than its outline says, for a block is rock by its middle. */
const FIN = { thins: 0.45, ends: 0.35, jutting: 0.8, least: 0.55, eased: [ 0.5, 0.35 ]} as const

/** A stump: how much wider it is at its foot than at its top, as a part of its size, how deep that widening goes, and how far over its typed top a flag may still lie on it. */
const STUMP = { top: 0.5, foot: 0.45, deep: 2.6, over: 0.3 } as const

/** How far apart the kittiwakes stand on its ledges, how wide a ledge must be to stand on, and how far out on it a bird stands at most. */
const LEDGE = { apart: 3.2, wide: 0.4, out: 0.4 } as const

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

/** Where the beds part, foot to top, over high water (`ys`, the last the pillar's top), and which bed each flag between two of them is `of`. */
interface Flags {
  ys: number[]
  of: number[]
}

/** The pillar's lattice: its flags, the bearings its joints stand at, the shell each block's face is on (an index into `BLOCKS.shells`), and where a place on a shell is in the world. */
interface Pillar {
  flags:  Flags
  joints: readonly number[]
  shells: readonly number[]
  shellOf (flag: number, joint: number): number
  place (out: number, height: number, angle: number): [number, number, number]
}

/** What the door and the stumps are cut from: the pillar's flags, the land they are footed in, and their outlines. */
interface Rest {
  flags:  Flags
  apart:  readonly [number, number]
  stumps: readonly Stump[]
  ground: Ground
  bedAt (height: number): Bed
  doorTopAt (along: number): number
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

  /** All its rock, cut into its blocks (`shared/bedrock.ts`), as triangles in the world's own frame: the pillar, the door and the stumps. */
  readonly rock: Float32Array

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
 * Where the beds part, foot to top, over high water: every bed's own foot,
 * and each bed in flags (`FLAGS`), thinner near the water, where the sea
 * has been along every parting.
 */
function layFlags (beds: readonly Bed[], tier: QualityTier): Flags {
  const ys = [] as number[]
  const of = [] as number[]

  beds.forEach((bed, index) => {
    const to = Math.min(beds[index + 1]?.from ?? PILLAR.tall, PILLAR.tall)

    if (bed.from >= PILLAR.tall - 0.4 || index > 0 && to <= -FLAGS.sunk)
      return

    const tidal = bed.from < FLAGS.under && to > -FLAGS.sunk
    const flags = Math.max(1, Math.ceil((to - bed.from) / (tidal ? FLAGS.tidal[tier] : FLAGS.thick[tier])))

    for (let flag = 0; flag < flags; flag += 1) {
      ys.push(bed.from + (to - bed.from) * flag / flags)
      of.push(index)
    }
  })

  ys.push(PILLAR.tall)

  return { ys, of }
}

/** How far the door and the stumps reach one way (`along`, a measure of a place), and a block to spare. */
function spanOf (stumps: readonly Stump[], along: (x: number, z: number) => number): [number, number] {
  const half   = DOOR.long / 2
  const bodies = [
    { x: DOOR.x - DOOR.run[0] * half, z: DOOR.z - DOOR.run[1] * half, reach: DOOR.thick / 2 + 1.5 },
    { x: DOOR.x + DOOR.run[0] * half, z: DOOR.z + DOOR.run[1] * half, reach: DOOR.thick / 2 + 1.5 },
    ...stumps.map(stump => ({ x: stump.x, z: stump.z, reach: stump.size * 1.1 })),
  ]

  return [
    Math.min(...bodies.map(body => along(body.x, body.z) - body.reach)) - 1,
    Math.max(...bodies.map(body => along(body.x, body.z) + body.reach)) + 1,
  ]
}

/** Inside the door's outline and outside its hole, at a place along it and a height over high water. */
function holedAt (along: number, height: number, top: (along: number) => number): boolean {
  if (height > top(along))
    return false

  const { wide, rise, off } = DOOR.hole
  const across              = (along - off) / (wide / 2 + FIN.eased[0])
  const spring              = rise * 0.4

  if (Math.abs(across) >= 1)
    return true

  return height > spring && ((height - spring) / (rise + FIN.eased[1] - spring)) ** 2 + across ** 2 >= 1
}

/** The index of the last of `lines` (in order) that is not past `at`, but never the very last: the cell of a lattice a place is in. */
function cellOf (lines: readonly number[], at: number): number {
  let cell = 0

  while (cell < lines.length - 2 && lines[cell + 1]! <= at)
    cell += 1

  return cell
}

/**
 * The pillar, in blocks: a lattice of shells, flags and joints round it.
 * The first shell is its middle; a block is rock out to its own shell.
 */
function cutPillar ({ flags, joints, shells, shellOf, place }: Pillar, seed: number): Cut {
  return cutRock({
    xs:      [ shells[0]! - 50, ...shells ],
    ys:      flags.ys,
    zs:      joints,
    knocked: BLOCKS.knocked,
    closed:  true,
    footed:  true,
    capped:  true,
    seed,
    place,
    solid:   (i, j, k) => i <= shellOf(j, k),
  })
}

/**
 * The door and the stumps: joints along the door's run and square to it,
 * the pillar's own beds through them; rock where a block's middle is
 * inside the door's outline or a stump's, and over its footing in the bed.
 */
function cutRest ({ flags, apart, stumps, ground, bedAt, doorTopAt }: Rest, rng: SeededRng): Float32Array {
  const [ cos, sin ] = DOOR.run
  const level        = ground.waterLevel
  const half         = DOOR.long / 2
  const xs           = layJoints(rng.fork('stack:joints:along'), ...spanOf(stumps, (x, z) => (x - DOOR.x) * cos + (z - DOOR.z) * sin), apart)
  const zs           = layJoints(rng.fork('stack:joints:across'), ...spanOf(stumps, (x, z) => (z - DOOR.z) * cos - (x - DOOR.x) * sin), apart)
  const floors       = new Map<number, number>()

  const place = (along: number, height: number, across: number): [number, number, number] =>
    [ DOOR.x + cos * along - sin * across, level + height, DOOR.z + sin * along + cos * across ]

  const inDoor = (along: number, across: number, height: number): boolean => {
    if (Math.abs(along) > half || !holedAt(along, height, doorTopAt))
      return false

    const thin = (1 - FIN.thins * Math.min(1, Math.max(0, height / DOOR.high))) * (1 - FIN.ends * (Math.abs(along) / half) ** 3)

    return Math.abs(across) < Math.max(FIN.least, DOOR.thick / 2 * thin + bedAt(height).jut * FIN.jutting)
  }

  const inStump = (x: number, z: number, height: number, top: number): boolean => stumps.some(stump => {
    const stands = stump.top - level

    return top <= stands + STUMP.over && Math.hypot(x - stump.x, z - stump.z) < stump.size * (STUMP.top + STUMP.foot * Math.min(1, (stands - height) / STUMP.deep))
  })

  return cutRock({
    xs,
    ys:      flags.ys,
    zs,
    knocked: JOINTS.knocked,
    footed:  true,
    seed:    rng.fork('stack:knocked:door').int(1, 1_000_000),
    place,

    solid (i, j, k) {
      const along      = (xs[i]! + xs[i + 1]!) / 2
      const across     = (zs[k]! + zs[k + 1]!) / 2
      const [ x, , z ] = place(along, 0, across)
      const column     = i * zs.length + k
      const height     = (flags.ys[j]! + flags.ys[j + 1]!) / 2

      if (!floors.has(column))
        floors.set(column, ground.heightAt(x, z) - level - FOOTED)

      return flags.ys[j + 1]! > floors.get(column)! && (inDoor(along, across, height) || inStump(x, z, height, flags.ys[j + 1]!))
    },
  }).triangles
}

/**
 * Ledges: where a block stands out past the one over it, far enough for
 * a bird's feet. From the top down, round each flag from a joint of its
 * own, each clear of the ones found before, and over the spray. A bird
 * stands on the ledge as it was cut, between its inner edge and its
 * middle, no further out than `LEDGE.out`.
 */
function findLedges ({ flags, joints, shells, shellOf, place }: Pillar, cut: Cut): Perch[] {
  const ledges = [] as Perch[]
  const round  = joints.length - 1

  // The middle of a ledge's edge at one shell, between two joints: the lattice's own corners there.
  const edge = (shell: number, plane: number, joint: number): number[] => {
    const one = cut.corner(shell + 1, plane, joint)
    const two = cut.corner(shell + 1, plane, joint + 1)

    return [ 0, 1, 2 ].map(axis => (one[axis]! + two[axis]!) / 2)
  }

  for (let flag = flags.of.length - 2; flag >= 0; flag -= 1) {
    const height = flags.ys[flag + 1]!

    if (height < 3 || height > PILLAR.tall - 1)
      continue

    for (let step = 0; step < round; step += 1) {
      const joint = (step + flag * 3) % round
      const under = shellOf(flag, joint)
      const over  = shellOf(flag + 1, joint)
      const wide  = shells[under]! - shells[over]!

      if (wide < LEDGE.wide)
        continue

      const inner = edge(over, flag + 1, joint)
      const outer = edge(under, flag + 1, joint)
      const along = Math.min(0.5, LEDGE.out / wide)
      const stood = [ 0, 1, 2 ].map(axis => inner[axis]! + (outer[axis]! - inner[axis]!) * along)

      // No lower than the bed's own parting, where a corner was knocked down: a bird does not sink.
      const perch = [ stood[0]!, Math.max(stood[1]!, place(0, height, 0)[1]), stood[2]! ] as const

      if (ledges.every(other => Math.hypot(other[0] - perch[0], other[1] - perch[1], other[2] - perch[2]) > LEDGE.apart))
        ledges.push(perch)
    }
  }

  return ledges
}

/**
 * The stack (`features/stack`): a pillar of the island's rock standing
 * alone in the sea off its south-west point, thirty units over high
 * water, in beds that stand out and fall back, each bed in flags and every
 * flag broken along its joints into blocks (`shared/bedrock.ts`), a notch
 * cut in its foot, a gully down its weather side, and a cap of turf nobody
 * has stood on; the door, a fin of the same rock between it and the shore,
 * holed through; and the stumps of the rest round their feet. Kittiwakes
 * stand on its ledges.
 *
 * A layout, DOM-free and GPU-free: what it is, for the features that draw
 * it, the birds on it and the sea round it.
 */
export function createStack (ground: Ground, seed: number, tier: QualityTier = 'desktop'): Stack {
  const rng    = createSeededRng(seed)
  const noise  = createNoise3D(rng.fork('stack:face').int(1, 1_000_000))
  const back   = createNoise3D(rng.fork('stack:door').int(1, 1_000_000))
  const odd    = createNoise3D(rng.fork('stack:blocks').int(1, 1_000_000))
  const level  = ground.waterLevel
  const floor  = ground.heightAt(PILLAR.x, PILLAR.z)
  const beds   = layBeds(floor - FOOTED - level, PILLAR.tall + 1, seed)
  const stumps = layStumps(ground, seed)
  const flags  = layFlags(beds, tier)
  const joints = layJoints(rng.fork('stack:joints:round'), 0, Math.PI * 2, BLOCKS.apart[tier])
  const shells = BLOCKS.shells[tier]
  const faces  = new Int8Array(flags.of.length * (joints.length - 1)).fill(-1)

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

  // The pillar as the sea has shaped it, before its beds: smooth.
  const outlineAt = (angle: number, height: number): number => {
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

    return ellipse * taper * waist * notch * gully * rough
  }

  // The shell a block's face stands on: the block between two joints, of
  // one flag. Its bed's jut, more on the side the bed leans to; its own
  // oddness, which its neighbours mostly share, so blocks come several
  // joints wide; and a little that is the flag's.
  const shellOf = (flag: number, joint: number): number => {
    const at = flag * (joints.length - 1) + joint

    if (faces[at]! < 0) {
      const bed   = beds[flags.of[flag]!]!
      const angle = (joints[joint]! + joints[joint + 1]!) / 2
      const want  = bed.jut + bed.skew * Math.cos(angle - bed.toward) +
        BLOCKS.odd * odd.sample(Math.cos(angle) * 1.9, flags.of[flag]! * 0.83, Math.sin(angle) * 1.9) +
        BLOCKS.flag * odd.sample(Math.cos(angle) * 2.7 + 40, flag * 1.31, Math.sin(angle) * 2.7)

      faces[at] = shells.reduce((best, shell, index) => Math.abs(shell - want) < Math.abs(shells[best]! - want) ? index : best, 0)
    }

    return faces[at]!
  }

  // How far out a place on a shell is: no nearer the middle than the core.
  const reachAt = (angle: number, height: number, out: number): number => {
    const outline = outlineAt(angle, height)

    return Math.max(outline * BLOCKS.core + 0.03 * (out - shells[0]!), outline + out)
  }

  // The face of the block that is at a bearing and a height: flat between
  // its two joints, so its distance from the middle is a chord's, not the
  // smooth outline's.
  const radiusAt = (angle: number, height: number): number => {
    const turn  = (angle % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2)
    const joint = cellOf(joints, turn)
    const out   = shells[shellOf(cellOf(flags.ys, height), joint)]!
    const from  = joints[joint]!
    const to    = joints[joint + 1]!
    const one   = reachAt(from, height, out)
    const two   = reachAt(to, height, out)

    return one * two * Math.sin(to - from) / (one * Math.sin(turn - from) + two * Math.sin(to - turn))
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

  // A place on one of the pillar's shells: the first is its middle.
  const onPillar = (out: number, height: number, angle: number): [number, number, number] => {
    const [ mx, mz ] = middleAt(height)
    const reach      = out < shells[0]! - 1 ? 0 : reachAt(angle, height, out)

    return [ mx + Math.cos(angle) * reach, level + height, mz + Math.sin(angle) * reach ]
  }

  const pillar = { flags, joints, shells, shellOf, place: onPillar }
  const blocks = cutPillar(pillar, rng.fork('stack:knocked').int(1, 1_000_000))
  const rest   = cutRest({ flags, apart: JOINTS.apart[tier], stumps, ground, bedAt, doorTopAt }, rng)
  const rock   = new Float32Array(blocks.triangles.length + rest.length)

  rock.set(blocks.triangles)
  rock.set(rest, blocks.triangles.length)

  return {
    pillar: { x: PILLAR.x, z: PILLAR.z, foot: footOfAll - FOOTED, top: level + PILLAR.tall },
    door:   { x: DOOR.x, z: DOOR.z, foot: doorFoot - FOOTED, top: level + DOOR.high },
    hole:   { x: DOOR.x + doorCos * DOOR.hole.off, z: DOOR.z + doorSin * DOOR.hole.off, wide: DOOR.hole.wide, rise: DOOR.hole.rise, thick: DOOR.thick, across: [ -doorSin, doorCos ]},
    beds,
    stumps,
    footings,
    ledges: findLedges(pillar, blocks),
    seed,
    rock,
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
