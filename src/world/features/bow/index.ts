// src/world/features/bow/index.ts
import * as THREE from 'three'
import { acos, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, clamp, cos, cross, dot, exp, max, mix, normalize, sin, smoothstep, uniform, varying, vec3, vec4 } from 'three/tsl'
import { NodeMaterial } from 'three/webgpu'
import type { Node } from 'three/webgpu'
import type { QualityTier } from 'threejs-scenes'

import { BAND, PRIMARY, SECOND, SECOND_FAINT, VEIL, lightIn, rainMet } from '../../shared/bow.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { heldVec4, vec3Attribute } from '../../shared/nodes.ts'
import { printed } from '../../shared/output.ts'
import { PALETTE } from '../../shared/palette.ts'
import type { Feature, World } from '../../world.ts'
import { SHOWER_BASE } from '../clouds/showers.ts'

/** How far off the bow is drawn where its corner meets no rain: outside the clouds, inside the dome. */
const FAR = 1100

/** How much wider than the rain a corner of the strip looks for it, so the strip is already at the rain's distance where the rain begins. */
const FAT = 1.6

/** Degrees the strips reach inside and outside the colours: room for the pale light inside the first bow, and for the edges to fade. */
const INSIDE  = 5
const OUTSIDE = 0.8

/** How much of the circle is drawn, in degrees from level on one side over the top to past level on the other: the rest is always under the sea. */
const ARC = [ -35, 215 ] as const

/** Segments along each strip, by tier. */
const SEGMENTS: Record<QualityTier, number> = { mobile: 60, desktop: 100, highEnd: 120 }

/**
 * How bright the colours are, how much of the sun's own colour is in them,
 * how much of what is behind them they cover where the rain is thick, and
 * the pale light inside the first bow beside them.
 */
const BRIGHT  = 1.15
const WARMED  = 0.4
const OPACITY = 0.72
const WITHIN  = 0.16

/**
 * The bow's colours, from its red edge inward. None is its own: it is every
 * colour the island has, in the order the rain puts them. The pennant's red,
 * the lamp's amber, the birch's gold, the dancers' green, the sea's blue
 * and the heather's mauve.
 */
const COLOURS = [ PALETTE.pennant, PALETTE.lamp, PALETTE.leaf, PALETTE.aurora, PALETTE.waterShallow, PALETTE.zenith, PALETTE.heather ] as const

/**
 * Two strips round the point opposite the sun: where the first bow's
 * colours are, with a little inside them, and where the second's are.
 * A corner is `[cos, sin]` of how far round it is and how many radians out.
 */
function createStrips (segments: number): THREE.BufferGeometry {
  const rings  = [[ PRIMARY - BAND - INSIDE, PRIMARY + OUTSIDE ], [ SECOND - OUTSIDE, SECOND + BAND * 1.4 + OUTSIDE ]] as const
  const ring   = [] as number[]
  const index  = [] as number[]
  const strips = new THREE.BufferGeometry()

  rings.forEach(([ inner, outer ], strip) => {
    const first = strip * (segments + 1) * 2

    for (let segment = 0; segment <= segments; segment += 1) {
      const round = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(ARC[0], ARC[1], segment / segments))

      ring.push(Math.cos(round), Math.sin(round), THREE.MathUtils.degToRad(inner), Math.cos(round), Math.sin(round), THREE.MathUtils.degToRad(outer))

      if (segment < segments) {
        const at = first + segment * 2

        index.push(at, at + 1, at + 2, at + 1, at + 3, at + 2)
      }
    }
  })

  // The position is only there for three's bookkeeping: the vertex node puts every corner where it is.
  strips.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(ring.length), 3))
  strips.setAttribute('aRing', new THREE.Float32BufferAttribute(ring, 3))
  strips.setIndex(index)

  return strips
}

/** The palette's colours in a row, blended from one to the next as `along` goes from 0 to 1. */
function spectrum (along: Node<'float'>): Node<'vec3'> {
  const steps = COLOURS.length - 1

  return COLOURS.slice(1).reduce<Node<'vec3'>>(
    (colour, next, step) => mix(colour, uniform(new THREE.Color(next)) as unknown as Node<'vec3'>, smoothstep(step / steps, (step + 1) / steps, along)),
    uniform(new THREE.Color(COLOURS[0])) as unknown as Node<'vec3'>,
  )
}

/** A band of the colours `wide` degrees across, 0 to 1 through it, with both its edges faded. */
function banded (through: Node<'float'>): Node<'float'> {
  return smoothstep(0, 0.14, through).mul(smoothstep(1, 0.78, through))
}

