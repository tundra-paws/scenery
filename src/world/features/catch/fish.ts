// src/world/features/catch/fish.ts
import * as THREE from 'three'
import type { SeededRng } from 'threejs-scenes'

import { hungAt } from '../../shared/catch.ts'
import type { Catch } from '../../shared/catch.ts'
import { createLitMaterial } from '../../shared/lit.ts'
import type { World } from '../../world.ts'
import { PALETTE } from '../../shared/palette.ts'
import { FISH, RAILS, railsOf } from './plan.ts'
import type { Hung } from './plan.ts'

/** Split fish, salted and dried: the fleece's cream, whitened by the salt and yellowed a shade by the drying. */
const CREAM = new THREE.Color(PALETTE.fleece).lerp(new THREE.Color(PALETTE.foam), 0.35)
  .lerp(new THREE.Color(PALETTE.leaf), 0.1)

/** How much of the light on the far side of a split fish comes through it: the sail's share, so it is the sail's program. */
const THROUGH = 0.85

/** How far a fish swings on its tail, in radians: in a lull, and what a full gust adds; and how far the wind holds it over, the same way. */
const SWING = [ 0.05, 0.16 ] as const
const HELD  = [ 0.03, 0.14 ] as const

/** How fast it swings, in radians a second, and how far it may be turned on its tail either way from square to its rail. */
const PACE = 2.3
const TURN = 0.35

/** A fish is four corners (tail, shoulders, nose) and two facets of them. */
const CORNERS = 4
const FACETS  = [ 0, 1, 2, 1, 3, 2 ] as const

/** The hung fish, and the one thing they do. */
export interface Fish {
  mesh: THREE.Mesh

  /** How many are hung at `time`: for a test, and for whoever counts them. */
  hungAt (time: number): number

  /** Hang as the hour and the wind have them at `time` seconds. */
  dry (time: number): void
  dispose (): void
}

/**
 * Every fish the flakes have room for, in the order they are hung: the old
 * rack first, then each flake from the lowest up, each from its end by the
 * burn toward the path, a rail's fish next to the one beside it on the
 * other rails. `spare` is a phone's: every other fish. Its draws are taken
 * either way, so a phone's fish hang where a desktop's do.
 */
export function hang (landed: Catch, lay: SeededRng, spare: boolean): Hung[] {
  return landed.flakes.flatMap(flake => {
    const out  = new THREE.Vector3(-flake.run[1], 0, flake.run[0])
    const hung = [] as Hung[]

    for (const { from, to } of railsOf(flake)) {
      const long = from.distanceTo(to)

      for (let fish = 0; fish * FISH.gap < long - RAILS.clear * 2; fish += 1) {
        const along = (RAILS.clear + fish * FISH.gap + lay.range(-0.05, 0.05)) / long
        const turn  = lay.range(-TURN, TURN)
        const size  = [ lay.range(0.8, 1.1), lay.range(0.85, 1.15) ] as const
        const tail  = from.clone().lerp(to, along)

        tail.y -= 0.03

        if (!spare || fish % 2 === 0)
          hung.push({ tail, face: out.clone().applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn), long: FISH.long * size[0], broad: FISH.broad * size[1], along })
      }
    }

    return hung.sort((a, b) => a.along - b.along)
  })
}

/**
 * The fish on the flakes: split, salted and hung by the tail to dry, every
 * one of them a kite of two facets.
 *
 * They are cloth as far as the light goes: a split fish is thin, and a low
 * sun behind a flake comes through it as it does through the sail, in the
 * sail's material. They stir as the washing does, each swinging a little on
 * its tail across its rail, further in a gust, held over downwind. And they
 * keep the hours (`hungAt` in `shared/catch.ts`): the mesh draws only as
 * many as are hung, taken down from the last flake back through the
 * morning and hung again through the afternoon. One mesh in the world's
 * own frame; a step writes the corners of the fish that are up.
 */
