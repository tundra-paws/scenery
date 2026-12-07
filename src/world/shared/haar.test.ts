// src/world/shared/haar.test.ts
import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'
import { createSeededRng } from 'threejs-scenes/primitives'

import { createWorldTour } from '../../rig/route.ts'
import { tourDuration, tourPose } from '../../rig/tour.ts'
import type { Pose } from '../views.ts'
import { VIEWS, findView, resolveView } from '../views.ts'
import { WORLD_SEED } from '../world.ts'
import { DAY } from './daylight.ts'
import { createGround } from './ground.ts'
import { LOW_GROUND, haarAt, insideHaar, layOutHaar, layOutMist, mistAt } from './haar.ts'
import type { HaarPuff } from './haar.ts'
import { createPath } from './path.ts'

/** Air a camera keeps from the fog, in a puff's own radii: never inside one, nor so near its skin that the near plane cuts it. */
const CLEAR = 1.15

/** Seconds between the tour's poses that are checked. */
const EVERY = 0.25


describe('the haar', () => {
  const ground = createGround({ seed: WORLD_SEED })
  const path   = createPath(ground)
  const tour   = createWorldTour(ground, path)

  function puffsFor (tier: 'mobile' | 'desktop'): HaarPuff[] {
    const rng = createSeededRng(WORLD_SEED)

    return [ ...layOutHaar(rng.fork('haar:banks'), tier), ...layOutMist(ground, rng.fork('haar:mist'), tier) ]
  }

  const desktop = puffsFor('desktop')
  const mobile  = puffsFor('mobile')

  test('is the same haar every time, with fewer puffs on a phone', () => {
    expect(puffsFor('desktop')).toEqual(desktop)
    expect(mobile.length).toBeLessThan(desktop.length)
    expect(mobile.filter(puff => !puff.low).length).toBeGreaterThan(desktop.filter(puff => !puff.low).length * 0.6)
    expect(desktop.filter(puff => puff.low).length).toBeGreaterThan(20)
  })

  test('lies on the sea off the island, and its mist on the low ground round the bay', () => {
    for (const puff of desktop.filter(each => !each.low)) {
      expect(ground.heightAt(puff.x, puff.z)).toBeLessThan(ground.waterLevel - 1)
      expect(Math.hypot(puff.x, puff.z)).toBeGreaterThan(200)
    }

    for (const puff of desktop.filter(each => each.low)) {
      const under = Math.max(ground.heightAt(puff.x, puff.z), ground.waterLevel)

      expect(puff.x).toBeGreaterThan(LOW_GROUND.x[0] - 5)
      expect(puff.x).toBeLessThan(LOW_GROUND.x[1] + 5)
      expect(puff.z).toBeGreaterThan(LOW_GROUND.z[0] - 5)
      expect(puff.z).toBeLessThan(LOW_GROUND.z[1] + 5)
      expect(under).toBeLessThan(ground.waterLevel + 5)
      expect(puff.y - puff.scale[1]).toBeLessThan(under)
    }
  })

  test('gathers in the evening, lies thickest in the night, and burns off by noon', () => {
    const night = haarAt(130)
    const ten   = haarAt(10)

    expect(night).toBeCloseTo(1, 2)
    // Nearly all in by second ten, as the sun goes down into it.
    expect(ten).toBeGreaterThan(0.85)
    expect(ten).toBeLessThan(night)

    let thinnest = Infinity

    for (let time = 0; time < DAY; time += 1)
      thinnest = Math.min(thinnest, haarAt(time))

    expect(thinnest).toBeLessThan(0.25)
    expect(thinnest).toBeGreaterThan(0.1)

    // Never a jump: the light turns smoothly, and so does the fog.
    for (let time = 0; time < DAY; time += 0.5)
      expect(Math.abs(haarAt(time + 0.5) - haarAt(time))).toBeLessThan(0.02)
  })

  test('has no mist on the land by day, and all of it in the night', () => {
    expect(mistAt(10)).toBe(0)
    expect(mistAt(130)).toBeCloseTo(1, 5)

    for (let time = 240; time < DAY; time += 1)
      expect(mistAt(time)).toBe(0)
  })

  test('stands across the headland\'s foot on the left of `hero` at second ten', () => {
    const pose   = resolveView(findView('hero')!, ground)
    const camera = new THREE.PerspectiveCamera(55, 1280 / 720, 0.5, 3000)
    const top    = new THREE.Vector3()

    camera.position.set(...pose.position)
    camera.lookAt(...pose.target)
    camera.updateMatrixWorld()

    // A roll of the sound's bank, its top at second ten's thickness, in the
    // left fifth of the picture and over the horizon.
    let shown = 0

    for (const puff of desktop.filter(each => each.bank === 'sound')) {
      top.set(puff.x, (puff.y + puff.scale[1]) * haarAt(10), puff.z).project(camera)

      if (top.z < 1 && top.x > -1 && top.x < -0.6 && top.y > -0.5 && top.y < 0.2)
        shown += 1
    }

    expect(shown).toBeGreaterThan(4)
  })

  test('never takes in a camera of the tour, nor a postcard', () => {
    const at: Pose = { position: [ 0, 0, 0 ], target: [ 0, 0, 0 ]}

    for (const puffs of [ desktop, mobile ]) {
      for (let time = 0; time < tourDuration(tour); time += EVERY) {
        tourPose(tour, time, at)
        expect(insideHaar(puffs, at.position, haarAt(time), mistAt(time))).toBeGreaterThan(CLEAR)
      }

      for (const view of VIEWS)
        expect(insideHaar(puffs, resolveView(view, ground).position, haarAt(10), mistAt(10))).toBeGreaterThan(CLEAR)
    }
  })
})
