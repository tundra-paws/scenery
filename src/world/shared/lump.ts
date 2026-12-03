// src/world/shared/lump.ts
import * as THREE from 'three'

/** Where along a lump its widest part is, from -1 at its blunt end to 1 at its point: a breast, or a wing's root. */
const WAIST = -0.45

/**
 * The bird whose lumps are being placed: where it is, how it is turned and
 * how big, in the world. Whoever draws a bird composes this and then places
 * its lumps with `lump` and `limb`, each given in the bird's own frame (x
 * ahead, y up, z to its right).
 */
export const bird = new THREE.Matrix4()

/** Module-scope scratch, so a step allocates nothing. */
const part  = new THREE.Matrix4()
const place = new THREE.Vector3()
const size  = new THREE.Vector3()
const tilt  = new THREE.Quaternion()
const point = new THREE.Vector3(0, 0, 1)
const way   = new THREE.Vector3()

/**
 * The one shape every lump of a bird is: a spindle along z, blunt at one end
 * and drawn out to a point at the other, widest near the blunt end. Stretched
 * one way it is a body with its breast forward, another a wing tapering to
 * its tip, another a neck held out. Eight triangles.
 *
 * The gulls and the geese are both made of it: a bird here is a few faceted
 * lumps, never a model of one.
 */
export function createLumpGeometry (): THREE.BufferGeometry {
  const ends     = [[ 0, 0, 1 ], [ 0, 0, -1 ]] as const
  const waist    = [[ 1, 0, WAIST ], [ 0, 1, WAIST ], [ -1, 0, WAIST ], [ 0, -1, WAIST ]] as const
  const corners  = [] as number[]
  const geometry = new THREE.BufferGeometry()

  for (let side = 0; side < 4; side += 1) {
    const from = waist[side]!
    const to   = waist[(side + 1) % 4]!

    corners.push(...from, ...to, ...ends[0], ...to, ...from, ...ends[1])
  }

  geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3))
  geometry.computeVertexNormals()

  return geometry
}

/** One lump of the bird in hand, placed and turned in its own frame and carried to where the bird is: the mesh's `index`th. */
export function lump (mesh: THREE.InstancedMesh, index: number, at: readonly [number, number, number], turned: THREE.Quaternion, scale: readonly [number, number, number]): void {
  part.compose(place.set(...at), turned, size.set(...scale))
  mesh.setMatrixAt(index, part.premultiply(bird))
}

/** A lump from one place to another in the bird's own upright plane (ahead, up), blunt where it begins: a length of neck, or a body stood up. */
export function limb (mesh: THREE.InstancedMesh, index: number, from: readonly [number, number], to: readonly [number, number], thick: number): void {
  way.set(to[0] - from[0], to[1] - from[1], 0)

  const half = way.length() / 2

  lump(mesh, index, [ from[0] + way.x * 0.45, from[1] + way.y * 0.45, 0 ], tilt.setFromUnitVectors(point, way.normalize()), [ thick, thick, half * 1.15 ])
}

// perf: trivial — eight triangles, built once for each kind of bird; a lump
// placed is one matrix composed and one multiplied.
