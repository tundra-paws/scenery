// src/world/shared/catch-gulls.ts
import type { QualityTier } from 'threejs-scenes'
import { createSeededRng } from 'threejs-scenes/primitives'

import type { Catch, Flake } from './catch.ts'
import { flockOf } from './gulls.ts'
import type { Gull, Gulls, Perch } from './gulls.ts'

/** How many only ever stand on a flake's head and watch, and how many more go round over the brae while it is day. A phone gets the idea of them. */
const STOOD: Record<QualityTier, number>    = { mobile: 2, desktop: 3, highEnd: 4 }
const WHEELING: Record<QualityTier, number> = { mobile: 3, desktop: 5, highEnd: 6 }

/**
 * Where they go round: each on a round of its own over the flakes, its
 * middle this far along a flake from that flake's middle, as a part of its
 * half-length (toward the burn rather than the path, which the tour comes
 * down), reaching this far each way.
 */
const ROUND = { along: [ -0.7, 0.25 ], reach: [ 1.7, 2.5 ]} as const

/** How high over the head of the highest flake one goes round, the least and the most: over the fish, never among them. And the seconds a round takes. */
const OVER   = [ 1.8, 5.2 ] as const
const PERIOD = [ 11, 18 ] as const

/** The sun's height, in degrees, at which one has come down to a flake for the night; each has its own between these. */
const ROOST = [ -1.5, 2.5 ] as const

/** How far over a flake's top rail its trestles' heads stand: where a gull's feet are. */
const HEAD = 0.24

/** The head of a flake's trestle, `along` it from its middle. */
function headOf (flake: Flake, along: number): Perch {
  return [ flake.x + flake.run[0] * along, flake.foot + flake.tall + HEAD, flake.z + flake.run[1] * along ]
}

/**
 * The gulls that work the flakes: where fish is split and hung there are
 * gulls, and nobody is there to send them off. A few stand on the heads of
 * the trestles and never leave them; the rest go round over the brae, over
 * the highest rail, and come down onto the flakes as the sun goes.
 *
 * A layout, DOM-free and GPU-free; they fly by the pier's gulls' own rule
 * (`flockOf`), and are drawn in their mesh (`features/catch/birds.ts`).
 */
export function createCatchGulls (landed: Catch, wind: readonly [number, number], seed: number, tier: QualityTier): Gulls {
  const rng   = createSeededRng(seed).fork('catch:gulls')
  const built = landed.flakes.filter(flake => !flake.old)
  const top   = Math.max(...built.map(flake => flake.foot + flake.tall))
  const heads = [ ...built, ...landed.flakes.filter(flake => flake.old) ].flatMap(flake => flake.trestles.map(along => headOf(flake, along)))

  // The watchers take the heads furthest apart: the top flake's far end first, then turn about; the old rack's last.
  const order = [ 8, 0, 4, 6, 2, 3, 1, 5, 7, 9, 10 ].filter(index => index < heads.length)
  const stand = order.map(index => heads[index]!)

  const sitting = stand.slice(0, STOOD[tier]).map((perch, index): Gull => ({
    perch,
    middle: [ perch[0], perch[2] ],
    reach:  [ 0, 0 ],
    turned: 0,
    height: perch[1],
    period: 20,
    phase:  index * 2.3,
    way:    1,
    roost:  90,
    size:   0.9 + 0.08 * Math.sin(index * 3.1),
  }))

  const wheeling = Array.from({ length: WHEELING[tier] }, (_, index): Gull => {
    const flake = built[index % built.length]!
    const along = rng.range(...ROUND.along) * flake.half
    const long  = rng.range(...ROUND.reach)

    return {
      perch:  stand[(STOOD[tier] + index) % stand.length]!,
      middle: [ flake.x + flake.run[0] * along, flake.z + flake.run[1] * along ],
      reach:  [ long, long * rng.range(0.62, 0.9) ],
      turned: rng.range(0, Math.PI),
      height: top + OVER[0] + (OVER[1] - OVER[0]) * (index + rng.range(0.1, 0.9)) / WHEELING[tier],
      period: rng.range(...PERIOD),
      phase:  rng.range(0, Math.PI * 2),
      way:    rng.next() < 0.5 ? -1 : 1,
      roost:  rng.range(...ROOST),
      size:   rng.range(0.85, 1.05),
    }
  })

  return flockOf([ ...sitting, ...wheeling ], wind)
}

// perf: trivial — eight birds, laid out once. `at` is a dozen sines.
