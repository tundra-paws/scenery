// src/world/features/water/ice.ts
import { dot, length, max, mix, normalize, positionWorld, pow, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import type { DaylightNodes } from '../../shared/daylight.ts'
import { plateWhite } from '../../shared/floes.ts'
import type { Pancakes } from '../../shared/floes.ts'

/** The lamp's light on the plates round under it: how bright at its foot, and how far out it has gone to half. */
const POOLED    = 0.7
const POOL_HALF = 9

/**
 * The sun on the plates: how much of its light a face of them square to it
 * takes, against the sky's on a level one. A low sun lights the rims turned
 * to it and leaves their far faces and the flooded middles to the sky.
 */
const SUNLIT = 1.5

/**
 * Wet ice shines. How much of the world a wet top gives back looking
 * straight down and how much more at a glance (ice's own reflectance, and
 * Schlick's power); and the sun's sheen on it: a broad lobe, for wet ice is
 * not a mirror, how bright, and how broad (the lower the broader). The
 * slush between shines with it, duller and broader.
 */
const GLOSS        = [ 0.04, 0.34 ] as const
const GLANCE       = 4
const SHEEN        = 0.55
const SHEEN_LOBE   = 60
const SLUSH_SHEEN  = 0.35
const SLUSH_LOBE   = 22
const SWELL_ON_ICE = 0.6

/** What the ice is lit with, and what lies under and over it. */
export interface Ice {

  /** The open sea's colour here, as if there were no ice. */
  open: Node<'vec3'>

  /** The world the sea gives back here, and the sea's own face, ripples and swell. */
  mirrored: Node<'vec3'>
  normal:   Node<'vec3'>
  view:     Node<'vec3'>

  pack: Pancakes

  /** Where she has shoved the plates aside, 0 to 1. */
  lane: Node<'float'>

  /** The sea's shade here (clouds, her shadow), the sun let through to it, and the frost's glitter on the snow on top (of the sun's light). */
  shade:   Node<'float'>
  sunny:   Node<'float'>
  frosted: Node<'float'>
}

/** The lamp over the water and its colour, the foam's white and the hour, for `iceOver`. */
export interface IceLights {
  nodes: DaylightNodes
  white: Node<'vec3'>
  amber: Node<'vec3'>
  lamp:  Node<'vec4'>
}

/**
 * The plates on the open sea's colour: lit by the sun on their rims' faces
 * (`pack.tilt`) and by the sky, shaded with the sea, and by the lamp when
 * it is lit, except where she has shoved them aside; the snow on them
 * throws the sun back as the land's does. A wet top gives back the sky
 * as the sea does, at a glance, and the sun's sheen; the slush between
 * shines duller. The colour, and how much of it is ice.
 */
type IceOverReturnType = { colour: Node<'vec3'>, plate: Node<'float'> }

export function iceOver ({ nodes, white, amber, lamp }: IceLights, { open, mirrored, normal, view, pack, lane, shade, sunny, frosted }: Ice): IceOverReturnType {
  const plate = pack.plate.mul(lane.oneMinus())
  const lit   = amber.mul(lamp.w.mul(POOLED)).div(length(lamp.xz.sub(positionWorld.xz)).div(POOL_HALF)
    .pow(2)
    .add(1))

  // The plates ride the swell: a part of its tilt is theirs, on top of the rims'.
  const face = normalize(vec3(pack.tilt.x.add(normal.x.mul(SWELL_ON_ICE)), 1, pack.tilt.y.add(normal.z.mul(SWELL_ON_ICE))))
  const sun  = max(dot(face, nodes.lightDirection), 0).mul(SUNLIT)
    .mul(sunny)
  const ice  = white.mul(plateWhite(pack)).mul(nodes.seaTint.mul(shade).add(lit)
    .add(nodes.seaGlint.mul(sun.add(frosted))))

  // The wet: the world given back, more at a glance, and the sun's sheen.
  const halfway = normalize(nodes.lightDirection.add(view))
  const glance  = pow(max(dot(face, view), 0).oneMinus(), GLANCE)
  const gloss   = mirrored.mul(mix(GLOSS[0], GLOSS[1], glance))
    .add(nodes.seaGlint.mul(pow(max(dot(face, halfway), 0), SHEEN_LOBE).mul(SHEEN)
      .mul(sunny)))
  const slushed = nodes.seaGlint.mul(pow(max(dot(normal, halfway), 0), SLUSH_LOBE).mul(SLUSH_SHEEN)
    .mul(sunny))
    .mul(pack.slush.mul(lane.oneMinus()))

  return { colour: mix(open.add(slushed), ice.add(gloss.mul(pack.wet)), plate), plate }
}

// perf: two powers and a normalise more a fragment of the sea than the
// plates had: the sheen and the glance.
