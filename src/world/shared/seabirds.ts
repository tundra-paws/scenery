// src/world/shared/seabirds.ts
import type { QualityTier, SeededRng } from 'threejs-scenes'
import { createSeededRng, smoothstep } from 'threejs-scenes/primitives'

import type { Skerry } from './skerry.ts'
import type { Point, Wreck } from './wreck.ts'

/** How many scarfs stand on the skerry, and how many eiders ride the bay. A phone gets the idea of them. */
const SCARFS: Record<QualityTier, number> = { mobile: 4, desktop: 7, highEnd: 7 }
const EIDERS: Record<QualityTier, number> = { mobile: 4, desktop: 7, highEnd: 9 }

/**
 * And how many stand on the wreck: on the heads of her stem, her mast's
 * stump and her frames, which the flood never covers. A head has to stand
 * this far over high water to be dry at the top of the tide, and this far
 * from the next bird's.
 */
const ABOARD: Record<QualityTier, number> = { mobile: 2, desktop: 4, highEnd: 4 }
const PERCH                               = { dry: 0.7, apart: 1.7 } as const

/**
 * A scarf's day: it stands with its wings held out to dry for most of a
 * round of so many seconds, folds them for this part of it, and takes this
 * long over either; it begins this far through its round, so that at second
 * ten, when every postcard is taken, every wing is out. Its hour to fold them for the night is the sun's height,
 * in degrees; each has its own between these.
 */
const DRIES = { round: [ 52, 88 ], folded: [ 0.16, 0.3 ], takes: 3.2, begins: [ 0.34, 0.76 ]} as const
const NIGHT = [ -3, 1.5 ] as const
const DUSK  = 2.5

/**
 * Where the eiders ride, typed in to fit `hero`: the one pocket of the bay
 * that frame shows, between the skerry and the boat's berth, inshore of her
 * way home and deep at the bottom of the ebb (`seabirds.test.ts` holds
 * both). The raft's middle goes slowly round a place, this far each way, in
 * so many seconds; a bird keeps within this of the middle.
 */
export const RAFT = { x: 66.8, z: 79.8, reach: [ 0.8, 0.5 ], round: 170, spread: 1.25, apart: 0.62 } as const

/** How far a bird strays from its place in the raft, and how far its head swings off the wind. */
const STRAY = 0.22
const IDLES = 0.75

/** A place a bird stands: on the rock, or on a timber's head. */
interface Roost {
  x: number
  y: number
  z: number
}

/** The wreck, to a bird: her bones, and the height of the sea at the top of the tide, which a perch has to clear. */
interface Stranded {
  bones:     Wreck
  highWater: number
}

/** A scarf: where it stands on the rock and which way, how big, and its own time. */
export interface Scarf {
  readonly x:    number
  readonly y:    number
  readonly z:    number
  readonly yaw:  number
  readonly size: number

  /** Seconds its round of drying and folding takes, where in it the bird begins, the part of it its wings are folded, and the sun's height it folds them under for the night. */
  readonly round:  number
  readonly phase:  number
  readonly folded: number
  readonly night:  number
}

/** How a scarf holds itself at one moment. */
export interface Stance {

  /** Its wings: 1 held out to dry, 0 folded. */
  spread: number

  /** How far its head is turned, in radians, and how far its wings are fanned off where they are held. */
  look: number
  fan:  number
}

/** An eider: its place in the raft from the raft's middle, how big, its own time, and whether it is a drake. */
export interface Eider {
  readonly aside: readonly [number, number]
  readonly size:  number
  readonly phase: number
  readonly drake: boolean
}

/** Where an eider is at one moment, on the level sea: the swell and the tide are the drawer's. */
export interface Afloat {
  x:   number
  z:   number
  yaw: number

  /** 1 when its head is laid back to sleep. */
  tucked: number
}

/**
 * What the sea sends: scarfs on the skerry and on the wreck's bones,
 * standing with their wings held out to dry, and a raft of eiders riding
 * the bay.
 *
 * A layout and a clock, DOM-free and GPU-free like the seals': the feature
 * draws it and the tests ask it where everything is. Nobody's, like the
 * seals; they keep their own hours, which are the sun's.
 */
export interface Seabirds {
  readonly scarfs: readonly Scarf[]
  readonly eiders: readonly Eider[]

  /** The scarfs that stand on the wreck's bones, highest first: none, with no wreck. */
  readonly aboard: readonly Scarf[]

  /** How `scarf` holds itself at `time`, the sun `elevation` degrees up. */
  stance (scarf: Scarf, time: number, elevation: number, out: Stance): Stance

  /** Where `eider` is at `time`, and whether it sleeps. */
  afloat (eider: Eider, time: number, elevation: number, out: Afloat): Afloat
}

