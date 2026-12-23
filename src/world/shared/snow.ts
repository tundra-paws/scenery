// src/world/shared/snow.ts
import * as THREE from 'three'
import { mix, mx_noise_float, normalWorldGeometry, positionWorld, smoothstep, uniform } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { QualityTier } from 'threejs-scenes'

import { elevationAt } from './daylight.ts'
import { HIGH_WATER } from './ground.ts'
import { heldFloat } from './nodes.ts'
import type { Held } from './nodes.ts'
import { PALETTE } from './palette.ts'
import { snowpack } from './snowpack.ts'
import type { Snowpack } from './snowpack.ts'
import { inWorld } from './surface.ts'

/**
 * How far down the hill the snow lasts once the low ground has thawed, as a
 * height over high water, and where the line stands when the last of it has
 * gone: over the summit. The mill, the highest roof, is in what lasts, and
 * the brae above the fold; the house, the kiln and everything by the shore
 * are a roof's height under it.
 */
export const SNOW_LINE = 14.2
export const SNOW_GONE = 31

/**
 * The big snow: where the line stands on a whole fall. A hem's depth under
 * the tide's mark, so all of the island is whole in it, the strand's top
 * and the pier's deck: only the salt stops it (`SALT`).
 */
export const SNOW_FOOT = -4

/** How far above its line the snow is still thin: the ground shows through it in a ragged hem. */
const HEM = 3.4

/**
 * How it comes and goes: how many seconds of a shower's full fall whiten
 * the top down to the line (to two thirds), and how many seconds it keeps
 * two thirds of itself once the shower is gone. Twice as long as the land
 * stays wet: the rain is off the stones before the white is off the hill.
 */
const FALL = 9
const THAW = 130

/** How far back the hill remembers a fall, in seconds, and how finely. */
const MEMORY = THAW * 4
const TICK   = 2

/**
 * The low ground's own clock. A fall whitens it in this many seconds of a
 * shower's full fall (to two thirds), and no night takes it: it is the
 * sun that does, from none of its strength at the first of these heights
 * in degrees to all of it at the second, and at all of it the whole fall is
 * off the low ground in `MELTS` seconds, from the shore up; and none of it
 * while a shower is over the island, whose cloud has the sun. So what the
 * afternoon's squall lays is there till the morning is well up, and is
 * gone by noon to the line that lasts.
 */
const LAYS  = 7
const MELTS = 62
const SUN   = [ 16, 34 ] as const

/**
 * The drifts' clock (`shared/drifts.ts`): the wind is this many seconds of
 * a full fall heaping them (to two thirds), and the sun at all its
 * strength this many taking them. Packed snow goes slowly: the wedges
 * behind the dykes are white on green ground through the afternoon, and
 * small by the time the next shower comes.
 */
const HEAPS      = 10
const DRIFT_GOES = 270

/**
 * The height over high water between which the salt keeps it off: the
 * tide takes it from the strand twice a day, and the spray from what
 * stands at the water's edge.
 */
const SALT = [ 0.3, 0.75 ] as const

/** How ragged the line is: the pitch of its wander along the hill, and how far up and down it goes. */
const WANDER       = 0.085
const WANDER_REACH = 2.6

/** How level a face must be for snow to lie on it, from none to all of it: off a wall, on a cope. */
const LIES = [ 0.52, 0.8 ] as const

/**
 * How ragged its edge is on a face that is barely level enough: the pitch
 * of the patches it clings in, and how much they add to or take from how
 * level the face is. So a facet is not all white or all bare: the snow
 * breaks up across it.
 */
const CLING       = 3.4
const CLING_REACH = 0.07

/** How much of the sea's white the snow is: a little under it, so a lit drift is not a hole in the picture. */
const WHITE = 0.9

/** What the snow asks of the weather: how hard it is falling on the island at a time. */
interface Falls {
  rainAt (time: number): number
}

/** Where the snow lies: the way the wind goes over it, which carves it, and the tier, for how fine its crust is drawn. */
interface Lie {
  lee:  readonly [number, number]
  tier: QualityTier
}

/**
 * The snow: what the showers leave, on the high ground and, in the hard
 * cold, all the way down to the tide's mark.
 *
 * Each shower that crosses the island lays it to the shore. On the low
 * ground it lies through the night and the sun takes it in the morning,
 * from the foot up, as far as the line that lasts on the high ground; that
 * one thaws by the hour, a little, until the next fall. One signal, like
 * the wet: the land, everything that stands on it and the far tops read
 * it, and nothing in it but the time, the showers and the sun's height.
 */
export interface Snow {

  /** How much of a fresh fall lies on the high ground, 0 none to 1 all of it: written each step. */
  readonly lying: Held<number>

  /** How much of a fall still lies on the low ground, 0 thawed up to the line that lasts, 1 down to the shore: written each step. */
  readonly low: Held<number>

  /** How much of the drifts in the lee of the walls is left, 0 none to 1 as deep as they come: written each step. */
  readonly drifted: Held<number>

  /** What a shader reads. */
  readonly nodes: SnowNodes

  /** How much of a fresh fall lies on the high ground at `time` seconds. */
  lyingAt (time: number): number

  /** How much of a fall still lies on the low ground at `time`. */
  lowAt (time: number): number

  /** How much of the drifts is left at `time`. */
  driftedAt (time: number): number

  /** The height over high water the snow lies down to at `time`. */
  lineAt (time: number): number

  /** How much snow lies at a height over high water at `time`, on level ground: 0 none, 1 covered. */
  coverAt (height: number, time: number): number

