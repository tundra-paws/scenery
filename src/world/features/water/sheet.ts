// src/world/features/water/sheet.ts
import * as THREE from 'three'
import type { QualityTier } from 'threejs-scenes'
import { cameraPosition, distance, float, max, mix, positionGeometry, smoothstep, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import { HIGHEST } from '../../shared/swell.ts'

/**
 * The sheet's rings: how many spokes go round, the first ring's radius, how
 * much wider each ring is than the one inside it out to `FINE`, where the
 * swell is still worth drawing in the sheet's own shape, and past that, out
 * to `EDGE`, where the haze has long since taken it.
 */
const SPOKES: Record<QualityTier, number> = { mobile: 56, desktop: 80, highEnd: 112 }
const FIRST                               = 0.5
const FINE                                = 70
const COARSE                              = 1.3
const EDGE                                = 2400

/**
 * Over the shelf the swell feels the bottom: from `FEELS` deep it slows,
 * shortens and stands up, to `GROWS` its height in deep water at `BREAKS`,
 * where it can stand no higher and spills. Over the last of it the sea is a
 * bore of broken water running in, which climbs the beach past the level
 * (`RUNUP` of its height) and runs back down it.
 */
export const FEELS  = 3.6
export const GROWS  = 1.7
export const BREAKS = 0.75

const RUNUP         = 2.2

/** How high over the level the sea can run up a beach: the sheet is held this high where it might, so there is a surface to draw the wash on. */
const LIFT = HIGHEST * RUNUP + 0.05

/** And how far over the swell it is held near the camera, where it follows it: enough that the facets between two rings never dip under the wash's true edge. */
const HOLD = 0.12

/** From how far off the camera the sheet stops heaving and lies at the level, and where it has quite: past it a swell is a few pixels high. */
const NEAR = 28
const FAR  = 70

/**
 * The radii of the sheet's rings, from the middle out: each a little wider
 * than the last, so a ring's step out matches a spoke's step round, until
 * `FINE`, and then in long strides to the edge.
 */
function radii (tier: QualityTier): number[] {
  const grow = 1 + Math.PI * 2 / SPOKES[tier]
  const out  = [ FIRST ]

  while (out.at(-1)! < EDGE)
    out.push(Math.min(EDGE, out.at(-1)! * (out.at(-1)! < FINE ? grow : COARSE)))

  return out
}

/**
 * The sea's sheet: rings round a point, fine at the middle and coarse at the
 * edge, which the sea's shader carries about under whoever is looking
 * (`heaveSheet`): wherever the camera is, the water near it is fine enough
 * for the swell to lift. It is drawn at the tide's level; the rest is the
 * shader's.
 */
export function createSheet (tier: QualityTier): THREE.BufferGeometry {
  const spokes          = SPOKES[tier]
  const rings           = radii(tier)
  const positions       = new Float32Array((1 + rings.length * spokes) * 3)
  const index: number[] = []

  rings.forEach((radius, ring) => {
    for (let spoke = 0; spoke < spokes; spoke += 1) {
      const turn = (spoke + ring % 2 * 0.5) / spokes * Math.PI * 2
      const at   = (1 + ring * spokes + spoke) * 3

      positions[at]     = Math.cos(turn) * radius
      positions[at + 2] = Math.sin(turn) * radius
    }
  })

  // The middle: a fan round the camera's own foot.
  for (let spoke = 0; spoke < spokes; spoke += 1)
    index.push(0, 1 + (spoke + 1) % spokes, 1 + spoke)

  // And each ring to the next, the odd rings turned half a spoke so the
  // triangles are near even.
  for (let ring = 0; ring < rings.length - 1; ring += 1) {
    const inner = 1 + ring * spokes
    const outer = inner + spokes

    for (let spoke = 0; spoke < spokes; spoke += 1) {
      const next = (spoke + 1) % spokes

      if (ring % 2 === 0) {
        index.push(inner + spoke, inner + next, outer + spoke)
        index.push(inner + next, outer + next, outer + spoke)
      }
      else {
        index.push(inner + spoke, outer + next, outer + spoke)
        index.push(inner + spoke, inner + next, outer + next)
      }
    }
  }

  const geometry = new THREE.BufferGeometry()

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setIndex(index)

  return geometry
}

/**
 * How high the sea stands over its level at a place, from the swell there
 * in deep water (`swell`) and the depth of still water over the bottom
 * (`depth`, negative up the beach): grown over the shelf, broken over the
 * last of it into a bore that runs up the sand.
 */
export function riseOf (swell: Node<'float'>, depth: Node<'float'>): Node<'float'> {
  const grown  = swell.mul(mix(GROWS, 1, smoothstep(BREAKS, FEELS, depth)))
  const broken = max(swell, swell.mul(-0.25)).mul(RUNUP)

  return mix(broken, grown, smoothstep(BREAKS * 0.15, BREAKS, depth))
}

/**
 * The sheet where it is drawn: carried under the camera, lifted by the swell
 * near it, where it is fine enough to follow the wash up the land too; and
 * further off held at the top of the wash wherever the sea may run up the
 * land, so the shader has a surface there to draw it on (and leaves out what
 * is dry). `height` is `riseOf` at the place, and `depth` the still
 * water's there.
 */
export function heaveSheet (height: (at: Node<'vec2'>) => { rise: Node<'float'>, depth: Node<'float'> }): Node<'vec3'> {
  const at              = positionGeometry.xz.add(cameraPosition.xz)
  const { rise, depth } = height(at)
  const off             = distance(at, cameraPosition.xz)
  const shore           = smoothstep(BREAKS * 2.5, BREAKS * 1.2, depth).mul(smoothstep(-LIFT * 3, -LIFT, depth))
  const flat            = mix(rise, float(0), smoothstep(NEAR, FAR, off))

  return vec3(at.x, max(flat.add(shore.mul(HOLD)), shore.mul(LIFT).mul(smoothstep(NEAR * 0.4, NEAR, off))), at.y)
}

// perf: a sheet of 80 spokes and some 80 rings, 13k triangles (56 spokes and
// 7k on a phone), lifted in the vertex stage by the swell (four sines) and
// one look at the land's height. Drawn once; nothing on the CPU.
