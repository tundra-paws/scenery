// src/world/shared/snow.ts
import * as THREE from 'three'
import { mix, mx_noise_float, normalWorldGeometry, positionWorld, smoothstep, uniform } from 'three/tsl'
import type { Node } from 'three/webgpu'

import { HIGH_WATER } from './ground.ts'
import { heldFloat } from './nodes.ts'
import type { Held } from './nodes.ts'
import { PALETTE } from './palette.ts'

/**
 * How far down the hill a fresh fall lies, as a height over high water, and
 * where the line stands when the last of it has gone: over the summit. The
 * mill, the highest roof, is in it, and the brae above the fold; the house,
 * the kiln and everything by the shore are a roof's height under it.
 */
export const SNOW_LINE = 14.2
export const SNOW_GONE = 31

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

/** How ragged the line is: the pitch of its wander along the hill, and how far up and down it goes. */
const WANDER       = 0.085
const WANDER_REACH = 2.6

/** How level a face must be for snow to lie on it, from none to all of it: off a wall, on a cope. */
const LIES = [ 0.52, 0.8 ] as const

/** How much of the sea's white the snow is: a little under it, so a lit drift is not a hole in the picture. */
const WHITE = 0.9

/** What the snow asks of the weather: how hard it is falling on the island at a time. */
interface Falls {
  rainAt (time: number): number
}

/**
 * The first snow: what the showers leave on the high ground.
 *
 * The same shower that wets the landing whitens the top. Each one that
 * crosses the island lays it down to the line; between them it thaws from
 * the foot up, so the line climbs the hill until the next. One signal, like
 * the wet: the land, every stone on it and the far tops read it, and
 * nothing in it but the time and the showers.
 */
export interface Snow {

  /** How much of a fresh fall lies, 0 none to 1 all of it: written each step. */
  readonly lying: Held<number>

  /** What a shader reads. */
  readonly nodes: SnowNodes

  /** How much of a fresh fall lies at `time` seconds. */
  lyingAt (time: number): number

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

  /** How much lies on the fragment being drawn: by its height, and by how level its facet is. */
  lies: Node<'float'>
}

/** The line for so much of a fall. */
function lineOf (lying: number): number {
  return SNOW_GONE - (SNOW_GONE - SNOW_LINE) * lying
}

export function createSnow (weather: Falls): Snow {
  const lying = { value: 0 }
  const line  = { value: SNOW_GONE }

  const lyingAt = (time: number): number => {
    let fallen = 0

    for (let ago = 0; ago < MEMORY; ago += TICK)
      fallen += weather.rainAt(time - ago) * Math.exp(-ago / THAW) * TICK

    return 1 - Math.exp(-fallen / FALL)
  }

  const level = heldFloat(line)

  const deep   = (height: Node<'float'>): Node<'float'> => smoothstep(level, level.add(HEM), height)
  const wander = (at: Node<'vec2'>): Node<'float'> => mx_noise_float(at.mul(WANDER)).mul(WANDER_REACH)
  const over   = deep(positionWorld.y.sub(HIGH_WATER).add(wander(positionWorld.xz)))

  return {
    lying,

    nodes: {
      white: uniform(new THREE.Color(PALETTE.foam).multiplyScalar(WHITE)) as unknown as Node<'vec3'>,
      line:  level,
      deep,
      wander,
      over,
      lies:  over.mul(smoothstep(LIES[0], LIES[1], normalWorldGeometry.y)),
    },

    lyingAt,

    lineAt (time) {
      return lineOf(lyingAt(time))
    },

    coverAt (height, time) {
      const over = Math.min(Math.max((height - lineOf(lyingAt(time))) / HEM, 0), 1)

      return over * over * (3 - 2 * over)
    },

    step (time) {
      lying.value = lyingAt(time)
      line.value  = lineOf(lying.value)
    },
  }
}

/** A colour with the snow laid over it: `cover` of it. */
export function snowed (colour: Node<'vec3'>, snow: SnowNodes, cover: Node<'float'>): Node<'vec3'> {
  return mix(colour, snow.white, cover)
}

// perf: trivial on the GPU — one uniform, and one noise a fragment of what
// can be snowed on. On the CPU a step adds up 340 moments of the showers'
// fall: a few thousand multiplies, as the wet does.
