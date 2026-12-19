// src/world/features/sea-smoke/index.ts
import * as THREE from 'three'
import type { QualityTier } from 'threejs-scenes'

import { createHeightMap } from '../../shared/height-map.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { LAYERS, layOutWisps, smokingAt, spacingOf } from '../../shared/sea-smoke.ts'
import type { Wisp } from '../../shared/sea-smoke.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'
import { createSmokeMaterial } from './material.ts'
import type { SmokeHeld } from './material.ts'


/** Rows of a wisp's strip, foot to top: enough for it to lean and curl as a curve. */
const ROWS = 5

/** How fast the wisps ride the wind, as a share of its speed: the air on the water is the slow part of it. */
const CARRIED = 0.3

/**
 * Every wisp's strip in one geometry: `ROWS` pairs of corners up each,
 * from where it starts in its box, with what it is like (`material.ts`).
 */
function createWispGeometry (wisps: readonly Wisp[], tier: QualityTier): THREE.BufferGeometry {
  const corners  = ROWS * 2
  const position = new Float32Array(wisps.length * corners * 3)
  const shape    = new Float32Array(wisps.length * corners * 4)
  const size     = new Float32Array(wisps.length * corners * 4)
  const layer    = new Float32Array(wisps.length * corners * 4)
  const index    = new Uint32Array(wisps.length * (ROWS - 1) * 6)

  wisps.forEach((wisp, each) => {
    const first = each * corners
    const kind  = LAYERS[wisp.layer]!

    for (let row = 0; row < ROWS; row += 1) {
      for (let edge = 0; edge < 2; edge += 1) {
        const corner = first + row * 2 + edge

        position.set([ wisp.at[0], 0, wisp.at[1] ], corner * 3)
        shape.set([ edge * 2 - 1, row / (ROWS - 1), wisp.phase, kind.side ], corner * 4)
        size.set([ wisp.tall, wisp.wide, wisp.life, kind.thick ], corner * 4)
        layer.set([ spacingOf(wisp.layer, tier), ...kind.inside, kind.eye ? 1 : 0 ], corner * 4)
      }

      if (row > 0) {
        const below = first + (row - 1) * 2
        const here  = first + row * 2

        index.set([ below, below + 1, here, below + 1, here + 1, here ], (each * (ROWS - 1) + row - 1) * 6)
      }
    }
  })

  const geometry = new THREE.BufferGeometry()

  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
  geometry.setAttribute('aWisp', new THREE.BufferAttribute(shape, 4))
  geometry.setAttribute('aSize', new THREE.BufferAttribute(size, 4))
  geometry.setAttribute('aLayer', new THREE.BufferAttribute(layer, 4))
  geometry.setIndex(new THREE.BufferAttribute(index, 1))

  return geometry
}

/**
 * The sea smoke: on a cold evening the sea, warmer than the air over it,
 * smokes. Wisps come up off the water everywhere, lean away on the wind,
 * curl and go, gold where they stand against the low sun and the sky's
 * own colour the other way. It comes as the frost does, when the sun is
 * low, lies through the night and is gone by the short noon.
 *
 * One mesh of strips, gathered round the eye in two boxes (small wisps at
 * its feet, tall ones out on the water) that the wind carries through.
 * Seen through, no shadow, not in the mirror: steam on the water.
 */
export function createSeaSmoke (world: World): Feature {
  const held: SmokeHeld = { time: { value: 0 }, run: { value: 0 }, smoking: { value: smokingAt(0) }}

  let mesh: THREE.Mesh | null           = null
  let heights: THREE.DataTexture | null = null

  return {
    name: 'sea-smoke',

    build ({ scene, rng }) {
      const map   = createHeightMap(world.ground, world.grid)
      const wisps = layOutWisps(rng.fork('sea-smoke:wisps'), world.quality.tier)

      heights            = map.texture
      mesh               = new THREE.Mesh(createWispGeometry(wisps, world.quality.tier), createSmokeMaterial(world, map, held))
      mesh.name          = 'sea smoke'
      mesh.frustumCulled = false

      // After the sea, which it stands on, and before the lit air.
      mesh.renderOrder = 1

      keepOutOfMirror(mesh)
      scene.add(mesh)
    },

    update (_state, frame) {
      if (!mesh)
        return

      const time = frame.frame * STEP

      held.time.value    = time
      held.run.value     = world.wind.speed * CARRIED * time
      held.smoking.value = smokingAt(time)
      mesh.visible       = held.smoking.value > 0
    },

    dispose () {
      mesh?.geometry.dispose()

      if (mesh?.material instanceof THREE.Material)
        mesh.material.dispose()

      heights?.dispose()
      mesh?.removeFromParent()
      mesh    = null
      heights = null
    },
  }
}

// perf: one draw call, no shadow pass, not in the mirror, hidden at noon.
// Ten corners and eight triangles a wisp: 1120 on desktop (9k triangles),
// 440 on a phone (3.5k). One more small texture, the land's height, which
// the sea has too. A step is four remainders and the sun's height.