  /** Put the snow where it is at `time`. */
  step (time: number): void
}

export interface SnowNodes {

  /** The snow's colour. */
  white: Node<'vec3'>

  /** The height over high water it lies down to now. */
  line: Node<'float'>

  /** How much lies at a height over high water, which the caller has made ragged: thin at the line, whole a little over it. */
  deep (height: Node<'float'>): Node<'float'>

  /** How ragged the line is at a place: so much to add to its height. */
  wander (at: Node<'vec2'>): Node<'float'>

  /** How much lies at the height of the fragment being drawn, whichever way it faces: for what holds snow its own way (a bush's crown, a blade). */
  over: Node<'float'>

  /** How much lies on the fragment being drawn: by its height, and by how level its facet is, raggedly. */
  lies: Node<'float'>

  /** What it is as a surface, wherever it lies (`shared/snowpack.ts`): dunes, ridges the wind cut, crystals. */
  pack: Snowpack

  /** The way the wind that laid it went, on the ground: what faces the other way was driven at. */
  lee: readonly [number, number]
}

/** The line for so much of a fall on the high ground, and so much of one left on the low. */
function lineOf (lying: number, low: number): number {
  const lasts = SNOW_GONE - (SNOW_GONE - SNOW_LINE) * lying

  return lasts + (SNOW_FOOT - lasts) * low
}

/** How much of its strength the sun thaws the low ground with at a height in degrees. */
function thawFor (elevation: number): number {
  const part = Math.min(Math.max((elevation - SUN[0]) / (SUN[1] - SUN[0]), 0), 1)

  return part * part * (3 - 2 * part)
}

export function createSnow (weather: Falls, { lee, tier }: Lie = { lee: [ 1, 0 ], tier: 'desktop' }): Snow {
  const lying   = { value: 0 }
  const low     = { value: 0 }
  const drifted = { value: 0 }
  const line    = { value: SNOW_GONE }

  const lyingAt = (time: number): number => {
    let fallen = 0

    for (let ago = 0; ago < MEMORY; ago += TICK)
      fallen += weather.rainAt(time - ago) * Math.exp(-ago / THAW) * TICK

    return 1 - Math.exp(-fallen / FALL)
  }

  // What the sun takes has no kernel to add up: it goes at a steady pace,
  // to nothing. So it is walked forward from as far back as the hill
  // remembers, on the clock's own ticks: a fall whole or a thaw done since
  // then has forgotten where it started, and the answer is the time's
  // alone. `lays` is how fast a fall brings it, `goes` how fast the sun
  // takes it.
  const laidAt = (time: number, lays: number, goes: number): number => {
    let lies = 0

    for (let from = Math.floor((time - MEMORY) / TICK) * TICK; from < time; from += TICK) {
      const span  = Math.min(TICK, time - from)
      const at    = from + span / 2
      const falls = weather.rainAt(at)

      lies += (1 - lies) * (1 - Math.exp(-falls * span / lays))
      lies  = Math.max(0, lies - thawFor(elevationAt(at)) * (1 - falls) * span / goes)
    }

    return lies
  }

  const lowAt     = (time: number): number => laidAt(time, LAYS, MELTS)
  const driftedAt = (time: number): number => laidAt(time, HEAPS, DRIFT_GOES)

  const lineAt = (time: number): number => lineOf(lyingAt(time), lowAt(time))

  const level = heldFloat(line)

  const deep   = (height: Node<'float'>): Node<'float'> => smoothstep(level, level.add(HEM), height)
  const wander = (at: Node<'vec2'>): Node<'float'> => mx_noise_float(at.mul(WANDER)).mul(WANDER_REACH)
  const high   = positionWorld.y.sub(HIGH_WATER)
  const over   = deep(high.add(wander(positionWorld.xz))).mul(smoothstep(SALT[0], SALT[1], high))
  const flat   = normalWorldGeometry.y.add(mx_noise_float(positionWorld.mul(CLING)).mul(CLING_REACH))

  return {
    lying,
    low,
    drifted,

    nodes: {
      white: uniform(new THREE.Color(PALETTE.foam).multiplyScalar(WHITE)) as unknown as Node<'vec3'>,
      line:  level,
      deep,
      wander,
      over,
      lies:  over.mul(smoothstep(LIES[0], LIES[1], flat)),
      pack:  snowpack(inWorld(tier), lee),
      lee,
    },

    lyingAt,
    lowAt,
    driftedAt,
    lineAt,

    coverAt (height, time) {
      const over = Math.min(Math.max((height - lineAt(time)) / HEM, 0), 1)

      return over * over * (3 - 2 * over)
    },

    step (time) {
      lying.value   = lyingAt(time)
      low.value     = lowAt(time)
      drifted.value = driftedAt(time)
      line.value    = lineOf(lying.value, low.value)
    },
  }
}

/** A colour with the snow laid over it: `cover` of it, toned as a pack is (wind-packed crests, powder) unless it is only a dusting. */
export function snowed (colour: Node<'vec3'>, snow: SnowNodes, cover: Node<'float'>, packed = true): Node<'vec3'> {
  return mix(colour, packed ? snow.pack.colour(snow.white) : snow.white, cover)
}

// perf: cheap on the GPU — one uniform, and two noises a fragment of what
// can be snowed on (its line, its ragged edge), and the pack's own. On the CPU a step adds up 260 moments of the showers'
// fall, three times: once for the high ground and, with the sun's height at
// each, once for the low and once for the drifts. A few thousand
// multiplies, as the wet does.
