// src/world/features/kelp/smoke.ts
import * as THREE from 'three'

import type { Kelp } from '../../shared/kelp.ts'
import { PALETTE } from '../../shared/palette.ts'
import type { Plume } from '../../shared/smoke.ts'

/**
 * How big a fire a kiln is to the house's, how many more puffs its smoke
 * has, how much of a big fire's time it keeps them, and how much of a
 * chimney's lift it has: thick, slow and held down, so it rolls up the brae
 * on the land and under the tour's leg from `island` to `shore`, which
 * crosses it. Further east, and it climbs to the cairn and lies under
 * `summit` (a test holds both).
 */
const FIRE  = 2.5
const THICK = 2.8
const LAST  = 1
const RISE  = 0.5

/** How far over its crust a kiln's smoke leaves it. */
const LEAVES = 0.4

/**
 * Kelp smoke: thick and white, not the peat's blue. What a kiln sends up is
 * the weed's salt and water as much as its burning, and it is the clouds'
 * own stuff, as the haar is: the horizon's pale, toward the sun's cream.
 */
const WHITE = new THREE.Color(PALETTE.horizon).lerp(new THREE.Color(PALETTE.sun), 0.35)

/**
 * The smoke of every burning kiln on the west beach, for the island's one
 * smoke (`features/smoke`): thick and white and low, which the wind takes
 * up the brae, hugging it.
 */
export function plumesOf (kelp: Kelp): Plume[] {
  return kelp.kilns.filter(kiln => kiln.burning).map(kiln => ({
    from:   new THREE.Vector3(kiln.x, kiln.floor + LEAVES, kiln.z),
    fire:   FIRE,
    thick:  THICK,
    last:   LAST,
    rise:   RISE,
    rolls:  true,
    colour: WHITE,
  }))
}

// perf: trivial — two plumes, once.
