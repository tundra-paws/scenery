// src/world/shared/snow.test.ts
import { describe, expect, test } from 'bun:test'
import { createSeededRng } from 'threejs-scenes/primitives'

import { MORNING, layOutPassing, layOutShowers, layOutStanding } from '../features/clouds/showers.ts'
import { WORLD_SEED } from '../world.ts'
import { createGround } from './ground.ts'
import { createPath, findSummit } from './path.ts'
import { createPeats } from './peats.ts'
import { createShelter } from './shelter.ts'
import { SNOW_FOOT, SNOW_GONE, SNOW_LINE, createSnow } from './snow.ts'
import { createWeather } from './weather.ts'
import { createWind } from './wind.ts'
import { createYard } from './yard.ts'


describe('the snow', () => {
  const wind    = createWind()
  const drift   = wind.driftAt(10)
  const stream  = createSeededRng(WORLD_SEED).fork('clouds:showers')
  const weather = createWeather(wind)
  const snow    = createSnow(weather)
  const ground  = createGround({ seed: WORLD_SEED })
  const summit  = findSummit(ground)
  const path    = createPath(ground, summit)
  const shelter = createShelter(ground, path)
  const yard    = createYard(ground, path, shelter)
  const peats   = createPeats(ground, shelter, yard.kiln, () => Infinity)
  const over    = (x: number, z: number): number => ground.heightAt(x, z) - ground.waterLevel

  weather.fall([
    ...layOutShowers({ rng: stream, count: 5, along: wind.direction, drift }),
    layOutPassing({ rng: stream, along: wind.direction, drift }),
    layOutStanding({ rng: stream, along: wind.direction, drift: wind.driftAt(MORNING.at) }, 'morning', MORNING),
  ])

  test('the postcards are taken on a fresh fall: the shower that has just gone over left nearly all of it, to the shore, and none is falling', () => {
    expect(weather.rainAt(10)).toBe(0)
    expect(snow.lyingAt(10)).toBeGreaterThan(0.9)
    expect(snow.lowAt(10)).toBeGreaterThan(0.95)
    expect(snow.lineAt(10)).toBeLessThan(-3)
    expect(snow.lyingAt(-45)).toBeLessThan(0.05)
    expect(snow.lowAt(-45)).toBe(0)
  })

  test('a fresh fall lies whole from the top to the tide\'s mark: on the cairn\'s dome, the moss, the house and the strand\'s top', () => {
    expect(snow.coverAt(over(summit.x, summit.z), 10)).toBe(1)

    for (const bank of peats.banks)
      expect(snow.coverAt(over(bank.x, bank.z), 10)).toBe(1)

    expect(snow.coverAt(over(shelter.x, shelter.z), 10)).toBe(1)
    expect(snow.coverAt(yard.kiln.floor - ground.waterLevel, 10)).toBe(1)
    expect(snow.coverAt(0.3, 10)).toBe(1)
  })

  test('by noon it is off the low ground and lasts on the high: the house and the kiln are under that line, with room for a roof', () => {
    expect(over(shelter.x, shelter.z)).toBeLessThan(SNOW_LINE - 5)
    expect(yard.kiln.floor - ground.waterLevel).toBeLessThan(SNOW_LINE - 5)

    expect(snow.lowAt(370)).toBe(0)
    expect(snow.lineAt(370)).toBeGreaterThanOrEqual(SNOW_LINE)
    expect(snow.coverAt(over(shelter.x, shelter.z) + 5, 370)).toBe(0)
    expect(snow.coverAt(over(summit.x, summit.z), 370)).toBe(1)

    for (const bank of peats.banks)
      expect(snow.coverAt(over(bank.x, bank.z), 370)).toBeGreaterThan(0.5)
  })

  test('the line keeps between the foot of a whole fall and the bare top, and is the same whenever it is asked', () => {
    for (let time = -60; time < 1200; time += 6.7) {
      const line = snow.lineAt(time)
      const low  = snow.lowAt(time)

      expect(line).toBeGreaterThanOrEqual(SNOW_FOOT)
      expect(line).toBeLessThanOrEqual(SNOW_GONE)
      expect(low).toBeGreaterThanOrEqual(0)
      expect(low).toBeLessThanOrEqual(1)
      expect(snow.lineAt(time)).toBe(line)
    }

    expect(SNOW_GONE).toBeGreaterThan(over(summit.x, summit.z))
  })

  test('no night takes it off the low ground, though the high ground\'s thins by the hour until the night\'s shower', () => {
    for (let time = 16; time < 240; time += 8)
      expect(snow.lowAt(time)).toBeGreaterThan(0.95)

    expect(snow.lineAt(185)).toBeLessThan(-3)

    // What lasts on the top has thinned a good way by the night's shower, and the shower makes it up.
    expect(snow.lyingAt(185)).toBeLessThan(snow.lyingAt(10) - 0.3)
    expect(snow.lyingAt(230)).toBeGreaterThan(snow.lyingAt(185) + 0.3)

    // It outlasts the wet: the stones are drying while the hill is still white.
    expect(snow.lyingAt(150)).toBeGreaterThan(weather.wetAt(150) + 0.15)
  })

  test('the morning\'s sun takes it from the foot up, and the afternoon\'s shower lays it to the shore again', () => {
    // Once the morning's shower is over, the line climbs with every look at it until the low ground is clear.
    for (let time = 300; time <= 332; time += 8) {
      expect(weather.rainAt(time)).toBe(0)
      expect(snow.lineAt(time)).toBeGreaterThan(snow.lineAt(time - 8) + 1)
    }

    expect(snow.lineAt(292)).toBeLessThan(4)
    expect(snow.lineAt(345)).toBeGreaterThan(SNOW_LINE)

    // The shower that crosses in the afternoon: no thaw under it, and white to the tide's mark after it.
    expect(snow.lowAt(430)).toBe(0)
    expect(snow.lowAt(465)).toBeGreaterThan(0.9)
    expect(snow.coverAt(1.2, 465)).toBeGreaterThan(0.9)
  })

  test('is thin at its line and whole a little over it', () => {
    const line = snow.lineAt(10)

    expect(snow.coverAt(line - 0.5, 10)).toBe(0)
    expect(snow.coverAt(line + 1.2, 10)).toBeGreaterThan(0.1)
    expect(snow.coverAt(line + 1.2, 10)).toBeLessThan(0.6)
    expect(snow.coverAt(line + 4, 10)).toBe(1)
  })

  test('a step writes what a shader reads', () => {
    snow.step(10)

    expect(snow.lying.value).toBe(snow.lyingAt(10))
    expect(snow.low.value).toBe(snow.lowAt(10))

    snow.step(185)

    expect(snow.lying.value).toBe(snow.lyingAt(185))
    expect(snow.lying.value).toBeLessThan(snow.lyingAt(10))

    snow.step(370)

    expect(snow.low.value).toBe(0)
  })
})
