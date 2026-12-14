// src/world/features/kelp/gear.ts
import * as THREE from 'three'
import type { SeededRng } from 'threejs-scenes'

import { board } from '../../shared/boards.ts'
import type { Ground } from '../../shared/ground.ts'
import { KILN_PIT, KILN_RADIUS } from '../../shared/kelp.ts'
import type { Heap, Kelp, Kiln, Stance } from '../../shared/kelp.ts'
import { PALETTE } from '../../shared/palette.ts'
import { paint } from '../../shared/roof.ts'
import type { Waypoint } from '../../shared/path.ts'

/**
 * The weed's colours. Wrack is the sea's own olive (`wrack`), and thrown up
 * to dry it goes darker; a tangle's stalk dries near black. What burns in
 * a kiln is crusted black over the glow, greyed with ash where it has
 * burnt out; and the fork left in the heap is the boat's timber.
 */
const WRACK  = new THREE.Color(PALETTE.wrack).multiplyScalar(0.62)
const DRYING = new THREE.Color(PALETTE.wrack).lerp(new THREE.Color(PALETTE.peat), 0.5)
  .multiplyScalar(0.55)

const TANGLE = new THREE.Color(PALETTE.wrack).lerp(new THREE.Color(PALETTE.peat), 0.7)
  .multiplyScalar(0.4)

const CHARRED = new THREE.Color(PALETTE.rock).multiplyScalar(0.22)
const ASH     = new THREE.Color(PALETTE.cairn).multiplyScalar(0.62)
const TIMBER  = new THREE.Color(PALETTE.timber)

/** Stalks in a stook, how tall a stook stands, and how wide its foot is. */
const STOOK = { stalks: 9, tall: 1.15, foot: 0.42 } as const

/** How far apart the tangles lie over a stance, how far down its sides they hang, and how high the stance is. */
const DRAPE = { apart: 0.2, hang: 0.55, top: 0.5 } as const

/** How high a burning kiln's weed stands over its lip, and how high a laid one's is heaped. */
const FILL = { burning: 0.12, laid: 0.55 } as const

/** Module-scope scratch. */
const shade = new THREE.Color()

/** A geometry all of one colour, a little lighter or darker by `lay`. */
function dyed (geometry: THREE.BufferGeometry, colour: THREE.Color, lay: SeededRng): THREE.BufferGeometry {
  const tint = colour.clone().multiplyScalar(lay.range(0.85, 1.15))

  return paint(geometry, () => tint)
}

/**
 * A heap: a faceted lump, broad and low, pushed about a little at every
 * corner so no two are alike, its foot sunk in what it lies on. `colourAt`
 * paints it a face at a time, from how high the face's middle stands.
 */
export function lump (at: THREE.Vector3, radius: number, tall: number, lay: SeededRng, colourAt: (up: number) => THREE.Color): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(1, 1)
  const position = geometry.getAttribute('position')
  const pushed   = new Map<string, number>()
  const colours  = new Float32Array(position.count * 3)

  // The same push for the same corner, wherever the faces that share it list it.
  for (let index = 0; index < position.count; index += 1) {
    const key  = `${position.getX(index).toFixed(3)},${position.getY(index).toFixed(3)},${position.getZ(index).toFixed(3)}`
    const push = pushed.get(key) ?? lay.range(0.78, 1.16)

    pushed.set(key, push)
    position.setXYZ(index, position.getX(index) * push * radius, Math.max(position.getY(index), -0.3) * push * tall, position.getZ(index) * push * radius)
  }

  for (let face = 0; face < position.count; face += 3) {
    const colour = colourAt((position.getY(face) + position.getY(face + 1) + position.getY(face + 2)) / 3)

    for (let corner = 0; corner < 3; corner += 1)
      colour.toArray(colours, (face + corner) * 3)
  }

  geometry.computeVertexNormals()
  geometry.translate(at.x, at.y, at.z)
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3))
  geometry.deleteAttribute('uv')

  return geometry
}

/** A kiln's weed: burning, a low black crust with ash on it inside the lining; laid, a heap of dry wrack over it. */
function fill (kiln: Kiln, lay: SeededRng): THREE.BufferGeometry {
  const at = new THREE.Vector3(kiln.x, kiln.floor - KILN_PIT * 0.4, kiln.z)

  if (kiln.burning)
    return lump(at, KILN_RADIUS * 0.86, KILN_PIT * 0.6 + FILL.burning, lay, up => up > KILN_PIT * 0.45 && lay.next() < 0.45 ? ASH : CHARRED)

  return lump(at, KILN_RADIUS * 0.95, KILN_PIT * 0.4 + FILL.laid, lay, () => shade.copy(DRYING).multiplyScalar(lay.range(0.8, 1.2)))
}

