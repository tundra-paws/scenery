// src/world/shared/stack-gulls.ts
import type { QualityTier } from 'threejs-scenes'
import { createSeededRng } from 'threejs-scenes/primitives'

import { flockOf } from './gulls.ts'
import type { Gull, Gulls } from './gulls.ts'
import { PILLAR } from './stack-site.ts'
import type { Stack } from './stack.ts'

/** How many only sit on the ledges, and how many go round the stack while it is day. A phone gets the idea of them. */
const SITTING: Record<QualityTier, number>  = { mobile: 2, desktop: 5, highEnd: 6 }
const WHEELING: Record<QualityTier, number> = { mobile: 3, desktop: 7, highEnd: 8 }

/**
 * Their rounds: how far off the stack's middle each is centred, how far it
 * reaches along its long way, and its short way as a part of that. Wide
 * enough to keep off the rock at its broadest, close enough to follow it
 * round, as a fulmar keeps to a cliff face on the up-draught.
 */
const ROUND = { off: 1.4, reach: [ 10, 14 ], short: [ 0.78, 0.95 ]} as const

/** How high over the water the lowest and the highest go round, and the seconds a round takes. */
const HIGH   = [ 9, PILLAR.tall + 5 ] as const
const PERIOD = [ 13, 21 ] as const

/** The sun's height, in degrees, at which each has come in to a ledge for the night. */
const ROOST = [ -2, 2 ] as const

/**
 * The fulmars of the stack: grey and white, gull-shaped, stiff-winged. A
 * few sit on its ledges and never leave them; the rest go round it on the
 * up-draught off the rock, each at its own height, and come in to a ledge
 * as the sun goes. Drawn as the pier's gulls are, in their mesh
 * (`features/catch/birds.ts`, which draws any gulls so).
 *
 * A layout, DOM-free and GPU-free; they fly by the pier's gulls' own rule
 * (`flockOf`).
 */
export function createStackGulls (stack: Stack, wind: readonly [number, number], seed: number, tier: QualityTier): Gulls {
  const rng     = createSeededRng(seed).fork('stack:gulls')
  const ledges  = stack.ledges
  const sitters = Math.min(SITTING[tier], ledges.length)

  const sitting = ledges.slice(0, sitters).map((perch, index): Gull => ({
    perch,
    middle: [ perch[0], perch[2] ],
    reach:  [ 0, 0 ],
    turned: 0,
    height: perch[1],
    period: 20,
    phase:  index * 1.9,
    way:    1,
    roost:  90,
    size:   rng.range(0.85, 1),
  }))

  const wheeling = Array.from({ length: WHEELING[tier] }, (_, index): Gull => {
    const long = rng.range(...ROUND.reach)

    return {
      perch:  ledges[(sitters + index) % Math.max(1, ledges.length)] ?? [ stack.pillar.x, stack.pillar.top, stack.pillar.z ],
      middle: [ stack.pillar.x + rng.range(-ROUND.off, ROUND.off), stack.pillar.z + rng.range(-ROUND.off, ROUND.off) ],
      reach:  [ long, long * rng.range(...ROUND.short) ],
      turned: rng.range(0, Math.PI),
      height: HIGH[0] + (HIGH[1] - HIGH[0]) * (index + rng.range(0.1, 0.9)) / WHEELING[tier],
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
