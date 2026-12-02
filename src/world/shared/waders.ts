// src/world/shared/waders.ts
import type { QualityTier } from 'threejs-scenes'
import { createSeededRng, smoothstep } from 'threejs-scenes/primitives'

import type { Ground } from './ground.ts'
import type { Path } from './path.ts'
import type { Pier } from './pier.ts'
import { RANGE } from './tide.ts'
import type { Yair } from './yair.ts'

/** How many waders work the strand. A phone gets the idea of them. */
const WADERS: Record<QualityTier, number> = { mobile: 20, desktop: 38, highEnd: 48 }

/** The parties they feed in, loosely: how many, and how far a bird strays from its party's line along the shore, in lines. */
const PARTIES = 6
const STRAY   = 5

/**
 * The lines they keep to, each straight down the strand from the top of
 * the beach: how far apart along the shore, from where to where either side
 * of the landing (in the landing's frame, toward the pier's lee), how far
 * inland the search for the beach starts, and how high over high water a
 * line's top is.
 */
const LINES = { apart: 0.8, from: -34, to: 22, inland: 16, top: 0.3 } as const

/** A line's length, and how far apart the land's height is read along it. */
const LENGTH = 24
const STRIDE = 0.5

/**
 * A line is one the birds use if the ebb bares this much of it, if it
 * keeps this far from the pier's stones, the poles and the rack (from a
 * little way down it: the nets' poles stand along the top of the beach),
 * and this far from the way the tour comes in up the landing.
 */
const BARED      = 4.5
const OFF        = 3
const CLEAR_FROM = 2
const WAY_IN     = 3.2

/** And this far from the yair's wall, which no line may cross: a bird does not go through a dyke. */
const OFF_WALL = 2.2

/**
 * How far up the strand from the water's edge a bird works, the nearest
 * and the farthest; how far it runs after the wash and back, and how far
 * it wanders along the shore.
 */
const BACK   = [ 0.12, 3.2 ] as const
const CHASE  = 0.38
const WANDER = 0.55

/**
 * How much more a line is taken to fall than it does, in height a unit of
 * its length: the lip of the strand is all but level, and bars and runnels
 * of one height would have the edge cross them at a bound.
 */
const TILT = 0.012

/** The water a bird will stand in: to its knees. */
const WADE = 0.07

/**
 * The roost: how far under high water the sea stands when the birds start
 * to give up feeding, and by when they have. Then they stand at the top of
 * what beach is left, head to wind, and wait for the ebb.
 */
const ROOST = [ 0.5, 0.2 ] as const

/** A line down the strand: its top, the way it runs, and how the land falls along it. */
interface Line {
  readonly x:  number
  readonly z:  number
  readonly dx: number
  readonly dz: number

  /** The land's height every `STRIDE` along it, made to fall all the way: where the sea's edge is asked of. */
  readonly falls: Float32Array
}

/** What is built on the strand, which no line goes through: the pier and what stands by it, and the yair's wall. */
export interface Fishing {
  readonly pier: Pier
  readonly yair: Yair
}

/** One wader: the line it keeps to and what it is like. */
export interface Wader {
  readonly line: number

  /** How far up from the edge it works (0 to 1 of `BACK`), and how far along the shore from its line it keeps. */
  readonly back:  number
  readonly aside: number

  /** Its own clock: where its rounds begin, and how fast it pecks, in pecks a second. */
  readonly phase: number
  readonly pecks: number

  /** Which way along the shore it mostly looks: 1 or -1. */
  readonly way:  number
  readonly size: number
}

/** How a wader stands at one moment. */
export interface Stance {
  x: number

  /** The height of what its feet are on: sand, or the bottom of a film of water. */
  y: number
  z: number

  /** Its heading, as three turns it about the upright. */
  yaw: number

  /** How far its bill is down to the sand, 0 to 1. */
  peck: number
}

/**
 * The waders: small birds in loose parties that work the edge of the tide,
 * down the strand after it as it ebbs and back up before it as it floods.
 *
 * A layout and a clock, DOM-free and GPU-free like the gulls': each bird
 * keeps to a line of its own down the sand, and where it is on that line is
 * a pure function of the time and the height of the sea. At high water,
 * when the sea has the strand, they roost along the top of the beach.
 */
export interface Waders {
  readonly birds: readonly Wader[]

  /** How `bird` stands at `time` seconds, the sea standing at `level`. Written into `out`. */
  at (bird: Wader, time: number, level: number, out: Stance): Stance
}

/**
 * The land along a line, made to fall all the way down it: half the lowest
 * it has been so far from the top, half the highest it will be from there
 * on, smoothed over a stride either side and tilted a little (`TILT`). The
 * bars and runnels of the strand go up and down; the sea's edge, asked of
 * this, moves down the strand without a leap as the sea falls.
 */
function fallAlong (land: Float32Array): Float32Array {
  const falls = new Float32Array(land.length)
  let lowest  = Infinity
  let highest = -Infinity

  for (let index = land.length - 1; index >= 0; index -= 1) {
    highest      = Math.max(highest, land[index]!)
    falls[index] = highest / 2
  }

  for (let index = 0; index < land.length; index += 1) {
    lowest        = Math.min(lowest, land[index]!)
    falls[index]! += lowest / 2
  }

  return falls.map((_, index) => (falls[Math.max(0, index - 1)]! + falls[index]! + falls[Math.min(falls.length - 1, index + 1)]!) / 3 - index * STRIDE * TILT)
}

/** How far down a line the sea's edge is when the sea stands at `level`. */
function edgeAlong (falls: Float32Array, level: number): number {
  for (let index = 1; index < falls.length; index += 1)
    if (falls[index]! < level) {
      const above = falls[index - 1]!

      return (index - 1 + (above - level) / Math.max(above - falls[index]!, 1e-6)) * STRIDE
    }

  return (falls.length - 1) * STRIDE
}

