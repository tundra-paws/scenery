// src/world/shared/starlings.ts
import type { QualityTier, SeededRng } from 'threejs-scenes'
import { createSeededRng, smoothstep } from 'threejs-scenes/primitives'

import { elevationAt, hourAt } from './daylight.ts'
import type { Ground } from './ground.ts'
import type { Infield } from './infield.ts'

/**
 * How many birds come in of an evening, by tier. Every tier draws the same
 * birds in the same order and stops sooner. Enough that where the sheet
 * they fly in is seen edge on, or folds over itself, they cover the sky.
 */
const COUNT: Record<QualityTier, number> = { mobile: 2600, desktop: 5200, highEnd: 6400 }

/**
 * Where the murmuration wheels, as [x, height over the water, z]: over the
 * summit's western shoulder, where `hero` sees it against the glow the sun
 * leaves low in the west. Typed in, like a postcard, and like one it was
 * chosen by looking.
 */
const OVER = [ -11, 50, 62 ] as const

/** How far its middle drifts from there on its round, along x, up and along z. */
const DRIFT = [ 15, 4, 11 ] as const

/** Seconds for its middle to go once round, and where on the round it is at the start of the world. */
const LAP    = 80
const SETOUT = 1.2

/**
 * Which way its length lies, as an angle on the ground from +x toward +z, and
 * how far and how slowly it swings from there. At second ten it lies across
 * `hero`'s line of sight, so the postcard has it broadside.
 */
const LIE   = -0.84
const SWING = [ 0.7, 90 ] as const

/**
 * The sheet the birds fly in: half its length and its breadth, and how far
 * each breathes in and out. A murmuration is not a ball of birds but a
 * skin of them, a few deep: it reads dark where the eye looks along it and
 * pale where it looks through it.
 */
const SIZE   = [ 21, 13 ] as const
const BREATH = [ 0.22, 0.3 ] as const

/** How thick the skin is, either side of the sheet, and how much thicker it bunches where the surge crowds it. */
const SKIN  = 0.9
const BUNCH = 1.6

/**
 * The sheet's edge, as harmonics of the bearing from its middle: how far
 * each pushes it out or in, how many times it comes round, and how fast it
 * turns. Sharp, as a flock's is: no bird strays past it.
 */
const EDGE = [[ 0.24, 2, 0.13, 0.5 ], [ 0.16, 3, -0.09, 2 ], [ 0.08, 5, 0.21, 4.1 ]] as const

/**
 * The folds the sheet is thrown in: how high the long swell along it lifts
 * and drops it, and the cross fold over its breadth; and how high the roll
 * at its ends curls it up over itself. Where the sheet turns from the eye,
 * the birds in it crowd to a dark line.
 */
const SWELL = 7.5
const FOLD  = 3.6
const ROLL  = 5

/** How far the sheet is tipped up about its length, in radians, how far it rocks from that, and how fast. */
const TIP = [ 0.4, 0.3, 0.05 ] as const

/** The surge that runs along it, bunching the birds into darker bands, and how far apart the bands are. */
const SURGE = 3.4
const BANDS = 0.21

/** Seconds for a bird to go once round inside it, quickest and slowest. */
const CIRCUIT = [ 13, 19 ] as const

/**
 * The sun's height, in degrees, at which the birds start and finish each of
 * their passages: in from the sea after noon, down into the walls as the sun
 * goes, and up out of them and away as it comes up again.
 */
const COME  = [ 42, 28 ] as const
const ROOST = [ 2, -4.5 ] as const
const LEAVE = [ -3.5, 5 ] as const

/** The share of a passage over which the birds' starts are spread: each takes the rest of it for its own part. */
const STAGGER = 0.7

/** How far off, over the sea toward the land beyond, they come in from and go back to, and from which bearings (radians from -z toward +x). */
const AFAR    = [ 330, 430 ] as const
const BEARING = [ -1.75, -1.05 ] as const

/** How high over the wall's foot a bird goes into it. */
const LEDGE = 0.8

/** How high a bird climbs out of the wall at first light before it makes off: enough to clear the brae on its way west. */
const CLIMB = 20

/**
 * Where they roost: the stretch of the head-dyke under the brae, within
 * `REACH` of this place, which `hero` looks across. The cloud comes over it
 * first, gathering itself in, and `HIGH` over it the birds pour out of it.
 */
