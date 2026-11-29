// src/world/shared/peats.test.ts
import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'

import { createWorldTour } from '../../rig/route.ts'
import { tourDuration, tourPose } from '../../rig/tour.ts'
import { VIEWS, findView, resolveView } from '../views.ts'
import type { Pose } from '../views.ts'
import { WORLD_SEED } from '../world.ts'
import { createBurn } from './burn.ts'
import { createGround } from './ground.ts'
import { createInfield } from './infield.ts'
import { createPath, findSummit } from './path.ts'
import { BANK, RICKLES, SPREAD, STACK, TURNED, createPeats } from './peats.ts'
import { SHELTER_DEEP, createShelter } from './shelter.ts'
import { createWood } from './wood.ts'
import { createYard } from './yard.ts'


describe('the peats', () => {
  const ground  = createGround({ seed: WORLD_SEED })
  const summit  = findSummit(ground)
  const path    = createPath(ground, summit)
  const shelter = createShelter(ground, path)
  const infield = createInfield(shelter)
  const burn    = createBurn(ground, path, [ infield.fold ])
  const wood    = createWood({ ground, summit, path, shelter }, WORLD_SEED)
  const yard    = createYard(ground, path, shelter)
  const taken   = (x: number, z: number): number => Math.min(shelter.distanceTo(x, z), yard.distanceTo(x, z), wood.distanceTo(x, z))
  const peats   = createPeats(ground, shelter, yard.kiln, taken)

  /** Every place a bank has worked, from the back of its drying ground to the front of its turned peats, a step apart. */
  function worked (bank: typeof peats.banks[number]): { x: number, z: number }[] {
    const places = [] as { x: number, z: number }[]

    for (let across = SPREAD[0]; across <= TURNED[1]; across += 0.5)
      for (let along = -bank.half; along <= bank.half; along += 0.5)
        places.push(peats.place(bank, across, along))

    return places
  }

  test('is the same moss every time', () => {
    const again = createPeats(ground, shelter, yard.kiln, taken)

    expect(again.banks).toEqual(peats.banks)
    expect(again.road).toEqual(peats.road)
    expect(peats.banks).toHaveLength(3)
  })

  test('every face looks down the brae, and at `hero`, and is seen from it', () => {
    const pose   = resolveView(findView('hero')!, ground)
    const camera = new THREE.Vector3(...pose.position)

    for (const bank of peats.banks) {
      // Downhill: the floor is lower than the moss behind the face.
      const behind = peats.place(bank, -2, 0)
      const before = peats.place(bank, BANK.floor, 0)

      expect(ground.heightAt(before.x, before.z)).toBeLessThan(ground.heightAt(behind.x, behind.z))
      expect(bank.face[0] * (camera.x - bank.x) + bank.face[1] * (camera.z - bank.z)).toBeGreaterThan(0.5 * Math.hypot(camera.x - bank.x, camera.z - bank.z))

      // Most of the face's top is in sight: nothing of the land between.
      let seen = 0
      let all  = 0

      for (let along = -bank.half; along <= bank.half; along += 0.5) {
        const { x, z } = peats.place(bank, 0, along)
        const top      = new THREE.Vector3(x, ground.heightAt(x, z) + 0.05, z)
        let clear      = true

        for (let step = 1; step < 300 && clear; step += 1) {
          const at = camera.clone().lerp(top, step / 300)

          clear = ground.heightAt(at.x, at.z) <= at.y + 0.02
        }

        all  += 1
        seen += clear ? 1 : 0
      }

      expect(seen / all).toBeGreaterThan(0.8)
    }
  })

  test('is cut in the moss, clear of the path, the burn, the walls and every camera, and no bank in another', () => {
    const cameras = VIEWS.map(view => resolveView(view, ground).position)

    for (const bank of peats.banks)
      for (const { x, z } of worked(bank)) {
        expect(path.distanceTo(x, z)).toBeGreaterThan(2)
        expect(burn.distanceTo(x, z)).toBeGreaterThan(10)
        expect(infield.distanceTo(x, z)).toBeGreaterThan(5)
        expect(taken(x, z)).toBeGreaterThan(5)

        for (const [ cx, , cz ] of cameras)
          expect(Math.hypot(cx - x, cz - z)).toBeGreaterThan(1.5)
      }

    // No cutting runs into another.
    for (const bank of peats.banks)
      for (let across = 0; across <= BANK.floor; across += 0.25)
        for (let along = -bank.half; along <= bank.half; along += 0.25) {
          const { x, z } = peats.place(bank, across, along)

          for (const other of peats.banks.filter(next => next !== bank)) {
            const into = (x - other.x) * other.face[0] + (z - other.z) * other.face[1]

            expect(into > -0.3 && into < BANK.floor + 0.3 && Math.abs((x - other.x) * other.along[0] + (z - other.z) * other.along[1]) < other.half + 0.3).toBe(false)
          }
        }

    expect(peats.inCut(...[ peats.place(peats.banks[0]!, 1, 0) ].map(({ x, z }) => [ x, z ] as const)[0]!)).toBe(true)
    expect(peats.inCut(0, 0)).toBe(false)
  })

  test('the stack stands against the house\'s downhill wall, where the logs are not', () => {
    const { stack } = peats
    const across    = (stack.x - shelter.x) * shelter.fall[0] + (stack.z - shelter.z) * shelter.fall[1]
    const along     = (stack.x - shelter.x) * shelter.door[0] + (stack.z - shelter.z) * shelter.door[1]

    expect(across - STACK.wide / 2).toBeGreaterThan(SHELTER_DEEP / 2)
    expect(across - STACK.wide / 2).toBeLessThan(SHELTER_DEEP / 2 + 0.3)

    // The logs are stacked from the middle of that wall toward the door.
    expect(along + STACK.half).toBeLessThan(0)
    expect(shelter.distanceTo(stack.x, stack.z)).toBeGreaterThan(0)
    expect(wood.distanceTo(stack.x, stack.z)).toBeGreaterThan(STACK.wide)
  })

  test('the road comes down the brae from the bank to the stack, at a carrier\'s grade, round the house and the trees', () => {
    const { road, stack } = peats
    const first           = road[0]!
    const last            = road.at(-1)!

    expect(Math.hypot(first.x - stack.x, first.z - stack.z)).toBeLessThan(STACK.half + 1.5)
    expect(peats.banks.some(bank => {
      const end = [ -1, 1 ].map(side => peats.place(bank, RICKLES, side * (bank.half + 1.4)))

      return end.some(at => Math.hypot(at.x - last.x, at.z - last.z) < 0.01)
    })).toBe(true)

    // A third of a step up for every step along, on the whole; steeper only where it turns.
    let climbed = 0
    let walked  = 0

    for (let index = 1; index < road.length; index += 1) {
      const from = road[index - 1]!
      const to   = road[index]!
      const rise = Math.abs(ground.heightAt(to.x, to.z) - ground.heightAt(from.x, from.z))
      const run  = Math.hypot(to.x - from.x, to.z - from.z)

      climbed += rise
      walked  += run
      expect(rise / run).toBeLessThan(1.2)
    }

    expect(climbed / walked).toBeLessThan(0.45)

    for (const point of road.slice(2, -2))
      expect(taken(point.x, point.z)).toBeGreaterThan(0.8)
  })

  test('the tour never flies into a cutting', () => {
    const tour       = createWorldTour(ground, path)
    const pose: Pose = { position: [ 0, 0, 0 ], target: [ 0, 0, 0 ]}

    for (let t = 0; t < tourDuration(tour); t += 0.05) {
      const [ x, y, z ] = tourPose(tour, t, pose).position

      if (peats.inCut(x, z))
        expect(y).toBeGreaterThan(ground.heightAt(x, z) + 1)
    }
  })
})
