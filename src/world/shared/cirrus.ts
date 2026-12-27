// src/world/shared/cirrus.ts
import { abs, cos, dot, float, floor, fract, max, min, mix, normalize, pow, select, sin, smoothstep, vec2, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import { smoothstep as eased } from 'threejs-scenes/primitives'

import { ALOFT } from './wind.ts'

/**
 * How high the high cloud is laid, in world units over the sea. Only the
 * ratio to its features' sizes matters to the eye: it is drawn on the dome,
 * as far off as the sky, and never comes nearer as the camera moves.
 */
const HEIGHT = 900

/**
 * The mackerel sky: its cloudlets stand in rows across the wind aloft, this
 * far apart along it and across it, in world units on the layer; how far a
 * cloudlet may stray from its place in the row, as a share of its cell; and
 * how wide one is at most and at least, as a share of its cell, before its
 * field thins it. A row is set half a cloudlet along from the one before.
 */
const CELL   = [ 66, 44 ] as const
const STRAY  = 0.42
const PUFF   = [ 0.36, 0.95 ] as const
const RAGGED = 0.72

/** The share of a field's places where no cloudlet stands. */
const GONE = 0.12

/** The rows bend as a billow does: how often along the wind, in cells, and how far across. */
const WAVE = [ 0.33, 0.35 ] as const

/**
 * Where the layer lies: its fields drawn out along the wind, this long and
 * this wide, and the share of the field's noise between which a field
 * begins and is whole. Its cloudlets shrink to nothing toward its edge, as
 * a real field breaks up there.
 */
const FIELD = { long: 1400, wide: 520 } as const
const LIES  = [ 0.55, 0.74 ] as const

/** How thick it is where it does: never more than the sky behind it shows through a little. */
const OPACITY = 0.74

/**
 * The mares' tails, in the clear between the fields: one streak at most in
 * a cell of the layer this long along the wind and this wide across it, a
 * share of the cells holding one, its head this wide as a share of its cell
 * and hooked up this far across it as the streak ends, and its fibres
 * combed this fine across. How thick one is at its head.
 */
const TAIL      = { long: 560, wide: 220 } as const
const TAILS     = 0.45
const HEAD      = 0.12
const HOOK      = 0.26
const FIBRE     = 9
const TAIL_BODY = 0.55

/** The field's values between which the ice too thin to see comes in: wider than the cloud the eye can see. */
const ICE = [ 0.22, 0.5 ] as const

/**
 * How the light finds a cloudlet: how much brighter its side toward the body
 * is than its far side; how far a thin edge seen against the light glows
 * past the lit colour, and how dark a heart is against it; and the angle's
 * cosine from the body inside which thin cloud shows the light's colours
 * split, and how strongly.
 */
const SIDES  = 0.42
const SILVER = 0.75
const HEART  = 0.45

/** How much darker a cloudlet's thick heart is than its edge, seen from under it: the light has further to come. */
const UNDERSIDE = 0.3
const IRIS      = [ 0.955, 0.985, 0.9975 ] as const
const IRIS_BY   = 0.12

/** The sun's height, as a sine, under which the high cloud is still lit from below after the land has lost it, and over which it is not yet: the afterglow. How strongly. */
const UNDERLIT = [ -0.12, -0.02, 0.26 ] as const
const AFTER    = 0.55

/** The layer's frame: along the wind aloft, and across it. */
const ACROSS = [ -ALOFT[1], ALOFT[0] ] as const

/** What the high cloud is toward a direction. */
export interface HighCloud {

  /** How much of the sky it veils there, from 0 to `OPACITY`. */
  cover: Node<'float'>

  /**
   * The ice it is made of, 0 to 1: the fields, far wider than the cloud the
   * eye can see in them, since a veil of ice too thin to see still turns
   * the light that comes through it (`shared/halo.ts`).
   */
  ice: Node<'float'>

  /** How thick it is there, 0 to 1: a cloudlet's heart against its edge, a tail's head against its fibres. */
  thick: Node<'float'>

  /** Out from the heart of the cloudlet this is in, in the layer's frame (`ALOFT`, across it), as far as its edge: how it is turned to the light. */
  lean: Node<'vec2'>
}

/** What the light on the high cloud is: the low cloud's two, the body's way, and the sun's own, for the afterglow. */
export interface HighLight {
  lit:   Node<'vec3'>
  shade: Node<'vec3'>
  body:  Node<'vec3'>
  sun:   Node<'vec3'>
  disc:  Node<'vec3'>
}

/** The thickest cloudlet at a place, and which way out of its heart the place is. */
interface Cloudlets {
  thick: Node<'float'>
  lean:  Node<'vec2'>
}

/** A number from 0 to 1 for a cell of the layer, the same every time. */
function hashAt (at: Node<'vec2'>): Node<'float'> {
  const p = fract(vec3(at.x, at.y, at.x).mul(0.1031))
  const q = p.add(dot(p, p.yzx.add(33.33)))

  return fract(q.x.add(q.y).mul(q.z))
}

/** Value noise: the cells' numbers, eased between. */
function noiseAt (at: Node<'vec2'>): Node<'float'> {
  const cell = floor(at)
  const part = fract(at)
  const ease = part.mul(part).mul(part.mul(-2).add(3))

  return mix(
    mix(hashAt(cell), hashAt(cell.add(vec2(1, 0))), ease.x),
    mix(hashAt(cell.add(vec2(0, 1))), hashAt(cell.add(vec2(1, 1))), ease.x),
    ease.y,
  )
}

/** `hashAt` on the CPU. */
function hashOf (x: number, y: number): number {
  const fract = (value: number): number => value - Math.floor(value)
  const px    = fract(x * 0.1031)
  const py    = fract(y * 0.1031)
  const pz    = px
  const lean  = px * (py + 33.33) + py * (pz + 33.33) + pz * (px + 33.33)

  return fract((px + lean + py + lean) * (pz + lean))
}

/** `noiseAt` on the CPU. */
function valueAt (x: number, y: number): number {
  const cellX = Math.floor(x)
  const cellY = Math.floor(y)
  const partX = x - cellX
  const partY = y - cellY
  const easeX = partX * partX * (3 - 2 * partX)
  const easeY = partY * partY * (3 - 2 * partY)
  const low   = hashOf(cellX, cellY) + (hashOf(cellX + 1, cellY) - hashOf(cellX, cellY)) * easeX
  const high  = hashOf(cellX, cellY + 1) + (hashOf(cellX + 1, cellY + 1) - hashOf(cellX, cellY + 1)) * easeX

  return low + (high - low) * easeY
}

/**
 * The cloudlets of a field: the nine cells round `at` (in cells), each a
 * rounded lump strayed from its place in its row, as wide as `swell` lets
 * it, its edge broken by `rag`. The thickest wins, and says how it leans.
 */
function cloudlets (at: Node<'vec2'>, swell: Node<'float'>, rag: Node<'float'>): Cloudlets {
  const row  = floor(at.y)
  const off  = fract(row.mul(0.5))
  const cell = floor(vec2(at.x.sub(off), at.y))
  const part = vec2(at.x.sub(off), at.y).sub(cell)

  let thick: Node<'float'> = float(0)
  let lean: Node<'vec2'>   = vec2(0, 0)

  for (let across = -1; across <= 1; across += 1)
    for (let along = -1; along <= 1; along += 1) {
      const id    = cell.add(vec2(along, across))
      const shift = fract(id.y.mul(0.5)).sub(off)
      const place = vec2(hashAt(id), hashAt(id.add(41.7))).sub(0.5)
        .mul(STRAY)
        .add(vec2(along, across))
        .add(vec2(shift.add(0.5), 0.5))
      const radius = mix(PUFF[0], PUFF[1], hashAt(id.add(83.1))).mul(swell)
        .mul(smoothstep(GONE, GONE + 0.08, hashAt(id.add(29.9))))
      const out  = part.sub(place).div(max(radius, 0.001))
      const lump = smoothstep(1.05, 0, out.length().add(rag))
      const won  = lump.greaterThan(thick)

      lean  = select(won, out, lean)
      thick = max(thick, lump)
    }

  return { thick, lean }
}

/**
 * The mares' tails toward `combed` (on the layer, in its frame): in some
 * cells a streak, thin and combed into fibres, fading back along the wind
 * from a head that hooks up across it as it ends.
 */
function maresTails (combed: Node<'vec2'>): Node<'float'> {
  const at    = combed.div(vec2(TAIL.long, TAIL.wide))
  const cell  = floor(at)
  const part  = fract(at)
  const has   = smoothstep(1 - TAILS, 1 - TAILS + 0.08, hashAt(cell.add(7.3)))
  const along = part.x
  const curve = hashAt(cell.add(19.1)).mul(0.36)
    .add(0.32)
    .add(pow(along, 3).mul(HOOK))
  const wide  = mix(HEAD * 0.35, HEAD, pow(along, 2))
  const near  = smoothstep(wide, wide.mul(0.2), abs(part.y.sub(curve)))
  const fibre = noiseAt(vec2(combed.x.div(TAIL.long * 0.4), part.y.mul(FIBRE * 3))).mul(0.7)
    .add(0.3)
  const fades = smoothstep(0.02, 0.6, along).mul(smoothstep(1, 0.9, along))

  return has.mul(near).mul(fibre)
    .mul(fades)
}

/**
 * The high cloud toward `direction`: a mackerel sky, rounded cloudlets in
 * rows across the wind aloft, lying in fields drawn out along it; and in
 * the clear between them, mares' tails. `aloft` is how far the air up there
 * has moved (`world.wind.nodes.aloft`).
 *
 * It lies on the dome, so it costs no draw call and no triangle: the sky and
 * the stars both ask it, the sky to draw it and the stars to be dimmed by it.
 */
export function highCloud (direction: Node<'vec3'>, aloft: Node<'vec2'>): HighCloud {
  // Where this way meets the layer, carried by the wind aloft, and turned
  // into its frame: along the wind, and across it. Under the horizon there
  // is none, and the thinning below takes it there before this could.
  const at     = direction.xz.div(max(direction.y, 0).add(0.06)).mul(HEIGHT)
    .sub(aloft)
  const combed = vec2(dot(at, vec2(ALOFT[0], ALOFT[1])), dot(at, vec2(ACROSS[0], ACROSS[1])))

  // The fields, and how whole the field is here.
  const field = noiseAt(combed.div(vec2(FIELD.long, FIELD.wide))).mul(0.65)
    .add(noiseAt(combed.div(vec2(FIELD.long * 0.4, FIELD.wide * 0.45)).add(17)).mul(0.35))
  const whole = smoothstep(LIES[0], LIES[1], field)

  // The cloudlets in it, their edges ragged by a finer noise.
  const rag  = noiseAt(combed.div(CELL[1] * 0.32).add(5)).mul(0.65)
    .add(noiseAt(combed.div(CELL[1] * 0.12).add(3)).mul(0.35))
    .sub(0.5)
    .mul(RAGGED)
  const cells = combed.div(vec2(CELL[0], CELL[1]))
  const waved = vec2(cells.x, cells.y.add(sin(cells.x.mul(WAVE[0]).add(noiseAt(cells.mul(0.2)).mul(5))).mul(WAVE[1])))
  const swell = mix(0.6, 1, whole).mul(smoothstep(0, 0.12, whole))
    .mul(noiseAt(cells.mul(0.22).add(11)).mul(0.9)
      .add(0.5))
  const mack  = cloudlets(waved, swell, rag)

  // And the tails, where there is no field.
  const tails = maresTails(combed).mul(smoothstep(LIES[0], LIES[0] - 0.12, field))
  const thick = max(mack.thick, tails.mul(TAIL_BODY))
  const cover = max(smoothstep(0, 0.75, mack.thick).mul(mix(0.3, 1, whole)), tails.mul(0.8))

  return {
    // Thinned toward the horizon, where its cloudlets would crowd into
    // noise, and the haze would take it anyway.
    cover: cover.mul(smoothstep(0.05, 0.3, direction.y)).mul(OPACITY),
    ice:   smoothstep(ICE[0], ICE[1], field).mul(smoothstep(0, 0.1, direction.y)),
    thick,
    lean:  mack.lean,
  }
}

/**
 * How whole the high cloud's field is toward a direction (`x`, `y`, `z`, a
 * unit vector), 0 to 1, with the air aloft moved `aloftX`, `aloftZ`: the
 * dome's own fields worked out on the CPU, number for number, so what
 * stands in the low sun's way (`features/shafts`) is the cloud a visitor
 * sees there. Thinned to the horizon as the dome's cover is.
 */
export function fieldToward (x: number, y: number, z: number, aloftX: number, aloftZ: number): number {
  const lift   = HEIGHT / (Math.max(y, 0) + 0.06)
  const atX    = x * lift - aloftX
  const atZ    = z * lift - aloftZ
  const along  = atX * ALOFT[0] + atZ * ALOFT[1]
  const across = atX * ACROSS[0] + atZ * ACROSS[1]
  const field  = valueAt(along / FIELD.long, across / FIELD.wide) * 0.65 + valueAt(along / (FIELD.long * 0.4) + 17, across / (FIELD.wide * 0.45) + 17) * 0.35

  return eased(LIES[0], LIES[1], field) * eased(0.05, 0.3, y)
}

/** How much of the sky toward `direction` the high cloud veils: `highCloud`'s `cover`, for what wants only that. */
export function cirrusCover (direction: Node<'vec3'>, aloft: Node<'vec2'>): Node<'float'> {
  return highCloud(direction, aloft).cover
}

/**
 * Its colour. A cloud has none of its own: the low cloud's lit and shaded
 * colours, by which side of a cloudlet is turned to the body, and the lit
 * side nearer it. Seen against the light a thin edge glows past the lit
 * colour and a thick heart goes dark, and very near it the thinnest shows
 * the light split into its colours. High up it catches the sun longer: just
 * after sunset and before sunrise it is lit from under, in the sun's own
 * colour, when the land has none.
 */
export function cirrusColour (direction: Node<'vec3'>, high: HighCloud, { lit, shade, body, sun, disc }: HighLight): Node<'vec3'> {
  const toward = max(dot(direction, body), 0)
  const way    = normalize(vec2(dot(body.xz, vec2(ALOFT[0], ALOFT[1])), dot(body.xz, vec2(ACROSS[0], ACROSS[1]))).add(vec2(0.0001, 0)))
  const side   = dot(high.lean, way).clamp(-1, 1)
  const thin   = high.thick.oneMinus()

  const against = pow(toward, 5)
  const lift    = side.mul(SIDES).add(pow(toward, 3).mul(0.3))
    .sub(high.thick.mul(UNDERSIDE))
    .add(0.7)
  const body0   = mix(shade, lit, lift.clamp(0, 1))
  const glowing = lit.mul(against.mul(thin).mul(SILVER)
    .add(1))
    .sub(lit.mul(against.mul(high.thick).mul(HEART)))
  const coloured = mix(body0, glowing, against)

  // The light split: in rings about the body, its colours by how thick the cloud is.
  const near  = smoothstep(IRIS[0], IRIS[1], toward).mul(smoothstep(IRIS[2], IRIS[1], toward))
  const phase = thin.mul(2.4).add(toward.mul(40))
  const split = cos(vec3(phase, phase.add(2.1), phase.add(4.2))).mul(near)
    .mul(thin)
    .mul(IRIS_BY)

  // The afterglow, from under: the sun's colour, while it is just down or just up.
  const under = smoothstep(UNDERLIT[0], UNDERLIT[1], sun.y).mul(smoothstep(UNDERLIT[2], 0, sun.y))
    .mul(AFTER)
  const after = disc.mul(min(under, 1)).mul(high.thick.mul(0.4).add(0.6))

  return coloured.add(split.mul(lit)).add(after)
}

// perf: on the dome, a fragment: two value noises for the fields, one for
// the cloudlets' edges, nine cells of three hashes for the cloudlets, one
// noise and three hashes for the tails, and a cosine for the light split.
// The stars ask the same a vertex for the cover. No draw call, no
// triangle, no texture.
