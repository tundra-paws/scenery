// src/world/shared/bow.ts
import { dot, exp, float, max, min, smoothstep, sqrt, vec2 } from 'three/tsl'
import type { Node } from 'three/webgpu'

/**
 * How far from the point opposite the sun the bow's red edge stands, in
 * degrees, and how wide its colours are inward of that. The first is the
 * angle a drop of water turns the light by, the same for every bow; the
 * second is half as wide again as a real one, to be seen at this size.
 */
export const PRIMARY = 42.4
export const BAND    = 3

/** The second bow outside it: where its red (inner) edge stands, and how faint it is beside the first. */
export const SECOND       = 50.2
export const SECOND_FAINT = 0.3

/**
 * How much further than its streaks a shower's rain reaches: the streaks are
 * the heavy middle of it, and the fine rain round them, too thin to draw, is
 * still enough to hang a bow in.
 */
export const VEIL = 3

/** World units of rain a line of sight goes through for two thirds of the bow's light to be in it. */
export const THROUGH = 60

/** How far a shower's rain leans back from under its cloud at the sea, for every unit it has fallen (`SLANT` in `clouds/rain.ts`), halved: where the middle of its fall is. */
const LEAN = 0.16

/** A shower, as the bow knows it: where its middle is on the ground, and half the length and width of the ground its streaks fall on. */
export interface Rain {
  x:     number
  z:     number
  reach: readonly [number, number]
}

/** What a line of sight meets of the rain: how much of it, and how far off it begins. */
export interface RainMet {

  /** World units of rain along the line, thinned toward a shower's edge. */
  through: Node<'float'>

  /** How far along the line the nearest of it begins; `far` where there is none. */
  from: Node<'float'>
}

/**
 * How many world units of rain a line of sight goes through: from a place,
 * toward a unit direction, through every shower's rain, which stands between
 * the sea and the cloud's base over an ellipse `wide` times the streaks'
 * own, long along the wind.
 *
 * The same sums as `rainMet`, on the CPU, for the tests that hold a typed
 * shower where its bow can be seen.
 */
export function rainAlong (from: readonly [number, number, number], toward: readonly [number, number, number], showers: readonly Rain[], wind: readonly [number, number], base: number, wide: number = VEIL): number {
  const rise = Math.abs(toward[1]) < 1e-4 ? 1e-4 : toward[1]
  const low  = Math.min(-from[1] / rise, (base - from[1]) / rise)
  const high = Math.max(-from[1] / rise, (base - from[1]) / rise)

  let sum = 0

  for (const shower of showers) {
    const ox = from[0] - (shower.x - wind[0] * base * LEAN)
    const oz = from[2] - (shower.z - wind[1] * base * LEAN)
    const px = (ox * wind[0] + oz * wind[1]) / (shower.reach[0] * wide)
    const pz = (oz * wind[0] - ox * wind[1]) / (shower.reach[1] * wide)
    const qx = (toward[0] * wind[0] + toward[2] * wind[1]) / (shower.reach[0] * wide)
    const qz = (toward[2] * wind[0] - toward[0] * wind[1]) / (shower.reach[1] * wide)
    const a  = Math.max(qx * qx + qz * qz, 1e-9)
    const b  = px * qx + pz * qz
    const d  = b * b - a * (px * px + pz * pz - 1)

    if (d <= 0)
      continue

    const enter = Math.max((-b - Math.sqrt(d)) / a, low, 0)
    const leave = Math.min((-b + Math.sqrt(d)) / a, high)
    const core  = Math.min(1, Math.max(0, d / a / 0.6))

    sum += Math.max(leave - enter, 0) * core * core * (3 - 2 * core)
  }

  return sum
}

/**
 * The same for a shader: `showers` are the weather's own, each
 * `[x, z, half its length, half its width]` and all zero where there is
 * none (`world.weather.showers`). `far` is what `from` answers where the
 * line meets no rain.
 */
export function rainMet (origin: Node<'vec3'>, toward: Node<'vec3'>, showers: readonly Node<'vec4'>[], wind: readonly [number, number], base: number, wide: number, far: number): RainMet {
  const along = vec2(wind[0], wind[1])
  const aside = vec2(-wind[1], wind[0])
  const rise  = toward.y.abs().lessThan(1e-4)
    .select(1e-4, toward.y)
  const sea   = origin.y.negate().div(rise)
  const cloud = origin.y.negate().add(base)
    .div(rise)
  const low  = min(sea, cloud)
  const high = max(sea, cloud)

  let through: Node<'float'> = float(0)
  let from: Node<'float'>    = float(far)

  for (const shower of showers) {
    const reach = max(shower.zw.mul(wide), 0.001)
    const off   = origin.xz.sub(shower.xy.sub(along.mul(base * LEAN)))
    const p     = vec2(dot(off, along), dot(off, aside)).div(reach)
    const q     = vec2(dot(toward.xz, along), dot(toward.xz, aside)).div(reach)
    const a     = max(dot(q, q), 1e-9)
    const b     = dot(p, q)
    const d     = b.mul(b).sub(a.mul(dot(p, p).sub(1)))
    const root  = sqrt(max(d, 0))
    const enter = max(max(b.negate().sub(root)
      .div(a), low), 0)
    const leave = min(b.negate().add(root)
      .div(a), high)
    const there = d.greaterThan(0).and(shower.z.greaterThan(0))
      .select(1, 0)
    const part  = max(leave.sub(enter), 0).mul(smoothstep(0, 0.6, d.div(a)))
      .mul(there)

    through = through.add(part)
    from    = min(from, part.greaterThan(0).select(enter, far))
  }

  return { through, from }
}

/** How much of the bow's light a length of rain holds, 0 to 1. */
export function lightIn (through: Node<'float'>): Node<'float'> {
  return exp(through.div(-THROUGH)).oneMinus()
}

// perf: a square root and three divisions a shower, wherever it is asked: a
// vertex and a fragment of the bow's two thin strips (`features/bow`).
