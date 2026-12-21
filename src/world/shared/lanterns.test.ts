// src/world/shared/lanterns.test.ts
import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'
import { getQualitySettings } from 'threejs-scenes/core'

import { createWorldTour } from '../../rig/route.ts'
import { tourDuration, tourPose } from '../../rig/tour.ts'
import { VIEWS, findView, resolveView } from '../views.ts'
import type { Pose } from '../views.ts'
import { WORLD_SEED, createWorld } from '../world.ts'
import { DAY, elevationAt } from './daylight.ts'
import { HEARTH, LANTERN, alight, createLanterns, litAt } from './lanterns.ts'
import { RING } from './ring.ts'
import { clearOf } from './solid.ts'

/** How near a lantern a postcard may stand, and how near the tour may pass one unless it is this far over its top. */
const STAND = 1.5
const PASS  = 1
const OVER  = 1.2

/** How far the tour keeps from the fire unless it is this far over the land there, and how broad and how long the way its smoke goes is. */
const FIRE_CLEAR = 4
const FIRE_OVER  = 7
const REEK       = { half: 3, long: 16 } as const


describe('the lanterns on the longest night', () => {
  const world                                  = createWorld({ seed: WORLD_SEED, quality: getQualitySettings('desktop') })
  const { ground, path, ring, burn, lanterns } = world
  const { lights, fire }                       = lanterns

  test('are the same every time', () => {
    const again = createWorld({ seed: WORLD_SEED, quality: getQualitySettings('mobile') }).lanterns

    expect(again.lights).toEqual(lights)
    expect(again.fire).toEqual(fire)
    expect(createLanterns(ground, path, () => Infinity).lights.length).toBeGreaterThanOrEqual(lights.length)
  })

  test('are a chain up the path from the landing to the cairn, and two at the ring\'s way in', () => {
    const chain = lights.slice(0, -2)

    expect(chain.length).toBeGreaterThanOrEqual(13)
    expect(lights.map(light => light.order)).toEqual(lights.map((_, index) => index))
    expect(Math.hypot(chain[0]!.x - path.landing.x, chain[0]!.z - path.landing.z)).toBeLessThan(12)
    expect(Math.hypot(chain.at(-1)!.x - world.summit.x, chain.at(-1)!.z - world.summit.z)).toBeLessThan(14)

    // No dark stretch: from each the next is in sight, and none crowds another.
    for (let index = 1; index < chain.length; index += 1)
      expect(Math.hypot(chain[index]!.x - chain[index - 1]!.x, chain[index]!.z - chain[index - 1]!.z)).toBeLessThan(13)

    for (const light of lights)
      for (const other of lights)
        if (other !== light)
          expect(Math.hypot(light.x - other.x, light.z - other.z)).toBeGreaterThan(2.5)

    for (const light of lights.slice(-2))
      expect(Math.abs(Math.hypot(light.x - RING.x, light.z - RING.z) - RING.radius)).toBeLessThan(0.01)
  })

  test('stand on dry land beside the path, clear of everything built and of the burn', () => {
    for (const light of lights) {
      expect(light.foot).toBeCloseTo(ground.heightAt(light.x, light.z), 6)
      expect(light.foot).toBeGreaterThan(ground.waterLevel + 0.5)
      expect(path.distanceTo(light.x, light.z)).toBeGreaterThan(1.9)
      expect(path.distanceTo(light.x, light.z)).toBeLessThan(3)
      expect(clearOf(world.solids, light.x, light.z)).toBeGreaterThan(0.6)
      expect(ring.distanceTo(light.x, light.z)).toBeGreaterThan(1.2)
      expect(burn.distanceTo(light.x, light.z)).toBeGreaterThan(2)
    }
  })

  test('are lit one by one before the light goes, all of them by second ten, and put out from the top down after sunrise', () => {
    const count = lights.length

    expect(litAt(10, count)).toBe(count)
    expect(alight(litAt(10, count))).toBe(count)

    // Through the whole night, every one.
    for (let time = 5; time < DAY; time += 1)
      if (elevationAt(time) < 2)
        expect(litAt(time, count)).toBe(count)

    // By the middle of the morning none, and none till the afternoon is far gone.
    for (let time = 0; time < DAY; time += 1)
      if (elevationAt(time) > 24)
        expect(alight(litAt(time, count))).toBe(0)

    // Lit going up: the count only grows from the first to second ten.
    let last = 0

    for (let time = DAY - 30; time <= DAY + 10; time += 0.25) {
      const now = litAt(time, count)

      expect(now).toBeGreaterThanOrEqual(last)
      last = now
    }

    expect(last).toBe(count)

    // And the sun is up when the first is put out.
    const first = Array.from({ length: Math.ceil(DAY) }, (_, time) => time).find(time => time > 100 && litAt(time, count) < count)!

    expect(elevationAt(first)).toBeGreaterThan(0)
  })

  test('keep their numbers as the day goes round', () => {
    lanterns.step(10, 0)
    expect(lanterns.lit.value).toBe(lights.length)
    expect(lanterns.glow.value).toBeGreaterThan(0)

    lanterns.step(DAY * 0.7, 0)
    expect(lanterns.lit.value).toBe(0)

    lanterns.step(DAY + 10, 0)
    expect(lanterns.lit.value).toBe(lights.length)
  })

  test('no postcard stands on one, and the tour passes none closer than its own width', () => {
    for (const view of VIEWS)
      for (const light of lights)
        expect(Math.hypot(view.at[0] - light.x, view.at[1] - light.z)).toBeGreaterThan(STAND)

    const tour       = createWorldTour(ground, path)
    const pose: Pose = { position: [ 0, 0, 0 ], target: [ 0, 0, 0 ]}

    for (let time = 0; time < tourDuration(tour); time += 0.1) {
      const [ x, y, z ] = tourPose(tour, time, pose).position

      for (const light of lights)
        if (y < light.foot + LANTERN.tall + OVER)
          expect(Math.hypot(x - light.x, z - light.z)).toBeGreaterThan(PASS)
    }
  })

  test('the fire is laid in the ring, clear of its stones, on level ground', () => {
    expect(Math.hypot(fire.x - RING.x, fire.z - RING.z)).toBeLessThan(RING.radius - HEARTH * 2)
    expect(ring.distanceTo(fire.x, fire.z)).toBeGreaterThan(3)
    expect(ground.slopeAt(fire.x, fire.z)).toBeLessThan(0.12)

    for (const light of lights)
      expect(Math.hypot(light.x - fire.x, light.z - fire.z)).toBeGreaterThan(5)
  })

  test('the tour flies neither through the fire nor through the way its smoke goes', () => {
    const tour       = createWorldTour(ground, path)
    const pose: Pose = { position: [ 0, 0, 0 ], target: [ 0, 0, 0 ]}
    const [ wx, wz ] = world.wind.direction

    for (const view of VIEWS)
      expect(Math.hypot(view.at[0] - fire.x, view.at[1] - fire.z)).toBeGreaterThan(FIRE_CLEAR)

    for (let time = 0; time < tourDuration(tour); time += 0.1) {
      const [ x, y, z ] = tourPose(tour, time, pose).position
      const along       = (x - fire.x) * wx + (z - fire.z) * wz
      const aside       = Math.abs((z - fire.z) * wx - (x - fire.x) * wz)

      if (y < fire.foot + FIRE_OVER)
        expect(Math.hypot(x - fire.x, z - fire.z)).toBeGreaterThan(FIRE_CLEAR)

      // Downwind of it the smoke stands in the air a long way: nobody flies up that street.
      if (along > 0 && along < REEK.long && y < fire.foot + 30)
        expect(aside).toBeGreaterThan(REEK.half)
    }
  })

  test('`hero` sees the fire\'s flames over the brow of the shoulder', () => {
    const { position } = resolveView(findView('hero')!, ground)
    const eye          = new THREE.Vector3(...position)
    const flame        = new THREE.Vector3(fire.x, fire.foot + 2.4, fire.z)
    const along        = new THREE.Vector3()

    for (let part = 0.02; part < 0.99; part += 0.005) {
      along.lerpVectors(eye, flame, part)
      expect(ground.heightAt(along.x, along.z)).toBeLessThan(along.y)
    }
  })
})
