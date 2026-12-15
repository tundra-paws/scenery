// src/world/features/stack/rock.ts
import * as THREE from 'three'
import { createNoise3D, createSeededRng } from 'threejs-scenes/primitives'

import { PALETTE } from '../../shared/palette.ts'
import { DOOR, PILLAR } from '../../shared/stack.ts'
import type { Stack } from '../../shared/stack.ts'
import { createStoneGeometry } from '../../shared/stone.ts'

/** Facets round the pillar, and the most a bed is tall between two rings. */
const ROUND      = 13
const RING_EVERY = 1.35

/** The door is laid out on a lattice this many units a cell, each corner pushed about by this much of a cell, so its edges are the rock's own blocks. */
const CELL   = 0.95
const JOSTLE = 0.32

/** How much thinner the door is at its top than at the water, and at its ends than its middle; how much a bed's jut thickens it. */
const THINS   = 0.45
const ENDS    = 0.35
const JUTTING = 0.8


/** The cap: how far its lip hangs out over the rock and down, and how high its crown stands over the top bed. */
const LIP        = { out: 1.07, down: 0.45 } as const
const CROWN_TURF = 0.9

/** Turf colours on the cap: the meadow's two greens, the drier where the wind takes it. */
const GREEN = new THREE.Color(PALETTE.grass)
const DRY   = new THREE.Color(PALETTE.grassDry)
const EARTH = new THREE.Color(PALETTE.peat).lerp(new THREE.Color(PALETTE.grass), 0.35)

/** Module-scope scratch. */
const ab     = new THREE.Vector3()
const ac     = new THREE.Vector3()
const facing = new THREE.Vector3()
const shade  = new THREE.Color()
const corner = new THREE.Vector3()

type Point = readonly [number, number, number]

/** Triangles as a flat list, each turned so its face looks `out`. */
class Facets {
  readonly positions: number[] = []

  readonly colours: number[] = []

  triangle (a: Point, b: Point, c: Point, out: Point, colour?: THREE.Color): void {
    ab.set(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    ac.set(c[0] - a[0], c[1] - a[1], c[2] - a[2])
    facing.crossVectors(ab, ac)

    const [ second, third ] = facing.x * out[0] + facing.y * out[1] + facing.z * out[2] < 0 ? [ c, b ] : [ b, c ]

    this.positions.push(...a, ...second, ...third)

    if (colour)
      for (let corner = 0; corner < 3; corner += 1)
        this.colours.push(colour.r, colour.g, colour.b)
  }

  quad (a: Point, b: Point, c: Point, d: Point, out: Point, colour?: THREE.Color): void {
    this.triangle(a, b, c, out, colour)
    this.triangle(a, c, d, out, colour)
  }

  geometry (): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry()

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))

    if (this.colours.length > 0)
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3))

    geometry.computeVertexNormals()
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()

    return geometry
  }
}

/** The heights the pillar's rings stand at: two at every bed's foot, one of each bed's jut, so the step between is a ledge; more where a bed is tall. */
function ringHeights ({ beds }: Stack, foot: number): number[] {
  const heights = [ foot ]

  beds.forEach((bed, index) => {
    const next = beds[index + 1]?.from ?? PILLAR.tall

    if (bed.from > foot && bed.from < PILLAR.tall)
      heights.push(bed.from - 0.001, bed.from + 0.001)

    const from = Math.max(bed.from, foot)
    const to   = Math.min(next, PILLAR.tall)
    const more = Math.floor((to - from) / RING_EVERY)

    for (let step = 1; step <= more; step += 1)
      heights.push(from + (to - from) * step / (more + 1))
  })

  heights.push(PILLAR.tall)

  return heights.filter(height => height >= foot && height <= PILLAR.tall).sort((one, two) => one - two)
}

