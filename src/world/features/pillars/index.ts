// src/world/features/pillars/index.ts
import * as THREE from 'three'
import { cameraPosition, cross, exp, length, max, normalize, positionGeometry, smoothstep, varying, vec3, vec4 } from 'three/tsl'
import { NodeMaterial } from 'three/webgpu'
import type { QualityTier } from 'threejs-scenes'

import { lampLevel } from '../../shared/lamps.ts'
import { LANTERN, alight, waver } from '../../shared/lanterns.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { floatAttribute, heldColour, heldFloat, vec4Attribute } from '../../shared/nodes.ts'
import type { Held } from '../../shared/nodes.ts'
import { printed } from '../../shared/output.ts'
import { PALETTE } from '../../shared/palette.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'
import { placeTower } from '../pier/tower.ts'


/**
 * How tall a pillar stands over each light, in world units: over a lantern
 * of ice, over the fire in the ring, and over the light at the pier's head.
 * As high as the light is strong.
 */
const TALL = { lantern: 26, fire: 40, beacon: 50 } as const

/** How bright each is at its foot, against the lamp's own colour. */
const BRIGHT = { lantern: 0.2, fire: 0.4, beacon: 0.5 } as const

/** How far over the fire's kerb its pillar begins: over the flames. */
const OVER_FIRE = 1.6

/**
 * How wide a pillar is either side of its middle, in world units, and how
 * much more for each unit it is away: a far one is still a line of light,
 * not a thread.
 */
const WIDE     = 0.95
const WIDE_FAR = 0.011

/** How sharp a pillar's sides are (the falloff across it), and how fast its light thins as it climbs, over its height. */
const SIDES = 1.9
const THINS = 3.2

/**
 * How near a pillar may be before it is let go, from gone to whole: it is
 * the ice between the eye and the light that makes it, and beside the
 * light there is none of that.
 */
const NEAR = [ 6, 26 ] as const

/** World units over which the air between takes two thirds of a pillar's light. */
const FAR = 420

/** How much ice and dark there must be before a pillar is drawn at all. */
const SEEN = 0.01

/** Corners and indices a pillar is drawn with: one upright quad, turned to the eye. */
const CORNERS = 4
const INDICES = 6

/** What a pillar is over: a steady flame, or the light at the pier's head, which is lit for the night only. */
const STEADY = 0
const BEACON = 1

/** A phone's sea gives none of them back. */
const MIRRORED: Record<QualityTier, boolean> = { mobile: false, desktop: true, highEnd: true }

/** What the pillars are told each step: how much of their light the ice and the dark let be seen, and how far up the pier's light is turned. */
interface Shining {
  seen:   Held<number>
  beacon: Held<number>
}

/** One light a pillar stands over: where its top is, how tall and bright the pillar, and what it is. */
interface Source {
  at:     THREE.Vector3
  tall:   number
  bright: number
  kind:   number
}

/**
 * Every pillar, in the order they are drawn: the fire's and the pier's
 * light's, which are always there to draw, then one over every lantern in
 * the order they are lit, so a draw range lights them as the taper goes.
 * A corner is its light's top (`position`), which side of the middle it
 * is and how far up (`aPillar` x and y), how bright and what it is over
 * (z and w), and how tall (`aTall`).
 */
function createPillarGeometry (sources: readonly Source[]): THREE.BufferGeometry {
  const position = new Float32Array(sources.length * CORNERS * 3)
  const pillar   = new Float32Array(sources.length * CORNERS * 4)
  const tall     = new Float32Array(sources.length * CORNERS)
  const index    = new Uint16Array(sources.length * INDICES)
  const corners  = [[ -1, 0 ], [ 1, 0 ], [ 1, 1 ], [ -1, 1 ]] as const

  sources.forEach((source, each) => {
    corners.forEach(([ across, up ], corner) => {
      const at = each * CORNERS + corner

      position.set([ source.at.x, source.at.y, source.at.z ], at * 3)
      pillar.set([ across, up, source.bright, source.kind ], at * 4)
      tall[at] = source.tall
    })

    const first = each * CORNERS

    index.set([ first, first + 1, first + 2, first, first + 2, first + 3 ], each * INDICES)
  })

  const geometry = new THREE.BufferGeometry()

  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
  geometry.setAttribute('aPillar', new THREE.BufferAttribute(pillar, 4))
  geometry.setAttribute('aTall', new THREE.BufferAttribute(tall, 1))
  geometry.setIndex(new THREE.BufferAttribute(index, 1))

  return geometry
}

