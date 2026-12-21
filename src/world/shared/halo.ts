// src/world/shared/halo.ts
import { acos, asin, clamp, dot, exp, max, mix, normalize, pow, smoothstep, sqrt, vec2, vec3 } from 'three/tsl'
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
 * The pillar the ice in the air near the ground makes of a low body: plates
 * of it lying flat as they drift down, each tipped a little, give the light
 * back from straight over and straight under the body. How wide it is
 * either side of its middle, in degrees, and how much wider it grows for
 * every unit of sine it climbs; how far it reaches up and down, as the sine
 * of a height over which it loses two thirds of its light; and how bright
 * it is at the body, and how much of that the dust far off the body keeps.
 */
const PILLAR_WIDE  = 1.1
const PILLAR_FLARE = 1.6
const PILLAR_UP    = 0.32
const PILLAR_DOWN  = 0.09
const PILLAR_GLOW  = 1.6

/** The inner edge of everything the ice makes is red: the body's colour with its blue and half its green taken out. */
const RED = vec3(1, 0.62, 0.34)

/** A number times itself: a power's base may not be negative in a shader, and these are. */
function squared (value: Node<'float'>): Node<'float'> {
  return value.mul(value)
}

/**
 * The light the ice aloft makes of a body low in the sky, toward
 * `direction`, as a share of that body's own colour: a ring 22 degrees out,
 * red inside and trailing off outward; a mock sun either side of it at the
 * body's own height, red toward the sun and with a white tail away from
 * it; and an arc touching the ring's top, its arms rising.
 *
 * `body` is toward the sun or the moon and `ice` how much ice is that way,
 * 0 to 1 (`highCloud` in `shared/cirrus.ts`). Nothing here is drawn where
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
  const level = exp(squared(direction.y.sub(body.y).div(DOG_TALL)).negate())
  const dogs  = band(RING + DOG, DOG_TAIL).mul(level)
    .mul(DOG_GLOW)

  // The arc: where its arms are, further out the further round from the top.
  const arms = round.oneMinus().mul(ARMS)
    .add(RING)
  const arc  = band(arms, TAIL * 0.6).mul(pow(max(round, 0), 10))
    .mul(ARC_GLOW)

  const made = tint(RING).mul(ring)
    .add(tint(RING + DOG).mul(dogs))
    .add(tint(arms).mul(arc))

  return made.mul(mix(THIN, 1, ice))
}

/**
 * The light the diamond dust makes of a low body, toward `direction`: a
 * pillar standing straight up out of it and a shorter one straight down,
 * as a share of the body's own colour. White: the plates give the light
 * back, they do not bend it. `dust` is how much ice is in the air (`frost`).
 */
export function pillarLight (direction: Node<'vec3'>, body: Node<'vec3'>, dust: Node<'float'>): Node<'float'> {
  const flat = normalize(vec2(body.x, body.z).add(vec2(0.0001, 0)))

  // How far this way is from the upright through the body, in degrees, and
  // how far up or down it is from the body, as a sine.
  const aside  = asin(clamp(direction.x.mul(flat.y).sub(direction.z.mul(flat.x)), -1, 1)).mul(180 / Math.PI)
  const facing = smoothstep(0, 0.2, dot(vec2(direction.x, direction.z), flat))
  const rise   = direction.y.sub(body.y)
  const wide   = max(rise, 0).mul(PILLAR_FLARE)
    .add(1)
    .mul(PILLAR_WIDE)
  const across = exp(squared(aside.div(wide)).negate())
  const along  = exp(max(rise, 0).div(-PILLAR_UP)
    .sub(max(rise.negate(), 0).div(PILLAR_DOWN)))

  return across.mul(along).mul(facing)
    .mul(dust)
    .mul(PILLAR_GLOW)
}

// perf: an arc cosine, four exponentials and two square roots a fragment
// of the sky, once: for whichever body is up. No draw call, no triangle,
// no texture.
