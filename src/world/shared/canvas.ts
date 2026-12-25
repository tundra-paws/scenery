// src/world/shared/canvas.ts
import * as THREE from 'three'
import { abs, float, floor, fract, fwidth, hash, max, min, mix, smoothstep, uv, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { QualityTier } from 'threejs-scenes'

import { createLitMaterial } from './lit.ts'
import type { LitMaterial } from './lit.ts'
import type { Surface } from './surface.ts'
import { grain, grit, seenAt, toned } from './surface.ts'
import type { World } from '../world.ts'


/**
 * The sail's measures, about: how wide it is from luff to leech and how
 * deep from head to foot, in world units, so its pattern is laid at its
 * own size however its cloth is drawn.
 */
export const SPREAD = { wide: 4.4, deep: 3.9 } as const

/** The cloths it is sewn from, luff to leech: a web of wool two feet wide. */
export const CLOTHS = 8

/**
 * How wide a seam's overlap is, as a part of a cloth, and the bolt rope and
 * tabling round the edge, as a part of the sail; how far each corner's
 * patch runs in from it, in world units, and how wide a reef band is, as a
 * part of the depth.
 */
const SEAM    = 0.09
const TABLING = 0.03
const PATCH   = 0.85
const BAND    = 0.032

/** How far down the sail each reef band is sewn: where its points go through (`REEFS` in `sail.ts`). */
const BANDS = [ 0.58, 0.79 ] as const

/** How much less light comes through where the cloth is doubled (a seam, a patch, a band) and where the rope is. */
const DOUBLED = 0.6
const ROPED   = 0.85

/** How much darker the rope sewn round the edge is than the cloth, and the lines of stitching either side of a seam. */
const ROPE_DARK   = 0.42
const STITCH_DARK = 0.3

/** How much its cloths differ, one from the next, and how far up from the foot the salt and grime of the boat reach. */
const WEB   = 0.06
const GRIME = 0.3

/** How much of the light on the far side of cloth comes through it: wool and linen, woven close. */
export const THROUGH = 0.85

/**
 * What the sail's pattern is laid on: where each vertex lies in the cloth
 * as it was cut, luff to leech and head to foot (its `uv`), which stays
 * still as the cloth moves. Anything not cloth (the yard, the sheet, a reef
 * point) is told -1 across, and is left plain.
 */
interface Weave {

  /** 1 on the cloth, 0 off it. */
  cloth:   Node<'float'>
  doubled: Node<'float'>
  roped:   Node<'float'>
  stitch:  Node<'float'>
  web:     Node<'float'>
  grime:   Node<'float'>
}

/**
 * A line `width` wide either side of where `value` is nothing, antialiased
 * by how fast `value` changes, or `rate` where it is folded and jumps: 1 on it.
 */
function band (value: Node<'float'>, width: number, rate: Node<'float'> = fwidth(value)): Node<'float'> {
  const blur = rate.max(1e-5)

  return smoothstep(blur.add(width), blur.negate().add(width)
    .max(0), abs(value))
}

/** Where the cloth is doubled, roped and stitched, for one sail, from its `uv`. */
function weaveOf (): Weave {
  const at    = uv()
  const cloth = smoothstep(-0.5, -0.4, at.x)
  const u     = at.x.clamp(0, 1)
  const v     = at.y.clamp(0, 1)

  // The seams: where one cloth laps over the next, a stitched line either side.
  const across = u.mul(CLOTHS)
  const seam   = fract(across.add(0.5)).sub(0.5)
  const rate   = fwidth(across)
  const lapped = band(seam, SEAM / 2, rate)
  const sewn   = max(band(seam.sub(SEAM / 2), 0.012, rate), band(seam.add(SEAM / 2), 0.012, rate))

  // The tabling round the edge, with the bolt rope sewn into it: down the
  // luff, along the foot and up the leech; the head is laced to the yard.
  const edge   = min(min(u, u.oneMinus()), v.oneMinus())
  const rope   = band(edge, TABLING * 0.45)
  const tabled = band(edge, TABLING * 1.6)

  // A patch at each corner, a triangle of doubled cloth, where the strain is.
  const wide    = u.mul(SPREAD.wide)
  const deep    = v.mul(SPREAD.deep)
  const fromEnd = u.oneMinus().mul(SPREAD.wide)
  const fromTop = v.oneMinus().mul(SPREAD.deep)
  const corner  = min(min(wide.add(deep), fromEnd.add(deep)), min(wide.add(fromTop), fromEnd.add(fromTop)))
  const patch   = band(corner.sub(PATCH * 0.5), PATCH * 0.5)
  const hem     = band(corner.sub(PATCH), 0.012)

  // The reef bands across it.
  const reef = BANDS.reduce<Node<'float'>>((sum, row) => max(sum, band(v.sub(row), BAND / 2)), float(0))

  const doubled = max(max(lapped, patch), max(reef, tabled))

  return {
    cloth,
    doubled: doubled.mul(cloth),
    roped:   rope.mul(cloth),
    stitch:  max(sewn, hem).mul(cloth),
    web:     hash(floor(across).add(7.3)).sub(0.5)
      .mul(cloth),
    grime: smoothstep(1 - GRIME, 1, v).mul(cloth),
  }
}

/**
 * Sailcloth: the boat's lugsail, undyed wool woven close. Its cloths each
 * weathered their own way, lapped and stitched at every seam; doubled at
 * the corners and along the reef bands, the bolt rope round its edge; the
 * weave in it, and the boat's grime toward the foot. Read on its `uv`, so
 * the pattern goes where the cloth does.
 */
export function canvas (tier: QualityTier): Surface {
  const weave = weaveOf()
  const at    = uv()
  const seen  = seenAt(vec3(at.x.mul(SPREAD.wide), at.y.mul(SPREAD.deep), 0), tier)
  const slub  = grain(seen, [ 1.6, 7, 1 ])
  const yarn  = grit(seen, [ 28, 28, 1 ])
  const stain = grain(seen, 0.9)

  return {
    colour: plain => {
      const woven = toned(plain, slub.mul(0.6).add(yarn.mul(0.4))
        .mul(weave.cloth), 0.05).mul(weave.web.mul(WEB * 2).add(1))
      const dirty = mix(woven, woven.mul(vec3(0.86, 0.84, 0.8)), weave.grime.mul(stain.mul(0.5).add(0.6)
        .clamp(0, 1)))

      return dirty.mul(weave.stitch.mul(-STITCH_DARK).add(1)).mul(weave.roped.mul(-ROPE_DARK).add(1))
        .mul(weave.doubled.mul(-0.08).add(1))
    },
    height: weave.doubled.mul(0.006).add(weave.roped.mul(0.014))
      .add(yarn.mul(0.0012))
      .sub(weave.stitch.mul(0.002)),
  }
}

/**
 * How much of the light behind it comes through each part of the sail:
 * `share` through one thickness of cloth, less where it is doubled, little
 * where the rope is. Held against a low sun, a sail shows its seams.
 */
export function shining (share: number): Node<'float'> {
  const weave = weaveOf()

  return float(share).mul(weave.doubled.mul(-DOUBLED).add(1))
    .mul(weave.roped.mul(-ROPED).add(1))
}

/**
 * The material every cloth here is made of, so all are one program: the
 * sail, the washing, the fish split and hung like it. Soft, so shaded
 * smooth (its geometry brings normals); thin, so the light through it; and
 * the sail's pattern on whatever has a place in it (`uv`), nothing on what
 * is told -1 (`plainCloth`).
 */
export function createClothMaterial (world: World, name: string): LitMaterial {
  const material = createLitMaterial(world, { name, vertexColors: true, side: THREE.DoubleSide, flatShading: false })

  material.sheds()
  material.finish(canvas(world.quality.tier))
  material.letThrough(shining(THROUGH))

  return material
}

/** Give a cloth that is not the sail what the cloth's material reads: no place in the sail's pattern, and room for normals worked out each step. */
export function plainCloth (geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const count = geometry.getAttribute('position').count

  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2).fill(-1), 2))
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage))

  return geometry
}

// perf: per fragment, a handful of fract/fwidth bands and two noises (three
// off a phone), worked out once for the colour and once more for the light
// through it; three shares the common terms. Nothing per step.
