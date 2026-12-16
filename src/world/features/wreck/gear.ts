// src/world/features/wreck/gear.ts
import * as THREE from 'three'
import type { SeededRng } from 'threejs-scenes'
import { smoothstep } from 'threejs-scenes/primitives'

import { PALETTE } from '../../shared/palette.ts'
import { paint } from '../../shared/roof.ts'
import type { Point, Wreck } from '../../shared/wreck.ts'

/** Her oak gone silver where the sea leaves it dry, and dark with weed where it covers it; and her keel and the strakes, tarred once. */
const SILVER = new THREE.Color(PALETTE.timber).lerp(new THREE.Color(PALETTE.rock), 0.55)
  .multiplyScalar(0.9)
const SODDEN = new THREE.Color(PALETTE.timber).lerp(new THREE.Color(PALETTE.wrack), 0.6)
  .multiplyScalar(0.5)
const TARRED = new THREE.Color(PALETTE.timber).multiplyScalar(0.32)

/** How far under high water the weed starts on her, and how far under that it is thickest. */
const WEED = { from: -0.15, full: -0.75 } as const

/** A frame's moulding (out from the hull) and siding (along her); the keel's; the stem's; a strake's width and thickness. */
const FRAME  = { moulded: 0.2, sided: 0.17 } as const
const KEEL   = { moulded: 0.3, sided: 0.26 } as const
const STEM   = { moulded: 0.28, sided: 0.24 } as const
const STRAKE = { wide: 0.4, thick: 0.07 } as const
const MAST   = 0.34
const YARD   = 0.2

/** Module-scope scratch. */
const tint  = new THREE.Color()
const basis = new THREE.Matrix4()
const xAxis = new THREE.Vector3()
const yAxis = new THREE.Vector3()
const zAxis = new THREE.Vector3()

/**
 * A timber from one point to another as a box, turned so its `moulded`
 * side faces `outward` (made square to its length first) and its `sided`
 * one lies across.
 */
function timber (from: Point, to: Point, outward: THREE.Vector3, moulded: number, sided: number): THREE.BufferGeometry {
  const start = new THREE.Vector3(...from)
  const end   = new THREE.Vector3(...to)
  const long  = start.distanceTo(end)

  xAxis.copy(end).sub(start)
    .normalize()
  yAxis.copy(outward).addScaledVector(xAxis, -outward.dot(xAxis))
    .normalize()
  zAxis.crossVectors(xAxis, yAxis)

  const geometry = new THREE.BoxGeometry(long + sided * 0.5, moulded, sided)

  geometry.applyMatrix4(basis.makeBasis(xAxis, yAxis, zAxis).setPosition(start.add(end).multiplyScalar(0.5)))

  return geometry
}

/** Coloured as the tide has left it: weed below the mark, silver over it, the tarred parts darker. */
function weathered (geometry: THREE.BufferGeometry, level: number, tarred: boolean, rng: SeededRng): THREE.BufferGeometry {
  const own = rng.range(0.85, 1.1)

  return paint(geometry, at => tint.copy(tarred ? TARRED : SILVER).lerp(SODDEN, smoothstep(level + WEED.from, level + WEED.full, at.y))
    .multiplyScalar(own))
}

/** Boards between each pair of points along a run. */
function along (run: readonly Point[], outward: THREE.Vector3, moulded: number, sided: number): THREE.BufferGeometry[] {
  return run.slice(1).map((point, index) => timber(run[index]!, point, outward, moulded, sided))
}

/**
 * The wreck's timbers (`shared/wreck.ts`), for the pier's gear mesh: her
 * keel, her frames up both sides as far as each is left, her stem, the
 * stumps of her sternpost and her mast, the yard across her, and the strakes still on her. A phone gets
 * every other frame and only the three lowest strakes of her low side.
 */
export function wreckGear (wreck: Wreck, level: number, rng: SeededRng, spare: boolean): THREE.BufferGeometry[] {
  const [ ax, az ] = wreck.along
  const lengthwise = new THREE.Vector3(ax, 0, az)
  const parts      = [] as THREE.BufferGeometry[]
  const up         = new THREE.Vector3(0, 1, 0)

  parts.push(weathered(timber(wreck.keel[0], wreck.keel[1], up, KEEL.moulded, KEEL.sided), level, true, rng))

  wreck.frames.forEach((frame, index) => {
    if (spare && index % 2 === 1)
      return

    for (const side of [ frame.high, frame.low ])
      for (const part of along(side, lengthwise, FRAME.sided, FRAME.moulded))
        parts.push(weathered(part, level, false, rng))
  })

  for (const part of [ ...along(wreck.stem, new THREE.Vector3(-az, 0, ax), STEM.moulded, STEM.sided), ...along(wreck.stern, new THREE.Vector3(-az, 0, ax), STEM.moulded, STEM.sided) ])
    parts.push(weathered(part, level, false, rng))

  parts.push(weathered(timber(wreck.mast[0], wreck.mast[1], lengthwise, MAST, MAST), level, false, rng))
  parts.push(weathered(timber(wreck.yard[0], wreck.yard[1], up, YARD, YARD), level, false, rng))

  // A strake's face looks out from her side: square to her length and to
  // the frame it is nailed to, away from her middle.
  wreck.strakes.slice(0, spare ? 3 : undefined).forEach(strake => {
    for (let index = 1; index < strake.length; index += 1) {
      const from    = strake[index - 1]!
      const to      = strake[index]!
      const outward = new THREE.Vector3((from[0] + to[0]) / 2 - wreck.x, 0, (from[2] + to[2]) / 2 - wreck.z)

      outward.addScaledVector(lengthwise, -outward.dot(lengthwise))
      parts.push(weathered(timber(from, to, outward.setY(-0.4 * outward.length()), STRAKE.thick, STRAKE.wide), level, true, rng))
    }
  })

  return parts
}

// perf: trivial — some 120 boxes of twelve triangles (60 on a phone), built
// once into the pier's gear: no draw call of its own.
