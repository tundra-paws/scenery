// src/world/features/haar/index.ts
import * as THREE from 'three'
import { createNoise3D } from 'threejs-scenes/primitives'

import { haarAt, layOutHaar, layOutMist, mistAt } from '../../shared/haar.ts'
import { disposeInstances } from '../../shared/instances.ts'
import { heldFloat } from '../../shared/nodes.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'
import { createHaarMaterial } from './material.ts'


/** Module-scope scratch, so placing a puff allocates nothing. */
const dummy = new THREE.Object3D()

/**
 * One puff of fog: an icosahedron, a little lumpy. The clouds' recipe
 * (`features/clouds`) without the flat cut: the water is the bank's floor.
 */
function createFogGeometry (seed: number): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(1, 1)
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

  const time      = { value: 0 }
  const thickness = { value: haarAt(0) }
  const mist      = { value: mistAt(0) }

  return {
    name: 'haar',

    build ({ scene, rng }) {
      const { tier } = world.quality
      const puffs    = [ ...layOutHaar(rng.fork('haar:banks'), tier), ...layOutMist(world.ground, rng.fork('haar:mist'), tier) ]
      const geometry = createFogGeometry(rng.fork('haar:puff').int(1, 1_000_000))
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
    },

    update (_state, frame) {
      time.value      = frame.frame * STEP
      thickness.value = haarAt(time.value)
      mist.value      = mistAt(time.value)
    },

    dispose () {
      disposeInstances(mesh)
      mesh = null
    },
  }
}

// perf: cheap — one draw call, and one more in the sea's mirror; no shadow.
// Some 90 puffs of 80 triangles, 7k (5k on a phone). Placed once; per step
// two numbers and one look at the sun's height.
