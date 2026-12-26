// src/world/shared/foliage.ts
import { abs, clamp, cos, dot, float, floor, fract, fwidth, length, max, mix, mod, mx_cell_noise_float, sin, smoothstep, sqrt, step, vec2, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'

/** Half a spray's width, as a part of its length. */
export const SPRAY_WIDE = 0.4

/** How far a spray's twig bows to one side by its tip, as a part of its length, either way. */
const BOW = 0.14

/** Half the twig's thickness where it leaves the wood and at its tip, and a side twig's, as parts of the spray's length. */
const STEM = [ 0.016, 0.005 ] as const
const SIDE = 0.006

/** Side twigs along the twig, the angle each leaves it at (its cosine across, its sine along), and how long the lowest are. */
const FORKS = 5
const LEAVE = [ 0.62, 0.78 ] as const
const FORK  = 0.34

/** How much of a pixel a twig is drawn across at least, and the pixel (in spray lengths) past which twigs are not drawn at all: a far crown is its leaves. */
const HAIR = 0.55
const FAR  = 0.11

/**
 * The leaves: two lattices of them laid over each other, so no row shows.
 * Cells along a spray in each; half a leaf's length and half its width, in
 * cells; how far a leaf's middle strays from its cell's; how far it swings
 * from the way it hangs.
 */
const LATTICES = [ 7.6, 10.6 ] as const
const LEAF     = [ 0.37, 0.27 ] as const
const STRAY    = 0.24
const SWING    = 2.3

/** How much of a pixel a leaf is swollen by: a leaf too small to draw is drawn as a pixel of its colour, not lost. */
const SWELL = 0.42

/** A spray's outline, which its leaves keep inside: how soon it widens from the wood, and where the leaves begin. */
const BEGIN = 0.06

/** Cells along a spray of the lattice its shadow is cut from: a shadow map cannot hold a leaf, only that light comes through. */
const DAPPLE = 3.2

/** How much of a spray in full leaf stops the light. */
const SHADES = 0.55

/** The snow a spray holds: how far from its twig a pad of it reaches at most, as a part of the spray's length, and how many lumps a pad is along a spray. */
const PAD   = 0.05
const LUMPS = 11

/**
 * A spray is a card: a twig with its side twigs and the leaves that hang
 * from them, drawn per pixel on two triangles and cut out of them, so the
 * sky shows between one leaf and the next. Whatever grows in sprays (a
 * birch's crown; a bush's) lays cards and reads this.
 *
 * A card says where a fragment is on it and which spray it is (`SprayCard`,
 * four numbers a vertex): across it from -1 to 1, along it from the wood it
 * hangs from (0) to its tip (1), its own number with how level it lies as
 * that number's fraction (`sprayKey`), and how much of its leaf it still
 * has: nothing for what is no card at all.
 */
export type SprayCard = readonly [across: number, along: number, key: number, leaf: number]

/** What a spray's card is on one fragment. */
export interface Sprayed {

  /** Whether anything of the spray is here: a twig, a leaf, a pad of snow (1), or the air between (0). */
  shown: Node<'float'>

  /** The same for its shadow: coarser, and as much light let by. */
  shade: Node<'float'>

  /** A leaf (1) or the twig (0). */
  leaf: Node<'float'>

  /** The leaf's own number, 0 to 1: no two alike. */
  each: Node<'float'>

  /** How far along the leaf, from its stalk (0) to its point (1). */
  run: Node<'float'>

  /** How much snow lies on the spray here, for so much of a fall. */
  pad: Node<'float'>

  /** How much of a pixel a leaf is here: 1 near, less as the leaves come to be finer than the picture. */
  near: Node<'float'>
}

/** One lattice of leaves, on one fragment: whether a leaf is here, which, and how far along it. */
interface Leaves {
  here: Node<'float'>
  each: Node<'float'>
  run:  Node<'float'>
}

/** What a lattice is laid by: how the spray's twig bows, how much of its leaf it has, and how much of the card a pixel covers. */
interface Laid {
  bow:   Node<'float'>
  fill:  Node<'float'>
  pixel: Node<'float'>
}

/** A spray's number and how level its card lies (0 on edge, 1 flat), as the one number a card carries. */
export function sprayKey (index: number, level: number): number {
  return 1 + index % 997 + Math.min(Math.max(level, 0), 0.99)
}

/** A number from 0 to 1 for a cell of a lattice, and others from it. */
export function luck (cell: Node<'vec2'>, key: Node<'float'>): Node<'float'> {
  return mx_cell_noise_float(vec3(cell, key))
}

/** Another number from one: as good as drawn afresh, for what the eye can tell. */
export function again (from: Node<'float'>, by: number): Node<'float'> {
  return fract(from.mul(by))
}

/** How far the twig has bowed aside at `along` its spray. */
function bowed (along: Node<'float'>, bow: Node<'float'>): Node<'float'> {
  return bow.mul(along).mul(along)
}

/** How far to either side of its twig a spray's leaves reach at `along` it: nothing at the wood, soon wide, drawn in to a point. */
function outline (along: Node<'float'>): Node<'float'> {
  return sqrt(clamp(along.sub(BEGIN).mul(3.2), 0, 1)).mul(along.pow(3).oneMinus())
    .mul(SPRAY_WIDE * 0.92)
}

/** A lattice of leaves over a spray: `at` on the card (in spray lengths), so many `cells` along it. */
function lattice (at: Node<'vec2'>, key: Node<'float'>, cells: number, { bow, fill, pixel }: Laid): Leaves {
  const place  = at.mul(cells).add(vec2(key.mul(0.37), key.mul(0.61)))
  const cell   = floor(place)
  const drawn  = luck(cell, key.add(cells))
  const middle = vec2(again(drawn, 61.7), again(drawn, 157.3)).sub(0.5)
    .mul(STRAY)
  const within = fract(place).sub(0.5)
    .sub(middle)

  // Where the cell is on the spray, to ask whether it is inside its outline:
  // asked of the cell and not the fragment, so no leaf is cut by the line.
  const where  = cell.add(0.5).sub(vec2(key.mul(0.37), key.mul(0.61)))
    .div(cells)
  const aside  = where.x.sub(bowed(where.y, bow))
  const inside = smoothstep(0.75, 1.05, abs(aside).div(outline(where.y).add(0.001))).oneMinus()

  // A leaf hangs toward the spray's tip and out from its twig, and swings.
  const turn  = aside.sign().mul(0.7)
    .add(again(drawn, 419.1).sub(0.5)
      .mul(SWING))
  const along = vec2(sin(turn), cos(turn))
  const run   = dot(within, along)
  const off   = dot(within, vec2(along.y, along.x.negate()))
  const swell = pixel.mul(cells * SWELL)

  // Ovate: widest toward the stalk, drawn to a point.
  const wide  = run.div(LEAF[0]).mul(-0.42)
    .add(1)
    .mul(LEAF[1])
  const round = length(vec2(run.div(swell.add(LEAF[0])), off.div(swell.add(wide))))

  return {
    here: step(round, 1).mul(step(again(drawn, 13.3), fill.mul(inside))),
    each: again(drawn, 733.9),
    run:  clamp(run.div(LEAF[0]).mul(0.5)
      .add(0.5), 0, 1),
  }
}

/** How near a place on the card is to one side twig: the one that leaves the twig in band `band`. */
function fork (at: Node<'vec2'>, band: Node<'float'>, phase: Node<'float'>, bow: Node<'float'>, key: Node<'float'>): Node<'float'> {
  const from = band.add(phase).div(FORKS)
  const side = mod(band.add(8), 2).mul(2)
    .sub(1)
  const long = from.mul(0.55).oneMinus()
    .mul(FORK)
    .mul(luck(vec2(band, 7), key).mul(0.45)
      .add(0.55))
  const way  = vec2(side.mul(LEAVE[0]), LEAVE[1])
  const to   = at.sub(vec2(bowed(from, bow), from))
  const near = to.sub(way.mul(clamp(dot(to, way), 0, long)))

  // No twig leaves the spray before it has left the wood.
  return length(near).add(step(band, -0.5))
}

/**
 * A spray, read on its card. `fall` is how much of a fall of snow lies on
 * what holds it (0 to 1): a spray that lies level holds pads of it along
 * its twigs, filling between the leaves.
 */
export function spray (card: Node<'vec4'>, fall: Node<'float'> = float(0)): Sprayed {
  const key   = floor(card.z)
  const level = fract(card.z)
  const at    = vec2(card.x.mul(SPRAY_WIDE), card.y)
  const pixel = length(fwidth(at))
  const bow   = luck(vec2(3, 11), key).sub(0.5)
    .mul(BOW * 2)
  const aside  = at.x.sub(bowed(at.y, bow))
  const phase  = luck(vec2(5, 2), key)
  const band   = floor(at.y.mul(FORKS).sub(phase))
  const forked = fork(at, band, phase, bow, key).min(fork(at, band.sub(1), phase, bow, key))
  const drawn  = step(pixel, FAR)
  const hair   = pixel.mul(HAIR)
  const stem   = step(abs(aside), max(mix(STEM[0], STEM[1], at.y), hair)).mul(step(at.y, 0.93))
  const twig   = max(stem, step(forked, max(SIDE, hair))).mul(drawn)

  const lattices          = LATTICES.map(cells => lattice(at, key, cells, { bow, fill: card.w, pixel }))
  const [ first, second ] = lattices as [Leaves, Leaves]
  const leaf              = max(first.here, second.here)

  // Snow lies along the twigs of a spray that is level enough to hold it,
  // in lumps, deeper where there is more of a fall.
  const lump  = luck(vec2(floor(at.y.mul(LUMPS).add(phase)), 23), key)
  const holds = smoothstep(0.25, 0.6, level).mul(fall)
  const reach = holds.mul(PAD).mul(lump.mul(0.8).add(0.35))
  const pad   = step(abs(aside).min(forked.mul(1.4)), reach).mul(step(at.y, 0.9))
    .mul(step(0.001, reach))

  // Its shadow: the outline, with as much let through as the leaves let.
  const patch = luck(floor(at.mul(DAPPLE).add(key.mul(0.21))), key)
  const shade = step(abs(aside), outline(at.y)).mul(step(patch, card.w.mul(SHADES).add(holds.mul(0.2))))

  return {
    shown: max(max(twig, leaf), pad),
    shade,
    leaf:  max(leaf, pad),
    each:  mix(second.each, first.each, first.here),
    run:   mix(second.run, first.run, first.here),
    pad,
    near:  smoothstep(0.12 / LATTICES[1], 0.5 / LATTICES[1], pixel).oneMinus(),
  }
}

// perf: a spray is two cells of leaves and two side twigs a fragment: five
// hashed cells and no gradient noise, some two hundred sums, on fragments
// most of which are then thrown away. Its shadow is one hashed cell.
