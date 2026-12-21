// src/world/features/shafts/material.ts
import * as THREE from 'three'
import { acos, atan, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, clamp, cross, dot, exp, max, normalize, positionGeometry, pow, smoothstep, texture, varying, vec2, vec3, vec4 } from 'three/tsl'
import { NodeMaterial } from 'three/webgpu'
import type { Node } from 'three/webgpu'

import { heldColour, heldFloat, heldVec3, vec3Attribute } from '../../shared/nodes.ts'
import type { Held } from '../../shared/nodes.ts'
import { printed } from '../../shared/output.ts'
import { CAP } from '../../shared/shafts.ts'
import type { Ceiling } from '../../shared/shafts.ts'
import { pillarLight } from '../../shared/halo.ts'
import type { TideNodes } from '../../shared/tide.ts'


/** Degrees inside the cap's rim over which the light fades out, so the rim is never seen. */
const RIM = 24

/**
 * How the lit air gives its light back: most of it within a few degrees of
 * straight on (the power of the cosine), and a little all the way round the
 * cap.
 */
const SHARP = 4
const WIDE  = 0.4

/** Straight into the light the air's own is lost in the glare: how much of it is left there, and how many degrees round it is all back. */
const INTO  = 0.3
const GLARE = 24

/**
 * The haze the shafts show in: a layer over the island, under the clouds.
 * Thin on the water, where a low camera looks along it for miles, all of
 * it from the second height up, and thinned to a third so far over that.
 */
const LAYER = [ 3, 38 ] as const
const THICK = 150

/** How far over the sea a shell has all its light, for each unit it is out: where it goes into the water it fades, and leaves no ring on it. */
const SKIM = 0.03

/** World units over which the land's shadow in the air gives way to the light. */
const SOFT = 5

/** How much of what a cloud's shadow takes from what is behind it the land's shadow takes: the hill is dark enough already. */
const LAND_DIM = 0.5

/** How much more the lit air gives back down the pillar the diamond dust makes of the light (`pillarLight`): it is the same ice, nearer. */
const PILLAR = 4

/** What the shells read that the feature writes. */
export interface ShaftUniforms {

  /** Toward the light, never lower than the shadows are cast from. */
  uShaftCentre: Held<THREE.Vector3>

  /** The light's own colour, and how much of it the lit air gives back at its most. */
  uShaftGlow:  Held<THREE.Color>
  uShaftLight: Held<number>

  /** How much of what is behind it the air in a shadow takes away, at its most. */
  uShaftDim: Held<number>
}

interface ShaftOptions {
  uniforms: ShaftUniforms
  tide:     TideNodes

  /** The land's shadow in the air, and the picture of it the feature keeps. */
  ceiling: Ceiling
  shade:   THREE.Texture

  /** What stands in the light's way round it (`Rays`), as the picture the feature keeps. */
  rays: THREE.Texture

  /** How much ice is in the air (`frost`). */
  dust: Node<'float'>
}

/**
 * The lit air: light added over whatever is behind a shell where the light
 * reaches that shell, and a little taken away where a shadow lies.
 *
 * A corner is a direction in the light's own frame (`positionGeometry`, z
 * toward the light) with how far out its shell is and how much air the
 * shell stands for (`aShell`, x and y). A fragment asks two pictures
 * whether the light gets to it: the rays, by which way from the light its
 * line of sight lies, and the land's shadow, by its place and height
 * (`shared/shafts.ts`). A shadow's edge runs along the light's ray, so on
 * every shell it points at the sun, and the shells together draw it as a
 * shaft that passes behind what is near and in front of what is far.
 */
export function createShaftMaterial ({ uniforms, tide, ceiling, shade, rays, dust }: ShaftOptions): NodeMaterial {
  const material = new NodeMaterial()
  const centre   = heldVec3(uniforms.uShaftCentre)
  const shell    = vec3Attribute('aShell')

  // The light's frame: level, and up, round the way to it.
  const level = normalize(cross(vec3(0, 1, 0), centre))
  const lift  = cross(centre, level)
  const way   = level.mul(positionGeometry.x).add(lift.mul(positionGeometry.y))
    .add(centre.mul(positionGeometry.z))
  const corner = cameraPosition.add(way.mul(shell.x))
  const placed = varying(corner)

  material.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(corner, 1)))

  // What stands in the light's way on the sky, drawn out from the sun: by
  // how far round the light this line of sight is, and how far out from it.
  const sight   = normalize(placed.sub(cameraPosition))
  const toward  = dot(sight, centre)
  const bearing = atan(dot(sight, lift), dot(sight, level)).div(Math.PI * 2)
    .add(0.5)
  const out     = acos(clamp(toward, -1, 1)).div(THREE.MathUtils.degToRad(CAP))
  const clouded = texture(rays, vec2(bearing, out)).r

  // Behind the land: under its shadow's ceiling.
  const roof = texture(shade, varying(corner.xz.div(ceiling.span).add(0.5))).r.mul(ceiling.top + SOFT).sub(SOFT)
  const open = smoothstep(-SOFT, SOFT, placed.y.sub(roof))

  // How much the air there gives back: mostly straight on, less in the
  // sun's own glare, and by how much haze there is at its height.
  const back   = pow(max(toward, 0), SHARP).mul(1 - WIDE)
    .add(WIDE)
    .mul(smoothstep(Math.cos(THREE.MathUtils.degToRad(CAP)), Math.cos(THREE.MathUtils.degToRad(CAP - RIM)), toward))
    .mul(smoothstep(1, Math.cos(THREE.MathUtils.degToRad(GLARE)), toward).mul(1 - INTO)
      .add(INTO))
  const high = placed.y.sub(tide.level)
  const air  = smoothstep(LAYER[0], LAYER[1], high).mul(exp(max(high.sub(LAYER[1]), 0).div(-THICK)))
    .mul(smoothstep(0, varying(shell.x.mul(SKIM).add(0.4)), high))
  const stuff  = back.mul(air).mul(varying(shell.y))

  // The diamond dust's pillar is light given back, never a shadow's: it is
  // only in what is added.
  const pillar = pillarLight(sight, centre, dust).mul(PILLAR)
    .mul(air)
    .mul(varying(shell.y))

  // Laid over what is behind it: that, less what the shadow takes, and the light.
  material.name         = 'shafts'
  material.fragmentNode = vec4(
    printed(heldColour(uniforms.uShaftGlow)).mul(stuff.add(pillar).mul(open)
      .mul(clouded.oneMinus())
      .mul(heldFloat(uniforms.uShaftLight))),
    stuff.mul(max(clouded, open.oneMinus().mul(LAND_DIM))).mul(heldFloat(uniforms.uShaftDim))
      .min(1),
  )
  material.transparent   = true
  material.depthWrite    = false
  material.blending      = THREE.CustomBlending
  material.blendSrc      = THREE.OneFactor
  material.blendDst      = THREE.OneMinusSrcAlphaFactor
  material.blendSrcAlpha = THREE.ZeroFactor
  material.blendDstAlpha = THREE.OneFactor
  material.side          = THREE.DoubleSide
  material.fog           = false

  // Seen from inside every shell: one pass, not a back and a front.
  material.forceSinglePass = true

  return material
}

// perf: two lookups, an arc tangent, an arc cosine, an exponential and a
// power a fragment of each shell in sight, laid over the picture; nothing
// where the camera looks away from the light.
