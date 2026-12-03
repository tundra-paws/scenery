// src/world/features/hearth/insides.test.ts
import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'

import { createBurn } from '../../shared/burn.ts'
import { createGround } from '../../shared/ground.ts'
import { Interior } from '../../shared/hearth.ts'
import { createInfield } from '../../shared/infield.ts'
import { MILL_DEEP, MILL_LONG, createMill } from '../../shared/mill.ts'
import { createPath, findSummit } from '../../shared/path.ts'
import { createPier } from '../../shared/pier.ts'
import { createShelter } from '../../shared/shelter.ts'
import { createWind } from '../../shared/wind.ts'
import { findView, resolveView } from '../../views.ts'
import { WORLD_SEED } from '../../world.ts'
import { DOOR_TOP, RIDGE, TURN, WINDOW } from '../mill/plan.ts'
import { COURSE, STAIR, TOWER, WELL } from '../pier/plan.ts'
import { cutRound, isOpen, openingsOf, placeTower } from '../pier/tower.ts'
import { LAMP, STONES, createMillRoom } from './mill.ts'
import { createTowerStair } from './tower.ts'


const ground  = createGround({ seed: WORLD_SEED })
const summit  = findSummit(ground)
const path    = createPath(ground, summit)
const shelter = createShelter(ground, path)
const infield = createInfield(shelter)
const mill    = createMill(ground, path, createBurn(ground, path, [ infield.fold ]), infield)

/** Every corner of a geometry, as a place. */
function corners (geometry: THREE.BufferGeometry): THREE.Vector3[] {
  const position = geometry.getAttribute('position')

  return Array.from({ length: position.count }, (_, index) => new THREE.Vector3().fromBufferAttribute(position, index))
}

describe('what turns inside', () => {
  test('goes round its own upright wherever the whole is carried, and is lit as one', () => {
    const still = new Interior([{ at: [ 2, 1, 0 ], gain: 2, reach: 2 }], [])
    const moved = new Interior([{ at: [ 2, 1, 0 ], gain: 2, reach: 2 }], [])

    for (const room of [ still, moved ])
      room.turning([ 1, 0, 1 ], 2, () => room.drum([ 1, 0, 1 ], 0.5, 0.2, 8, new THREE.Color(0.5, 0.5, 0.5)))

    const carried = moved.build(new THREE.Matrix4().makeRotationY(0.7)
      .setPosition(10, 5, -3))
    const spin  = carried.getAttribute('aSpin')
    const pivot = new THREE.Vector3(1, 0, 1).applyMatrix4(new THREE.Matrix4().makeRotationY(0.7)
      .setPosition(10, 5, -3))

    for (let index = 0; index < spin.count; index += 1) {
      expect(spin.getX(index)).toBeCloseTo(pivot.x, 5)
      expect(spin.getY(index)).toBeCloseTo(pivot.z, 5)
      expect(spin.getZ(index)).toBe(2)
    }

    // Its lid is one light all over and its rim another, so nothing is seen to go round but its marks.
    const colour = still.build().getAttribute('color')
    const lights = new Set(corners(still.build()).flatMap((corner, index) => corner.y > 0.19 ? [ colour.getX(index).toFixed(5) ] : []))

    expect(lights.size).toBe(2)
  })
})

describe('the room inside the mill', () => {
  const stood = new THREE.Matrix4().makeRotationY(mill.yaw)
    .setPosition(mill.x, mill.floor, mill.z)
  const land  = (across: number, along: number): number => {
    const { x, z } = mill.place(across, along)

    return ground.heightAt(x, z) - mill.floor
  }
  const room  = createMillRoom(land, false, stood)

  /** A place in the world, in the mill's own frame: down the burn, up from the floor, along the ridge. */
  const inFrame = ({ x, y, z }: THREE.Vector3): readonly [number, number, number] => [ (x - mill.x) * mill.fall[0] + (z - mill.z) * mill.fall[1], y - mill.floor, (x - mill.x) * mill.ridge[0] + (z - mill.z) * mill.ridge[1] ]

  test('is the same room every time, and a plainer one on a phone', () => {
    const phone = createMillRoom(land, true, stood)

    expect(createMillRoom(land, false, stood).getAttribute('position').array).toEqual(room.getAttribute('position').array)
    expect(phone.getAttribute('position').count).toBeLessThan(room.getAttribute('position').count * 0.75)
    expect(phone.getAttribute('position').count).toBeGreaterThan(600)
  })

  test('is inside the mill: within its walls and under its roof, but for the doorway and the window', () => {
    for (const corner of corners(room)) {
      const [ across, up, along ] = inFrame(corner)

      expect(Math.abs(along)).toBeLessThan(MILL_LONG / 2)
      expect(Math.abs(across)).toBeLessThan(MILL_DEEP / 2 + 0.25)
      expect(up).toBeLessThan(RIDGE)
      expect(up).toBeGreaterThan(-1)

      // Out past the walls' own line only in the doorway, and in the window.
      if (across < -MILL_DEEP / 2)
        expect(up).toBeLessThan(DOOR_TOP + 0.1)

      if (across > MILL_DEEP / 2)
        expect(up > WINDOW.sill - 0.01 && up < WINDOW.head + 0.01 && along > WINDOW.from - 0.01 && along < WINDOW.to + 0.01).toBe(true)
    }
  })

  test('has a stone that turns with the wheel under the floor, and nothing else that does', () => {
    const spin    = room.getAttribute('aSpin')
    const axis    = mill.place(...STONES.at)
    const turning = corners(room).filter((_, index) => spin.getZ(index) !== 0)

    expect(turning.length).toBeGreaterThan(100)

    for (let index = 0; index < spin.count; index += 1)
      expect([ 0, Math.fround(-TURN) ]).toContain(spin.getZ(index))

    for (const corner of turning) {
      expect(Math.hypot(corner.x - axis.x, corner.z - axis.z)).toBeLessThan(STONES.radius + 0.01)
      expect(corner.y - mill.floor).toBeGreaterThan(STONES.bench + STONES.bed)
    }
  })

  test('shows its lamp to the bay: from `hero` the line to it goes through the window, and on to the wall, not the door', () => {
    const eye             = inFrame(new THREE.Vector3(...resolveView(findView('hero')!, ground).position))
    const through         = (MILL_DEEP / 2 - eye[0]) / (LAMP[0] - eye[0])
    const [ , up, along ] = [ 0, eye[1] + (LAMP[1] - eye[1]) * through, eye[2] + (LAMP[2] - eye[2]) * through ]

    expect(through).toBeLessThan(1)
    expect(along).toBeGreaterThan(WINDOW.from + 0.05)
    expect(along).toBeLessThan(WINDOW.to - 0.05)
    expect(up).toBeGreaterThan(WINDOW.sill + 0.1)
    expect(up).toBeLessThan(WINDOW.head - 0.1)
  })
})

