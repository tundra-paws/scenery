// src/world/features/haar/material.ts
import { cameraPosition, cross, dot, exp, exp2, length, max, mix, normalize, positionWorld, sin, smoothstep, vec3, vec4 } from 'three/tsl'
import { NodeMaterial } from 'three/webgpu'
import type { Node } from 'three/webgpu'

import type { DaylightNodes } from '../../shared/daylight.ts'
import { CREEP, CREEP_TIME } from '../../shared/haar.ts'
import { displaceInstances, vec4Attribute } from '../../shared/nodes.ts'
import { printed } from '../../shared/output.ts'


/** Distance through the air at which half of what reaches the eye from a bank is the sky's: nearer than the land beyond, which is seen through more of it. */
const HALF_HAZE = 1100

/** How high over the water a bank's foot melts into the air on the sea, in world units. */
const MIST = 7

/** How much of a bank's own colour its foot keeps at the water: a little, so the foot is still fog. */
const FOOT = 0.45

/** How much of its light a bank keeps at night: moonlit fog is a pale dark, not a lit wall. */
const NIGHT = 0.5

/** How much of the air's colour the mist on the low ground always is: it is seen through, the ground under it a shadow in it. */
const THIN = 0.55

/** A puff swells and settles by this share of its height, this many radians a second. */
const SWELL      = 0.12
const SWELL_PACE = 0.07

/** What the haar reads that the feature writes every step. */
export interface HaarNodes {

  /** Seconds into the world. */
  time: Node<'float'>

  /** How thick the haar is now, as a share of its banks' full height (`haarAt`). */
  thickness: Node<'float'>

  /** How much of the mist over the low ground is in (`mistAt`). */
  mist: Node<'float'>
}

/**
 * Fog on the water, in the clouds' way: flat-shaded, the light's own colour
 * on the faces turned to it and the sky's on the rest, opaque, and printed,
 * not developed, since it is the air's. Two things make it fog and not a
 * cloud come down: its foot melts into the air on the sea, so it has a top
 * and no bottom, and it is seen through more haze than a cloud overhead.
 *
 * `aHaar` is each puff's swell phase, its bank's creep phase, and the way
 * its bank lies along the water. The thickness is a scale on the height over
 * the sea, so a thinning bank sinks into the water as it goes. `aLow` is a
 * puff's middle, and 1 where it is mist on the low ground, which grows from
 * its middle and dwindles back into it instead.
 */
export function createHaarMaterial (day: DaylightNodes, { time, thickness, mist }: HaarNodes): NodeMaterial {
  const material = new NodeMaterial()
  const haar     = vec4Attribute('aHaar')
  const low      = vec4Attribute('aLow')

  displaceInstances(material, puff => {
    const swell = sin(time.mul(SWELL_PACE).add(haar.x)).mul(SWELL)
      .add(1 - SWELL)
    const creep = sin(time.mul(Math.PI * 2 / CREEP_TIME).add(haar.y)).mul(CREEP)
    const bank  = vec3(puff.x.add(haar.z.mul(creep)), puff.y.mul(thickness).mul(swell), puff.z.add(haar.w.mul(creep)))
    const lying = low.xyz.add(puff.sub(low.xyz).mul(mist.mul(swell)))

    return mix(bank, lying, low.w)
  })

  // The facets, from the surface itself: the thickness squashes the puffs,
  // and a normal carried from the mesh would not know it.
  const facet = normalize(cross(positionWorld.dFdx(), positionWorld.dFdy()))

  // Lit as a cloud is, a little softer, and the tops paler for the sky over them.
  const toward = smoothstep(-0.5, 0.8, dot(facet, day.bodyDirection))
  const over   = smoothstep(0.3, 1, facet.y).mul(0.25)
  const colour = mix(mix(day.cloudShade, day.cloudLit, toward), day.horizon, over)
    .mul(day.night.mul(NIGHT - 1).add(1))

  // Seen through the air, into the sky's colour that way, glow and all; and
  // the foot into the air lying on the water.
  const ray   = positionWorld.sub(cameraPosition)
  const far   = length(ray)
  const sky   = day.horizon.add(day.skyGlow(ray.div(far)))
  const foot  = exp(max(positionWorld.y, 0).div(-MIST)).mul(1 - FOOT)
  const hazed = exp2(far.div(-HALF_HAZE)).oneMinus()

  material.name         = 'haar'
  material.fragmentNode = vec4(printed(mix(colour, sky, max(max(hazed, foot), low.w.mul(THIN)))), 1)
  material.fog          = false

  return material
}

// perf: cheap — a `sin` or two a vertex, and a cross, two `exp`s and the
// sky's glow a fragment. Opaque, so a bank behind another costs nothing.
