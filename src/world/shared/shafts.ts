// src/world/shared/shafts.ts
import type { SeededRng } from 'threejs-scenes'

import type { Ground } from './ground.ts'

/**
 * The lowest the light is taken to come from, in degrees, for the shadow
 * the land throws into the air: under this it would have no end.
 */
export const LOWEST = 3

/** Degrees the body climbs, from under the horizon, over which its shafts come to their full strength. */
export const RISING = [ -3, 3 ] as const

/**
 * The square the land's shadow is kept on: so many times the land's own, so
 * the shadow of the summit under the lowest light still ends inside it, and
 * so many cells a side.
 */
export const WIDER = 3.2
export const CELLS = 128

/** How far round from the light the rays are kept, in degrees: past this the lit air gives nothing back toward the eye. */
export const CAP = 80

/** How much of a cloud there must be over a line of sight before it stands in the light's way, and by how much it does in full. */
export const CLOUDED = [ 0.1, 0.46 ] as const

/** How many rings' worth what stands before the light itself counts for in every bearing's mean. */
const HEART = 3

/**
 * The high cloud's bars as the light finds them: how long one is along the
 * wind aloft and how far apart two are across it, in world units on their
 * layer; how many of each before the picture repeats; and the values of its
 * noise between which a bar comes in.
 */
const VEIL_STREAK = 1100
const VEIL_BAR    = 420
const VEIL_CELLS  = [ 32, 64 ] as const
const VEIL_BANDS  = [ 0.5, 0.68 ] as const

/** The high cloud's bars, as something to ask. */
export interface Veil {

  /** How much of a bar is over a place on their layer, 0 to 1, before the wind aloft has moved it. */
  at (x: number, z: number): number
}

/** A direction, as a unit vector. */
export interface Toward {
  x: number
  y: number
  z: number
}

/**
 * The land's shadow in the air, as a picture from above: over every cell of
 * a square, the height under which the land stands between the air and the
 * light.
 */
export interface Ceiling {

  /** Cells a side, and the edge of the square in world units, centred on the origin. */
  readonly cells: number
  readonly span:  number

  /** The height the picture's brightest value stands for: over all the land. */
  readonly top: number

  /** The shadow's ceiling over each cell, in world units: rows from -z to +z, columns from -x to +x. */
  readonly heights: Float32Array

  /** The same as bytes, 0 at the sea and 255 at `top`: what a shader reads. */
  readonly bytes: Uint8Array<ArrayBuffer>

  /** Lay the shadow of a light from `toward`. */
  cast (toward: Toward): void

  /** The ceiling at a place, between cells: what a shader's lookup gives. */
  at (x: number, z: number): number
}

/**
 * The rays: what stands in the light's way toward every direction round it,
 * as a picture a shader reads. A column is a bearing round the light (from
 * level on one side, over the top, and round), a row a ring so many degrees
 * out from it, and in each how much of the light is lost that way, 0 to 255.
 *
 * A shadow in the air runs along the light's own ray, so to the eye it
 * points at the sun, and whatever stands beside the sun on the sky (a
 * cloud, a bar of the high cloud) darkens the air on the line from the sun
 * through it and on outward. So a ring is not what stands that far out but
 * the mean of everything between the sun and there: a cloud near the sun
 * throws a long lane that fills in slowly beyond it, and the gaps between
 * two are the shafts.
 */
export interface Rays {

  /** Bearings round the light, and rings out from it to `CAP` degrees. */
  readonly rounds:  number
  readonly reaches: number

  /** A row a ring, from the light outward; a column a bearing, from -pi round to pi. */
  readonly bytes: Uint8Array<ArrayBuffer>

  /**
   * Read the rays round a light toward `centre`: `lostToward` is how much
   * of the light something that way on the sky takes, 0 to 1.
   */
  lay (lostToward: (x: number, y: number, z: number) => number, centre: Toward): void

  /** What is lost at a bearing (radians, 0 level, pi / 2 straight over the light) and so many degrees out: the nearest cell. */
  at (bearing: number, out: number): number
}

/** The light's rise for each unit of ground toward it, never under what `LOWEST` degrees gives. */
export function riseOf (toward: Toward): number {
  const flat = Math.hypot(toward.x, toward.z)

  return Math.max(toward.y / Math.max(flat, 1e-6), Math.tan(LOWEST * Math.PI / 180))
}

