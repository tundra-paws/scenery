// src/world/shared/gannets.ts
import type { QualityTier } from 'threejs-scenes'
import { createSeededRng, smoothstep } from 'threejs-scenes/primitives'

import { DAY } from './daylight.ts'
import { ebbAt } from './tide.ts'

/** How many gannets fish the bay. A phone gets the idea of them. */
const GANNETS: Record<QualityTier, number> = { mobile: 5, desktop: 9, highEnd: 10 }

/**
 * Where they go round, typed in to fit `hero`: over the bay inside the
 * pier's head, where the round stands against the foot of the hill's
 * western flank, clear of the cairn and the house. Each bird's round has its
 * own middle within `stray` of this one, its own reach, and its own height:
 * over the boat's mast at her berth, clear of the light's tower, and under
 * nothing the tour flies.
 */
export const WHEEL = { x: 61.5, z: 93.2, stray: 0.5, reach: [ 1.6, 2.2 ], high: [ 8.4, 9.5 ]} as const

/**
 * Where the fish are: the deep water south of the pier's head, which every
 * bird goes into on a slant from its round, within `spread` of this. Clear
 * of the tower, the bottom and the boat's berth (`gannets.test.ts`).
 */
export const SHOAL = { x: 62.5, z: 98.5, spread: 1.2 } as const

/**
 * The part of the day, in seconds of `DAY`, when none folds: the boat goes
 * out past the shoal then. A bird whose fold falls in it goes on round
 * instead. Counted back from the day's end, as her going out is: she is
 * home at a second of the next day (`HOME_AT` in `boat/voyage.ts`), so a
 * longer day sends her out that much later.
 */
export const QUIET = [[ DAY - 108.23, DAY - 71.23 ]] as const

/** Seconds a round takes, the least and the most: slow, a bird looking down for fish. */
const ROUND = [ 9, 14 ] as const

/**
 * A bird's fishing, as a cycle of so many seconds: it goes round, then
 * folds and goes into the sea on a slant (`DROP` seconds, faster as it
 * goes), is under (`UNDER`), sits on the water a while (`SITS`), and
 * labours back up to its round (`RISES`). Each has its own cycle.
 */
const CYCLE = [ 30, 46 ] as const
const DROP  = 1.8
const UNDER = 2.2
const SITS  = 4
const RISES = 7

/** How long a bird is away from its round, each time it goes in. */
const BUSY = DROP + UNDER + SITS + RISES

/**
 * When the first two fold, so that at second ten, when every postcard is
 * taken, one is halfway down its slant and the other has just gone in.
 * The others are on their rounds then.
 */
const FIRST = [ 10 - DROP * 0.55, 10 - DROP - 0.25 ] as const

/** How long the sea's white stands where a bird went in. */
export const SPLASH = 1.6

/** How far it leans into its turn, in radians. */
const BANK = 0.3

/** The sun's height, in degrees, at which they have gone for the night, and how far over that they begin to go. */
const AWAY  = -1
const GOING = 3

/** Module-scope scratch, so a question allocates nothing. */
const folded: [number, number, number, number] = [ 0, 0, 0, 0 ]
const going: [number, number, number, number]  = [ 0, 0, 0, 0 ]

/** One gannet: its round, its fishing, and what it is like. */
export interface Gannet {

  /** The middle of its round, how far out it goes, how high, how long a round takes and where on it it begins. Every bird goes round the same way. */
  readonly middle: readonly [number, number]
  readonly reach:  number
  readonly high:   number
  readonly round:  number
  readonly start:  number

  /** Seconds its fishing takes, and a second it folds. */
  readonly cycle: number
  readonly folds: number

  /** Where its wings are on their beat, and how big it is. */
  readonly phase: number
  readonly size:  number
}

/** How a gannet holds itself at one moment, and what it has left on the sea. */
export interface Plunge {
  x: number
  y: number
  z: number

  /** Its heading, as a turn about the upright; how far it leans to its right; and how far its bill is up. */
  yaw:   number
  bank:  number
  pitch: number

