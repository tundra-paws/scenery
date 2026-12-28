// src/world/features/rocks/index.ts
import * as THREE from 'three'
import type { QualityTier } from 'threejs-scenes'

import { createLitMaterial } from '../../shared/lit.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { commitInstances, disposeInstances } from '../../shared/instances.ts'
import { PALETTE } from '../../shared/palette.ts'
import { scatterOnGround } from '../../shared/scatter.ts'
import { SQUAT, createStoneGeometry } from '../../shared/stone.ts'
import { stone } from '../../shared/stonework.ts'
import { inWorld } from '../../shared/surface.ts'
import { waterline } from '../../shared/wash.ts'
import type { Feature, World } from '../../world.ts'


const COUNT: Record<QualityTier, number> = { mobile: 60, desktop: 140, highEnd: 220 }

/**
 * Clear ground kept round a boulder, on top of its own size: from the middle of
 * the path, far enough that it never leans on a waymark, from the summit,
 * where the cairn and its spill stand, from the shelter's walls and the way
 * to its door, from the foot of a tree, from a wall, and from the middle of
 * the burn, which has stones of its own.
 */
const OFF_PATH    = 3
const OFF_SUMMIT  = 4
const OFF_SHELTER = 2
const OFF_TREE    = 0.8
const OFF_DYKE    = 1
const OFF_BURN    = 1.6
const OFF_YAIR    = 0.8

/**
 * The scree under every crag (`shared/crags.ts`): how many of its blocks lie
 * fallen below its face, a phone fewer; how big one is; how far down the
 * slope from the face line they lie, nearest to furthest; and how high the
 * rock may stand where a boulder lies, which is none: one on a crag would
 * be inside it.
 */
const SCREE: Record<QualityTier, number> = { mobile: 3, desktop: 5, highEnd: 7 }
const FALLEN                             = { size: [ 0.35, 1.15 ], out: [ 1.2, 5.5 ], bare: 0.3 } as const

/** A boulder whose foot is lower than this over the water stands in it, and the sea breaks round it. */
const STANDING = 0.25

/** Module-scope scratch, so placing an instance allocates nothing. */
const dummy = new THREE.Object3D()
const tint  = new THREE.Color()

