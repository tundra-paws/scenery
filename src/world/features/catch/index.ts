// src/world/features/catch/index.ts
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'
import { createFish } from './fish.ts'
import type { Fish } from './fish.ts'

/**
 * The catch: what the boats bring home, and where it is cured.
 *
 * On the brae over the landing, between the burn and the path, three
 * flakes stand one above another along the land's own level, and the old
 * rack under them on the green: trestles and rails, hung the length of
 * every rail with split fish drying in the wind off the sea. By the rack is
 * the table they are split on and the salt in its barrels; the small boat
 * in the pier's lee has the day's fish in her still. The way it is all
 * carried by runs from the böd along the top of the west beach, over the
 * burn on stepping stones, to the landing. Nobody is at it: the flakes are
 * emptied through the morning and filled again through the afternoon, a
 * basket left at the end of the one being hung.
 *
 * The timber, the table and the baskets are in the pier's gear mesh and the
 * stones in its stones (`features/pier`), as the yair's and the kelp's are;
 * the heap in the small boat is in her own (`pier/tender.ts`). What is this
 * feature's own is the fish: one mesh, the sail's material, drawn up to the
 * hour's count.
 */
export function createCatchFeature (world: World): Feature {
  let fish: Fish | null = null

  return {
    name: 'catch',

    build ({ scene, rng }) {
      fish = createFish(world, rng.fork('catch:fish'))

      // A phone's flakes throw their timber's shadow and no fish's, and its sea gives back neither.
      if (world.quality.tier === 'mobile')
        keepOutOfMirror(fish.mesh)
      else
        fish.mesh.castShadow = true

      fish.dry(0)
      scene.add(fish.mesh)
    },

    update (_state, frame) {
      fish?.dry(frame.frame * STEP)
    },

    dispose () {
      fish?.dispose()
      fish = null
    },
  }
}

// perf: cheap — one draw call, three off a phone with the shadow and the
// mirror, of some thousand triangles; a step writes the corners of the fish
// that are up (`fish.ts`).