/** The lines down the strand the birds may use, west to east along the shore. */
function findLines (ground: Ground, { landing }: Path, pier: Pier, yair: Yair): Line[] {
  const [ dx, dz ]    = landing.seaward
  const [ lx, lz ]    = pier.lee
  const lines: Line[] = []
  const samples       = Math.round(LENGTH / STRIDE) + 1
  const low           = ground.waterLevel - RANGE

  for (let aside = LINES.from; aside <= LINES.to; aside += LINES.apart) {
    if (Math.abs(aside) < WAY_IN)
      continue

    // Down from inland to the top of the beach.
    let x     = landing.x + lx * aside - dx * LINES.inland
    let z     = landing.z + lz * aside - dz * LINES.inland
    let found = false

    for (let step = 0; step < 160 && !found; step += 1) {
      found = ground.heightAt(x, z) < ground.waterLevel + LINES.top

      if (!found) {
        x += dx * 0.25
        z += dz * 0.25
      }
    }

    if (!found || ground.heightAt(x - dx, z - dz) < ground.waterLevel)
      continue

    const land = Float32Array.from({ length: samples }, (_, index) => ground.heightAt(x + dx * index * STRIDE, z + dz * index * STRIDE))
    const dry  = land.findIndex(height => height < low)
    const far  = dry < 0 ? LENGTH : dry * STRIDE

    // Clear of the pier and what stands by it, all the way down.
    let clear = Infinity

    for (let along = CLEAR_FROM; along <= far; along += 1)
      clear = Math.min(clear, pier.distanceTo(x + dx * along, z + dz * along))

    // And of the yair's wall, from the top of the beach to the bottom of the ebb.
    let walled = Infinity

    for (let along = 0; along <= far; along += 0.5)
      walled = Math.min(walled, yair.distanceTo(x + dx * along, z + dz * along))

    if (far >= BARED && clear > OFF && walled > OFF_WALL)
      lines.push({ x, z, dx, dz, falls: fallAlong(land) })
  }

  return lines
}

/**
 * `land` is the height of what a bird's feet are on, where the land is drawn
 * coarser than it is (`world.grid`): the land's own function, if not said.
 */
export function createWaders (ground: Ground, path: Path, { pier, yair }: Fishing, wind: readonly [number, number], seed: number, tier: QualityTier, land: (x: number, z: number) => number = ground.heightAt): Waders {
  // The stream was picked by trying, as the gulls' was: when the yair took the lines across the burn's mouth, the first
  // put a bird at roost against a net pole.
  const rng   = createSeededRng(seed).fork('waders:c')
  const lines = findLines(ground, path, pier, yair)
  const high  = ground.waterLevel

  // A bird at roost stands head to wind; one feeding looks along the shore.
  const upwind     = Math.atan2(wind[1], -wind[0])
  const [ sx, sz ] = pier.lee
  const along      = Math.atan2(-sz, sx)

  // Each party has a line of its own to gather about, spread along the shore.
  const middles = Array.from({ length: PARTIES }, (_, party) => Math.floor((party + rng.range(0.2, 0.8)) / PARTIES * lines.length))

  const birds = lines.length === 0
    ? []
    : Array.from({ length: WADERS[tier] }, (_, index): Wader => ({
      line:  Math.min(lines.length - 1, Math.max(0, middles[index % PARTIES]! + Math.round(rng.range(-STRAY, STRAY)))),
      back:  rng.next() ** 1.8,
      aside: rng.range(-0.38, 0.38),
      phase: rng.range(0, Math.PI * 2),
      pecks: rng.range(0.55, 1.1),
      way:   rng.next() < 0.5 ? -1 : 1,
      size:  rng.range(0.85, 1.15),
    }))

  return {
    birds,

    at (bird, time, level, out) {
      const line      = lines[bird.line]!
      const { phase } = bird

      // Given up, 0 to 1: the sea has the strand, and there is nothing to feed on.
      const roost = smoothstep(high - ROOST[0], high - ROOST[1], level)
      const busy  = 1 - roost

      // After the wash and back, a little way, each on its own count.
      const chase = CHASE * Math.sin(time * 0.61 + phase) * Math.sin(time * 0.23 + phase * 2.3)
      const back  = BACK[0] + (BACK[1] - BACK[0]) * bird.back
      const far   = Math.max(0, edgeAlong(line.falls, level) - back * (1 - 0.6 * roost) - chase * busy)
      const stray = bird.aside * (1 + 2 * roost) + WANDER * Math.sin(time * 0.17 + phase * 1.7) * busy

      out.x = line.x + line.dx * far - line.dz * stray
      out.z = line.z + line.dz * far + line.dx * stray
      out.y = Math.max(land(out.x, out.z), level - WADE)

      // Along the shore one way or the other, looking about; head to wind at roost.
      const feeding = along + (bird.way > 0 ? 0 : Math.PI) + 1.1 * Math.sin(time * 0.13 + phase * 3.1) + 0.5 * Math.sin(time * 0.41 + phase)

      out.yaw  = feeding + Math.atan2(Math.sin(upwind - feeding), Math.cos(upwind - feeding)) * roost
      out.peck = smoothstep(0.35, 0.9, Math.sin(time * bird.pecks * Math.PI * 2 + phase * 5) * Math.sin(time * 0.29 + phase * 1.3)) * busy

      return out
    },
  }
}

// perf: trivial — at build some sixty lines of fifty heights each. A step
// is, for each bird, one walk down its line's fifty numbers, ten sines and
// one question to the land.