  /** Its wings: 1 spread, 0 swept back against it, as it goes in. */
  spread: number

  /** How hard it is beating them: 0 gliding, 1 labouring up off the water. */
  beat: number

  /** 1 when it is not there to be drawn: under the sea, or gone for the night. */
  gone: number

  /** Where it went in, at the sea's level then, and how far through its white the sea is: 0 none, rising to 1 and gone by `SPLASH`. */
  splashX: number
  splashY: number
  splashZ: number
  splash:  number
}

/** The gannets: the birds, and where each is at a moment. */
export interface Gannets {
  readonly birds: readonly Gannet[]

  /** How `bird` holds itself at `time`, the sun `elevation` degrees up. Written into `out`. */
  at (bird: Gannet, time: number, elevation: number, out: Plunge): Plunge
}

/** Ease that starts and ends at rest. */
function ease (value: number): number {
  const t = Math.min(1, Math.max(0, value))

  return t * t * (3 - 2 * t)
}

/** Where on its round a bird is at `time`: its place, and the way it is going there. */
function roundAt (bird: Gannet, time: number, out: [number, number, number, number]): [number, number, number, number] {
  const turn = bird.start + time * Math.PI * 2 / bird.round

  out[0] = bird.middle[0] + bird.reach * Math.cos(turn)
  out[1] = bird.middle[1] + bird.reach * Math.sin(turn)
  out[2] = -Math.sin(turn)
  out[3] = Math.cos(turn)

  return out
}

/** How high a bird going round is at `time`: it rises and falls a little on the way. */
function hoverAt (bird: Gannet, time: number): number {
  return bird.high + 0.3 * Math.sin(time * 0.4 + bird.phase)
}

/** The shorter way round from one heading to another. */
function swing (from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from))
}

/** Whether a bird that would fold at `fold` does: not while the boat is out past the shoal. */
function fishes (fold: number): boolean {
  const day = (fold % DAY + DAY) % DAY

  return !QUIET.some(([ from, to ]) => day > from && day < to || day - DAY > from && day - DAY < to)
}

/** A bird going down: `part` of the way from where it folded at `fold` to where it goes in, at `sea`. Faster and faster, its bill down the slant, its wings going back. */
function dropping (bird: Gannet, part: number, fold: number, sea: number, out: Plunge): void {
  const top    = hoverAt(bird, fold)
  const fall   = part * part
  const across = Math.hypot(out.splashX - folded[0], out.splashZ - folded[1])
  const toward = Math.atan2(-(out.splashZ - folded[1]), out.splashX - folded[0])
  const round  = Math.atan2(-folded[3], folded[2])
  const turned = ease(part * 3)

  out.x      = folded[0] + (out.splashX - folded[0]) * fall
  out.z      = folded[1] + (out.splashZ - folded[1]) * fall
  out.y      = top + (sea - top) * fall
  out.yaw    = round + swing(round, toward) * turned
  out.pitch  = -Math.atan2(top - sea, across) * turned
  out.bank   = BANK * (1 - turned)
  out.spread = 1 - ease(part * 2.2)
}

/** A bird `since` seconds off the water (sat on it while that is under 0), going back up to its round and catching it up, the sea at `sea`. */
function risingUp (bird: Gannet, since: number, time: number, sea: number, out: Plunge): void {
  const up   = ease(since / RISES)
  const high = hoverAt(bird, time)

  out.x = out.splashX + (going[0] - out.splashX) * up
  out.z = out.splashZ + (going[1] - out.splashZ) * up
  out.y = sea + 0.05 + (high - sea - 0.05) * ease(since / RISES * 1.7)

  if (since > 0) {
    // Off toward its round at first, and turning to go round with it as it gets there.
    const toward = Math.atan2(-(going[1] - out.splashZ), going[0] - out.splashX)
    const round  = Math.atan2(-going[3], going[2])

    out.yaw    = toward + swing(toward, round) * ease((up - 0.6) / 0.4)
    out.pitch  = 0.45 * Math.sin(Math.min(1, since / RISES) * Math.PI)
    out.spread = ease(since * 2.5)
    out.beat   = 1 - smoothstep(0.55, 1, up)
    out.bank   = BANK * up * up
  }
}