/** A heap of wrack thrown down below a kiln. */
function heap (ground: Ground, { x, z, radius }: Heap, lay: SeededRng): THREE.BufferGeometry {
  return lump(new THREE.Vector3(x, ground.heightAt(x, z) - 0.06, z), radius, radius * 0.42, lay, () => shade.copy(WRACK).multiplyScalar(lay.range(0.75, 1.2)))
}

/** A stook: tangles stood on their holdfasts round a ring and leant together at the top, the wind through them. */
function stook (ground: Ground, { x, z }: Waypoint, stalks: number, lay: SeededRng): THREE.BufferGeometry[] {
  const foot  = ground.heightAt(x, z) - 0.04
  const lean  = lay.range(-0.06, 0.06)
  const top   = new THREE.Vector3(x + lean, foot + STOOK.tall * lay.range(0.9, 1.08), z - lean)
  const first = lay.range(0, Math.PI * 2)

  return Array.from({ length: stalks }, (_, index) => {
    const angle = first + index / stalks * Math.PI * 2 + lay.range(-0.2, 0.2)
    const reach = STOOK.foot * lay.range(0.85, 1.15)
    const from  = new THREE.Vector3(x + Math.cos(angle) * reach, foot, z + Math.sin(angle) * reach)
    const to    = top.clone().add(new THREE.Vector3(Math.cos(angle) * -0.08, lay.range(-0.05, 0.08), Math.sin(angle) * -0.08))

    return dyed(board(from, to, 0.06, 0.06), TANGLE, lay)
  })
}

/** The tangles over a stance: each laid across its top, its ends hanging down either side toward the beach. */
function drape (ground: Ground, { from, to }: Stance, apart: number, lay: SeededRng): THREE.BufferGeometry[] {
  const long   = Math.hypot(to.x - from.x, to.z - from.z)
  const along  = [ (to.x - from.x) / long, (to.z - from.z) / long ] as const
  const across = [ -along[1], along[0] ] as const
  const parts  = [] as THREE.BufferGeometry[]

  for (let run = 0.15; run < long - 0.1; run += apart * lay.range(0.8, 1.2)) {
    const x   = from.x + along[0] * run
    const z   = from.z + along[1] * run
    const top = new THREE.Vector3(x, ground.heightAt(x, z) + DRAPE.top + lay.range(-0.02, 0.04), z)

    for (const hand of [ -1, 1 ]) {
      const out  = DRAPE.hang * lay.range(0.8, 1.1)
      const down = new THREE.Vector3(x + across[0] * hand * out * 0.7, 0, z + across[1] * hand * out * 0.7)

      down.y = ground.heightAt(down.x, down.z) + 0.04

      parts.push(dyed(board(top, down, 0.05, 0.07), TANGLE, lay))
    }
  }

  return parts
}

/** The fork left standing in the laid kiln's weed, its shaft leaning toward the sea. */
function fork (kiln: Kiln): THREE.BufferGeometry[] {
  const foot = new THREE.Vector3(kiln.x - kiln.fall[1] * 0.25, kiln.floor + FILL.laid * 0.5, kiln.z + kiln.fall[0] * 0.25)
  const head = foot.clone().add(new THREE.Vector3(kiln.fall[0] * 0.45, 1.25, kiln.fall[1] * 0.45))
  const tine = (hand: number): THREE.BufferGeometry => board(
    foot.clone().add(new THREE.Vector3(kiln.fall[1] * hand * 0.07, -0.28, -kiln.fall[0] * hand * 0.07)),
    foot.clone().add(new THREE.Vector3(kiln.fall[1] * hand * 0.05, 0.02, -kiln.fall[0] * hand * 0.05)),
    0.025,
    0.025,
  )

  return [ board(foot, head, 0.045, 0.045), tine(-1), tine(1) ].map(part => paint(part, () => TIMBER))
}

/**
 * The kelp's weed and its fork, in the world's frame, coloured a vertex,
 * for the pier's gear mesh: each kiln's fill, the heaps below them, the
 * stooks beside them and the tangles over the stances. `spare` is a
 * phone's: fewer stalks in a stook and over a stance.
 */
export function kelpGear (kelp: Kelp, ground: Ground, lay: SeededRng, spare: boolean): THREE.BufferGeometry[] {
  const parts = [] as THREE.BufferGeometry[]

  for (const kiln of kelp.kilns) {
    parts.push(fill(kiln, lay))

    if (!kiln.burning)
      parts.push(...fork(kiln))
  }

  for (const each of kelp.heaps)
    parts.push(heap(ground, each, lay))

  for (const each of kelp.stooks)
    parts.push(...stook(ground, each, spare ? 6 : STOOK.stalks, lay))

  for (const each of kelp.stances)
    parts.push(...drape(ground, each, spare ? DRAPE.apart * 1.6 : DRAPE.apart, lay))

  return parts
}

// perf: trivial — some 1.9k triangles (1.2k on a phone) into the pier's
// gear mesh, built once.
