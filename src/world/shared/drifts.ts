// src/world/shared/drifts.ts
import type { QualityTier } from 'threejs-scenes'

import type { Floor, Wall } from './solid.ts'

/**
 * How deep a drift lies at its crest, at most, in world units, and how much
 * of its wall's own height it may come to: a dyke is half buried on its lee
 * side, never topped.
 */
export const DEEPEST = 1.05

const UNDER_TOP      = 0.8

/** How far downwind a drift's tail runs, as so many times its depth: a long low wedge. */
const LONG = 6.4

/**
 * The bank on the windward side: the wind drops a little as it meets the
 * wall, too. This much of the lee drift's depth, and a tail this many
 * times its own depth, upwind: a short steep bank against the face.
 */
const WINDWARD      = 0.56
const WINDWARD_LONG = 3.1

/** The two sides of a wall: which way from it along the wind, how much of the drift's depth, and how long a tail. */
const SIDES = [
  { way: 1, share: 1, long: LONG },
  { way: -1, share: WINDWARD, long: WINDWARD_LONG },
] as const

/**
 * How square to the wind a wall must stand to gather one, as the sine of the
 * angle between them, from none to all of it: a wall the wind blows along
 * keeps nothing.
 */
const SQUARE = [ 0.22, 0.8 ] as const

/** How far from the end of a wall its drift comes up to its depth. */
const TAPER = 2.4

/**
 * A drift across the wind: banked this far up its depth against the wall's
 * face, at its crest this far along its tail, and how hollow the fall of
 * the tail is from there (a power: over one, it thins quickly and runs out long).
 */
const BANKED = 0.62
const CREST  = 0.14
const HOLLOW = 1.7

/** How far apart along a wall its drift is cut, and into how many strips along its tail, by tier. */
const STRIDE: Record<QualityTier, number> = { mobile: 2.3, desktop: 1.15, highEnd: 0.9 }
const STRIPS: Record<QualityTier, number> = { mobile: 3, desktop: 5, highEnd: 6 }

/** How much nearer the wall than evenly the strips are cut: the crest wants them, the tail does not. */
const CROWDED = 1.5

/** How far along a wall its line is taken as straight, either side of a place on it, for which way it faces: a corner is turned over this much. */
const TURN = 0.9

/** How close two walls' ends must be to be one wall going on. */
const JOINED = 0.02

/** How far under the land a drift's edge is tucked, so nothing of it shows where it has no depth. */
const TUCK = 0.07

/**
 * How a drift thaws: every place on it goes down by its own depth and this
 * much more, as much of that as the thaw is done. So it loses its depth
 * everywhere at once, its thin edges go under the land first, and with all
 * of it thawed none of it shows.
 */
export const DRIFT_EDGE = 0.16

/**
 * The height over high water between which a drift comes up from nothing:
 * the tide takes what lies under its mark. And the distance from the
 * path's middle, and from the burn's, between which it does: feet keep
 * the one open, the water the other.
 */
const ASHORE   = [ 0.9, 1.7 ] as const
const OFF_PATH = [ 1.1, 2.7 ] as const
const OFF_BURN = [ 0.9, 2.2 ] as const

/** How far outside a laid floor's edge no drift lies: nothing blows in through a wall. */
const INDOORS = 0.35

/** What the drifts are laid on and against. */
export interface DriftSite {
  tier: QualityTier

  /** The way the wind goes, as a unit vector on the ground. */
  lee: readonly [number, number]

  /** Every straight length of wall, one after another along each run. */
  walls: readonly Wall[]

  /** The floors indoors, where none lies. */
  floors: readonly Floor[]

  /** The height of the sea at high water. */
  waterLevel: number

  /** The height of the drawn land at a place. */
  heightAt (x: number, z: number): number

  /** How far a place is from the middle of the path, and of the burn. */
  pathAt (x: number, z: number): number
  burnAt (x: number, z: number): number
}

/**
 * The drifts, as triangles to add to the land's own: `positions` three a
 * vertex, in the world, at the land's height plus the drift's depth there
 * (`depths`), less a tuck; `indices` three a triangle.
 */
export interface Drifts {
  positions: number[]
  depths:    number[]
  indices:   number[]
}

