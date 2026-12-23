// src/world/features/grass/index.ts
import * as THREE from 'three'
import { normalWorldGeometry } from 'three/tsl'

import { createLitMaterial } from '../../shared/lit.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import type { Feature, World } from '../../world.ts'
import { BLADES, REACH, createBladeGeometry, growGrass, patchCentre } from './blades.ts'
import { createSward } from './sward.ts'

/** How much of a blade's green the snow takes where it lies: a rime, not a cover. */
const RIMED = 0.7

/** How much of a blade's green the frost takes where it is hardest: the tips go grey. */
const HOARY = 0.6

/**
 * How many of the blades a whole fall buries (`snow.low`): the short grass
 * is under it, and only the bents stand through. They come back as it
 * thaws, and while it lies they are not sent to be drawn.
 */
const BURIED = 0.5

/** Module-scope scratch, so finding the patch allocates nothing. */
const forward = new THREE.Vector3()

/**
 * The grass itself: tens of thousands of blades, standing in the turf
 * wherever the camera is.
 *
 * The tufts are plants, a few thousand of them, placed once over the whole
 * island. This is the sward they stand in: every blade a single triangle,
 * rooted on the land, leaning and shivering in the island's one wind, thick
 * in the meadow and thin on the dry tops, gone where there is heather, rock,
 * sand, a way, a wall or the burn. It is not planted anywhere: the same
 * blades are gathered in a patch of ground ahead of whoever is looking, and
 * shrink to nothing at its rim, so close to there is always grass and far
 * off there is the land's own texture, which is the same colours. Where the
 * patch holds no grass at all (the camera is out on the water, or over sand
 * or heather) not one blade is sent to be drawn.
 */
export function createGrass (world: World): Feature {
  const centre = new THREE.Vector2()

  let mesh: THREE.Mesh | null         = null
  let sward: THREE.DataTexture | null = null

  return {
    name: 'grass',

    build ({ scene, rng }) {
      const { tier } = world.quality
      const map      = createSward(world)
      const material = createLitMaterial(world, { name: 'grass', flatShading: false, side: THREE.DoubleSide })

      material.sheds()

      // Over the hill's line the blades stand out of the snow rimed with it.
      material.snows(world.snow.nodes, world.snow.nodes.over.mul(RIMED), { dusted: true })

      // And under it, wherever the sun has gone from them, with the frost.
      material.rimes(world.frost.nodes, world.frost.nodes.on(normalWorldGeometry).mul(HOARY))

      growGrass(material, { sward: map, wind: world.wind, tier, centre })

      sward              = map.texture
      mesh               = new THREE.Mesh(createBladeGeometry(tier, rng.fork('grass:blades')), material)
      mesh.name          = 'grass'
      mesh.receiveShadow = true
      mesh.frustumCulled = false

      // The patch is gathered for the camera that is about to draw it, and
      // drawn only if grass grows somewhere in it: from `hero`, out on the
      // water, every blade used to be sent and shrunk to nothing.
      // The blades were grown in no order, so the first so many of them are
      // a thinner sward of the same grass: three corners a blade.
      mesh.onBeforeRender = (_renderer, _scene, camera, geometry) => {
        patchCentre(camera, tier, forward, centre)
        geometry.setDrawRange(0, map.growsNear(centre.x, centre.y, REACH[tier]) ? Math.round(BLADES[tier] * (1 - BURIED * world.snow.low.value)) * 3 : 0)
      }

      // The sea gives back the meadow's colour from the land under the blades.
      keepOutOfMirror(mesh)
      scene.add(mesh)
    },

    dispose () {
      mesh?.geometry.dispose()

      if (mesh?.material instanceof THREE.Material)
        mesh.material.dispose()

      sward?.dispose()
      mesh?.removeFromParent()
      mesh  = null
      sward = null
    },
  }
}

// perf: one draw call and one texture (`sward.ts`, `blades.ts`): a triangle a
// blade wherever there is grass in the patch, half as many while a whole
// fall of snow lies on them, and none where there is no grass (the draw
// call is still made, of nothing).
