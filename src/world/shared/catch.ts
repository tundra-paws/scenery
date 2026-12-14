// src/world/shared/catch.ts
import type { Burn, Reach } from './burn.ts'
import { hourAt } from './daylight.ts'
import type { Ground } from './ground.ts'
import type { Noost } from './noost.ts'
import { distanceToSpan } from './path.ts'
import type { Path, Waypoint } from './path.ts'
import type { Pier } from './pier.ts'

/**
 * Where the flakes stand: on the brae between the burn and the path, over
 * the landing, one above another. The middle of each and half its length.
 *
 * Typed in, like the pier, because it was chosen by looking, and by what
 * was there already. From `hero` this brae is the one piece of the worked
 * ground still bare: it shows right of the light's tower, over the pier's
 * deck, and it is steep, so rows along it stand one over the next in the
 * frame like the tiers of a wall. Each is short of the burn at one end and
 * of the path and its waymarks at the other, and the highest is under the
 * head-dyke (`catch.test.ts` holds all of that). How each lies is read from
 * the land: along the contour, so its rails are level.
 */
const FLAKES = [
  { x: 37, z: 85, half: 2.3 },
  { x: 38, z: 81.75, half: 3.6 },
  { x: 38.2, z: 78.9, half: 3.2 },
] as const

/**
 * A flake's build: how tall it stands at its middle, the half-width its
 * trestles' feet are spread to, and the heights of the rails on each side
 * under the one in its crotch, as parts of its height. The old rack is the
 * pier's (`pier.rack`): lower, with one rail a side.
 */
const BUILD = { tall: 4, splay: 0.8, tiers: [ 0.74, 0.48 ]} as const
const OLD   = { splay: 0.7, tiers: [ 0.68 ]} as const

/** No more than this between two trestles: a longer flake has one in the middle. */
const BAY = 3.6

/** How far a downhill direction is read either way. */
const REACH = 1.5

/**
 * The way from the böd: how high over high water it keeps along the top of
 * the west beach, where the search down the beach for that height begins,
 * the stride it takes, and how far apart along the shore it is asked.
 */
const WAY    = { over: 0.95, from: 84, stride: 0.05, apart: 1.5 } as const
const SMOOTH = 2

/**
 * The stepping stones: how high over high water the land is where the way
 * crosses the burn (the last place it is narrow, above where it fans out
 * over the sand), how far apart the stones lie, and how far past the
 * water's edge the first and the last are set.
 */
const STEPS = { over: 0.85, apart: 0.78, past: 0.45 } as const

/**
 * The splitting table, on the green by the old rack at the brae's foot:
 * how far from the rack's middle it stands, along its rails toward the
 * landing and up from the sea; and the barrels of salt beside it, the same
 * way. And how far to seaward of the rack the way goes by.
 */
const TABLE   = { along: 2.9, up: -0.4, half: 0.85 } as const
const BARRELS = [
  { along: 2, up: -1.3 },
  { along: 2.9, up: -1.5 },
] as const

const UNDER = 2.6

/** How far past the end of each flake the lane up the brae goes by. */
const LANE = 1.6

/**
 * The catch's hours, as the sky's turn from noon in degrees. What is dry is
 * taken down through the morning, all but the share hung last (`KEPT`),
 * and the day's catch is split and hung through the afternoon: the flakes
 * are full again as the sun goes down, and stay so all night.
 */
const TAKEN = [ -75, -25 ] as const
const HUNG  = [ 20, 100 ] as const
const KEPT  = 0.3

/** A flake: trestles in a row and the rails between them, the split fish hung along the rails to dry. */
export interface Flake extends Waypoint {

  /** Unit direction its rails run: along the contour, toward the path. */
  readonly run: readonly [number, number]

  /** Unit direction the land falls under it. */
  readonly fall: readonly [number, number]
  readonly half: number
  readonly tall: number

  /** The half-width its trestles' feet are spread to, and the heights of its side rails, as parts of `tall`, highest first. */
  readonly splay: number
  readonly tiers: readonly number[]

  /** The land's height at its middle: its rails are level over this. */
  readonly foot: number

  /** Where its trestles stand along it, from its middle. */
  readonly trestles: readonly number[]

  /** The first rack, on the green under the others: the pier's own (`pier.rack`). */
  readonly old: boolean
}

/** A stone in the burn to step on: where, and the height of the water's bed there. */
export interface Step extends Waypoint {
  readonly bed: number

  /** The turn that lays its length across the way. */
  readonly turn: number
}

