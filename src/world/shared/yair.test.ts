// src/world/shared/yair.test.ts
import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'

import { createWorldTour } from '../../rig/route.ts'
import { tourDuration, tourPose } from '../../rig/tour.ts'
import { wadeTo } from '../features/yair/birds.ts'
import { VIEWS, findView, resolveView } from '../views.ts'
import type { Pose } from '../views.ts'
import { WORLD_SEED } from '../world.ts'
import { createBurn } from './burn.ts'
import { createGround } from './ground.ts'
import { createInfield } from './infield.ts'
import { createPath, findSummit } from './path.ts'
import { createPier } from './pier.ts'
import { createShelter } from './shelter.ts'
import { breadthAt } from './strand.ts'
import { RANGE } from './tide.ts'
import { createWind } from './wind.ts'
import { CREST, HALF_WALL, HELD, createYair } from './yair.ts'


describe('the yair', () => {
  const ground  = createGround({ seed: WORLD_SEED })
  const summit  = findSummit(ground)
  const path    = createPath(ground, summit)
  const shelter = createShelter(ground, path)
  const infield = createInfield(shelter)
  const burn    = createBurn(ground, path, [ infield.fold ])
  const pier    = createPier(ground, path, createWind())
  const yair    = createYair(ground, burn)
  const low     = ground.waterLevel - RANGE

  const { wall, eye, stakes } = yair

  test('is the same every time: one unbroken line, a quarter of a unit to a stride', () => {
    expect(createYair(ground, burn)).toMatchObject({ wall, eye, stakes, length: yair.length })
    expect(yair.length).toBeGreaterThan(18)
    expect(yair.length).toBeLessThan(26)

    wall.forEach((point, index) => {
      expect(Math.hypot(...point.out)).toBeCloseTo(1, 9)

      if (index > 0) {
        const before = wall[index - 1]!

        expect(Math.hypot(point.x - before.x, point.z - before.z)).toBeGreaterThan(0.2)
        expect(Math.hypot(point.x - before.x, point.z - before.z)).toBeLessThan(0.3)
        expect(point.along).toBeGreaterThan(before.along)
      }
    })
  })

  test('stands on the strand: its arms end at the beach, its arc on the lip the ebb just bares', () => {
    const beds = wall.map(point => point.bed)

    // Each tip is where the beach has come up to within a hand of the crest.
    for (const tip of [ wall[0]!, wall.at(-1)! ]) {
      expect(tip.bed).toBeGreaterThan(yair.crest - 0.3)
      expect(tip.bed).toBeLessThan(yair.crest)
    }

    // Everywhere it is under high water, in a bay with a strand, and never under low water: the ebb leaves all of it standing dry.
    for (const point of wall) {
      expect(point.bed).toBeLessThan(ground.waterLevel)
      expect(point.bed).toBeGreaterThan(low + 0.05)
      expect(breadthAt(point.x, point.z)).toBeGreaterThan(2)
    }

    // At its deepest it is a wall of two courses and more, and its top shows a hand over the flood.
    expect(yair.crest).toBe(ground.waterLevel + CREST)
    expect(yair.crest - Math.min(...beds)).toBeGreaterThan(0.95)
    expect(yair.crest - Math.min(...beds)).toBeLessThan(1.35)
  })

  test('lets the burn out by its eye, at the wall\'s deepest, and nowhere else', () => {
    expect(burn.distanceTo(eye.x, eye.z)).toBeLessThan(0.4)
    expect(eye.bed).toBeLessThan(ground.waterLevel - 0.9)
    expect(eye.along).toBeGreaterThan(yair.length * 0.4)
    expect(eye.along).toBeLessThan(yair.length * 0.7)

    // The burn comes in by the open side: it meets the beach between the two tips, inside the round.
    expect(yair.holds(burn.mouth.x, burn.mouth.z)).toBe(true)

    for (const point of wall)
      if (Math.abs(point.along - eye.along) > 2.6)
        expect(burn.distanceTo(point.x, point.z)).toBeGreaterThan(1.2)
  })

  test('holds a pool behind it at the bottom of the ebb, and the heron a place to wade', () => {
    expect(yair.held).toBe(ground.waterLevel - HELD)
    expect(yair.held).toBeGreaterThan(low + 0.3)
    expect(yair.held).toBeGreaterThan(eye.bed + 0.15)

    // Some of the strand inside the wall lies under the pool's level, and more of it over.
    let under = 0
    let over  = 0

    for (let x = 28; x < 44; x += 0.5)
      for (let z = 88; z < 103; z += 0.5)
        if (yair.holds(x, z) && yair.distanceTo(x, z) > HALF_WALL && ground.heightAt(x, z) < ground.waterLevel) {
          under += ground.heightAt(x, z) < yair.held ? 1 : 0
          over  += ground.heightAt(x, z) < yair.held ? 0 : 1
        }

    expect(under).toBeGreaterThan(60)
    expect(over).toBeGreaterThan(under)

    const [ deep, top ] = yair.wade

    for (const place of yair.wade) {
      expect(yair.holds(place.x, place.z)).toBe(true)
      expect(yair.distanceTo(place.x, place.z)).toBeGreaterThan(1.2)
      expect(burn.distanceTo(place.x, place.z)).toBeGreaterThan(3)
    }

    // In the pool at one end, to the knee at high water at the other.
    expect(ground.heightAt(deep.x, deep.z)).toBeLessThan(yair.held)
    expect(ground.heightAt(top.x, top.z)).toBeGreaterThan(yair.held + 0.3)
    expect(ground.heightAt(top.x, top.z)).toBeLessThan(ground.waterLevel - 0.15)
  })

  test('has the heron go up its line before the flood and never leap', () => {
    const falls = Float32Array.from({ length: 21 }, (_, index) => -1 + index * 0.04)

    expect(wadeTo(falls, -2)).toBe(0)
    expect(wadeTo(falls, 1)).toBe(1)

    let before = 0

    for (let level = -1.2; level <= 0; level += 0.01) {
      const far = wadeTo(falls, level)

      expect(far).toBeGreaterThanOrEqual(before)
      expect(far - before).toBeLessThan(0.02)
      before = far
    }
  })

  test('has a fence of stakes over its seaward arc, either side of the eye, with room for a net between', () => {
    expect(stakes.length).toBeGreaterThan(5)
    expect(stakes.some(stake => stake.along < eye.along)).toBe(true)
    expect(stakes.some(stake => stake.along > eye.along)).toBe(true)

    stakes.forEach((stake, index) => {
      expect(yair.distanceTo(stake.x, stake.z)).toBeLessThan(0.05)
      expect(Math.abs(stake.along - eye.along)).toBeGreaterThan(eye.half - 1e-9)
      expect(stake.top - yair.crest).toBeGreaterThan(yair.rope + 0.1)
      expect(stake.foot).toBeLessThan(yair.held + 0.1)

      if (index > 0) {
        const span = Math.hypot(stake.x - stakes[index - 1]!.x, stake.z - stakes[index - 1]!.z)

        expect(span).toBeGreaterThan(1.3)
        expect(span).toBeLessThan(1.7)
      }
    })
  })

  test('leaves the landing its stones, the pier its water and the rack its green', () => {
    const { x, z, seaward } = path.landing

    for (const point of wall) {
      // The landing's rows are two and a half from its middle line.
      expect(Math.abs((point.x - x) * seaward[1] - (point.z - z) * seaward[0])).toBeGreaterThan(3.6)
      expect(pier.distanceTo(point.x, point.z)).toBeGreaterThan(3)
      expect(path.distanceTo(point.x, point.z)).toBeGreaterThan(3)
      expect(infield.distanceTo(point.x, point.z)).toBeGreaterThan(8)
    }
  })

  test('knows how far a place is from its wall, and what is within its round', () => {
    const middle = wall[Math.floor(wall.length / 2)]!

    expect(yair.distanceTo(middle.x, middle.z)).toBeLessThan(0.01)
    expect(yair.distanceTo(middle.x + middle.out[0] * 2, middle.z + middle.out[1] * 2)).toBeCloseTo(2, 1)
    expect(yair.distanceTo(600, 600)).toBeGreaterThan(500)
    expect(yair.holds(middle.x - middle.out[0] * 2, middle.z - middle.out[1] * 2)).toBe(true)
    expect(yair.holds(middle.x + middle.out[0] * 2, middle.z + middle.out[1] * 2)).toBe(false)

    const inside = yair.place(middle.along, -1)

    expect(yair.holds(inside.x, inside.z)).toBe(true)
    expect(yair.distanceTo(inside.x, inside.z)).toBeCloseTo(1, 1)
  })

  test('is clear of every postcard, and the tour never goes through its fence', () => {
    for (const view of VIEWS) {
      const [ x, , z ] = resolveView(view, ground).position

      expect(yair.distanceTo(x, z)).toBeGreaterThan(2.4)
    }

    const tour       = createWorldTour(ground, path)
    const pose: Pose = { position: [ 0, 0, 0 ], target: [ 0, 0, 0 ]}
    const tallest    = Math.max(...stakes.map(stake => stake.top))

    // Under the height of a stake with a gull on it the camera keeps off the wall: the walk in passes beside it.
    for (let t = 0; t < tourDuration(tour); t += 0.05) {
      const [ x, y, z ] = tourPose(tour, t, pose).position

      if (y < tallest + 1)
        expect(yair.distanceTo(x, z)).toBeGreaterThan(2)
    }
  })

  test('is in the first picture, low on the left, and whole in its own', () => {
    for (const [ name, aspect ] of [[ 'hero', 1280 / 720 ], [ 'yair', 1280 / 720 ], [ 'yair', 800 / 500 ]] as const) {
      const pose   = resolveView(findView(name)!, ground)
      const camera = new THREE.PerspectiveCamera(55, aspect, 0.5, 3000)

      camera.position.set(...pose.position)
      camera.lookAt(...pose.target)
      camera.updateMatrixWorld()

      const seen = wall.map(point => new THREE.Vector3(point.x, yair.crest, point.z).project(camera))
      const held = seen.filter(point => Math.abs(point.x) < 0.98 && Math.abs(point.y) < 0.98 && point.z < 1)

      if (name === 'hero') {
        // Most of it, in the lower left: its west end is past the frame's edge on a narrow screen.
        expect(held.length).toBeGreaterThan(wall.length * 0.9)

        for (const point of held) {
          expect(point.x).toBeLessThan(-0.5)
          expect(point.y).toBeLessThan(-0.5)
        }
      }
      else {
        // Its seaward arc, its eye and every stake; the east arm comes in under the frame's foot.
        expect(held.length).toBeGreaterThan(wall.length * 0.6)

        for (const stake of stakes) {
          const head = new THREE.Vector3(stake.x, stake.top, stake.z).project(camera)

          expect(Math.abs(head.x)).toBeLessThan(0.9)
          expect(Math.abs(head.y)).toBeLessThan(0.9)
        }
      }
    }
  })
})
