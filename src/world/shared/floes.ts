// src/world/shared/floes.ts
import { dot, float, floor, fract, fwidth, length, max, min, mix, mx_noise_float, normalize, pow, select, smoothstep, step, vec2, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import { smoothstep as eased } from 'threejs-scenes/primitives'

import { SHOAL } from './gannets.ts'

/**
 * The bay's ice: pancakes, the round plates a hard frost makes of the sea
 * where the swell keeps it from setting into a sheet. They lie packed edge
 * to edge, each knocked round by its neighbours, its rim rucked up a hand
 * high and white where they grind, its middle flooded grey, a little grey
 * slush and brash in the cracks between.
 *
 * How far apart their middles lie, in world units; how far across a plate is
 * at most, as a part of that (each is some of that, by its own luck: packed,
 * the line it shares with its neighbour is nearer, and rounds its corners
 * off); the slush between two plates where they are packed, as a part of it,
 * and how much that wanders; how broad the rim is; and how ragged a plate's
 * edge is.
 */
export const PANCAKE = 1.9

const ROUND  = 0.68
const GAP    = 0.028
const GAPS   = 0.03
const RIM    = 0.16
const RAGGED = 0.045

/** How far the middles of the plates wander in their cells: the more, the more their sizes differ. */
const JITTER = 0.88

/**
 * How steep the rim stands, as the slope of its faces at their steepest:
 * outside it faces the water, inside it faces the plate's middle, and a low
 * sun catches the one turned to it and leaves the other in shade.
 */
const STEEP = 1.7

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
 * The leads: open water where the pack has drawn apart. Ice breaks along
 * straight lines, so the leads are the borders of great cells of it, this
 * many units across (`FRACTURE`): straight reaches meeting at angles, each
 * open as wide as `CRACK` at most, by a slow noise along it (`CRACK_PITCH`)
 * that shuts most of the network and opens the rest. Some have skinned
 * over again with new ice (`NILAS`), dark and glossy; the rest are black.
 */
const FRACTURE    = 40
const CRACK       = 7
const CRACK_PITCH = 0.04
const OPENED      = 0.62
const NILAS       = 0.42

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
 * the light; and how far that grey goes either way from plate to plate and
 * across one, where the snow has lain on it or the sea has wet it.
 */
const MIDDLE = 0.4
const MOTTLE = 0.16

/**
 * The tops: the snow that fell lies on the older plates, white, wind-cut
 * in patches; the young ones the sea has washed over are wet and grey,
 * and shine. How much of the plates are snowed, the big and the small; and
 * how white a snowed top is, as a part of the foam's.
 */
const SNOWED      = 0.58
const SNOWED_FINE = 0.22
const SNOW_TOP    = 0.96

/**
 * The small plates: young pancakes, and the broken pieces of old ones,
 * crowded into the slush between the big. Their cells as a part of the
 * big ones', how much of the slush they fill where the pack is close, and
 * how much rim they are: a young plate is nearly all rim.
 */
const SMALL    = 0.36
const CROWDED  = 0.86
const FINE_RIM = 1.25

/**
 * A rim is heaped up of frazil where the plates grind, in lumps, not a
 * ring: how broad it is from a lump to a gap, as a part of `RIM`, and the
 * lumps' pitch in world units.
 */
const BEADS      = [ 0.55, 1.6 ] as const
const BEAD_PITCH = 0.55

/** How much the big plates differ in size: the smallest as a part of the largest; most are near the largest. */
const SMALLEST = 0.42

/** The mottle's pitch across a plate, in world units. */
const MOTTLE_PITCH = 1.3

/** What the ice is at a place on the sea. */
export interface Pancakes {

  /** How much of the place is a plate, 0 in slush or open water, 1 on ice. */
  plate: Node<'float'>

  /** How much of a plate's rim it is: the white of it. */
  rim: Node<'float'>

  /** How much of the water here is slush: the pack's grey, which the swell lifts but no ripple runs through; a lead skinned with new ice is some of it. */
  slush: Node<'float'>

  /** How the rim tilts the plate's face here, as the level normal's x and z: nothing on a flat middle, in slush, or where a plate is under a few pixels. */
  tilt: Node<'vec2'>

  /** How grey or white this part of a plate's top is, -1 to 1: the snow lain on it, the sea come up through it. */
  mottle: Node<'float'>

  /** How much of the plate's top here has snow on it, 0 to 1: the rest is wet ice. */
  snowed: Node<'float'>

  /** How much of the place shines as wet ice does, 0 to 1: a plate's bare top, the slush, the new ice on a lead. */
  wet: Node<'float'>
}

/** The nearest middle of a field of scattered ones, and the next nearest: how far each is, which plate the nearest is, where both are, and where the place is, in its cell. */
interface Cells {
  first:  Node<'float'>
  second: Node<'float'>
  which:  Node<'float'>
  middle: Node<'vec2'>
  next:   Node<'vec2'>
  part:   Node<'vec2'>

  /** Which plate the next nearest is. */
  beside: Node<'float'>
}

/** The leads at a place: how much of it is open water, and how much of that has skinned over. */
interface Leads {
  lead: Node<'float'>
  skin: Node<'float'>
}

/** Three numbers from 0 to 1 for a cell, the same every time: where its plate's middle lies in it, and which plate it is. */
function hashOf (cell: Node<'vec2'>): Node<'vec3'> {
  const p = fract(vec3(cell.x, cell.y, cell.x).mul(vec3(0.1031, 0.103, 0.0973)))
  const q = p.add(dot(p, p.yxz.add(33.33)))

  return fract(q.xxy.add(q.yzz).mul(q.zyx))
}

/**
 * Cells round scattered middles at a place counted in cells: nearest and
 * next nearest found by hand over the nine round it, unrolled. `salt`
 * gives a field its own middles.
 */
function cellsAt (place: Node<'vec2'>, salt: number): Cells {
  const base = floor(place)
  const part = place.sub(base)

  let first: Node<'float'>  = float(8)
  let second: Node<'float'> = float(8)
  let which: Node<'float'>  = float(0)
  let middle: Node<'vec2'>  = vec2(0, 0)
  let next: Node<'vec2'>    = vec2(0, 0)
  let beside: Node<'float'> = float(0)

  for (let row = -1; row <= 1; row += 1)
    for (let column = -1; column <= 1; column += 1) {
      const step   = vec2(column, row)
      const hash   = hashOf(base.add(step).add(salt))
      const centre = step.add(hash.xy.mul(JITTER).add((1 - JITTER) / 2))
      const away   = length(centre.sub(part))
      const nearer = away.lessThan(first)
      const closer = away.lessThan(second)

      next   = select(nearer, middle, select(closer, centre, next))
      beside = select(nearer, which, select(closer, hash.z, beside))
      second = select(nearer, first, min(second, away))
      which  = select(nearer, hash.z, which)
      middle = select(nearer, centre, middle)
      first  = min(first, away)
    }

  return { first, second, which, middle, next, part, beside }
}

/** How a plate's rim tilts its face at a place: up its outer face, down its inner, about the crest; `edge` is how far in from the plate's outline, in cells. */
function rimTilt (cells: Cells, edge: Node<'float'>, rim: number): Node<'vec2'> {
  const crest  = rim * 0.38
  const out    = cells.part.sub(cells.middle).div(max(cells.first, 1e-3))
  const facing = smoothstep(0, crest, edge).mul(2)
    .sub(1)
    .mul(smoothstep(rim, crest, edge))
    .negate()

  return out.mul(facing.mul(STEEP))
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
 * The leads at a place, 0 in the pack, 1 on open water: the borders of the
 * fracture's great cells, measured square to the line between the two
 * nearest middles so each reach is straight, opened by a slow noise, and
 * how much of that water has skinned over again.
 */
function leadsAt (at: Node<'vec2'>, grain: Node<'float'>): Leads {
  const cells  = cellsAt(at.div(FRACTURE), 41.7)
  const across = normalize(cells.next.sub(cells.middle))
  const border = dot(cells.middle.add(cells.next).mul(0.5)
    .sub(cells.part), across).mul(FRACTURE)
  const pixel  = length(fwidth(at))

  // One border, one lead: both its cells say alike whether it is open, and how wide.
  const pair = fract(cells.which.add(cells.beside).mul(91.7))
  const open = step(1 - OPENED, pair)
  const wide = mix(CRACK * 0.25, CRACK, fract(cells.which.mul(cells.beside).mul(53.1)))
    .mul(mx_noise_float(vec3(at.mul(CRACK_PITCH), float(4.1))).mul(0.6)
      .add(0.8))
  const ragged = border.add(grain.mul(0.3).mul(smoothstep(1.2, 0.3, pixel)))
  const lead   = smoothstep(pixel.negate(), pixel, wide.sub(ragged)).mul(open)
  const skin   = smoothstep(0.05, 0.3, mx_noise_float(vec3(at.mul(CRACK_PITCH * 0.7), float(6.2))))

  return { lead, skin: skin.mul(NILAS) }
}

/**
 * The plates at a place, `cover` of them there (1 the bay's pack, less
 * toward its edge, where fewer and smaller lie in more water).
 *
 * Big plates first: each of a cell round a scattered middle, far enough
 * from the line it shares with the next and near enough its own, which
 * rounds its corners off; some large and most nearly so, a beaded rim
 * heaped on each, snow on most tops and the rest wet. Then small ones of a
 * finer field, crowded into the slush the big leave, nearly all rim. The
 * leads cut through all of it. Where a plate is under a few pixels there
 * is no plate to draw, only moire, so far off they even out to the share
 * of the sea they cover.
 */
export function pancakesOn (at: Node<'vec2'>, cover: Node<'float'>): Pancakes {
  const place = at.div(PANCAKE)
  const big   = cellsAt(place, 0)

  // Toward the pack's edge, fewer plates, and those smaller.
  const here   = smoothstep(big.which.sub(0.04), big.which.add(0.04), cover.mul(1.08))
  const across = mix(ROUND * 0.55, ROUND, cover).mul(mix(SMALLEST, 1, pow(fract(big.which.mul(7.31)), 0.55)))
  const pixel  = length(fwidth(place))
  const soft   = max(pixel.mul(0.75), 0.01)

  // One noise for the edge's rags, the cracks' width and the top's mottle:
  // its sign one way for the edge, its size for the rest; and one for the
  // rims' lumps.
  const grain = mx_noise_float(vec3(at.mul(1 / MOTTLE_PITCH), float(2.3)))
  const bead  = mix(BEADS[0], BEADS[1], mx_noise_float(vec3(at.mul(1 / BEAD_PITCH), float(5.9))).mul(0.5)
    .add(0.5))
  const gap   = fract(big.which.mul(13.7)).mul(GAPS)
    .add(GAP)
  const edge  = min(big.second.sub(big.first).mul(0.5)
    .sub(gap), across.sub(big.first)).add(grain.mul(RAGGED))
  const plate = smoothstep(soft.negate(), soft, edge).mul(here)
  const ring  = bead.mul(RIM)
  const rim   = smoothstep(ring, ring.mul(0.3), edge).mul(plate)

  // The small plates, in the slush only, fewer as the pack opens.
  const fine      = cellsAt(at.div(PANCAKE * SMALL), 17.3)
  const finePixel = pixel.div(SMALL)
  const fineSoft  = max(finePixel.mul(0.75), 0.01)
  const fineEdge  = min(fine.second.sub(fine.first).mul(0.5)
    .sub(GAP * 2), mix(ROUND * 0.5, ROUND * 0.95, fract(fine.which.mul(7.31))).sub(fine.first)).add(grain.mul(RAGGED * 1.5))
  const crowded = smoothstep(fine.which.sub(0.05), fine.which.add(0.05), cover.mul(cover).mul(CROWDED))
  const outside = smoothstep(0, gap.negate(), edge).max(here.oneMinus())
  const small   = smoothstep(fineSoft.negate(), fineSoft, fineEdge).mul(crowded)
    .mul(outside)
  const fineRing = bead.mul(RIM * FINE_RIM)
  const smallRim = smoothstep(fineRing, fineRing.mul(0.25), fineEdge).mul(small)

  // The rims' faces: gone where a plate is too small to see.
  const kept     = smoothstep(0.32, 0.12, pixel)
  const fineKept = smoothstep(0.32, 0.12, finePixel)
  const tilt     = rimTilt(big, edge, RIM * 1.1).mul(plate)
    .mul(kept)
    .add(rimTilt(fine, fineEdge, RIM * FINE_RIM).mul(small)
      .mul(fineKept))

  // The tops: snow on most of the big and a few of the small, cut in patches.
  const lies    = grain.mul(0.22)
  const snowBig = smoothstep(SNOWED + 0.06, SNOWED - 0.06, fract(big.which.mul(5.13)).add(lies))
  const snowFew = smoothstep(SNOWED_FINE + 0.06, SNOWED_FINE - 0.06, fract(fine.which.mul(5.13)).add(lies))

  // Far off, the average: plates cover nine tenths of their sea, a third of that rim.
  const { lead, skin } = leadsAt(at, grain)
  const open           = lead.oneMinus()
  const near           = plate.add(mix(cover.mul(0.12), small, fineKept)).min(1)
  const shown          = mix(cover.mul(0.9), near, kept).mul(open)
  const ringed         = mix(cover.mul(0.32), max(rim, smallRim.mul(fineKept)), kept).mul(open)
  const snowed         = mix(float(SNOWED * 0.9), select(plate.greaterThan(small), snowBig, snowFew), kept)
  const slush          = cover.mul(open).add(lead.mul(skin).mul(cover))

  return { plate:  shown,
    rim:    ringed,
    slush,
    tilt:   tilt.mul(open),
    mottle: grain.mul(2).add(fract(big.which.mul(3.17)).sub(0.5))
      .mul(kept)
      .clamp(-1, 1),
    snowed,
    wet: mix(slush, snowed.oneMinus().mul(ringed.div(max(shown, 1e-3)).clamp(0, 1)
      .oneMinus()), shown) }
}

/** The white of a plate, as a part of the foam's: its rim all of it, a snowed top nearly, a wet one the sea's grey through it. */
export function plateWhite (pancakes: Pancakes): Node<'float'> {
  const bare = pancakes.mottle.mul(MOTTLE).add(MIDDLE)
  const top  = mix(bare, pancakes.mottle.mul(MOTTLE * 0.25).add(SNOW_TOP), pancakes.snowed)

  return mix(top, 1, pancakes.rim.div(max(pancakes.plate, 1e-3)).clamp(0, 1))
}

// perf: twenty-seven cells' hashes and distances (the big plates, the
// small, the fracture) and five noises a fragment, only where it is asked
// for: the sea's and the strand's.
