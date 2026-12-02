// src/world/features/yair/index.ts
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'
import { BARKED } from '../pier/gear.ts'
import { createNet } from './net.ts'
import type { Net } from './net.ts'

/**
 * The yair: the fishing the tide does by itself.
 *
 * A crescent of dry wall across the mouth of the burn, open to the beach,
 * its top level with the last hand of the flood. At high water there is
 * only a line of white round the bay where the sea breaks on its top, and a
 * fence of stakes and net standing out of the water. The ebb goes out
 * through the stones and by the hurdle in its eye, and leaves the wall
 * standing on the sand, dark with weed, with a pool held behind it that
 * gives back the sky, and whatever came in on the flood still in it.
 * Nobody is at it: gulls wait on the stakes, and a heron wades the pool.
 *
 * The wall's stones and the stakes are the pier's stone and timber, and
 * are laid into its two meshes (`features/pier`, from `stones.ts` and
 * `gear.ts` here); the birds are guests of its gulls (`birds.ts`). This
 * feature owns the one thing left that moves: the net.
 */
export function createYairFeature (world: World): Feature {
  let net: Net | null = null

  return {
    name: 'yair',

    build ({ scene }) {
      // A phone's net is still, and in the pier's gear.
      if (world.quality.tier === 'mobile')
        return

      net = createNet(world, BARKED)

      // The sea gives back the wall and its stakes with the pier; never the net, which is all holes.
      keepOutOfMirror(net.mesh)

      net.blow(0)
      scene.add(net.mesh)
    },

    update (_state, frame) {
      net?.blow(frame.frame * STEP)
    },

    dispose () {
      net?.dispose()
      net = null
    },
  }
}

// perf: trivial — one draw call, none on a phone, no shadow pass and nothing
// in the sea's mirror: 1.2k triangles of net, its 760 vertices moved a step.
// The wall's stones and the stakes are in the pier's two meshes and the
// birds in its gulls' (`features/pier`): four draw calls saved.
