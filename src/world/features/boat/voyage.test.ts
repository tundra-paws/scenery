// src/world/features/boat/voyage.test.ts
import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'

import { createWorldTour } from '../../../rig/route.ts'
import { tourPose } from '../../../rig/tour.ts'
import { DAY, elevationAt } from '../../shared/daylight.ts'
import { createGround } from '../../shared/ground.ts'
import type { Glide } from '../../shared/gulls.ts'
import { lampLevel } from '../../shared/lamps.ts'
import { createPath } from '../../shared/path.ts'
import { createPier } from '../../shared/pier.ts'
import { createSkerry } from '../../shared/skerry.ts'
import { createTide } from '../../shared/tide.ts'
import { createWind } from '../../shared/wind.ts'
import { findView, resolveView } from '../../views.ts'
import type { Pose } from '../../views.ts'
import { WORLD_SEED } from '../../world.ts'
import { createFollowers } from './followers.ts'
import { DRAFT, LENGTH, LUG, MAST } from './hull.ts'
import { berthAt, findMooring } from './mooring.ts'
import { clothAt } from './sail.ts'
import { FULL, HOME_AT, createVoyage } from './voyage.ts'
import type { Sailing } from './voyage.ts'


const ground  = createGround({ seed: WORLD_SEED })
const path    = createPath(ground)
const wind    = createWind()
const tide    = createTide(ground.waterLevel)
const mooring = findMooring(ground, path, wind)
const voyage  = createVoyage(mooring, wind)
const tour    = createWorldTour(ground, path)

/** A second well after she has swung to her anchor again. */
const HOME = HOME_AT + 12

function blank (): Sailing {
  return { x: 0, z: 0, heave: 0, yaw: 0, pitch: 0, roll: 0, way: 0, set: 0, swing: 0, weighed: false }
}

/** The shorter way round from one heading to another. */
function turned (from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from))
}

/** Every `step` seconds of her time away, from a little before she weighs to a little after she is home. */
function* away (step: number): Generator<number> {
  for (let time = voyage.weighs - 3; time < voyage.weighs + voyage.away + 12; time += step)
    yield time
}

