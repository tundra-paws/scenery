// src/world/shared/stack-rock.ts
import type { QualityTier, SeededRng } from 'threejs-scenes'

import { cutRock, layJoints } from './bedrock.ts'
import type { Cut } from './bedrock.ts'
import type { Ground } from './ground.ts'
import type { Perch } from './gulls.ts'
import { DOOR, FOOTED, PILLAR } from './stack-site.ts'
import type { Bed, Stump } from './stack.ts'
import { RANGE } from './tide.ts'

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
export const BLOCKS = {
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
/**
 * How the weather has had the door and the stumps (`Quarry.weathered`). The
 * pillar is left true: its birds stand on its ledges as they were cut, and
 * its cap of turf on its top.
 */
const WEATHERED = { far: 0.5, up: 0.2, often: 5 } as const

export const JOINTS = { apart: { mobile: [ 1.4, 2.7 ], desktop: [ 0.95, 2.1 ], highEnd: [ 0.95, 2.1 ]}, knocked: { x: 0.2, y: 0.05, z: 0.2 }} as const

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

/** Where the beds part, foot to top, over high water (`ys`, the last the pillar's top), and which bed each flag between two of them is `of`. */
export interface Flags {
  ys: number[]
  of: number[]
}

/** The pillar's lattice: its flags, the bearings its joints stand at, the shell each block's face is on (an index into `BLOCKS.shells`), and where a place on a shell is in the world. */
export interface Pillar {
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

/**
 * Where the beds part, foot to top, over high water: every bed's own foot,
 * and each bed in flags (`FLAGS`), thinner near the water, where the sea
 * has been along every parting.
 */
export function layFlags (beds: readonly Bed[], tier: QualityTier): Flags {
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
export function cellOf (lines: readonly number[], at: number): number {
  let cell = 0

  while (cell < lines.length - 2 && lines[cell + 1]! <= at)
    cell += 1

  return cell
}

/**
 * The pillar, in blocks: a lattice of shells, flags and joints round it.
 * The first shell is its middle; a block is rock out to its own shell.
 */
export function cutPillar ({ flags, joints, shells, shellOf, place }: Pillar, seed: number): Cut {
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
export function cutRest ({ flags, apart, stumps, ground, bedAt, doorTopAt }: Rest, rng: SeededRng): Float32Array {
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
    ys:        flags.ys,
    zs,
    knocked:   JOINTS.knocked,
    weathered: WEATHERED,
    footed:    true,
    seed:      rng.fork('stack:knocked:door').int(1, 1_000_000),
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
export function findLedges ({ flags, joints, shells, shellOf, place }: Pillar, cut: Cut): Perch[] {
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

// perf: built once, some fifty milliseconds: forty flags, a shell asked once
// a block of the pillar (sixteen joints round it), the door's and the
// stumps' lattice asked block by block (some twenty thousand, most of them
// air), and the land's height once a column of it.