/**
 * How strong the shafts of a body `elevation` degrees up are, 0 to 1:
 * nothing until it is nearly at the horizon, all of it a little over.
 */
export function risen (elevation: number): number {
  const part = Math.min(Math.max((elevation - RISING[0]) / (RISING[1] - RISING[0]), 0), 1)

  return part * part * (3 - 2 * part)
}

/**
 * The land's shadow in the air (`Ceiling`), for the land `ground` at sea
 * level `sea`.
 *
 * One sweep across the square from the side the light is on: a cell's
 * ceiling is its own land, or the ceiling one cell nearer the light, lower
 * by what the light's ray falls on the way, whichever is higher. The cell
 * nearer the light falls between two of the row before, so the edge of a
 * shadow softens as it runs: the air's shadows are soft.
 */
export function createCeiling (ground: Ground, sea: number, cells: number = CELLS, wider: number = WIDER): Ceiling {
  const span    = ground.size * wider
  const cell    = span / cells
  const half    = span / 2
  const land    = new Float32Array(cells * cells)
  const heights = new Float32Array(cells * cells)
  const bytes   = new Uint8Array(cells * cells)
  const edge    = ground.size / 2

  let top = sea + 1

  for (let row = 0; row < cells; row += 1)
    for (let column = 0; column < cells; column += 1) {
      const x      = (column + 0.5) * cell - half
      const z      = (row + 0.5) * cell - half
      const inside = Math.abs(x) < edge && Math.abs(z) < edge
      const height = inside ? Math.max(ground.heightAt(x, z), sea) : sea

      land[row * cells + column] = height
      top                        = Math.max(top, height + 1)
    }

  /** The ceiling at a whole step along the sweep and a place between cells across it. */
  function before (along: number, across: number, byColumn: boolean): number {
    if (along < 0 || along >= cells)
      return -Infinity

    const low  = Math.floor(across)
    const part = across - low
    const a    = Math.min(Math.max(low, 0), cells - 1)
    const b    = Math.min(Math.max(low + 1, 0), cells - 1)

    return byColumn
      ? heights[a * cells + along]! * (1 - part) + heights[b * cells + along]! * part
      : heights[along * cells + a]! * (1 - part) + heights[along * cells + b]! * part
  }

  return {
    cells,
    span,
    top,
    heights,
    bytes,

    cast (toward) {
      const flat     = Math.max(Math.hypot(toward.x, toward.z), 1e-6)
      const x        = toward.x / flat
      const z        = toward.z / flat
      const byColumn = Math.abs(x) >= Math.abs(z)
      const major    = byColumn ? x : z
      const minor    = byColumn ? z : x
      const step     = Math.sign(major) || 1
      const lean     = minor / Math.abs(major)
      const fall     = riseOf(toward) * cell * Math.hypot(1, lean)

      // From the side the light is on, a row at a time, away from it.
      for (let count = 0; count < cells; count += 1) {
        const along = step > 0 ? cells - 1 - count : count

        for (let across = 0; across < cells; across += 1) {
          const index  = byColumn ? across * cells + along : along * cells + across
          const shadow = Math.max(land[index]!, before(along + step, across + lean, byColumn) - fall)

          heights[index] = shadow
          bytes[index]   = Math.round(255 * Math.min(Math.max((shadow - sea) / (top - sea), 0), 1))
        }
      }
    },

    at (x, z) {
      const u      = Math.min(Math.max((x + half) / cell - 0.5, 0), cells - 1)
      const v      = Math.min(Math.max((z + half) / cell - 0.5, 0), cells - 1)
      const column = Math.min(Math.floor(u), cells - 2)
      const row    = Math.min(Math.floor(v), cells - 2)
      const across = u - column
      const down   = v - row
      const near   = heights[row * cells + column]! * (1 - across) + heights[row * cells + column + 1]! * across
      const far    = heights[(row + 1) * cells + column]! * (1 - across) + heights[(row + 1) * cells + column + 1]! * across

      return near * (1 - down) + far * down
    },
  }
}

/** A number from 0 to 1 eased at both ends. */
function ease (part: number): number {
  return part * part * (3 - 2 * part)
}

/** A remainder that is never negative. */
function wrap (value: number, span: number): number {
  return (value % span + span) % span
}

/**
 * How much of the light the low clouds take over a place on their plane, as
 * a function: `picture` is their shadow's own (`bakeCloudShadow`: `side`
 * texels across a square of `span` that repeats), and the place is in the
 * picture's frame, the wind's drift already taken off.
 */