function createMaterial (world: World): NodeMaterial {
  const material = new NodeMaterial()
  const day      = world.day.nodes
  const showers  = world.weather.showers.map(shower => heldVec4(shower))
  const ring     = vec3Attribute('aRing')

  // The point opposite the sun, and a frame round it: level, and up.
  const centre = day.sunDirection.negate()
  const level  = normalize(cross(vec3(0, 1, 0), centre))
  const lift   = cross(centre, level)
  const way    = centre.mul(cos(ring.z)).add(level.mul(ring.x).add(lift.mul(ring.y))
    .mul(sin(ring.z)))

  // Each corner is put where its line of sight comes to the rain, so what
  // stands nearer than the shower hides the bow and what is beyond it does
  // not; where there is no rain it is far off, and has no light anyway.
  const corner = cameraPosition.add(way.mul(rainMet(cameraPosition, way, showers, world.wind.direction, SHOWER_BASE, VEIL * FAT, FAR).from.add(0.5)))
  const placed = varying(corner)

  material.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(corner, 1)))

  // A fragment's own line of sight: how far it is from the point opposite
  // the sun, in degrees, and how much rain it goes through.
  const sight = normalize(placed.sub(cameraPosition))
  const away  = acos(clamp(dot(sight, centre), -1, 1)).mul(180 / Math.PI)
  const rain  = lightIn(rainMet(cameraPosition, sight, showers, world.wind.direction, SHOWER_BASE, VEIL, FAR).through)

  // Red outside and mauve within; a pale light inside that, where every
  // colour falls together; and the second bow, the other way out, fainter.
  const first  = away.sub(PRIMARY).div(-BAND)
  const second = away.sub(SECOND).div(BAND * 1.4)
  const outer  = banded(second).mul(SECOND_FAINT)
  const inner  = banded(first)
  const within = exp(max(first.sub(0.8), 0).mul(-BAND / 2.2)).mul(smoothstep(0.5, 1, first))
    .mul(WITHIN)
  const share  = inner.add(outer).add(within)
  const colour = spectrum(first).mul(inner)
    .add(spectrum(second).mul(outer))
    .add(vec3(1).mul(within))
    .div(max(share, 0.0001))

  // In the sun's own light, so a bow near sunset is a warmer one, and
  // there is none once the sun is down.
  const sunUp = smoothstep(-0.01, 0.06, day.sunDirection.y)
  const light = mix(vec3(1), day.sunDisc, WARMED).mul(BRIGHT)

  // Laid over what is behind it, not added to it: against a bright sky
  // added light is only paler sky, and this is a sky of flat colours.
  material.name         = 'bow'
  material.fragmentNode = vec4(printed(colour.mul(light)), share.mul(rain).mul(sunUp)
    .mul(OPACITY)
    .min(1))
  material.transparent = true
  material.depthWrite  = false
  material.side        = THREE.DoubleSide
  material.fog         = false

  // Seen from inside its ring, whichever way a strip is wound: one pass, not a back and a front.
  material.forceSinglePass = true

  return material
}

/**
 * The bow: the sun's light given back by the rain, in a ring 42 degrees
 * round the point opposite the sun, wherever a shower stands there while the
 * sun is up and low. A second, fainter, outside it.
 *
 * Nothing places it: where it is depends on where the sun is and where the
 * eye is, and how much of it there is on how much rain the eye looks
 * through there (`shared/bow.ts`), so it is a piece of a bow more often than
 * a whole one, comes and goes with its shower, and walks with whoever
 * walks. It is drawn round the camera, like the dome, on two thin strips.
 */
export function createBowFeature (world: World): Feature {
  let mesh: THREE.Mesh | null = null

  return {
    name: 'bow',

    build ({ scene }) {
      mesh               = new THREE.Mesh(createStrips(SEGMENTS[world.quality.tier]), createMaterial(world))
      mesh.name          = 'bow'
      mesh.frustumCulled = false

      // After the sea, the other see-through thing: a bow whose rain is
      // nearer than the water behind it is drawn over that water.
      mesh.renderOrder = 1

      // A phone's sea gives back neither the rain nor the bow in it.
      if (world.quality.tier === 'mobile')
        keepOutOfMirror(mesh)

      scene.add(mesh)
    },

    dispose () {
      mesh?.geometry.dispose()

      if (mesh?.material instanceof THREE.Material)
        mesh.material.dispose()

      mesh?.removeFromParent()
      mesh = null
    },
  }
}

// perf: cheap — one draw call (two where the sea gives it back), 400
// triangles on a desktop and 240 on a phone, and nothing a step. A corner
// asks every shower where its rain begins; a fragment asks them again how
// much there is, on two strips a few degrees wide.
