// src/world/shared/snowpack.ts
import type * as THREE from 'three'
import { cameraPosition, dot, exp2, floor, log2, max, mix, mx_cell_noise_float, normalView, positionViewDirection, positionWorld, pow, smoothstep, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import { grain, grit } from './surface.ts'
import type { Seen } from './surface.ts'

/** How deep a fall lies, in world units: the step at its hem, at the path's edge, round a stone's cap. */
export const DEPTH = 0.16

/**
 * The dunes: the long soft backs a wind lays a fall in. Cycles a unit along
 * the wind and across it (longer with it), and how high they stand.
 */
const DUNE      = [ 0.085, 0.15 ] as const
const DUNE_HIGH = 0.3

/**
 * The sastrugi: what the wind cuts once the fall has set. Hard ridges
 * running with it, a stride apart across it and many long; how high their
 * crests stand, and how much of the pack is carved at all (by the dunes'
 * noise: their windward backs are, their lees lie soft).
 */
const RIDGE      = [ 0.19, 1.25 ] as const
const RIDGE_HIGH = 0.075
const CARVED     = [ -0.35, 0.3 ] as const

/** The crust: the finest of it, a hand across. Nothing on a phone. */
const CRUST      = 5.5
const CRUST_HIGH = 0.005

/** How much darker than a fresh fall the wind-packed crests are, and how much whiter the powder in the dunes' lee. */
const PACKED = 0.07
const POWDER = 0.045

/**
 * The crystals. A flake's face is a mirror a hair across: one in a few
 * hundred is turned to throw the sun at the eye, and it is brighter than
 * anything round it. They are drawn a little over a pixel across at every
 * distance (a crystal far off stands for all those in its patch that
 * flash), this share of them lit at once, and each changes as the eye
 * moves by a `TWINKLE`th of a radian.
 */
const CRYSTAL = 1.15
const RARE    = 0.028
const TWINKLE = 26

/**
 * The light in it. Snow is not a wall: light goes into it and comes out
 * somewhere near, so a face the sun only grazes is as bright as one it
 * looks at (`WRAP`, how far round the terminator it reaches), and what
 * comes out again toward a low sun is a sheen on the crust (`SHEEN` of the
 * light, in a lobe this tight, most of it at a glance), and the crystals'
 * flashes in a wider one, each this much brighter than the light on it.
 */
const WRAP       = 0.42
const SHEEN      = 1.5
const SHEEN_LOBE = 44
const GLANCE     = 0.12
const GLINT      = 8
const GLINT_LOBE = 5

/**
 * What a white island gives back to what stands on it. The land's share
 * of the fill is the earth's brown; under a whole fall it is the snow's
 * white lit by the sky (`sky` of the sky's fill) and by the sun or the
 * moon on the level (`sun` of its light, by its height), and `BOUNCE` of
 * the way from the one to the other. The high ground alone is this share
 * of the island.
 */
const BOUNCE = { sky: 0.85, sun: 0.6, share: 0.9, high: 0.25 } as const

/** How far its shade goes from the fill's own colour toward the zenith's, as bright: it is the sky overhead that lights a shadow on snow, and the ice in it keeps the red. */
const AZURE = 0.3

/**
 * What a fall of snow is as a surface, wherever it lies: its own relief
 * over what it buries, the tone of its white, and its crystals.
 */
export interface Snowpack {

  /** The height of its surface over an even fall's, in world units: dunes, ridges cut by the wind, crust. */
  height: Node<'float'>

  /** The white it is given, toned: duller on the wind-packed crests, whiter in the powder. */
  colour (white: Node<'vec3'>): Node<'vec3'>

  /** Its crystals: 0 almost everywhere, toward 1 on the one in a patch that is flashing at the eye. */
  glint: Node<'float'>
}

/** One light's share on a surface, as three hands it to a lighting model. */
interface Light {
  lightDirection: Node<'vec3'>
  lightColor:     Node<'vec3'>
}

/** What a snowed face adds to the light three has worked out for it. */
interface Scattered {
  diffuse:  Node<'vec3'>
  specular: Node<'vec3'>
}

/** The fill and the light a white ground gives back from. */
interface Lit {
  sky:       THREE.Color
  colour:    THREE.Color
  intensity: number

  /** The fill's own strength, which the ground's colour is multiplied by with the sky's. */
  fill: number

  /** How high the light stands, as the sine of its height. */
  height: number
}

/**
 * The crystals of a surface seen at `seen`: cells of the world a little over
 * a pixel across, whatever the distance, each with a number of its own that
 * changes as the eye goes round it; the rare ones flash. Two sizes of cell
 * are read and the nearer in size to the pixel counts for more, so a
 * crystal fades in as the eye comes up to it and never pops.
 */
export function crystals ({ at, pixel }: Seen): Node<'float'> {
  const level = log2(max(pixel, 1e-4).mul(CRYSTAL))
  const whole = floor(level)
  const part  = level.sub(whole)
  const turn  = floor(cameraPosition.sub(positionWorld).normalize()
    .mul(TWINKLE)).mul(vec3(17, 31, 47))
  const flash = (size: Node<'float'>): Node<'float'> => smoothstep(1 - RARE, 1, mx_cell_noise_float(at.div(size).add(turn)))

  return mix(flash(exp2(whole)), flash(exp2(whole.add(1))), part)
}

/**
 * The pack, read at `seen` (the world's own space: snow lies still), under
 * a wind that goes `lee`.
 */
export function snowpack (seen: Seen, lee: readonly [number, number]): Snowpack {
  const along    = seen.at.x.mul(lee[0]).add(seen.at.z.mul(lee[1]))
  const across   = seen.at.z.mul(lee[0]).sub(seen.at.x.mul(lee[1]))
  const windward = { ...seen, at: vec3(along, seen.at.y, across) }

  const dune   = grain(windward, [ DUNE[0], DUNE[1], DUNE[1] ])
  const ridge  = grain(windward, [ RIDGE[0], RIDGE[1], RIDGE[1] ])
  const crust  = grit(seen, CRUST)
  const carved = smoothstep(CARVED[0], CARVED[1], dune)
  const crest  = ridge.abs().oneMinus()
    .mul(ridge.abs().oneMinus())
    .mul(carved)

  return {
    height: dune.mul(DUNE_HIGH).add(crest.mul(RIDGE_HIGH))
      .add(crust.mul(CRUST_HIGH)),

    colour: white => white.mul(crest.mul(-PACKED).add(carved.oneMinus().mul(POWDER))
      .add(crust.mul(0.03))
      .add(1)),

    glint: crystals(seen),
  }
}

/**
 * How much of a light comes off snow toward the eye as a sheen and as its
 * crystals' flashes, as a share of that light: by how nearly the surface
 * faces half way between the light and the eye (`toward`, a cosine), how
 * steeply it is looked at (`facing`, a cosine), and its crystals there.
 * For the land's snow, and for the ice in the bay.
 */
export function glitter (toward: Node<'float'>, facing: Node<'float'>, glint: Node<'float'>): Node<'float'> {
  const glance = mix(GLANCE, 1, pow(facing.oneMinus(), 3))

  return pow(toward, SHEEN_LOBE).mul(SHEEN)
    .mul(glance)
    .add(glint.mul(pow(toward, GLINT_LOBE)).mul(GLINT))
}

/**
 * The colour of a fill's shade on snow: the fill's own brightness, gone
 * `AZURE` of the way to the zenith's colour, as a tint to multiply by.
 */
export function shadeOfSnow (zenith: Node<'vec3'>): Node<'vec3'> {
  const weights = vec3(0.2126, 0.7152, 0.0722)

  return mix(vec3(1, 1, 1), zenith.div(max(dot(zenith, weights), 1e-3)).clamp(0.4, 1.9), AZURE)
}

/**
 * The land's share of the fill under snow: `ground`, the bare earth's,
 * turned toward what a white island gives back, as much as `lying` of
 * the high ground and `low` of the low are white. In place.
 */
export function bounced (ground: THREE.Color, white: THREE.Color, { sky, colour, intensity, fill, height }: Lit, lying: number, low: number): THREE.Color {
  const lies = (BOUNCE.high * lying + (1 - BOUNCE.high) * low) * BOUNCE.share
  const sun  = BOUNCE.sun * intensity * Math.max(height, 0) / Math.max(fill, 1e-3)

  return ground.setRGB(
    ground.r + (white.r * (sky.r * BOUNCE.sky + colour.r * sun) - ground.r) * lies,
    ground.g + (white.g * (sky.g * BOUNCE.sky + colour.g * sun) - ground.g) * lies,
    ground.b + (white.b * (sky.b * BOUNCE.sky + colour.b * sun) - ground.b) * lies,
  )
}

/**
 * What one light does in snow that it does not do on stone, to be added
 * to what three's lighting made of it: `cover` of it, for a face `cover`
 * of which is snow, whose colour there is `albedo`.
 *
 * The light is taken as three gives it, after its shadow: none of this
 * reaches into a cast shadow, which is why a shadow on snow is the sky's
 * blue and nothing else.
 */
export function lightInSnow ({ glint }: Snowpack, { lightDirection, lightColor }: Light, albedo: Node<'vec3'>, cover: Node<'float'>): Scattered {
  const facing  = normalView.dot(lightDirection)
  const wrapped = facing.add(WRAP).div(1 + WRAP)
    .clamp()
    .sub(facing.clamp())
  const half = lightDirection.add(positionViewDirection).normalize()
  const lit  = smoothstep(-0.05, 0.12, facing)

  return {
    diffuse:  lightColor.mul(albedo).mul(wrapped.mul(cover).div(Math.PI)),
    specular: lightColor.mul(glitter(max(normalView.dot(half), 0), max(normalView.dot(positionViewDirection), 0), glint).mul(lit)
      .mul(cover)
      .div(Math.PI)),
  }
}

// perf: two gradient noises a fragment of what snow lies on (three on
// desktop, with the crust), and two hashed cells for the crystals: no
// lookup. A light adds two dots, two powers and a normalise. `bounced` is a
// dozen multiplies a step.