export function cloudShade (picture: Uint8Array, side: number, span: number): (x: number, z: number) => number {
  const texel = side / span
  const shade = Float32Array.from({ length: 256 }, (_, value) => ease(Math.min(Math.max((value / 255 - CLOUDED[0]) / (CLOUDED[1] - CLOUDED[0]), 0), 1)))

  return (x, z) => shade[picture[wrap(Math.floor((z + span / 2) * texel), side) * side + wrap(Math.floor((x + span / 2) * texel), side)]!]!
}

/**
 * The bars of the high cloud as the light finds them: a picture of streaks
 * drawn out along `along` (the wind aloft) and a bar's width apart across
 * it, that repeats. Not the dome's own ripples (`shared/cirrus.ts`), which
 * are worked out a pixel on the GPU and cannot be asked here: their kind,
 * fewer and bolder, laid where the light has to come through them.
 */
export function createVeil (rng: SeededRng, along: readonly [number, number]): Veil {
  const [ columns, rows ] = VEIL_CELLS
  const values            = Float32Array.from({ length: columns * rows }, () => rng.range(0, 1))

  return {
    at (x, z) {
      const u      = (x * along[0] + z * along[1]) / VEIL_STREAK
      const v      = (z * along[0] - x * along[1]) / VEIL_BAR
      const column = Math.floor(u)
      const row    = Math.floor(v)
      const across = ease(u - column)
      const down   = ease(v - row)
      const a      = values[wrap(row, rows) * columns + wrap(column, columns)]!
      const b      = values[wrap(row, rows) * columns + wrap(column + 1, columns)]!
      const c      = values[wrap(row + 1, rows) * columns + wrap(column, columns)]!
      const d      = values[wrap(row + 1, rows) * columns + wrap(column + 1, columns)]!
      const value  = (a * (1 - across) + b * across) * (1 - down) + (c * (1 - across) + d * across) * down

      return ease(Math.min(Math.max((value - VEIL_BANDS[0]) / (VEIL_BANDS[1] - VEIL_BANDS[0]), 0), 1))
    },
  }
}

export function createRays (rounds: number, reaches: number): Rays {
  const bytes = new Uint8Array(rounds * reaches)
  const ring  = CAP * Math.PI / 180 / reaches

  return {
    rounds,
    reaches,
    bytes,

    lay (lostToward, centre) {
      // The light's frame: level, and up, round the way to it.
      const flat   = Math.max(Math.hypot(centre.x, centre.z), 1e-6)
      const levelX = centre.z / flat
      const levelZ = -centre.x / flat
      const liftX  = centre.y * levelZ
      const liftY  = centre.z * levelX - centre.x * levelZ
      const liftZ  = -centre.y * levelX

      const before = lostToward(centre.x, centre.y, centre.z)

      for (let round = 0; round < rounds; round += 1) {
        const bearing = -Math.PI + (round + 0.5) * Math.PI * 2 / rounds
        const acrossX = levelX * Math.cos(bearing) + liftX * Math.sin(bearing)
        const acrossY = liftY * Math.sin(bearing)
        const acrossZ = levelZ * Math.cos(bearing) + liftZ * Math.sin(bearing)

        // Every bearing starts from what stands before the light itself,
        // so close round it they all agree and there is no star.
        let sum = before * HEART

        for (let reach = 0; reach < reaches; reach += 1) {
          const out  = (reach + 0.5) * ring
          const near = Math.cos(out)
          const far  = Math.sin(out)

          sum += lostToward(centre.x * near + acrossX * far, centre.y * near + acrossY * far, centre.z * near + acrossZ * far)

          bytes[reach * rounds + round] = Math.round(255 * sum / (reach + 1 + HEART))
        }
      }
    },

    at (bearing, out) {
      const turn  = wrap((bearing + Math.PI) / (Math.PI * 2), 1)
      const round = Math.min(Math.floor(turn * rounds), rounds - 1)
      const reach = Math.min(Math.max(Math.floor(out * Math.PI / 180 / ring), 0), reaches - 1)

      return bytes[reach * rounds + round]! / 255
    },
  }
}

// perf: the sweep is one pass over 16k cells, two lookups and a maximum
// each: some tens of microseconds. The rays are ten thousand looks at the
// sky (a byte of the clouds' picture and four numbers of the bars'). Both
// once a frame drawn.
