// src/world/shared/spray.ts
import { hash2, smoothstep } from 'threejs-scenes/primitives'

import type { Footing } from './wash.ts'
import { RANGE } from './tide.ts'
import { lastCrest } from './swell.ts'
import type { Wind } from './wind.ts'

/**
 * How far upwind of a stone the sea is looked at, past its waterline, and
 * how deep it must be there at low water for the swell to come at the stone
 * whole: shallower, and it has broken on the way in.
 */
const OPEN_AT = 2.5
const OPEN    = 0.35

/** The deepest water upwind that counts for more: past it a stone is as exposed as it gets. */
const OPENEST = 1.6

/** The least a stone stands out of the sea at low water to throw spray, and the waterline past which a bigger one throws no more. */
const LEAST   = 0.2
const BIGGEST = 1.8

/** How far apart two stones that throw spray stand at least: one is enough for a stretch of shore. */
const APART = 3.2

/** Gravity on a drop, and how fast the biggest burst leaves the water. */
const GRAVITY = 9.8
const THROW   = 9.5

/** Seconds a puff of spray lasts, and the part of that over which the puffs of one burst go up, one after another. */
const LIFE    = 1.9
const STAGGER = 0.3

/** How much of the wind's speed carries the spray over the stone, and how much a puff wanders off the burst's line. */
const CARRY = 0.22
const STRAY = 0.7

/** How far off the stone's waterline a burst stands, and how much further out its middle goes as it rises; and how much wider it fans along the stone by its end. */
const OFF = 0.35
const FAN = 4

/** A puff's radius as it leaves the water, and at its fullest, in a burst at full strength. */
const BORN = 0.15
const FULL = 0.55

/** Of the crests that come at a stone, the part that only wash it and throw nothing. */
const QUIET = 0.25

/** A stone the swell breaks on: where it stands, its waterline at high water and at low, and how open the sea is in front of it (0 to 1). */
export interface Site {
  x:      number
  z:      number
  radius: number
  ebbed:  number
  open:   number
}

/** One puff of spray now: its middle, its radius (0 when there is none), and a turn of its own. */
export interface Puff {
  x:    number
  y:    number
  z:    number
  size: number
  turn: number
}

/**
 * The stones the swell breaks on, out of everything standing in the sea:
 * the ones still standing in it at low water with open water in front of
 * them, where it comes in, biggest and in the deepest water first, no two within
 * `APART`, and no more than `count`. `depth` is how deep the water is at a
 * place at high water.
 */
export function findSites (footings: readonly Footing[], depth: (x: number, z: number) => number, wind: readonly [number, number], count: number): Site[] {
  const scored = footings
    .filter(footing => footing.ebbed > LEAST)
    .map(footing => {
      const reach = Math.max(footing.radius, footing.ebbed) + OPEN_AT
      const water = depth(footing.x - wind[0] * reach, footing.z - wind[1] * reach) - RANGE

      return { ...footing, open: Math.min(1, Math.max(0, (water - OPEN) / (OPENEST - OPEN))), water }
    })
    .filter(site => site.open > 0)
    .sort((one, two) => Math.min(two.ebbed, BIGGEST) * two.water - Math.min(one.ebbed, BIGGEST) * one.water)

  const sites: Site[] = []

  for (const site of scored) {
    if (sites.length >= count)
      break

    if (sites.every(other => Math.hypot(other.x - site.x, other.z - site.z) >= APART))
      sites.push({ x: site.x, z: site.z, radius: site.radius, ebbed: site.ebbed, open: site.open })
  }

  return sites
}

/**
 * Where one puff of a stone's spray is at `time`, written into `out`: each
 * crest of the long train that reaches the stone (`lastCrest`) throws a
 * burst up its weather side, as strong as that crest and the stone's
 * openness make it, and the wind carries it over the stone as it falls back.
 * `ebb` is how far the sea now stands under high water, and `level` where.
 * A pure function of time, as the smoke is.
 */
export function sprayAt (site: Site, which: number, puffs: number, { direction: wind, speed }: Pick<Wind, 'direction' | 'speed'>, time: number, ebb: number, level: number, out: Puff): Puff {
  const waterline      = site.radius + (site.ebbed - site.radius) * (ebb / RANGE)
  const { ago, crest } = lastCrest(wind, site.x, site.z, time)
  const salt           = site.x * 7.1 + site.z * 3.3
  const strength       = hash2(crest, salt)
  const life           = LIFE * (0.8 + 0.4 * hash2(which, crest + salt))
  const age            = (ago - which / puffs * STAGGER * LIFE) / life

  out.size = 0

  if (waterline <= 0.05 || strength < QUIET || age <= 0 || age >= 1)
    return out

  // Up the weather side of the stone, off its face, spread along it and
  // fanning as it goes, each puff thrown harder or softer than the burst:
  // the first and lowest biggest, the last and highest finest.
  const force  = (0.6 + 0.4 * (strength - QUIET) / (1 - QUIET)) * (0.6 + 0.4 * site.open) * Math.min(1, waterline / BIGGEST + 0.5)
  const fan    = hash2(which + 0.3, crest) - 0.5
  const across = fan * (1.6 * waterline + FAN * Math.sqrt(age))
  const thrown = THROW * force * (0.3 + 0.7 * Math.sqrt(hash2(crest + 0.7, which)))
  const gone   = age * life
  const off    = waterline + OFF + OFF * 3 * age * (1 - age) - CARRY * speed * gone - (hash2(which, crest + 0.9) - 0.3) * STRAY * age
  const fullAt = smoothstep(0, 0.3, age) * (1 - smoothstep(0.55, 1, age))
  const grain  = 1.15 - 0.55 * which / puffs

  out.size = force * grain * (BORN + (FULL - BORN) * fullAt) * smoothstep(0, 0.08, age) * (1 - smoothstep(0.7, 1, age))
  out.x    = site.x - wind[0] * off - wind[1] * across
  out.z    = site.z - wind[1] * off + wind[0] * across
  out.y    = Math.max(level + out.size * 0.2, level + thrown * gone - GRAVITY * 0.5 * gone * gone)
  out.turn = hash2(crest, which + 0.5) * Math.PI * 2 + gone

  return out
}

// perf: trivial — a few hashes and one look at the swell's phase a puff a
// step; the sites are found once, from the footings and the land's height.