const ROOST_AT = { x: 22, z: 80 } as const
const REACH    = 12
const HIGH     = 20

/** The share of the roosting passage the cloud takes to come over the wall, and each bird's own drop into it. */
const GATHER = 0.35
const DROP   = 0.22

/** How far apart the walls are read when looking for chinks. */
const CHINK_STEP = 0.5

/** Wingbeats a second, and how far a wing goes up and down. */
const BEAT = [ 3.4, 4.4 ] as const
const FLAP = 0.55

/** Seconds over which a bird's heading is read, and how far it leans into a turn. */
const GLANCE = 0.08
const LEAN   = 0.35

const TAU = Math.PI * 2

/** Module-scope scratch, so a step allocates nothing. */
const here  = { x: 0, y: 0, z: 0 }
const ahead = { x: 0, y: 0, z: 0 }
const back  = { x: 0, y: 0, z: 0 }

/** A point in the world. */
export interface Point {
  x: number
  y: number
  z: number
}

/** One bird: its place in the murmuration, its wings, and where it comes from, roosts and goes. */
export interface Starling {

  /** How far out from the murmuration's axis it wheels (0 to 1), how high in it (-1 to 1), and where round its circuit it starts. */
  readonly reach: number
  readonly rise:  number
  readonly start: number

  /** Radians a second round its circuit. */
  readonly pace: number

  /** Wingbeats a second, and where in a beat it starts. */
  readonly beat:  number
  readonly phase: number

  /** Its turn in every passage: 0 the first to go, 1 the last. */
  readonly turn: number

  /** Out over the sea, where it comes in from of an evening and goes back to in the morning. */
  readonly from: Point
  readonly away: Point

  /** The chink in the walls it roosts in. */
  readonly roost: Point
}

/** Where the day has the birds: how far through each passage the sun's height is, once a step for all of them. */
export interface Hour {
  time: number

  /** 0 before the first bird has come in, 1 once the last has. */
  come: number

  /** 0 until the cloud starts toward the wall it roosts in, 1 once it is over it and the first bird drops. */
  settle: number

  /** 0 until the first goes down, 1 once the last is in the walls. */
  roost: number

  /** 0 until the first is up in the morning, 1 once the last has gone. */
  leave: number

  /** Whether the sun is in the west: the evening's passages, not the morning's. */
  evening: boolean
}

/** A bird in the air: where it is, which way it flies and how it holds its wings. `up` is false when it is in the walls or away. */
export interface Flight extends Point {
  up:    boolean
  yaw:   number
  pitch: number
  bank:  number
  wing:  number
}

/**
 * The island's starlings.
 *
 * Every afternoon they come in over the sea from the land beyond, a few at a
 * time, and gather into one cloud that wheels over the summit's shoulder
 * through the gold of the evening: folding, stretching, darkening in bands
 * where the birds bunch. As the sun goes they pour down into the walls, a
 * stream at a time, and are not seen again until first light, when they rise
 * out of the stones and go back over the water. Nobody keeps them.
 *
 * DOM-free and GPU-free, like the flock: the feature draws them where this
 * says, and a test can ask where every one of them is at any second.
 */
export interface Starlings {
  readonly birds: readonly Starling[]

  /** The day's passages at `time`. */
  at (time: number, out: Hour): Hour

  /** Where a bird is at the hour given, and how it flies. */
  fly (bird: Starling, hour: Hour, out: Flight): Flight
}

/** The walls the birds roost in, and the land under them. */
interface Site {
  ground:  Ground
  infield: Infield
}

/** A share of a passage that has got `through`, for a bird whose turn is `turn`. */
function partOf (through: number, turn: number): number {
  return Math.min(1, Math.max(0, (through - turn * STAGGER) / (1 - STAGGER)))
}

/** How far the sun's height has gone from `from` toward `to`, from 0 to 1. */
function between (elevation: number, [ from, to ]: readonly [number, number]): number {
  return Math.min(1, Math.max(0, (elevation - from) / (to - from)))
}

/** How far out the sheet's edge is at `bearing` from its middle, at `time`: 1 on average. */
function edgeAt (bearing: number, time: number): number {
  return EDGE.reduce((edge, [ far, times, pace, phase ]) => edge + far * Math.sin(times * bearing + pace * time + phase), 1)
}

