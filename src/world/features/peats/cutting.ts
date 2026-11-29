// src/world/features/peats/cutting.ts
import * as THREE from 'three'
import type { SeededRng } from 'threejs-scenes'

import { PALETTE } from '../../shared/palette.ts'
import { BANK } from '../../shared/peats.ts'
import type { Bank, Peats } from '../../shared/peats.ts'

/** How wide a peat is along the face: the spade's width, and so the width of a column of the face. */
export const SPADE = 0.42

/** How far the face's top is set back from its foot, and how far the moss's skin hangs over it. */
const BATTER = 0.08
const SKIN   = 0.2
const LIP    = 0.05

/** How far behind the face the turf was pared off ahead of the next cut. */
const PARED = 0.6

/** How far a part laid on the moss stands over the land, so the two never fight for a pixel. */
const ON = 0.035

/** Cut peat, wet, and dark as it comes off the spade; darker still where water lies in the floor. */
export const PEAT = new THREE.Color(PALETTE.peat)

const FACE  = PEAT.clone().multiplyScalar(0.8)
const FLOOR = PEAT.clone().multiplyScalar(0.58)

/** The moss's own skin over the face: heather roots in the peat's top. And the pared ground behind it. */
const MAT    = new THREE.Color(PALETTE.heather).lerp(PEAT, 0.62)
  .multiplyScalar(0.8)
const FLAYED = PEAT.clone().lerp(new THREE.Color(PALETTE.groundFill), 0.15)

/** Module-scope scratch. */
const tint = new THREE.Color()

/** What a cutting is built into: positions and colours, three corners a triangle. */
export interface Builder {
  readonly position: number[]
  readonly colour:   number[]
}

type Corner = readonly [number, number, number]

/** One four-cornered piece, all of one colour, in order round it clockwise as seen from the side it faces. */
export function quad (into: Builder, a: Corner, b: Corner, c: Corner, d: Corner, colour: THREE.Color): void {
  for (const corner of [ a, c, b, a, d, c ]) {
    into.position.push(...corner)
    into.colour.push(colour.r, colour.g, colour.b)
  }
}

/** A builder's triangles as a geometry with normals, ready to merge. */
export function finish ({ position, colour }: Builder): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry()

  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3))
  geometry.computeVertexNormals()

  return geometry
}

/** How deep under the moss the floor lies, a distance out from the face: the whole cut, then rising to meet the moss again. */
function depthAt (across: number): number {
  const rising = (across - (BANK.floor - BANK.rise)) / BANK.rise

  return rising <= 0 ? BANK.deep : BANK.deep * (1 - rising) ** 1.6
}

/**
 * One bank, in the world's frame: its face, cut in columns a spade wide,
 * the moss's skin of heather root over it; the floor it was cut back from,
 * wettest at the face's foot and rising to the moss; the two short faces at
 * its ends; and the strip of pared ground on its top, ahead of the spade.
 * `surface` is the height of the land as it is drawn, so every edge meets it.
 */
function cut (into: Builder, peats: Peats, bank: Bank, surface: (x: number, z: number) => number, lay: SeededRng): void {
  const columns = Math.max(2, Math.round(bank.half * 2 / SPADE))
  const point   = (across: number, along: number, under: number): Corner => {
    const { x, z } = peats.place(bank, across, along)

    return [ x, surface(x, z) - under, z ]
  }

  const rows = [ 0, 0.5, 1, BANK.floor - BANK.rise, BANK.floor - BANK.rise * 0.55, BANK.floor - BANK.rise * 0.2, BANK.floor ]

  for (let column = 0; column < columns; column += 1) {
    const from = -bank.half + column / columns * bank.half * 2
    const to   = -bank.half + (column + 1) / columns * bank.half * 2
    const tone = lay.range(-0.06, 0.06)

    // The face: from the floor up to the skin, then the skin up to the lip.
    quad(into, point(0, from, BANK.deep), point(0, to, BANK.deep), point(-BATTER * 0.75, to, SKIN), point(-BATTER * 0.75, from, SKIN), tint.copy(FACE).offsetHSL(0, 0, tone))
    quad(into, point(-BATTER * 0.75, from, SKIN), point(-BATTER * 0.75, to, SKIN), point(-BATTER, to, -LIP), point(-BATTER, from, -LIP), MAT)

    // The lip and the pared strip behind it, laid on the moss.
    quad(into, point(-BATTER, from, -LIP), point(-BATTER, to, -LIP), point(-PARED, to, -ON), point(-PARED, from, -ON), tint.copy(FLAYED).offsetHSL(0, 0, tone * 0.5))

    // The floor, out to where it meets the moss.
    for (let row = 1; row < rows.length; row += 1) {
      const near = rows[row - 1]!
      const far  = rows[row]!
      const wet  = Math.min(1, far / (BANK.floor - BANK.rise))
      const edge = row === rows.length - 1 ? -ON : depthAt(far)

      tint.copy(FLOOR).lerp(FLAYED, wet * wet * 0.6)
        .offsetHSL(0, 0, lay.range(-0.03, 0.03))
      quad(into, point(far, from, edge), point(far, to, edge), point(near, to, depthAt(near)), point(near, from, depthAt(near)), tint)
    }
  }

  // The ends: from the floor up to the moss, at each end of the face.
  for (const side of [ -1, 1 ]) {
    const along = side * bank.half

    for (let row = 1; row < rows.length; row += 1) {
      const near = rows[row - 1]!
      const far  = rows[row]!
      const a    = point(near, along, depthAt(near))
      const b    = point(far, along, row === rows.length - 1 ? -ON : depthAt(far))
      const c    = point(far, along, -LIP)
      const d    = point(near, along, -LIP)

      // Wound so the face looks into the cutting.
      if (side < 0)
        quad(into, b, a, d, c, FACE)
      else
        quad(into, a, b, c, d, FACE)
    }
  }
}

/** Every bank's cutting, as one builder's worth of triangles in the world's frame. */
export function cutBanks (into: Builder, peats: Peats, surface: (x: number, z: number) => number, lay: SeededRng): void {
  for (const bank of peats.banks)
    cut(into, peats, bank, surface, lay)
}

// perf: cheap — some 20 columns a bank of eleven quads each, and the ends:
// under 2k triangles for the three banks. Built once.
