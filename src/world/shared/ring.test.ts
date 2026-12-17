// src/world/shared/ring.test.ts
import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'
import { getQualitySettings } from 'threejs-scenes/core'

import { createWorldTour } from '../../rig/route.ts'
import { tourDuration, tourPose } from '../../rig/tour.ts'
import { VIEWS, findView, resolveView } from '../views.ts'
import type { Pose } from '../views.ts'
import { WORLD_SEED, createWorld } from '../world.ts'
import { sunAt } from './daylight.ts'
import { RING, WAYS_IN, createRing } from './ring.ts'

/**
 * How near the middle of a stone a postcard may stand; how far past a
 * stone's own half-breadth the tour keeps, unless it is over its top by
 * `OVER`. The walk up the path goes between the avenue's pairs.
 */
const CLEAR  = 2.2
const MARGIN = 0.6
const OVER   = 1


describe('the ring of stones', () => {
  const world                                     = createWorld({ seed: WORLD_SEED, quality: getQualitySettings('desktop') })
  const { ground, path, peats, burn, mill, ring } = world

  test('is the same every time', () => {
    expect(createRing(ground, WORLD_SEED, path).stones).toEqual(ring.stones)
  })

  test('is a ring of nine and an avenue of five pairs, the tallest across from the path', () => {
    const round   = ring.stones.slice(0, 9)
    const tallest = round.reduce((best, stone) => stone.tall > best.tall ? stone : best)
    const facing  = Math.atan2(tallest.z - RING.z, tallest.x - RING.x)

    expect(ring.stones).toHaveLength(19)
    expect(Math.cos(facing - WAYS_IN[0].at)).toBeLessThan(-0.3)

    for (const stone of round)
      expect(Math.abs(Math.hypot(stone.x - RING.x, stone.z - RING.z) - RING.radius)).toBeLessThan(0.3)
  })

  test('stands clear of the path, the peat banks, the burn and the mill\'s way', () => {
    for (const stone of ring.stones) {
      expect(path.distanceTo(stone.x, stone.z)).toBeGreaterThan(1.8)
      expect(peats.distanceTo(stone.x, stone.z)).toBeGreaterThan(1.5)
      expect(mill.distanceToSpur(stone.x, stone.z)).toBeGreaterThan(2)

      for (const reach of burn.reaches)
        expect(Math.hypot(reach.x - stone.x, reach.z - stone.z)).toBeGreaterThan(4)
    }
  })

  test('its way in from the west looks where the sun is as the visit opens', () => {
    const sun = sunAt(10, new THREE.Vector3())

    expect(Math.cos(Math.atan2(sun.z, sun.x) - WAYS_IN[2].at)).toBeGreaterThan(0.98)
  })

  test('no postcard stands in a stone, and the tour goes through the ways in and up the avenue, not the stones', () => {
    for (const view of VIEWS) {
      const [ x, , z ] = resolveView(view, ground).position

      expect(ring.distanceTo(x, z)).toBeGreaterThan(CLEAR)
    }

    const tour = createWorldTour(ground, path)
    const pose = { position: [ 0, 0, 0 ], target: [ 0, 0, 0 ]} as Pose

    for (let time = 0; time < tourDuration(tour); time += 0.05) {
      const [ x, y, z ] = tourPose(tour, time, pose).position

      for (const stone of ring.stones)
        if (Math.hypot(x - stone.x, z - stone.z) < stone.broad / 2 + MARGIN)
          expect(y).toBeGreaterThan(stone.foot + stone.tall + OVER)
    }
  })

  test('stands on the snow\'s skyline right of the cairn in `hero`, most of it in sight', () => {
    const pose   = resolveView(findView('hero')!, ground)
    const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.5, 3000)
    const eye    = new THREE.Vector3(...pose.position)
    const cairn  = new THREE.Vector3(world.summit.x, ground.heightAt(world.summit.x, world.summit.z), world.summit.z)

    camera.position.copy(eye)
    camera.lookAt(...pose.target)
    camera.updateMatrixWorld()

    const left = cairn.clone().project(camera).x

    // A stone is seen when the sight line to its top half clears the land.
    const seen = ring.stones.filter(stone => {
      const top = new THREE.Vector3(stone.x, stone.foot + stone.tall * 0.75, stone.z)

      for (let along = 0.02; along < 0.98; along += 0.01) {
        const at = top.clone().lerp(eye, along)

        if (ground.heightAt(at.x, at.z) > at.y)
          return false
      }

      const shown = top.project(camera)

      return shown.x > left && shown.x < 0.6 && Math.abs(shown.y) < 1
    })

    expect(seen.length).toBeGreaterThan(14)
  })
})
