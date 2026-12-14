// src/world/shared/yair-gulls.ts
import type { QualityTier } from 'threejs-scenes'
import { createSeededRng } from 'threejs-scenes/primitives'

import { flockOf } from './gulls.ts'
import type { Gull, Gulls } from './gulls.ts'
import type { Yair } from './yair.ts'

/** Which stakes a gull only ever stands on, counted from the fence's east end. A phone gets the idea of them. */
const STOOD: Record<QualityTier, readonly number[]> = { mobile: [ 0, 5 ], desktop: [ 0, 3, 5 ], highEnd: [ 0, 2, 3, 5 ]}

/** How many more go round over the pool while it is day. */
const WHEELING: Record<QualityTier, number> = { mobile: 4, desktop: 7, highEnd: 9 }

/**
 * Where they go round: each on a round of its own over the strand within
 * the wall, its middle within these of the world's own x and z, reaching
 * this far each way. Over the yair and nowhere else: the tour walks in
 * along its east side, stops off its eye, and flies over the beach west of it
 * (`yair.test.ts` holds them off the camera).
 */
const ROUND = { x: [ 36.6, 38.2 ], z: [ 93.6, 95.4 ], reach: [ 2, 2.9 ]} as const

/** How high over high water one goes round, the least and the most: low, for they are looking into the pool, and under the tour's way from `catch` to `flock`, which crosses the pool's corner. And the seconds a round takes. */
const HEIGHT = [ 3.6, 6.6 ] as const
const PERIOD = [ 10, 17 ] as const

/** The sun's height, in degrees, at which one has come down to the wall for the night; each has its own between these. */
const ROOST = [ -1.5, 2.5 ] as const

/**
 * Where on the wall each comes down, as places along it from its east tip:
 * its two arms, clear of the fence and of the basket.
 */
const DOWN = [ 17.4, 1.3, 18.6, 19.7, 2.4, 16.6, 20.5, 0.6, 18 ] as const

/**
 * The gulls that work the yair: the ebb has left fish in its pool, and
 * every gull that is not following the boat knows it. A few stand on the
 * heads of its stakes and never leave them; the rest go round low over the
 * pool, and come down onto the wall's top as the sun goes.
 *
 * A layout, DOM-free and GPU-free; they fly by the pier's gulls' own rule
 * (`flockOf`).
 */
export function createYairGulls (yair: Yair, wind: readonly [number, number], seed: number, tier: QualityTier): Gulls {
  const rng   = createSeededRng(seed).fork('yair:gulls')
  const stood = STOOD[tier].map(stake => yair.stakes[Math.min(stake, yair.stakes.length - 1)]!)

  const sitting = stood.map((stake, index): Gull => ({
    perch:  [ stake.x, stake.top, stake.z ],
    middle: [ stake.x, stake.z ],
    reach:  [ 0, 0 ],
    turned: 0,
    height: stake.top,
    period: 20,
    phase:  index * 2.1,
    way:    1,
    roost:  90,
    size:   0.9 + 0.08 * Math.sin(index * 3.7),
  }))

  const wheeling = Array.from({ length: WHEELING[tier] }, (_, index): Gull => {
    const long     = rng.range(...ROUND.reach)
    const { x, z } = yair.place(DOWN[index % DOWN.length]!)

    return {
      perch:  [ x, yair.crest + 0.04, z ],
      middle: [ rng.range(...ROUND.x), rng.range(...ROUND.z) ],
      reach:  [ long, long * rng.range(0.62, 0.9) ],
      turned: rng.range(0, Math.PI),
      height: HEIGHT[0] + (HEIGHT[1] - HEIGHT[0]) * (index + rng.range(0.1, 0.9)) / WHEELING[tier],
      period: rng.range(...PERIOD),
      phase:  rng.range(0, Math.PI * 2),
      way:    rng.next() < 0.5 ? -1 : 1,
      roost:  rng.range(...ROOST),
      size:   rng.range(0.85, 1.05),
    }
  })

  return flockOf([ ...sitting, ...wheeling ], wind)
}

// perf: trivial — a dozen birds, laid out once. `at` is a dozen sines.
