// src/world/shared/lump.ts
import * as THREE from 'three'

/** Where along a lump its widest part is, from -1 at its blunt end to 1 at its point: a breast, or a wing's root. */
const WAIST = -0.45

/** The sides of a bird's lump, round it: ahead, up, astern, down. A wing's are its leading edge, its back, its trailing edge and its underside. */
const SIDES = [[ 1, 0 ], [ 0, 1 ], [ -1, 0 ], [ 0, -1 ]] as const

/**
 * A wing, in the measure of the lump it is unfolded from (half a chord
 * across, half its span along, from 0 at the shoulder to 1 at the tip):
 * where its wrist is; how far ahead of the shoulder the wrist is carried,
 * and how far astern of it the tip is raked; how much of the chord is left
 * at the tip, and how fast it goes; where across the chord it is thickest,
 * and how much of its thickness is under it.
 */
const WING = { wrist: 0.45, carried: 0.32, raked: 0.95, tip: 0.16, taper: 1.5, deepest: 0.25, belly: 0.5 } as const

/** What a bird's lump is until it is told otherwise: no wing, not bent, the right way up, and no eye. */
const PLAIN = [ 0, 0, 1, 0 ] as const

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

/** A wing's plan at one place along it (`wingAt`): where the middle of its chord is, ahead of the shoulder; half its chord; and how far it stands off the wing's line when the wing is bent, 1 at the wrist. */
interface Section {
  ahead:  number
  chord:  number
  raised: number
}

/**
 * What is drawn on a lump's feathers (`shared/plumage.ts`), each from 0 for
 * none of it.
 */
export interface Marks {

  /** How much of its length, from its point back, is dark: a wing's tip, a tail's end. Below 0, that much of it is horn instead: a bill. */
  tip?: number

  /** How far its underside goes to white: a gull's wing from below, a goose's belly. */
  under?: number

  /** A wing's trailing edge: white along it above 0, and below 0 its flight feathers that much darker than its coverts. On a body, above 0, white before and behind its mantle: a breast and a tail. */
  edge?: number

  /** How plainly its feathers show: the quills of a wing, the scales of a back. */
  bars?: number

  /** An eye either side of it: a head. */
  eye?: boolean
}

/**
 * The one shape every lump of a bird is: a spindle along z, blunt at one end
 * and drawn out to a point at the other, widest near the blunt end. Stretched
 * one way it is a body with its breast forward, another a wing tapering to
 * its tip, another a neck held out. Eight triangles.
 *
 * The fish in the yair's basket are made of it. A bird is made of the
 * rounder one below.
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

/** How far out a body's side is, `along` it from 0 at its blunt end to 1 at its point: round at the breast, drawn out to the tail. */
export function girthAt (along: number): number {
  const waist = (WAIST + 1) / 2

  return along < waist
    ? Math.sqrt(Math.max(0, 1 - ((waist - along) / waist) ** 2))
    : 1 - ((along - waist) / (1 - waist)) ** 1.7
}

/**
 * A wing's plan `along` it, from 0 at the shoulder to 1 at the tip: where
 * the middle of its chord is, ahead of the shoulder; half its chord; and
 * how far its wrist stands off the straight line from shoulder to tip, 1
 * at the wrist, when it is bent.
 *
 * The arm goes out and a little forward to the wrist, broad; the hand
 * rakes back from it and narrows to the tip: a gull's wing from below.
 */
export function wingAt (along: number): Section {
  const { wrist, carried, raked, tip, taper } = WING
  const hand                                  = Math.max(0, (along - wrist) / (1 - wrist))
  const arm                                   = Math.min(1, along / wrist)

  return {
    ahead:  carried * Math.sin(arm * Math.PI / 2) - (carried + raked) * hand ** 1.35,
    chord:  (0.86 + 0.14 * arm) * (1 - (1 - tip) * hand ** taper),
    raised: along < wrist ? arm : 1 - hand,
  }
}

/**
 * The lump a bird is made of: the spindle above, cut in `rings` round its
 * length and smooth between them, so a body is round and takes the light
 * as one. And in the same vertices a wing (`aWing`, and in its fourth
 * number how far each stands off the wing's line when it is bent): the
 * material unfolds one from the other, as far as each lump is told
 * (`wing`, `shared/plumage.ts`), so a body and a wing are one mesh and a
 * wing folds. Its four sides lie on its axes: the material reads where a
 * vertex lies round the lump off that.
 *
 * Eight triangles a ring: one ring is the old spindle, and its wing a
 * wrist and a tip. Each mesh has its own: what its lumps are told
 * (`aMould`, `aMarks`) is kept on it.
 */