/**
 * The catch, and where it is cured: the flakes on the brae over the
 * landing, the old rack at their foot, the table the fish are split on, and
 * the way everything is carried by, from the böd along the top of the west
 * beach, over the burn on stepping stones, to the landing.
 *
 * A layout, like the kelp's: the feature builds on it, the boulders, the
 * grass and the bracken keep off it, and a test can ask where everything is.
 */
export interface Catch {

  /** The old rack first, then the flakes from the lowest up. */
  readonly flakes: readonly Flake[]

  /** The stones across the burn, from its west bank to its east. */
  readonly steps: readonly Step[]

  /** The table, and the direction its board runs. */
  readonly table:   Waypoint & { readonly run: readonly [number, number], readonly half: number }
  readonly barrels: readonly Waypoint[]

  /** The trodden way from the noost's mouth to the landing, the stones in it. */
  readonly way: readonly Waypoint[]

  /** The way up the brae from the path, past the end of every flake. */
  readonly lane: readonly Waypoint[]

  /** How far a place is from a flake, the table, a barrel or a stepping stone. */
  distanceTo (x: number, z: number): number

  /** How far a place is from the middle of the way or of the lane. */
  distanceToSpur (x: number, z: number): number
}

/** A ramp from 0 at `from` to 1 at `to`, eased at both ends. */
function ramp (from: number, to: number, at: number): number {
  const t = Math.min(1, Math.max(0, (at - from) / (to - from)))

  return t * t * (3 - 2 * t)
}

/**
 * How much of the flakes' room has fish on it at `time`, 0 to 1: the share
 * kept overnight at the least, all of it from sunset to the morning.
 */
export function hungAt (time: number): number {
  const turn = hourAt(time) / Math.PI * 180
  const hour = turn - Math.round(turn / 360) * 360

  return hour < 0 ? 1 - (1 - KEPT) * ramp(TAKEN[0], TAKEN[1], hour) : KEPT + (1 - KEPT) * ramp(HUNG[0], HUNG[1], hour)
}

/** The land's downhill direction at a place. */
function fallAt (ground: Ground, x: number, z: number): readonly [number, number] {
  const dx    = ground.heightAt(x + REACH, z) - ground.heightAt(x - REACH, z)
  const dz    = ground.heightAt(x, z + REACH) - ground.heightAt(x, z - REACH)
  const grade = Math.hypot(dx, dz) || 1

  return [ -dx / grade, -dz / grade ]
}

/** Down the beach at `x` until the land is no higher than `over` the water. */
function beachTop (ground: Ground, x: number, over: number): Waypoint {
  let z = WAY.from

  while (ground.heightAt(x, z) > ground.waterLevel + over && z < WAY.from + 30)
    z += WAY.stride

  return { x, z }
}

/** A line with its corners cut, twice over, its ends kept. */
function eased (line: readonly Waypoint[]): Waypoint[] {
  let points = [ ...line ]

  for (let pass = 0; pass < SMOOTH; pass += 1) {
    const cut = [ points[0]! ]

    for (let index = 1; index < points.length; index += 1) {
      const a = points[index - 1]!
      const b = points[index]!

      cut.push({ x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75 })
    }

    cut.push(points.at(-1)!)
    points = cut
  }

  return points
}

/** How far a place is from a line of spans. */
function distanceToLine (x: number, z: number, line: readonly Waypoint[]): number {
  let nearest = Infinity

  for (let index = 1; index < line.length; index += 1)
    nearest = Math.min(nearest, distanceToSpan(x, z, line[index - 1]!, line[index]!))

  return nearest
}

/** A flake at a place, lying as the land has it. */
function flakeAt (ground: Ground, { x, z }: Waypoint, half: number, tall: number, old: boolean, lie?: readonly [number, number]): Flake {
  const { splay, tiers } = old ? OLD : BUILD
  const fall             = fallAt(ground, x, z)
  const contour          = [ fall[1], -fall[0] ] as const
  const run              = lie ?? (contour[0] >= 0 ? contour : [ -contour[0], -contour[1] ] as const)
  const bays             = Math.max(1, Math.ceil(half * 2 / BAY))
  const trestles         = Array.from({ length: bays + 1 }, (_, index) => -half + index * half * 2 / bays)

  return { x, z, run, fall, half, tall, splay, tiers, foot: ground.heightAt(x, z), trestles, old }
}

/** Where the way crosses: the lowest reach of the burn that is still this high over the sea. */
function crossing (ground: Ground, burn: Burn): Reach {
  const dry = burn.reaches.filter(reach => ground.heightAt(reach.x, reach.z) >= ground.waterLevel + STEPS.over)

  return dry.at(-1) ?? burn.mouth
}

