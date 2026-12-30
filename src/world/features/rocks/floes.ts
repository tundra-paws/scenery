// src/world/features/rocks/floes.ts
import * as THREE from 'three'
import type { QualityTier, SeededRng } from 'threejs-scenes'

import type { Ground } from '../../shared/ground.ts'
import { PALETTE } from '../../shared/palette.ts'
import { BAYS } from '../../shared/strand.ts'
import { RANGE } from '../../shared/tide.ts'

/** Cakes of ice the ebb has grounded on the strands, by tier. */
export const FLOES: Record<QualityTier, number> = { mobile: 70, desktop: 170, highEnd: 230 }

/**
 * Where on a strand the ice grounds: most of it heaped along the top of the
 * flood, where each tide leaves it and the next lifts it on; the rest
 * strewn over the flat, from just over low water. How far either way of the
 * line, in height over high water, and how much of the ice lies there.
 */
const LINE     = [ -0.4, 0.18 ] as const
const ON_LINE  = 0.62
const FLAT_TOP = -RANGE + 0.08

/**
 * A cake of the pack, as a boulder of its mesh draws it (`shared/stone.ts`):
 * how broad, from a broken piece to a whole old plate, and how thick as a
 * part of that; how many lean on another, heaped by the ice behind them,
 * and how far those are tipped; how far the rest are; and how far each is
 * sunk into the sand, as a part of its thickness.
 */
const BROAD   = [ 0.55, 1.55 ] as const
const THICK   = [ 0.17, 0.3 ] as const
const HEAPED  = 0.34
const TIPPED  = [ 0.25, 0.62 ] as const
const LEVEL   = 0.09
const SETTLED = 0.35

/** How many spots to try for each cake, before the strand is taken to be full. */
const TRIES = 30

/**
 * The colour of a cake: the foam's white, toward the shallow sea's for the
 * ice of its body, by how much it is old ice or new; a little lighter or
 * darker each. Snow lies on it by the material's own rule.
 */
const WHITE = new THREE.Color(PALETTE.foam)
const BLUE  = new THREE.Color(PALETTE.waterShallow)
const BLUED = [ 0.1, 0.38 ] as const

/** Module-scope scratch, so laying a cake allocates nothing it keeps. */
const dummy = new THREE.Object3D()

/** One cake: where, how big, and its matrix and tint, ready for the boulders' mesh. */
export interface Floe {
  x:      number
  z:      number
  size:   number
  height: number
  matrix: THREE.Matrix4
  tint:   THREE.Color
}

/** A uniform, as far as laying the cakes goes: a number told to the material. */
type Told = { value: number }

interface FloeOptions {
  ground: Ground
  rng:    SeededRng
  count:  number

  /** Whether a place of the strand is taken by something built or laid there, for a cake this broad. */
  taken: (x: number, z: number, size: number) => boolean
}

/**
 * The pack the ebb has grounded: on each strand (`BAYS`), as many cakes as
 * its reach is to the others', heaped along the flood's line and strewn
 * over the flat below it; some lean on the ice behind, tipped up, most lie
 * nearly flat, sunk a little in the sand. Their own stream: the boulders
 * keep theirs.
 */
export function groundFloes ({ ground, rng, count, taken }: FloeOptions): Floe[] {
  const floes: Floe[] = []
  const reach         = BAYS.reduce((sum, bay) => sum + bay.reach, 0)

  for (const bay of BAYS) {
    const share = Math.round(count * bay.reach / reach)

    for (let cake = 0; cake < share; cake += 1) {
      const onLine = rng.next() < ON_LINE
      const size   = rng.range(...BROAD) * (onLine ? 1 : 0.8)
      const thick  = rng.range(...THICK)
      const heaped = rng.next() < HEAPED
      const tip    = heaped ? rng.range(...TIPPED) : rng.range(-LEVEL, LEVEL)
      const turn   = rng.range(0, Math.PI * 2)
      const tint   = WHITE.clone().lerp(BLUE, rng.range(...BLUED))
        .offsetHSL(0, 0, rng.range(-0.05, 0.03))

      for (let tries = 0; tries < TRIES; tries += 1) {
        const angle  = rng.range(0, Math.PI * 2)
        const away   = Math.sqrt(rng.next()) * bay.reach
        const x      = bay.x + Math.cos(angle) * away
        const z      = bay.z + Math.sin(angle) * away
        const height = ground.heightAt(x, z) - ground.waterLevel
        const fits   = onLine ? height > LINE[0] && height < LINE[1] : height > FLAT_TOP && height < LINE[0]

        if (!fits || taken(x, z, size))
          continue

        // A heaped one leans up on the ice inland of it, its foot to the sea.
        dummy.position.set(x, ground.heightAt(x, z) - thick * size * SETTLED + (heaped ? Math.sin(tip) * size * 0.45 : 0), z)
        dummy.rotation.set(tip, turn, rng.range(-LEVEL, LEVEL), 'YXZ')
        dummy.scale.set(size, size * thick, size * rng.range(0.7, 1.1))
        dummy.updateMatrix()
        floes.push({ x, z, size, height, matrix: dummy.matrix.clone(), tint })
        break
      }
    }
  }

  return floes
}

/** Lay the cakes into the boulders' mesh from instance `from` on, and tell its material that from there on it is ice (`iceFrom`); how many it holds after. */

export function layFloes (mesh: THREE.InstancedMesh, floes: readonly Floe[], from: number, iceFrom: Told): number {
  iceFrom.value = from
  floes.forEach((floe, index) => {
    mesh.setMatrixAt(from + index, floe.matrix)
    mesh.setColorAt(from + index, floe.tint)
  })

  return from + floes.length
}

// perf: built once; a few thousand height lookups at most. The cakes are
// the boulders' instances: no draw call of their own.
