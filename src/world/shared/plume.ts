// src/world/shared/plume.ts
import { abs, clamp, dot, float, floor, fract, fwidth, length, max, mix, pow, smoothstep, step, vec2 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import { again, luck } from './foliage.ts'

/**
 * The habits of what grows low, as the number a card carries (`PlumeCard`):
 * a tussock's blades, a heather bush's sprigs, a bracken's frond. Each
 * constant below that is three numbers is one for each, in this order: a
 * new plant is a fourth.
 */
export const HABIT = { grass: 0, heather: 1, bracken: 2 } as const

/** Half a card's width as a part of its length: what a clump's cards are cut to (`shared/clump.ts`). */
export const HALF = [ 0.45, 0.6, 0.27 ] as const

/** The shoots that stand on one card, fanned from its foot: how many, and how far each strays from its place in the fan, in places. */
const SHOOTS = [ 10, 6, 1 ] as const
const STRAY  = 0.7

/** The fan: half its width at the foot as a part of that at the top (a little wider than the plant, for the card's edge), and how it opens (1 straight, more as its outer shoots bend away). */
export const FOOT = [ 0.14, 0.26, 1 ] as const

const MARGIN = 0.06
const OPENS  = [ 1.9, 1.2, 1 ] as const

/** The shortest shoot of a card as a part of its tallest, and how much shorter the outermost are than the middle one: a bush is a cushion, not a brush. */
const SHORT = [ 0.45, 0.74, 1 ] as const
const ROUND = [ 0.3, 0.5, 0 ] as const

/** Half a shoot's thickness at its foot and at its tip, in card lengths: a blade is all the plant there is, a sprig's wood is wire. */
const THICK = [ 0.021, 0.011, 0.008 ] as const
const THIN  = [ 0, 0.004, 0.003 ] as const

/**
 * What leaves a shoot to either side (a sprig's side shoots crowded with
 * bells, a frond's pinnae): pairs of them along it, how far up it the
 * first leaves, the longest in card lengths, how much shorter they are by
 * the tip (the power of what is left of the shoot past the first), half the width of one
 * at its root, and the way it goes (across the shoot, along it).
 */
const PAIRS  = [ 1, 13, 11 ] as const
const FIRST  = [ 2, 0.1, 0.4 ] as const
const LONG   = [ 0, 0.11, 0.25 ] as const
const TAPER  = [ 1, 0.4, 0.85 ] as const
const BROAD  = [ 0, 0.03, 0.052 ] as const
const ACROSS = [ 1, 0.7, 0.93 ] as const
const UPWARD = [ 0, 0.71, 0.37 ] as const

/** A pinna is cut into pinnules: teeth along it a card length, and how deep they are cut. A bell is a bead. */
const TEETH = [ 0, 34, 22 ] as const
const CUT   = [ 0, 0.35, 0.5 ] as const

/** How much of a pixel a shoot is drawn across at least, and how much of one whatever leaves it is swollen by: far off a clump is its outline, not lost. */
const HAIR  = 0.5
const SWELL = 0.45

/** The pixel, in card lengths, from which one sprig can no longer be told from the next, and by which none can: a far clump is one colour. */
const TOLD = [ 0.015, 0.06 ] as const

/**
 * The snow a shoot holds: from how far up it, how far to either side as a
 * part of what leaves it there, and the lumps it lies in along a shoot. A
 * sprig wears a cap; a frond that has fallen over is laid along its rib.
 */
const PAD_FROM = [ 2, 0.8, 0.42 ] as const
const PAD_WIDE = [ 0, 0.95, 0.6 ] as const
const LUMPS    = 9

/**
 * Where a fragment is on a card of low growth and which it is: across it
 * from -1 to 1, along it from the ground (0) to its top (1), its own
 * number, and its habit (`HABIT`).
 */
export type PlumeCard = readonly [across: number, along: number, key: number, habit: number]

/** What a card of low growth is on one fragment. */
export interface Plumed {

  /** Whether anything of the plant is here (1), or the air between (0). */
  shown: Node<'float'>

  /** What leaves a shoot (1) or the shoot itself (0). */
  side: Node<'float'>

  /** How far up its shoot, from the ground (0) to its tip (1). */
  up: Node<'float'>

  /** The number of the shoot or of what leaves it, 0 to 1: no two alike. */
  each: Node<'float'>

  /** How far along what leaves the shoot, from the shoot (0) to its point (1). */
  run: Node<'float'>

  /** How much snow lies here, for so much of a fall. */
  pad: Node<'float'>

  /** How much of the plant's make can be told here: 1 near, 0 where a pixel spans a sprig. */
  near: Node<'float'>
}

/** One shoot of a fan, on one fragment: a card is the nearest two. */
type Shoot = Omit<Plumed, 'near'>

/** A habit's numbers, as nodes. */
interface Habit {
  shoots:  Node<'float'>
  foot:    Node<'float'>
  opens:   Node<'float'>
  short:   Node<'float'>
  round:   Node<'float'>
  thick:   Node<'float'>
  thin:    Node<'float'>
  pairs:   Node<'float'>
  first:   Node<'float'>
  long:    Node<'float'>
  taper:   Node<'float'>
  broad:   Node<'float'>
  way:     Node<'vec2'>
  teeth:   Node<'float'>
  cut:     Node<'float'>
  half:    Node<'float'>
  padFrom: Node<'float'>
  padWide: Node<'float'>
}

/** Where a fragment is, for a shoot: in its fan, on its card, and how much of the card a pixel covers. */
interface Place {
  fan:    Node<'float'>
  spread: Node<'float'>
  along:  Node<'float'>
  pixel:  Node<'float'>
  key:    Node<'float'>
  fall:   Node<'float'>
}

/** One of a habit's numbers for the habit a card carries: every clump is one program whatever grows in it. */
export function by (habit: Node<'float'>, [ grass, heather, bracken ]: readonly [number, number, number]): Node<'float'> {
  return mix(mix(grass, heather, step(0.5, habit)), bracken, step(1.5, habit))
}

function habitOf (habit: Node<'float'>): Habit {
  return {
    shoots:  by(habit, SHOOTS),
    foot:    by(habit, [ FOOT[0] - MARGIN, FOOT[1] - MARGIN, FOOT[2] ]),
    opens:   by(habit, OPENS),
    short:   by(habit, SHORT),
    round:   by(habit, ROUND),
    thick:   by(habit, THICK),
    thin:    by(habit, THIN),
    pairs:   by(habit, PAIRS),
    first:   by(habit, FIRST),
    long:    by(habit, LONG),
    taper:   by(habit, TAPER),
    broad:   by(habit, BROAD),
    way:     vec2(by(habit, ACROSS), by(habit, UPWARD)),
    teeth:   by(habit, TEETH),
    cut:     by(habit, CUT),
    half:    by(habit, HALF),
    padFrom: by(habit, PAD_FROM),
    padWide: by(habit, PAD_WIDE),
  }
}

/** How long what leaves a shoot `up` it is, in card lengths: nothing under the first, the longest just over it, drawn in to the tip. */
function reach (up: Node<'float'>, habit: Habit): Node<'float'> {
  return habit.long.mul(pow(clamp(up.oneMinus().div(habit.first.oneMinus()), 0, 1), habit.taper)).mul(step(habit.first, up))
}

/**
 * How near a place is to what leaves the shoot in band `band`, as
 * `[inside, along it]`: `to` is across from the shoot and up it from the
 * ground, in card lengths, of a shoot `tall`.
 */
function leaving (to: Node<'vec2'>, band: Node<'float'>, tall: Node<'float'>, { key, pixel }: Place, habit: Habit): [Node<'float'>, Node<'float'>, Node<'float'>] {
  const drawn = luck(vec2(band, 5), key)
  const from  = band.add(0.5).div(habit.pairs)
  const long  = reach(from, habit).mul(drawn.mul(0.3).add(0.7))
  const off   = vec2(to.x, to.y.sub(from.mul(tall)))
  const run   = dot(off, habit.way)
  const aside = abs(off.x.mul(habit.way.y).sub(off.y.mul(habit.way.x)))
  const part  = clamp(run.div(long.add(0.0001)), 0, 1)
  const tooth = fract(run.mul(habit.teeth)).mul(habit.cut)
    .oneMinus()
  const wide  = habit.broad.mul(pow(part.oneMinus(), 0.55)).mul(tooth)
    .add(pixel.mul(SWELL))

  return [ step(aside, wide).mul(step(0, run))
    .mul(step(run, long))
    .mul(step(0.001, long)), part, drawn ]
}

/** One shoot of a card's fan, the one in place `place` of it, on one fragment. */
function shoot (index: Node<'float'>, place: Place, habit: Habit): Shoot {
  const { fan, spread, along, pixel, key, fall } = place
  const drawn                                    = luck(vec2(index, 3), key)
  const strays                                   = drawn.sub(0.5).mul(STRAY)
    .mul(step(1.5, habit.shoots))
  const middle = index.add(0.5).add(strays)
    .div(habit.shoots)
    .mul(2)
    .sub(1)
  const tall   = mix(habit.short, 1, again(drawn, 61.7)).mul(middle.mul(middle).mul(habit.round)
    .oneMinus())
  const up    = along.div(tall)
  const aside = abs(fan.sub(middle)).mul(spread)
    .mul(habit.half)
  const to     = vec2(aside, along)

  // The shoot itself: thick at the foot, thin by its tip, a hair at least.
  const stem = step(aside, max(mix(habit.thick, habit.thin, up), pixel.mul(HAIR))).mul(step(up, 1))

  // What leaves it: the pair in this band and the one under it, which reaches up into it.
  const band          = floor(up.mul(habit.pairs).sub(0.5))
  const [ near, far ] = [ leaving(to, band, tall, place, habit), leaving(to, band.sub(1), tall, place, habit) ]
  const side          = max(near[0], far[0])

  // Its snow: over its top, or along it, as wide as what leaves it there, in lumps.
  const lump  = luck(vec2(floor(up.mul(LUMPS)), index.add(31)), key)
  const holds = fall.mul(habit.padWide).mul(lump.mul(0.6).add(0.55))
  const pad   = step(aside, reach(up.min(0.86), habit).mul(habit.way.x)
    .add(habit.thick)
    .mul(holds)).mul(step(mix(1, habit.padFrom, fall), up))
    .mul(step(up, 1.04))
    .mul(step(0.001, holds))

  const real = step(-0.5, index).mul(step(index, habit.shoots.sub(0.5)))

  return {
    shown: max(max(stem, side), pad).mul(real),
    side:  max(side, pad),
    up,
    each:  mix(again(drawn, 733.9), mix(far[2], near[2], near[0]), side),
    run:   mix(far[1], near[1], near[0]),
    pad:   pad.mul(real),
  }
}

/**
 * A card of low growth, read on one fragment: a fan of shoots from the
 * card's foot, each with what leaves it to either side, drawn per pixel
 * and cut out, so the snow shows between one sprig and the next. `fall` is
 * how much of a fall of snow the plant holds here (0 to 1).
 *
 * `shared/foliage.ts` is the same idea for what hangs from a tree.
 */
export function plume (card: Node<'vec4'>, fall: Node<'float'> = float(0)): Plumed {
  const habit  = habitOf(card.w)
  const at     = vec2(card.x.mul(habit.half), card.y)
  const pixel  = length(fwidth(at))
  const spread = mix(habit.foot, 1, pow(card.y, habit.opens))
  const fan    = card.x.div(spread)
  const place  = { fan, spread, along: card.y, pixel, key: card.z, fall }

  // The shoot whose place in the fan this is, and its neighbour on the nearer side: they cross.
  const where  = fan.mul(0.5).add(0.5)
    .mul(habit.shoots)
  const index  = floor(where)
  const first  = shoot(index, place, habit)
  const second = shoot(index.add(step(0.5, fract(where)).mul(2)
    .sub(1)), place, habit)

  return {
    shown: max(first.shown, second.shown),
    side:  mix(second.side, first.side, first.shown),
    up:    mix(second.up, first.up, first.shown),
    each:  mix(second.each, first.each, first.shown),
    run:   mix(second.run, first.run, first.shown),
    pad:   max(first.pad, second.pad),
    near:  smoothstep(TOLD[0], TOLD[1], pixel).oneMinus(),
  }
}

// perf: two shoots a fragment, each two pairs of what leaves it: eight
// hashed cells and no gradient noise, some three hundred sums, on fragments
// most of which are then thrown away. No lookup, nothing a step.