/** The pillar: a ring of facets at every height, each as far out as `radiusAt` says, closed over its top. */
function pillar (facets: Facets, stack: Stack, level: number): void {
  const foot    = stack.pillar.foot - level
  const heights = ringHeights(stack, foot)

  const ring = (height: number): Point[] => {
    const [ mx, mz ] = stack.middleAt(height)

    return Array.from({ length: ROUND }, (_, step) => {
      const angle  = step / ROUND * Math.PI * 2
      const radius = stack.radiusAt(angle, height)

      return [ mx + Math.cos(angle) * radius, level + height, mz + Math.sin(angle) * radius ] as const
    })
  }

  let below = ring(heights[0]!)

  for (const height of heights.slice(1)) {
    const above = ring(height)

    for (let step = 0; step < ROUND; step += 1) {
      const next  = (step + 1) % ROUND
      const angle = (step + 0.5) / ROUND * Math.PI * 2
      const out   = [ Math.cos(angle), 0, Math.sin(angle) ] as const

      facets.quad(below[step]!, below[next]!, above[next]!, above[step]!, out)
    }

    below = above
  }

  const [ mx, mz ] = stack.middleAt(PILLAR.tall)
  const top        = [ mx, level + PILLAR.tall + 0.25, mz ] as const

  for (let step = 0; step < ROUND; step += 1)
    facets.triangle(below[step]!, below[(step + 1) % ROUND]!, top, [ 0, 1, 0 ])
}

/** Inside the door's outline and outside its hole, at a place along it and a height over high water. */
function solidAt (along: number, height: number, top: (along: number) => number): boolean {
  if (height > top(along))
    return false

  const { wide, rise, off } = DOOR.hole
  const across              = (along - off) / (wide / 2)
  const spring              = rise * 0.4

  if (Math.abs(across) >= 1)
    return true

  return height > spring && ((height - spring) / (rise - spring)) ** 2 + across ** 2 >= 1
}

/**
 * The door: a fin laid out on a lattice, along its run and up. A cell is
 * rock where the fin's outline is and its hole is not; each rock cell has a
 * face either side, as far out as the fin is thick there, and a wall where
 * the cell beside it is open. Every corner is pushed about a little, so the
 * edges come out as the stepped blocks the rock breaks in.
 */
function door (facets: Facets, stack: Stack, level: number): void {
  const noise      = createNoise3D(createSeededRng(stack.seed).fork('stack:door')
    .int(1, 1_000_000))
  const foot       = stack.door.foot - level
  const along      = Math.ceil(DOOR.long / CELL)
  const up         = Math.ceil((DOOR.high + 1 - foot) / CELL)
  const [ rx, rz ] = DOOR.run

  const top = (u: number): number => stack.doorTopAt(u)

  const place = (i: number, j: number, side: number): Point => {
    const u    = -DOOR.long / 2 + i * CELL + (j > 0 ? JOSTLE * CELL * noise.sample(i * 0.71, j * 0.71, 1) : 0)
    const laid = foot + j * CELL + (j > 0 ? JOSTLE * CELL * noise.sample(i * 0.71, j * 0.71, 2) : 0)

    // Its back is the outline's own line, not the lattice's steps: what
    // stands over it comes down onto it, no lower than the row beneath.
    const v    = j > 0 ? Math.min(laid, Math.max(top(u), foot + (j - 1) * CELL + 0.2)) : laid
    const thin = (1 - THINS * Math.min(1, Math.max(0, v / DOOR.high))) * (1 - ENDS * (Math.abs(u) / (DOOR.long / 2)) ** 3)
    const half = Math.max(0.5, DOOR.thick / 2 * thin + stack.bedAt(v).jut * JUTTING + 0.3 * noise.sample(i * 0.5, j * 0.5, side * 3))
    const w    = side * half

    return [ stack.door.x + rx * u - rz * w, level + v, stack.door.z + rz * u + rx * w ]
  }

  const solid = (i: number, j: number): boolean =>
    i >= 0 && i < along && j >= 0 && j < up && solidAt(-DOOR.long / 2 + (i + 0.5) * CELL, foot + (j + 0.5) * CELL, top)

  const front = [ -rz, 0, rx ] as const
  const back  = [ rz, 0, -rx ] as const

  for (let i = 0; i < along; i += 1)
    for (let j = 0; j < up; j += 1) {
      if (!solid(i, j))
        continue

      facets.quad(place(i, j, 1), place(i + 1, j, 1), place(i + 1, j + 1, 1), place(i, j + 1, 1), front)
      facets.quad(place(i, j, -1), place(i + 1, j, -1), place(i + 1, j + 1, -1), place(i, j + 1, -1), back)

      // The walls where the rock ends: its top, its ends, and round the hole.
      const edges = [
        { open: !solid(i, j + 1), a: [ i, j + 1 ], b: [ i + 1, j + 1 ], out: [ 0, 1, 0 ]},
        { open: j > 0 && !solid(i, j - 1), a: [ i, j ], b: [ i + 1, j ], out: [ 0, -1, 0 ]},
        { open: !solid(i - 1, j), a: [ i, j ], b: [ i, j + 1 ], out: [ -rx, 0, -rz ]},
        { open: !solid(i + 1, j), a: [ i + 1, j ], b: [ i + 1, j + 1 ], out: [ rx, 0, rz ]},
      ] as const

      for (const { open, a, b, out } of edges)
        if (open)
          facets.quad(place(a[0], a[1], 1), place(b[0], b[1], 1), place(b[0], b[1], -1), place(a[0], a[1], -1), out)
    }
}

