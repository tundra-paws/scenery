// src/world/features/yair/net.ts
import * as THREE from 'three'

import { createLitMaterial } from '../../shared/lit.ts'
import type { Yair } from '../../shared/yair.ts'
import type { World } from '../../world.ts'
import { hitch } from './gear.ts'
import { NET } from './plan.ts'

/** Module-scope scratch, so a step allocates nothing. */
const from = new THREE.Vector3()
const to   = new THREE.Vector3()

/** The net on the yair's stakes, and the one thing it does. */
export interface Net {
  mesh: THREE.Mesh

  /** Belly as the wind has it at `time` seconds. */
  blow (time: number): void
  dispose (): void
}

/** The net as it hangs in still air: its corners, how far each gives to the wind, and the triangles of its cords. */
interface Woven {
  rest:  Float32Array
  give:  Float32Array
  index: number[]
}

/**
 * Weave it: span by span between the stakes, knot by knot. Every knot is
 * two corners, one over the other, a cord's width apart, and the cords
 * between knots are drawn from them: one down to the right and one down to
 * the left across each mesh, and one along the foot it is laced by.
 */
function weave (yair: Yair, [ strips, deep ]: readonly [number, number]): Woven {
  const spans   = yair.stakes.length - 1
  const columns = strips + 1
  const rows    = deep + 1
  const count   = spans * columns * rows * 2
  const rest    = new Float32Array(count * 3)
  const give    = new Float32Array(count)
  const index   = [] as number[]

  for (let span = 0; span < spans; span += 1) {
    hitch(yair, yair.stakes[span]!, from)
    hitch(yair, yair.stakes[span + 1]!, to)

    // Over the wall it comes down to the crest; in the eye, to the hurdle's top.
    const eyed = Math.abs((yair.stakes[span]!.along + yair.stakes[span + 1]!.along) / 2 - yair.eye.along) < yair.eye.half
    const foot = eyed ? yair.held + 0.1 : yair.crest + NET.laced

    for (let column = 0; column < columns; column += 1) {
      const part = column / strips
      const head = from.y + (to.y - from.y) * part - NET.sag * 4 * part * (1 - part)

      for (let row = 0; row < rows; row += 1) {
        const down = row / deep
        const knot = ((span * columns + column) * rows + row) * 2

        for (const [ corner, lift ] of [[ knot, NET.cord / 2 ], [ knot + 1, -NET.cord / 2 ]] as const) {
          rest[corner * 3]     = from.x + (to.x - from.x) * part
          rest[corner * 3 + 1] = head + (foot - head) * down + lift
          rest[corner * 3 + 2] = from.z + (to.z - from.z) * part

          // Fast at the stakes, the rope and the wall: it is the middle of a span that moves.
          give[corner] = Math.sin(Math.PI * part) * Math.sin(Math.PI * (0.12 + 0.88 * down) * (eyed ? 0.8 : 1))
        }

        if (column === strips)
          continue

        const across = knot + rows * 2

        if (row < deep)
          index.push(knot, knot + 1, across + 3, knot, across + 3, across + 2, across, across + 1, knot + 3, across, knot + 3, knot + 2)
        else
          index.push(knot, knot + 1, across + 1, knot, across + 1, across)
      }
    }
  }

  return { rest, give, index }
}

/**
 * The net as a phone has it: woven the same, coarser, and still, drawn from
 * both sides, for the pier's gear to be joined with. It saves the phone a
 * draw call, and a net laced fast all round moves little.
 */
export function stillNet (yair: Yair): THREE.BufferGeometry {
  const { rest, index } = weave(yair, NET.meshes.mobile)
  const geometry        = new THREE.BufferGeometry()
  const back            = [] as number[]

  for (let corner = 0; corner < index.length; corner += 3)
    back.push(index[corner]!, index[corner + 2]!, index[corner + 1]!)

  geometry.setAttribute('position', new THREE.BufferAttribute(rest, 3))
  geometry.setIndex([ ...index, ...back ])
  geometry.computeVertexNormals()

  return geometry
}

/**
 * The net along the yair's seaward arc: laced to a rope from stake to
 * stake at its head and to the wall's top at its foot, and across the eye
 * down to the hurdle. Stretched, so it is drawn as what a net is: its
 * meshes, cord by cord, with the sea and the sky through them; far off
 * they run together into a veil. Wet and heavy, and fast all round, so it
 * does not fly as the nets on the beach do: each span bellies a little from
 * the wind and eases as a gust goes by, the same gust the grass shows.
 */
export function createNet (world: World, colour: THREE.Color): Net {
  const { yair, wind }        = world
  const [ strips, deep ]      = NET.meshes[world.quality.tier]
  const spans                 = yair.stakes.length - 1
  const knots                 = (strips + 1) * (deep + 1) * 2
  const { rest, give, index } = weave(yair, [ strips, deep ])
  const position              = new THREE.BufferAttribute(new Float32Array(rest.length), 3)

  position.setUsage(THREE.DynamicDrawUsage)

  const geometry = new THREE.BufferGeometry()
  const first    = yair.stakes[0]!
  const last     = yair.stakes.at(-1)!

  geometry.setAttribute('position', position)
  geometry.setIndex(index)

  // It moves every step, so the sphere three culls by is set once, round everywhere it can reach.
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3((first.x + last.x) / 2, yair.crest, (first.z + last.z) / 2), Math.hypot(last.x - first.x, last.z - first.z) / 2 + 4)

  // The beach nets' material, and so their program: cloth seen from both sides.
  const material = createLitMaterial(world, { name: 'nets', color: colour, side: THREE.DoubleSide })

  material.sheds()

  const mesh = new THREE.Mesh(geometry, material)

  mesh.name = 'yair-net'

  return {
    mesh,

    blow (time) {
      for (let span = 0; span < spans; span += 1) {
        const middle = span * knots + knots / 2
        const gust   = wind.gustAt(rest[middle * 3]!, rest[middle * 3 + 2]!, time)
        const belly  = NET.belly[0] + NET.belly[1] * gust + 0.02 * Math.sin(span * 1.9 - time * 1.7)

        for (let at = span * knots; at < (span + 1) * knots; at += 1) {
          const moved = give[at]! * belly

          position.setXYZ(at, rest[at * 3]! + wind.direction[0] * moved, rest[at * 3 + 1]!, rest[at * 3 + 2]! + wind.direction[1] * moved)
        }
      }

      position.needsUpdate = true
    },

    dispose () {
      geometry.dispose()
      material.dispose()
      mesh.removeFromParent()
    },
  }
}

// perf: trivial — one draw call of some 1.1k triangles on a desktop, casting
// no shadow (a shadow map cannot draw a cord). A step asks the wind once a
// span and writes 650 vertices. A phone's is 800 triangles of the pier's gear.
