// src/world/features/flock/sheep.ts
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createNoise3D } from 'threejs-scenes/primitives'

/**
 * A grown ewe, in world units, standing with her feet at y 0 and facing +x:
 * her fleece's length, depth and breadth, and the height of its middle.
 */
export const BODY = { long: 1.2, deep: 0.62, broad: 0.66, middle: 0.66 } as const

/** Where the legs are let into the fleece (forward and to the side of its middle), how long they are and how thick. */
export const LEG = { along: 0.33, aside: 0.16, hip: 0.44, long: 0.44, thick: 0.09 } as const

/** Where the neck leaves the fleece, and how long the head is on it, from the neck to the nose. */
export const NECK = { along: 0.46, up: 0.74 } as const

const HEAD_LONG   = 0.56

/** How far a sheep lying down has sunk: the length of leg that is folded under her. */
export const SINK = 0.38

/** The fleece's rings round its length and from back to belly, at each `detail`: fine enough for the wool to lie in locks. */
const FLEECE_CUT = [[ 10, 6 ], [ 7, 4 ]] as const

/**
 * The wool's locks: how far the coarse ones and the fine ones push the
 * fleece out or in, and how many to a unit. A fleece a winter old is
 * thick, parted along the back and hanging in a skirt below the belly.
 */
const LOCKS = [[ 0.085, 5.5 ], [ 0.04, 12 ]] as const

/** How much flatter the back is than round, and how far the skirt of wool hangs below the belly. */
const BACK  = 0.84
const SKIRT = 1.2

/** The tail: a short docked one, wool to its tip, how long and how thick, and how far it droops. */
const TAIL = { long: 0.2, thick: 0.1, droop: 1.15 } as const

/**
 * The fleece: a woolsack laid along the sheep, the poles of a ball at her
 * chest and her rump, full at the rump and narrower to the shoulder, the
 * back broad and the wool hanging below the belly over the tops of her
 * legs, pushed into locks so the facets read as wool; and the stub of her
 * tail. Some 110 triangles; 54 at `detail` 1.
 */
export function createFleeceGeometry (seed: number, detail: number): THREE.BufferGeometry {
  const [ around, rings ] = FLEECE_CUT[detail] ?? FLEECE_CUT[0]
  const geometry          = new THREE.SphereGeometry(0.5, around, rings).rotateZ(Math.PI / 2)
  const noise             = createNoise3D(seed)
  const position          = geometry.getAttribute('position')

  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index)
    const y = position.getY(index)
    const z = position.getZ(index)

    // Keyed on position, so the corners that faces share stay together.
    const lock = LOCKS.reduce((sum, [ deep, many ]) => sum + noise.sample(x * many, y * many, z * many) * deep, 1)
    const rump = 1 + Math.max(0, -x) * 0.2
    const neck = 1 - Math.max(0, x) * 0.22
    const hang = y < 0 ? SKIRT : BACK

    position.setXYZ(
      index,
      x * BODY.long * (1 + (lock - 1) * 0.5),
      y * hang * BODY.deep * lock * rump + BODY.middle,
      z * BODY.broad * lock * rump * neck,
    )
  }

  const tail = new THREE.BoxGeometry(TAIL.long, TAIL.thick, TAIL.thick)
    .translate(-TAIL.long / 2, 0, 0)
    .rotateZ(TAIL.droop)
    .translate(-BODY.long * 0.47, BODY.middle + BODY.deep * 0.1, 0)
  const fleece = mergeGeometries([ geometry.toNonIndexed(), tail.toNonIndexed() ])

  fleece.deleteAttribute('uv')
  fleece.computeVertexNormals()
  geometry.dispose()
  tail.dispose()

  return fleece
}

/**
 * The head and neck as one: a wedge from the neck at the origin to the nose
 * along +x, narrowing to a muzzle, with an ear out to each side. The sheep
 * dips it about the neck to graze.
 */
export function createHeadGeometry (): THREE.BufferGeometry {
  const head     = new THREE.SphereGeometry(0.5, 6, 5).rotateZ(Math.PI / 2)
  const position = head.getAttribute('position')

  // From the neck at the origin to the nose along +x: a long face, deep at
  // the poll and narrowing to the muzzle, the nose a little Roman, the
  // neck's end lower than its top, so it hangs from the fleece.
  for (let index = 0; index < position.count; index += 1) {
    const along = position.getX(index) + 0.5
    const taper = 1 - along * 0.45
    const nose  = Math.max(0, along - 0.55) * 0.12

    position.setXYZ(
      index,
      along * HEAD_LONG,
      position.getY(index) * 0.26 * taper - along * 0.04 + nose * Math.sign(position.getY(index) + 0.2) * 0.5,
      position.getZ(index) * 0.2 * (1 - along * 0.35),
    )
  }

  // The ears stand out sideways from the poll, a little down, as a ewe's do.
  const ears = [ -1, 1 ].map(side => {
    const ear = new THREE.BoxGeometry(0.06, 0.03, 0.17)

    ear.translate(0, 0, side * 0.085)
    ear.rotateX(side * 0.3)
    ear.translate(HEAD_LONG * 0.28, 0.07, side * 0.08)

    return ear.toNonIndexed()
  })

  head.deleteAttribute('uv')

  for (const ear of ears)
    ear.deleteAttribute('uv')

  const merged = mergeGeometries([ head.toNonIndexed(), ...ears ])

  merged.computeVertexNormals()
  head.dispose()

  for (const ear of ears)
    ear.dispose()

  return merged
}

/** A leg: a thin post hung from the origin, its foot at -`LEG.long`. Eight triangles: nobody sees its ends. */
export function createLegGeometry (): THREE.BufferGeometry {
  const leg = new THREE.CylinderGeometry(LEG.thick / 2, LEG.thick * 0.4, LEG.long, 4, 1, true)

  leg.rotateY(Math.PI / 4)
  leg.translate(0, -LEG.long / 2, 0)

  return leg
}

// perf: cheap, once — three small geometries, shared by every sheep:
// a fleece of 112 triangles (54 on a phone), a head of 72, a leg of 8.