/** 0 outside a spell from `from` to `to`, 1 inside it, eased over `ease` at both ends. */
function spell (at: number, from: number, to: number, ease: number): number {
  return smoothstep(from, from + ease, at) * (1 - smoothstep(to - ease, to, at))
}

/** A scarf on each of `roosts`: each head to wind, more or less, as a bird drying its wings stands. */
function standOn (roosts: readonly Roost[], upwind: number, rng: SeededRng): Scarf[] {
  return roosts.map((roost): Scarf => ({
    x:      roost.x,
    y:      roost.y,
    z:      roost.z,
    yaw:    upwind + rng.range(-0.4, 0.4),
    size:   rng.range(0.92, 1.1),
    round:  rng.range(...DRIES.round),
    phase:  rng.range(...DRIES.begins),
    folded: rng.range(...DRIES.folded),
    night:  rng.range(...NIGHT),
  }))
}

/**
 * Where a bird can stand on the wreck, highest first: the head of her
 * stem, the top of her mast's stump, and the heads of her frames, such as
 * stand clear of high water and of each other.
 */
export function findPerches ({ stem, mast, frames }: Wreck, highWater: number): Roost[] {
  const heads   = [ stem.at(-1)!, mast[1], ...frames.flatMap(frame => [ frame.low.at(-1), frame.high.at(-1) ]) ].filter((head): head is Point => head !== undefined)
  const perches = [] as Roost[]

  for (const [ x, y, z ] of heads.sort((a, b) => b[1] - a[1]))
    if (y >= highWater + PERCH.dry && perches.every(other => Math.hypot(other.x - x, other.y - y, other.z - z) >= PERCH.apart))
      perches.push({ x, y, z })

  return perches
}

/** The eiders' places in the raft: each looked for until it is clear of the others, drakes and ducks turn about. */
function gatherEiders (seed: number, count: number): Eider[] {
  const rng             = createSeededRng(seed).fork('seabirds:eiders')
  const eiders: Eider[] = []

  for (let tries = 0; eiders.length < count && tries < count * 40; tries += 1) {
    const round = rng.range(0, Math.PI * 2)
    const far   = RAFT.spread * Math.sqrt(rng.next())
    const aside = [ Math.cos(round) * far, Math.sin(round) * far * 0.7 ] as const

    if (eiders.every(other => Math.hypot(other.aside[0] - aside[0], other.aside[1] - aside[1]) >= RAFT.apart))
      eiders.push({ aside, size: rng.range(0.92, 1.08), phase: rng.range(0, Math.PI * 2), drake: eiders.length % 5 !== 2 && eiders.length % 5 !== 4 })
  }

  return eiders
}

export function createSeabirds (skerry: Skerry, wind: readonly [number, number], seed: number, tier: QualityTier, wreck?: Stranded): Seabirds {
  // A bird at rest looks into the wind: as three turns it about the upright.
  const upwind = Math.atan2(wind[1], -wind[0])

  return {
    scarfs: standOn(skerry.roosts.slice(0, SCARFS[tier]), upwind, createSeededRng(seed).fork('seabirds:scarfs')),
    eiders: gatherEiders(seed, EIDERS[tier]),
    aboard: wreck ? standOn(findPerches(wreck.bones, wreck.highWater).slice(0, ABOARD[tier]), upwind, createSeededRng(seed).fork('seabirds:aboard')) : [],

    stance (scarf, time, elevation, out) {
      const at    = ((time / scarf.round + scarf.phase) % 1 + 1) % 1
      const takes = DRIES.takes / scarf.round
      const day   = smoothstep(scarf.night, scarf.night + DUSK, elevation)

      out.spread = day * (1 - spell(at, 0, scarf.folded, takes))
      out.look   = 0.6 * Math.sin(time * 0.19 + scarf.phase * 9) * Math.sin(time * 0.053 + scarf.phase * 4)
      out.fan    = out.spread * 0.07 * Math.sin(time * 1.7 + scarf.phase * 20)

      return out
    },

    afloat (eider, time, elevation, out) {
      const round = time * Math.PI * 2 / RAFT.round
      const awake = smoothstep(NIGHT[0], NIGHT[1] + DUSK, elevation)

      // The raft's middle goes round; each bird keeps its place in it, never quite.
      out.x      = RAFT.x + RAFT.reach[0] * Math.cos(round) + eider.aside[0] + STRAY * Math.sin(time * 0.11 + eider.phase)
      out.z      = RAFT.z + RAFT.reach[1] * Math.sin(round) + eider.aside[1] + STRAY * Math.cos(time * 0.083 + eider.phase * 2)
      out.yaw    = upwind + awake * IDLES * Math.sin(time * 0.047 + eider.phase) + 0.2 * Math.sin(time * 0.21 + eider.phase * 3)
      out.tucked = 1 - awake

      return out
    },
  }
}

// perf: trivial — a score of birds, laid out once. `stance` and `afloat` are
// half a dozen sines each.
