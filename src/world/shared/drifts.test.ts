// src/world/shared/drifts.test.ts
import { describe, expect, test } from 'bun:test'
import type { QualityTier } from 'threejs-scenes'
import { getQualitySettings } from 'threejs-scenes/core'

import { VIEWS, resolveView } from '../views.ts'
import { WORLD_SEED, createWorld } from '../world.ts'
import type { World } from '../world.ts'
import { DEEPEST, DRIFT_EDGE, layDrifts } from './drifts.ts'
import type { Drifts } from './drifts.ts'


/** The drifts as the terrain lays them, for a world. */
function laidOn (world: World): Drifts {
  return layDrifts({
    tier:       world.quality.tier,
    lee:        world.wind.direction,
    walls:      world.solids.walls,
    floors:     world.solids.floors,
    waterLevel: world.ground.waterLevel,
    heightAt:   world.grid.heightAt,
    pathAt:     world.path.distanceTo,
    burnAt:     world.burn.distanceTo,
  })
}

describe('the drifts', () => {
  const world                          = createWorld({ seed: WORLD_SEED, quality: getQualitySettings('desktop') })
  const { ground, grid, path, burn }   = world
  const drifts                         = laidOn(world)
  const { positions, depths, indices } = drifts
  const places                         = depths.map((depth, index) => ({ x: positions[index * 3]!, y: positions[index * 3 + 1]!, z: positions[index * 3 + 2]!, depth }))
  const lying                          = places.filter(place => place.depth > 0)

  test('lie against the walls: on both sides of the dykes, and deepest in their lee', () => {
    const [ lx, lz ] = world.wind.direction

    // Every place with any depth is within a tail's length of a wall.
    for (const { x, z } of lying)
      expect(world.solids.walls.some(wall => Math.hypot(x - (wall.ax + wall.bx) / 2, z - (wall.az + wall.bz) / 2) < Math.hypot(wall.bx - wall.ax, wall.bz - wall.az) / 2 + DEEPEST * 7)).toBe(true)

    // Downwind of the infield's walls and upwind of them: more snow lies downwind.
    type PlaceType = { x: number, z: number }

    const side = (place: PlaceType): number => {
      const nearest = world.solids.walls.reduce((best, wall) => {
        const far = Math.hypot(place.x - (wall.ax + wall.bx) / 2, place.z - (wall.az + wall.bz) / 2)

        return far < best.far ? { far, wall } : best
      }, { far: Infinity, wall: world.solids.walls[0]! })

      return (place.x - (nearest.wall.ax + nearest.wall.bx) / 2) * lx + (place.z - (nearest.wall.az + nearest.wall.bz) / 2) * lz
    }

    const lee      = lying.filter(place => side(place) > 0.5).reduce((sum, place) => sum + place.depth, 0)
    const windward = lying.filter(place => side(place) < -0.5).reduce((sum, place) => sum + place.depth, 0)

    expect(windward).toBeGreaterThan(0)
    expect(lee).toBeGreaterThan(windward * 1.5)
    expect(lying.length).toBeGreaterThan(600)
  })

  test('are never deeper than a dyke is tall, and lie on the drawn land, tucked under it where they have no depth', () => {
    for (const { x, y, z, depth } of places) {
      expect(depth).toBeGreaterThanOrEqual(0)
      expect(depth).toBeLessThanOrEqual(DEEPEST)
      expect(y - grid.heightAt(x, z) - depth).toBeCloseTo(-0.07, 6)
    }

    expect(Math.max(...depths)).toBeGreaterThan(0.6)
  })

  test('keep off the strand, the path, the burn and every floor indoors', () => {
    for (const { x, z } of lying) {
      expect(grid.heightAt(x, z) - ground.waterLevel).toBeGreaterThan(0.9)
      expect(path.distanceTo(x, z)).toBeGreaterThan(1.1)
      expect(burn.distanceTo(x, z)).toBeGreaterThan(0.9)
    }

    // Nothing has blown in at the house's door or the mill's: not on their floors.
    for (const floor of world.solids.floors)
      for (const { x, z } of lying) {
        const dx = x - floor.x
        const dz = z - floor.z

        expect(Math.abs(dx * floor.along[0] + dz * floor.along[1]) < floor.halfAlong && Math.abs(dz * floor.along[0] - dx * floor.along[1]) < floor.halfAcross).toBe(false)
      }
  })

  test('stand in front of no camera: none comes near a postcard\'s eye where it is taken from', () => {
    for (const view of VIEWS) {
      const { position } = resolveView(view, ground)

      for (const { x, y, z } of lying)
        if (Math.hypot(x - position[0], z - position[2]) < 1.5)
          expect(y).toBeLessThan(position[1] - 0.3)
    }
  })

  test('every triangle faces up, and has depth at one corner at least', () => {
    expect(indices.length % 3).toBe(0)

    for (let at = 0; at < indices.length; at += 3) {
      const [ a, b, c ] = [ places[indices[at]!]!, places[indices[at + 1]!]!, places[indices[at + 2]!]! ]

      // The normal's height: (b - a) x (c - a), its y.
      expect((b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z)).toBeGreaterThanOrEqual(0)
    }

    for (let at = 0; at < indices.length; at += 6)
      expect(indices.slice(at, at + 6).some(index => depths[index]! > 0)).toBe(true)
  })

  test('are the same every time, and fewer on a phone: inside what the land has room for', () => {
    expect(laidOn(world)).toEqual(drifts)

    const counts = ([ 'mobile', 'desktop', 'highEnd' ] as QualityTier[]).map(tier => laidOn(createWorld({ seed: WORLD_SEED, quality: getQualitySettings(tier) })).indices.length / 3)

    expect(counts[0]).toBeLessThan(1000)
    expect(counts[1]).toBeLessThan(3000)
    expect(counts[0]).toBeLessThan(counts[1]! / 2)
    expect(counts[0]).toBeGreaterThan(300)
  })

  test('thawed, none of one shows: every place on it goes under the land', () => {
    for (const { x, y, z, depth } of places)
      expect(y - (depth + DRIFT_EDGE)).toBeLessThan(grid.heightAt(x, z) - 0.2)
  })
})
