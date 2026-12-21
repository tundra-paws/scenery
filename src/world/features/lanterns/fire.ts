// src/world/features/lanterns/fire.ts
import * as THREE from 'three'

import { Interior } from '../../shared/hearth.ts'
import type { Triple } from '../../shared/hearth.ts'
import { HEARTH } from '../../shared/lanterns.ts'
import type { Laid } from '../../shared/lanterns.ts'
import { PALETTE } from '../../shared/palette.ts'

/** The wood: what the sea brought, stood on end against itself, and black where the fire has had it. */
const CHARRED = new THREE.Color(PALETTE.timber).lerp(new THREE.Color(PALETTE.peat), 0.6)
  .multiplyScalar(0.55)

/** The timbers stood round the fire: how many, how long and how thick one is, how far out its foot stands, and how far it leans in. */
const STOOD = { count: 7, long: 3.4, thick: 0.24, out: 0.8, lean: 0.5 } as const

/** A big fire's flame: the lamp's amber and no brighter, so a tongue a stride across keeps its colour through the tone curve. */
const BLAZE = new THREE.Color(PALETTE.lamp).lerp(new THREE.Color(PALETTE.pennant), 0.12)

/** How high over the land the fire's top is, where its smoke leaves it. */
export const FIRE_TOP = 3.4

/** The flames: where each stands off the fire's middle (across, along), how wide and how tall it is, and how it is turned. */
const TONGUES = [
  [ 0, 0, 1.7, 5.2, 0.2 ],
  [ 0.5, 0.14, 1.3, 3.9, 1.3 ],
  [ -0.46, 0.3, 1.2, 3.3, 2.4 ],
  [ -0.16, -0.52, 1.3, 4.3, 3.6 ],
  [ 0.36, -0.42, 1.1, 2.9, 4.9 ],
  [ 0.06, 0.5, 1, 2.3, 5.6 ],
] as const

/**
 * The fire in the ring, in the world's frame, for the fires' own mesh
 * (`features/hearth`): driftwood stood on end in a kerb of stones, a heap
 * of embers under it and the flames going up through it. Somebody built it
 * where somebody always has, on the longest night, and is not there.
 *
 * Out of doors, so the wood takes the day from overhead and the fire from
 * within; the stones round it and the land are lit by its light, which is
 * `features/lanterns`.
 */
export function createRingFire ({ x, z, foot }: Laid): THREE.BufferGeometry {
  const at   = (across: number, up: number, along: number): Triple => [ x + across, foot + up, z + along ]
  const fire = new Interior([{ at: at(0, 0.5, 0), gain: 2.4, reach: 1.4 }], [{ at: at(0, 4, 0), gain: 1.1, reach: 5 }])

  for (let timber = 0; timber < STOOD.count; timber += 1) {
    const angle = timber / STOOD.count * Math.PI * 2 + 0.3
    const long  = STOOD.long * (0.82 + 0.18 * Math.sin(timber * 2.4))
    const out   = STOOD.out - Math.sin(STOOD.lean) * long / 2

    // Leaning in over the middle: its top goes the way from its foot to the fire.
    fire.box([ STOOD.thick, long, STOOD.thick * 0.8 ], at(Math.cos(angle) * (out + STOOD.out), Math.cos(STOOD.lean) * long / 2 - 0.05, Math.sin(angle) * (out + STOOD.out)), CHARRED, Math.atan2(-Math.cos(angle), -Math.sin(angle)), STOOD.lean)
  }

  fire.embers(at(0, 0.04, 0), HEARTH * 1.3, 0.42)

  for (const [ across, along, wide, tall, turn ] of TONGUES)
    fire.tongue(at(across, 0.22, along), wide, tall, turn, BLAZE)

  return fire.build()
}

// perf: built once: some hundred triangles.