export function createCatch (ground: Ground, path: Path, burn: Burn, noost: Noost, pier: Pier): Catch {
  const { rack } = pier

  const flakes = [
    flakeAt(ground, rack, rack.half, rack.tall, true, rack.run),
    ...FLAKES.map(({ x, z, half }) => flakeAt(ground, { x, z }, half, BUILD.tall, false)),
  ]

  // The stones, from bank to bank across the water where it is still narrow.
  const ford   = crossing(ground, burn)
  const across = [ ford.ahead[1], -ford.ahead[0] ] as const
  const east   = across[0] >= 0 ? across : [ -across[0], -across[1] ] as const
  const reach  = ford.half + STEPS.past
  const count  = Math.max(3, Math.round(reach * 2 / STEPS.apart) + 1)
  const turn   = Math.atan2(-ford.ahead[1], ford.ahead[0])

  const steps = Array.from({ length: count }, (_, index): Step => {
    const off = -reach + index * reach * 2 / (count - 1)
    const x   = ford.x + east[0] * off
    const z   = ford.z + east[1] * off

    return { x, z, bed: ground.heightAt(x, z), turn }
  })

  // Out of the noost's way, below its mouth, and along the top of the beach to the stones.
  const { noost: hollow } = noost
  const from              = noost.way.at(-1)!
  const below             = hollow.place(-1.3, 0)
  const past              = hollow.place(-0.9, hollow.half + 1.1)
  const west              = steps[0]!
  const shore             = [] as Waypoint[]

  for (let x = past.x + WAY.apart; x < west.x - WAY.apart; x += WAY.apart)
    shore.push(beachTop(ground, x, WAY.over))

  // And from the stones under the old rack to the path, a stride up from the landing.
  const last  = steps.at(-1)!
  const under = { x: rack.x + pier.seaward[0] * UNDER, z: rack.z + pier.seaward[1] * UNDER }
  const join  = path.points[1] ?? path.landing
  const bank  = { x: last.x + east[0] * 1.2 + pier.seaward[0] * 0.6, z: last.z + east[1] * 1.2 + pier.seaward[1] * 0.6 }

  const way = [
    ...eased([ from, below, past, ...shore, { x: west.x - east[0] * 1.2, z: west.z - east[1] * 1.2 }, west ]),
    ...steps.slice(1, -1),
    ...eased([ last, bank, under, join ]),
  ]

  // Up the brae from the path, clear of the end of every flake.
  const ends = flakes.slice(1).map(flake => ({ x: flake.x + flake.run[0] * (flake.half + LANE), z: flake.z + flake.run[1] * (flake.half + LANE) }))
  const foot = path.points.reduce((best, point) => Math.hypot(point.x - ends[0]!.x, point.z - ends[0]!.z - 1.5) < Math.hypot(best.x - ends[0]!.x, best.z - ends[0]!.z - 1.5) ? point : best)
  const lane = eased([ foot, ...ends ])

  // The table and the salt, past the old rack on the same green.
  const landward = [ -pier.seaward[0], -pier.seaward[1] ] as const
  const beside   = (along: number, up: number): Waypoint => ({ x: rack.x + rack.run[0] * along + landward[0] * up, z: rack.z + rack.run[1] * along + landward[1] * up })
  const table    = { ...beside(TABLE.along, TABLE.up), run: rack.run, half: TABLE.half }
  const barrels  = BARRELS.map(({ along, up }) => beside(along, up))

  return {
    flakes,
    steps,
    table,
    barrels,
    way,
    lane,

    distanceTo (x, z) {
      let nearest = Math.hypot(x - table.x, z - table.z) - table.half

      for (const flake of flakes) {
        const a = { x: flake.x - flake.run[0] * flake.half, z: flake.z - flake.run[1] * flake.half }
        const b = { x: flake.x + flake.run[0] * flake.half, z: flake.z + flake.run[1] * flake.half }

        nearest = Math.min(nearest, distanceToSpan(x, z, a, b) - flake.splay)
      }

      for (const barrel of barrels)
        nearest = Math.min(nearest, Math.hypot(x - barrel.x, z - barrel.z) - 0.4)

      for (const step of steps)
        nearest = Math.min(nearest, Math.hypot(x - step.x, z - step.z) - 0.4)

      return nearest
    },

    distanceToSpur (x, z) {
      return Math.min(distanceToLine(x, z, way), distanceToLine(x, z, lane))
    },
  }
}

// perf: trivial — a few hundred ground samples, once. `distanceTo` is a
// dozen distances; `distanceToSpur` some eighty spans.
