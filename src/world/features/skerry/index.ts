// src/world/features/skerry/index.ts
import * as THREE from 'three'
import type { SeededRng } from 'threejs-scenes'

import { createLitMaterial } from '../../shared/lit.ts'
import { elevationAt } from '../../shared/daylight.ts'
import { commitInstances, disposeInstances } from '../../shared/instances.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { PALETTE } from '../../shared/palette.ts'
import { createReefStone } from '../../shared/skerry.ts'
import type { Haul, Skerry, Swim } from '../../shared/skerry.ts'
import { stone } from '../../shared/stonework.ts'
import { hide, inItself, inWorld } from '../../shared/surface.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'
import { createSeals } from './seal.ts'
import type { Seals } from './seal.ts'


/** The mark: stones under its cap, and the radius of the lowest and the highest. A waymark in small. */
const COURSES     = 4
const BASE_RADIUS = 0.62
const TOP_RADIUS  = 0.3

/** Module-scope scratch, so a step allocates nothing. */
const dummy      = new THREE.Object3D()
const tint       = new THREE.Color()
const pale       = new THREE.Color(PALETTE.cairn).offsetHSL(0, 0, 0.1)
const dark       = new THREE.Color(PALETTE.face)
const size       = new THREE.Vector3()
const haul: Haul = { lift: 0, turn: 0, tail: 0 }
const swim: Swim = { x: 0, z: 0, up: 0, yaw: 0 }

/** The reef and what is on it, as it is drawn: the stones, and the seals. */
interface Drawn {
  stones: THREE.InstancedMesh
  seals:  Seals
}

/**
 * How many of the world's units one of the slab's own is, each way, on the
 * whole: every rock of the reef is the one slab stretched, some five times
 * upward, and its beds are told in the world's measure (`stone`, `living`).
 * The rocks awash are small, and left out.
 */
function stretchOf ({ rocks }: Skerry): [number, number, number] {
  const big = rocks.filter(rock => rock.reach > 1.5)
  const sum = new THREE.Vector3()

  for (const rock of big)
    sum.add(size.setFromMatrixScale(rock.matrix))

  return sum.divideScalar(Math.max(1, big.length)).toArray()
}

/** A mesh lit like the boulders and shaded by the clouds: the living rock, textured where it lies (so it shares the boulders' program). */
function lit (world: World, name: string, geometry: THREE.BufferGeometry, count: number): THREE.InstancedMesh {
  const material = createLitMaterial(world, { name })

  material.finish(stone(inWorld(world.quality.tier), { living: stretchOf(world.skerry) }))

  const mesh = new THREE.InstancedMesh(geometry, material, count)

  mesh.name          = name
  mesh.castShadow    = true
  mesh.receiveShadow = true

  return mesh
}

/**
 * The seals' hide: lit as the rocks are, coloured by vertex, dappled. A seal
 * is warm, and wet from the sea: the frost and the snow are the stone's.
 */
function createHideMaterial (world: World): THREE.Material {
  const material = createLitMaterial(world, { name: 'seals', vertexColors: true })

  material.finish(hide(inItself(world.quality.tier)))
  material.snows(null)
  material.rimes(null)

  return material
}

/**
 * The sea-mark on the reef's highest rock: four flat stones and one stood on
 * end, in the cairn's paler grey, so a boat coming in after dark knows where
 * the rock is. Laid from `from` on; returns how many stones it took.
 */
