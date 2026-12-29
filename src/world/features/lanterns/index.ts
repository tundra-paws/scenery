// src/world/features/lanterns/index.ts
import * as THREE from 'three'

import { fireLevel } from '../../shared/hearth.ts'
import { blowGeometry, createBlown, createLampGlassMaterial, finishBlown } from '../../shared/lamp-glass.ts'
import { freeLamplight } from '../../shared/lamplight.ts'
import { waver } from '../../shared/lanterns.ts'
import type { UnlitMaterial } from '../../shared/lit.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { PALETTE } from '../../shared/palette.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'
import { FLAME, GLASS, createLightGeometry, lampAt } from '../shelter/light.ts'
import { LAMP } from '../shelter/plan.ts'
import { SIDES, blowLantern } from './ice.ts'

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

/**
 * The lights on the longest night, as they are drawn: every lantern of ice
 * up the path (`shared/lanterns.ts`), and the light the fire in the ring
 * throws on its stones and on the snow.
 *
 * A lantern is a bucket's ice stood on the snow (`ice.ts`): a round block,
 * the hollow in it and a flame in the hollow, all of it one unlit mesh in
 * the lamp-glass program (`shared/lamp-glass.ts`), which makes each one's
 * light where it is looked through, as the taper comes to it, and leaves
 * it white ice by day. Its shadow is a lump of the waymarks' stone inside
 * it; its light on the land is the land's own (`terrain/wear.ts`), and on
 * what stands by it `shared/lamplight.ts`; the fire is the fires'
 * (`features/hearth`, `lanterns/fire.ts`). Somebody goes up the path with
 * the taper before the light goes, and comes down it in the morning, and
 * is never seen.
 *
 * The lamp in the house's doorway is the first flame in the same mesh,
 * always alight: every small flame under the sky is one draw.
 */
export function createLanternsFeature (world: World): Feature {
  let mesh: THREE.Mesh | null        = null
  let material: UnlitMaterial | null = null
  let glow: THREE.PointLight | null  = null

  /** Say how many lanterns are alight at `time` and how high they burn, and burn the fire. */
  const burn = (time: number): void => {
    const { lanterns, day } = world

    lanterns.step(time, day.night)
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
      const shape                          = rng.fork('lanterns:ice')
      const blown                          = createBlown()

      // The doorway's lamp, carried out of the house's frame into the world's: a flame in a small glass.
      const house = lampAt(shelter)
      const lamp  = createLightGeometry()
      const hung  = new THREE.Vector3(...LAMP).applyMatrix4(house)

      blowGeometry(blown, lamp, { colour: WARM.clone().multiplyScalar(FLAME), wick: [ hung.x, hung.y, hung.z ], radius: GLASS, order: -1, cloud: 0 }, house)
      lamp.dispose()

      for (const each of lanterns.lights)
        blowLantern(blown, each, SIDES[quality.tier], shape)

      // Made as the pier's light and the boat's are, so the three are one program.
      material  = createLampGlassMaterial(world, 'lantern-light')
      mesh      = new THREE.Mesh(finishBlown(blown), material)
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

// perf: cheap — one unlit draw call of 8 triangles and 78 a lantern (64
// on a phone), lit or out, one more in the sea's mirror off a phone, and
// one point light with no shadow, which every lit material pays a few
// instructions a fragment for. A step is a handful of sines.
