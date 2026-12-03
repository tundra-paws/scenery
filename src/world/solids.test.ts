// src/world/solids.test.ts
import { describe, expect, test } from 'bun:test'
import { getQualitySettings } from 'threejs-scenes/core'

import { EYE } from '../rig/step.ts'
import { TOWER, WELL } from './features/pier/plan.ts'
import { placeTower } from './features/pier/tower.ts'
import { MILL_DEEP, MILL_DOOR, MILL_LONG, MILL_ROOM_HALF_DEEP, MILL_ROOM_HALF_LONG } from './shared/mill.ts'
import type { Waypoint } from './shared/path.ts'
import { ROOM_HALF_DEEP, ROOM_HALF_LONG, SHELTER_LONG } from './shared/shelter.ts'
import { BODY } from './shared/solid.ts'
import type { Stood } from './shared/solid.ts'
import { VIEWS, resolveView } from './views.ts'
import { WORLD_SEED, createWorld } from './world.ts'


describe('what is solid on the island', () => {
  const world                                                  = createWorld({ seed: WORLD_SEED, quality: getQualitySettings('desktop') })
  const { ground, solids, shelter, mill, pier, infield, path } = world
  const tower                                                  = placeTower(pier)

  /** Walk on the ground from a place toward another and on past it, a pace at a time, and say where it ends. */
  function walk (from: Waypoint, toward: Waypoint, far: number, pace = 0.15): Stood {
    const long    = Math.hypot(toward.x - from.x, toward.z - from.z) || 1
    const heading = [ (toward.x - from.x) / long, (toward.z - from.z) / long ] as const
    const at      = { x: from.x, z: from.z }

    for (let gone = 0; gone < far; gone += pace)
      solids.keepOut(at.x, at.z, at.x + heading[0] * pace, at.z + heading[1] * pace, solids.floorAt(at.x, at.z, ground.heightAt(at.x, at.z)) ?? ground.heightAt(at.x, at.z), at)

    return at
  }

  /** Where a place in the world is in a building's own frame. */
  function within (frame: Waypoint & { place (across: number, along: number): Waypoint }, at: Stood): readonly [number, number] {
    const one        = frame.place(1, 0)
    const [ ax, az ] = [ one.x - frame.x, one.z - frame.z ]

    return [ (at.x - frame.x) * ax + (at.z - frame.z) * az, (at.z - frame.z) * ax - (at.x - frame.x) * az ]
  }

  test('the house is entered by its door: the way to it leads in, onto its floor', () => {
    const inside            = walk(shelter.place(0, SHELTER_LONG / 2 + 3), shelter.place(0, 0), 5)
    const [ across, along ] = within(shelter, inside)

    expect(Math.abs(across)).toBeLessThan(ROOM_HALF_DEEP)
    expect(Math.abs(along)).toBeLessThan(ROOM_HALF_LONG)
    expect(solids.floorAt(inside.x, inside.z, 99)).toBe(shelter.floor)
  })

  test('and by nowhere else: its other three walls and the gable beside the door turn a walker', () => {
    // Square at each wall: aslant at the gable, a walker slides along it to the door, and is right to.
    for (const [ from, toward ] of [[ shelter.place(6, 0), shelter.place(0, 0) ], [ shelter.place(-6, 1), shelter.place(0, 1) ], [ shelter.place(0.5, -8), shelter.place(0.5, 0) ], [ shelter.place(2, 8), shelter.place(2, 0) ], [ shelter.place(-2.1, 8), shelter.place(-2.1, 0) ]] as const) {
      const stopped = walk(from, toward, 9)

      expect(shelter.distanceTo(stopped.x, stopped.z)).toBeGreaterThan(0)
    }
  })

  test('whoever is in the room stays in it but for the door', () => {
    for (const toward of [ shelter.place(9, 0), shelter.place(-9, 0), shelter.place(0, -9) ]) {
      const [ across, along ] = within(shelter, walk(shelter.place(0, 0), toward, 9))

      expect(Math.abs(across)).toBeLessThan(ROOM_HALF_DEEP)
      expect(Math.abs(along)).toBeLessThan(ROOM_HALF_LONG)
    }

    expect(shelter.distanceTo(...Object.values(walk(shelter.place(0, 0), shelter.place(0, 9), 9)) as [number, number])).toBeGreaterThan(1)
  })

  test('the mill is entered by its door, up onto its floor, and by nowhere else', () => {
    const inside            = walk(mill.place(-MILL_DEEP / 2 - 3, MILL_DOOR), mill.place(0, MILL_DOOR), 4)
    const [ across, along ] = within(mill, inside)

    expect(Math.abs(across)).toBeLessThan(MILL_ROOM_HALF_DEEP)
    expect(Math.abs(along)).toBeLessThan(MILL_ROOM_HALF_LONG)
    expect(solids.floorAt(inside.x, inside.z, 0)).toBe(mill.floor)

    for (const [ from, toward ] of [[ mill.place(-5, -0.5), mill.place(0, -0.5) ], [ mill.place(5, 0), mill.place(0, 0) ], [ mill.place(0, MILL_LONG / 2 + 3), mill.place(0, 0) ], [ mill.place(0.3, -MILL_LONG / 2 - 3), mill.place(0.3, 0) ]] as const) {
      const stopped = walk(from, toward, 9)

      expect(mill.distanceTo(stopped.x, stopped.z)).toBeGreaterThan(0)
    }
  })

  test('the light\'s tower is entered from the pier, by its door, and from the sea not at all', () => {
    const inside = walk(pier.place(pier.jetty.length - TOWER.back - 4, 0), tower, 4)
    const turned = walk({ x: tower.x + pier.seaward[0] * 4, z: tower.z + pier.seaward[1] * 4 }, tower, 4)

    expect(Math.hypot(inside.x - tower.x, inside.z - tower.z)).toBeLessThan(WELL.foot)
    expect(Math.hypot(turned.x - tower.x, turned.z - tower.z)).toBeGreaterThan(TOWER.foot)
  })

  test('the pier\'s deck is stood on, from its root to its head', () => {
    for (const along of [ 0.5, 4, 9, pier.jetty.length - 0.3 ]) {
      const { x, z } = pier.place(along, 0.6)

      expect(solids.floorAt(x, z, ground.heightAt(x, z))).toBe(Math.max(pier.jetty.deck, ground.heightAt(x, z)))
    }
  })

  test('a dyke turns a walker, and its gate lets one through', () => {
    const run    = infield.runs.reduce((longest, each) => each.length > longest.length ? each : longest)
    const middle = run[Math.floor(run.length / 2)]!
    const next   = run[Math.floor(run.length / 2) + 1]!
    const mid    = { x: (middle.x + next.x) / 2, z: (middle.z + next.z) / 2 }
    const long   = Math.hypot(next.x - middle.x, next.z - middle.z)
    const off    = [ -(next.z - middle.z) / long, (next.x - middle.x) / long ] as const
    const from   = { x: mid.x + off[0] * 3, z: mid.z + off[1] * 3 }
    const turned = walk(from, mid, 6)

    expect((turned.x - mid.x) * off[0] + (turned.z - mid.z) * off[1]).toBeGreaterThan(BODY)

    // Along the worn way through the field's gate, nothing is in the way.
    for (let index = 1; index < infield.track.length; index += 1) {
      const [ a, b ] = [ infield.track[index - 1]!, infield.track[index]! ]
      const at       = solids.keepOut(a.x, a.z, b.x, b.z, ground.heightAt(b.x, b.z), { x: 0, z: 0 })

      expect(Math.hypot(at.x - b.x, at.z - b.z)).toBeLessThan(1e-9)
    }
  })

  test('nothing stands in the path, or in the ways off it', () => {
    for (const way of [ path.points, shelter.spur, mill.spur, pier.way ])
      for (let index = 1; index < way.length; index += 1) {
        const [ a, b ] = [ way[index - 1]!, way[index]! ]
        const at       = solids.keepOut(a.x, a.z, b.x, b.z, ground.heightAt(b.x, b.z), { x: 0, z: 0 })

        expect(Math.hypot(at.x - b.x, at.z - b.z)).toBeLessThan(1e-9)
      }
  })

  test('no postcard is taken from inside a wall: a visitor who takes the camera there is not shoved', () => {
    for (const view of VIEWS) {
      const [ x, y, z ] = resolveView(view, ground).position
      const at          = solids.keepOut(x, z, x, z, y - EYE, { x: 0, z: 0 })

      expect([ view.name, Math.hypot(at.x - x, at.z - z) ]).toEqual([ view.name, 0 ])
    }
  })
})
