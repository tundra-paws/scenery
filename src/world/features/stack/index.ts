// src/world/features/stack/index.ts
import * as THREE from 'three'

import { createLitMaterial } from '../../shared/lit.ts'
import { commitInstances, disposeInstances } from '../../shared/instances.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { PALETTE } from '../../shared/palette.ts'
import { stone } from '../../shared/stonework.ts'
import { inWorld, turf } from '../../shared/surface.ts'
import type { Feature, World } from '../../world.ts'
import { createCapGeometry, createRockGeometry } from './rock.ts'

/** The stack's rock is the island's grey, warmed a little: the beds the sea has cut it from are redder than the boulders the ice left. */
const ROCK = new THREE.Color(PALETTE.rock).offsetHSL(0.015, 0.06, 0.02)

/**
 * The stack (`shared/stack.ts`): a pillar of the island's rock alone in the
 * sea off its south-west point, its beds standing out in ledges, a cap of
 * turf on it; the door, a fin of the same rock holed through, between it
 * and the shore; and the stumps round their feet. The sea breaks round all
 * of them (`world.wash`), and the swell throws spray up their weather side
 * (`features/spray`). Kittiwakes stand on its ledges and go round it, as
 * guests of the pier's gulls (`features/pier`).
 *
 * The crags where the same beds break out of the hill (`shared/crags.ts`)
 * are in the same mesh: all the island's living rock is one draw call.
 *
 * The rock is one instance of a mesh made as the boulders' is, drawn by
 * their stone shaded round where the weather has bent it (`CREASE`), with the weed the tide leaves on every stone,
 * and told it is the living rock (`stone`, `living`): beds in bands,
 * joints that stand, snow in its partings, icicles down its faces. The
 * turf is made as the shelter's roof is, and drawn by that one's.
 */
export function createStackFeature (world: World): Feature {
  let rock: THREE.InstancedMesh | null = null
  let cap: THREE.Mesh | null           = null

  return {
    name: 'stack',

    build ({ scene }) {
      const { stack, ground, quality } = world
      const level                      = ground.waterLevel
      const stoneMaterial              = createLitMaterial(world, { name: 'stack', flatShading: false })
      const turfMaterial               = createLitMaterial(world, { name: 'stack-cap', vertexColors: true })

      stoneMaterial.finish(stone(inWorld(quality.tier), { living: [ 1, 1, 1 ]}))
      turfMaterial.finish(turf(inWorld(quality.tier)))

      rock = new THREE.InstancedMesh(createRockGeometry(stack.rock, world.crags.rock), stoneMaterial, 1)
      rock.name          = 'living-rock'
      rock.castShadow    = true
      rock.receiveShadow = true
      rock.setMatrixAt(0, new THREE.Matrix4())
      rock.setColorAt(0, ROCK)
      commitInstances(rock)

      cap               = new THREE.Mesh(createCapGeometry(stack, level), turfMaterial)
      cap.name          = 'stack-cap'
      cap.castShadow    = quality.tier !== 'mobile'
      cap.receiveShadow = true

      // A phone's sea gives back the rock, not the turf on top of it.
      if (quality.tier === 'mobile')
        keepOutOfMirror(cap)

      for (const footing of stack.footings)
        world.wash.stand(footing.x, footing.z, footing.radius, footing.ebbed)

      scene.add(rock, cap)
    },

    dispose () {
      disposeInstances(rock)
      cap?.geometry.dispose()

      if (cap?.material instanceof THREE.Material)
        cap.material.dispose()

      cap?.removeFromParent()
      rock = null
      cap  = null
    },
  }
}

// perf: cheap — two draw calls, a shadow pass each (the rock's only on a
// phone), and both again in the sea's mirror (the rock's only on a phone).
// The rock is 6.1k triangles, 2.9k on a phone, and the crags with it some
// 12.5k more, 4.8k on a phone (three passes each); the cap 78. The rock is
// the boulders' stone shaded round (`flatShading: false`), so a program of
// its own; the cap is drawn as the shelter's roof. Nothing a step.
