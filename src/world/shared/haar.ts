// src/world/shared/haar.ts
import * as THREE from 'three'
import type { QualityTier, SeededRng } from 'threejs-scenes'

import { heading } from './beyond.ts'
import { elevationAt, hourAt } from './daylight.ts'
import type { Ground } from './ground.ts'


/**
 * The haar: banks of sea fog lying on the water off the island.
 *
 * Each is typed in as a bearing from the island's middle (from -z toward +x,
 * as `REACHES` in `shared/beyond.ts` are), how far out along it its middle
 * lies, how long it is along the water and how tall it stands when it is
 * thickest. `sound` lies across the foot of the headland, on the left of
 * `hero` at second ten (a test), in front of the stacks; `firth` behind it
 * under the mountain coast; `north` in front of the holm for the summit;
 * `east` and `south` out in the open sea, where the moon and the sunrise
 * are looked at; `west` across the sun's road at the end of the day. Every
 * one is clear of every camera the tour has (a test).
 */
export const BANKS: readonly Bank[] = [
  { name: 'sound', bearing: -102, distance: 310, length: 320, height: 60 },
  { name: 'firth', bearing: -64, distance: 340, length: 300, height: 36 },
  { name: 'north', bearing: 6, distance: 330, length: 280, height: 30 },
  { name: 'east', bearing: 72, distance: 310, length: 240, height: 26 },
  { name: 'south', bearing: 150, distance: 340, length: 320, height: 32 },
  { name: 'west', bearing: -142, distance: 300, length: 220, height: 26 },
]

/** World units of bank a puff covers along it: they overlap by half, so the top rolls and never parts. */
const SPACING = 15

/** A puff's girth, as a share of its bank's height, at the bank's middle and at its ends. */
const GIRTH = [ 1.25, 0.6 ] as const

/** How far a puff may lie off its bank's line, toward the island or away. */
const SCATTER = 14

/** How much of a puff's height is under the water when the bank is at its thickest: the bank stands in the sea. */
export const SUNK = 0.3

/** Whether a tier draws every roll along a bank's top: a phone keeps the body and every other roll. */
const EVERY_ROLL: Record<QualityTier, boolean> = { mobile: false, desktop: true, highEnd: true }

/**
 * The low ground round the bay, where the haar comes in over the land in the
 * night: the strand, the burn's mouth, the landing and the field's foot. A
 * square on the ground, and in it whatever lies under `LOW` over high water
 * and not deeper than `SHALLOW` under it.
 */
export const LOW_GROUND = { x: [ 6, 104 ], z: [ 50, 126 ]} as const

const LOW     = 4.5
const SHALLOW = 2.5

/** How far apart the mist's puffs are laid, by tier: a phone's are fewer and wider. */
const MIST_SPACING: Record<QualityTier, number> = { mobile: 11, desktop: 8, highEnd: 8 }

/** How tall the mist stands over the ground it lies on, at its thickest: low, a sheet and not a wall. */
const MIST_HALF = [ 1.1, 1.9 ] as const

/**
 * How thick the haar is over the day, as a share of its banks' height, by
 * the sun's height in degrees. It gathers as the sun goes down, lies
 * thickest through the night and in the first light, and burns off through
 * the morning to a few low lines by noon.
 */
const THINNEST = 0.2
const EVENING  = { from: 36, to: -6 } as const
const MORNING  = { from: 3, to: 24 } as const

/**
 * The mist over the low ground keeps shorter hours: it comes in once the sun
 * is this far down in the evening, is all in by the second, and burns off
 * between these two heights of the morning sun.
 */
const MIST_IN  = [ -2, -9 ] as const
const MIST_OFF = [ 1, 9 ] as const

/** How far a bank creeps along the water and back, either way, and the seconds it takes. */
export const CREEP = 12
export const CREEP_TIME = 140

/** One bank of fog, as it is typed in. */
export interface Bank {
  name:     string
  bearing:  number
  distance: number
  length:   number
  height:   number
}

/** One lump of fog: where its middle is, and how it is drawn out: its half-height is `scale[1]`. */
export interface HaarPuff {
  x:     number
  y:     number
  z:     number
  scale: [number, number, number]

  /** Turned about the vertical, so no two show the same facets. */
  turn: number

  /** Where in its slow swell this puff is (0 to 2 pi), and its bank's place in its creep along the water. */
  phase: number
  creep: number

  /** Along its bank, as a unit `[x, z]`: the way the bank creeps. Nothing for the mist over the land, which does not. */
  along: [number, number]

  /** The bank it is part of, or `low` for the mist on the land. */
  bank: string

  /** Mist on the low ground, which grows and dwindles about its middle, not a bank on the sea, which sinks into it. */
  low: boolean
}

/** Where a bank lies: its middle, its line along the water, and the way out to sea from it. */
interface Line {
  middle: [number, number]
  along:  [number, number]
  out:    [number, number]
}

/** Where a bank lies on the water. */
function lineOf (bank: Bank): Line {
  const [ ox, oz ] = heading(bank.bearing)

  return {
    middle: [ ox * bank.distance, oz * bank.distance ],
    along:  [ -oz, ox ],
    out:    [ ox, oz ],
  }
}

/**
 * Every puff of every bank, from one stream.
 *
 * A bank is two rows: a long low one that is its body on the water, and over
 * it a shorter row of rolls, biggest at the middle, that gives it a top. A
 * phone keeps the whole body and fewer rolls: the bank is the same shape,
 * coarser along its top.
 */