/** A run of wall as one line: its corners, how far along it each is, and half its thickness and the height of its top at each. */
interface Run {
  points: { x: number, z: number, half: number, top: number }[]
  along:  number[]
}

/** A place on a run to cut its drift across at: where, which way is square to the wall and how much it faces down the wind, and how deep the lee drift is there. */
interface Station {
  x:      number
  z:      number
  half:   number
  out:    readonly [number, number]
  facing: number
  deep:   number
}

function smooth (from: number, to: number, value: number): number {
  const part = Math.min(Math.max((value - from) / (to - from), 0), 1)

  return part * part * (3 - 2 * part)
}

/** The walls as runs: each wall that begins where the one before it ended goes on from it. */
function chain (walls: readonly Wall[]): Run[] {
  const runs: Run[] = []

  for (const { ax, az, bx, bz, half, top } of walls) {
    const last = runs.at(-1)
    const end  = last?.points.at(-1)

    if (last && end && Math.hypot(end.x - ax, end.z - az) < JOINED) {
      last.points.push({ x: bx, z: bz, half, top })
      last.along.push(last.along.at(-1)! + Math.hypot(bx - ax, bz - az))
    }
    else
      runs.push({ points: [{ x: ax, z: az, half, top }, { x: bx, z: bz, half, top }], along: [ 0, Math.hypot(bx - ax, bz - az) ]})
  }

  return runs
}

/** The place a distance along a run, and the wall's thickness and top there. */
function placeOn ({ points, along }: Run, at: number): Run['points'][number] {
  const reach = Math.min(Math.max(at, 0), along.at(-1)!)

  let span = 1

  while (span < along.length - 1 && along[span]! < reach)
    span += 1

  const from = points[span - 1]!
  const to   = points[span]!
  const part = (reach - along[span - 1]!) / Math.max(along[span]! - along[span - 1]!, 1e-9)

  return { x: from.x + (to.x - from.x) * part, z: from.z + (to.z - from.z) * part, half: to.half, top: from.top + (to.top - from.top) * part }
}

/** Whether a place is on a floor somebody laid, or in the thickness of the wall round it. */
function indoors (floors: readonly Floor[], x: number, z: number): boolean {
  return floors.some(floor => {
    const dx = x - floor.x
    const dz = z - floor.z

    return Math.abs(dx * floor.along[0] + dz * floor.along[1]) < floor.halfAlong + INDOORS &&
      Math.abs(dz * floor.along[0] - dx * floor.along[1]) < floor.halfAcross + INDOORS
  })
}

/** How much of its depth a drift has at a part of the way along its tail, 0 at the wall to 1 at its end. */
function profile (part: number): number {
  return part < CREST ? BANKED + (1 - BANKED) * smooth(0, CREST, part) : (1 - (part - CREST) / (1 - CREST)) ** HOLLOW
}

/** Three corners in the order that turns their triangle's face up. */
function faceUp (positions: readonly number[], a: number, b: number, c: number): [number, number, number] {
  const up = (positions[b * 3 + 2]! - positions[a * 3 + 2]!) * (positions[c * 3]! - positions[a * 3]!) -
    (positions[b * 3]! - positions[a * 3]!) * (positions[c * 3 + 2]! - positions[a * 3 + 2]!)

  return up < 0 ? [ a, c, b ] : [ a, b, c ]
}

/** Whether a run comes back to where it began: four walls with no door, which nothing blows into. */
function closed ({ points }: Run): boolean {
  const first = points[0]!
  const last  = points.at(-1)!

  return Math.hypot(first.x - last.x, first.z - last.z) < JOINED
}

/** The stations along a run, a stride apart. `which` is the run's place among the runs: no two are uneven alike. */
function stationsOn (run: Run, which: number, stride: number, heightAt: DriftSite['heightAt'], lee: readonly [number, number]): Station[] {
  const length = run.along.at(-1)!
  const count  = Math.max(2, Math.ceil(length / stride) + 1)

  return Array.from({ length: count }, (_, station) => {
    const at     = station / (count - 1) * length
    const here   = placeOn(run, at)
    const before = placeOn(run, at - TURN)
    const after  = placeOn(run, at + TURN)
    const far    = Math.hypot(after.x - before.x, after.z - before.z) || 1
    const out    = [ -(after.z - before.z) / far, (after.x - before.x) / far ] as const
    const facing = out[0] * lee[0] + out[1] * lee[1]

    // Two slow waves along the wall, so no drift is ruled, and none where its wall ends.
    const uneven = 0.8 + 0.2 * Math.sin(at * 0.83 + which * 2.1) * Math.sin(at * 0.31 + which * 0.7 + 1.3)
    const tall   = here.top - heightAt(here.x, here.z)
    const deep   = Math.min(DEEPEST, tall * UNDER_TOP) * smooth(SQUARE[0], SQUARE[1], Math.abs(facing)) * uneven *
      smooth(0, TAPER, at) * smooth(0, TAPER, length - at)

    return { x: here.x, z: here.z, half: here.half, out, facing, deep }
  })
}