export function createBirdGeometry (rings = 3, count = 1): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry()
  const spots    = [] as number[]
  const wings    = [] as number[]
  const faces    = [] as number[]
  const tip      = wingAt(1)

  // The blunt end, the rings, the point: a body's, and a wing's shoulder, its sections and its tip.
  spots.push(0, 0, -1)
  wings.push(0, 0, -1, 0)

  for (let ring = 0; ring < rings; ring += 1) {
    const along = ((ring + 0.6) / (rings + 0.4)) ** 1.5
    const girth = girthAt(along)
    const span  = rings === 1 ? WING.wrist : 0.05 + 0.95 * (ring / rings) ** 0.9
    const cut   = wingAt(span)
    const thick = 1 - 0.5 * span

    for (const [ ahead, up ] of SIDES) {
      spots.push(ahead * girth, up * girth, along * 2 - 1)
      wings.push(cut.ahead + (up === 0 ? ahead : WING.deepest) * cut.chord, (up < 0 ? WING.belly : 1) * up * thick, span * 2 - 1, cut.raised)
    }
  }

  spots.push(0, 0, 1)
  wings.push(tip.ahead, 0, 1, 0)

  const last = rings * 4 + 1

  for (let side = 0; side < 4; side += 1) {
    const next = (side + 1) % 4

    faces.push(0, 1 + next, 1 + side, last, last - 4 + side, last - 4 + next)

    for (let ring = 0; ring < rings - 1; ring += 1) {
      const from = 1 + ring * 4

      faces.push(from + side, from + next, from + 4 + next, from + side, from + 4 + next, from + 4 + side)
    }
  }

  geometry.setIndex(faces)
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3))
  geometry.setAttribute('aWing', new THREE.Float32BufferAttribute(wings, 4))
  geometry.computeVertexNormals()

  return tellable(geometry, count)
}

/** Give a geometry of `count` lumps what each is told: how it is unfolded (`aMould`, new every step) and what is drawn on it (`aMarks`). */
function tellable (geometry: THREE.BufferGeometry, count: number): THREE.BufferGeometry {
  const mould = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4)

  for (let index = 0; index < count; index += 1)
    mould.set(PLAIN, index * 4)

  mould.setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('aMould', mould)
  geometry.setAttribute('aMarks', new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4))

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

/**
 * A lump placed as `lump` places it, and unfolded into a wing
 * (`createBirdGeometry`): its shoulder at the lump's blunt end, its tip at
 * its point, its leading edge the lump's own x, its back the lump's y for
 * a right wing and against it for a left (`hand` -1), which is the right
 * one turned over. `spread` is how far it is unfolded, from the plain lump
 * folded along a back, 0, to the whole wing, 1; `bent` how far its wrist
 * stands above the line from shoulder to tip, as a share of half its
 * length: a gull's wing, seen from ahead.
 */
export function wing (mesh: THREE.InstancedMesh, index: number, at: readonly [number, number, number], turned: THREE.Quaternion, scale: readonly [number, number, number], hand: number, spread = 1, bent = 0): void {
  const mould = mesh.geometry.getAttribute('aMould') as THREE.InstancedBufferAttribute

  lump(mesh, index, at, turned, scale)

  mould.array[index * 4]     = spread
  mould.array[index * 4 + 1] = hand * bent * scale[2] / scale[1]
  mould.array[index * 4 + 2] = hand
}

/** Say what is drawn on a lump's feathers, once: the mesh's `index`th. */
export function mark (mesh: THREE.InstancedMesh, index: number, { tip = 0, under = 0, edge = 0, bars = 0, eye = false }: Marks): void {
  const marks = mesh.geometry.getAttribute('aMarks') as THREE.InstancedBufferAttribute
  const mould = mesh.geometry.getAttribute('aMould') as THREE.InstancedBufferAttribute

  marks.setXYZW(index, tip, under, edge, bars)
  mould.array[index * 4 + 3] = eye ? 1 : 0
}

/** Call once a step's lumps are placed: their matrices are sent, and what their wings were told. */
export function posed (mesh: THREE.InstancedMesh): void {
  mesh.instanceMatrix.needsUpdate = true;

  (mesh.geometry.getAttribute('aMould') as THREE.InstancedBufferAttribute).needsUpdate = true
}

// perf: trivial — eight triangles a ring (24 as a gull is cut), built once
// for each mesh of birds; a lump placed is one matrix composed and one
// multiplied, a wing three numbers more, and a step sends four numbers a lump.