export function layOutHaar (rng: SeededRng, tier: QualityTier): HaarPuff[] {
  const puffs: HaarPuff[] = []

  for (const bank of BANKS) {
    const { middle, along, out } = lineOf(bank)
    const count                  = Math.round(bank.length / SPACING)
    const creep                  = rng.range(0, Math.PI * 2)

    for (let index = 0; index < count; index += 1) {
      const place   = index / (count - 1) - 0.5 + rng.range(-0.02, 0.02)
      const profile = Math.cos(place * Math.PI)
      const girth   = THREE.MathUtils.lerp(GIRTH[1], GIRTH[0], profile) * bank.height * rng.range(0.85, 1.15)
      const tall    = bank.height * (0.5 + 0.5 * profile) * rng.range(0.85, 1.05)
      const aside   = rng.range(-SCATTER, SCATTER)
      const upper   = index % 2 === 1
      const kept    = !upper || index % 4 === 1 || EVERY_ROLL[tier]
      const flip    = rng.range(0, 1) < 0.5 ? Math.PI : 0
      const phase   = rng.range(0, Math.PI * 2)

      if (!kept)
        continue

      // The rolls ride a little behind the body's line, so the top is seen
      // over the front and the bank has depth. A puff's middle is lifted so
      // `SUNK` of it is under the water: what shows is `top` high.
      const back = upper ? SCATTER * 0.6 : 0
      const x    = middle[0] + along[0] * place * bank.length + out[0] * (aside + back)
      const z    = middle[1] + along[1] * place * bank.length + out[1] * (aside + back)
      const top  = upper ? tall : tall * 0.62
      const high = top / (2 - 2 * SUNK)
      const wide = upper ? girth * 0.8 : girth * 1.3

      puffs.push({
        x,
        y:     high * (1 - 2 * SUNK),
        z,
        scale: [ wide, high, wide * rng.range(0.55, 0.75) ],
        turn:  Math.atan2(-along[1], along[0]) + rng.range(-0.25, 0.25) + flip,
        phase,
        creep,
        along,
        bank:  bank.name,
        low:   false,
      })
    }
  }

  return puffs
}

/**
 * The mist over the low ground round the bay: flat puffs on a jittered
 * lattice, wherever the land under one is low enough, over the strand and
 * the shallows as well as the grass. Its middle stands a little over the
 * ground, so it lies on it.
 */
export function layOutMist (ground: Ground, rng: SeededRng, tier: QualityTier): HaarPuff[] {
  const puffs: HaarPuff[] = []
  const step              = MIST_SPACING[tier]

  for (let x = LOW_GROUND.x[0]; x <= LOW_GROUND.x[1]; x += step)
    for (let z = LOW_GROUND.z[0]; z <= LOW_GROUND.z[1]; z += step) {
      const px     = x + rng.range(-0.4, 0.4) * step
      const pz     = z + rng.range(-0.4, 0.4) * step
      const wide   = step * rng.range(0.9, 1.35)
      const half   = rng.range(...MIST_HALF)
      const turn   = rng.range(0, Math.PI * 2)
      const phase  = rng.range(0, Math.PI * 2)
      const height = ground.heightAt(px, pz)

      if (height > ground.waterLevel + LOW || height < ground.waterLevel - SHALLOW)
        continue

      puffs.push({
        x:     px,
        y:     Math.max(height, ground.waterLevel) + half * 0.3,
        z:     pz,
        scale: [ wide, half, wide * rng.range(0.7, 1) ],
        turn,
        phase,
        creep: 0,
        along: [ 0, 0 ],
        bank:  'low',
        low:   true,
      })
    }

  return puffs
}

/**
 * How thick the haar is at `time` seconds, as a share of every bank's full
 * height: gathering in the evening, deepest in the night and the dawn,
 * burnt off to low lines by noon.
 */
export function haarAt (time: number): number {
  const elevation = elevationAt(time)
  const hour      = hourAt(time)
  const morning   = Math.sin(hour) < 0

  if (morning)
    return THREE.MathUtils.lerp(1, THINNEST, THREE.MathUtils.smoothstep(elevation, MORNING.from, MORNING.to))

  return THREE.MathUtils.lerp(THINNEST, 1, THREE.MathUtils.smoothstep(-elevation, -EVENING.from, -EVENING.to))
}

/** How much of the mist over the low ground is in at `time` seconds: none by day, all of it through the night, gone by the morning. */
export function mistAt (time: number): number {
  const elevation = elevationAt(time)

  if (Math.sin(hourAt(time)) < 0)
    return 1 - THREE.MathUtils.smoothstep(elevation, ...MIST_OFF)

  return THREE.MathUtils.smoothstep(-elevation, -MIST_IN[0], -MIST_IN[1])
}

/**
 * How far a point is from the nearest puff, in that puff's own radii (under
 * 1 is inside it), with the banks at `sea` of their height and crept as far
 * toward the point as they go, and the mist at `mist` of its size.
 */
export function insideHaar (puffs: readonly HaarPuff[], [ x, y, z ]: readonly [number, number, number], sea: number, mist: number): number {
  let nearest = Infinity

  for (const puff of puffs) {
    const grown = puff.low ? mist : 1
    const reach = Math.max(puff.scale[0], puff.scale[2]) * grown + (puff.low ? 0 : CREEP)
    const tall  = puff.scale[1] * (puff.low ? mist : sea)
    const lift  = puff.low ? puff.y : puff.y * sea

    if (reach > 0 && tall > 0)
      nearest = Math.min(nearest, Math.hypot((x - puff.x) / reach, (y - lift) / tall, (z - puff.z) / reach))
  }

  return nearest
}

// perf: trivial — a few hundred draws from the stream, once, at build.