/**
 * A pillar: an upright band of the lamp's colour over its light, turned
 * about the upright to face the eye, brightest down its middle and at its
 * foot and thinning as it climbs, added to what is behind it. Hidden by
 * what stands nearer, as the light it is made of would be.
 */
function createPillarMaterial ({ seen, beacon }: Shining): NodeMaterial {
  const material = new NodeMaterial()
  const pillar   = vec4Attribute('aPillar')
  const tall     = floatAttribute('aTall')
  const foot     = positionGeometry
  const toEye    = cameraPosition.sub(foot)
  const away     = length(toEye)
  const side     = normalize(cross(vec3(0, 1, 0), toEye))
  const wide     = max(away.mul(WIDE_FAR), WIDE)

  material.positionNode = foot.add(side.mul(pillar.x.mul(wide))).add(vec3(0, pillar.y.mul(tall), 0))

  const across = varying(pillar.x)
  const up     = varying(pillar.y)
  const strong = varying(pillar.z.mul(exp(away.div(-FAR))).mul(smoothstep(NEAR[0], NEAR[1], away))
    .mul(pillar.w.mul(heldFloat(beacon).sub(1)).add(1)))
  const light  = exp(across.mul(SIDES).mul(across.mul(SIDES))
    .negate())
    .mul(exp(up.mul(-THINS)))
    .mul(smoothstep(0, 0.05, up))
    .mul(strong)
    .mul(heldFloat(seen))

  material.name         = 'pillars'
  material.fragmentNode = vec4(printed(heldColour({ value: new THREE.Color(PALETTE.lamp) }).mul(light)), 1)
  material.transparent  = true
  material.depthWrite   = false
  material.blending     = THREE.AdditiveBlending
  material.side         = THREE.DoubleSide
  material.fog          = false

  return material
}

/**
 * The light pillars: on the longest night the diamond dust stands in the
 * air over every light on the island, and each light stands up into it, a
 * column of amber straight over the flame: over every lantern of ice as it
 * is lit, over the fire in the ring, and tallest over the light at the
 * pier's head. The same ice makes the pillar over the low sun (`pillarLight`
 * in `shared/halo.ts`) and glitters round the eye (`features/flurry`).
 *
 * They are only to be seen in the dark: by day the sky is brighter than
 * they are, and the mesh is not drawn, nor made into a program.
 */
export function createPillarsFeature (world: World): Feature {
  const shining: Shining = { seen: { value: 0 }, beacon: { value: 0 }}

  let mesh: THREE.Mesh | null = null

  /** As many pillars as there are lights, as bright as the ice and the dark let them be. */
  const shine = (time: number): void => {
    const { lanterns, day, frost } = world

    shining.seen.value   = frost.dustAt(time) * day.night * waver(time)
    shining.beacon.value = lampLevel(time)

    if (!mesh)
      return

    mesh.visible = shining.seen.value > SEEN
    mesh.geometry.setDrawRange(0, (2 + alight(lanterns.lit.value)) * INDICES)
  }

  return {
    name: 'pillars',

    build ({ scene }) {
      const { lanterns, pier, quality } = world
      const tower                       = placeTower(pier)
      const { fire }                    = lanterns

      const sources: Source[] = [
        { at: new THREE.Vector3(fire.x, fire.foot + OVER_FIRE, fire.z), tall: TALL.fire, bright: BRIGHT.fire, kind: STEADY },
        { at: tower.lamp.clone(), tall: TALL.beacon, bright: BRIGHT.beacon, kind: BEACON },
        ...lanterns.lights.map(({ x, z, foot }) => ({ at: new THREE.Vector3(x, foot + LANTERN.tall, z), tall: TALL.lantern, bright: BRIGHT.lantern, kind: STEADY })),
      ]

      mesh               = new THREE.Mesh(createPillarGeometry(sources), createPillarMaterial(shining))
      mesh.name          = 'pillars'
      mesh.frustumCulled = false
      mesh.visible       = false

      // After the sea and the shafts: light in the air over both.
      mesh.renderOrder = 3

      if (!MIRRORED[quality.tier])
        keepOutOfMirror(mesh)

      scene.add(mesh)
      shine(0)
    },

    update (_state, frame) {
      shine(frame.frame * STEP)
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

// perf: cheap, and nothing by day — one draw call of two triangles a light
// (about a hundred), no shadow pass; in the sea's mirror off a phone. Only
// drawn in the dark with ice in the air, so `hero` never makes its program.
// A cross product a vertex, two exponentials a fragment, added over the
// picture. A step is the dust, the dark and one draw range.
