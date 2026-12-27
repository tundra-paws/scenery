// src/world/shared/seabirds.test.ts
import { describe, expect, test } from 'bun:test'

import { LENGTH } from '../features/boat/hull.ts'
import { findMooring } from '../features/boat/mooring.ts'
import { createVoyage } from '../features/boat/voyage.ts'
import type { Sailing } from '../features/boat/voyage.ts'
import { VIEWS } from '../views.ts'
import { WORLD_SEED } from '../world.ts'
import { DAY, elevationAt } from './daylight.ts'
import { createGround } from './ground.ts'
import { createPath } from './path.ts'
import { RAFT, createSeabirds, findPerches } from './seabirds.ts'
import type { Afloat, Stance } from './seabirds.ts'
import { createSkerry } from './skerry.ts'
import { RANGE } from './tide.ts'
import { createWind } from './wind.ts'
import { createWreck } from './wreck.ts'


describe('the birds the sea sends', () => {
  const ground         = createGround({ seed: WORLD_SEED })
  const wind           = createWind()
  const skerry         = createSkerry(ground, WORLD_SEED, 'desktop')
  const birds          = createSeabirds(skerry, wind.direction, WORLD_SEED, 'desktop')
  const stance: Stance = { spread: 0, look: 0, fan: 0 }
  const afloat: Afloat = { x: 0, z: 0, yaw: 0, tucked: 0 }

  test('are the same birds every time, with fewer on a phone', () => {
    const phone = createSeabirds(createSkerry(ground, WORLD_SEED, 'mobile'), wind.direction, WORLD_SEED, 'mobile')

    expect(createSeabirds(skerry, wind.direction, WORLD_SEED, 'desktop')).toMatchObject({ scarfs: birds.scarfs, eiders: birds.eiders })
    expect(birds.scarfs.length).toBe(7)
    expect(birds.eiders.length).toBe(7)
    expect(phone.scarfs.length).toBeGreaterThanOrEqual(3)
    expect(phone.scarfs.length).toBeLessThan(birds.scarfs.length)
    expect(phone.eiders.length).toBeLessThan(birds.eiders.length)
  })

  test('a scarf stands on the rock, out of the sea, clear of the mark, the seals and the others', () => {
    for (const scarf of birds.scarfs) {
      expect(skerry.heightAt(scarf.x, scarf.z)).toBeCloseTo(scarf.y, 6)
      expect(scarf.y).toBeGreaterThan(ground.waterLevel + 0.5)
      expect(Math.hypot(scarf.x - skerry.mark.x, scarf.z - skerry.mark.z)).toBeGreaterThan(1)

      for (const seal of skerry.seals)
        expect(Math.hypot(scarf.x - seal.x, scarf.z - seal.z)).toBeGreaterThan(1.6)

      for (const other of birds.scarfs)
        if (other !== scarf)
          expect(Math.hypot(scarf.x - other.x, scarf.z - other.z)).toBeGreaterThan(1.5)
    }
  })

  test('every wing is out at second ten, when the postcards are taken, and folded for the night', () => {
    const midnight = Array.from({ length: 400 }, (_, index) => index * DAY / 400).reduce((best, time) => elevationAt(time) < elevationAt(best) ? time : best)

    for (const scarf of birds.scarfs) {
      expect(birds.stance(scarf, 10, elevationAt(10), stance).spread).toBeGreaterThan(0.99)
      expect(birds.stance(scarf, midnight, elevationAt(midnight), stance).spread).toBe(0)
    }
  })

  test('a scarf folds its wings now and then by day, and never snaps them', () => {
    for (const scarf of birds.scarfs) {
      let least = 1
      let last  = birds.stance(scarf, 10, 20, stance).spread

      for (let time = 10; time < 10 + scarf.round; time += 0.1) {
        const { spread } = birds.stance(scarf, time, 20, stance)

        expect(Math.abs(spread - last)).toBeLessThan(0.08)
        least = Math.min(least, spread)
        last  = spread
      }

      expect(least).toBeLessThan(0.01)
    }
  })

  test('the eiders are afloat in deep water all day, at the bottom of the ebb, off the rocks and off each other', () => {
    for (let time = 0; time < DAY; time += 1.7) {
      const places = birds.eiders.map(eider => ({ ...birds.afloat(eider, time, elevationAt(time), afloat) }))

      places.forEach((place, index) => {
        expect(ground.heightAt(place.x, place.z)).toBeLessThan(ground.waterLevel - RANGE - 0.5)
        expect(skerry.heightAt(place.x, place.z)).toBeNull()
        expect(skerry.distanceTo(place.x, place.z) + 1).toBeGreaterThan(0)
        expect(Math.hypot(place.x - RAFT.x, place.z - RAFT.z)).toBeLessThan(RAFT.spread + RAFT.reach[0] + 0.5)

        for (const other of places.slice(index + 1))
          expect(Math.hypot(place.x - other.x, place.z - other.z)).toBeGreaterThan(0.3)
      })
    }
  })

  test('the raft keeps out of the boat\'s way and off every camera', () => {
    const voyage        = createVoyage(findMooring(ground, createPath(ground), wind), wind)
    const boat: Sailing = { x: 0, z: 0, heave: 0, yaw: 0, pitch: 0, roll: 0, way: 0, set: 0, swing: 0, weighed: false }
    const most          = RAFT.spread + RAFT.reach[0] + 0.5

    for (let time = 0; time < DAY; time += 0.5) {
      voyage.at(time, boat)
      expect(Math.hypot(boat.x - RAFT.x, boat.z - RAFT.z)).toBeGreaterThan(most + LENGTH / 2)
    }

    // A camera that stands over them stands well over them: `infield` does.
    for (const view of VIEWS)
      if (Math.hypot(view.at[0] - RAFT.x, view.at[1] - RAFT.z) < most + 3)
        expect(view.height).toBeGreaterThan(3)
  })

  test('scarfs stand on the wreck\'s bones, dry at the top of the tide, apart, fewer on a phone, wings out at second ten', () => {
    const bones  = createWreck(ground, WORLD_SEED)
    const wreck  = { bones, highWater: ground.waterLevel }
    const aboard = createSeabirds(skerry, wind.direction, WORLD_SEED, 'desktop', wreck)
    const phone  = createSeabirds(skerry, wind.direction, WORLD_SEED, 'mobile', wreck)
    const heads  = [ bones.stem.at(-1)!, bones.mast[1], ...bones.frames.flatMap(frame => [ ...frame.low, ...frame.high ]) ]

    expect(birds.aboard.length).toBe(0)
    expect(aboard.scarfs).toEqual(birds.scarfs)
    expect(aboard.aboard.length).toBe(4)
    expect(phone.aboard.length).toBe(2)
    expect(findPerches(bones, ground.waterLevel).length).toBeGreaterThanOrEqual(4)

    // The highest of her is her mast's stump, and a bird has it.
    expect(aboard.aboard[0]).toMatchObject({ x: bones.mast[1][0], y: bones.mast[1][1], z: bones.mast[1][2] })

    aboard.aboard.forEach((scarf, index) => {
      expect(heads.some(([ x, y, z ]) => Math.hypot(x - scarf.x, y - scarf.y, z - scarf.z) < 1e-6)).toBe(true)
      expect(scarf.y).toBeGreaterThan(ground.waterLevel + 0.6)
      expect(aboard.stance(scarf, 10, elevationAt(10), stance).spread).toBeGreaterThan(0.99)

      for (const other of aboard.aboard.slice(index + 1))
        expect(Math.hypot(scarf.x - other.x, scarf.y - other.y, scarf.z - other.z)).toBeGreaterThan(1.5)
    })
  })

  test('they sleep by night with their heads laid back', () => {
    const eider = birds.eiders[0]!

    expect(birds.afloat(eider, 10, 12, afloat).tucked).toBe(0)
    expect(birds.afloat(eider, 10, -20, afloat).tucked).toBe(1)
  })
})
