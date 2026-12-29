// src/world/features/pillars/index.ts
import * as THREE from 'three'
import { cameraPosition, cross, exp, length, max, mix, normalize, positionGeometry, smoothstep, step, varying, vec3, vec4 } from 'three/tsl'
import { NodeMaterial } from 'three/webgpu'
import type { QualityTier } from 'threejs-scenes'

import { lampLevel } from '../../shared/lamps.ts'
import { HEARTH, LANTERN, alight, waver } from '../../shared/lanterns.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { floatAttribute, heldColour, heldFloat, vec2Attribute, vec4Attribute } from '../../shared/nodes.ts'
import type { Held } from '../../shared/nodes.ts'
import { printed } from '../../shared/output.ts'
import { PALETTE } from '../../shared/palette.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'
import { flameOver } from '../lanterns/ice.ts'
import { placeTower } from '../pier/tower.ts'
import { lampAt } from '../shelter/light.ts'
import { LAMP } from '../shelter/plan.ts'


/**
 * How tall a pillar stands over each light, in world units: over a lantern
 * of ice, over the fire in the ring, and over the light at the pier's head.
 * As high as the light is strong.
 */
const TALL = { lantern: 26, fire: 40, beacon: 50 } as const

/** How bright each is at its foot, against the lamp's own colour. */
const BRIGHT = { lantern: 0.2, fire: 0.4, beacon: 0.5 } as const

/** The glow's colour: the lamp's amber gone a little toward the pennant's red, as its pool on the snow is. */
const EMBER = new THREE.Color(PALETTE.lamp).lerp(new THREE.Color(PALETTE.pennant), 0.3)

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

/**
 * The glow round a flame: frost in the air between it and the eye, and
 * the eye's own wet, take a little of its light and give it back round
 * it. How far out it reaches from each kind of light, in world units; how
 * much further for each unit it is away, so a far light still has one;
 * and how far toward the eye it is hung, to lie over the light itself.
 */
const REACH     = { lantern: 1.6, fire: 4.2, beacon: 3, door: 1.3 } as const
const REACH_FAR = 0.005
const PROUD     = 0.6

/**
 * How bright a glow is at its middle against the lamp's colour, by day and
 * what the dark adds; how fast it falls away from there (its edge is at
 * nothing); and how near the eye it thins, from this much of it to all:
 * beside a lantern the air between holds no frost to speak of.
 */
const GLOW      = 0.12
const GLOW_DARK = 1.2
const GLOW_FALL = 3.4
const GLOW_NEAR = { from: 3, to: 24, left: 0.3 } as const

/** Corners and indices a pillar is drawn with: one upright quad, turned to the eye. */
const CORNERS = 4
const INDICES = 6

/** The lights that are always there to draw, before the lanterns: the fire, the pier's light, and the lamp in the house's doorway (a glow, and no pillar: it hangs under a lintel). */
const ALWAYS = 3

/** What a pillar is over: a steady flame, or the light at the pier's head, which is lit for the night only. */
const STEADY = 0
const BEACON = 1

/** A phone's sea gives none of them back. */
const MIRRORED: Record<QualityTier, boolean> = { mobile: false, desktop: true, highEnd: true }

/** What the pillars are told each step: how much of their light the ice and the dark let be seen, how far up the pier's light is turned, and how bright the glow round every flame is. */
interface Shining {
  seen:   Held<number>
  beacon: Held<number>
  glow:   Held<number>
}

/** One light a pillar stands over: where its top is, how tall and bright the pillar, what it is, how far its glow reaches and how far under its top the flame is. */
interface Source {
  at:     THREE.Vector3
  tall:   number
  bright: number
  kind:   number
  reach:  number
  drop:   number
}

