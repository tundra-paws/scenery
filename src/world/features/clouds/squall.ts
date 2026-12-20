// src/world/features/clouds/squall.ts
import type { SeededRng } from 'threejs-scenes'

import { WEATHER_SPAN } from '../../shared/wind.ts'
import { PUFF_FLOOR } from './layout.ts'
import type { Puff } from './layout.ts'
import type { Shower } from './showers.ts'


/**
 * Where the middle of the squall line stands at second ten, when the
 * postcards are taken: some four hundred units downwind of the island, and
 * west along its own line, so that from `hero` its towers stand over the
 * island's right-hand skyline, behind the ring and the wood, with the sun
 * low on the other side of the picture lighting their faces. It went over
 * the island a minute before the visit opens: the snow it left is the snow
 * on the ground. Typed in, like the showers' `OPENING`; where it is at any
 * other time is the wind's.
 */
export const SQUALL = { x: -150, z: -295 } as const

/** Cells along the line: the same on every tier, since the sky is one thing. */
export const CELLS = 5

/** Spacing of the cells along the line, centre to centre. */
const SPACING = 104

/** World height of the squall's flat underside: lower than any shower's. */
export const SQUALL_BASE = 58

/** How high a cell's tower climbs over its base, from and to: the middle of the line is the tallest. */
const TOWER = [ 120, 190 ] as const

/** How heavy a squall's cloud is (`aHeft` in `material.ts`): as dark as cloud is let be. */
export const SQUALL_HEFT = 1

interface SquallOptions {
  rng: SeededRng

  /** The wind's direction, as a unit `[x, z]`. */
  along: readonly [number, number]

  /** How far the air has moved by second ten (`wind.driftAt`). */
  drift: readonly [number, number]
}

/** A place brought back onto the weather's square, centred on the island. */
function wrapped (value: number): number {
  return ((value + WEATHER_SPAN / 2) % WEATHER_SPAN + WEATHER_SPAN) % WEATHER_SPAN - WEATHER_SPAN / 2
}

/**
 * One cell of the line: a cumulonimbus in puffs. A broad row cut flat at the
 * base, a tower stacked on its middle that narrows as it climbs, and at the
 * top an anvil, wide and thin, spread downwind of the tower where the air
 * aloft has dragged it.
 *
 * Offsets are from the cell's middle at its base; `along` is the wind's
 * direction and `across` the line's.
 */
function cell (rng: SeededRng, along: readonly [number, number], across: readonly [number, number], tall: number): Puff[] {
  const puffs: Puff[] = []

  /** A puff at so far across the line, so far downwind, so high, of so much reach and depth. */
  const put = (side: number, ahead: number, up: number, reach: number, depth: number, long = reach): void => {
    puffs.push({
      offset: [ across[0] * side + along[0] * ahead, up, across[1] * side + along[1] * ahead ],
      scale:  [ reach, depth, long ],
      turn:   rng.range(0, Math.PI * 2),
    })
  }

  // The base: five big puffs across the line, all floored at the cell's base.
  for (let index = 0; index < 5; index += 1) {
    const side   = (index / 4 - 0.5) * SPACING * 1.05 + rng.range(-5, 5)
    const reach  = 34 * (0.7 + 0.3 * Math.cos((index / 4 - 0.5) * Math.PI)) * rng.range(0.92, 1.1)
    const height = reach * rng.range(0.85, 1)

    put(side, rng.range(-10, 10), height * PUFF_FLOOR, reach, height)
  }

  // The tower: storeys narrowing as they climb, two lumps abreast in each,
  // each as tall as the gap to the next so they heap and do not stack, and
  // leaning a little downwind.
  const storeys = 4

  for (let storey = 1; storey <= storeys; storey += 1) {
    const up    = tall * storey / (storeys + 1)
    const reach = 34 - storey * 3 + rng.range(-3, 3)
    const depth = Math.max(reach * 1.15, tall / (storeys + 1) * 0.95)

    for (const side of [ -1, 1 ])
      put(side * reach * rng.range(0.3, 0.5), storey * 5 + rng.range(-5, 5), up + rng.range(-4, 4), reach * rng.range(0.85, 1), depth)
  }

  // The anvil: flat and wide, at the tower's head, dragged downwind.
  for (let index = 0; index < 3; index += 1) {
    const side = (index - 1) * 38 + rng.range(-6, 6)

    put(side, 26 + index * 8 + rng.range(-6, 6), tall + rng.range(-6, 4), rng.range(46, 58), rng.range(11, 15), rng.range(54, 70))
  }

  return puffs
}

/**
 * The squall line: a row of snow showers grown into towers, a front of them
 * across the wind, that has just gone over the island and is going north.
 *
 * Laid out, like a shower, where the wind has it at second ten (`SQUALL`),
 * from a stream of its own so every other cloud is the one it was. Each cell
 * is a `Shower`, so its snow falls as the showers' rain does; it is not one
 * of the weather's (`world.weather`), which wets only from the showers it is
 * told of, and a test holds it off the island for the whole day.
 */
export function layOutSquall ({ rng, along, drift }: SquallOptions): Shower[] {
  const across = [ -along[1], along[0] ] as const

  return Array.from({ length: CELLS }, (_, index): Shower => {
    const stream = rng.fork(`cell:${index}`)
    const place  = index - (CELLS - 1) / 2
    const middle = 1 - Math.abs(place) / ((CELLS - 1) / 2)
    const tall   = TOWER[0] + (TOWER[1] - TOWER[0]) * middle * stream.range(0.8, 1)

    // Staggered along the wind, so the line is not ruled.
    const ahead = stream.range(-26, 26)
    const x     = SQUALL.x + across[0] * place * SPACING + along[0] * ahead
    const z     = SQUALL.z + across[1] * place * SPACING + along[1] * ahead

    return {
      x:     wrapped(x - drift[0]),
      y:     SQUALL_BASE + stream.range(-3, 3),
      z:     wrapped(z - drift[1]),
      puffs: cell(stream, along, across, tall),
      row:   across,
      reach: [ SPACING * 0.5, 30 ],
      heft:  SQUALL_HEFT,
      snow:  true,
    }
  })
}

// perf: trivial — sixty puffs, once, at build.
