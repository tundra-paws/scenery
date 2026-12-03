// src/world/features/hearth/tower.ts
import * as THREE from 'three'

import { Interior } from '../../shared/hearth.ts'
import type { Source, Triple } from '../../shared/hearth.ts'
import { PALETTE } from '../../shared/palette.ts'
import { COURSE, STAIR, TOWER, WELL } from '../pier/plan.ts'
import { cutRound, isOpen, openingsOf } from '../pier/tower.ts'
import type { Opening, Tower } from '../pier/tower.ts'

/** How far out through the wall an opening's lining runs from the well: to the stones' outer faces. */
const THROUGH = 0.5

/** The lantern left on its hook part way up, for whoever comes down in the dark: how far round from the door, and how high. */
const LANTERN = { round: 2.85, up: 3 } as const

/** How high the well is, from the deck to the underside of the lantern's floor. */
const HIGH = TOWER.courses * COURSE

/** What the well is made of: the pier's stone, darker where it is trodden, and the damp of a tower in the sea. */
const STONE = new THREE.Color(PALETTE.cairn)
const TREAD = new THREE.Color(PALETTE.rock).lerp(new THREE.Color(PALETTE.cairn), 0.5)
const DAMP  = new THREE.Color(PALETTE.rock).multiplyScalar(0.5)
const IRON  = new THREE.Color(PALETTE.face)

/** Module-scope scratch. */
const edgeA = new THREE.Vector3()
const edgeB = new THREE.Vector3()
const seen  = new THREE.Vector3()

/** A flat face of four corners, turned whichever way round shows it to `eye`. */
function face (well: Interior, corners: readonly [Triple, Triple, Triple, Triple], eye: Triple, albedo: THREE.Color): void {
  const [ a, b, c, d ] = corners

  edgeA.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(edgeB.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]))

  if (edgeA.dot(seen.set(eye[0] - a[0], eye[1] - a[1], eye[2] - a[2])) >= 0)
    well.quad(a, b, c, d, albedo)
  else
    well.quad(d, c, b, a, albedo)
}

/**
 * The inside of the light's tower, in the world's frame: the well, a round
 * of the pier's stone narrowing as it rises, open at the doorway and at
 * the window; and the stair, sixteen wedges of stone wound once and a half
 * round a newel, from the deck to under the lantern, where somebody goes
 * up at sunset with a light. Nobody is on it.
 *
 * Lit by the day at its two openings, and by a lantern left on a hook part
 * way up: the lamp itself is over its ceiling. A phone gets the wall in
 * fewer pieces.
 */
