// src/world/features/ring/index.ts
import * as THREE from 'three'
import { createNoise3D } from 'threejs-scenes/primitives'

import { createLitMaterial } from '../../shared/lit.ts'
import { commitInstances, disposeInstances } from '../../shared/instances.ts'
import { PALETTE } from '../../shared/palette.ts'
import { SUNK } from '../../shared/ring.ts'
import { stone } from '../../shared/stonework.ts'
import { inWorld } from '../../shared/surface.ts'
import type { Feature, World } from '../../world.ts'

/**
 * The stones' grey: set by hand, as the cairn's were, but so long ago
 * they have gone most of the way back to the hill's own (`rock`).
 */
const GREY = new THREE.Color(PALETTE.rock).lerp(new THREE.Color(PALETTE.cairn), 0.3)

/**
 * A slab's shape, on a unit box standing on its foot: how much narrower
 * it is at its top than its foot, how far its top falls from one edge to
 * the other, and how far the noise pushes its faces about.
 */
const TAPER = 0.3
const SLANT = 0.08
const ROUGH = 0.16

/** Module-scope scratch, so placing an instance allocates nothing. */
const dummy = new THREE.Object3D()
const tint  = new THREE.Color()

/**
 * One slab: a box stood on end, narrowing to a top that slants from one
 * edge to the other, its faces dished and bulged by noise, flat-shaded.
 * About 70 triangles, standing on its foot at the origin, one unit each
 * way: its instance stretches it to the stone.
 */
function createSlabGeometry (seed: number): THREE.BufferGeometry {
  const box      = new THREE.BoxGeometry(1, 1, 1, 2, 4, 1).toNonIndexed()
  const noise    = createNoise3D(seed)
  const position = box.getAttribute('position')

  for (let index = 0; index < position.count; index += 1) {
    const up     = position.getY(index) + 0.5
    const across = position.getX(index)
    const narrow = 1 - TAPER * up
    const bump   = noise.sample(across * 2.1, up * 1.7, position.getZ(index) * 2.1) * ROUGH
    const slant  = up * (1 - SLANT * (across + 0.5))

    // Keyed on position, so the corners that faces share move together and the slab stays closed.
    position.setXYZ(index, across * narrow * (1 + bump), slant + bump * 0.2 * up, position.getZ(index) * (1 + bump * 1.6) * (1 - 0.25 * up))
  }

  box.computeVertexNormals()
  box.computeBoundingBox()
  box.computeBoundingSphere()

  return box
}

/**
 * The ring of stones on the shoulder (`shared/ring.ts`): a dozen slabs of
 * the island's stone set on end, the tallest across from the way in. The
 * snow lies on their tops as it lies on every placed stone, and the low
 * sun lays their shadows out across it.
 *
 * One instanced mesh drawn by the cairn's program: the same lit stone,
 * made alike.
 */
export function createRingFeature (world: World): Feature {
  let mesh: THREE.InstancedMesh | null = null

  return {
    name: 'ring',

    build ({ scene, rng }) {
      const { ring, quality } = world
      const material          = createLitMaterial(world, { name: 'ring' })

      material.finish(stone(inWorld(quality.tier)))

      mesh = new THREE.InstancedMesh(createSlabGeometry(rng.fork('ring:shape').int(1, 1_000_000)), material, ring.stones.length)
      mesh.name          = 'ring'
      mesh.castShadow    = true
      mesh.receiveShadow = true

      ring.stones.forEach((standing, index) => {
        dummy.position.set(standing.x, standing.foot - SUNK, standing.z)
        dummy.rotation.set(standing.lean[0], standing.yaw, standing.lean[1], 'YXZ')
        dummy.scale.set(standing.broad, standing.tall + SUNK, standing.thick)
        dummy.updateMatrix()
        mesh!.setMatrixAt(index, dummy.matrix)
        mesh!.setColorAt(index, tint.copy(GREY).offsetHSL(0, 0, standing.tint))

        // The flock grazes round them.
        world.clutter.lay(standing.x, standing.z, standing.broad * 0.6)
      })

      commitInstances(mesh)
      scene.add(mesh)
    },

    dispose () {
      disposeInstances(mesh)
      mesh = null
    },
  }
}

// perf: cheap — one draw call (two with its shadow pass, and one in the
// sea's mirror), eleven slabs of 64 triangles: 0.7k on every tier. No
// program of its own: the cairn's. Built once; nothing per frame.