/**
 * Every pillar, in the order they are drawn: the fire's, the pier's
 * light's and the doorway lamp's, which are always there to draw
 * (`ALWAYS`), then one over every lantern in
 * the order they are lit, so a draw range lights them as the taper goes.
 * A corner is its light's top (`position`), which side of the middle it
 * is and how far up (`aPillar` x and y), how bright and what it is over
 * (z and w), how tall (`aTall`), and its glow: how far that reaches and
 * how far under the top its middle is (`aHalo`).
 */
function createPillarGeometry (sources: readonly Source[]): THREE.BufferGeometry {
  const position = new Float32Array(sources.length * CORNERS * 3)
  const pillar   = new Float32Array(sources.length * CORNERS * 4)
  const tall     = new Float32Array(sources.length * CORNERS)
  const halo     = new Float32Array(sources.length * CORNERS * 2)
  const index    = new Uint16Array(sources.length * INDICES)
  const corners  = [[ -1, 0 ], [ 1, 0 ], [ 1, 1 ], [ -1, 1 ]] as const

  sources.forEach((source, each) => {
    corners.forEach(([ across, up ], corner) => {
      const at = each * CORNERS + corner

      position.set([ source.at.x, source.at.y, source.at.z ], at * 3)
      pillar.set([ across, up, source.bright, source.kind ], at * 4)
      tall[at] = source.tall
      halo.set([ source.reach, source.drop ], at * 2)
    })

    const first = each * CORNERS

    index.set([ first, first + 1, first + 2, first, first + 2, first + 3 ], each * INDICES)
  })

  const geometry = new THREE.BufferGeometry()

  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
  geometry.setAttribute('aPillar', new THREE.BufferAttribute(pillar, 4))
  geometry.setAttribute('aTall', new THREE.BufferAttribute(tall, 1))
  geometry.setAttribute('aHalo', new THREE.BufferAttribute(halo, 2))
  geometry.setIndex(new THREE.BufferAttribute(index, 1))

  return geometry
}

/**
 * A pillar: an upright band of the lamp's colour over its light, turned
 * about the upright to face the eye, brightest down its middle and at its
 * foot and thinning as it climbs, added to what is behind it. Hidden by
 * what stands nearer, as the light it is made of would be.
 *
 * And the glow round the flame under it, on the same quad: by day, and
 * wherever there is no ice in the air to make a pillar, the quad is no
 * taller than the glow and squarely faces the eye; in the dark with the
 * dust it stands up to the pillar's height, the glow at its foot.
 */
