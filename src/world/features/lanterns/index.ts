// src/world/features/lanterns/index.ts
import * as THREE from 'three'

import { fireLevel } from '../../shared/hearth.ts'
import { freeLamplight } from '../../shared/lamplight.ts'
import { LANTERN, alight, waver } from '../../shared/lanterns.ts'
import type { Lantern } from '../../shared/lanterns.ts'
import { createUnlitMaterial } from '../../shared/lit.ts'
import type { UnlitMaterial } from '../../shared/lit.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { PALETTE } from '../../shared/palette.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'
import { createLightGeometry } from '../shelter/light.ts'

/**
 * How bright lit ice is at the wick's height against the lamp's own colour
 * (little more: it has to keep its amber through the tone curve), how much
 * of that its rim keeps, where the ice is thick and the flame far, and how
 * much the hollow seen from over it has, where the flame itself is.
 */
const FLAME  = 1
const RIM    = 0.36
const HOLLOW = 2.6

/** How much one side of a lit lantern differs from the next: ice is never clear all through, and a block with no sides to it is a patch of colour. */
const FACETS = 0.3

/** The colours of lit ice: the lamp's gone a little toward the pennant's red at the wick's height, and further at the rim, as embers are. Light that has come through more ice. */
const GLOW_ICE = new THREE.Color(PALETTE.lamp).lerp(new THREE.Color(PALETTE.pennant), 0.14)
const DEEP     = new THREE.Color(PALETTE.lamp).lerp(new THREE.Color(PALETTE.pennant), 0.4)

/** Sides of a lit lantern, how far out they stand (past the block's own ice, which they are drawn over), and how far up and down. */
const SIDES = 6
const SHELL = { radius: LANTERN.wide * 0.62, foot: -0.04, head: LANTERN.tall * 1.16 } as const

/** Corners a lit lantern is drawn with: two triangles a side and one of its top. */
const CORNERS = SIDES * 9

/**
 * The fire's light on the ring: how strong, how far it reaches, and what
 * the dark adds to both, as the shelter's lamp. How high over the land it
 * is hung, and how much more than a hearth it wavers: it is out in the wind.
 */
const GLOW       = 46
const REACH      = 19
const DARK_GAIN  = 1.5
const DARK_REACH = 14
const HUNG       = 1.9

const WARM = new THREE.Color(PALETTE.lamp)

/** Module-scope scratch. */
const shade = new THREE.Color()

/** One lantern, lit: a round of amber over its ice, brightest at the wick and paler up to the rim, and the hollow seen from over it. */
function light (position: number[], colour: number[], { x, z, foot }: Lantern, turn: number): void {
  const corner = (side: number, up: number): [number, number, number] => [ x + Math.cos(turn + side / SIDES * Math.PI * 2) * SHELL.radius, foot + up, z - Math.sin(turn + side / SIDES * Math.PI * 2) * SHELL.radius ]
  const put    = (at: readonly [number, number, number], bright: number): void => {
    position.push(...at)
    colour.push(...shade.copy(DEEP).lerp(bright > 1.5 ? WARM : GLOW_ICE, THREE.MathUtils.smoothstep(bright, RIM, 1))
      .multiplyScalar(FLAME * bright)
      .toArray())
  }

  for (let side = 0; side < SIDES; side += 1) {
    const clear = 1 + FACETS * Math.cos(side * 2.4 + turn)

    put(corner(side, SHELL.foot), clear)
    put(corner(side + 1, SHELL.foot), clear)
    put(corner(side + 1, SHELL.head), RIM * clear)
    put(corner(side, SHELL.foot), clear)
    put(corner(side + 1, SHELL.head), RIM * clear)
    put(corner(side, SHELL.head), RIM * clear)
    put([ x, foot + SHELL.head * 0.9, z ], HOLLOW)
    put(corner(side, SHELL.head), RIM)
    put(corner(side + 1, SHELL.head), RIM)
  }
}

/**
 * The lights on the longest night, as they are drawn: every lantern of ice
 * up the path (`shared/lanterns.ts`), alight; and the light the fire in the
 * ring throws on its stones and on the snow.
 *
 * A lantern's ice is the waymarks' (it is a block set beside the path, as
 * they are), its light on the land is the land's own (`terrain/wear.ts`),
 * and the fire is the fires' (`features/hearth`, `lanterns/fire.ts`). What
 * is here is the amber: one unlit mesh, every lantern in it in the order
 * they are lit, drawn as far as the taper has got. Somebody goes up the
 * path with it before the light goes, and comes down it in the morning,
 * and is never seen.
 *
 * The lamp in the house's doorway is the first flame in the same mesh,
 * always alight: every small flame under the sky is one draw.
 */
export function createLanternsFeature (world: World): Feature {
  let mesh: THREE.Mesh | null        = null
  let material: UnlitMaterial | null = null
  let glow: THREE.PointLight | null  = null
  let always                         = 0

  /** Draw as many lanterns as are alight at `time`, and burn the fire. */
  const burn = (time: number): void => {
    const { lanterns, day } = world

    lanterns.step(time, day.night)
    mesh?.geometry.setDrawRange(0, always + alight(lanterns.lit.value) * CORNERS)
    material?.color.setScalar(waver(time))

    if (glow) {
      glow.intensity = GLOW * fireLevel(time, 0, 2.1) * (1 + (DARK_GAIN - 1) * day.night)
      glow.distance  = REACH + DARK_REACH * day.night
    }
  }

  return {
    name: 'lanterns',

    build ({ scene, rng }) {
      const { lanterns, shelter, quality } = world
      const turn                           = rng.fork('lanterns:turn')

      // The doorway's lamp, carried out of the house's frame into the world's.
      const lamp = createLightGeometry().applyMatrix4(new THREE.Matrix4().makeRotationY(shelter.yaw)
        .setPosition(shelter.x, shelter.floor, shelter.z))
      const position = [ ...lamp.getAttribute('position').array ]
      const colour   = [ ...lamp.getAttribute('color').array ]

      always = position.length / 3
      lamp.dispose()

      for (const each of lanterns.lights)
        light(position, colour, each, turn.range(0, Math.PI * 2))

      const geometry = new THREE.BufferGeometry()

      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3))
      geometry.computeBoundingBox()
      geometry.computeBoundingSphere()

      // Made as the pier's light is, so the two are one program.
      material  = createUnlitMaterial(world, { name: 'lantern-light', vertexColors: true })
      mesh      = new THREE.Mesh(geometry, material)
      mesh.name = 'lantern-light'

      // Points of light up a hill: a phone's sea gives none of them back.
      if (quality.tier === 'mobile')
        keepOutOfMirror(mesh)

      // The fire's light, over the fire: it throws no shadow, so the timbers keep none of it from the stones.
      glow      = new THREE.PointLight(WARM, GLOW, REACH, 2)
      glow.name = 'ring-fire'
      glow.position.set(lanterns.fire.x, lanterns.fire.foot + HUNG, lanterns.fire.z)

      burn(0)
      scene.add(mesh, glow)
    },

    update (_state, frame) {
      burn(frame.frame * STEP)
    },

    dispose () {
      mesh?.geometry.dispose()
      material?.dispose()
      mesh?.removeFromParent()
      glow?.dispose()
      glow?.removeFromParent()
      freeLamplight(world.lanterns)

      mesh     = null
      material = null
      glow     = null
    },
  }
}

// perf: cheap — one unlit draw call of 8 triangles and 18 a lantern alight
// (none by day but the doorway's lamp), one more in the sea's mirror off a
// phone, and one point light with no shadow, which every lit material pays
// a few instructions a fragment for. A step is a handful of sines and one
// draw range.
