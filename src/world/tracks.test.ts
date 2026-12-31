// src/world/tracks.test.ts
import { describe, expect, test } from 'bun:test'
import { getQualitySettings } from 'threejs-scenes/core'

import { distanceToSpan } from './shared/path.ts'
import { TRACKS, layTracks } from './shared/tracks.ts'
import { WORLD_SEED, createWorld } from './world.ts'


describe('the tracks across the snow', () => {
  const world = createWorld({ seed: WORLD_SEED, quality: getQualitySettings('desktop') })
  const laid  = layTracks()
  const paces = laid.flat()
  const clear = 0.55

  test('each is laid from its first place to its last', () => {
    laid.forEach((track, index) => {
      expect(track[0]).toEqual(TRACKS[index]![0]!)
      expect(track.at(-1)).toEqual(TRACKS[index]!.at(-1)!)
    })
  })

  test('no pace is in a wall, the house, a trunk or by a pole', () => {
    for (const { x, z } of paces) {
      for (const wall of world.solids.walls)
        expect(distanceToSpan(x, z, { x: wall.ax, z: wall.az }, { x: wall.bx, z: wall.bz })).toBeGreaterThan(wall.half + clear)

      for (const post of world.solids.posts)
        expect(Math.hypot(x - post.x, z - post.z)).toBeGreaterThan(post.radius + clear)

      for (const ring of world.solids.rings)
        expect(Math.hypot(x - ring.x, z - ring.z)).toBeGreaterThan(ring.radius + ring.half + clear)

      for (const pole of world.washing.poles)
        expect(Math.hypot(x - pole.x, z - pole.z)).toBeGreaterThan(clear)
    }
  })

  test('every pace is on dry land, over the tide\'s mark', () => {
    for (const { x, z } of paces)
      expect(world.ground.heightAt(x, z)).toBeGreaterThan(world.ground.waterLevel + 0.5)
  })
})
