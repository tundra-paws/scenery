// src/world/features/yair/index.ts
import * as THREE from 'three'

import { disposeInstances } from '../../shared/instances.ts'
import { createLitMaterial } from '../../shared/lit.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'
import { BARKED } from '../pier/gear.ts'
import { createBirds } from './birds.ts'
import type { Birds } from './birds.ts'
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
 * `gear.ts` here). This feature owns what moves: the net and the birds.
 */
export function createYairFeature (world: World): Feature {
  let net: Net | null                 = null
  let birds: Birds | null             = null
  let feathers: THREE.Material | null = null

  return {
    name: 'yair',

    build ({ scene }) {
      const { ground, yair, quality } = world

      net = createNet(world, BARKED)

      // The gulls and the heron are lit as the pier's gulls are, and so are drawn with their program.
      const plumage = createLitMaterial(world, { name: 'yair-birds' })

      plumage.sheds()

      feathers = plumage
      birds    = createBirds(yair, ground, world.wind.direction, quality.tier, plumage)

      // The sea gives back the wall and its stakes with the pier; never the net, which is all holes, nor birds this small.
      keepOutOfMirror(net.mesh)
      keepOutOfMirror(birds.mesh)

      net.blow(0)
      birds.keep(0, world.tide.at(0))
      scene.add(net.mesh, birds.mesh)
    },

    update (_state, frame) {
      net?.blow(frame.frame * STEP)
      birds?.keep(frame.frame * STEP, world.tide.level.value)
    },

    dispose () {
      disposeInstances(birds?.mesh ?? null)
      net?.dispose()
      feathers?.dispose()

      net      = null
      birds    = null
      feathers = null
    },
  }
}

// perf: trivial — two draw calls on every tier, no shadow pass and nothing
// in the sea's mirror: 1.2k triangles of net and 150 of birds. The wall's
// stones and the stakes are in the pier's two meshes (`features/pier`). A
// step moves the net's 760 vertices and nineteen lumps of bird.
