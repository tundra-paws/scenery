// src/world/shared/bow.test.ts
import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'

import { ASTERN, MORNING, SHOWER_BASE } from '../features/clouds/showers.ts'
import { createWorldTour } from '../../rig/route.ts'
import { tourPose } from '../../rig/tour.ts'
import { VIEWS, findView, resolveView } from '../views.ts'
import type { Pose } from '../views.ts'
import { WORLD_SEED } from '../world.ts'
import { PRIMARY, SECOND, THROUGH, VEIL, rainAlong } from './bow.ts'
import type { Rain } from './bow.ts'
import { sunAt } from './daylight.ts'
import { createGround } from './ground.ts'
import { RING } from './halo.ts'
import { createPath, findSummit } from './path.ts'
import { createWeather } from './weather.ts'
import { WEATHER_SPAN, createWind } from './wind.ts'


/** A shower's streaks reach about this far along the wind and across it (`grow` in `clouds/showers.ts`). */
const REACH = [ 34, 14 ] as const

/** A place brought back onto the weather's square, centred on the island. */
function wrapped (value: number): number {
  return ((value + WEATHER_SPAN / 2) % WEATHER_SPAN + WEATHER_SPAN) % WEATHER_SPAN - WEATHER_SPAN / 2
}

/** A camera at a pose, as wide as the gate's picture. */
function cameraAt (pose: Pose): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(55, 1280 / 720, 0.5, 3000)

  camera.position.set(...pose.position)
  camera.lookAt(...pose.target)
  camera.updateMatrixWorld()

  return camera
}

describe('the rain along a line of sight', () => {
  const wind = [ 1, 0 ] as const

  // Its cloud is upwind of the middle of its fall by the rain's lean: put there, the rain's middle is at the origin.
  const shower = { x: 80 * 0.16, z: 0, reach: [ 30, 10 ]} satisfies Rain

  test('is the chord through the shower, level with the sea', () => {
    // Across its middle, low enough to stay under the cloud: the whole width.
    expect(rainAlong([ 0, 5, -200 ], [ 0, 0, 1 ], [ shower ], wind, 80, 1)).toBeCloseTo(20, 4)

    // Along it, clear of the lean of its fall: the whole length.
    expect(rainAlong([ -300, 5, 0 ], [ 1, 0, 0 ], [ shower ], wind, 80, 1)).toBeCloseTo(60, 4)
  })

  test('is none beside it, behind the eye, over the cloud or under the sea', () => {
    expect(rainAlong([ 0, 5, -200 ], [ 1, 0, 0 ], [ shower ], wind, 80, 1)).toBe(0)
    expect(rainAlong([ 0, 5, -200 ], [ 0, 0, -1 ], [ shower ], wind, 80, 1)).toBe(0)
    expect(rainAlong([ 0, 5, -200 ], [ 0, Math.SQRT1_2, Math.SQRT1_2 ], [ shower ], wind, 80, 1)).toBe(0)
    expect(rainAlong([ 0, 5, -200 ], [ 0, -Math.SQRT1_2, Math.SQRT1_2 ], [ shower ], wind, 80, 1)).toBe(0)
  })

  test('thins toward the shower\'s edge, and is wider than the streaks by the fine rain round them', () => {
    const middle = rainAlong([ 0, 5, -200 ], [ 0, 0, 1 ], [ shower ], wind, 80)
    const edge   = rainAlong([ 80, 5, -200 ], [ 0, 0, 1 ], [ shower ], wind, 80)

    expect(middle).toBeCloseTo(20 * VEIL, 4)
    expect(edge).toBeGreaterThan(0)
    expect(edge).toBeLessThan(middle / 3)
    expect(rainAlong([ 80, 5, -200 ], [ 0, 0, 1 ], [ shower ], wind, 80, 1)).toBe(0)
  })

  test('adds up through one shower behind another', () => {
    const two = [ shower, { ...shower, z: 100 }]

    expect(rainAlong([ 0, 5, -200 ], [ 0, 0, 1 ], two, wind, 80, 1)).toBeCloseTo(40, 4)
  })
})

