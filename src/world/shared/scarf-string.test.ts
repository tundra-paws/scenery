// src/world/shared/scarf-string.test.ts
import { describe, expect, test } from 'bun:test'

import { LENGTH, MAST } from '../features/boat/hull.ts'
import { findMooring } from '../features/boat/mooring.ts'
import { createVoyage } from '../features/boat/voyage.ts'
import type { Sailing } from '../features/boat/voyage.ts'
import { COURSE, TOWER } from '../features/pier/plan.ts'
import { createWorldTour } from '../../rig/route.ts'
import { tourDuration, tourPose } from '../../rig/tour.ts'
import { VIEWS, resolveView } from '../views.ts'
import type { Pose } from '../views.ts'
import { WORLD_SEED } from '../world.ts'
import { DAY, elevationAt } from './daylight.ts'
import { createGround } from './ground.ts'
import { createPath } from './path.ts'
import { createPier } from './pier.ts'
import { createScarfString } from './scarf-string.ts'
import type { Skim } from './scarf-string.ts'
import { createSkerry } from './skerry.ts'
import { createWind } from './wind.ts'


describe('the string of scarfs', () => {
  const ground     = createGround({ seed: WORLD_SEED })
  const string     = createScarfString(ground.waterLevel, 'desktop')
  const held: Skim = { x: 0, y: 0, z: 0, yaw: 0, shown: 0 }

  test('is the same string every time, with fewer birds on a phone', () => {
    const phone = createScarfString(ground.waterLevel, 'mobile')

    expect(createScarfString(ground.waterLevel, 'desktop').birds).toEqual(string.birds)
    expect(phone.birds.length).toBeGreaterThanOrEqual(5)
    expect(phone.birds.length).toBeLessThan(string.birds.length)
  })

  test('goes over by day, and never by night', () => {
    let over = 0

    for (let time = 0; time < DAY; time += 0.5) {
      const shown = string.at(string.birds[0]!, time, elevationAt(time), held).shown

      if (elevationAt(time) < 0)
        expect(shown).toBe(0)

      over += shown > 0.99 ? 0.5 : 0
    }

    expect(over).toBeGreaterThan(60)
  })

  test('is coming in from far out in the east at second ten', () => {
    for (const bird of string.birds)
      expect(string.at(bird, 10, elevationAt(10), held).x).toBeGreaterThan(110)
  })

  test('keeps over the water, off the skerry, the light\'s tower and the boat', () => {
    const skerry        = createSkerry(ground, WORLD_SEED, 'desktop')
    const pier          = createPier(ground, createPath(ground), createWind())
    const back          = TOWER.back / pier.jetty.length
    const tower         = { x: pier.jetty.head.x + (pier.jetty.root.x - pier.jetty.head.x) * back, z: pier.jetty.head.z + (pier.jetty.root.z - pier.jetty.head.z) * back }
    const wind          = createWind()
    const voyage        = createVoyage(findMooring(ground, createPath(ground), wind), wind)
    const boat: Sailing = { x: 0, z: 0, heave: 0, yaw: 0, pitch: 0, roll: 0, way: 0, set: 0, swing: 0, weighed: false }

    for (let time = 0; time < DAY; time += 0.25) {
      voyage.at(time, boat)

      for (const bird of string.birds) {
        if (string.at(bird, time, 20, held).shown === 0)
          continue

        expect(ground.heightAt(held.x, held.z)).toBeLessThan(held.y - 0.6)
        expect(skerry.distanceTo(held.x, held.z)).toBeGreaterThan(2)
        expect(Math.hypot(held.x - tower.x, held.z - tower.z)).toBeGreaterThan(TOWER.foot + 2)
        expect(held.y).toBeLessThan(pier.jetty.deck + TOWER.courses * COURSE)

        if (held.y < MAST.top + 1)
          expect(Math.hypot(held.x - boat.x, held.z - boat.z)).toBeGreaterThan(LENGTH / 2 + 1.2)
      }
    }
  })

  test('keeps clear of everywhere the tour takes the camera', () => {
    const tour       = createWorldTour(ground, createPath(ground))
    const pose: Pose = { position: [ 0, 0, 0 ], target: [ 0, 0, 0 ]}

    for (let time = 0; time < tourDuration(tour); time += 0.25) {
      const [ cx, cy, cz ] = tourPose(tour, time, pose).position
      const elevation      = elevationAt(time)

      for (const bird of string.birds)
        if (string.at(bird, time, elevation, held).shown > 0)
          expect(Math.hypot(held.x - cx, held.y - cy, held.z - cz)).toBeGreaterThan(4.5)
    }
  })

  test('is in no postcard close enough to fill it, at second ten when they are taken', () => {
    for (const view of VIEWS) {
      const { position } = resolveView(view, ground)

      for (const bird of string.birds)
        if (string.at(bird, 10, elevationAt(10), held).shown > 0)
          expect(Math.hypot(held.x - position[0], held.y - position[1], held.z - position[2])).toBeGreaterThan(6)
    }
  })

  test('fly in a line: no bird overtakes another, nor flies into it', () => {
    for (let time = 0; time < DAY; time += 3.1) {
      const places = string.birds.map(bird => ({ ...string.at(bird, time, 20, held) }))

      places.forEach((place, index) => {
        for (const other of places.slice(index + 1))
          if (place.shown > 0 && other.shown > 0)
            expect(Math.hypot(place.x - other.x, place.z - other.z)).toBeGreaterThan(0.8)
      })
    }
  })
})
