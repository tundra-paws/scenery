// src/world/features/smoke/index.ts
import * as THREE from 'three'
import { positionWorld, smoothstep, uniform, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import { disposeInstances } from '../../shared/instances.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { PALETTE } from '../../shared/palette.ts'
import { REEK, createSmoke, createSmokeMaterial } from '../../shared/smoke.ts'
import type { Plume, Smoke } from '../../shared/smoke.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'
import { plumesOf } from '../kelp/smoke.ts'
import { FIRE_TOP } from '../lanterns/fire.ts'
import { CHIMNEY, RIDGE } from '../shelter/plan.ts'
import { KILN } from '../yard/plan.ts'

/** How much of the house's fire the kiln's is: a slow one, banked under the grain. */
const BANKED = 0.62

/** The fire in the ring against the house's: how big, how thick its smoke, how long a puff of it lasts and how fast it goes up. Dry wood, burning open: its smoke stands up off the shoulder and goes away down the wind in a banner the whole bay can see. */
const BONFIRE = { fire: 2, thick: 2.2, last: 1.3, rise: 1.5 } as const

/** The fire's light in its own smoke: how far up from the fire's top a puff is still lit from under, and how bright the lowest are. */
const UNDERLIT = { reach: 10, gain: 0.9 } as const

/** What every puff is drawn with before its own colour: all of it. */
const PLAIN = new THREE.Color(1, 1, 1)

/**
 * The island's smoke: every fire somebody lit sends it up, and it all
 * leans with the one wind. The house's peat out of its chimney, the kiln's
 * thinner reek out of its top, both a little sky; the kelp burning on
 * the west beach, thick and white and low, rolling up the brae; and the
 * fire in the ring of stones, standing up off the shoulder.
 *
 * One mesh for all of them: a puff is told which fire it is by its colour.
 * The fires themselves are their buildings' (`features/shelter`,
 * `features/yard`, `features/kelp` and the glow in `features/hearth`).
 */
export function createSmokeFeature (world: World): Feature {
  let smoke: Smoke | null = null

  return {
    name: 'smoke',

    build ({ scene, rng }) {
      const { ground, shelter, yard, kelp, lanterns, quality } = world
      const lum                                                = shelter.place(0, CHIMNEY.along)

      const plumes: Plume[] = [
        { from: new THREE.Vector3(lum.x, shelter.floor + RIDGE + CHIMNEY.over, lum.z), fire: 1, thick: 1, last: 1, rise: 1, colour: REEK },
        { from: new THREE.Vector3(yard.kiln.x, yard.kiln.floor + KILN.apex, yard.kiln.z), fire: BANKED, thick: 1, last: 1, rise: 1, colour: REEK },
        ...plumesOf(kelp),
        { from: new THREE.Vector3(lanterns.fire.x, lanterns.fire.foot + FIRE_TOP, lanterns.fire.z), ...BONFIRE, colour: REEK },
      ]

      // An open fire lights its own smoke from under: the lowest puffs
      // over the ring are the lamp's amber, and it is gone a little way up.
      const material = createSmokeMaterial(world, world.day.haze, PLAIN)
      const top      = vec3(lanterns.fire.x, lanterns.fire.foot + FIRE_TOP - 1, lanterns.fire.z)
      const amber    = uniform(new THREE.Color(PALETTE.lamp)) as unknown as Node<'vec3'>

      if (material.emissiveNode)
        material.emissiveNode = (material.emissiveNode as Node<'vec3'>).add(amber.mul(smoothstep(UNDERLIT.reach, 0, positionWorld.sub(top).length()).pow(2)
          .mul(UNDERLIT.gain)))

      smoke = createSmoke({
        tier:  quality.tier,
        seed:  rng.fork('smoke:puff').int(1, 1_000_000),
        wind:  world.wind,
        from:  plumes,
        material,
        name:  'smoke',
        floor: (x, z) => ground.heightAt(x, z),
      })

      smoke.drift(0)

      // None of it is in a phone's sea: it is all up the hill or along the beach from it.
      if (quality.tier === 'mobile')
        keepOutOfMirror(smoke.mesh)

      scene.add(smoke.mesh)
    },

    update (_state, frame) {
      smoke?.drift(frame.frame * STEP)
    },

    dispose () {
      disposeInstances(smoke?.mesh ?? null)
      smoke = null
    },
  }
}

// perf: cheap — one draw call for every smoke on the island, no shadow
// pass, one more in the sea's mirror on desktop: the house's 26 puffs, the
// kiln's 26, the kelp's 146 and the ring's 57, at 36 triangles (16, 16, 90
// and 35 on a phone, at 20): 9k triangles, 3k on a phone. A step moves every puff and asks the
// ground under the kelp's.