export function createFish (world: World, lay: SeededRng): Fish {
  const { wind, quality } = world
  const landed            = world.catch
  const hung              = hang(landed, lay, quality.tier === 'mobile')
  const rest              = new Float32Array(hung.length * CORNERS * 3)
  const colours           = new Float32Array(rest.length)
  const tint              = new THREE.Color()
  const across            = new THREE.Vector3()
  const corner            = new THREE.Vector3()

  hung.forEach(({ tail, face, long, broad }, fish) => {
    across.set(-face.z, 0, face.x).multiplyScalar(broad)
    tint.copy(CREAM).multiplyScalar(lay.range(0.86, 1.08))

    const corners = [
      tail,
      corner.copy(tail).setY(tail.y - long * 0.62)
        .sub(across)
        .clone(),
      corner.copy(tail).setY(tail.y - long * 0.62)
        .add(across)
        .clone(),
      corner.copy(tail).setY(tail.y - long)
        .clone(),
    ]

    corners.forEach((at, index) => {
      at.toArray(rest, (fish * CORNERS + index) * 3)
      tint.toArray(colours, (fish * CORNERS + index) * 3)
    })
  })

  const position = new THREE.BufferAttribute(rest.slice(), 3)
  const geometry = new THREE.BufferGeometry()

  position.setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('position', position)
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3))
  geometry.setIndex(hung.flatMap((_, fish) => FACETS.map(at => fish * CORNERS + at)))

  // They swing a hand's breadth: the sphere three culls by is set once, round all of them at rest.
  geometry.computeBoundingSphere()
  geometry.boundingSphere!.radius += 0.5

  // The sail's material, made as the sail's is, and so its program.
  const material = createLitMaterial(world, { name: 'catch-fish', vertexColors: true, side: THREE.DoubleSide })

  material.sheds()
  material.letThrough(THROUGH)

  const mesh = new THREE.Mesh(geometry, material)

  mesh.name          = 'catch-fish'
  mesh.receiveShadow = true

  // Where the wind is asked: once a flake, at its middle. And which flake each fish is on.
  const gusts  = new Float32Array(landed.flakes.length)
  const flakes = hung.map(({ tail }) => landed.flakes.reduce((best, flake, index) => Math.hypot(tail.x - flake.x, tail.z - flake.z) < Math.hypot(tail.x - landed.flakes[best]!.x, tail.z - landed.flakes[best]!.z) ? index : best, 0))
  const count  = (time: number): number => Math.round(hungAt(time) * hung.length)

  return {
    mesh,
    hungAt: count,

    dry (time) {
      const up = count(time)

      landed.flakes.forEach((flake, index) => {
        gusts[index] = wind.gustAt(flake.x, flake.z, time)
      })

      for (let fish = 0; fish < up; fish += 1) {
        const { face, tail } = hung[fish]!
        const gust           = gusts[flakes[fish]!]!
        const downwind       = face.x * wind.direction[0] + face.z * wind.direction[1]
        const angle          = downwind * (HELD[0] + HELD[1] * gust) + (SWING[0] + SWING[1] * gust) * Math.sin(time * PACE + tail.x * 1.7 + tail.z * 2.3)
        const sin            = Math.sin(angle)
        const cos            = Math.cos(angle)

        // The tail stays tied; the other three swing about it, out along the way the fish faces.
        for (let index = 1; index < CORNERS; index += 1) {
          const at   = (fish * CORNERS + index) * 3
          const drop = tail.y - rest[at + 1]!

          position.setXYZ(fish * CORNERS + index, rest[at]! + face.x * drop * sin, tail.y - drop * cos, rest[at + 2]! + face.z * drop * sin)
        }
      }

      geometry.setDrawRange(0, up * FACETS.length)
      position.needsUpdate = true
    },

    dispose () {
      geometry.dispose()
      material.dispose()
      mesh.removeFromParent()
    },
  }
}

// perf: cheap — one draw call (and off a phone one shadow pass and one in
// the sea's mirror) of two triangles a fish: some 500 fish, half as many on
// a phone. A step is four questions to the wind and, a fish, two sines and
// three corners written; only the fish that are up are drawn or moved.
