// src/world/features/spray/index.ts
import * as THREE from 'three'
import type { QualityTier } from 'threejs-scenes'

import { coverFor } from '../../shared/floes.ts'
import { disposeInstances } from '../../shared/instances.ts'
import { keepOutOfMirror } from '../../shared/mirror.ts'
import { PALETTE } from '../../shared/palette.ts'
import { createPuffGeometry, createSmokeMaterial } from '../../shared/smoke.ts'
import { findSites, puffsFor, sprayAt } from '../../shared/spray.ts'
import type { Puff, Site } from '../../shared/spray.ts'
import { surgeAt, surgeReach } from '../../shared/surge.ts'
import { STEP } from '../../world.ts'
import type { Feature, World } from '../../world.ts'

/** Stones that throw spray, puffs to a stone's burst, and to the door's surge. A phone has the biggest few, in fewer, coarser puffs. */
const SITES: Record<QualityTier, number> = { mobile: 8, desktop: 16, highEnd: 20 }
const PUFFS: Record<QualityTier, number> = { mobile: 14, desktop: 30, highEnd: 36 }
const SURGE: Record<QualityTier, number> = { mobile: 16, desktop: 36, highEnd: 44 }

/** Through the door under the pack (`shared/floes.ts`): slush squeezed through the hole and heaved out of its lee, not a sea bursting; how much lower it goes, and how much smaller it is. */
const SURGE_LOWERS  = 0.6
const SURGE_SHRINKS = 0.4

/** How far from its stone a puff can be, at most, for each heft, for the sphere three culls by. */
const REACH = 6

/** What every puff is drawn with before its own colour: all of it. */
const PLAIN = new THREE.Color(1, 1, 1)

/** Module-scope scratch, so a step allocates nothing. */
const dummy      = new THREE.Object3D()
const puff: Puff = { x: 0, y: 0, z: 0, size: 0, turn: 0 }

/** A run of the mesh's puffs: which site's, and where they start. */
interface Run {
  site:  Site
  first: number
  count: number
}

/** Put one puff where `puff` says, a little out of round by its own index. */
function place (mesh: THREE.InstancedMesh, index: number, each: number): void {
  dummy.position.set(puff.x, puff.y, puff.z)
  dummy.rotation.set(puff.turn, puff.turn * 0.7, 0)
  dummy.scale.set(puff.size * (0.75 + 0.5 * (each * 0.618 % 1)), puff.size * (0.6 + 0.5 * (each * 0.382 % 1)), puff.size * (0.75 + 0.5 * (each * 0.854 % 1)))
  dummy.updateMatrix()
  mesh.setMatrixAt(index, dummy.matrix)
}

/**
 * The spray: the swell coming in whole off open water and breaking on what
 * stands in it, the stack and the door, the skerry's rocks, the pier's
 * foot, the boulders out on the strand. Every crest that reaches one throws
 * white up its weather side and the wind carries it over as it falls back
 * (`shared/spray.ts`); some crests only wash it. A rock takes a sea to its
 * size: the stack throws a column half its height up its face, which hangs,
 * falls back as a curtain, and smokes off as spume. And every crest runs
 * through the door's hole, heaps white under the arch and bursts out of its
 * lee (`shared/surge.ts`). Where the bay is packed with ice (`shared/floes.ts`)
 * the plates take the break out of it: most crests only heave them, and
 * what is thrown is slush, low at the rock's foot; what went higher before
 * the pack set is ice on the rock now (`FrostNodes.glaze`). The sea's own white round it is the water's
 * (`features/water`).
 *
 * One mesh of puffs, in the smoke's own material: spray is the foam's white
 * lit as smoke is, and costs no program of its own. Built after everything
 * that stands in the sea has said so (`world.wash`), before the sea.
 */
export function createSprayFeature (world: World): Feature {
  let mesh: THREE.InstancedMesh | null = null
  let runs: Run[]                      = []
  let surge                            = 0
  let holePacked                       = 0

  /** Every puff where it is at `time`. */
  const throwAt = (time: number): void => {
    if (!mesh)
      return

    const level = world.tide.level.value
    const ebb   = world.tide.high - level

    for (const { site, first, count } of runs)
      for (let each = 0; each < count; each += 1) {
        sprayAt(site, each, count, world.wind, time, ebb, level, puff)
        place(mesh, first + each, each)
      }

    const first = mesh.count - surge

    for (let each = 0; each < surge; each += 1) {
      surgeAt(world.stack.hole, world.wind.direction, each, surge, time, ebb, level, puff)
      puff.y    = level + (puff.y - level) * (1 - SURGE_LOWERS * holePacked)
      puff.size *= 1 - SURGE_SHRINKS * holePacked
      place(mesh, first + each, each)
    }

    mesh.instanceMatrix.needsUpdate = true
  }

  return {
    name: 'spray',

    build ({ scene, rng }) {
      const { ground, quality, stack, wash, wind } = world
      const tier                                   = quality.tier
      const depth                                  = (x: number, z: number): number => ground.waterLevel - ground.heightAt(x, z)
      const sites                                  = findSites(wash.footings, depth, wind.direction, SITES[tier]).map(site => ({ ...site, packed: coverFor(depth(site.x, site.z), 0) }))

      holePacked = coverFor(depth(stack.hole.x, stack.hole.z), 0)

      let first = 0

      runs = sites.map(site => {
        const count = puffsFor(site, PUFFS[tier])
        const run   = { site, first, count }

        first += count

        return run
      })
      surge = SURGE[tier]

      const count = first + surge

      mesh      = new THREE.InstancedMesh(createPuffGeometry(rng.fork('spray:puff').int(1, 1_000_000), tier), createSmokeMaterial(world, world.day.haze, PLAIN), count)
      mesh.name = 'spray'
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)

      const white = new THREE.Color(PALETTE.foam)

      for (let index = 0; index < count; index += 1)
        mesh.setColorAt(index, white)

      // The puffs move every step, so the sphere three culls by is given
      // once, round every stone and the hole, as far as a burst can reach.
      const spots  = [ ...sites.map(site => ({ at: new THREE.Vector3(site.x, ground.waterLevel, site.z), reach: REACH * site.heft })), { at: new THREE.Vector3(stack.hole.x, ground.waterLevel, stack.hole.z), reach: surgeReach(stack.hole) }]
      const middle = spots.reduce((sum, spot) => sum.add(spot.at), new THREE.Vector3()).divideScalar(spots.length)

      mesh.boundingSphere = new THREE.Sphere(middle, Math.max(...spots.map(spot => middle.distanceTo(spot.at) + spot.reach)))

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
      runs       = []
      surge      = 0
      holePacked = 0
    },
  }
}

// perf: cheap — one draw call, no shadow pass, not in the mirror: up to 16
// stones of 30 puffs a stone's heft (the stack's 76), and the door's surge
// of 36, at 36 triangles a puff: some 15k triangles on this island (a
// quarter on a phone, at 20 a puff). A step is a few hashes and a matrix a puff on the CPU, and one
// small buffer sent to the GPU.
