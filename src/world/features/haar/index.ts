// src/world/features/haar/index.ts
import * as THREE from 'three'
import { createNoise3D } from 'threejs-scenes/primitives'

import { haarAt, layOutHaar, layOutMist, mistAt } from '../../shared/haar.ts'
import { disposeInstances } from '../../shared/instances.ts'
import { keepOutOfMirror, showOnlyInMirror } from '../../shared/mirror.ts'
import { heldFloat } from '../../shared/nodes.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'
import { createHaarMaterial } from './material.ts'


/** Module-scope scratch, so placing a puff allocates nothing. */
const dummy = new THREE.Object3D()

/**
 * One puff of fog: an icosahedron, a little lumpy. The clouds' recipe
 * (`features/clouds`) without the flat cut: the water is the bank's floor.
 * `spare` is a phone's: a dodecahedron, 36 triangles for 80, as its smoke
 * is. A bank is flattened puffs far off, and reads the same from either.
 */
function createFogGeometry (seed: number, detail: number = 1, spare = false): THREE.BufferGeometry {
  const geometry = spare ? new THREE.DodecahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, detail)
  const noise    = createNoise3D(seed)
  const position = geometry.getAttribute('position')

  for (let index = 0; index < position.count; index += 1) {
    const x    = position.getX(index)
    const y    = position.getY(index)
    const z    = position.getZ(index)
    const bump = 1 + noise.sample(x * 1.3, y * 1.3, z * 1.3) * 0.12

    position.setXYZ(index, x * bump, y * bump, z * bump)
  }

  geometry.computeVertexNormals()

  return geometry
}

/** The same puffs in the same places from a coarser puff, with the haar's own material: what the sea gives back. */
function createCoarseCopy (haar: THREE.InstancedMesh, puff: THREE.BufferGeometry): THREE.InstancedMesh {
  const copy = new THREE.InstancedMesh(puff, haar.material, haar.count)

  copy.name          = 'haar, in the sea'
  copy.frustumCulled = false

  for (const name of [ 'aHaar', 'aLow' ])
    puff.setAttribute(name, haar.geometry.getAttribute(name).clone())

  copy.instanceMatrix.copyArray(haar.instanceMatrix.array)
  copy.instanceMatrix.needsUpdate = true

  return copy
}

/**
 * The haar: banks of sea fog lying off the island (`shared/haar.ts`). They
 * gather as the sun goes down, lie deepest through the night and the first
 * light, and burn off through the morning to low lines on the water by noon;
 * all day they swell and settle, and creep a little along the sea. In the
 * dark it comes in over the low ground round the bay, a sheet of mist on the
 * strand and the field's foot, and lifts again in the first of the sun.
 *
 * One instanced mesh for every puff of every bank, placed once. What moves
 * is two numbers a step, the hour's thickness and the time, read in the
 * vertex shader. The sea gives the banks back: they are what it is the
 * colour of out there.
 */
export function createHaar (world: World): Feature {
  let mesh: THREE.InstancedMesh | null = null
  let far: THREE.InstancedMesh | null  = null

  const time      = { value: 0 }
  const thickness = { value: haarAt(0) }
  const mist      = { value: mistAt(0) }

  return {
    name: 'haar',

    build ({ scene, rng }) {
      const { tier } = world.quality
      const puffs    = [ ...layOutHaar(rng.fork('haar:banks'), tier), ...layOutMist(world.ground, rng.fork('haar:mist'), tier) ]
      const seed     = rng.fork('haar:puff').int(1, 1_000_000)
      const geometry = createFogGeometry(seed, 1, tier === 'mobile')
      const material = createHaarMaterial(world.day.nodes, { time: heldFloat(time), thickness: heldFloat(thickness), mist: heldFloat(mist) })
      const haar     = new Float32Array(puffs.length * 4)
      const low      = new Float32Array(puffs.length * 4)

      mesh      = new THREE.InstancedMesh(geometry, material, puffs.length)
      mesh.name = 'haar'

      // The shader lifts and lowers every puff, so the box three would cull
      // by is not where they are: there is nearly always a bank in sight.
      mesh.frustumCulled = false

      puffs.forEach((puff, index) => {
        dummy.position.set(puff.x, puff.y, puff.z)
        dummy.rotation.set(0, puff.turn, 0)
        dummy.scale.set(...puff.scale)
        dummy.updateMatrix()

        mesh!.setMatrixAt(index, dummy.matrix)
        haar.set([ puff.phase, puff.creep, ...puff.along ], index * 4)
        low.set([ puff.x, puff.y, puff.z, puff.low ? 1 : 0 ], index * 4)
      })

      geometry.setAttribute('aHaar', new THREE.InstancedBufferAttribute(haar, 4))
      geometry.setAttribute('aLow', new THREE.InstancedBufferAttribute(low, 4))
      mesh.instanceMatrix.needsUpdate = true

      scene.add(mesh)

      // The sea gives back a coarser copy, a quarter of the facets in the
      // same places, as it does the clouds': the ripples take the rest.
      // Only the largest tier's sea is given every facet.
      if (tier !== 'highEnd') {
        far = createCoarseCopy(mesh, createFogGeometry(seed, 0))

        keepOutOfMirror(mesh)
        showOnlyInMirror(far)
        scene.add(far)
      }
    },

    update (_state, frame) {
      time.value      = frame.frame * STEP
      thickness.value = haarAt(time.value)
      mist.value      = mistAt(time.value)
    },

    dispose () {
      // The copy in the sea shares the haar's material: only its facets are its own.
      far?.geometry.dispose()
      far?.removeFromParent()
      far?.dispose()
      disposeInstances(mesh)
      mesh = null
      far  = null
    },
  }
}

// perf: cheap — one draw call, and one more in the sea's mirror; no shadow.
// Some 140 puffs of 80 triangles, 11k (a phone: 100 of 36, 3.7k), and the coarse copy
// in the sea a quarter of that. Placed once; per step three numbers and two
// looks at the sun's height.
