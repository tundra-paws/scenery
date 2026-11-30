// src/world/shared/strand.ts
import { smoothstep } from 'threejs-scenes/primitives'

/**
 * The strand: where the bottom of the bay shelves so gently that the ebb
 * walks out a long way over it, and leaves a flat of wet sand between the
 * beach and the sea.
 *
 * It is the land's own shape under the sea made over, never the land above
 * it: a place that was dry at high water is not moved by a hair, so the
 * shoreline everything was placed against is the one it was. Under high
 * water, where a bay is, the bottom is lifted: what fell away in a few
 * strides to deep water now runs out at a slow slope to a lip just over low
 * water, and falls off a bank beyond it to the bottom it had.
 *
 * How far out the flat reaches is said as a depth of the old bottom
 * (`deep`), which follows the shore round without anyone drawing it.
 *
 * Typed in, like the pier, by what was there: the flat is broad west of
 * the pier, where the burn comes out and nothing lies afloat, and narrower
 * under the field, where it must end short of the boat's swing
 * (`boat.test.ts`); it leaves the pier's head and the skerry in deep water
 * (`strand.test.ts`).
 */
export const BAYS: readonly Bay[] = [
  { x: 27, z: 99, reach: 31, deep: 4.3 },
  { x: 53, z: 86, reach: 12, deep: 2.7 },
]

/**
 * How far under high water the flat's outer edge lies: a hand over low
 * water (`RANGE` in `tide.ts`, 1.2), so the bottom of the ebb bares all of
 * it, and the sea comes back over all of it at once.
 */
export const LIP = 1.1

/** How much deeper than `deep` the old bottom is where the bank beyond the lip has come back down to it, as a part of `deep`: a broad flat has a long bank. */
const BANK = 0.8

/** No flat where a bay would have it reach less than this: a beach that narrow is the beach there was. */
const LEAST = [ 1.3, 2 ] as const

/** How the flat falls from the beach's foot to its lip: quickly at first, then hardly at all. */
const HOLLOW = 1.7

/**
 * Bars and the runnels between them: how high and low they stand about the
 * flat, in world units, and the pitch of the noise they lie in. A runnel
 * under the tide's level holds water after the sea has gone from round it.
 */
const BARS  = 0.11
const PITCH = 0.085

/** A bay with a strand in it: its middle, how far from there the strand runs (it thins over the outer half), and how deep the old bottom was where its lip now is. */
export interface Bay {
  readonly x:     number
  readonly z:     number
  readonly reach: number
  readonly deep:  number
}

/** A noise of two dimensions, about -1 to 1. */
export type Bars = (x: number, z: number) => number

/** How deep the old bottom is where the strand's lip lies at a place: nothing, where there is no strand. */
export function breadthAt (x: number, z: number): number {
  let deep = 0

  for (const bay of BAYS)
    deep = Math.max(deep, bay.deep * (1 - smoothstep(0.5, 1, Math.hypot(x - bay.x, z - bay.z) / bay.reach)))

  return deep
}

/**
 * The height of the bottom at a place whose own height was `height`, under
 * high water at `level`. Dry land comes back as it went in.
 */
export function shelve (x: number, z: number, height: number, level: number, bars: Bars): number {
  const sunk = level - height

  if (sunk <= 0)
    return height

  const deep = breadthAt(x, z)
  const bank = deep * BANK
  const foot = deep + bank

  if (deep < LEAST[0] || sunk >= foot)
    return height

  let made: number

  if (sunk <= deep) {
    const out = sunk / deep

    // The flat, and the bars on it: none at the beach's foot, where the
    // land's own line must be kept, nor on the lip's very edge.
    made = LIP * (1 - (1 - out) ** HOLLOW) + BARS * bars(x * PITCH, z * PITCH) * smoothstep(0.2, 0.55, out)
  }
  else {
    const down = (sunk - deep) / bank

    made = LIP + BARS * bars(x * PITCH, z * PITCH) * (1 - smoothstep(0, 0.5, down)) + (foot - LIP) * (0.5 * down + 0.5 * down * down * (3 - 2 * down))
  }

  // Never deeper than it was, and a narrow bay's flat fades into the beach it had.
  const lifted = Math.min(made, sunk)

  return level - (sunk + (lifted - sunk) * smoothstep(LEAST[0], LEAST[1], deep))
}

// perf: trivial — two distances and, under the sea in a bay, one noise a
// question. The land above high water pays one comparison.