describe('the boat\'s round of the bay', () => {
  test('is a pure function of time, and the same every day', () => {
    const first = voyage.at(voyage.weighs + 31.7, blank())

    voyage.at(2, blank())
    voyage.at(800, blank())

    expect(voyage.at(voyage.weighs + 31.7, blank())).toEqual(first)

    const tomorrow = voyage.at(voyage.weighs + 31.7 + DAY, blank())

    expect(tomorrow.x).toBeCloseTo(first.x, 6)
    expect(tomorrow.z).toBeCloseTo(first.z, 6)
    expect(tomorrow.set).toBeCloseTo(first.set, 6)
  })

  test('is an afternoon\'s: she lies to her anchor all night and all morning, as she always did', () => {
    const lying = blank()
    const berth = blank()

    expect(voyage.away).toBeGreaterThan(60)
    expect(voyage.away).toBeLessThan(140)
    expect(voyage.length).toBeGreaterThan(150)

    for (let time = HOME; time < voyage.weighs; time += 0.5) {
      voyage.at(time, lying)
      berthAt(mooring, wind, time, berth)

      expect(voyage.under(time)).toBe(false)
      expect(lying.weighed).toBe(false)
      expect(lying).toMatchObject({ x: berth.x, z: berth.z, yaw: berth.yaw, roll: berth.roll, way: 0, set: 0, swing: 0 })
    }

    // Home before her riding light is lit, and not away till it is long out.
    for (const time of away(1))
      expect(lampLevel(time)).toBe(0)
  })

  test('never jumps: she gathers way, turns as a boat turns, and comes to rest', () => {
    const last = voyage.at(voyage.weighs - 3, blank())
    const next = blank()

    let best = 0

    for (const time of away(1 / 60)) {
      voyage.at(time, next)

      const pace = Math.hypot(next.x - last.x, next.z - last.z) * 60

      expect(pace).toBeLessThan(FULL * 1.02)
      // Her sharpest turn is the last: put head to wind, she comes round in three seconds.
      expect(Math.abs(turned(last.yaw, next.yaw)) * 60).toBeLessThan(0.75)
      expect(Math.abs(next.roll - last.roll) * 60).toBeLessThan(0.5)
      expect(Math.abs(next.swing - last.swing) * 60).toBeLessThan(1.6)
      expect(Math.abs(next.roll)).toBeLessThan(0.3)

      best = Math.max(best, pace)

      Object.assign(last, next)
    }

    expect(best).toBeGreaterThan(FULL * 0.95)
  })

  test('has water under her at the bottom of the ebb all the way, and keeps off the skerry, the pier and the small boat', () => {
    const pier   = createPier(ground, path, wind)
    const skerry = createSkerry(ground, WORLD_SEED, 'desktop')
    const sailed = blank()

    for (const time of away(0.1)) {
      voyage.at(time, sailed)

      for (const end of [ -1, 0, 1 ]) {
        const x = sailed.x + Math.cos(sailed.yaw) * end * LENGTH / 2
        const z = sailed.z - Math.sin(sailed.yaw) * end * LENGTH / 2

        expect(tide.low - ground.heightAt(x, z)).toBeGreaterThan(DRAFT * 2)
        expect(skerry.distanceTo(x, z)).toBeGreaterThan(2.5)
        expect(pier.distanceTo(x, z)).toBeGreaterThan(1.4)
        expect(Math.hypot(x - pier.tender.x, z - pier.tender.z)).toBeGreaterThan(4.4)
      }
    }
  })

  test('is nowhere near the tour\'s camera while it is there', () => {
    const pose: Pose = { position: [ 0, 0, 0 ], target: [ 0, 0, 0 ]}
    const sailed     = blank()

    for (const time of away(0.1)) {
      voyage.at(time, sailed)
      tourPose(tour, time, pose)

      // Well over a length off, once she is clear of her berth: the leg in to `infield` passes nearer that, and always did.
      const far = Math.hypot(pose.position[0] - sailed.x, pose.position[2] - sailed.z)

      expect(far).toBeGreaterThan(Math.hypot(sailed.x - mooring.rest.x, sailed.z - mooring.rest.z) > LENGTH ? LENGTH * 1.5 : 5)
    }
  })

  test('carries her sail full on the side the wind puts it, eased as far as the wind is free, and lies over from it', () => {
    const sailed = blank()

    let port      = 0
    let starboard = 0

    for (const time of away(0.5)) {
      voyage.at(time, sailed)

      const across = wind.direction[0] * Math.sin(sailed.yaw) + wind.direction[1] * Math.cos(sailed.yaw)
      const upwind = -(wind.direction[0] * Math.cos(sailed.yaw) - wind.direction[1] * Math.sin(sailed.yaw))

      expect(sailed.set).toBeGreaterThanOrEqual(0)
      expect(sailed.set).toBeLessThanOrEqual(1)

      // Head to wind nothing draws.
      if (upwind > 0.95)
        expect(sailed.set).toBeLessThan(0.05)

      if (sailed.set > 0.9 && Math.abs(across) > 0.4) {
        expect(Math.sign(sailed.swing)).toBe(Math.sign(across))
        expect(Math.abs(sailed.swing)).toBeGreaterThan(0.25)
        expect(Math.abs(sailed.swing)).toBeLessThan(1.2)
        expect(sailed.roll * Math.sign(across)).toBeGreaterThan(0.02)
        expect(sailed.weighed).toBe(true)

        port      += across < 0 ? 1 : 0
        starboard += across > 0 ? 1 : 0
      }
    }

    // Out on the one tack and home on the other.
    expect(port).toBeGreaterThan(20)
    expect(starboard).toBeGreaterThan(20)
  })

  test('is coming in to her anchor at second ten, in `hero`, her sail full', () => {
    const sailed = voyage.at(10, blank())

    expect(voyage.under(10)).toBe(true)
    expect(sailed.way).toBeGreaterThan(0.5)
    expect(sailed.set).toBeGreaterThan(0.9)
    expect(sailed.weighed).toBe(true)
    expect(Math.hypot(sailed.x - mooring.rest.x, sailed.z - mooring.rest.z)).toBeLessThan(LENGTH)

    for (const aspect of [ 16 / 10, 16 / 9 ]) {
      const camera               = new THREE.PerspectiveCamera(55, aspect, 0.5, 3000)
      const { position, target } = resolveView(findView('hero')!, ground)

      camera.position.set(...position)
      camera.lookAt(...target)
      camera.updateMatrixWorld()

      // Her bow, the middle of her rail and her masthead: in the picture, low in the middle of it. Her stern is nearest, and may be under its edge.
      for (const [ end, up ] of [[ 1, 0.7 ], [ 0, 0.7 ], [ 0, MAST.top ]] as const) {
        const seen = new THREE.Vector3(sailed.x + Math.cos(sailed.yaw) * end * LENGTH / 2, tide.at(10) + up, sailed.z - Math.sin(sailed.yaw) * end * LENGTH / 2).project(camera)

        expect(Math.abs(seen.x)).toBeLessThan(0.45)
        expect(seen.y).toBeGreaterThan(-0.99)
        expect(seen.y).toBeLessThan(0)
      }
    }
  })
})