/** The stumps: the island's stone shape, stood in the sea and footed in its bed. */
function stumps (facets: Facets, stack: Stack, bedAt: (x: number, z: number) => number): void {
  for (const stump of stack.stumps) {
    const stone    = createStoneGeometry(stump.seed, 1)
    const position = stone.getAttribute('position')
    const tall     = Math.max(stump.size * 0.9, (stump.top - bedAt(stump.x, stump.z) + 1) / 1.5)
    const matrix   = new THREE.Matrix4().compose(
      new THREE.Vector3(stump.x, stump.top - tall * 0.7, stump.z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), stump.seed % 7),
      new THREE.Vector3(stump.size, tall, stump.size * 0.85),
    )
    const centre   = [ stump.x, stump.top - tall * 0.7, stump.z ] as const

    for (let index = 0; index < position.count; index += 3) {
      const triangle = [ 0, 1, 2 ].map(offset => corner.fromBufferAttribute(position, index + offset).applyMatrix4(matrix)
        .toArray() as Point)
      const mid      = [ 0, 1, 2 ].map(axis => (triangle[0]![axis]! + triangle[1]![axis]! + triangle[2]![axis]!) / 3 - centre[axis]!) as unknown as Point

      facets.triangle(triangle[0]!, triangle[1]!, triangle[2]!, mid)
    }

    stone.dispose()
  }
}

/** All the stack's rock as one geometry, in the world's own frame: the pillar, the door and the stumps. */
export function createRockGeometry (stack: Stack, level: number, bedAt: (x: number, z: number) => number): THREE.BufferGeometry {
  const facets = new Facets()

  pillar(facets, stack, level)
  door(facets, stack, level)
  stumps(facets, stack, bedAt)

  return facets.geometry()
}

/**
 * The turf on the pillar's top, which nobody has stood on: a lip hung over
 * the rock's edge, and a low crown, the meadow's greens in patches, the
 * earth showing at the lip where it has torn.
 */
export function createCapGeometry (stack: Stack, level: number): THREE.BufferGeometry {
  const facets     = new Facets()
  const rng        = createSeededRng(stack.seed).fork('stack:cap')
  const [ mx, mz ] = stack.middleAt(PILLAR.tall)

  const ring = (height: number, out: number, rise: number): Point[] => Array.from({ length: ROUND }, (_, step) => {
    const angle  = step / ROUND * Math.PI * 2
    const radius = stack.radiusAt(angle, PILLAR.tall - 0.01) * out

    return [ mx + Math.cos(angle) * radius, level + height + rise, mz + Math.sin(angle) * radius ] as const
  })

  const lip    = ring(PILLAR.tall - LIP.down, LIP.out, 0)
  const brow   = ring(PILLAR.tall + 0.2, LIP.out * 0.99, 0)
  const crown  = ring(PILLAR.tall + 0.2, 0.55, CROWN_TURF * 0.7)
  const middle = [ mx, level + PILLAR.tall + 0.2 + CROWN_TURF, mz ] as const

  for (let step = 0; step < ROUND; step += 1) {
    const next  = (step + 1) % ROUND
    const angle = (step + 0.5) / ROUND * Math.PI * 2
    const out   = [ Math.cos(angle), 0.3, Math.sin(angle) ] as const

    facets.quad(lip[step]!, lip[next]!, brow[next]!, brow[step]!, out, shade.copy(EARTH).lerp(GREEN, rng.range(0, 0.6)))
    facets.quad(brow[step]!, brow[next]!, crown[next]!, crown[step]!, [ out[0], 1, out[2] ], shade.copy(GREEN).lerp(DRY, rng.range(0, 0.9)))
    facets.triangle(crown[step]!, crown[next]!, middle, [ 0, 1, 0 ], shade.copy(GREEN).lerp(DRY, rng.range(0.2, 1)))
  }

  return facets.geometry()
}

// perf: built once: 2.8k triangles of rock (the pillar some thirty rings of
// thirteen facets, the door a lattice of some two hundred cells, seven
// stumps at 80), and 65 of turf.
