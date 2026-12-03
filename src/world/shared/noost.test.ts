// src/world/shared/noost.test.ts
import { describe, expect, test } from 'bun:test'

import { createWorldTour } from '../../rig/route.ts'
import { tourDuration, tourPose } from '../../rig/tour.ts'
import { VIEWS, resolveView } from '../views.ts'
import type { Pose } from '../views.ts'
import { WORLD_SEED } from '../world.ts'
import { createBurn } from './burn.ts'
import { createGround } from './ground.ts'
import { createInfield } from './infield.ts'
import { BOD_DEEP, BOD_LONG, BOD_RIDGE, NOOST_RISE, SLIP, createNoost } from './noost.ts'
import { createPath, findSummit } from './path.ts'
import { createShelter } from './shelter.ts'
import { createWind } from './wind.ts'
import { createPier } from './pier.ts'
import { createYair } from './yair.ts'


describe('the böd and the noost', () => {
  const ground                                          = createGround({ seed: WORLD_SEED })
  const summit                                          = findSummit(ground)
  const path                                            = createPath(ground, summit)
  const shelter                                         = createShelter(ground, path)
  const infield                                         = createInfield(shelter)
  const burn                                            = createBurn(ground, path, [ infield.fold ])
  const yair                                            = createYair(ground, burn)
  const pier                                            = createPier(ground, path, createWind())
  const { bod, noost, way, distanceTo, distanceToSpur } = createNoost(ground)

  /** The corners of the böd and of the noost's lining, and the slip's foot. */
  const corners = [
    ...[ -1, 1 ].flatMap(across => [ -1, 1 ].map(along => bod.place(across * BOD_DEEP / 2, along * BOD_LONG / 2))),
    ...[ -1, 1 ].flatMap(across => [ 0, noost.length ].map(along => noost.place(along, across * (noost.half + 0.4)))),
    noost.place(-SLIP.reach, 0),
  ]

  test('is the same every time, and its frames are square', () => {
    expect(createNoost(ground).bod.floor).toBe(bod.floor)
    expect(createNoost(ground).way).toEqual(way)
    expect(Math.hypot(...bod.fall)).toBeCloseTo(1, 9)
    expect(bod.fall[0] * bod.along[0] + bod.fall[1] * bod.along[1]).toBeCloseTo(0, 9)
    expect(noost.up[0] * noost.aside[0] + noost.up[1] * noost.aside[1]).toBeCloseTo(0, 9)
  })

  test('stands off the path, the burn, the yair, the pier and the head-dyke', () => {
    for (const { x, z } of corners) {
      expect(path.distanceTo(x, z)).toBeGreaterThan(10)
      expect(burn.distanceTo(x, z)).toBeGreaterThan(3)
      expect(yair.distanceTo(x, z)).toBeGreaterThan(2)
      expect(pier.distanceTo(x, z)).toBeGreaterThan(10)
      expect(infield.distanceTo(x, z)).toBeGreaterThan(1.5)
    }
  })

  test('keeps its floor and the old boat over high water, and the slip runs down to it', () => {
    expect(bod.floor).toBeGreaterThan(ground.waterLevel + 1.5)
    expect(noost.mouth).toBeGreaterThan(ground.waterLevel + 0.3)
    expect(noost.floorAt(noost.length)).toBeCloseTo(noost.mouth + noost.length * NOOST_RISE, 9)

    // The bank stands over the noost's floor all the way up: it is dug in.
    for (let along = 0.5; along <= noost.length; along += 0.5) {
      const { x, z } = noost.place(along, 0)

      expect(ground.heightAt(x, z)).toBeGreaterThan(noost.floorAt(along))
    }

    const foot = noost.place(-SLIP.reach, 0)

    expect(ground.heightAt(foot.x, foot.z)).toBeLessThan(ground.waterLevel + 0.2)
  })

  test('is a place to keep off, and the way to it is a way', () => {
    expect(distanceTo(bod.x, bod.z)).toBe(0)
    expect(distanceTo(noost.x, noost.z)).toBe(0)
    expect(distanceTo(600, 600)).toBeGreaterThan(500)
    expect(distanceToSpur(way[0]!.x, way[0]!.z)).toBeLessThan(1e-9)

    const foot = noost.place(-SLIP.reach, 0)

    expect(distanceToSpur(foot.x, foot.z)).toBeLessThan(1e-9)
  })

  test('is clear of every postcard and of the tour, which never flies through the böd', () => {
    const cameras = VIEWS.map(view => resolveView(view, ground).position)

    for (const [ x, , z ] of cameras)
      expect(distanceTo(x, z)).toBeGreaterThan(4)

    const tour = createWorldTour(ground, path)
    const pose = { position: [ 0, 0, 0 ], target: [ 0, 0, 0 ]} as Pose

    for (let t = 0; t < tourDuration(tour); t += 0.1) {
      const [ x, y, z ] = tourPose(tour, t, pose).position

      if (y < bod.floor + BOD_RIDGE + 1)
        expect(distanceTo(x, z)).toBeGreaterThan(1.5)
    }
  })
})
