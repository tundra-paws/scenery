// src/world/shared/lanterns.test.ts
import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'
import { getQualitySettings } from 'threejs-scenes/core'

import { createWorldTour } from '../../rig/route.ts'
import { tourDuration, tourPose } from '../../rig/tour.ts'
import { TOWER } from '../features/pier/plan.ts'
import { placeTower } from '../features/pier/tower.ts'
import { VIEWS, findView, resolveView } from '../views.ts'
import type { Pose } from '../views.ts'
import { WORLD_SEED, createWorld } from '../world.ts'
import { DAY, elevationAt } from './daylight.ts'
import { distanceToSpan } from './path.ts'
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
const REEK       = { half: 4, long: 60 } as const


describe('the lanterns on the longest night', () => {
  const world                                  = createWorld({ seed: WORLD_SEED, quality: getQualitySettings('desktop') })
  const { ground, path, ring, burn, lanterns } = world
  const { lights, fire }                       = lanterns

  test('are the same every time', () => {
    const again = createWorld({ seed: WORLD_SEED, quality: getQualitySettings('mobile') }).lanterns

    expect(again.lights).toEqual(lights)
    expect(again.fire).toEqual(fire)
    expect(createLanterns(ground, path, world.pier, world.peats.road, () => Infinity).lights.length).toBeGreaterThanOrEqual(lights.length)
  })

  test('light the round in turn: in along the pier, up the path to the cairn, the ring\'s way in, and home by the peat road', () => {
    const on    = (way: string): typeof lights[number][] => lights.filter(light => light.way === way)
    const first = on('pier')
    const chain = on('path')

    expect(lights.map(light => light.order)).toEqual(lights.map((_, index) => index))
    expect(lights.map(light => light.way).filter((way, index, ways) => way !== ways[index - 1])).toEqual([ 'pier', 'path', 'ring', 'road' ])

    // The round begins on the pier, nearest the light at its head.
    expect(first).toHaveLength(3)
    expect(Math.hypot(first[0]!.x - world.pier.jetty.head.x, first[0]!.z - world.pier.jetty.head.z)).toBeLessThan(Math.hypot(first[2]!.x - world.pier.jetty.head.x, first[2]!.z - world.pier.jetty.head.z))

    expect(chain.length).toBeGreaterThanOrEqual(12)
    expect(on('road').length).toBeGreaterThanOrEqual(5)
    expect(Math.hypot(chain[0]!.x - path.landing.x, chain[0]!.z - path.landing.z)).toBeLessThan(12)
    expect(Math.hypot(chain.at(-1)!.x - world.summit.x, chain.at(-1)!.z - world.summit.z)).toBeLessThan(14)

    // No dark stretch on the way up: from each the next is in sight.
    for (let index = 1; index < chain.length; index += 1)
      expect(Math.hypot(chain[index]!.x - chain[index - 1]!.x, chain[index]!.z - chain[index - 1]!.z)).toBeLessThan(13)

    // And none crowds another.
    for (const light of lights)
      for (const other of lights)
        if (other !== light)
          expect(Math.hypot(light.x - other.x, light.z - other.z)).toBeGreaterThan(2.5)

    for (const light of on('ring'))
      expect(Math.abs(Math.hypot(light.x - RING.x, light.z - RING.z) - RING.radius)).toBeLessThan(0.01)

    // The road's own stand beside it.
    for (const light of on('road'))
      expect(world.peats.road.slice(1).reduce((nearest, point, index) => Math.min(nearest, distanceToSpan(light.x, light.z, world.peats.road[index]!, point)), Infinity)).toBeLessThan(2)
  })

  test('stand on dry land beside the path, clear of everything built and of the burn; or on the pier\'s deck, clear of its tower', () => {
    const tower = placeTower(world.pier)

    for (const light of lights.filter(each => each.way === 'pier')) {
      const along  = (light.x - world.pier.jetty.root.x) * world.pier.seaward[0] + (light.z - world.pier.jetty.root.z) * world.pier.seaward[1]
      const across = (light.x - world.pier.jetty.root.x) * world.pier.lee[0] + (light.z - world.pier.jetty.root.z) * world.pier.lee[1]

      expect(light.foot).toBe(world.pier.jetty.deck)
      expect(along).toBeGreaterThan(1)
      expect(along).toBeLessThan(world.pier.jetty.length)
      expect(Math.abs(across)).toBeLessThan(world.pier.jetty.half - LANTERN.wide / 2)
      expect(Math.hypot(light.x - tower.x, light.z - tower.z)).toBeGreaterThan(TOWER.foot + 1.2)
    }

    for (const light of lights.filter(each => each.way !== 'pier')) {
      expect(light.foot).toBeCloseTo(ground.heightAt(light.x, light.z), 6)
      expect(light.foot).toBeGreaterThan(ground.waterLevel + 0.6)
      expect(path.distanceTo(light.x, light.z)).toBeGreaterThan(1.9)

      if (light.way === 'path')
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
      if (along > 0 && along < REEK.long && y < fire.foot + 40)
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