function stackMark (stones: THREE.InstancedMesh, from: number, { mark }: Skerry, lay: SeededRng): number {
  let laid = from
  let top  = mark.y - 0.12

  const set = (lightness: number): void => {
    dummy.updateMatrix()
    stones.setMatrixAt(laid, dummy.matrix)
    stones.setColorAt(laid, tint.set(PALETTE.cairn).offsetHSL(0, 0, lightness))
    laid += 1
  }

  for (let course = 0; course < COURSES; course += 1) {
    const radius = THREE.MathUtils.lerp(BASE_RADIUS, TOP_RADIUS, course / (COURSES - 1))
    const thick  = radius * lay.range(0.42, 0.55)

    dummy.position.set(mark.x + lay.range(-0.06, 0.06), top + thick * 0.6, mark.z + lay.range(-0.06, 0.06))
    dummy.rotation.set(lay.range(-0.08, 0.08), lay.range(0, Math.PI * 2), lay.range(-0.08, 0.08))
    dummy.scale.set(radius, thick, radius * lay.range(0.85, 1.05))
    set(lay.range(-0.05, 0.05))

    top += thick * 1.05
  }

  dummy.position.set(mark.x, top + 0.3, mark.z)
  dummy.rotation.set(0.06, lay.range(0, Math.PI * 2), -0.05)
  dummy.scale.set(0.2, 0.66, 0.16)
  set(0.04)

  return laid - from
}

/** Every seal as it holds itself at `time`, and the one in the water. */
function pose ({ seals }: Drawn, { skerry, tide }: World, time: number): void {
  const elevation = elevationAt(time)

  skerry.seals.forEach((seal, index) => {
    seals.lay(index, seal, skerry.haul(seal, time, elevation, haul))
  })

  seals.swim(skerry.swim(time, elevation, swim), tide.at(time))
  seals.commit()
}

/**
 * The skerry (`shared/skerry.ts`): a reef of the island's own rock off its
 * east shore, a small mark stacked on its highest point, and seals hauled
 * out on its slabs.
 *
 * The seals are the flock's opposite number on the sea: nobody's, never
 * near, and they keep their own hours. One lies flat and breathes; now and
 * then it lifts its head and looks round, or holds itself up at both ends as
 * a seal does; at night they sleep. One more is in the water and shows its
 * head between the reef and the shore for a while, then is gone. Two
 * instanced meshes: the stones, and the lumps the seals are made of.
 */
export function createSkerryFeature (world: World): Feature {
  let drawn: Drawn | null = null

  return {
    name: 'skerry',

    build ({ scene, rng }) {
      const { skerry, quality } = world
      const stones              = lit(world, 'skerry', createReefStone(skerry.shape, quality.tier), skerry.rocks.length + COURSES + 1)
      const coats               = skerry.seals.map(seal => pale.clone().lerp(dark, seal.coat))

      // Wet, the one in the water is as dark as any of them.
      coats.push(pale.clone().lerp(dark, 0.8))

      const seals = createSeals(quality.tier, coats, createHideMaterial(world))

      skerry.rocks.forEach((rock, index) => {
        stones.setMatrixAt(index, rock.matrix)
        stones.setColorAt(index, tint.set(PALETTE.rock).offsetHSL(0, 0, rock.shade))

        // The sea breaks round every one that stands in it.
        world.wash.stand(rock.x, rock.z, rock.footing, rock.ebbed)
      })

      stones.count = skerry.rocks.length + stackMark(stones, skerry.rocks.length, skerry, rng.fork('skerry:mark'))

      if (quality.tier === 'mobile')
        keepOutOfMirror(seals.mesh)

      drawn = { stones, seals }
      pose(drawn, world, 0)

      commitInstances(stones)
      scene.add(stones, seals.mesh)
    },

    update (_state, frame) {
      if (drawn)
        pose(drawn, world, frame.frame * STEP)
    },

    dispose () {
      disposeInstances(drawn?.stones ?? null)
      if (drawn?.seals.mesh.material instanceof THREE.Material)
        drawn.seals.mesh.material.dispose()

      drawn?.seals.dispose()
      drawn = null
    },
  }
}

// perf: cheap — two draw calls, two shadow passes and two more in the sea's
// reflection (one there on a phone). Eighteen rocks and a mark of five, each
// the one slab: 156 triangles, 3.6k (64 on a phone, 1.5k); six seals and
// the swimmer, swept bodies of some 300 triangles, 2.1k (four on a phone,
// 0.7k). A step is the sun's height once and every seal's vertices placed
// (`seal.ts`).
