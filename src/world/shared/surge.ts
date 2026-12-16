// src/world/shared/surge.ts
import { hash2, smoothstep } from 'threejs-scenes/primitives'

import type { Puff } from './spray.ts'
import type { Hole } from './stack.ts'
import { lastCrest } from './swell.ts'
import { RANGE } from './tide.ts'

/** How fast the sea runs through the hole once a crest is in it, in units a second, and how far short of the weather mouth it starts. */
const RUN   = 6.5
const SHORT = 1.2

/** Seconds one puff of a surge lasts, and the part of a second over which the puffs of one go in, one after another. */
const LIFE    = 2.9
const STAGGER = 0.7

/** How high the sea heaps in the hole at most, as a part of the room under its crown; and how wide across the hole it fills. */
const HEAP = 0.55
const FILL = 0.8

/** How hard it is thrown up out of the lee mouth at most, how fast it slows as it goes on, and how wide it fans in a second. */
const SPOUT = 10
const SLOW  = 0.45
const SPLAY = 1.6

/** Gravity on a drop. */
const GRAVITY = 9.8

/** A puff's radius in the hole, as a part of its width, and out of it at its fullest. */
const BOIL = 0.17
const FULL = 1.05

/** Of the crests that come at the hole, the part too low to go through it white. */
const QUIET = 0.12

/** Which way through the hole the sea runs: across the fin, with the swell. */
export function throughOf (hole: Hole, wind: readonly [number, number]): readonly [number, number] {
  const sign = hole.across[0] * wind[0] + hole.across[1] * wind[1] < 0 ? -1 : 1

  return [ hole.across[0] * sign, hole.across[1] * sign ]
}

/**
 * Where one puff of the door's surge is at `time`, written into `out`: each
 * crest of the long train that reaches the hole's weather mouth runs in
 * under the arch, heaps white in it as it is squeezed, and bursts out of
 * the lee mouth in a fan that is thrown up and falls back. `ebb` is how far
 * the sea now stands under high water, and `level` where. A pure function
 * of time, as the spray is.
 */
export function surgeAt (hole: Hole, wind: readonly [number, number], which: number, puffs: number, time: number, ebb: number, level: number, out: Puff): Puff {
  const through        = throughOf(hole, wind)
  const half           = hole.thick / 2
  const { ago, crest } = lastCrest(wind, hole.x - through[0] * half, hole.z - through[1] * half, time)
  const salt           = hole.x * 5.3 + hole.z * 2.9
  const strength       = hash2(crest, salt)
  const life           = LIFE * (0.85 + 0.3 * hash2(which, crest + salt))
  const gone           = ago - which / puffs * STAGGER
  const age            = gone / life

  out.size = 0

  if (strength < QUIET || age <= 0 || age >= 1)
    return out

  const force  = 0.55 + 0.45 * (strength - QUIET) / (1 - QUIET)
  const room   = hole.rise + ebb
  const side   = (hash2(which + 0.4, crest) - 0.5) * hole.wide * FILL
  const heaped = level + room * HEAP * force * (0.35 + 0.65 * hash2(which, crest + 0.2))
  const inside = (hole.thick + SHORT) / RUN

  let along: number
  let y: number
  let across: number
  let size: number

  if (gone < inside) {
    // In the hole: squeezed, heaped up under the arch, white wall to wall.
    const inAt = gone / inside

    along  = -half - SHORT + RUN * gone
    y      = level + (heaped - level) * Math.sin(Math.PI * 0.5 * Math.min(1, inAt * 1.6))
    across = side
    size   = hole.wide * BOIL * (0.6 + 0.4 * smoothstep(0, 0.4, inAt))
  }
  else {
    // Out of the lee mouth: thrown up and spread, slowing, falling back.
    const flown = gone - inside
    const up    = SPOUT * force * (0.35 + 0.65 * Math.sqrt(hash2(crest + 0.6, which)))

    along  = half + RUN * (1 - Math.exp(-SLOW * flown * 2)) / (SLOW * 2)
    y      = Math.max(level, heaped + up * flown - GRAVITY * 0.5 * flown * flown)
    across = side * (1 + SPLAY * flown)
    size   = hole.wide * BOIL + (FULL - hole.wide * BOIL) * smoothstep(0, 0.6, flown)
  }

  out.size = force * size * smoothstep(0, 0.06, age) * (1 - smoothstep(0.65, 1, age)) * (1.1 - 0.4 * which / puffs)
  out.x    = hole.x + through[0] * along - through[1] * across
  out.z    = hole.z + through[1] * along + through[0] * across
  out.y    = y + out.size * 0.25
  out.turn = hash2(crest, which + 0.8) * Math.PI * 2 + gone * 1.3

  return out
}

/** The most a surge's puff can be from the hole's middle, for the sphere three culls by. */
export function surgeReach (hole: Hole): number {
  return hole.thick / 2 + RUN / (SLOW * 2) + hole.wide * FILL * (1 + SPLAY * LIFE) / 2 + SPOUT * SPOUT / (2 * GRAVITY) + RANGE
}

// perf: trivial — a few hashes, an exponential and one look at the swell's
// phase a puff a step.
