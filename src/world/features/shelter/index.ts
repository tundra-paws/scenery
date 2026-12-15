// src/world/features/shelter/index.ts
import * as THREE from 'three'

import { createLitMaterial, createUnlitMaterial } from '../../shared/lit.ts'
import { disposeInstances } from '../../shared/instances.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { createStoneGeometry } from '../../shared/stone.ts'
import { inWorld, stone as stonework, turf } from '../../shared/surface.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'
import { createBodyGeometry } from './body.ts'
import { createLamp, createLightGeometry, lampGlow, lampReach } from './light.ts'
import { HALF_DEEP, HALF_LONG } from './plan.ts'
import { layWalls } from './walls.ts'


/** A mesh that owns its geometry and its one material. */
function free (mesh: THREE.Mesh | null): void {
  mesh?.geometry.dispose()

  if (mesh?.material instanceof THREE.Material)
    mesh.material.dispose()
}

/**
 * The shelter: a low house of placed stone under a turf roof, on the shoulder
 * above the path's first hairpin, with a lamp in its doorway and a fire in
 * its hearth. Its door stands open and its window is a hole in the wall:
 * the room they show is `features/hearth`.
 *
 * The first built thing on the island, and still nobody is seen: only the
 * light they left burning and the smoke of their fire, which leans with the
 * same wind as the grass. Everything is built in the shelter's own frame
 * inside one group that `world.shelter` places and turns; the smoke, which
 * belongs to the air, is the island's (`features/smoke`).
 */
export function createShelterFeature (world: World): Feature {
  let house: THREE.Group | null         = null
  let walls: THREE.InstancedMesh | null = null
  let body: THREE.Mesh | null           = null
  let light: THREE.Mesh | null          = null
  let lamp: THREE.PointLight | null     = null

  return {
    name: 'shelter',

    build ({ scene, rng }) {
      const { ground, shelter } = world

      /** Height of the land over the floor, at a place in the shelter's own frame. */
      const land = (across: number, along: number): number => {
        const { x, z } = shelter.place(across, along)

        return ground.heightAt(x, z) - shelter.floor
      }

      const stone = createLitMaterial(world, { name: 'shelter-stone' })
      const built = createLitMaterial(world, { name: 'shelter-body', vertexColors: true })

      // The walls are the island's stone, the roof its turf: the same grain as both.
      stone.finish(stonework(inWorld(world.quality.tier)))
      built.finish(turf(inWorld(world.quality.tier)))

      // Twenty facets a stone on every tier, as the dykes, the mill, the
      // pier and the böd have: two hundred of them, drawn for the sun's
      // shadow as well as for the eye, and the grain carries them.
      walls = layWalls(createStoneGeometry(rng.fork('shelter:shape').int(1, 1_000_000), 0), stone, rng.fork('shelter:lay'), land)

      // And leaves them out of the sea's mirror, as it does the dykes': the
      // house it gives back is its dark body under its roof. Nor do they
      // throw a shadow of their own there: the dark block just inside them
      // throws the house's, as the mill's does.
      if (world.quality.tier === 'mobile') {
        keepOutOfMirror(walls)
        walls.castShadow = false
      }

      // The dark inside goes down as far as the lowest ground at any corner.
      const foot = Math.min(land(-HALF_DEEP, -HALF_LONG), land(HALF_DEEP, -HALF_LONG), land(-HALF_DEEP, HALF_LONG), land(HALF_DEEP, HALF_LONG)) - 1

      body = new THREE.Mesh(createBodyGeometry(rng.fork('shelter:turf').int(1, 1_000_000), foot), built)
      body.name          = 'shelter-body'
      body.castShadow    = true
      body.receiveShadow = true

      light      = new THREE.Mesh(createLightGeometry(), createUnlitMaterial(world, { name: 'shelter-light', vertexColors: true }))
      light.name = 'shelter-light'

      // A flame of eight triangles: a phone's sea, a third the picture's
      // size, cannot show it, and the road it lays on the water is the sea's own.
      if (world.quality.tier === 'mobile')
        keepOutOfMirror(light)

      lamp = createLamp()

      house      = new THREE.Group()
      house.name = 'shelter'
      house.position.set(shelter.x, shelter.floor, shelter.z)
      house.rotation.y = shelter.yaw
      house.add(walls, body, light, lamp)

      scene.add(house)
    },

    update (_state, frame) {
      const time = frame.frame * STEP

      if (lamp) {
        lamp.intensity = lampGlow(time, world.day.night)
        lamp.distance  = lampReach(world.day.night)
      }
    },

    dispose () {
      disposeInstances(walls)
      free(body)
      free(light)
      lamp?.dispose()
      house?.removeFromParent()

      house = null
      walls = null
      body  = null
      light = null
      lamp  = null
    },
  }
}

// perf: cheap — three draw calls and two shadow passes: the stones (4k
// triangles), the body and the lamp's flame. One point light without a
// shadow. A step sets two numbers on the lamp.
