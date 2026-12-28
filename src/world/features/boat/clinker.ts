// src/world/features/boat/clinker.ts
import { abs, clamp, float, fract, max, min, mix, pow, smoothstep, uniform, vec2 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import type { Seen, Surface } from '../../shared/surface.ts'
import { kept, timber } from '../../shared/surface.ts'
import { BEAM, DRAFT, FREEBOARD, LENGTH, SECTION, STEM } from './hull.ts'


/**
 * The strakes a side, keel to gunwale: the planks a boat of this size is
 * built of, each lapped over the one below it and riveted through the lap.
 */
const STRAKES = 8

/**
 * How far a strake's lower edge stands proud of the plank under it, in
 * units; how much of a strake's width the bevel under that edge takes,
 * where the light does not reach; and how dark it is there.
 */
const LAP   = 0.022
const LAND  = 0.16
const UNDER = 0.4

/** The rivets along every land: how many a unit along the boat, how big, and how much paler than the tar, where the iron shows. */
const RIVETS = 4.6
const RIVET  = 0.012
const IRON   = 0.18

/** How far off the planking's own line a place may be and still be planking, in units: the facets between stations miss the curve by about that. */
const NEAR = [ 0.06, 0.12 ] as const

/** Where a place is on the planking: how far up the side, and whether it is on it at all. */
interface Lines {
  up: Node<'float'>
  on: Node<'float'>
}

/** A number a node, as three's power wants it. */
function power (base: Node<'float'>, exponent: number): Node<'float'> {
  return pow(base, float(exponent))
}

/**
 * Where the planking is, in the hull's own frame (x forward, y up from the
 * waterline, z to starboard; `hull.ts`): how far up its side a place is,
 * keel (0) to gunwale (1), and how near it is to the planking at all (1 on
 * it, 0 off it: a thwart, an oar, the mast, a fish in the hold).
 */
function lines (at: Node<'vec3'>): Lines {
  const along = clamp(at.x.div(LENGTH / 2), -1, 1)
  const far   = abs(along)
  const keel  = power(far, 4.5).mul(DRAFT + STEM * 0.42)
    .sub(DRAFT)
  const sheer   = power(far, 2.4).mul(STEM - FREEBOARD)
    .add(FREEBOARD)
  const up                  = clamp(at.y.sub(keel).div(sheer.sub(keel)), 0, 1)
  const [ , low, mid, top ] = SECTION

  // The section's three planks, read back from how far up the side: how far out the side is there.
  const out = mix(
    mix(up.div(low[1]).mul(low[0]), up.sub(low[1]).div(mid[1] - low[1])
      .mul(mid[0] - low[0])
      .add(low[0]), smoothstep(low[1] - 0.001, low[1] + 0.001, up)),
    up.sub(mid[1]).div(top[1] - mid[1])
      .mul(top[0] - mid[0])
      .add(mid[0]),
    smoothstep(mid[1] - 0.001, mid[1] + 0.001, up),
  )
  const beam = max(0.02, power(power(far, 2.3).oneMinus()
    .max(0), 0.85).mul(BEAM / 2))
  const off  = abs(abs(at.z).sub(beam.mul(out)))

  return { up, on: smoothstep(NEAR[1], NEAR[0], off).mul(smoothstep(1, 0.97, up)) }
}

/**
 * A clinker-built hull: the timber's own grain, and over it its strakes,
 * each a plank's width up the side, its lower edge lapped proud over the
 * one below and shadowed under, a row of rivets through every land. Read
 * in the hull's own space (`inItself`), so it goes where she goes.
 *
 * `planked` says how much of it a material shows: 1 on a boat, 0 on the
 * pier's gear, which is the boat's program (`features/pier`) and must stay
 * so. Off the planking (a thwart, an oar) it is plain timber.
 */
export function clinker (seen: Seen, planked: Node<'float'>): Surface {
  const wood       = timber(seen)
  const { up, on } = lines(seen.at)
  const strake     = up.mul(STRAKES)
  const across     = fract(strake)
  const shown      = on.mul(planked).mul(kept(seen, STRAKES / (FREEBOARD + DRAFT)))
  const land       = smoothstep(1 - LAND, 1, across)
  const rivet      = smoothstep(RIVET, RIVET * 0.5, vec2(fract(seen.at.x.mul(RIVETS)).sub(0.5)
    .div(RIVETS), across.sub(0.06).mul((FREEBOARD + DRAFT) / STRAKES))
    .length())
    .mul(kept(seen, RIVETS * 4))
  const height   = across.oneMinus().add(land)
    .mul(LAP)
    .add(rivet.mul(0.004))

  return {
    colour: plain => wood.colour(plain).mul(land.mul(-UNDER).add(1)
      .mul(rivet.mul(IRON).add(1))
      .sub(1)
      .mul(shown)
      .add(1)),
    height: wood.height.add(height.mul(shown)),

    lamplit: true,
  }
}

/** How much of the clinker a material shows, as a uniform: two materials told different amounts are still one program. */
export function planking (amount: number): Node<'float'> {
  return min(uniform(amount), 1) as unknown as Node<'float'>
}

// perf: per fragment, the timber's three noises and some twenty arithmetic
// operations for the hull's lines, its strake and its rivets. Off the
// boats it is multiplied by nothing, and still paid for.