/**
 * The drifts: the snow the wind has carried, lying against every wall
 * that stands across it.
 *
 * A fall on a windy island does not lie even. It is swept off the open
 * ground and dropped where the air goes slack: behind the dykes, the
 * house, the mill, the böd, in a wedge banked against the wall's lee face,
 * its crest a stride out and its tail run out downwind; and a shorter,
 * steeper bank against the face the wind meets. They are what is left when
 * the rest has thawed: white wedges along every wall on green ground, until
 * the afternoon's sun has those too.
 *
 * Each run of wall is cut across at a stride and its drift into strips
 * along the wind, as a ribbon of triangles either side lying on the drawn
 * land; a place on it has no depth where the tide, the path, the burn or a
 * floor is, a ribbon none where its wall runs with the wind, and four walls
 * with no door none inside. Nothing in it but the walls, the wind and the
 * land: the same ribbons every time.
 */
export function layDrifts ({ tier, lee, walls, floors, waterLevel, heightAt, pathAt, burnAt }: DriftSite): Drifts {
  const positions: number[] = []
  const depths: number[]    = []
  const indices: number[]   = []
  const strips              = STRIPS[tier]
  const across              = strips + 1

  chain(walls).forEach((run, which) => {
    const stations = stationsOn(run, which, STRIDE[tier], heightAt, lee)
    const shut     = closed(run)
    const middle   = run.points.reduce((sum, point) => ({ x: sum.x + point.x / run.points.length, z: sum.z + point.z / run.points.length }), { x: 0, z: 0 })

    for (const { way, share, long } of SIDES) {
      const first = positions.length / 3

      for (const { x: wallX, z: wallZ, half, out, facing, deep } of stations) {
        // The side of the wall this ribbon lies on, and whether that is inside four shut walls.
        const side   = (facing < 0 ? -1 : 1) * way
        const inside = shut && (out[0] * (wallX - middle.x) + out[1] * (wallZ - middle.z)) * side < 0
        const depth  = inside ? 0 : deep * share

        for (let strip = 0; strip < across; strip += 1) {
          const part = (strip / strips) ** CROWDED
          const x    = wallX + out[0] * side * half * 0.5 + lee[0] * way * part * depth * long
          const z    = wallZ + out[1] * side * half * 0.5 + lee[1] * way * part * depth * long
          const land = heightAt(x, z)

          const lies = indoors(floors, x, z)
            ? 0
            : depth * profile(part) * smooth(ASHORE[0], ASHORE[1], land - waterLevel) * smooth(OFF_PATH[0], OFF_PATH[1], pathAt(x, z)) *
              smooth(OFF_BURN[0], OFF_BURN[1], burnAt(x, z))

          positions.push(x, land + lies - TUCK, z)
          depths.push(lies)
        }
      }

      // Two triangles a cell of the ribbon, each wound to face up whichever side of its wall it lies, and none where it has no depth at any corner.
      for (let station = 0; station < stations.length - 1; station += 1)
        for (let strip = 0; strip < strips; strip += 1) {
          const a = first + station * across + strip
          const b = a + across

          if (depths[a]! + depths[a + 1]! + depths[b]! + depths[b + 1]! <= 0)
            continue

          indices.push(...faceUp(positions, a, b, a + 1), ...faceUp(positions, a + 1, b, b + 1))
        }
    }
  })

  return { positions, depths, indices }
}

// perf: trivial — built once: a few hundred stations, each a handful of
// lookups of the land, the path and the burn. The terrain draws what it
// makes with its own triangles: some 2k of them on desktop, under 1k on a
// phone, in the land's one draw call.
