// src/world/shared/yair-gulls.test.ts
import { describe, expect, test } from 'bun:test'

import { createWorldTour } from '../../rig/route.ts'
import { tourDuration, tourPose } from '../../rig/tour.ts'
import type { Pose } from '../views.ts'
import { WORLD_SEED } from '../world.ts'
import { createBurn } from './burn.ts'
import { elevationAt } from './daylight.ts'
import { createGround } from './ground.ts'
import type { Glide } from './gulls.ts'
import { createInfield } from './infield.ts'
import { createPath, findSummit } from './path.ts'
import { createShelter } from './shelter.ts'
import { createWind } from './wind.ts'
import { createYairGulls } from './yair-gulls.ts'
import { HALF_WALL, createYair } from './yair.ts'


function blank (): Glide {
  return { x: 0, y: 0, z: 0, yaw: 0, bank: 0, pitch: 0, spread: 0 }
}

describe('the gulls at the yair', () => {
  const ground = createGround({ seed: WORLD_SEED })
  const path   = createPath(ground, findSummit(ground))
  const wind   = createWind()
  const yair   = createYair(ground, createBurn(ground, path, [ createInfield(createShelter(ground, path)).fold ]))
  const gulls  = createYairGulls(yair, wind.direction, WORLD_SEED, 'desktop')

  const sitters = gulls.birds.filter(gull => gull.roost > 45)
  const fliers  = gulls.birds.filter(gull => gull.roost <= 45)

  test('are the same birds from the same seed, fewer on a phone: some that sit and more that fly', () => {
    expect(createYairGulls(yair, wind.direction, WORLD_SEED, 'desktop').birds).toEqual(gulls.birds)
    expect(createYairGulls(yair, wind.direction, WORLD_SEED, 'mobile').birds.length).toBeLessThan(gulls.birds.length)
    expect(sitters.length).toBeGreaterThan(1)
    expect(fliers.length).toBeGreaterThan(sitters.length)
  })

  test('sit on the heads of the stakes, each on its own, all day and all night', () => {
    const held = blank()

    for (const elevation of [ -20, 0, 10, 40 ])
      sitters.forEach((gull, index) => {
        gulls.at(gull, 77, elevation, held)

        const stake = yair.stakes.find(stake => Math.hypot(stake.x - held.x, stake.z - held.z) < 1e-6)

        expect(stake).toBeDefined()
        expect(held.y - stake!.top).toBeGreaterThan(0.1)
        expect(held.y - stake!.top).toBeLessThan(0.3)
        expect(held.spread).toBe(0)

        for (const other of sitters.slice(0, index))
          expect(Math.hypot(other.perch[0] - gull.perch[0], other.perch[2] - gull.perch[2])).toBeGreaterThan(1)
      })
  })

  test('go round low over the strand within the wall while it is day', () => {
    const held = blank()

    for (const gull of fliers)
      for (let time = 0; time < 60; time += 0.5) {
        gulls.at(gull, time, 20, held)

        expect(held.spread).toBe(1)
        expect(yair.holds(held.x, held.z) || yair.distanceTo(held.x, held.z) < 1.5).toBe(true)
        expect(held.y).toBeGreaterThan(yair.crest + 2.4)
        expect(held.y).toBeLessThan(yair.crest + 8.5)
      }
  })

  test('are down on the wall\'s top by dark, clear of the fence and of each other', () => {
    const held = blank()

    fliers.forEach((gull, index) => {
      gulls.at(gull, 120, -10, held)

      expect(yair.distanceTo(held.x, held.z)).toBeLessThan(HALF_WALL)
      expect(held.y - yair.crest).toBeGreaterThan(0.1)
      expect(held.y - yair.crest).toBeLessThan(0.4)
      expect(held.spread).toBe(0)

      for (const stake of yair.stakes)
        expect(Math.hypot(stake.x - held.x, stake.z - held.z)).toBeGreaterThan(0.5)

      for (const other of fliers.slice(0, index))
        expect(Math.hypot(other.perch[0] - gull.perch[0], other.perch[2] - gull.perch[2])).toBeGreaterThan(0.6)
    })
  })

  test('keep out of the camera\'s way all the first day, on every tier', () => {
    const tour       = createWorldTour(ground, path)
    const pose: Pose = { position: [ 0, 0, 0 ], target: [ 0, 0, 0 ]}
    const held       = blank()

    for (const tier of [ 'mobile', 'desktop', 'highEnd' ] as const) {
      const flock = createYairGulls(yair, wind.direction, WORLD_SEED, tier)

      for (let t = 0; t < tourDuration(tour); t += 0.05) {
        const [ x, y, z ] = tourPose(tour, t, pose).position
        const elevation   = elevationAt(t)

        // Nothing to ask while the camera is nowhere near the bay.
        if (yair.distanceTo(x, z) > 30)
          continue

        for (const gull of flock.birds) {
          flock.at(gull, t, elevation, held)

          expect(Math.hypot(held.x - x, held.y - y, held.z - z)).toBeGreaterThan(3)
        }
      }
    }
  })
})