/** Boulders along the shore and on the slopes: one instanced mesh. */
export function createRocks (world: World): Feature {
  let mesh: THREE.InstancedMesh | null = null

  return {
    name: 'rocks',

    build ({ scene, rng }) {
      const { ground, summit, path, wood, infield, burn } = world
      const built                                         = [ world.shelter, world.mill, world.yard, world.pier, world.peats, world.noost, world.kelp, world.catch ]

      const place = rng.fork('rocks:place')
      const shape = rng.fork('rocks:shape')

      // On the land as it was before the bay shelved (`ground.bare`): which
      // spots a boulder may have is asked candidate by candidate, so a
      // bottom that takes more of them would move every boulder after. Those
      // at the water's edge stand a little deeper in the strand's sand.
      const spots = scatterOnGround({
        ground: ground.bare,
        rng:    place,
        count:  COUNT[world.quality.tier],
        accept: spot => spot.height > ground.waterLevel - 0.4 && spot.slope < 0.5,
      })

      // A phone's boulders are the roughest cut: twenty facets, not eighty.
      const geometry = createStoneGeometry(shape.int(1, 1_000_000), world.quality.tier === 'mobile' ? 0 : 1)
      const material = createLitMaterial(world, { name: 'rock' })

      material.finish(stone(inWorld(world.quality.tier)))

      // Below each crag, what has come off its face: a stone's middle, size and the land under it, from its own stream.
      const fall  = rng.fork('rocks:scree')
      const scree = world.crags.crags.flatMap(crag => Array.from({ length: SCREE[world.quality.tier] }, () => {
        const along = fall.range(-0.5, 0.5) * crag.long
        const out   = fall.range(...FALLEN.out) * fall.range(0.6, 1)
        const x     = crag.x + crag.along[0] * along - crag.up[0] * out
        const z     = crag.z + crag.along[1] * along - crag.up[1] * out

        return { x, z, height: ground.bare.heightAt(x, z), size: fall.range(...FALLEN.size) }
      }))

      mesh = new THREE.InstancedMesh(geometry, material, spots.length + scree.length)
      mesh.name          = 'rocks'
      mesh.castShadow    = true
      mesh.receiveShadow = true

      // A phone's sea gives back the land the boulders lie on, not each of
      // them: its picture is a third the size, and shaken.
      if (world.quality.tier === 'mobile')
        keepOutOfMirror(mesh)

      let kept = 0

      // A boulder lying on the path was rolled off it long ago, one on the
      // summit went into the cairn, and one where the shelter or the mill
      // stands into its walls, or the pier's, or the yair's. No tree took root on one. The field was cleared into its
      // dyke, and a dyke goes round a boulder, not over it. None lies where the crags stand.
      const taken = (x: number, z: number, size: number): boolean => path.distanceTo(x, z) < size + OFF_PATH ||
        infield.inField(x, z) ||
        infield.distanceTo(x, z) < size + OFF_DYKE ||
        burn.distanceTo(x, z) < size + OFF_BURN ||
        Math.hypot(x - summit.x, z - summit.z) < size + OFF_SUMMIT ||
        built.some(place => Math.min(place.distanceTo(x, z), place.distanceToSpur(x, z)) < size + OFF_SHELTER) ||
        wood.distanceTo(x, z) < size + OFF_TREE ||
        world.yair.distanceTo(x, z) < size + OFF_YAIR ||
        world.crags.standsAt(x, z) > FALLEN.bare

      type SpotType = { x: number, z: number, height: number }

      const lay = (spot: SpotType, size: number, tall: number, wide: number): void => {
        mesh!.setMatrixAt(kept, dummy.matrix)
        mesh!.setColorAt(kept, tint)
        kept += 1

        // The flock grazes round it.
        world.clutter.lay(spot.x, spot.z, size * (1 + wide) / 2)

        // One that stands in the sea is one the sea breaks round.
        if (spot.height < ground.waterLevel + STANDING)
          world.wash.stand(spot.x, spot.z, waterline(dummy.position.y, size * (1 + wide) / 2, size * tall * SQUAT, ground.waterLevel), waterline(dummy.position.y, size * (1 + wide) / 2, size * tall * SQUAT, world.tide.low))
      }

      for (const spot of spots) {
        const size = place.range(0.5, 2.6)

        // Sunk a little, so a boulder on a slope does not hover on its high side.
        dummy.position.set(spot.x, spot.height - size * 0.18, spot.z)
        dummy.rotation.set(place.range(-0.3, 0.3), place.range(0, Math.PI * 2), place.range(-0.3, 0.3))

        const tall = place.range(0.7, 1.1)
        const wide = place.range(0.8, 1.2)

        dummy.scale.set(size, size * tall, size * wide)
        dummy.updateMatrix()
        tint.set(PALETTE.rock).offsetHSL(0, 0, place.range(-0.07, 0.07))

        // Left out after its draws are taken, so every other boulder stays where it was.
        if (!taken(spot.x, spot.z, size))
          lay(spot, size, tall, wide)
      }

      // The scree: flat blocks of the crag's own beds, lying as they fell, the stack's warmer grey.
      for (const stone of scree) {
        const tall = fall.range(0.4, 0.65)

        dummy.position.set(stone.x, stone.height - stone.size * tall * 0.2, stone.z)
        dummy.rotation.set(fall.range(-0.25, 0.25), fall.range(0, Math.PI * 2), fall.range(-0.25, 0.25))
        dummy.scale.set(stone.size * 1.2, stone.size * tall, stone.size)
        dummy.updateMatrix()
        tint.set(PALETTE.rock).offsetHSL(0.015, 0.05, fall.range(-0.04, 0.06))

        if (!taken(stone.x, stone.z, stone.size) && stone.height > ground.waterLevel)
          lay(stone, stone.size, tall, 1)
      }

      mesh.count = kept

      commitInstances(mesh)
      scene.add(mesh)
    },

    dispose () {
      disposeInstances(mesh)
      mesh = null
    },
  }
}

// perf: cheap — one draw call (two with its shadow pass), 80 triangles a rock
// and 20 on a phone, the crags' scree with them: some 1.6k on the mobile tier, 22k on desktop. Placed once; nothing per frame.