function createPillarMaterial ({ seen, beacon, glow }: Shining): NodeMaterial {
  const material = new NodeMaterial()
  const pillar   = vec4Attribute('aPillar')
  const tall     = floatAttribute('aTall')
  const halo     = vec2Attribute('aHalo')
  const flame    = positionGeometry.sub(vec3(0, halo.y, 0))
  const toEye    = cameraPosition.sub(flame)
  const away     = length(toEye)
  const sight    = toEye.div(away)
  const side     = normalize(cross(vec3(0, 1, 0), toEye))
  const wide     = max(away.mul(WIDE_FAR), WIDE)
  const reach    = halo.x.mul(away.mul(REACH_FAR).add(1))
  const stands   = step(SEEN, heldFloat(seen))

  // The quad: from the glow's foot to its head, or to the pillar's; upright where a pillar stands, else square to the eye.
  const upright = mix(normalize(cross(sight, side)), vec3(0, 1, 0), stands)
  const across  = pillar.x.mul(max(wide, reach))
  const over    = mix(reach.negate(), max(reach, stands.mul(tall.add(halo.y))), pillar.y)

  material.positionNode = flame.add(sight.mul(PROUD)).add(side.mul(across))
    .add(upright.mul(over))

  const lit = pillar.w.mul(heldFloat(beacon).sub(1)).add(1)
  const dx  = varying(across)
  const dy  = varying(over)
  const pa  = dx.div(varying(wide))
  const pu  = dy.sub(varying(halo.y)).div(varying(tall))

  const strong = varying(pillar.z.mul(exp(away.div(-FAR))).mul(smoothstep(NEAR[0], NEAR[1], away))
    .mul(lit))
  const column = exp(pa.mul(SIDES).mul(pa.mul(SIDES))
    .negate())
    .mul(exp(pu.max(0).mul(-THINS)))
    .mul(smoothstep(0, 0.05, pu))
    .mul(strong)
    .mul(heldFloat(seen))

  // The glow: round the flame, falling to nothing at its reach.
  const out   = dx.mul(dx).add(dy.mul(dy))
    .div(varying(reach.mul(reach)))
  const round = exp(out.mul(-GLOW_FALL)).sub(Math.exp(-GLOW_FALL))
    .max(0)
    .mul(varying(lit.mul(exp(away.div(-FAR))).mul(mix(GLOW_NEAR.left, 1, smoothstep(GLOW_NEAR.from, GLOW_NEAR.to, away)))))
    .mul(heldFloat(glow))

  material.name         = 'pillars'
  material.fragmentNode = vec4(printed(heldColour({ value: new THREE.Color(PALETTE.lamp) }).mul(column)
    .add(heldColour({ value: EMBER }).mul(round))), 1)
  material.transparent = true
  material.depthWrite  = false
  material.blending    = THREE.AdditiveBlending
  material.side        = THREE.DoubleSide
  material.fog         = false

  // Light added to light: which face of a quad is drawn first is all one, and three would draw a two-sided thing twice.
  material.forceSinglePass = true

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
 * A pillar is only to be seen in the dark: by day the sky is brighter than
 * it is. The glow round each flame is there whenever the flame is: the
 * same quads, no taller than the glow by day.
 */
export function createPillarsFeature (world: World): Feature {
  const shining: Shining = { seen: { value: 0 }, beacon: { value: 0 }, glow: { value: 0 }}

  let mesh: THREE.Mesh | null = null

  /** As many pillars as there are lights, as bright as the ice and the dark let them be. */
  const shine = (time: number): void => {
    const { lanterns, day, frost } = world

    shining.seen.value   = frost.dustAt(time) * day.night * waver(time)
    shining.beacon.value = lampLevel(time)
    shining.glow.value   = GLOW * (1 + GLOW_DARK * day.night) * waver(time)

    mesh?.geometry.setDrawRange(0, (ALWAYS + alight(lanterns.lit.value)) * INDICES)
  }

  return {
    name: 'pillars',

    build ({ scene }) {
      const { lanterns, pier, quality } = world
      const tower                       = placeTower(pier)
      const { fire }                    = lanterns

      const sources: Source[] = [
        { at: new THREE.Vector3(fire.x, fire.foot + OVER_FIRE, fire.z), tall: TALL.fire, bright: BRIGHT.fire, kind: STEADY, reach: REACH.fire, drop: OVER_FIRE - HEARTH * 0.6 },
        { at: tower.lamp.clone(), tall: TALL.beacon, bright: BRIGHT.beacon, kind: BEACON, reach: REACH.beacon, drop: 0 },
        { at: new THREE.Vector3(...LAMP).applyMatrix4(lampAt(world.shelter)), tall: 1, bright: 0, kind: STEADY, reach: REACH.door, drop: 0 },
        ...lanterns.lights.map(({ x, z, foot }) => ({ at: new THREE.Vector3(x, foot + LANTERN.tall, z), tall: TALL.lantern, bright: BRIGHT.lantern, kind: STEADY, reach: REACH.lantern, drop: LANTERN.tall - flameOver() })),
      ]

      mesh               = new THREE.Mesh(createPillarGeometry(sources), createPillarMaterial(shining))
      mesh.name          = 'pillars'
      mesh.frustumCulled = false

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

// perf: cheap — one draw call of two triangles a light (about thirty
// lights), no shadow pass; in the sea's mirror off a phone. By day each
// quad is its glow's size, a few dozen pixels; in the dark with ice in the
// air it is the pillar's. Two cross products a vertex, three exponentials
// a fragment, added over the picture. A step is the dust, the dark and one
// draw range.
