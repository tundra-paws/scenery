// src/world/shared/catch.test.ts
import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'
import { createSeededRng } from 'threejs-scenes/primitives'

import { createWorldTour } from '../../rig/route.ts'
import { tourDuration, tourPose } from '../../rig/tour.ts'
import { hang } from '../features/catch/fish.ts'
import { placeTower } from '../features/pier/tower.ts'
import { VIEWS, findView, resolveView } from '../views.ts'
import type { Pose } from '../views.ts'
import { WORLD_SEED } from '../world.ts'
import { createBurn } from './burn.ts'
import { createCatchGulls } from './catch-gulls.ts'
import { createCatch, hungAt } from './catch.ts'
import { DAY, elevationAt } from './daylight.ts'
import { HEFTS } from './flock.ts'
import { createGround } from './ground.ts'
import type { Glide } from './gulls.ts'
import { createInfield } from './infield.ts'
import { createNoost } from './noost.ts'
import { createPath, findSummit } from './path.ts'
import { createPier } from './pier.ts'
import { createShelter } from './shelter.ts'
import { createWind } from './wind.ts'
import { createYair } from './yair.ts'


describe('the catch', () => {
  const ground  = createGround({ seed: WORLD_SEED })
  const summit  = findSummit(ground)
  const path    = createPath(ground, summit)
  const shelter = createShelter(ground, path)
  const infield = createInfield(shelter)
  const burn    = createBurn(ground, path, [ infield.fold ])
  const yair    = createYair(ground, burn)
  const noost   = createNoost(ground)
  const pier    = createPier(ground, path, createWind())
  const landed  = createCatch(ground, path, burn, noost, pier)
  const built   = landed.flakes.filter(flake => !flake.old)

  /** Places along a flake's middle line, end to end, half a stride apart. */
  const along = (flake: typeof built[number]): { x: number, z: number }[] => Array.from({ length: Math.ceil(flake.half * 4) + 1 }, (_, index) => {
    const at = Math.min(-flake.half + index * 0.5, flake.half)

    return { x: flake.x + flake.run[0] * at, z: flake.z + flake.run[1] * at }
  })

  test('is the same every time, the old rack first and three flakes over it', () => {
    const again = createCatch(ground, path, burn, noost, pier)

    expect(again.flakes).toEqual(landed.flakes)
    expect(again.steps).toEqual(landed.steps)
    expect(again.way).toEqual(landed.way)
    expect(again.lane).toEqual(landed.lane)
    expect(landed.flakes[0]).toMatchObject({ old: true, x: pier.rack.x, z: pier.rack.z, half: pier.rack.half, tall: pier.rack.tall })
    expect(built).toHaveLength(3)
  })

  test('stands along the land\'s own level, one flake over the next up the brae', () => {
    for (const flake of built) {
      expect(Math.hypot(...flake.run)).toBeCloseTo(1, 9)
      expect(flake.run[0] * flake.fall[0] + flake.run[1] * flake.fall[1]).toBeCloseTo(0, 9)

      // Level under its rails: no leg is much longer than another along it.
      for (const { x, z } of along(flake))
        expect(Math.abs(ground.heightAt(x, z) - flake.foot)).toBeLessThan(0.45)

      // A trestle at each end, and none further from the next than a rail will carry.
      expect(flake.trestles[0]).toBeCloseTo(-flake.half, 9)
      expect(flake.trestles.at(-1)).toBeCloseTo(flake.half, 9)

      for (let index = 1; index < flake.trestles.length; index += 1)
        expect(flake.trestles[index]! - flake.trestles[index - 1]!).toBeLessThan(3.7)
    }

    // Each is higher than the one before it, and far enough up the brae to walk between.
    for (let index = 1; index < built.length; index += 1) {
      const below = built[index - 1]!
      const above = built[index]!
      const apart = (below.x - above.x) * above.fall[0] + (below.z - above.z) * above.fall[1]

      expect(above.foot).toBeGreaterThan(below.foot + 1)
      expect(apart).toBeGreaterThan(above.splay + below.splay + 0.6)
    }
  })

  test('keeps off the burn, the path and its waymarks, the dykes, the pier and the yair', () => {
    for (const flake of built)
      for (const { x, z } of along(flake)) {
        expect(burn.distanceTo(x, z)).toBeGreaterThan(2)
        expect(path.distanceTo(x, z)).toBeGreaterThan(3.1)
        expect(infield.distanceTo(x, z)).toBeGreaterThan(1.8)
        expect(pier.distanceTo(x, z)).toBeGreaterThan(2)
        expect(yair.distanceTo(x, z)).toBeGreaterThan(5)
      }

    // The table and the salt stand clear of every flake, of the path, and of the way by.
    for (const { x, z } of [ landed.table, ...landed.barrels ]) {
      expect(path.distanceTo(x, z)).toBeGreaterThan(2.4)
      expect(landed.distanceToSpur(x, z)).toBeGreaterThan(1.2)
      expect(burn.distanceTo(x, z)).toBeGreaterThan(3)

      for (const flake of landed.flakes)
        for (const place of along(flake))
          expect(Math.hypot(place.x - x, place.z - z)).toBeGreaterThan(flake.splay + 0.6)
    }

    // No sheep's heft reaches the brae the flakes stand on: the burn is its march.
    for (const heft of HEFTS.filter(each => !each.penned))
      for (const flake of built)
        expect(Math.hypot(flake.x - heft.x, flake.z - heft.z)).toBeGreaterThan(heft.reach + flake.half)
  })

  test('is reached by a way from the noost that keeps over high water and crosses the burn on stones', () => {
    const { way, steps } = landed

    expect(way[0]).toEqual(noost.way.at(-1)!)
    expect(path.distanceTo(way.at(-1)!.x, way.at(-1)!.z)).toBeLessThan(0.1)

    for (const { x, z } of way)
      expect(ground.heightAt(x, z)).toBeGreaterThan(ground.waterLevel + 0.3)

    // No stride of it is long, so nothing is cut across.
    for (let index = 1; index < way.length; index += 1)
      expect(Math.hypot(way[index]!.x - way[index - 1]!.x, way[index]!.z - way[index - 1]!.z)).toBeLessThan(1.4)

    // The stones go from bank to bank, a step apart, where the burn has not yet fanned out.
    expect(steps.length).toBeGreaterThanOrEqual(4)
    expect(burn.distanceTo(steps[0]!.x, steps[0]!.z)).toBeGreaterThan(1.2)
    expect(burn.distanceTo(steps.at(-1)!.x, steps.at(-1)!.z)).toBeGreaterThan(1.2)
    expect(Math.min(...steps.map(step => burn.distanceTo(step.x, step.z)))).toBeLessThan(0.4)

    for (let index = 1; index < steps.length; index += 1)
      expect(Math.hypot(steps[index]!.x - steps[index - 1]!.x, steps[index]!.z - steps[index - 1]!.z)).toBeLessThan(0.95)

    for (const step of steps) {
      expect(step.bed).toBeGreaterThan(ground.waterLevel + 0.6)
      expect(yair.distanceTo(step.x, step.z)).toBeGreaterThan(1)
    }

    // It goes by to seaward of the old rack, not through its legs; and the lane is clear of every flake's end.
    for (const { x, z } of way)
      expect(pier.distanceTo(x, z)).toBeGreaterThan(0.8)

    for (const { x, z } of landed.lane)
      for (const flake of built)
        for (const place of along(flake))
          expect(Math.hypot(place.x - x, place.z - z)).toBeGreaterThan(0.9)
  })

  test('is clear of every postcard and of the tour, which never flies through a flake', () => {
    for (const view of VIEWS) {
      const [ x, , z ] = resolveView(view, ground).position

      expect(landed.distanceTo(x, z)).toBeGreaterThan(3)
    }

    const tour = createWorldTour(ground, path)
    const pose = { position: [ 0, 0, 0 ], target: [ 0, 0, 0 ]} as Pose

    for (let t = 0; t < tourDuration(tour); t += 0.1) {
      const [ x, y, z ] = tourPose(tour, t, pose).position

      for (const flake of landed.flakes)
        if (y < flake.foot + flake.tall + 1.5)
          for (const place of along(flake))
            expect(Math.hypot(place.x - x, place.z - z)).toBeGreaterThan(flake.splay + 1.2)
    }
  })

  test('shows from `hero` right of the light\'s tower, and square to its own postcard', () => {
    const camera = new THREE.PerspectiveCamera(55, 16 / 10, 0.5, 3000)
    const hero   = resolveView(findView('hero')!, ground)
    const tower  = placeTower(pier)

    camera.position.set(...hero.position)
    camera.lookAt(...hero.target)
    camera.updateMatrixWorld()

    const light = new THREE.Vector3(tower.x, tower.foot, tower.z).project(camera)

    // The middle of every flake is in the frame, east of the tower's own middle; the two upper ones wholly so.
    built.forEach((flake, index) => {
      const middle = new THREE.Vector3(flake.x, flake.foot + flake.tall / 2, flake.z).project(camera)
      const west   = new THREE.Vector3(flake.x - flake.run[0] * flake.half, flake.foot + flake.tall / 2, flake.z - flake.run[1] * flake.half).project(camera)

      expect(middle.x).toBeGreaterThan(light.x + 0.06)
      expect(Math.abs(middle.x)).toBeLessThan(0.9)
      expect(Math.abs(middle.y)).toBeLessThan(0.9)

      if (index > 0)
        expect(west.x).toBeGreaterThan(light.x + 0.06)
    })

    // Its own postcard looks at the flakes' faces, not along their rails.
    const view = findView('catch')!
    const look = [ view.look[0] - view.at[0], view.look[1] - view.at[1] ] as const

    for (const flake of built)
      expect(Math.abs(look[0] * flake.fall[0] + look[1] * flake.fall[1]) / Math.hypot(...look)).toBeGreaterThan(0.9)
  })

  test('is hung through the afternoon, full by sunset and all night, and taken down in the morning', () => {
    // Nearly full when the postcards are taken, and full as the sun goes down.
    expect(hungAt(10)).toBeGreaterThan(0.9)
    expect(hungAt(10)).toBeLessThan(1)

    let least = 1

    for (let time = 0; time < DAY; time += 0.5) {
      const share = hungAt(time)

      expect(share).toBeGreaterThanOrEqual(0.3 - 1e-9)
      expect(share).toBeLessThanOrEqual(1)
      expect(Math.abs(hungAt(time + 0.5) - share)).toBeLessThan(0.02)

      // After dark nothing is touched.
      if (elevationAt(time) < -2)
        expect(share).toBe(1)

      least = Math.min(least, share)
    }

    // Round noon only what was hung last is left, and a day comes back to where it began.
    expect(least).toBeCloseTo(0.3, 6)
    expect(hungAt(DAY + 10)).toBeCloseTo(hungAt(10), 6)
  })

  test('hangs its fish along every rail in the order they are hung, none in the grass', () => {
    const hung  = hang(landed, createSeededRng(WORLD_SEED).fork('catch:fish'))
    const again = hang(landed, createSeededRng(WORLD_SEED).fork('catch:fish'))

    expect(hung.length).toBeGreaterThan(300)
    expect(hung.length).toBeLessThan(700)
    expect(again.map(fish => fish.tail.toArray())).toEqual(hung.map(fish => fish.tail.toArray()))

    for (const fish of hung) {
      expect(Math.hypot(fish.face.x, fish.face.z)).toBeCloseTo(1, 6)
      expect(fish.face.y).toBe(0)

      // Its nose hangs clear of the land, wherever on the brae its rail is.
      expect(fish.tail.y - fish.long).toBeGreaterThan(ground.heightAt(fish.tail.x, fish.tail.z) + 0.3)
    }

    // The old rack's fish are hung first: they are the share that is never taken down.
    const first = hung.slice(0, Math.round(hung.length * 0.03))

    for (const fish of first)
      expect(Math.hypot(fish.tail.x - pier.rack.x, fish.tail.z - pier.rack.z)).toBeLessThan(pier.rack.half + 1)
  })

  test('has gulls over it that go round over the highest rail and keep out of the camera\'s way, on every tier', () => {
    const wind = createWind()
    const tour = createWorldTour(ground, path)
    const pose = { position: [ 0, 0, 0 ], target: [ 0, 0, 0 ]} as Pose
    const held = { x: 0, y: 0, z: 0, yaw: 0, bank: 0, pitch: 0, spread: 0 } as Glide
    const top  = Math.max(...built.map(flake => flake.foot + flake.tall))

    for (const tier of [ 'mobile', 'desktop', 'highEnd' ] as const) {
      const flock   = createCatchGulls(landed, wind.direction, WORLD_SEED, tier)
      const fliers  = flock.birds.filter(gull => gull.roost < 45)
      const sitters = flock.birds.filter(gull => gull.roost >= 45)

      expect(createCatchGulls(landed, wind.direction, WORLD_SEED, tier).birds).toEqual(flock.birds)
      expect(sitters.length).toBeGreaterThanOrEqual(2)
      expect(fliers.length).toBeGreaterThanOrEqual(3)

      // No two have the same perch, and every perch is the head of a trestle.
      for (const [ index, gull ] of flock.birds.entries()) {
        expect(landed.flakes.some(flake => Math.abs(gull.perch[1] - flake.foot - flake.tall) < 0.3)).toBe(true)

        for (const other of flock.birds.slice(0, index))
          expect(Math.hypot(other.perch[0] - gull.perch[0], other.perch[2] - gull.perch[2])).toBeGreaterThan(0.6)
      }

      // By day a flier is over the fish, never among them, and never out over the path.
      for (const gull of fliers)
        for (let time = 0; time < 40; time += 0.5) {
          flock.at(gull, time, 30, held)

          expect(held.y).toBeGreaterThan(top + 1)
          expect(path.distanceTo(held.x, held.z)).toBeGreaterThan(0.5)
        }

      for (let t = 0; t < tourDuration(tour); t += 0.05) {
        const [ x, y, z ] = tourPose(tour, t, pose).position

        if (landed.distanceTo(x, z) > 30)
          continue

        for (const gull of flock.birds) {
          flock.at(gull, t, elevationAt(t), held)

          expect(Math.hypot(held.x - x, held.y - y, held.z - z)).toBeGreaterThan(3)
        }
      }
    }
  })
})
