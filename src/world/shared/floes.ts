// src/world/shared/floes.ts
import { abs, dot, float, floor, fract, fwidth, length, max, min, mix, mx_noise_float, select, smoothstep, vec2, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import { smoothstep as eased } from 'threejs-scenes/primitives'

import { SHOAL } from './gannets.ts'

/**
 * The bay's ice: pancakes, the round plates a hard frost makes of the sea
 * where the swell keeps it from setting into a sheet, their rims rucked up
 * white where they knock together, grey slush between them.
 *
 * How far apart their middles lie, in world units; how far across a plate is
 * at most, as a part of that (each is some of that, by its own luck); the slush between two plates where they are
 * packed, as a part of it; and how broad the rim is.
 */
export const PANCAKE = 2.1

const ROUND = 0.5
const GAP   = 0.05
const RIM   = 0.11

/**
 * Where the sea is iced: all of it over the island's shelf, as deep as this
 * at high water, thinning out to open water this deep. The sea is a little
 * shallower than that all round past the land's square: the bay is packed,
 * and the sound is floes in fields with open water between.
 */
export const PACK = [ 4.6, 7.4 ] as const

/** How far, in depth, the ragged edge of the pack wanders either way, and how coarse that is. */
export const WANDER       = 1.7
export const WANDER_PITCH = 0.018

/**
 * The leads: open water winding through the pack where the ice has drawn
 * apart, along the zero of a slow noise: its pitch, and the part of the
 * noise's swing that is open. One pale field broken by a few dark lines.
 */
const LEAD_PITCH = 0.034
const LEAD_WIDE  = 0.1

/**
 * Where the gannets fish the sea is kept open: the shoal stirs it, and a bird
 * folding into it wants water, not ice. Open this far round the shoal, and
 * packed again this far out.
 */
export const POOL = [ 4, 8.5 ] as const

/**
 * What the ebb leaves on the strand: plates the falling tide set down where
 * it went from, as much of a pack as this, from just over where the sea now
 * stands to just under high water.
 */
const STRANDED = 0.6
const SET_DOWN = [ 0.06, 0.05, -0.12 ] as const

/** How far the pack drifts before the wind in a second, in world units: slow enough that only somebody watching a while sees it. */
export const DRIFT = 0.035

/**
 * How much of a plate's own white shows in its middle against its rim: the
 * middle is flooded and grey, the rim is new ice heaped up and catches
 * the light.
 */
const MIDDLE = 0.8

/** What the ice is at a place on the sea. */
export interface Pancakes {

  /** How much of the place is a plate, 0 in slush or open water, 1 on ice. */
  plate: Node<'float'>

  /** How much of a plate's rim it is: the white of it. */
  rim: Node<'float'>

  /** How much of the water here is slush: the pack's grey, which the swell lifts but no ripple runs through. */
  slush: Node<'float'>
}

/** Three numbers from 0 to 1 for a cell, the same every time: where its plate's middle lies in it, and which plate it is. */
function hashOf (cell: Node<'vec2'>): Node<'vec3'> {
  const p = fract(vec3(cell.x, cell.y, cell.x).mul(vec3(0.1031, 0.103, 0.0973)))
  const q = p.add(dot(p, p.yxz.add(33.33)))

  return fract(q.xxy.add(q.yzz).mul(q.zyx))
}

/**
 * How much of the sea is iced, by its depth at high water and by `wander`,
 * a number from -1 to 1 that moves the pack's edge in and out: 1 packed, 0
 * open. The same rule as `coverOn`, for the tests.
 */
export function coverFor (depth: number, wander: number): number {
  return 1 - eased(PACK[0], PACK[1], depth + wander * WANDER)
}

/** `coverFor` on the sea, from its depth at high water, at a place as the pack has drifted and as it stands: the gannets' pool keeps its place. */
export function coverOn (drifted: Node<'vec2'>, at: Node<'vec2'>, depth: Node<'float'>): Node<'float'> {
  const wander = mx_noise_float(vec3(drifted.mul(WANDER_PITCH), float(1.7))).mul(1.6)

  return smoothstep(PACK[0], PACK[1], depth.add(wander.mul(WANDER))).oneMinus()
    .mul(smoothstep(POOL[0], POOL[1], length(at.sub(vec2(SHOAL.x, SHOAL.z)))))
}

/** The plates the ebb has left on the strand, by the land's height over high water and how far the sea is now under it. */
export function strandedOn (at: Node<'vec2'>, over: Node<'float'>, ebb: Node<'float'>): Pancakes {
  const bared = smoothstep(ebb.negate(), ebb.negate().add(SET_DOWN[0]), over).mul(smoothstep(SET_DOWN[1], SET_DOWN[2], over))

  return pancakesOn(at, bared.mul(STRANDED))
}

/**
 * The plates at a place, `cover` of them there (1 the bay's pack, less
 * toward its edge, where fewer and smaller lie in more water).
 *
 * Cells round scattered middles, nearest and next nearest found by hand
 * over the nine round the place, unrolled: a plate is what is far enough
 * from the line between two middles and near enough its own, which rounds
 * its corners off. Where a plate is under a few pixels there is no plate to
 * draw, only moire, so far off they even out to the share of the sea they
 * cover.
 */
export function pancakesOn (at: Node<'vec2'>, cover: Node<'float'>): Pancakes {
  const place = at.div(PANCAKE)
  const base  = floor(place)
  const part  = place.sub(base)

  let first: Node<'float'>  = float(8)
  let second: Node<'float'> = float(8)
  let which: Node<'float'>  = float(0)

  for (let row = -1; row <= 1; row += 1)
    for (let column = -1; column <= 1; column += 1) {
      const step   = vec2(column, row)
      const hash   = hashOf(base.add(step))
      const middle = step.add(hash.xy.mul(0.76).add(0.12))
      const away   = length(middle.sub(part))
      const nearer = away.lessThan(first)

      second = select(nearer, first, min(second, away))
      which  = select(nearer, hash.z, which)
      first  = min(first, away)
    }

  // Toward the pack's edge, fewer plates, and those smaller.
  const here   = smoothstep(which.sub(0.04), which.add(0.04), cover.mul(1.08))
  const across = mix(ROUND * 0.55, ROUND, cover).mul(fract(which.mul(7.31)).mul(0.35)
    .add(0.65))
  const pixel = length(fwidth(place))
  const soft  = max(pixel.mul(1.5), 0.02)
  const edge  = min(second.sub(first).mul(0.5)
    .sub(GAP), across.sub(first))

  const plate = smoothstep(0, soft, edge).mul(here)
  const rim   = smoothstep(RIM, RIM * 0.3, edge).mul(plate)

  // The leads, drifting with the pack.
  const lead = smoothstep(LEAD_WIDE, LEAD_WIDE * 0.45, abs(mx_noise_float(vec3(at.mul(LEAD_PITCH), float(4.1)))))

  // Far off, the average: a plate covers about half its cell, and a third of that is rim.
  const kept   = smoothstep(0.55, 0.22, pixel)
  const shown  = mix(cover.mul(0.62), plate, kept).mul(lead.oneMinus())
  const ringed = mix(cover.mul(0.2), rim, kept).mul(lead.oneMinus())

  return { plate: shown, rim: ringed, slush: cover.mul(lead.oneMinus()) }
}

/** The white of a plate, as a part of the foam's: its rim all of it, its flooded middle less. */
export function plateWhite (pancakes: Pancakes): Node<'float'> {
  return mix(MIDDLE, 1, pancakes.rim.div(max(pancakes.plate, 1e-3)).clamp(0, 1))
}

// perf: nine cells' hashes and distances and two noises a fragment, only
// where it is asked for: the sea's and the strand's.