/**
 * Where in the murmuration a bird is at `time`, into `out`: on its round,
 * or as far over the roost as it has `settle`d.
 *
 * Each bird keeps its place in a sheet and goes round in it, the sheet's
 * edge carried with it as it goes. The sheet itself is thrown in folds that
 * travel along and across it, and rolls up at its ends; a surge runs down
 * its length and crowds the birds into bands. Nothing is seen of it but
 * the birds, and they are dark where it folds, bunches or lies edge on.
 */
function wheel (bird: Starling, time: number, settle: number, roost: Point, out: Point): Point {
  const lap   = TAU * time / LAP + SETOUT
  const midX  = OVER[0] + DRIFT[0] * Math.cos(lap)
  const midY  = OVER[1] + DRIFT[1] * Math.sin(lap * 2)
  const midZ  = OVER[2] + DRIFT[2] * Math.sin(lap)
  const along = LIE + SWING[0] * Math.sin(TAU * (time - 10) / SWING[1])
  const tight = 1 - 0.5 * settle

  const long  = SIZE[0] * tight * (1 + BREATH[0] * Math.sin(time * 0.11 + 0.4))
  const broad = SIZE[1] * tight * (1 + BREATH[1] * Math.sin(time * 0.07 + 4.2))
  const round = bird.start + bird.pace * time
  const reach = bird.reach * edgeAt(round, time)

  let x = Math.cos(round) * reach * long
  let z = Math.sin(round) * reach * broad

  // The surge: it crowds the birds along the sheet, and where it crowds them the skin is thicker.
  const crowd = Math.sin(x * BANDS - time * 0.9)

  x += SURGE * crowd

  // The sheet's folds, and its ends rolled up.
  const end = Math.max(0, Math.abs(x) / (long + SURGE) - 0.45) / 0.55
  let y     = SWELL * Math.sin(x * 0.15 + time * 0.27) * Math.cos(z * 0.1 - time * 0.19 + 0.7) * tight
  y        += FOLD * Math.sin(x * 0.11 + z * 0.19 + time * 0.31)
  y        += ROLL * end * end * tight
  y        += bird.rise * SKIN * (1 + BUNCH * Math.max(0, -Math.cos(x * BANDS - time * 0.9)))

  z -= ROLL * 0.6 * end * end * Math.sign(z)

  // The sheet is tipped up about its length, rocking slowly: the eye looks through some of it and along the rest.
  const tip    = TIP[0] + TIP[1] * Math.sin(time * TIP[2] + 1.9)
  const tipped = z * Math.cos(tip) - y * Math.sin(tip)

  y = y * Math.cos(tip) + z * Math.sin(tip)
  z = tipped

  out.x = midX + (roost.x - midX) * settle + x * Math.cos(along) - z * Math.sin(along)
  out.y = midY + (roost.y + HIGH - midY) * settle + y
  out.z = midZ + (roost.z - midZ) * settle + x * Math.sin(along) + z * Math.cos(along)

  return out
}

/** Where a bird is at the hour, into `out`; false when it is in the walls or away over the sea. `roost` is the wall's foot under where the cloud gathers. */
function place (bird: Starling, hour: Hour, time: number, roost: Point, out: Point): boolean {
  if (hour.evening) {
    const come = partOf(hour.come, bird.turn)
    const drop = Math.min(1, Math.max(0, (hour.roost - GATHER - bird.turn * (1 - GATHER - DROP)) / DROP))

    if (come <= 0 || drop >= 1)
      return false

    wheel(bird, time, hour.settle, roost, out)

    if (come < 1) {
      // In over the water, straight for where the cloud is, slowing as it joins.
      const join = 1 - (1 - come) ** 2

      out.x = bird.from.x + (out.x - bird.from.x) * join
      out.y = bird.from.y + (out.y - bird.from.y) * join
      out.z = bird.from.z + (out.z - bird.from.z) * join
    }

    if (drop > 0) {
      // Out of the cloud and down into its chink, in a coiling stream.
      const over = smoothstep(0, 0.6, drop)
      const down = smoothstep(0.1, 1, drop) ** 1.4
      const coil = 2 * (1 - drop) * over

      out.x += (bird.roost.x - out.x) * over + coil * Math.cos(drop * 8 + bird.start)
      out.z += (bird.roost.z - out.z) * over + coil * Math.sin(drop * 8 + bird.start)
      out.y += (bird.roost.y - out.y) * down
    }

    return true
  }

  const leave = partOf(hour.leave, bird.turn)

  if (leave <= 0 || leave >= 1)
    return false

  // Up out of the wall first, and then away, quicker as it goes.
  const up  = smoothstep(0, 0.35, leave)
  const off = smoothstep(0.1, 1, leave) ** 2

  out.x = bird.roost.x + (bird.away.x - bird.roost.x) * off
  out.y = bird.roost.y + CLIMB * up + (bird.away.y - bird.roost.y - CLIMB) * off
  out.z = bird.roost.z + (bird.away.z - bird.roost.z) * off

  return true
}

