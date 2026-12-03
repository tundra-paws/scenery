// src/world/features/mill/body.ts
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createNoise3D } from 'threejs-scenes/primitives'

import { DARK, createTurfSlope, paint } from '../../shared/roof.ts'
import { DOOR, DOOR_EASE, DOOR_HALF, DOOR_TOP, EAVE, HALF_DEEP, HALF_LONG, INSET, OUTLET_HALF, RACE, RIDGE, ROOF, ROOM_BACK, UNDER, WINDOW } from './plan.ts'

/** How much wider than the hole in the wall the wheel's room is, each side. */
const CHEEK = 0.22

/** A spot on a wall's own sheet, to where it is in the mill. */
type Place = (across: number, up: number) => readonly [number, number, number]

/** A wall or an opening on a wall's own sheet: its left, its foot, its right and its head. */
type Sheet = readonly [number, number, number, number]

/** A dark block, from one corner to the other. */
function block (from: readonly [number, number, number], to: readonly [number, number, number]): THREE.BufferGeometry {
  const box = new THREE.BoxGeometry(to[0] - from[0], to[1] - from[1], to[2] - from[2])

  box.translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2)

  return paint(box, () => DARK)
}

/**
 * One flat wall of the room's shell as triangles, less a hole where the mill
 * has an opening. It faces the side from which `across` runs to the right.
 */
function wall (corners: number[], [ left, foot, right, head ]: Sheet, hole: Sheet | null, place: Place): void {
  const pieces: Sheet[] = hole
    ? [[ left, foot, hole[0], head ], [ hole[2], foot, right, head ], [ hole[0], foot, hole[2], hole[1] ], [ hole[0], hole[3], hole[2], head ]]
    : [[ left, foot, right, head ]]

  for (const [ from, low, to, high ] of pieces)
    if (to - from > 0.01 && high - low > 0.01)
      corners.push(...place(from, low), ...place(to, low), ...place(to, high), ...place(from, low), ...place(to, high), ...place(from, high))
}

/**
 * The room, seen from outside: a house-shaped shell just within the walls'
 * line, from the underside of the floor to under the roof. It is what is
 * dark between the stones, and what throws the mill's shadow. The doorway
 * and the window are left out of it: through them the room itself is seen
 * (`features/hearth/mill.ts`).
 */
function createRoom (): THREE.BufferGeometry {
  const half    = HALF_DEEP - INSET
  const long    = HALF_LONG - INSET
  const eave    = RIDGE - (RIDGE - EAVE) * half / HALF_DEEP - 0.04
  const ridge   = RIDGE - 0.04
  const corners = [] as number[]
  const door    = [ DOOR - DOOR_HALF - DOOR_EASE, 0, DOOR + DOOR_HALF + DOOR_EASE, DOOR_TOP + 0.05 ] as const
  const light   = [ -WINDOW.to - DOOR_EASE, WINDOW.sill, -WINDOW.from + DOOR_EASE, WINDOW.head ] as const

  wall(corners, [ -long, -UNDER, long, eave ], door, (across, up) => [ -half, up, across ])
  wall(corners, [ -long, -UNDER, long, eave ], light, (across, up) => [ half, up, -across ])
  wall(corners, [ -half, -UNDER, half, eave ], null, (across, up) => [ -across, up, -long ])
  wall(corners, [ -half, -UNDER, half, eave ], null, (across, up) => [ across, up, long ])

  // The gables' points, the two slopes under the turf, and the underside of the floor.
  corners.push(half, eave, -long, -half, eave, -long, 0, ridge, -long, -half, eave, long, half, eave, long, 0, ridge, long)
  corners.push(-half, eave, long, 0, ridge, long, 0, ridge, -long, -half, eave, long, 0, ridge, -long, -half, eave, -long)
  corners.push(half, eave, -long, 0, ridge, -long, 0, ridge, long, half, eave, -long, 0, ridge, long, half, eave, long)
  corners.push(-half, -UNDER, -long, half, -UNDER, -long, half, -UNDER, long, -half, -UNDER, -long, half, -UNDER, long, -half, -UNDER, long)

  const room = new THREE.BufferGeometry()

  room.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3))
  room.computeVertexNormals()

  return paint(room, () => DARK)
}

/**
 * What is under the floor: the footings, solid and dark down to `foot`, but
 * for the wheel's own room, open to the wall the water leaves by. The burn
 * comes into the dark under the upstream wall and out of it under the wheel.
 */
function createFootings (foot: number): THREE.BufferGeometry[] {
  const deep = HALF_DEEP - INSET
  const long = HALF_LONG - INSET
  const near = RACE - OUTLET_HALF - CHEEK
  const far  = RACE + OUTLET_HALF + CHEEK

  return [
    block([ -deep, foot, far ], [ deep, -UNDER, long ]),
    block([ -deep, foot, -long ], [ deep, -UNDER, Math.max(near, -long + 0.02) ]),
    block([ -deep, foot, near ], [ ROOM_BACK, -UNDER, far ]),
  ]
}

/**
 * Everything of the mill that is not a stone or a board, as one geometry in
 * its own frame: the dark inside, the footings round the wheel's room, and
 * the turf roof. Coloured per vertex. `foot` is how far under the floor the
 * lowest ground is.
 */
export function createBodyGeometry (seed: number, foot: number): THREE.BufferGeometry {
  const noise = createNoise3D(seed)
  const parts = [ createRoom(), ...createFootings(foot), createTurfSlope(ROOF, -1, noise), createTurfSlope(ROOF, 1, noise) ]
  const body  = mergeGeometries(parts)

  for (const part of parts)
    part.dispose()

  body.computeBoundingBox()
  body.computeBoundingSphere()

  return body
}

// perf: cheap — some 350 triangles, built once.
