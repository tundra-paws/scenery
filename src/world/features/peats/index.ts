// src/world/features/peats/index.ts
import * as THREE from 'three'

import { commitInstances, disposeInstances } from '../../shared/instances.ts'
import { createLitMaterial } from '../../shared/lit.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { stone } from '../../shared/stonework.ts'
import { inWorld, turf } from '../../shared/surface.ts'
import type { Feature, World } from '../../world.ts'
import { createBodyGeometry } from './body.ts'
import { createPeatGeometry, layPeats } from './lay.ts'

/**
 * The fuel: what the house's fire burns, as the mill is what its meal is.
 *
 * Up on the moss between the cairn's hill and the next, three banks are cut
 * into the peat, their faces dark and wet and looking down the brae, each
 * one cut a spade's width at a time. On each bank's top the day's peats lie
 * where they were thrown to dry; below its floor, last week's stand in
 * rickles for the wind to go through. The spade is left stood in the first
 * bank, and a creel full at the road's end. At the house, the year's stack
 * stands against the wall where the birch logs are not, and the kiln has a
 * smaller one beside its fire. Still nobody.
 * Nothing here moves.
 */
export function createPeatsFeature (world: World): Feature {
  let body: THREE.Mesh | null           = null
  let peats: THREE.InstancedMesh | null = null

  return {
    name: 'peats',

    build ({ scene, rng }) {
      const { grid, quality } = world
      const surface           = (x: number, z: number): number => grid.heightAt(x, z)

      // Made like the yard's body and its stones, so each is a program the
      // island already has: the turf's, coloured a vertex, and the stone's,
      // coloured an instance.
      const cut  = createLitMaterial(world, { name: 'peats-body', vertexColors: true })
      const laid = createLitMaterial(world, { name: 'peats-laid' })

      cut.finish(turf(inWorld(quality.tier)))
      laid.finish(stone(inWorld(quality.tier), { rock: false }))

      body               = new THREE.Mesh(createBodyGeometry(world.peats, surface, rng.fork('peats:body')), cut)
      body.name          = 'peats-body'
      body.castShadow    = true
      body.receiveShadow = true

      peats = layPeats(createPeatGeometry(rng.fork('peats:shape').int(1, 1_000_000)), laid, world.peats, surface, rng.fork('peats:lay'), quality.tier)
      commitInstances(peats)

      // Small and high on the hill, far from the water: the sea gives back neither.
      keepOutOfMirror(body)
      keepOutOfMirror(peats)

      if (quality.tier === 'mobile')
        peats.castShadow = false

      scene.add(body, peats)
    },

    dispose () {
      body?.geometry.dispose()

      if (body?.material instanceof THREE.Material)
        body.material.dispose()

      body?.removeFromParent()
      disposeInstances(peats)

      body  = null
      peats = null
    },
  }
}

// perf: cheap — two draw calls and two shadow passes (one on a phone): the
// cuttings, the stacks' hearts and the gear in 2k triangles, and some 720
// peats of 12 (under 400 on a phone). Built once; nothing per frame.
