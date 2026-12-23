// src/world/shared/stone.ts
import * as THREE from 'three'
import { createNoise3D } from 'threejs-scenes/primitives'

/** How much less a stone stands than it is wide: squashed a little, so it sits. */
export const SQUAT = 0.72

/**
 * A walling stone's half measures in its own space: its length along the
 * wall, its height on its bed, its depth through the wall. Sized against a
 * boulder's (about 1, `SQUAT`, 1), so a mason who laid boulders lays these
 * with the same hand: as long as a boulder, so stones laid end to end
 * still lap; lower, but still into the course over it, so no daylight
 * shows through a bed joint; and its face a little inside where a
 * boulder's bulge was.
 */
export const BLOCK = { x: 1, y: 0.56, z: 0.9 } as const

/** How far a block's corners are knocked out of square, in its own space: less than its arris is wide (`shared/surface.ts`), which is worked out from the square. */
const KNOCKED = 0.055

/**
 * One stone: an icosahedron pushed around by noise, squashed a little so it sits.
 *
 * Every stone in the world is this shape at some scale, loose on a slope or
 * stacked by hand, which is what makes a cairn read as built from the island.
 * Eighty triangles; at `detail` 0 a rougher twenty, for a phone and for
 * the cairns beside the path. A wall is laid of blocks (`createBlockGeometry`).
 */
export function createStoneGeometry (seed: number, detail = 1): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(1, detail)
  const noise    = createNoise3D(seed)
  const position = geometry.getAttribute('position')

  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index)
    const y = position.getY(index)
    const z = position.getZ(index)

    // Keyed on position, so the duplicated corners of neighbouring faces move
    // together and the surface stays closed.
    const bump = 1 + noise.sample(x * 1.3, y * 1.3, z * 1.3) * 0.3

    position.setXYZ(index, x * bump, y * bump * SQUAT, z * bump)
  }

  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()

  return geometry
}

/**
 * One walling stone: a block split off a bed of flagstone, six faces and no
 * two corners square. What a wall, a pier or a dyke is laid of.
 *
 * A boulder stacked is a cairn; a wall is built of stone that was chosen or
 * split to lie flat, bed on bed, with a face to show. Twelve triangles,
 * where a boulder's roughest is twenty: its arrises, its bedding and its
 * joints are its material's (`stone` in `shared/surface.ts`, `dressed`),
 * which reads them from where on the block (`BLOCK`) a fragment is.
 */
export function createBlockGeometry (seed: number): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(BLOCK.x * 2, BLOCK.y * 2, BLOCK.z * 2)
  const noise    = createNoise3D(seed)
  const position = geometry.getAttribute('position')

  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index)
    const y = position.getY(index)
    const z = position.getZ(index)

    // Keyed on the corner, so the three faces that meet at it move it together.
    position.setXYZ(
      index,
      x + noise.sample(x * 2.1, y * 2.1, z * 2.1) * 2 * KNOCKED,
      y + noise.sample(y * 2.1 + 7, z * 2.1, x * 2.1) * 2 * KNOCKED,
      z + noise.sample(z * 2.1, x * 2.1 + 7, y * 2.1) * 2 * KNOCKED,
    )
  }

  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()

  return geometry
}

// perf: trivial — built once a mesh. A boulder is 80 triangles, 20 at
// `detail` 0; a block is 12.
