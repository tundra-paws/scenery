// src/world/shared/halo.ts
import { acos, clamp, dot, exp, length, max, mix, pow, smoothstep, sqrt, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'

/**
 * How far from the sun or the moon the ring stands, in degrees: the least a
 * six-sided crystal of ice can turn the light that goes through it. The same
 * for every ring anyone has seen.
 */
export const RING = 22

/** How sharp the ring's inner edge is, and how far its light trails off outward, in degrees. */
const EDGE = 1.3
const TAIL = 3.4

/** How bright the ring is, as a share of its body's own colour, and how much more of it the ice gives where it is thick. */
const BRIGHT = 0.46
const THIN   = 0.35

/**
 * The mock suns: how far past the ring they stand, how far their tails run
 * on away from the sun, how tall they are (as the sine of a height), and how
 * bright.
 */
const DOG      = 0.7
const DOG_TAIL = 3.6
const DOG_TALL = 0.03
const DOG_GLOW = 0.55

/**
 * The arc that touches the ring's top when the body is low: how fast its
 * arms leave the ring as they go out (degrees for every unit of one less the
 * cosine of the angle round from the top), and how bright.
 */
const ARMS     = 34
const ARC_GLOW = 0.5

/**
 * The pillar over a body on the horizon: half its width (as a sine), how
 * high it stands (as a sine), how bright, and the heights of the body, as
 * sines, between which it is there: full on the horizon, gone by seven
 * degrees up or four down.
 */
const PILLAR_WIDE = 0.017
const PILLAR_TALL = 0.16
const PILLAR_GLOW = 0.34
const PILLAR_OVER = [ 0.035, 0.12 ] as const
const PILLAR_DOWN = [ -0.07, -0.025 ] as const

/** The inner edge of everything the ice makes is red: the body's colour with its blue and half its green taken out. */
const RED = vec3(1, 0.62, 0.34)

/**
 * The light the ice aloft makes of a body low in the sky, toward
 * `direction`, as a share of that body's own colour: a ring 22 degrees out,
 * red inside and trailing off outward; a mock sun either side of it at the
 * body's own height, red toward the sun and with a white tail away from
 * it; an arc touching the ring's top, its arms rising; and, when the body is
 * on the horizon, a pillar standing over it.
 *
 * `body` is toward the sun or the moon and `ice` how much ice is that way,
 * 0 to 1 (`iceCover` in `shared/cirrus.ts`). Nothing here is drawn where
 * there is no high cloud to make it: the ring is brightest in the streaks.
 * It is all one phenomenon, so it is all one function of the angle from the
 * body and the height over the horizon, and costs no draw call.
 */
export function haloLight (direction: Node<'vec3'>, body: Node<'vec3'>, ice: Node<'float'>): Node<'vec3'> {
  const toward = clamp(dot(direction, body), -1, 1)
  const away   = acos(toward).mul(180 / Math.PI)

  /** A band with a sharp inner edge at `from` degrees and a tail `tail` degrees long. */
  const band = (from: Node<'float'> | number, tail: number): Node<'float'> => smoothstep(-EDGE, 0, away.sub(from)).mul(exp(max(away.sub(from), 0).div(-tail)))

  /** White, and red along the inner edge at `from`. */
  const tint = (from: Node<'float'> | number): Node<'vec3'> => mix(RED, vec3(1), smoothstep(-0.4, 1.6, away.sub(from)))

  // How far round the ring from its top this way is, as a cosine: 1 over
  // the body, 0 level with it.
  const flat  = sqrt(max(body.y.mul(body.y).oneMinus(), 0.0001))
  const sine  = sqrt(max(toward.mul(toward).oneMinus(), 0.0001))
  const round = clamp(direction.y.sub(body.y.mul(toward)).div(sine.mul(flat)), -1, 1)

  const ring = band(RING, TAIL).mul(BRIGHT)

  // The mock suns stand at the body's own height.
  const level = exp(pow(direction.y.sub(body.y).div(DOG_TALL), 2).negate())
  const dogs  = band(RING + DOG, DOG_TAIL).mul(level)
    .mul(DOG_GLOW)

  // The arc: where its arms are, further out the further round from the top.
  const arms = round.oneMinus().mul(ARMS)
    .add(RING)
  const arc  = band(arms, TAIL * 0.6).mul(pow(max(round, 0), 10))
    .mul(ARC_GLOW)

  // The pillar, straight up from a body on the horizon and a little down.
  const ahead = max(dot(direction.xz, body.xz), 0)
  const aside = direction.x.mul(body.z).sub(direction.z.mul(body.x))
    .div(max(length(body.xz), 0.0001))
  const lifted = direction.y.sub(body.y)
  const column = exp(pow(aside.div(PILLAR_WIDE), 2).negate()).mul(exp(max(lifted, lifted.mul(-4)).div(-PILLAR_TALL)))
  const low    = smoothstep(PILLAR_DOWN[0], PILLAR_DOWN[1], body.y).mul(smoothstep(PILLAR_OVER[1], PILLAR_OVER[0], body.y))
  const pillar = column.mul(low).mul(ahead.greaterThan(0).select(1, 0))
    .mul(PILLAR_GLOW)

  const made = tint(RING).mul(ring)
    .add(tint(RING + DOG).mul(dogs))
    .add(tint(arms).mul(arc))
    .add(pillar)

  return made.mul(mix(THIN, 1, ice))
}

// perf: an arc cosine, four exponentials and three square roots a fragment
// of the sky, twice (the sun's and the moon's). No draw call, no triangle,
// no texture.
