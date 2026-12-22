// src/world/features/water/wake.ts
import { abs, clamp, dot, float, length, max, min, select, sin, smoothstep, vec2 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import { WAKE_AGO, WAKE_BEST } from '../../shared/wash.ts'

/**
 * How many seconds lie between the places a wake is drawn through, the bow
 * first: what turns the length of each stretch into how fast the boat was
 * going over it.
 */
const SPANS = WAKE_AGO.map((ago, place) => ago - (WAKE_AGO[place - 1] ?? 0))

/** How fast the two arms of a wake open, for each unit astern: a ship's waves keep one angle whatever she is. */
const OPENS = 0.3

/** How wide an arm of it is drawn, and the churned water down its middle, as a part of the boat's beam. */
const ARM   = 0.1
const CHURN = 0.7

/** The way she must have on, as a part of her best, before she leaves any white, and to leave all of it. */
const MAKES = [ 0.12, 0.55 ] as const

/**
 * The lane she leaves through the ice (`shared/floes.ts`): how wide, as a
 * part of her beam, and how much way she must have on to open one at all.
 * It closes behind her as the wake fades: the pack drifts back in.
 */
const LANE   = [ 1.5, 0.8 ] as const
const SHOVES = [ 0.02, 0.2 ] as const

/** What a boat under way does to the sea: the white she leaves, and how much of the ice she has pushed aside. */
export interface Wake {
  white: Node<'float'>
  lane:  Node<'float'>
}

/** What a wake is worked out from: the place, the boat (its middle and the way its bow points), half its length and beam, where it has been, the time and the ripples' sum. */
export interface Astern {
  at:    Node<'vec2'>
  boat:  Node<'vec4'>
  hull:  Node<'vec2'>
  trail: readonly [Node<'vec4'>, Node<'vec4'>]
  now:   Node<'float'>
  chop:  Node<'float'>
}

/**
 * The white a boat under way leaves on the sea at a place: two arms opening
 * astern from her bow, and the water her hull has churned between them,
 * fading the further behind her they lie.
 *
 * Drawn along where she has been (`wash.trail`), not straight astern, so it
 * bends where she turned. At her anchor she has been nowhere: every stretch
 * of it has no length, and there is no white. Nearest of four stretches is
 * found by hand, unrolled: a loop would be the same sums. Down the same
 * line she has pushed the ice aside.
 */
export function wakeOn ({ at, boat, hull, trail, now, chop }: Astern): Wake {
  const places = [ boat.xy.add(boat.zw.mul(hull.x)), trail[0].xy, trail[0].zw, trail[1].xy, trail[1].zw ]

  let off: Node<'float'>    = float(1e3)
  let astern: Node<'float'> = float(0)
  let pace: Node<'float'>   = float(0)
  let run: Node<'float'>    = float(0)

  SPANS.forEach((span, index) => {
    const from    = places[index]!
    const stretch = places[index + 1]!.sub(from)
    const long    = length(stretch)
    const part    = clamp(dot(at.sub(from), stretch).div(max(long.mul(long), 1e-4)), 0, 1)
    const away    = length(at.sub(from).sub(stretch.mul(part)))
    const nearer  = away.lessThan(off)

    // The first stretch begins at her bow, half her length ahead of where she is.
    const made = index ? long : max(long.sub(hull.x), 0)

    astern = select(nearer, run.add(long.mul(part)), astern)
    pace   = select(nearer, made.div(span * WAKE_BEST), pace)
    off    = min(off, away)
    run    = run.add(long)
  })

  const spent = clamp(astern.div(max(run, 0.5)), 0, 1)
  const going = smoothstep(MAKES[0], MAKES[1], pace)

  // The arms: thin lines that open as they fall astern, broken into
  // lengths that run back along them.
  const arm   = smoothstep(ARM * 2.6, ARM * 0.6, abs(off.sub(astern.mul(OPENS)).sub(0.1)))
    .mul(sin(astern.mul(1.9).sub(now.mul(2.6))
      .add(chop.mul(0.7))).mul(0.3)
      .add(0.7))
    .mul(spent.oneMinus().pow(1.4))

  // The churn: white down the middle of it from her stern on, wide as she
  // is and thinning, broken by the ripples it lies on.
  const wide  = hull.y.mul(CHURN)
  const churn = smoothstep(wide, wide.mul(0.35), off)
    .mul(smoothstep(hull.x.mul(1.5), hull.x.mul(2.1), astern))
    .mul(smoothstep(-1.6, 1.2, chop.add(sin(dot(at, vec2(1.7, 2.3)).sub(now.mul(1.3))))))
    .mul(spent.oneMinus().pow(1.6))

  const lane = smoothstep(hull.y.mul(LANE[0]), hull.y.mul(LANE[1]), off)
    .mul(spent.oneMinus().pow(0.8))
    .mul(smoothstep(SHOVES[0], SHOVES[1], pace))

  return { white: max(arm.mul(0.6), churn.mul(0.7)).mul(going), lane }
}

/**
 * How much of a boat's sail's shadow lies on the sea at a place in the
 * boat's own frame: inside the four-sided shape the shadows of its corners
 * make (`wash.sail`), soft at its edge. The corners come turned the one way
 * round, so inside is the same side of every edge.
 */
export function sailShadeOn (local: Node<'vec2'>, [ first, second ]: readonly [Node<'vec4'>, Node<'vec4'>]): Node<'float'> {
  const corners = [ first.xy, first.zw, second.xy, second.zw ]

  let inside: Node<'float'> = float(1e3)

  corners.forEach((corner, index) => {
    const edge = corners[(index + 1) % 4]!.sub(corner)
    const to   = local.sub(corner)

    inside = min(inside, edge.x.mul(to.y).sub(edge.y.mul(to.x))
      .div(max(length(edge), 1e-3)))
  })

  return smoothstep(-0.05, 0.4, inside)
}

// perf: cheap — four stretches of a wake and four edges of a shadow, a few
// dozen multiplies, and only for the sea near the boat (`shader.ts`).
