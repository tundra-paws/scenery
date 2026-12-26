// src/world/features/beyond/range.ts
import { abs, atan, float, fract, length, max, min, mx_noise_float, normalWorldGeometry, pow, smoothstep, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import { grain, kept, toned } from '../../shared/surface.ts'
import type { Seen, Surface } from '../../shared/surface.ts'


/**
 * A mountain face as a far eye sees it, a pixel at a time: what the grid
 * under it is too coarse to hold. Cycles a world unit, across the fall and
 * down it.
 *
 * Gullies run down the fall line: a noise stretched down it (`lie`), cut in a V
 * where it crosses nothing, so a steep face is ribbed with them and the
 * spurs between stand proud. Runnels are the same, finer, between them.
 * The beds are the rock's own layers, level and stepped, each leaving a
 * ledge where the one above it has weathered back: a band proud of the
 * face, its edges smooth, or a pixel's step would alias into a line.
 */
const GULLIES = [ 0.03, 0.007 ] as const
const RUNNELS = [ 0.09, 0.018 ] as const
const BEDS    = 0.055

/** The radius a bearing is measured at, in world units, to read across a range's fall: about where the ranges stand. */
const ARC = 600

/** How sharp a gully's floor is (a power of its noise's nearness to nothing), and a runnel's. */
const V_CUT = [ 7, 9 ] as const

/** How deep each cuts, in world units: a gully, a runnel, a bed's step, and how far a bed's line wanders up and down. */
const DEPTH = { gully: 11, runnel: 3, bed: 2.2, wander: 0.7 } as const

/** The slopes a face is steep between, by its smooth normal's upright part: over the second it is open hill, under the first crag. */
const STEEP = [ 0.8, 0.96 ] as const

/** How dark the rock goes where water has run down it (a stain), and where a gully's floor is in its own shade. */
const STAIN  = 0.45
const HOLLOW = 0.35

/**
 * What of a fall a face holds, by where on it a fragment is: all of it on
 * open hill; on a crag only what lies on a gully's floor or a runnel's
 * (between these depths in it), the runnels' less, and on a ledge. And how
 * upright a face can be and still hold it so.
 */
const HELD  = { gully: [ 0.2, 0.55 ], runnel: [ 0.3, 0.7 ], ledge: 0.45, between: 0.6 } as const
const CLING = [ 0.04, 0.22 ] as const

/** A range's face, and how much of a fall each fragment of it holds against how level it is. */
export interface Range {
  surface: Surface

  /** How much of the snow that has fallen on a fragment stays there, 0 to 1. */
  holds: Node<'float'>
}

/**
 * Where a fragment is, in the range's own lie: across the fall (a bearing
 * from the island's middle, as so many world units at `ARC`), down it (out
 * from the middle) and up. Every range faces the island, so its near flank
 * falls toward it, and a noise stretched in the last two runs down that
 * flank whatever its slope.
 */
function lie (seen: Seen): Node<'vec3'> {
  const flat = seen.at.xz

  return vec3(atan(flat.x, flat.y.negate()).mul(ARC), length(flat), seen.at.y)
}

/** How deep in a furrow of this pitch (across, and down the fall) a fragment lies: 1 on its floor, 0 on the rib between. */
function furrow (seen: Seen, at: Node<'vec3'>, [ across, down ]: readonly [number, number], cut: number): Node<'float'> {
  return pow(abs(mx_noise_float(at.mul(vec3(across, down, down)))).oneMinus(), cut).mul(kept(seen, across))
}

/** The mountains' rock, cut as their faces are: gullies, runnels and beds, the snow in them. */
export function range (seen: Seen): Range {
  const steep  = smoothstep(STEEP[0], STEEP[1], normalWorldGeometry.y).oneMinus()
  const at     = lie(seen)
  const gully  = furrow(seen, at, GULLIES, V_CUT[0])
  const runnel = seen.fine ? furrow(seen, at, RUNNELS, V_CUT[1]) : float(0)

  // The beds: a ledge to each, up the face, its line wandering, faded out far off.
  const faded = kept(seen, BEDS)
  const bed   = fract(seen.at.y.mul(BEDS).add(grain(seen, 0.012).mul(DEPTH.wander)))
  const ledge = smoothstep(0.72, 0.86, bed).mul(smoothstep(0.9, 1, bed).oneMinus())
    .mul(faded)
    .mul(smoothstep(-0.1, 0.35, grain(seen, [ 0.03, 0.01, 0.03 ])))
  const stain  = grain(seen, [ 0.11, 0.008, 0.11 ]).max(0)
  const height = gully.mul(-DEPTH.gully).sub(runnel.mul(DEPTH.runnel))
    .add(ledge.mul(DEPTH.bed))
    .mul(steep.mul(0.75).add(0.25))

  const held = min(smoothstep(HELD.gully[0], HELD.gully[1], gully).add(smoothstep(HELD.runnel[0], HELD.runnel[1], runnel).mul(HELD.between))
    .add(ledge.mul(HELD.ledge)), 1)

  return {
    surface: {
      colour: plain => toned(toned(plain, grain(seen, [ 0.02, 0.07, 0.02 ]), 0.18), grain(seen, 0.09), 0.22)
        .mul(stain.mul(steep).mul(-STAIN)
          .add(1))
        .mul(gully.mul(steep).mul(-HOLLOW)
          .add(1)),
      height,
    },

    // Open hill holds all of a fall; a crag only its hollows, and those only while they are not cliffs.
    holds: max(steep.oneMinus(), held.mul(smoothstep(CLING[0], CLING[1], normalWorldGeometry.y))),
  }
}

// perf: three noises a fragment of the far land (two on a phone), and the
// bed's one more; the land beyond is a thin band of the screen. Nothing per
// frame.