/** A point out over the sea toward the land beyond. */
function afar (rng: SeededRng): Point {
  const bearing  = rng.range(BEARING[0], BEARING[1])
  const distance = rng.range(AFAR[0], AFAR[1])

  return { x: Math.sin(bearing) * distance, y: rng.range(30, 60), z: -Math.cos(bearing) * distance }
}

/** Places along the walls, `CHINK_STEP` apart, within `REACH` of where they roost. */
function chinks ({ ground, infield }: Site): Point[] {
  return infield.runs.flatMap(run => run.slice(1).flatMap((to, index) => {
    const from  = run[index]!
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / CHINK_STEP)

    return Array.from({ length: steps }, (_, step) => {
      const x = from.x + (to.x - from.x) * step / steps
      const z = from.z + (to.z - from.z) * step / steps

      return { x, y: ground.heightAt(x, z) + LEDGE, z }
    })
  })).filter(({ x, z }) => Math.hypot(x - ROOST_AT.x, z - ROOST_AT.z) < REACH)
}

export function createStarlings (site: Site, seed: number, tier: QualityTier): Starlings {
  const rng   = createSeededRng(seed).fork('starlings')
  const holes = chinks(site)
  const roost = { ...ROOST_AT, y: site.ground.heightAt(ROOST_AT.x, ROOST_AT.z) }
  const birds = Array.from({ length: COUNT[tier] }, (_, index): Starling => {
    const draw = rng.fork(`bird:${index}`)

    return {
      reach: Math.sqrt(draw.range(0.0004, 1)) * (1 - 0.05 * draw.next()),
      rise:  (draw.range(-1, 1) + draw.range(-1, 1)) / 2,
      start: draw.range(0, TAU),
      pace:  TAU / draw.range(CIRCUIT[0], CIRCUIT[1]),
      beat:  TAU * draw.range(BEAT[0], BEAT[1]),
      phase: draw.range(0, TAU),
      turn:  draw.range(0, 1),
      from:  afar(draw),
      away:  afar(draw),
      roost: holes[draw.int(0, holes.length - 1)]!,
    }
  })

  return {
    birds,

    at (time, out) {
      const elevation = elevationAt(time)
      const hour      = hourAt(time) % TAU

      out.time    = time
      out.evening = (hour + TAU) % TAU < Math.PI
      out.come    = between(elevation, COME)
      out.roost   = between(elevation, ROOST)
      out.settle  = smoothstep(0, GATHER, out.roost)
      out.leave   = between(elevation, LEAVE)

      return out
    },

    fly (bird, hour, out) {
      out.up = place(bird, hour, hour.time, roost, here)

      if (!out.up)
        return out

      // Its heading and its lean, read from where it was a moment ago and will be in a moment.
      place(bird, hour, hour.time + GLANCE, roost, ahead)
      place(bird, hour, hour.time - GLANCE, roost, back)

      const dx    = ahead.x - back.x
      const dz    = ahead.z - back.z
      const yaw   = Math.atan2(dz, dx)
      const swing = Math.atan2(ahead.z - here.z, ahead.x - here.x) - Math.atan2(here.z - back.z, here.x - back.x)

      out.x     = here.x
      out.y     = here.y
      out.z     = here.z
      out.yaw   = yaw
      out.pitch = Math.atan2(ahead.y - back.y, Math.hypot(dx, dz))
      out.bank  = Math.max(-1, Math.min(1, Math.atan2(Math.sin(swing), Math.cos(swing)) * LEAN / GLANCE))
      out.wing  = FLAP * Math.sin(hour.time * bird.beat + bird.phase) * smoothstep(-0.3, 0.3, Math.sin(hour.time * 0.6 + bird.phase))

      return out
    },
  }
}

// perf: build draws a dozen numbers a bird and reads the walls once. A step
// is the sun's height once, and for each bird up three places in the cloud (a
// dozen sines each) and three arctangents: some 7k places on desktop.
