// src/world/shared/lamplight.ts
import * as THREE from 'three'
import { diffuseColor, dot, length, max, normalWorld, positionWorld, pow, smoothstep, step, texture, uniform, vec2 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import { LANTERN } from './lanterns.ts'
import type { Lantern, Lanterns } from './lanterns.ts'
import { heldFloat } from './nodes.ts'
import { PALETTE } from './palette.ts'

/**
 * A lantern's light: how far from it anything still takes it, in world
 * units, and how much quicker than that distance it falls away: a pool
 * about the lantern's foot, not a disc. The land's pools
 * (`terrain/wear.ts`) and what stands in them are lit by the one rule.
 */
export const POOL      = 6.2
export const POOL_FALL = 1.7

/** The light itself: the lamp's amber gone a little toward the pennant's red, as a small flame's is, so it is still amber after the snow's white and the tone curve. */
export const POOL_LIGHT = new THREE.Color(PALETTE.lamp).lerp(new THREE.Color(PALETTE.pennant), 0.42)

/** How big a texel of the picture of which lanterns are near is, in world units, and how many lanterns one can name: its channels. */
const TEXEL = 0.8
const NAMED = 4

/** How high up a lantern its wick is, as a share of its height; and how far down the wick of no lantern is, so nothing is near it. */
const WICK    = 0.55
const NOWHERE = -1e4

/**
 * How a face takes it: this much of the light whichever way it is turned
 * (the snow all round throws it back), the rest by how square it is to
 * the lantern; and how strong it is on what stands against what lies, for
 * a wall is square to a flame the ground only slants under.
 */
const ROUND    = 0.25
const STANDING = 1.15

/** One picture for a world's lanterns, whoever asks. */
const pictures = new WeakMap<Lanterns, Lamplight>()

/**
 * The lanterns as something a shader can ask: which stand near a place, and
 * where each of them is. One picture holds both, in whole numbers and world
 * units (so it is a float's, read unfiltered): a list of places handed to a
 * material as uniforms is named for the material, and every material that
 * took it would be a program of its own.
 */
export interface Lamplight {

  /** `rows` rows of the ground, four channels a texel: the four lanterns nearest it within `POOL`, each counted from one in the order they are lit, 0 for none. Then one row more, the wicks: texel `n` is where lantern `n`'s is, and texel 0 nowhere, for the texel that names none. */
  texture: THREE.DataTexture

  /** World position to a place in the rows of the ground: `uv = (xz - frame.xy) * frame.zw`, which never reaches the wicks' row. */
  frame: THREE.Vector4

  /** Texels across, and rows of the ground: the wicks' row is the one after. */
  columns: number
  rows:    number
}

/** The lanterns within `POOL` of a place, nearest first, as their numbers counted from one. */
function near (lights: readonly Lantern[], x: number, z: number): number[] {
  return lights
    .map(light => ({ order: light.order + 1, away: Math.hypot(light.x - x, light.z - z) }))
    .filter(light => light.away <= POOL + TEXEL)
    .sort((one, other) => one.away - other.away)
    .slice(0, NAMED)
    .map(light => light.order)
}

/** Paint which lanterns are near each texel of the ground they stand on, and where each one's wick is. */
export function paintLamplight (lights: readonly Lantern[]): Lamplight {
  const pad     = POOL + TEXEL * 2
  const minX    = Math.min(...lights.map(light => light.x)) - pad
  const minZ    = Math.min(...lights.map(light => light.z)) - pad
  const columns = Math.max(Math.ceil((Math.max(...lights.map(light => light.x)) + pad - minX) / TEXEL), lights.length + 1)
  const rows    = Math.ceil((Math.max(...lights.map(light => light.z)) + pad - minZ) / TEXEL)
  const data    = new Float32Array(columns * (rows + 1) * NAMED)

  // Never the outermost texels: past the picture's edge a place reads those.
  for (let row = 1; row < rows - 1; row += 1)
    for (let column = 1; column < columns - 1; column += 1)
      data.set(near(lights, minX + (column + 0.5) * TEXEL, minZ + (row + 0.5) * TEXEL), (row * columns + column) * NAMED)

  data.set([ 0, NOWHERE, 0, 0 ], rows * columns * NAMED)

  for (const { x, z, foot, order } of lights)
    data.set([ x, foot + LANTERN.tall * WICK, z, 1 ], (rows * columns + order + 1) * NAMED)

  const picture = new THREE.DataTexture(data, columns, rows + 1, THREE.RGBAFormat, THREE.FloatType)

  picture.name        = 'lamplight'
  picture.magFilter   = THREE.NearestFilter
  picture.minFilter   = THREE.NearestFilter
  picture.needsUpdate = true

  // A place past the last row of the ground reads that row, which names none: never the wicks'.
  return { texture: picture, frame: new THREE.Vector4(minX, minZ, 1 / (columns * TEXEL), 1 / ((rows + 1) * TEXEL)), columns, rows }
}

/** The picture of a world's lanterns, painted the first time it is asked for. */
function pictureOf (lanterns: Lanterns): Lamplight {
  const known = pictures.get(lanterns) ?? paintLamplight(lanterns.lights)

  pictures.set(lanterns, known)

  return known
}

/**
 * The lanterns' light on what stands beside them, for a material's
 * `emissiveNode`: a wall, a stone, a stack by the path takes the amber the
 * snow at its foot does.
 *
 * The land's pools are painted flat, a picture of the ground; a wall is
 * not on the ground, and half of it is turned away. So the picture here
 * says only which lanterns are near (four at most), and the light is
 * worked out for each from where its wick is, which is read from the
 * picture's last row: by the distance, by the
 * rule the land's pool falls away by, and by how the face is turned to
 * it, with its relief, so a flame beside a wall rakes its courses. Each
 * comes up as its lantern is lit. Nothing stands in a lantern's light:
 * no shadow is cast in it.
 */
export function lamplit (lanterns: Lanterns): Node<'vec3'> {
  const { texture: picture, frame, columns, rows } = pictureOf(lanterns)
  const framed                                     = uniform(frame)
  const at                                         = positionWorld.xz.sub(framed.xy).mul(framed.zw)
  const named                                      = texture(picture, vec2(at.x, at.y.min((rows - 0.5) / (rows + 1))))
  const count                                      = heldFloat(lanterns.lit)
  const warm                                       = uniform(POOL_LIGHT) as unknown as Node<'vec3'>

  const from = (which: Node<'float'>): Node<'float'> => {
    const wick   = named.sample(vec2(which.add(0.5).div(columns), (rows + 0.5) / (rows + 1))).xyz
    const toward = wick.sub(positionWorld)
    const away   = length(toward).max(0.05)
    const fall   = pow(max(away.div(POOL).oneMinus(), 0), POOL_FALL)
    const square = max(dot(normalWorld, toward.div(away)), 0).mul(1 - ROUND)
      .add(ROUND)
    const lit    = smoothstep(which.sub(0.5), which, count).mul(step(0.5, which))

    return fall.mul(square).mul(lit)
  }

  return warm.mul(diffuseColor.rgb.add(0.2))
    .mul(from(named.r).add(from(named.g))
      .add(from(named.b))
      .add(from(named.a)))
    .mul(heldFloat(lanterns.glow))
    .mul(STANDING)
}

/** Free a world's picture of its lanterns, if one was painted: the lanterns' own feature does, last. */
export function freeLamplight (lanterns: Lanterns): void {
  pictures.get(lanterns)?.texture.dispose()
  pictures.delete(lanterns)
}

// perf: one picture a world, a few hundred kilobytes (a float a lantern
// named, four a texel), painted once. A fragment of what takes the light
// is five unfiltered lookups of it (who is near, and where each of four
// is), and a square root and a power for each. No uniform of its own but
// the picture's frame: materials made alike still share a program.