describe('the sail, drawing', () => {
  const at = (u: number, v: number, time: number, set: number, swing: number): THREE.Vector3 => clothAt(u, v, time, 0.5, Math.sign(swing) || 1, new THREE.Vector3(), set, swing)

  test('swings about the mast: its clew away to leeward, its head not so far, its tack nowhere', () => {
    for (const swing of [ -0.9, -0.4, 0.4, 0.9 ])
      for (let time = 0; time < 20; time += 0.7) {
        const clew   = at(1, 1, time, 1, swing)
        const peak   = at(1, 0, time, 1, swing)
        const tack   = at(0, 1, time, 1, swing)
        const throat = at(0, 0, time, 1, swing)

        expect(clew.z * Math.sign(swing)).toBeGreaterThan(1)
        expect(Math.abs(peak.z)).toBeLessThan(Math.abs(clew.z))
        expect(peak.z * Math.sign(swing)).toBeGreaterThan(0.3)
        expect(Math.abs(tack.z)).toBeLessThan(0.3)

        // What is forward of the mast goes the other way, and the yard keeps its length.
        expect(throat.z * Math.sign(swing)).toBeLessThan(0)
        expect(throat.distanceTo(peak)).toBeCloseTo(Math.hypot(LUG.peak[0] - LUG.throat[0], LUG.peak[1] - LUG.throat[1]), 6)
        expect(peak.y).toBeCloseTo(LUG.peak[1], 9)
      }
  })

  test('is full: a belly to leeward of the straight line from luff to leech, and all but still', () => {
    let moved = 0
    let shook = 0

    for (const swing of [ -0.7, 0.7 ])
      for (let time = 0; time < 20; time += 0.05) {
        const luff  = at(0, 0.6, time, 1, swing)
        const leech = at(1, 0.6, time, 1, swing)
        const belly = at(0.45, 0.6, time, 1, swing)

        expect((belly.z - (luff.z + leech.z) / 2) * Math.sign(swing)).toBeGreaterThan(0.1)

        moved = Math.max(moved, at(0.8, 0.9, time, 1, swing).distanceTo(at(0.8, 0.9, time + 0.05, 1, swing)))
        shook = Math.max(shook, at(0.8, 0.9, time, 0, 0).distanceTo(at(0.8, 0.9, time + 0.05, 0, 0)))
      }

    expect(moved).toBeLessThan(shook * 0.4)
  })

  test('stays between the rail and the masthead, and never jumps as it fills and is eased', () => {
    let last = at(1, 1, 0, 0, 0)

    // From shaking to full over three seconds, the sheet eased as it fills.
    for (let frame = 1; frame < 60 * 5; frame += 1) {
      const part = Math.min(1, frame / 180)
      const next = at(1, 1, frame / 60, part, 0.9 * part)

      expect(next.distanceTo(last)).toBeLessThan(0.06)
      expect(next.y).toBeGreaterThan(0.75)
      expect(next.y).toBeLessThan(MAST.top)

      last = next
    }
  })
})

describe('the gulls that follow her', () => {
  const gulls = createFollowers(voyage, tide, wind.direction, WORLD_SEED, 'desktop')
  const held  = (): Glide => ({ x: 0, y: 0, z: 0, yaw: 0, bank: 0, pitch: 0, spread: 0 })

  test('are a few, fewer on a phone, and the same every time', () => {
    expect(gulls.birds.length).toBeGreaterThan(5)
    expect(createFollowers(voyage, tide, wind.direction, WORLD_SEED, 'mobile').birds.length).toBeLessThan(gulls.birds.length)
    expect(createFollowers(voyage, tide, wind.direction, WORLD_SEED, 'desktop').birds).toEqual(gulls.birds)
  })

  test('are none while she lies at her anchor', () => {
    for (let time = HOME_AT + 40; time < voyage.weighs + voyage.away * 0.4; time += 1.3)
      for (const bird of gulls.birds)
        expect(gulls.at(bird, time, elevationAt(time), held()).gone).toBe(1)
  })

  test('come in with her at second ten: over the sea astern of her, wings spread', () => {
    const boat = voyage.at(10, blank())

    for (const bird of gulls.birds) {
      const glide = gulls.at(bird, 10, elevationAt(10), held())
      const far   = Math.hypot(glide.x - boat.x, glide.z - boat.z)

      expect(glide.gone).toBe(0)
      expect(glide.spread).toBe(1)
      expect(far).toBeLessThan(LENGTH * 2.5)
      expect(glide.y - tide.at(10)).toBeGreaterThan(1.8)
      expect(glide.y - tide.at(10)).toBeLessThan(12)
      expect(ground.heightAt(glide.x, glide.z)).toBeLessThan(tide.at(10))

      // Never in her sail: clear of her masthead, or well astern of her mast.
      if (far < 3.2)
        expect(glide.y - tide.at(10)).toBeGreaterThan(MAST.top + 0.6)
    }
  })

  test('never jump, and keep out of the camera\'s way', () => {
    const pose: Pose = { position: [ 0, 0, 0 ], target: [ 0, 0, 0 ]}
    const last       = held()
    const next       = held()

    for (const bird of gulls.birds) {
      let before = 1

      for (let time = voyage.weighs + voyage.away * 0.4; time < voyage.weighs + voyage.away + 40; time += 1 / 60) {
        next.gone = 0
        gulls.at(bird, time, elevationAt(time), next)

        // A gull with somewhere to be does ten units a second.
        if (!next.gone && !before)
          expect(Math.hypot(next.x - last.x, next.y - last.y, next.z - last.z)).toBeLessThan(10 / 60)

        if (!next.gone) {
          const [ x, y, z ] = tourPose(tour, time, pose).position

          expect(Math.hypot(next.x - x, next.y - y, next.z - z)).toBeGreaterThan(3)
        }

        before = next.gone ?? 0

        Object.assign(last, next)
      }
    }
  })
})
