// src/world/features/kelp/fire.ts
import type * as THREE from 'three'

import { Interior } from '../../shared/hearth.ts'
import type { Kelp } from '../../shared/kelp.ts'

/** How high over the beach the crust of a burning kiln stands, where the glow shows through it. */
const CRUST = 0.16

/** Where in a kiln the glow shows through its crust, off its middle: two holes, broken by the wind. */
const HOLES = [[ 0.18, -0.12, 0.42 ], [ -0.24, 0.2, 0.3 ]] as const

/**
 * The fire in every burning kiln, in the world's frame, for the insides'
 * mesh (`features/hearth`): the glow through two holes in the black crust
 * of the weed, and a low tongue of flame out of one. A kelp fire is slow
 * and close, and its light is in its smoke: by day there is little to see
 * of it but that, and at dusk it is two embers along the beach.
 */
export function createKelpFires (kelp: Kelp): THREE.BufferGeometry {
  const fire = new Interior([], [])

  for (const kiln of kelp.kilns.filter(each => each.burning)) {
    const top = kiln.floor + CRUST

    for (const [ across, along, wide ] of HOLES)
      fire.embers([ kiln.x + across, top, kiln.z + along ], wide, 0.12)

    fire.tongue([ kiln.x + HOLES[0][0], top + 0.04, kiln.z + HOLES[0][1] ], 0.2, 0.34, kiln.x)
  }

  return fire.build()
}

// perf: built once: some twenty triangles a kiln.