describe('the stair inside the light\'s tower', () => {
  const pier     = createPier(ground, path, createWind())
  const tower    = placeTower(pier)
  const stair    = createTowerStair(tower, false)
  const openings = openingsOf(tower)

  test('is inside the tower: within its stones, from the deck to under the lantern', () => {
    for (const corner of corners(stair)) {
      expect(Math.hypot(corner.x - tower.x, corner.z - tower.z)).toBeLessThan(TOWER.foot)
      expect(corner.y).toBeGreaterThan(tower.foot - 0.01)
      expect(corner.y).toBeLessThan(tower.top + 0.01)
    }
  })

  test('climbs from the deck to the top, clear of the doorway until it is over a head', () => {
    const rise = TOWER.courses * COURSE / STAIR.steps

    for (let step = 0; step < STAIR.steps; step += 1) {
      const from = tower.door + STAIR.from + step * STAIR.turn

      // A step that comes round over the doorway again is higher than the doorway is.
      for (const angle of [ from, from + STAIR.turn / 2, from + STAIR.turn ])
        if (Math.abs(Math.atan2(Math.sin(angle - tower.door), Math.cos(angle - tower.door))) < TOWER.door + 0.1)
          expect((step + 1) * rise - STAIR.slab).toBeGreaterThan(TOWER.doorway * COURSE)
    }

    expect(STAIR.steps * rise).toBeCloseTo(tower.top - tower.foot, 9)
    expect(STAIR.steps * STAIR.turn).toBeGreaterThan(Math.PI * 2)
    expect(WELL.foot).toBeLessThan(TOWER.foot - 0.4)
  })

  test('has a doorway to the pier and a window to the sea, and the round is cut at both', () => {
    const cuts = cutRound(openings)

    expect(Math.cos(tower.door) * pier.seaward[0] + Math.sin(tower.door) * pier.seaward[1]).toBeCloseTo(-1, 9)
    expect(Math.cos(tower.window) * pier.seaward[0] + Math.sin(tower.window) * pier.seaward[1]).toBeCloseTo(1, 9)
    expect(cuts.at(-1)! - cuts[0]!).toBeCloseTo(Math.PI * 2, 9)

    for (const opening of openings) {
      expect(isOpen(openings, opening.at - opening.half, opening.at + opening.half, opening.foot, opening.head)).toBe(true)
      expect(isOpen(openings, opening.at - opening.half, opening.at + opening.half, opening.head, opening.head + 0.3)).toBe(false)
      expect(cuts.some(cut => Math.abs(Math.atan2(Math.sin(cut - opening.at + opening.half), Math.cos(cut - opening.at + opening.half))) < 1e-9)).toBe(true)
    }
  })

  test('is plainer on a phone, and still a stair', () => {
    const phone = createTowerStair(tower, true)

    // Its wall goes all the way up on both, to the lid under the lantern.
    for (const each of [ stair, phone ])
      expect(corners(each).filter(corner => Math.abs(corner.y - tower.top) < 1e-3 && Math.hypot(corner.x - tower.x, corner.z - tower.z) > WELL.top - 0.01).length).toBeGreaterThan(20)

    expect(phone.getAttribute('position').count).toBeLessThan(stair.getAttribute('position').count)
    expect(phone.getAttribute('position').count).toBeGreaterThan(STAIR.steps * 12)
  })
})
