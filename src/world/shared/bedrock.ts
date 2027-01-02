// src/world/shared/bedrock.ts
import type { SeededRng } from 'threejs-scenes'
import { createNoise3D } from 'threejs-scenes/primitives'

/** The most of the gap to the next joint a corner may be knocked sideways, and of a bed's thickness up or down: under half, so no block turns inside out. */
const SLACK = { side: 0.3, up: 0.22 } as const

/** How often the knocking changes from one corner to the next: along a bed slowly, so a joint wanders; from bed to bed a little, so it runs nearly true through them. */
const WANDER = { side: 0.83, bed: 0.41, up: 0.57 } as const

/** The weathering's second voice: how much more often than the first, and how much of its reach, so a bulge has knuckles on it. */
const KNUCKLES = { often: 2.3, far: 0.18 } as const

/** The six ways out of a block, each with the four corners of the face on that side, as offsets from the block's own first corner. */
const FACES = [
  { out: [ -1, 0, 0 ], corners: [[ 0, 0, 0 ], [ 0, 0, 1 ], [ 0, 1, 1 ], [ 0, 1, 0 ]]},
  { out: [ 1, 0, 0 ], corners: [[ 1, 0, 0 ], [ 1, 1, 0 ], [ 1, 1, 1 ], [ 1, 0, 1 ]]},
  { out: [ 0, -1, 0 ], corners: [[ 0, 0, 0 ], [ 1, 0, 0 ], [ 1, 0, 1 ], [ 0, 0, 1 ]]},
  { out: [ 0, 1, 0 ], corners: [[ 0, 1, 0 ], [ 0, 1, 1 ], [ 1, 1, 1 ], [ 1, 1, 0 ]]},
  { out: [ 0, 0, -1 ], corners: [[ 0, 0, 0 ], [ 0, 1, 0 ], [ 1, 1, 0 ], [ 1, 0, 0 ]]},
  { out: [ 0, 0, 1 ], corners: [[ 0, 0, 1 ], [ 1, 0, 1 ], [ 1, 1, 1 ], [ 0, 1, 1 ]]},
] as const

/** A place: in the rock's own frame, or wherever `place` puts it. */
export type Point = readonly [number, number, number]

/**
 * A body of bedded rock, before it is cut. Sedimentary rock is laid down
 * in beds and breaks along two sets of joints square to them, so what
 * stands of it is blocks: `xs` and `zs` are where the joints run, `ys`
 * where one bed lies on the next, each in order; block (i, j, k) is what
 * lies between joints `i` and `i + 1`, beds `j` and `j + 1`, joints `k`
 * and `k + 1`.
 */
export interface Quarry {
  readonly xs: readonly number[]
  readonly ys: readonly number[]
  readonly zs: readonly number[]

  /** Whether a block is rock, or has gone: asked once a block. */
  solid (i: number, j: number, k: number): boolean

  /** How far a corner is knocked off its lattice each way, at most, in the lattice's own measure: no joint is a ruled line. */
  readonly knocked: { readonly x: number, readonly y: number, readonly z: number }

  /** Whether the lattice closes on itself the `z` way, its last joint its first: a pillar's joints, laid out by their bearing round it. */
  readonly closed?: boolean

  /** Whether it stands in the ground: then nothing is drawn under its lowest bed, which nobody will see. */
  readonly footed?: boolean

  /** Whether something lies on it (turf): then nothing is drawn on top of its highest bed. */
  readonly capped?: boolean

  /** What the knocking is drawn from. */
  readonly seed: number

  /** Where a place in the lattice's frame is in the space the rock is drawn in: its site, its dip. Itself, unless said. */
  place?: (x: number, y: number, z: number) => Point

  /**
   * How the weather has had the rock since it was cut: every corner, once
   * placed, moved by a noise in the space it is drawn in, `far` on the level
   * and `up` the height, changing every `often` units. The same for every
   * block that meets there, so the rock stays closed; slow, so a face
   * leans and bulges, a bed sags and swells, and no line of it is ruled.
   */
  readonly weathered?: { readonly far: number, readonly up: number, readonly often: number }
}

/** The rock as cut. */
export interface Cut {

  /** Its faces, three corners to a triangle and three numbers to a corner, each turned to look out of the rock: every face a block shows to the air, and none between two blocks. */
  readonly triangles: Float32Array

  /** Whether a block is rock: nothing outside the lattice is. */
  rock (i: number, j: number, k: number): boolean

  /** Where a corner of the lattice was put. */
  corner (i: number, j: number, k: number): Point

  /** The middle of a block's top: where something would stand on it. */
  top (i: number, j: number, k: number): Point
}

/** The least of the gaps either side of each line of a lattice. */
function gaps (lines: readonly number[]): number[] {
  return lines.map((line, index) => Math.min(
    index > 0 ? line - lines[index - 1]! : Infinity,
    index < lines.length - 1 ? lines[index + 1]! - line : Infinity,
  ))
}

/**
 * Where a set of joints runs, from `from` to `to`: no two the same
 * distance apart (`spacing`, the least and the most), which is what makes
 * a face a wall of big blocks and slivers and not a grid.
 */
