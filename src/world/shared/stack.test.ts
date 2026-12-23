// src/world/shared/stack.test.ts
import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'

import { createWorldTour } from '../../rig/route.ts'
import { tourDuration, tourPose } from '../../rig/tour.ts'
import { findView, resolveView } from '../views.ts'
import type { Pose } from '../views.ts'
import { WORLD_SEED } from '../world.ts'
import { sunAt } from './daylight.ts'
import { createGround } from './ground.ts'
import type { Glide } from './gulls.ts'
import { createPath } from './path.ts'
import { createStackGulls } from './stack-gulls.ts'
import { DOOR, PILLAR } from './stack-site.ts'
import { createStack } from './stack.ts'
import { RANGE } from './tide.ts'
import { createWind } from './wind.ts'

/** The shapes a postcard is taken at: the gallery's and the shots'. */
const ASPECTS = [ 16 / 9, 1.6 ] as const


describe('the stack', () => {
  const ground = createGround({ seed: WORLD_SEED })
  const stack  = createStack(ground, WORLD_SEED)
  const level  = ground.waterLevel

  /** A postcard's camera, at a picture's shape. */
  function cameraOf (name: string, aspect: number): THREE.PerspectiveCamera {
    const pose   = resolveView(findView(name)!, ground)
    const camera = new THREE.PerspectiveCamera(55, aspect, 0.5, 3000)

    camera.position.set(...pose.position)
    camera.lookAt(...pose.target)
    camera.updateMatrixWorld()

    return camera
  }

  /** Where a point falls in a camera's picture, each axis from -1 to 1. */
  function onScreen (camera: THREE.PerspectiveCamera, x: number, y: number, z: number): THREE.Vector3 {
    return new THREE.Vector3(x, y, z).project(camera)
  }

  test('is the same rock every time', () => {
    const again = createStack(ground, WORLD_SEED)

    expect(again.beds).toEqual(stack.beds)
    expect(again.ledges).toEqual(stack.ledges)
    expect(again.radiusAt(1.3, 12)).toBe(stack.radiusAt(1.3, 12))
  })

  test('stands in the sea at low water, its foot in the sea bed, its top well over the island\'s shore', () => {
    expect(ground.heightAt(PILLAR.x, PILLAR.z)).toBeLessThan(level - RANGE - 2)
    expect(stack.pillar.foot).toBeLessThan(ground.heightAt(PILLAR.x, PILLAR.z))
    expect(stack.pillar.top - level).toBe(PILLAR.tall)

    // Round its whole foot the sea is still there at the ebb.
    for (let angle = 0; angle < Math.PI * 2; angle += 0.2) {
      const reach = stack.radiusAt(angle, -RANGE) + 1

      expect(ground.heightAt(PILLAR.x + Math.cos(angle) * reach, PILLAR.z + Math.sin(angle) * reach)).toBeLessThan(level - RANGE)
    }

    // The door runs out from the beach: its landward end on the land, its seaward end in the sea.
    const end = DOOR.long / 2 - 1

    expect(ground.heightAt(DOOR.x + DOOR.run[0] * end, DOOR.z + DOOR.run[1] * end)).toBeGreaterThan(level - 0.5)
    expect(ground.heightAt(DOOR.x - DOOR.run[0] * end, DOOR.z - DOOR.run[1] * end)).toBeLessThan(level - RANGE)
  })

  test('narrows as it rises, and the door stands clear of it', () => {
    let foot = 0
    let top  = 0

    for (let angle = 0; angle < Math.PI * 2; angle += 0.1) {
      foot += stack.radiusAt(angle, 2)
      top  += stack.radiusAt(angle, PILLAR.tall - 1)
    }

    expect(top).toBeLessThan(foot * 0.8)

    // The door's seaward end is a stride off the pillar's foot.
    const end = DOOR.long / 2
    const x   = DOOR.x - DOOR.run[0] * end
    const z   = DOOR.z - DOOR.run[1] * end

    expect(Math.hypot(x - PILLAR.x, z - PILLAR.z) - Math.max(...PILLAR.radii) * 1.1 - DOOR.thick / 2).toBeGreaterThan(0.5)
  })

  test('stands on the left of the first view, whole, and clear of the low sun', () => {
    for (const aspect of ASPECTS) {
      const camera = cameraOf('hero', aspect)
      const sun    = sunAt(10, new THREE.Vector3()).multiplyScalar(1000)
        .add(camera.position)
        .project(camera)
      const [ mx, mz ] = stack.middleAt(PILLAR.tall)
      const top        = onScreen(camera, mx, stack.pillar.top, mz)
      const foot       = onScreen(camera, PILLAR.x, level, PILLAR.z)

      // In the frame, top and foot, on its left side.
      for (const point of [ top, foot ]) {
        expect(point.x).toBeGreaterThan(-0.97)
        expect(point.x).toBeLessThan(-0.5)
        expect(Math.abs(point.y)).toBeLessThan(1)
      }

      // Tall in it: a good part of the picture's height.
      expect(top.y - foot.y).toBeGreaterThan(0.35)

      // Left of the sun by more than its breadth, at that height.
      const breadth = onScreen(camera, mx + Math.max(...PILLAR.radii), stack.pillar.top, mz).x - top.x

      expect(sun.x - top.x).toBeGreaterThan(Math.abs(breadth) * 3)
    }
  })

  test('its postcard sees the pillar whole and the door beside it', () => {
    for (const aspect of ASPECTS) {
      const camera     = cameraOf('stack', aspect)
      const [ mx, mz ] = stack.middleAt(PILLAR.tall)
      const top        = onScreen(camera, mx, stack.pillar.top + 1, mz)
      const foot       = onScreen(camera, PILLAR.x, level, PILLAR.z)
      const hole       = onScreen(camera, DOOR.x + DOOR.run[0] * DOOR.hole.off, level + DOOR.hole.rise / 2, DOOR.z + DOOR.run[1] * DOOR.hole.off)

      expect(top.y).toBeLessThan(0.95)
      expect(foot.y).toBeGreaterThan(-0.95)
      expect(hole.x).toBeGreaterThan(foot.x + 0.15)
      expect(hole.x).toBeLessThan(0.9)
    }
  })

  test('is never flown into by the tour', () => {
    const tour     = createWorldTour(ground, createPath(ground))
    const at: Pose = { position: [ 0, 0, 0 ], target: [ 0, 0, 0 ]}

    for (let t = 0; t < tourDuration(tour); t += 0.05) {
      const [ x, y, z ] = tourPose(tour, t, at).position

      // Within two strides of any of it, two over its top.
      expect(y - stack.topNear(x, z, 2)).toBeGreaterThan(2)
    }
  })

  test('has ledges for the fulmars to stand on, on its face and over the spray', () => {
    expect(stack.ledges.length).toBeGreaterThanOrEqual(6)

    for (const [ x, y, z ] of stack.ledges) {
      const height     = y - level
      const [ mx, mz ] = stack.middleAt(height)
      const angle      = Math.atan2(z - mz, x - mx)

      expect(height).toBeGreaterThan(3)
      expect(Math.abs(Math.hypot(x - mx, z - mz) - stack.radiusAt(angle, height + 0.05))).toBeLessThan(0.6)
    }
  })

  test('is cut in flags and blocks: ledges under every bird, level for the snow, and coarser on a phone', () => {
    const corner   = new THREE.Vector3()
    const edge     = new THREE.Vector3()
    const other    = new THREE.Vector3()
    const normal   = new THREE.Vector3()
    const point    = new THREE.Vector3()
    const face     = new THREE.Triangle()
    const { rock } = stack

    let level   = 0
    let upright = 0
    let highest = -Infinity

    const stood = stack.ledges.map(() => false)

    expect(rock.length % 9).toBe(0)

    for (let at = 0; at < rock.length; at += 9) {
      face.set(corner.fromArray(rock, at), edge.fromArray(rock, at + 3), other.fromArray(rock, at + 6))
      face.getNormal(normal)
      highest = Math.max(highest, corner.y, edge.y, other.y)

      if (Math.min(corner.y, edge.y, other.y) < ground.waterLevel)
        continue

      // By area: what looks at the sky holds the snow, what stands is the bed's own edge.
      if (normal.y > 0.9)
        level += face.getArea()
      else if (Math.abs(normal.y) < 0.3)
        upright += face.getArea()

      // A bird stands on a face that looks up, not in the air over one.
      stack.ledges.forEach(([ x, y, z ], index) => {
        if (normal.y > 0.9 && Math.abs(face.closestPointToPoint(point.set(x, y, z), corner).y - y) < 0.15 && Math.hypot(corner.x - x, corner.z - z) < 0.01)
          stood[index] = true
      })
    }

    expect(highest).toBeLessThan(stack.pillar.top + 0.2)
    expect(stood.every(Boolean)).toBe(true)

    // Mostly a wall, with a tenth of it and more in ledges.
    expect(level).toBeGreaterThan(upright * 0.1)
    expect(level).toBeLessThan(upright)

    // A phone gets the same rock in under half the triangles, and still has its ledges.
    const phone = createStack(ground, WORLD_SEED, 'mobile')

    expect(phone.rock.length).toBeLessThan(rock.length * 0.5)
    expect(phone.ledges.length).toBeGreaterThanOrEqual(6)
    expect(phone.pillar).toEqual(stack.pillar)
  })

  test('has fulmars that go round it by day, off the rock, and are on its ledges by night', () => {
    const wind         = createWind()
    const gulls        = createStackGulls(stack, wind.direction, WORLD_SEED, 'desktop')
    const glide: Glide = { x: 0, y: 0, z: 0, yaw: 0, bank: 0, pitch: 0, spread: 0 }

    for (const gull of gulls.birds)
      for (let time = 0; time < 60; time += 0.5) {
        gulls.at(gull, time, 20, glide)

        if (gull.roost < 90) {
          const height     = glide.y - level
          const [ mx, mz ] = stack.middleAt(Math.min(PILLAR.tall, Math.max(0, height)))
          const angle      = Math.atan2(glide.z - mz, glide.x - mx)

          if (height < PILLAR.tall + 1)
            expect(Math.hypot(glide.x - mx, glide.z - mz) - stack.radiusAt(angle, height)).toBeGreaterThan(1.5)
        }

        gulls.at(gull, time, -20, glide)
        expect(stack.ledges.some(([ x, y, z ]) => Math.hypot(glide.x - x, glide.z - z) < 0.01 && Math.abs(glide.y - y) < 0.5)).toBe(true)
      }
  })
})