/** A bird on its round, from when it is back on it until it folds again. */
function circling (bird: Gannet, time: number, out: Plunge): void {
  out.x      = going[0]
  out.y      = hoverAt(bird, time)
  out.z      = going[1]
  out.yaw    = Math.atan2(-going[3], going[2])
  out.spread = 1
  out.bank   = BANK
  out.beat   = smoothstep(0.7, 1, Math.sin(time * 0.31 + bird.phase * 2))
}

/**
 * Gannets fishing the bay: a few big white birds going round high over it,
 * now one, now another folding its wings back and going down a slant into
 * the deep water off the pier's head, where it throws up a burst of
 * white; it is under a moment, sits on the water, and beats its way back
 * up to its round.
 *
 * A layout and a clock, DOM-free and GPU-free like the seals': a pure
 * function of the time, the sun's height and the tide. They fish by day
 * and are gone by dark. The sea is `level` at high water.
 */
export function createGannets (level: number, seed: number, tier: QualityTier): Gannets {
  const rng = createSeededRng(seed).fork('gannets:wheel')

  const birds = Array.from({ length: GANNETS[tier] }, (_, index): Gannet => {
    const cycle = rng.range(...CYCLE)

    return {
      middle: [ WHEEL.x + rng.range(-WHEEL.stray, WHEEL.stray), WHEEL.z + rng.range(-WHEEL.stray, WHEEL.stray) ],
      reach:  rng.range(...WHEEL.reach),
      high:   rng.range(...WHEEL.high),
      round:  rng.range(...ROUND),
      start:  rng.range(0, Math.PI * 2),
      cycle,
      folds:  FIRST[index] ?? 10 + rng.range(0.05, 1) * (cycle - BUSY - 0.5),
      phase:  rng.range(0, Math.PI * 2),
      size:   rng.range(0.92, 1.08),
    }
  })

  return {
    birds,

    at (bird, time, elevation, out) {
      // How far into its fishing it is, which time it is of all its times, and when it folded.
      const into  = ((time - bird.folds) % bird.cycle + bird.cycle) % bird.cycle
      const fold  = time - into
      const count = Math.round((fold - bird.folds) / bird.cycle)
      const sat   = DROP + UNDER + SITS
      const fish  = fishes(fold)

      roundAt(bird, fold, folded)
      roundAt(bird, time, going)

      out.splashX = SHOAL.x + SHOAL.spread * Math.sin(count * 2.39 + bird.phase * 5)
      out.splashZ = SHOAL.z + SHOAL.spread * 0.6 * Math.sin(count * 1.71 + bird.phase * 3)
      out.splashY = level - ebbAt(fold + DROP)
      out.gone    = 1 - smoothstep(AWAY, AWAY + GOING, elevation)
      out.splash  = fish && into > DROP && into < DROP + SPLASH && out.gone < 1 ? (into - DROP) / SPLASH : 0
      out.yaw     = Math.atan2(-(out.splashZ - folded[1]), out.splashX - folded[0])
      out.pitch   = 0
      out.bank    = 0
      out.beat    = 0
      out.spread  = 0

      if (!fish || into >= sat + RISES)
        circling(bird, time, out)
      else if (into < DROP)
        dropping(bird, into / DROP, fold, out.splashY, out)
      else if (into < DROP + UNDER) {
        // Under.
        out.x    = out.splashX
        out.z    = out.splashZ
        out.y    = out.splashY - 1
        out.gone = 1
      }
      else
        risingUp(bird, into - sat, time, level - ebbAt(time), out)

      return out
    },
  }
}

// perf: trivial — a few birds, laid out once. `at` is a dozen sines and two
// questions to the tide.