describe('the sky\'s own lights', () => {
  const ground = createGround({ seed: WORLD_SEED })
  const wind   = createWind()
  const tour   = createWorldTour(ground, createPath(ground))

  /** The two showers a bow stands in, where each is at `time` seconds. */
  const showersAt = (time: number): Rain[] => [{ ...ASTERN, at: 10 }, MORNING ].map(shower => {
    const typed = wind.driftAt(shower.at)
    const now   = wind.driftAt(time)

    return { x: wrapped(wrapped(shower.x - typed[0]) + now[0]), z: wrapped(wrapped(shower.z - typed[1]) + now[1]), reach: REACH }
  })

  /** A way into the sky `away` degrees from `centre`, `round` degrees round it from level on the right, over the top. */
  const ringed = (centre: THREE.Vector3, away: number, round: number): THREE.Vector3 => {
    const level = new THREE.Vector3(0, 1, 0).cross(centre)
      .normalize()
    const lift = centre.clone().cross(level)
    const turn = THREE.MathUtils.degToRad(round)
    const out  = THREE.MathUtils.degToRad(away)

    return centre.clone().multiplyScalar(Math.cos(out))
      .add(level.multiplyScalar(Math.cos(turn) * Math.sin(out)))
      .add(lift.multiplyScalar(Math.sin(turn) * Math.sin(out)))
  }

  /** Where a way into the sky is in a camera's picture, each axis from -1 to 1. */
  const seen = (camera: THREE.PerspectiveCamera, way: THREE.Vector3): THREE.Vector3 => way.clone().multiplyScalar(500)
    .add(camera.position)
    .project(camera)

  /** How much rain the bow's colours have behind them at `time`, from a pose, `round` degrees round the bow. */
  const rainOnBow = (pose: Pose, time: number, round: number): number => {
    const way = ringed(sunAt(time, new THREE.Vector3()).negate(), PRIMARY - 1.5, round)

    return rainAlong(pose.position, [ way.x, way.y, way.z ], showersAt(time), wind.direction, SHOWER_BASE)
  }

  test('the bows stand where water turns the light, and the second outside the first', () => {
    expect(PRIMARY).toBeGreaterThan(40)
    expect(PRIMARY).toBeLessThan(43)
    expect(SECOND).toBeGreaterThan(PRIMARY + 6)
    expect(RING).toBe(22)
  })

  test('from `hero` at second ten the sun is in the picture and its ring goes up over the cairn', () => {
    const camera = cameraAt(resolveView(findView('hero')!, ground))
    const sun    = sunAt(10, new THREE.Vector3())
    const disc   = seen(camera, sun)
    const summit = findSummit(ground)
    const cairn  = new THREE.Vector3(summit.x, ground.heightAt(summit.x, summit.z) + 6, summit.z).project(camera)

    expect(Math.abs(disc.x)).toBeLessThan(0.9)
    expect(Math.abs(disc.y)).toBeLessThan(0.9)

    // The quarter of the ring on the cairn's side of the sun, from a third
    // of the way up it to near its top, is all in the picture.
    for (let round = 105; round <= 150; round += 5) {
      const at = seen(camera, ringed(sun, RING, round))

      expect(at.x).toBeGreaterThan(disc.x)
      expect(Math.abs(at.x)).toBeLessThan(0.95)
      expect(at.y).toBeGreaterThan(disc.y)
      expect(at.y).toBeLessThan(0.98)
    }

    // And it comes down to the hill between the sun and a little past the cairn.
    const foot = seen(camera, ringed(sun, RING, 168))

    expect(foot.x).toBeGreaterThan(disc.x)
    expect(foot.x).toBeLessThan(cairn.x + 0.25)
  })

  test('at second ten a shower stands astern with the foot of a bow in it, in `seaward`\'s picture', () => {
    const [ astern ] = showersAt(10)
    const pose       = resolveView(findView('seaward')!, ground)
    const camera     = cameraAt(pose)
    const centre     = sunAt(10, new THREE.Vector3()).negate()

    expect(astern!.x).toBeCloseTo(ASTERN.x, 6)
    expect(astern!.z).toBeCloseTo(ASTERN.z, 6)

    // The bow's right leg, from the sea up: in rain, and in the picture.
    for (const round of [ 166, 162, 158 ]) {
      const at = seen(camera, ringed(centre, PRIMARY - 1.5, round))

      expect(rainOnBow(pose, 10, round)).toBeGreaterThan(THROUGH)
      expect(Math.abs(at.x)).toBeLessThan(0.6)
      expect(Math.abs(at.y)).toBeLessThan(0.9)
    }

    // It is behind every view that looks at the island from the south and east.
    for (const name of [ 'hero', 'mirror', 'landing', 'island', 'skerry', 'boat', 'pier' ]) {
      const from = cameraAt(resolveView(findView(name)!, ground))
      const at   = new THREE.Vector3(astern!.x, SHOWER_BASE, astern!.z).project(from)

      expect(at.z > 1 || Math.abs(at.x) > 1.4).toBe(true)
    }
  })

  test('on the first morning a shower comes up the west side, and the bow stands in it from `east` and `skerry`', () => {
    for (const name of [ 'east', 'skerry' ]) {
      const index  = VIEWS.findIndex(view => view.name === name)
      const time   = tour.starts[index]! + tour.dwell / 2
      const pose   = tourPose(tour, time, { position: [ 0, 0, 0 ], target: [ 0, 0, 0 ]})
      const camera = cameraAt(pose)
      const centre = sunAt(time, new THREE.Vector3()).negate()

      let lit = 0

      for (let round = 20; round <= 160; round += 5) {
        const at = seen(camera, ringed(centre, PRIMARY - 1.5, round))

        if (at.z < 1 && Math.abs(at.x) < 0.95 && Math.abs(at.y) < 0.95 && rainOnBow(pose, time, round) > THROUGH * 0.8)
          lit += 5
      }

      // A good third of the whole bow is in the picture with rain behind it.
      expect(lit).toBeGreaterThanOrEqual(50)
    }
  })

  test('neither rains on the island before the first postcards, and the morning one does when it comes', () => {
    const weather = createWeather(wind)

    weather.fall(showersAt(0).map(shower => {
      const now = wind.driftAt(0)

      return { x: wrapped(shower.x - now[0]), z: wrapped(shower.z - now[1]), reach: REACH }
    }))

    for (let time = -400; time <= 60; time += 1)
      expect(weather.rainAt(time)).toBe(0)

    expect(weather.wetAt(10)).toBe(0)
    expect(weather.rainAt(MORNING.at)).toBeGreaterThan(0.2)

    // The morning one is still out in the haze when the visit opens.
    const [ , morning ] = showersAt(10)

    expect(Math.hypot(morning!.x, morning!.z)).toBeGreaterThan(700)
  })
})
