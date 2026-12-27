// src/world/features/waders/index.ts
import * as THREE from 'three'
import type { QualityTier } from 'threejs-scenes'

import { commitInstances, disposeInstances } from '../../shared/instances.ts'
import { createBirdGeometry, mark } from '../../shared/lump.ts'
import type { Marks } from '../../shared/lump.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { PALETTE } from '../../shared/palette.ts'
import { createFeathers } from '../../shared/plumage.ts'
import { createWaders } from '../../shared/waders.ts'
import type { Stance, Wader, Waders } from '../../shared/waders.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'

/** The lumps a wader is drawn in: its back, its belly, its head, its bill, and two legs; and the rings each is cut in: they are small, and on a phone the old spindle. */
const LUMPS                              = 6
const RINGS: Record<QualityTier, number> = { mobile: 1, desktop: 2, highEnd: 2 }

/**
 * A wader's measures, for a bird of size 1: each lump as half its width,
 * half its height and half its length. Long in the leg and in the bill,
 * which is what says wader from as far off as a bird can be seen at all.
 */
const BACK  = [ 0.1, 0.085, 0.21 ] as const
const BELLY = [ 0.085, 0.07, 0.17 ] as const
const HEAD  = [ 0.058, 0.058, 0.075 ] as const
const BILL  = [ 0.013, 0.013, 0.1 ] as const
const SHANK = [ 0.011, 0.011, 0.1 ] as const

/** How high its hips stand over its feet, and how far its bill goes down when it probes, in radians. */
const HIPS  = 0.2
const PROBE = 0.95

/**
 * A wader's colours, all the island's: a back of the rock's grey gone
 * toward the sand it stands on, the sea's white under it, and the flock's
 * near black for bill and legs.
 */
const MANTLE = new THREE.Color(PALETTE.rock).lerp(new THREE.Color(PALETTE.sand), 0.3)
const WHITE  = new THREE.Color(PALETTE.foam)
const DARK   = new THREE.Color(PALETTE.face)

/** A wader's feathers (`shared/plumage.ts`), a lump each: a back scaled and dark at its tail, a white belly, a head with an eye and white under its chin. */
const PLUMAGE: readonly (readonly [THREE.Color, Marks])[] = [
  [ MANTLE, { tip: 0.18, bars: 1 }],
  [ WHITE, {}],
  [ MANTLE, { under: 0.9, eye: true }],
  [ DARK, {}],
  [ DARK, {}],
  [ DARK, {}],
]

/** The turns that lay a lump's point toward the bird's tail, toward its bill, and down a leg. */
const AFT  = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2)
const FORE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)
const DOWN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)

/** The bill is held a little down from level even when the head is up. */
const DROOP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.3)
  .multiply(FORE)

/** Module-scope scratch, so a step allocates nothing. */
const stance: Stance = { x: 0, y: 0, z: 0, yaw: 0, peck: 0 }
const bird           = new THREE.Matrix4()
const legs           = new THREE.Matrix4()
const part           = new THREE.Matrix4()
const turn           = new THREE.Euler(0, 0, 0, 'YXZ')
const spin           = new THREE.Quaternion()
const place          = new THREE.Vector3()
const size           = new THREE.Vector3()

/** One lump of a wader, placed and turned in a frame of the bird's (x ahead, y up, z to its right) and carried to where that frame is. */
function lump (mesh: THREE.InstancedMesh, index: number, frame: THREE.Matrix4, at: readonly [number, number, number], turned: THREE.Quaternion, scale: readonly [number, number, number]): void {
  part.compose(place.set(...at), turned, size.set(...scale))
  mesh.setMatrixAt(index, part.premultiply(frame))
}

/** Put one wader where it stands: its legs upright under its hips, and the rest of it tipped about them as far as it is probing. */
function poseWader (mesh: THREE.InstancedMesh, index: number, wader: Wader, held: Stance): void {
  place.set(held.x, held.y + HIPS * wader.size, held.z)
  size.setScalar(wader.size)

  legs.compose(place, spin.setFromEuler(turn.set(0, held.yaw, 0)), size)
  bird.compose(place, spin.setFromEuler(turn.set(0, held.yaw, -PROBE * held.peck)), size)

  lump(mesh, index * LUMPS, bird, [ -0.02, 0.05, 0 ], AFT, BACK)
  lump(mesh, index * LUMPS + 1, bird, [ 0.01, -0.005, 0 ], AFT, BELLY)
  lump(mesh, index * LUMPS + 2, bird, [ 0.2, 0.13, 0 ], FORE, HEAD)
  lump(mesh, index * LUMPS + 3, bird, [ 0.33, 0.1, 0 ], DROOP, BILL)
  lump(mesh, index * LUMPS + 4, legs, [ 0.01, -HIPS / 2, 0.04 ], DOWN, SHANK)
  lump(mesh, index * LUMPS + 5, legs, [ -0.02, -HIPS / 2, -0.04 ], DOWN, SHANK)
}

/**
 * The waders on the strand (`shared/waders.ts`): one instanced mesh, six
 * round lumps to a bird (`shared/lump.ts`), never a model of one. They keep to the edge of
 * the tide, go down the sand after it and come back up before it, probe as
 * they go, and stand at the top of the beach while the sea has their ground.
 *
 * In the feathers every bird is drawn in (`shared/plumage.ts`), and so
 * with the gulls' program.
 */
export function createWadersFeature (world: World): Feature {
  let mesh: THREE.InstancedMesh | null = null
  let waders: Waders | null            = null

  function stand (time: number): void {
    if (!mesh || !waders)
      return

    const level = world.tide.at(time)

    for (let index = 0; index < waders.birds.length; index += 1) {
      const wader = waders.birds[index]!

      poseWader(mesh, index, wader, waders.at(wader, time, level, stance))
    }

    mesh.instanceMatrix.needsUpdate = true
  }

  return {
    name: 'waders',

    build ({ scene }) {
      const { ground, path, wind, quality } = world
      const feathers                        = createFeathers(world, 'waders')

      // On the land as it is drawn, so on a phone's coarse grid their feet are on its facets.
      waders = createWaders(ground, path, world, wind.direction, world.seed, quality.tier, (x, z) => world.grid.heightAt(x, z))
      mesh   = new THREE.InstancedMesh(createBirdGeometry(RINGS[quality.tier], Math.max(1, waders.birds.length * LUMPS)), feathers, Math.max(1, waders.birds.length * LUMPS))

      mesh.name  = 'waders'
      mesh.count = waders.birds.length * LUMPS

      // No shadow: a bird's is a few pixels of the strand, and the feathers' shadow would be a program of its own.
      mesh.castShadow    = false
      mesh.receiveShadow = true
      mesh.frustumCulled = false

      for (let index = 0; index < waders.birds.length * LUMPS; index += 1) {
        mesh.setColorAt(index, PLUMAGE[index % LUMPS]![0])
        mark(mesh, index, PLUMAGE[index % LUMPS]![1])
      }

      // Small, many and low: a phone's sea does not give them back.
      if (quality.tier === 'mobile')
        keepOutOfMirror(mesh)

      stand(0)
      commitInstances(mesh)
      scene.add(mesh)
    },

    update (_state, frame) {
      stand(frame.frame * STEP)
    },

    dispose () {
      disposeInstances(mesh)
      mesh   = null
      waders = null
    },
  }
}

// perf: trivial — one draw call on a phone, two on desktop (the sea's
// mirror), 96 triangles a bird, 48 on a phone: under three thousand in all. A
// step is, for each bird, its stance (`shared/waders.ts`) and six matrices.
