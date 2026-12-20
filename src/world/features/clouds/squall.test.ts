// src/world/features/clouds/squall.test.ts
import { describe, expect, test } from 'bun:test'
import * as THREE from 'three'
import { createSeededRng } from 'threejs-scenes/primitives'

import { DAY } from '../../shared/daylight.ts'
import { createGround } from '../../shared/ground.ts'
import { findSummit } from '../../shared/path.ts'
import { WEATHER_SPAN, createWind } from '../../shared/wind.ts'
import { findView, resolveView } from '../../views.ts'
import { WORLD_SEED } from '../../world.ts'
import { PUFF_FLOOR } from './layout.ts'
import { STREAKS, createRainGeometry } from './rain.ts'
import { SHOWER_BASE, layOutShowers } from './showers.ts'
import { CELLS, SQUALL, SQUALL_BASE, layOutSquall } from './squall.ts'


/** How far out from the island's middle its land goes, give or take (`ISLAND` in `shared/weather.ts`). */
const ISLAND = 100

/** A place brought back onto the weather's square, centred on the island. */
function wrapped (value: number): number {
  return ((value + WEATHER_SPAN / 2) % WEATHER_SPAN + WEATHER_SPAN) % WEATHER_SPAN - WEATHER_SPAN / 2
}

describe('the squall', () => {
  const wind   = createWind()
  const drift  = wind.driftAt(10)
  const line   = (seed = 3): ReturnType<typeof layOutSquall> => layOutSquall({ rng: createSeededRng(seed).fork('test'), along: wind.direction, drift })
  const cells  = line()
  const across = [ -wind.direction[1], wind.direction[0] ] as const

  /** Where a cell is at `time` seconds. */
  type CellType = { x: number, z: number }

  const at = (cell: CellType, time: number): [number, number] => {
    const [ dx, dz ] = wind.driftAt(time)

    return [ wrapped(cell.x + dx), wrapped(cell.z + dz) ]
  }

  /** How near the island's middle the nearest cell is at `time`. */
  const nearest = (time: number): number => Math.min(...cells.map(cell => Math.hypot(...at(cell, time))))

  test('the same stream is the same squall', () => {
    expect(line()).toEqual(cells)
    expect(line(4)).not.toEqual(cells)
    expect(cells).toHaveLength(CELLS)
  })

  test('stands where the visit opens on it: a line across the wind, its middle at `SQUALL`', () => {
    const places = cells.map(cell => at(cell, 10))
    const middle = places[(CELLS - 1) / 2]!

    expect(Math.hypot(middle[0] - SQUALL.x, middle[1] - SQUALL.z)).toBeLessThan(30)

    // Each cell further along the line than the last, and none far off it along the wind.
    places.forEach(([ x, z ], index) => {
      const off = (x - SQUALL.x) * wind.direction[0] + (z - SQUALL.z) * wind.direction[1]

      expect(Math.abs(off)).toBeLessThan(30)

      if (index > 0) {
        const [ px, pz ] = places[index - 1]!

        expect((x - px) * across[0] + (z - pz) * across[1]).toBeGreaterThan(70)
      }
    })
  })

  test('is heavier than any shower: lower, flat under its foot, towering, its anvil downwind', () => {
    const showers = layOutShowers({ rng: createSeededRng(5).fork('test'), count: 5, along: wind.direction, drift })
    const highest = Math.max(...showers.flatMap(shower => shower.puffs.map(puff => puff.offset[1] + puff.scale[1])))

    for (const cell of cells) {
      expect(cell.y).toBeLessThan(SHOWER_BASE - 10)
      expect(Math.abs(cell.y - SQUALL_BASE)).toBeLessThanOrEqual(3)
      expect(cell.heft).toBe(1)

      const foot = cell.puffs.filter(puff => Math.abs(puff.offset[1] - puff.scale[1] * PUFF_FLOOR) < 1e-9)

      expect(foot.length).toBeGreaterThanOrEqual(5)

      const tops = cell.puffs.map(puff => puff.offset[1] + puff.scale[1])

      expect(Math.max(...tops)).toBeGreaterThan(highest * 2)

      // The anvil, the highest puffs, lies downwind of the foot.
      const head  = cell.puffs.filter(puff => puff.offset[1] > Math.max(...tops) * 0.6)
      type PuffType = { offset: readonly number[] }

      const ahead = (puff: PuffType): number => puff.offset[0] * wind.direction[0] + puff.offset[2] * wind.direction[1]

      expect(head.reduce((sum, puff) => sum + ahead(puff), 0) / head.length).toBeGreaterThan(foot.reduce((sum, puff) => sum + ahead(puff), 0) / foot.length + 10)
    }
  })

  test('went over the island just before the visit opened, and keeps off it the whole day after', () => {
    let over = false

    for (let time = -60; time < 0; time += 1)
      over ||= nearest(time) < cells[0]!.reach[0]

    expect(over).toBe(true)

    for (let time = 0; time <= DAY; time += 0.5)
      expect(nearest(time)).toBeGreaterThan(ISLAND + 20)
  })

  test('stands over the island\'s right-hand skyline in hero at second ten, and leaves the cairn its open sky', () => {
    const ground = createGround({ seed: WORLD_SEED })
    const pose   = resolveView(findView('hero')!, ground)
    const camera = new THREE.PerspectiveCamera(55, 1280 / 720, 0.5, 3000)

    camera.position.set(...pose.position)
    camera.lookAt(...pose.target)
    camera.updateMatrixWorld()

    const seen   = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z).project(camera)
    const summit = findSummit(ground)
    const cairn  = seen(summit.x, ground.heightAt(summit.x, summit.z) + 6, summit.z)

    const towers = cells.map(cell => {
      const [ x, z ] = at(cell, 10)
      const top      = Math.max(...cell.puffs.map(puff => puff.offset[1] + puff.scale[1]))

      return { foot: seen(x, cell.y, z), head: seen(x, cell.y + top * 0.6, z), left: seen(x - across[0] * 60, cell.y + top * 0.6, z - across[1] * 60) }
    })

    // Every tower right of the cairn with sky between, and the westmost in the picture.
    for (const tower of towers) {
      expect(tower.left.x).toBeGreaterThan(cairn.x + 0.12)
      expect(tower.foot.z).toBeLessThan(1)
    }

    expect(towers[0]!.head.x).toBeLessThan(0.8)

    // Its heads stand well up the sky, over the island.
    expect(towers.some(tower => tower.head.y > cairn.y + 0.2 && Math.abs(tower.head.x) < 1)).toBe(true)
  })

  test('lets fall snow where a shower lets fall rain: every streak under it is snow, none under a shower', () => {
    const showers = layOutShowers({ rng: createSeededRng(5).fork('test'), count: 2, along: wind.direction, drift })
    const snow    = createRainGeometry([ ...showers, ...cells ], createSeededRng(9).fork('rain')).getAttribute('aSnow')
    const rained  = showers.length * STREAKS * 4

    expect(snow.count).toBe((showers.length + cells.length) * STREAKS * 4)

    for (let index = 0; index < snow.count; index += 1)
      expect(snow.getX(index)).toBe(index < rained ? 0 : 1)
  })
})