export function createTowerStair (tower: Tower, phone: boolean): THREE.BufferGeometry {
  const openings = openingsOf(tower)
  const radiusAt = (up: number): number => THREE.MathUtils.lerp(WELL.foot, WELL.top, Math.min(1, Math.max(0, up / HIGH)))
  const at       = (angle: number, radius: number, up: number): Triple => [ tower.x + Math.cos(angle) * radius, tower.foot + up, tower.z + Math.sin(angle) * radius ]
  const axis     = (up: number): Triple => [ tower.x, tower.foot + up, tower.z ]
  const mouth    = (opening: Opening): Source => ({ at: at(opening.at, WELL.foot + THROUGH + 0.3, (opening.foot + opening.head) / 2), gain: 2.1, reach: 1.7 })
  const lantern  = at(tower.door + LANTERN.round, radiusAt(LANTERN.up) - 0.13, LANTERN.up)
  const well     = new Interior([{ at: lantern, gain: 1.5, reach: 1.25 }], openings.map(mouth))

  // The wall, in bands a course or two high, each piece a shade of its own, left out where an opening is.
  // A band's edges are the courses' (every other one, on a phone), the openings' own, and the top.
  const cuts  = cutRound(openings)
  const rows  = phone ? 2 : 1
  const edges = [ ...Array.from({ length: Math.ceil(TOWER.courses / rows) }, (_, band) => band * COURSE * rows), ...openings.flatMap(({ foot, head }) => [ foot, head ]), HIGH ]
  const bands = [ ...new Set(edges.map(edge => Math.round(edge * 1000) / 1000)) ].sort((a, b) => a - b)

  for (let cut = 0; cut + 1 < cuts.length; cut += 1)
    for (let band = 0; band + 1 < bands.length; band += 1) {
      const [ from, to, foot, head ] = [ cuts[cut]!, cuts[cut + 1]!, bands[band]!, bands[band + 1]! ]
      const shade                    = 0.84 + 0.3 * (Math.abs(Math.sin(cut * 12.9898 + band * 78.233) * 43758.5453) % 1)

      if (!isOpen(openings, from, to, foot, head))
        face(well, [ at(from, radiusAt(foot), foot), at(to, radiusAt(foot), foot), at(to, radiusAt(head), head), at(from, radiusAt(head), head) ], axis((foot + head) / 2), STONE.clone().multiplyScalar(shade))
    }

  // Each opening's lining through the wall: its two cheeks, its head, and its sill.
  for (const { at: middle, half, foot, head } of openings) {
    const inner = radiusAt(foot)
    const outer = inner + THROUGH
    const eye   = at(middle, (inner + outer) / 2, (foot + head) / 2)

    for (const side of [ -1, 1 ])
      face(well, [ at(middle + side * half, inner, foot), at(middle + side * half, outer, foot), at(middle + side * half, outer, head), at(middle + side * half, inner, head) ], eye, STONE)

    for (const up of [ foot, head ])
      face(well, [ at(middle - half, inner, up), at(middle + half, inner, up), at(middle + half, outer, up), at(middle - half, outer, up) ], eye, up === foot ? TREAD : DAMP)
  }

  // The floor, and the underside of the lantern's.
  for (let cut = 0; cut + 1 < cuts.length; cut += 1) {
    well.triangle(axis(0.03), at(cuts[cut + 1]!, WELL.foot, 0.03), at(cuts[cut]!, WELL.foot, 0.03), TREAD)
    well.triangle(axis(HIGH), at(cuts[cut]!, WELL.top, HIGH), at(cuts[cut + 1]!, WELL.top, HIGH), DAMP)
  }

  // The stair: each step a wedge from the newel to the wall, its tread, its riser and its underside.
  const rise = HIGH / STAIR.steps

  for (let step = 0; step < STAIR.steps; step += 1) {
    const from  = tower.door + STAIR.from + step * STAIR.turn
    const to    = from + STAIR.turn
    const top   = (step + 1) * rise
    const under = Math.max(0, top - STAIR.slab)
    const wide  = radiusAt(top)
    const shade = TREAD.clone().multiplyScalar(0.9 + 0.2 * (step % 3) / 2)

    face(well, [ at(from, STAIR.newel, top), at(from, wide, top), at(to, wide, top), at(to, STAIR.newel, top) ], axis(top + 1), shade)
    face(well, [ at(from, STAIR.newel, under), at(from, wide, under), at(from, wide, top), at(from, STAIR.newel, top) ], at(from - 0.5, wide / 2, top), STONE)

    if (under > 0)
      face(well, [ at(from, STAIR.newel, under), at(from, wide, under), at(to, wide, under), at(to, STAIR.newel, under) ], axis(under - 1), DAMP)
  }

  well.drum([ tower.x, tower.foot, tower.z ], STAIR.newel, HIGH, 6, STONE)

  // The lantern, and the iron it hangs by.
  well.lamp(lantern, 0.13)
  well.box([ 0.1, 0.025, 0.1 ], [ lantern[0], lantern[1] - 0.085, lantern[2] ], IRON)
  well.box([ 0.02, 0.16, 0.02 ], [ lantern[0], lantern[1] + 0.15, lantern[2] ], IRON)

  return well.build()
}

// perf: built once: some 330 triangles on desktop, 250 on a phone, in the
// hearth's one draw call.
