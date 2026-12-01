// src/world/features/boat/followers.ts
import type { QualityTier } from 'threejs-scenes'
import { createSeededRng } from 'threejs-scenes/primitives'

import type { Flock, Glide } from '../../shared/gulls.ts'
import type { Tide } from '../../shared/tide.ts'
import type { Sailing, Voyage } from './voyage.ts'

/** How many gulls come home with the boat. A phone gets the idea of them. */
const FOLLOWERS: Record<QualityTier, number> = { mobile: 7, desktop: 14, highEnd: 16 }

/**
 * How many seconds behind her the place a bird goes round over was hers.
 * The first few of them keep well astern, low over her wake; the rest go
 * round over her and a little behind, above her masthead.
 */
const ASTERN = [ 3.4, 7.5 ] as const
const OVER   = [ 0.2, 2.6 ] as const
const LOWEST = 4

/** How wide a round it makes there, astern and over her, how long one takes, and how far it leans into it, in radians. */
const ROUND  = [ 1.1, 2.3 ] as const
const WIDE   = [ 2.4, 6 ] as const
const PERIOD = [ 4.6, 7.5 ] as const
const BANK   = 0.5

/**
 * How high over the sea it goes: low over her wake while she has way on,
 * and over her masthead when the place it follows has come up with her,
 * and the nearest and furthest that place is from her as it does.
 */
const LOW   = [ 2.8, 6.4 ] as const
const HIGH  = [ 8.4, 13.5 ] as const
const CLOSE = [ 3.5, 7 ] as const

/**
 * When they find her and when they leave her, as parts of her time away and
 * seconds after she is home: how long a bird takes over either, and how far
 * off and how high it comes from, and goes to.
 */
const FIND  = [ 0.46, 0.6 ] as const
const LEAVE = [ 4, 12 ] as const
const TAKES = 22
const FROM  = { far: [ 46, 64 ], high: [ 13, 20 ]} as const

/** Module-scope scratch, so a step allocates nothing. */
const wake: Sailing = { x: 0, z: 0, heave: 0, yaw: 0, pitch: 0, roll: 0, way: 0, set: 0, swing: 0, weighed: false }
const boat          = { ...wake }

/** One gull of those that follow her. */
export interface Follower {
  readonly astern: number
  readonly round:  number
  readonly period: number
  readonly way:    number
  readonly low:    number
  readonly high:   number

  /** When it finds her, as a part of her time away, and how many seconds after she is home it leaves. */
  readonly finds:  number
  readonly leaves: number

  /** Where it comes from and goes back to: how far off, toward which bearing, and how high. */
  readonly far:     number
  readonly bearing: number
  readonly lofty:   number
  readonly phase:   number
  readonly size:    number
}

function smoothstep (from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))

  return t * t * (3 - 2 * t)
}

/**
 * The gulls that follow the boat home: they find her out in the bay, come
 * in with her low over her wake, each going round over a place she has just
 * left, lift over her masthead as she loses her way, and are gone to
 * seaward again before she has swung to her anchor.
 *
 * A layout and a clock, like the pier's own gulls, and drawn as they are
 * (`pier/gulls.ts`). A pure function of the time: where a bird is hangs on
 * where the boat was a few seconds before, and that is her voyage's to say.
 * While she lies at her anchor there are none.
 */
export function createFollowers (voyage: Voyage, tide: Tide, wind: readonly [number, number], seed: number, tier: QualityTier): Flock<Follower> {
  const rng = createSeededRng(seed).fork('boat:followers')

  // To seaward is where the wind comes from, give or take.
  const seaward = Math.atan2(-wind[1], -wind[0])

  const birds = Array.from({ length: FOLLOWERS[tier] }, (_, index): Follower => {
    const [ astern, round, slow ] = index < LOWEST ? [ ASTERN, ROUND, 1 ] as const : [ OVER, WIDE, 1.7 ] as const

    return {
      astern:  rng.range(astern[0], astern[1]),
      round:   rng.range(round[0], round[1]),
      period:  rng.range(...PERIOD) * slow,
      way:     rng.next() < 0.5 ? -1 : 1,
      low:     rng.range(...LOW),
      high:    rng.range(...HIGH),
      finds:   rng.range(...FIND),
      leaves:  rng.range(...LEAVE),
      far:     rng.range(...FROM.far),
      bearing: seaward + rng.range(-0.9, 0.9),
      lofty:   rng.range(...FROM.high),
      phase:   rng.range(0, Math.PI * 2),
      size:    rng.range(0.62, 0.78),
    }
  })

  return {
    birds,

    at (bird, time, _elevation, out: Glide) {
      const spent = ((time - voyage.weighs) % voyage.period + voyage.period) % voyage.period
      const found = smoothstep(0, 1, (spent - bird.finds * voyage.away) / TAKES)
      const left  = smoothstep(0, 1, (spent - voyage.away - bird.leaves) / TAKES)
      const with_ = found * (1 - left)

      out.gone = with_ > 0 ? 0 : 1

      if (with_ === 0)
        return out

      voyage.at(time - bird.astern, wake)
      voyage.at(time, boat)

      // Round over the place she left, low; higher as that place comes up
      // with her, so no bird goes through her sail when she stops.
      const turn   = bird.phase + bird.way * time * Math.PI * 2 / bird.period
      const near   = 1 - smoothstep(CLOSE[0], CLOSE[1], Math.hypot(wake.x - boat.x, wake.z - boat.z))
      const height = bird.low + (bird.high - bird.low) * near + 0.4 * Math.sin(turn * 2 + bird.phase)
      const x      = wake.x + bird.round * Math.cos(turn)
      const z      = wake.z + bird.round * Math.sin(turn)

      // And from far off to seaward, and back to it, high.
      const offX = Math.cos(bird.bearing) * bird.far
      const offZ = Math.sin(bird.bearing) * bird.far

      out.x      = x + offX * (1 - with_)
      out.y      = tide.at(time) + height + (bird.lofty - height) * (1 - with_)
      out.z      = z + offZ * (1 - with_)
      out.yaw    = Math.atan2(-Math.cos(turn) * bird.way, -Math.sin(turn) * bird.way)
      out.bank   = bird.way * BANK
      out.pitch  = 0
      out.spread = 1

      return out
    },
  }
}

// perf: trivial — a few birds, laid out once. `at` asks the voyage twice
// and is a dozen sines; at her anchor, nothing.
