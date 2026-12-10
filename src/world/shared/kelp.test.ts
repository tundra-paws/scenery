// src/world/shared/kelp.test.ts
import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'

import { createWorldTour } from '../../rig/route.ts'
import { plumesOf } from '../features/kelp/smoke.ts'
import { tourDuration, tourPose } from '../../rig/tour.ts'
import { VIEWS, findView, resolveView } from '../views.ts'
import type { Pose } from '../views.ts'
import { WORLD_SEED } from '../world.ts'
import { createBurn } from './burn.ts'
import { DAY } from './daylight.ts'
import { createGround } from './ground.ts'
import { createInfield } from './infield.ts'
import { KILN_PIT, KILN_RADIUS, createKelp } from './kelp.ts'
import { createNoost } from './noost.ts'
import { createPath, findSummit } from './path.ts'
import { createShelter } from './shelter.ts'
import { createSmoke } from './smoke.ts'
import { createWind } from './wind.ts'
import { createYair } from './yair.ts'


describe('the kelp', () => {
  const ground  = createGround({ seed: WORLD_SEED })
  const summit  = findSummit(ground)
  const path    = createPath(ground, summit)
  const shelter = createShelter(ground, path)
  const infield = createInfield(shelter)
  const burn    = createBurn(ground, path, [ infield.fold ])
  const yair    = createYair(ground, burn)
  const noost   = createNoost(ground)
  const kelp    = createKelp(ground, noost)
  const wind    = createWind()

  /** The kelp's smoke as the feature makes it, the same fires and the same land under it (`features/kelp`). */
  const smoke = createSmoke({
    tier:     'desktop',
    seed:     7,
    wind,
    from:     plumesOf(kelp),
    material: new THREE.MeshBasicMaterial(),
    floor:    (x, z) => ground.heightAt(x, z),
  })

  /** Every puff of it at `time`, where it is and how big. */
  function puffs (time: number): { at: THREE.Vector3, size: number }[] {
    const matrix = new THREE.Matrix4()

    smoke.drift(time)

    return Array.from({ length: smoke.mesh.count }, (_, puff) => {
      smoke.mesh.getMatrixAt(puff, matrix)

      return { at: new THREE.Vector3().setFromMatrixPosition(matrix), size: matrix.getMaxScaleOnAxis() }
    })
  }

  test('is the same every time', () => {
    const again = createKelp(ground, noost)

    expect(again.kilns).toEqual(kelp.kilns)
    expect(again.stances).toEqual(kelp.stances)
    expect(again.way).toEqual(kelp.way)
  })

  test('burns at the top of the beach, its pits dry at high water, two burning and one laid', () => {
    for (const kiln of kelp.kilns) {
      expect(kiln.floor - KILN_PIT).toBeGreaterThan(ground.waterLevel + 0.3)
      expect(kiln.floor).toBeLessThan(ground.waterLevel + 1.2)
      expect(Math.hypot(...kiln.fall)).toBeCloseTo(1, 9)

      // Level enough to dig: the beach does not fall away across the ring.
      for (const angle of [ 0, 1, 2, 3, 4, 5 ])
        expect(Math.abs(ground.heightAt(kiln.x + Math.cos(angle) * KILN_RADIUS, kiln.z + Math.sin(angle) * KILN_RADIUS) - kiln.floor)).toBeLessThan(0.5)
    }

    expect(kelp.kilns.filter(kiln => kiln.burning)).toHaveLength(2)
  })

  test('keeps off the böd, the noost, the path, the burn and the yair, and its way runs from the böd', () => {
    const places = [ ...kelp.kilns, ...kelp.stooks, ...kelp.heaps, ...kelp.stances.flatMap(each => [ each.from, each.to ]) ]

    for (const { x, z } of places) {
      expect(noost.distanceTo(x, z)).toBeGreaterThan(6)
      expect(noost.distanceToSpur(x, z)).toBeGreaterThan(6)
      expect(path.distanceTo(x, z)).toBeGreaterThan(20)
      expect(burn.distanceTo(x, z)).toBeGreaterThan(20)
      expect(yair.distanceTo(x, z)).toBeGreaterThan(20)
    }

    // Nothing stands on the way, and the way is over the water all along.
    for (const { x, z } of [ ...kelp.kilns, ...kelp.stooks, ...kelp.heaps ])
      expect(kelp.distanceToSpur(x, z)).toBeGreaterThan(0.6)

    for (const { x, z } of kelp.way)
      expect(ground.heightAt(x, z)).toBeGreaterThan(ground.waterLevel + 0.5)

    expect(noost.distanceTo(kelp.way[0]!.x, kelp.way[0]!.z)).toBeLessThan(1.5)
  })

  test('is clear of every postcard and of the tour, which never flies into its smoke', () => {
    const cameras = VIEWS.map(view => resolveView(view, ground).position)

    for (const [ x, , z ] of cameras)
      expect(kelp.distanceTo(x, z)).toBeGreaterThan(6)

    const tour = createWorldTour(ground, path)
    const pose = { position: [ 0, 0, 0 ], target: [ 0, 0, 0 ]} as Pose

    for (let t = 0; t < tourDuration(tour); t += 0.25) {
      const [ x, y, z ] = tourPose(tour, t, pose).position
      const eye         = new THREE.Vector3(x, y, z)

      expect(kelp.distanceTo(x, z)).toBeGreaterThan(2)

      if (Math.hypot(x - kelp.kilns[1]!.x, z - kelp.kilns[1]!.z) < 60)
        for (const { at, size } of puffs(t))
          expect(at.distanceTo(eye)).toBeGreaterThan(size)
    }
  })

  test('lies up the brae and never over its shoulder, under the summit postcard', () => {
    const pose   = resolveView(findView('summit')!, ground)
    const camera = new THREE.PerspectiveCamera(55, 16 / 10, 0.5, 3000)

    camera.position.set(...pose.position)
    camera.lookAt(...pose.target)
    camera.updateMatrixWorld()

    for (let time = 0; time < DAY; time += 2.5)
      for (const { at, size } of puffs(time)) {
        // Over the land, never in it (its size is its longest axis).
        expect(at.y).toBeGreaterThan(ground.heightAt(at.x, at.z) + size * 0.2 - 1e-3)

        // What the summit's postcard shows of it is the tips, specks far off, not a lump under it.
        const seen = at.clone().project(camera)

        if (time === 10 && Math.abs(seen.x) < 1 && Math.abs(seen.y) < 1 && seen.z < 1)
          expect(size / at.distanceTo(camera.position)).toBeLessThan(0.02)
      }
  })
})
