// src/world/features/spray/index.ts
import * as THREE from 'three'
import type { QualityTier } from 'threejs-scenes'

import { disposeInstances } from '../../shared/instances.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { PALETTE } from '../../shared/palette.ts'
import { createPuffGeometry, createSmokeMaterial } from '../../shared/smoke.ts'
import { findSites, sprayAt } from '../../shared/spray.ts'
import type { Puff, Site } from '../../shared/spray.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'

/** Stones that throw spray, and puffs to a burst. A phone has the biggest few, in fewer, coarser puffs. */
const SITES: Record<QualityTier, number> = { mobile: 8, desktop: 16, highEnd: 20 }
const PUFFS: Record<QualityTier, number> = { mobile: 14, desktop: 30, highEnd: 36 }

/** How far from its stone a puff can be, at most, for the sphere three culls by. */
const REACH = 6

/** What every puff is drawn with before its own colour: all of it. */
const PLAIN = new THREE.Color(1, 1, 1)

/** Module-scope scratch, so a step allocates nothing. */
const dummy      = new THREE.Object3D()
const puff: Puff = { x: 0, y: 0, z: 0, size: 0, turn: 0 }

/**
 * The spray: the swell coming in whole off open water and breaking on what
 * stands in it, the skerry's rocks, the pier's foot, the boulders out on the
 * strand. Every crest that reaches one throws white up its weather side and
 * the wind carries it over as it falls back (`shared/spray.ts`); some crests
 * only wash it. The sea's own white round it is the water's (`features/water`).
 *
 * One mesh of puffs, in the smoke's own material: spray is the foam's white
 * lit as smoke is, and costs no program of its own. Built after everything
 * that stands in the sea has said so (`world.wash`), before the sea.
 */
export function createSprayFeature (world: World): Feature {
  let mesh: THREE.InstancedMesh | null = null
  let sites: Site[]                    = []

  /** Every puff where it is at `time`. */
  const throwAt = (time: number): void => {
    if (!mesh)
      return

    const puffs = PUFFS[world.quality.tier]
    const ebb   = world.tide.high - world.tide.level.value

    sites.forEach((site, which) => {
      for (let each = 0; each < puffs; each += 1) {
        sprayAt(site, each, puffs, world.wind, time, ebb, world.tide.level.value, puff)

        dummy.position.set(puff.x, puff.y, puff.z)
        dummy.rotation.set(puff.turn, puff.turn * 0.7, 0)
        dummy.scale.set(puff.size * (0.75 + 0.5 * (each * 0.618 % 1)), puff.size * (0.6 + 0.5 * (each * 0.382 % 1)), puff.size * (0.75 + 0.5 * (each * 0.854 % 1)))
        dummy.updateMatrix()

        mesh!.setMatrixAt(which * puffs + each, dummy.matrix)
      }
    })

    mesh.instanceMatrix.needsUpdate = true
  }

  return {
    name: 'spray',

    build ({ scene, rng }) {
      const { ground, quality, wash, wind } = world
      const tier                            = quality.tier

      sites = findSites(wash.footings, (x, z) => ground.waterLevel - ground.heightAt(x, z), wind.direction, SITES[tier])

      if (sites.length === 0)
        return

      const count = sites.length * PUFFS[tier]

      mesh      = new THREE.InstancedMesh(createPuffGeometry(rng.fork('spray:puff').int(1, 1_000_000), tier), createSmokeMaterial(world, world.day.haze, PLAIN), count)
      mesh.name = 'spray'
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)

      const white = new THREE.Color(PALETTE.foam)

      for (let index = 0; index < count; index += 1)
        mesh.setColorAt(index, white)

      const middle = sites.reduce((sum, site) => sum.add(new THREE.Vector3(site.x, ground.waterLevel, site.z)), new THREE.Vector3()).divideScalar(sites.length)

      mesh.boundingSphere = new THREE.Sphere(middle, Math.max(...sites.map(site => middle.distanceTo(new THREE.Vector3(site.x, ground.waterLevel, site.z)))) + REACH)

      // It is white and brief, and the sea's own foam is under it: the
      // mirror would only give back a smudge.
      keepOutOfMirror(mesh)
      throwAt(0)
      scene.add(mesh)
    },

    update (_state, frame) {
      throwAt(frame.frame * STEP)
    },

    dispose () {
      disposeInstances(mesh)
      mesh  = null
      sites = []
    },
  }
}

// perf: cheap — one draw call, no shadow pass, not in the mirror: up to 16
// stones (5 on this island) of 30 puffs at 36 triangles, 5.4k triangles (14
// puffs and 2.5k on a phone). A step is a few hashes and a matrix a puff on the CPU, and one small
// buffer sent to the GPU.