export function layJoints (rng: SeededRng, from: number, to: number, spacing: readonly [number, number]): number[] {
  const joints = [ from ]

  for (let at = from + rng.range(...spacing); at < to - spacing[0] / 2; at += rng.range(...spacing))
    joints.push(at)

  joints.push(to)

  return joints
}

/**
 * Cut a body of rock into its blocks (`Quarry`).
 *
 * Every corner of the lattice is knocked a little off it, the same for all
 * the blocks that meet there, so the rock stays closed; a face is drawn
 * only where rock meets air. What comes out is risers and treads: a bed's
 * edge standing, and the bed under it running out from its foot as a
 * ledge, level enough that the snow lies on it (`snow.lies` goes by the
 * facet) and a bird can stand.
 */
export function cutRock (quarry: Quarry): Cut {
  const { xs, ys, zs, knocked } = quarry
  const [ nx, ny, nz ]          = [ xs.length - 1, ys.length - 1, zs.length - 1 ]
  const noise                   = createNoise3D(quarry.seed)
  const place                   = quarry.place ?? ((x, y, z) => [ x, y, z ] as const)
  const slack                   = { x: gaps(xs), y: gaps(ys), z: gaps(zs) }
  const blocks                  = new Uint8Array(nx * ny * nz)
  const weather                 = createNoise3D(quarry.seed + 7919)

  for (let i = 0; i < nx; i += 1)
    for (let j = 0; j < ny; j += 1)
      for (let k = 0; k < nz; k += 1)
        blocks[(i * ny + j) * nz + k] = quarry.solid(i, j, k) ? 1 : 0

  // Round a closed lattice the joint after the last is the first again.
  const round = (k: number): number => quarry.closed ? (k % nz + nz) % nz : k

  const rock = (i: number, j: number, at: number): boolean => {
    const k = round(at)

    return i >= 0 && i < nx && j >= 0 && j < ny && k >= 0 && k < nz && blocks[(i * ny + j) * nz + k] === 1
  }

  // Moved as the weather has moved it: two voices of a noise each way, in the space the rock is drawn in.
  const weathered = (point: Point): Point => {
    if (!quarry.weathered)
      return point

    const { far, up, often } = quarry.weathered
    const [ x, y, z ]        = [ point[0] / often, point[1] / often, point[2] / often ]
    const voice              = (axis: number): number =>
      weather.sample(x + axis * 31.7, y, z) + KNUCKLES.far * weather.sample(x * KNUCKLES.often, y * KNUCKLES.often + axis * 13.1, z * KNUCKLES.often)

    return [ point[0] + far * voice(0), point[1] + up * voice(1), point[2] + far * voice(2) ]
  }

  // Every corner is asked for by each face that meets there: it is worked out once.
  const corners = new Map<number, Point>()

  const corner = (i: number, j: number, at: number): Point => {
    const k   = quarry.closed && at === nz ? 0 : at
    const key = (i * (ny + 1) + j) * (nz + 1) + k
    const had = corners.get(key)

    if (had)
      return had

    const point = weathered(place(
      xs[i]! + Math.min(knocked.x, slack.x[i]! * SLACK.side) * noise.sample(i * WANDER.side + 11, j * WANDER.bed, k * WANDER.side),
      ys[j]! + Math.min(knocked.y, slack.y[j]! * SLACK.up) * noise.sample(i * WANDER.up + 3, j * 5.3, k * WANDER.up + 29),
      zs[at]! + Math.min(knocked.z, slack.z[k]! * SLACK.side) * noise.sample(i * WANDER.side, j * WANDER.bed + 17, k * WANDER.side + 5),
    ))

    corners.set(key, point)

    return point
  }

  const triangles = [] as number[]

  // A face nobody will see: under a rock that stands in the ground, or on top of one that is capped.
  const hidden = (j: number, up: number): boolean =>
    quarry.footed === true && j === 0 && up < 0 || quarry.capped === true && j === ny - 1 && up > 0

  // A block's faces: each one that looks on air.
  const face = (i: number, j: number, k: number): void => {
    for (const { out, corners } of FACES) {
      if (rock(i + out[0], j + out[1], k + out[2]) || hidden(j, out[1]))
        continue

      const [ a, b, c, d ] = corners.map(([ x, y, z ]) => corner(i + x, j + y, k + z)) as [Point, Point, Point, Point]

      triangles.push(...a, ...b, ...c, ...a, ...c, ...d)
    }
  }

  for (let i = 0; i < nx; i += 1)
    for (let j = 0; j < ny; j += 1)
      for (let k = 0; k < nz; k += 1)
        if (rock(i, j, k))
          face(i, j, k)

  return {
    triangles: new Float32Array(triangles),
    rock,
    corner,

    top (i, j, k) {
      const four = [ corner(i, j + 1, k), corner(i + 1, j + 1, k), corner(i + 1, j + 1, k + 1), corner(i, j + 1, k + 1) ]

      return [ 0, 1, 2 ].map(axis => four.reduce((sum, one) => sum + one[axis]!, 0) / 4) as unknown as Point
    },
  }
}

// perf: built once a body: `solid` asked once a block, three noises a corner
// of every face drawn. Two triangles a face, and no face inside the rock:
// a pillar of a thousand blocks is drawn by its skin.
