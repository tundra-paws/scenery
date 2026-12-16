// src/world/shared/snow.test.ts
import { describe, expect, test } from 'bun:test'
import { createSeededRng } from 'threejs-scenes/primitives'

import { MORNING, layOutPassing, layOutShowers, layOutStanding } from '../features/clouds/showers.ts'
import { WORLD_SEED } from '../world.ts'
import { createGround } from './ground.ts'
import { createPath, findSummit } from './path.ts'
import { createPeats } from './peats.ts'
import { createShelter } from './shelter.ts'
import { SNOW_GONE, SNOW_LINE, createSnow } from './snow.ts'
import { createWeather } from './weather.ts'
import { createWind } from './wind.ts'
import { createYard } from './yard.ts'


describe('the first snow', () => {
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

  test('the postcards are taken on a fresh fall: the shower that has just gone over left nearly all of it, and none is falling', () => {
    expect(weather.rainAt(10)).toBe(0)
    expect(snow.lyingAt(10)).toBeGreaterThan(0.9)
    expect(snow.lineAt(10)).toBeLessThan(SNOW_LINE + 1.2)
    expect(snow.lyingAt(-45)).toBeLessThan(0.05)
  })

  test('it lies on the top, the cairn\'s dome and the moss, and never comes down to the house', () => {
    expect(snow.coverAt(over(summit.x, summit.z), 10)).toBe(1)

    for (const bank of peats.banks)
      expect(snow.coverAt(over(bank.x, bank.z), 10)).toBe(1)

    // The house, the kiln and the landing are under the line at its lowest, with room for a roof.
    expect(over(shelter.x, shelter.z)).toBeLessThan(SNOW_LINE - 5)
    expect(yard.kiln.floor - ground.waterLevel).toBeLessThan(SNOW_LINE - 5)
    expect(snow.coverAt(over(shelter.x, shelter.z) + 5, 290)).toBe(0)
  })

  test('the line keeps between its lowest and the bare top, and is the same whenever it is asked', () => {
    for (let time = -60; time < 1200; time += 6.7) {
      const line = snow.lineAt(time)

      expect(line).toBeGreaterThanOrEqual(SNOW_LINE)
      expect(line).toBeLessThanOrEqual(SNOW_GONE)
      expect(snow.lineAt(time)).toBe(line)
    }

    expect(SNOW_GONE).toBeGreaterThan(over(summit.x, summit.z))
  })

  test('it thaws from the foot up between showers, and a shower lays it again', () => {
    for (let time = 16; time < 180; time += 8)
      if (weather.rainAt(time) === 0 && weather.rainAt(time - 8) === 0)
        expect(snow.lineAt(time)).toBeGreaterThan(snow.lineAt(time - 8))

    // By the night's shower the line has climbed a good way up the dome, and the shower brings it back down.
    expect(snow.lineAt(185)).toBeGreaterThan(snow.lineAt(10) + 4)
    expect(snow.lineAt(230)).toBeLessThan(snow.lineAt(185) - 4)

    // It outlasts the wet: the stones are drying while the hill is still white.
    expect(snow.lyingAt(150)).toBeGreaterThan(weather.wetAt(150) + 0.15)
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

    snow.step(185)

    expect(snow.lying.value).toBe(snow.lyingAt(185))
    expect(snow.lying.value).toBeLessThan(snow.lyingAt(10))
  })
})
