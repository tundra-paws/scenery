// src/world/shared/gannets.test.ts
import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'

import { LENGTH, MAST } from '../features/boat/hull.ts'
import { findMooring } from '../features/boat/mooring.ts'
import { createVoyage } from '../features/boat/voyage.ts'
import type { Sailing } from '../features/boat/voyage.ts'
import { COURSE, TOWER } from '../features/pier/plan.ts'
import { createWorldTour } from '../../rig/route.ts'
import { tourDuration, tourPose } from '../../rig/tour.ts'
import { VIEWS, findView, resolveView } from '../views.ts'
import type { Pose } from '../views.ts'
import { WORLD_SEED } from '../world.ts'
import { DAY, elevationAt } from './daylight.ts'
import { createGannets } from './gannets.ts'
import type { Plunge } from './gannets.ts'
import { createGround } from './ground.ts'
import { createPath } from './path.ts'
import { createPier } from './pier.ts'
import { createSkerry } from './skerry.ts'
import { RANGE } from './tide.ts'
import { createWind } from './wind.ts'

/** A step fine enough to catch a bird going in. */
const FINE = 0.1


describe('the gannets', () => {
  const ground       = createGround({ seed: WORLD_SEED })
  const gannets      = createGannets(ground.waterLevel, WORLD_SEED, 'desktop')
  const held: Plunge = { x: 0, y: 0, z: 0, yaw: 0, bank: 0, pitch: 0, spread: 0, beat: 0, gone: 0, splashX: 0, splashY: 0, splashZ: 0, splash: 0 }
  const plunges      = (): { time: number, x: number, z: number }[] => {
    const found: { time: number, x: number, z: number }[] = []

    for (const bird of gannets.birds)
      for (let time = 0; time < DAY; time += FINE)
        if (gannets.at(bird, time, 20, held).splash > 0 && gannets.at(bird, time - FINE, 20, held).splash === 0)
          found.push({ time, x: held.splashX, z: held.splashZ })

    return found
  }

  test('are the same birds every time, with fewer on a phone', () => {
    expect(createGannets(ground.waterLevel, WORLD_SEED, 'desktop').birds).toEqual(gannets.birds)
    expect(createGannets(ground.waterLevel, WORLD_SEED, 'mobile').birds.length).toBeGreaterThanOrEqual(3)
    expect(createGannets(ground.waterLevel, WORLD_SEED, 'mobile').birds.length).toBeLessThan(gannets.birds.length)
  })

  test('fish all day: every bird goes in many times, and goes into deep water', () => {
    const skerry = createSkerry(ground, WORLD_SEED, 'desktop')
    const found  = plunges()

    expect(found.length).toBeGreaterThan(gannets.birds.length * 5)

    for (const { x, z } of found) {
      expect(ground.heightAt(x, z)).toBeLessThan(ground.waterLevel - RANGE - 1.5)
      expect(skerry.heightAt(x, z)).toBeNull()
      expect(skerry.distanceTo(x, z)).toBeGreaterThan(1.2)
    }
  })

  test('never go in near the boat, nor sit on the water in her way, and go over her mast', () => {
    const wind          = createWind()
    const voyage        = createVoyage(findMooring(ground, createPath(ground), wind), wind)
    const boat: Sailing = { x: 0, z: 0, heave: 0, yaw: 0, pitch: 0, roll: 0, way: 0, set: 0, swing: 0, weighed: false }

    for (const { time, x, z } of plunges())
      for (let after = -1.5; after < 14; after += 0.5) {
        voyage.at(time + after, boat)
        expect(Math.hypot(boat.x - x, boat.z - z)).toBeGreaterThan(LENGTH / 2 + 2.5)
      }

    for (const bird of gannets.birds)
      for (let time = 0; time < DAY; time += 0.25) {
        voyage.at(time, boat)
        gannets.at(bird, time, 20, held)

        // Over her mast and her sail, and never down by her hull.
        const off = Math.hypot(boat.x - held.x, boat.z - held.z)

        if (off < 3)
          expect(held.y).toBeGreaterThan(MAST.top + 1)

        if (off < LENGTH / 2 + 0.8)
          expect(held.y).toBeGreaterThan(2.5)
      }
  })

  test('go round against the foot of the hill in the hero postcard at second ten, one halfway down its slant', () => {
    const pose = resolveView(findView('hero')!, ground)
    const hero = new THREE.PerspectiveCamera(55, 16 / 10, 0.5, 3000)

    hero.position.set(...pose.position)
    hero.lookAt(...pose.target)
    hero.updateMatrixWorld()

    gannets.birds.forEach((bird, index) => {
      gannets.at(bird, 10, elevationAt(10), held)

      const seen = new THREE.Vector3(held.x, held.y, held.z).project(hero)

      if (index === 0)
        expect(held.spread).toBeLessThan(0.5)

      if (index === 1)
        expect(held.splash).toBeGreaterThan(0)
      else if (index > 1) {
        expect(held.gone).toBe(0)
        expect(seen.x).toBeGreaterThan(-0.5)
        expect(seen.x).toBeLessThan(-0.15)
        expect(Math.abs(seen.y)).toBeLessThan(0.3)
      }
    })
  })

  test('go down their slant clear of the light\'s tower', () => {
    const pier  = createPier(ground, createPath(ground), createWind())
    const back  = TOWER.back / pier.jetty.length
    const tower = { x: pier.jetty.head.x + (pier.jetty.root.x - pier.jetty.head.x) * back, z: pier.jetty.head.z + (pier.jetty.root.z - pier.jetty.head.z) * back }

    for (const bird of gannets.birds)
      for (let time = 0; time < DAY; time += FINE / 2) {
        gannets.at(bird, time, 20, held)

        if (held.gone < 1 && held.y < pier.jetty.deck + TOWER.courses * COURSE + 3)
          expect(Math.hypot(held.x - tower.x, held.z - tower.z)).toBeGreaterThan(TOWER.foot + 1.2)
      }
  })

  test('keep clear of everywhere the tour takes the camera', () => {
    const tour       = createWorldTour(ground, createPath(ground))
    const pose: Pose = { position: [ 0, 0, 0 ], target: [ 0, 0, 0 ]}

    for (let time = 0; time < tourDuration(tour); time += 0.25) {
      const [ cx, cy, cz ] = tourPose(tour, time, pose).position
      const elevation      = elevationAt(time)

      for (const bird of gannets.birds) {
        gannets.at(bird, time, elevation, held)

        if (held.gone < 1)
          expect(Math.hypot(held.x - cx, held.y - cy, held.z - cz)).toBeGreaterThan(3)
      }
    }
  })

  test('are in no postcard close enough to fill it, at second ten when they are taken', () => {
    for (const view of VIEWS) {
      const { position } = resolveView(view, ground)

      for (const bird of gannets.birds)
        if (gannets.at(bird, 10, elevationAt(10), held).gone < 1)
          expect(Math.hypot(held.x - position[0], held.y - position[1], held.z - position[2])).toBeGreaterThan(9)
    }
  })

  test('never jump: a bird that is there moves smoothly, going in at a gannet\'s speed at most', () => {
    const next: Plunge = { ...held }

    for (const bird of gannets.birds)
      for (let time = 0; time < 200; time += 0.05) {
        gannets.at(bird, time, 20, held)
        gannets.at(bird, time + 0.05, 20, next)

        if (held.gone === 0 && next.gone === 0)
          expect(Math.hypot(next.x - held.x, next.y - held.y, next.z - held.z)).toBeLessThan(1.5)
      }
  })

  test('are gone by dark, and back by day', () => {
    const bird = gannets.birds[0]!

    expect(gannets.at(bird, 10, -10, held).gone).toBe(1)
    expect(gannets.at(bird, 10, -10, held).splash).toBe(0)
    expect(gannets.at(bird, 10, 20, held).gone).toBeLessThan(1)
  })
})
