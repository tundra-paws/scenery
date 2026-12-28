// src/world/shared/coursing.ts
import { abs, floor, fract, hash, max, min, mix, sin, smoothstep, step, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import { BLOCK } from './stone.ts'

/**
 * How a block is split. A block (`createBlockGeometry`) is twelve
 * triangles, and a wall of them is a wall of ashlar nobody on this island
 * could have cut. Flagstone comes off its bed in leaves a hand thick, and
 * a dry wall is laid of those: so each block is drawn as a lift of
 * flags, so many to its height (`fewest` to `most`, by the block), no two
 * a thickness (`uneven`, in flags, how far a bed wanders off the even),
 * each course of them broken into so many stones along its length (up to
 * `stones`), breaking joint with the course under by a number of its own.
 */
const FLAGS = { fewest: 2, most: 4, uneven: 0.22, stones: 3 } as const

/**
 * A joint between two flags, in the block's own units: how wide the dark
 * of it is, and how wide a pixel makes it at least, as a share of the
 * pixel. A bed joint is a line of shade; a perpend is narrower, and
 * tighter still where the flags were long.
 */
const JOINT = { bed: 0.05, perpend: 0.035, soft: 0.75 } as const

/**
 * How many flags a pixel may span before they are too fine to tell apart
 * and by which they are one grey: further off than that a wall is drawn
 * by its blocks again.
 */
const TOLD = [ 0.55, 1.5 ] as const

/** How much of a flag's height, from its bed up, is the ledge of the flag under it: where snow is driven in. */
const LEDGE = 0.45

/** What a fragment of a block is told about the flag it is on. */
export interface Coursed {

  /** 1 in a joint between two flags, 0 on a flag's face. Narrow. */
  joint: Node<'float'>

  /** The flag's own number, 0 to 1: no two alike in a block, nor in two blocks. */
  each: Node<'float'>

  /** How much of all this is left at this distance: 1 close to, 0 where a flag is finer than a pixel. */
  near: Node<'float'>

  /** 1 along the foot of a flag that stands on a prouder one: the ledge the wind packs snow on. */
  ledge: Node<'float'>

  /** 1 on a face that is a bed (the block's top or bottom), 0 on one that stands. */
  bed: Node<'float'>
}

/** A number of its own for the whole numbers given, from three's integer hash. */
function numbered (seed: Node<'float'>): Node<'float'> {
  return hash(seed) as unknown as Node<'float'>
}

/**
 * The flags of a block, from a place in the block's own space (`own`), the
 * block's own number (`one`, 0 to 1) and how much of that space a pixel
 * covers.
 *
 * Its height is cut into courses by beds that are level in the block and
 * no two a distance apart; each course into stones by perpends along the
 * block's length (on its ends, through its depth), set off from the
 * course under. Nothing is looked up: a hash a course, a hash a stone.
 * The beds turn every arris of the block unbroken, as a real bed does;
 * the perpends of a face meet those of the block's top.
 */
export function coursed (own: Node<'vec3'>, one: Node<'float'>, pixel: Node<'float'>): Coursed {
  const out   = abs(own).div(vec3(BLOCK.x, BLOCK.y, BLOCK.z))
  const most  = max(out.x, max(out.y, out.z))
  const bed   = step(most, out.y)
  const end   = step(most, out.x).mul(bed.oneMinus())
  const block = floor(one.mul(4093))

  // The courses: so many to the block, their beds moved off the even.
  const count  = floor(fract(one.mul(7.31)).mul(FLAGS.most - FLAGS.fewest + 1)).add(FLAGS.fewest)
  const up     = own.y.div(BLOCK.y * 2).add(0.5)
  const lifted = up.mul(count)
  const warped = lifted.add(sin(lifted.mul(Math.PI).add(one.mul(40))).mul(FLAGS.uneven)).clamp(0.001, count.sub(0.001))
  const course = floor(warped)
  const rise   = fract(warped)
  const thick  = count.reciprocal().mul(BLOCK.y * 2)
  const lot    = numbered(block.mul(16).add(course)
    .add(8))

  // The stones of a course: along the block, or through it on its ends.
  const along  = mix(own.x.div(BLOCK.x * 2), own.z.div(BLOCK.z * 2), end).add(0.5)
  const stones = floor(fract(lot.mul(5.7)).mul(FLAGS.stones)).add(1)
  const run    = along.mul(stones).add(lot)
  const stone  = floor(run)
  const part   = fract(run)
  const long   = stones.reciprocal().mul(mix(BLOCK.x * 2, BLOCK.z * 2, end))
  const each   = numbered(block.mul(64).add(course.mul(8))
    .add(stone)
    .add(0.5))

  // How far, in the block's units, to the nearest bed and perpend; a bed
  // face has no bed joint on it, it is one.
  const toBed     = min(rise, rise.oneMinus()).mul(thick)
  const toPerpend = min(part, part.oneMinus()).mul(long)
  const soft      = pixel.mul(JOINT.soft)
  const bedJoint  = smoothstep(JOINT.bed * 0.5, max(soft, JOINT.bed), toBed).oneMinus()
    .mul(bed.oneMinus())
  const perpend = smoothstep(JOINT.perpend * 0.5, max(soft, JOINT.perpend), toPerpend).oneMinus()
  const near    = smoothstep(TOLD[0], TOLD[1], pixel.div(thick)).oneMinus()

  // The flag under: snow lies on it where this one is set back from it.
  const under = numbered(block.mul(16).add(course)
    .add(7))
  const shelf = step(0.5, course).mul(smoothstep(0, 0.35, fract(under.mul(3.3)).add(0.5)
    .sub(fract(each.mul(3.3)))))

  return {
    joint: max(bedJoint, perpend).mul(near),
    each,
    near,
    ledge: smoothstep(0, LEDGE, rise).oneMinus()
      .mul(shelf)
      .mul(bed.oneMinus())
      .mul(near),
    bed,
  }
}

// perf: no noise and no lookup: three integer hashes a fragment of stone, a
// sine, a dozen multiplies. It is worked out on boulders too, for nothing,
// as a block's arris is: every stone in the world stays one program.
