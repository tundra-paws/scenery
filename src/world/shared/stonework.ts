// src/world/shared/stonework.ts
import * as THREE from 'three'
import { abs, clamp, dot, float, fwidth, hash, instanceIndex, length, max, min, mix, mx_noise_float, normalWorldGeometry, positionGeometry, positionWorld, smoothstep, step, uniform, varying, vec2, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import { coursed } from './coursing.ts'
import { HIGH_WATER } from './ground.ts'
import { wrack, wrackOn } from './shore.ts'
import { BLOCK } from './stone.ts'
import { grain, grit, ink, kept, toned, tuned, vein } from './surface.ts'
import type { Seen, Surface } from './surface.ts'

/** How much of a stone's own colour the weed hides where it grows. */
const WEEDED = 0.9

/** The first instance that is ice, where none is. */
const NO_ICE = 1e9

/**
 * The beds. Flagstone was laid down as mud, a season to a sheet: every
 * stone of it is leaves a finger thick, and splits along them. Their
 * cycles a unit of the stone's own space, along the bed and through it
 * (they hardly wander: a bed is flat); how much lighter and darker the
 * leaves are, and how far one stands out of the next on a weathered side;
 * the same for the partings between them, how wide one is, how dark, and
 * how deep it is weathered in.
 */
const BEDS     = [ 0.13, 6.5, 0.13 ] as const
const BED_TONE = 0.14
const BED_HIGH = 0.008
const PARTING  = { pitch: [ 0.09, 2.3, 0.09 ], wide: 0.05, dark: 0.2, deep: 0.014 } as const

/** The squiggle that stands for a stone's cracks: its cycles a unit, and how wide a crack is in it. */
const CRACK = { pitch: 1.15, wide: 0.045 } as const

/**
 * The living rock: a stack, a reef, never moved since it was laid down. It
 * is the same flagstone, seen whole. Its beds are bands a stride thick,
 * lighter and darker and warmer and colder, the hard ones weathered proud
 * of the soft (`beds`, their cycles a unit of the world; `tone`, `warm`
 * and `high` how much); the partings between its leaves, a hand apart,
 * are deeper and darker than a loose stone's, and the wind packs the snow
 * into them (`snowed`, how much of a parting it fills). Its cracks are
 * its joints, which stand: the squiggle drawn out upward by `stands`. And
 * the sea's spray does not coat a standing face of it: it runs off every
 * ledge and freezes as it goes, in icicles side by side, dark rock in the
 * gaps (`iced`: how far from the line between two of the frost's own
 * drips the ice begins, and where it is whole), and `level` is how level
 * a face must be to be coated like anything else.
 */
const LIVING = {
  beds:    [ 0.03, 0.85, 0.03 ],
  tone:    0.36,
  warm:    0.9,
  high:    0.035,
  parting: { pitch: [ 0.05, 3.1, 0.05 ], dark: 0.36, deep: 0.03 },
  snowed:  0.85,
  stands:  0.11,
  iced:    [ 0.62, 0.9 ],
  level:   [ 0.25, 0.7 ],
} as const

/**
 * A block's edges (`BLOCK` in `shared/stone.ts`), as shares of the way
 * from the middle of a face to its edge. The arris: how much of that is
 * knocked round, how much more or less of it where the stone chipped, and
 * how deep the rounding goes in world units. The joint: how far in from the
 * edge the neighbours take the sky off a face, how dark that makes it at
 * the edge, how much darker the open joint itself is, and how far the
 * middle of a face stands proud of its edges.
 */
const ARRIS = { wide: 0.2, chipped: 0.5, deep: 0.04 } as const
const JOINT = { reach: 0.5, shade: 0.14, open: 0.55, proud: 0.02 } as const

/**
 * The flags a block is a lift of (`shared/coursing.ts`): how much lighter
 * or darker than the next one is, and how far toward the warm of its iron
 * or the cold of its clay; how dark the joint between two is, and how deep;
 * how far one stands proud of the next or back from it, in world units;
 * and how much of the ledge that leaves holds a fall.
 */
const FLAG = { odd: 0.34, dark: 0.62, deep: 0.035, proud: 0.03, held: 1 } as const

/**
 * How much of a block's own space a pixel may cover before its arris is
 * too fine to draw, and by which it is gone: then only the joint's shade is
 * left. And the same for the line of snow along a bed joint, which is
 * wider and is seen from further: across the bay it is what draws a wall's
 * courses.
 */
const FINE = [ 0.035, 0.12 ] as const
const SEEN = [ 0.22, 0.6 ] as const

/** How much lighter or darker than the next a walling stone is, and how much warmer or colder: no two came off the same bed. */
const ODD  = 0.22
const WARM = [ 1.05, 1, 0.93 ] as const
const COLD = [ 0.95, 1, 1.06 ] as const

/** A split face is younger than a boulder's skin: this much of a boulder's cracks. */
const SOUND = 0.15

/**
 * The lichen, by aspect. The way the weather and the light come from: the
 * south, and a little west of it. A crust grows where there is light, so
 * on a stone's top and its sunward faces (`LIT`: what a face has before
 * either, what its top adds, what its turn to the sun adds), in patches,
 * and takes this much of the stone's colour toward its own grey-green
 * (what is not rock is only paled in the same patches, by `PALED`).
 * A face turned north never dries: it is darker by `DAMP`, and moss takes
 * this much of it, in the joints first.
 */
const SUNWARD = [ -0.42, 0.91 ] as const
const LIT     = { base: 0.4, top: 0.7, turn: 0.5 } as const
const CRUSTED = 0.42
const PALED   = 0.22
const DAMP    = 0.16
const MOSSED  = 0.5

/**
 * The snow a wall holds. A fall does not lie on a wall's face, but the
 * wind packs it into every bed joint, on the round of the stone under
 * (`ledge`, the share of a face's height it takes), and plasters it in
 * patches on the faces it drove at (`stuck`: how square to the wind a
 * face must be, from none to all of it, and how much of such a face).
 */
const HELD = { ledge: 0.34, stuck: [ 0.3, 0.95 ], share: 0.7, far: 0.44 } as const

/** How much thicker the hoar is on an arris than on a face: frost grows on an edge first. */
const EDGE_RIME = 1.1

/** How a stone came to be where it is. */
export interface Won {

  /** Split off its bed and laid in a wall: a block (`createBlockGeometry`), with arrises, a face and joints. Otherwise it lies as it fell. */
  dressed?: boolean

  /** Whether it is rock at all: bedded, crusted, mossed. Not what only borrows the stone's program (bound straw, cut peat), which keeps its blotch and its cracks and nothing else. */
  rock?: boolean

  /**
   * That it is the living rock, where it was laid down (`LIVING`): how many
   * of the world's units one of its mesh's own is, each way, for its beds
   * are told in the world's measure and a reef's slab is drawn stretched.
   */
  living?: readonly [number, number, number]

  /**
   * The first instance of its mesh that is not stone but ice (`features/rocks/floes.ts`):
   * from there on, no beds, crust, moss or weed, only its tint, its blotch and its
   * cracks. Told in a uniform, so ice is still the stone's program.
   */
  iceFrom?: Node<'float'>
}

/** Where on a block a fragment is. */
interface Hewn {

  /** 1 on an arris, 0 on the face: narrow, and nothing from far off. */
  arris: Node<'float'>

  /** 1 at a face's edge, 0 at its middle: wide and soft. */
  joint: Node<'float'>

  /** 1 along the top of a face that stands: the round a joint's snow lies on. */
  ledge: Node<'float'>
}

/**
 * Where on a block a fragment is, from its place in the block's own space:
 * the face it is on is the axis it is furthest out along, and how near an
 * edge it is, the next furthest. `chip` moves the arris in and out.
 */
function hewn (own: Node<'vec3'>, chip: Node<'float'>): Hewn {
  const out   = abs(own).div(vec3(BLOCK.x, BLOCK.y, BLOCK.z))
  const most  = max(out.x, max(out.y, out.z))
  const least = min(out.x, min(out.y, out.z))
  const edge  = out.x.add(out.y).add(out.z)
    .sub(most)
    .sub(least)
    .oneMinus()
    .max(0)
  const pixel = length(fwidth(own))
  const near  = smoothstep(FINE[0], FINE[1], pixel).oneMinus()
  const stood = smoothstep(0.02, 0.1, most.sub(out.y))
  const ledge = smoothstep(1 - HELD.ledge, 1, own.y.div(BLOCK.y)).mul(stood)

  return {
    arris: smoothstep(0, chip.mul(ARRIS.chipped).add(1)
      .mul(ARRIS.wide), edge).oneMinus()
      .mul(near),
    joint: smoothstep(0, JOINT.reach, edge).oneMinus(),
    ledge: mix(HELD.far, ledge, smoothstep(SEEN[0], SEEN[1], pixel).oneMinus()),
  }
}

/** 1 on an instance of stone, 0 on one of ice: those from `iceFrom` on (`Won`). */
function thawedBefore (iceFrom: Node<'float'> = uniform(NO_ICE)): Node<'float'> {
  return varying(step(float(instanceIndex), iceFrom.sub(0.5))) as unknown as Node<'float'>
}

/**
 * Stone: boulders, everything stacked or walled from them, the reef.
 *
 * Blotched in patches a stride across, mottled within them, gritty close
 * to, and cracked, the cracks dark and cut in. It is flagstone: in leaves,
 * which show on every side of it as bands and as partings weathered in,
 * each stone's its own and lying as the stone lies. Lichen has crusted it
 * where the light is, on its top and its faces to the south; its north
 * side is dark with the wet, and mossed. Its own grey comes from the
 * material and the instance.
 *
 * A stone that was split and laid (`dressed`) is a block, and where on the
 * block a fragment is says the rest: its arrises are knocked round and
 * chipped, its face stands proud of its edges, and the stones beside it
 * take the sky off those. And a block is not one stone but a lift of
 * flags (`shared/coursing.ts`): thin courses, no two a thickness, each
 * broken into stones that break joint, each stone its own grey, proud of
 * the next or back from it, a line of shade between: so a wall is drawn
 * by its beds, as a dry wall of flagstone is. The snow is driven into
 * every bed, on the ledge of the flag under, and stuck on its windward
 * face (`holds`); the hoar is thickest on its arrises (`rimed`).
 *
 * All of it takes the lanterns' light where it stands by one (`lamplit`).
 *
 * And where it stands in the tide it is the sea's: from a little under high
 * water down it is grown over with weed (`shore.ts`), dark and lumpy, in a
 * ragged line the ebb shows on every stone alike, wherever in the world it
 * was put. A stone up the hill never knows.
 *
 * And where it was never moved (`living`), a stack or a reef, it is the
 * same stone seen whole: beds in bands, partings the snow lies in, joints
 * that stand, the spray frozen down them (`LIVING`).
 *
 * Every stone is one program, laid or not, loose or living: what a
 * boulder is not is multiplied by nothing, and what the living rock has
 * more of is told in uniforms.
 */
export function stone (seen: Seen, { dressed = false, rock = true, living, iceFrom }: Won = {}): Surface {
  const thawed = thawedBefore(iceFrom)
  const laid   = uniform(dressed ? 1 : 0)
  const leaved = uniform(rock ? 1 : 0).mul(thawed)
  const bedded = uniform(living ? 1 : 0)
  const scaled = (pitch: readonly [number, number, number]): [number, number, number] => [ pitch[0] * (living?.[0] ?? 1), pitch[1] * (living?.[1] ?? 1), pitch[2] * (living?.[2] ?? 1) ]

  // What differs between a loose stone and the living rock is told, not
  // compiled: the pitch of its beds and partings, how strong they are, and
  // which way its cracks run.
  const told = {
    tone:   uniform(living ? LIVING.tone : BED_TONE),
    high:   uniform(living ? LIVING.high : BED_HIGH),
    dark:   uniform(living ? LIVING.parting.dark : PARTING.dark),
    deep:   uniform(living ? LIVING.parting.deep : PARTING.deep),
    stands: uniform(new THREE.Vector3(1, living ? LIVING.stands : 1, 1)),
  }

  const blotch = grain(seen, 0.7)
  const mottle = grain(seen, 2.3)
  const fine   = grit(seen, 8.5)
  const run    = mx_noise_float(seen.at.mul(told.stands).mul(CRACK.pitch))
  const crack  = smoothstep(0, CRACK.wide, abs(run)).oneMinus()
    .mul(kept(seen, CRACK.pitch * 2))
    .mul(mix(1, SOUND, laid))
  const weed   = wrackOn(positionWorld.y.sub(HIGH_WATER), blotch.mul(0.6).add(mottle.mul(0.4))).mul(thawed)
  const fronds = wrack()

  // Which stone of its mesh this is, as a number of its own: the beds are
  // read in the stone's own space, which every stone of a mesh shares, and
  // this moves each to another part of the bed.
  const one    = varying(hash(instanceIndex)) as unknown as Node<'float'>
  const own    = positionGeometry
  const within = { at: own.add(vec3(one.mul(61), one.mul(37), one.mul(23))), pixel: length(fwidth(own)), fine: seen.fine }
  const leaf   = grain(within, tuned(living ? scaled(LIVING.beds) : BEDS)).mul(leaved)
  const parted = vein(within, tuned(living ? scaled(LIVING.parting.pitch) : PARTING.pitch), PARTING.wide).mul(leaved)
  const banded = mix(vec3(1, 1, 1), mix(vec3(...COLD), vec3(...WARM), clamp(leaf.mul(LIVING.warm).add(0.5), 0, 1)), bedded)

  const { arris, joint, ledge } = hewn(own, mottle)
  const flags                   = coursed(own, one, within.pixel)
  const shut                    = joint.mul(joint).mul(JOINT.shade)
    .add(arris.mul(arris).mul(arris)
      .mul(JOINT.open))
    .max(flags.joint.mul(FLAG.dark))
    .mul(laid)
  const flag = mix(one, flags.each, flags.near)
  const odd  = mix(vec3(...COLD), vec3(...WARM), flag.mul(13.7).fract()).mul(one.sub(0.5).mul(ODD)
    .add(flags.each.sub(0.5).mul(flags.near)
      .mul(FLAG.odd))
    .add(1))
  const set                     = flags.each.mul(5.3).fract()
    .sub(0.5)
    .mul(flags.joint.oneMinus())
    .mul(flags.near)
    .mul(FLAG.proud * 2)
    .sub(flags.joint.mul(FLAG.deep))
    .mul(flags.bed.oneMinus())

  // By aspect: the facet's own turn to the sky and to the south.
  const facet  = normalWorldGeometry
  const turned = dot(facet.xz, vec2(...SUNWARD))
  const light  = clamp(facet.y.max(0).mul(LIT.top)
    .add(turned.mul(LIT.turn))
    .add(LIT.base), 0, 1)
  const crust = smoothstep(0.22, 0.42, mottle.add(blotch.mul(0.5)).add(light.sub(0.5).mul(0.6)
    .mul(leaved)))
  const damp  = smoothstep(0.1, 0.75, turned.negate()).mul(facet.y.max(0).oneMinus())
    .mul(leaved)
  const moss  = damp.mul(smoothstep(-0.15, 0.3, blotch.sub(mottle.mul(0.4)))).mul(mix(0.45, 1, joint.mul(laid)))

  const sage  = mix(ink('cairn'), ink('grassDry'), 0.45).mul(1.3)
  const green = ink('grass').mul(0.5)

  return {
    colour: plain => {
      const grey    = toned(mix(plain, plain.mul(odd), laid).mul(banded), blotch.mul(0.5).add(mottle.mul(0.3))
        .add(fine.mul(0.3))
        .add(leaf.mul(told.tone.div(0.34))), 0.34)
        .mul(parted.mul(told.dark).oneMinus())
        .mul(crack.mul(-0.5).add(1))
      const crusted = mix(grey.mul(crust.mul(leaved.oneMinus()).mul(PALED)
        .add(1)), toned(sage, mottle.mul(0.6).add(fine.mul(0.4)), 0.25), crust.mul(leaved).mul(CRUSTED))
      const mossed  = mix(crusted.mul(damp.mul(-DAMP).add(1)), toned(green, mottle, 0.3), moss.mul(MOSSED))

      return mix(
        mossed.mul(shut.oneMinus()),
        toned(fronds, mottle.mul(0.7).add(fine.mul(0.4)), 0.4),
        weed.mul(WEEDED),
      )
    },

    height: blotch.mul(0.07).add(mottle.mul(0.035))
      .add(fine.mul(0.006))
      .add(crust.mul(0.012))
      .add(leaf.mul(told.high))
      .sub(parted.mul(told.deep))
      .sub(crack.mul(0.04))
      .sub(arris.mul(arris).mul(ARRIS.deep)
        .add(joint.mul(joint).mul(JOINT.proud))
        .sub(set)
        .mul(laid))
      .add(weed.mul(mottle).mul(0.05)),

    holds: snow => {
      const square = dot(facet.xz, vec2(-snow.lee[0], -snow.lee[1]))
      const stuck  = smoothstep(HELD.stuck[0], HELD.stuck[1], square).mul(smoothstep(0.2, 0.3, blotch.mul(0.6).add(mottle.mul(0.7))
        .add(fine.mul(0.35))
        .sub(joint.mul(0.25))))
        .mul(HELD.share)
      const packed = max(ledge, flags.ledge.mul(FLAG.held)).mul(smoothstep(-0.35, 0.25, mottle.add(blotch.mul(0.5))))
        .mul(mix(0.45, 1, smoothstep(-0.3, 0.5, square)))

      return max(snow.lies, max(max(stuck, packed).mul(laid), parted.mul(bedded).mul(LIVING.snowed)).mul(snow.over))
    },

    // On the living rock the spray coats what is level, and hangs in
    // icicles down what stands.
    glazed: frost => frost.glaze.mul(mix(1, mix(smoothstep(LIVING.iced[0], LIVING.iced[1], frost.drips), 1, smoothstep(LIVING.level[0], LIVING.level[1], facet.y)), bedded)),

    rimed: frost => frost.lies.mul(arris.mul(EDGE_RIME).mul(laid)
      .add(1)).clamp(0, 1),

    lamplit: true,
  }
}

// perf: five gradient noises a fragment of stone (six on desktop, with the
// grit): the blotch, the mottle and the crack it always had, and two for the
// beds, read in the stone's own space. Where on a block a fragment is costs
// a dozen multiplies and no lookup, and which flag of it three hashes more
// (`shared/coursing.ts`); both are worked out on boulders too, for
// nothing: that keeps every stone in the world one program. The living rock
// costs no noise more: its beds, partings and joints are the loose stone's
// own three at another pitch, told in uniforms, and its icicles the frost's.
