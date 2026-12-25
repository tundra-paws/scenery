// src/world/features/pier/nets.ts
import * as THREE from 'three'
import { abs, float, floor, fract, fwidth, length, max, mix, mod, screenCoordinate, smoothstep, uv, vec2 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { SeededRng } from 'threejs-scenes'

import type { Ground } from '../../shared/ground.ts'
import { createLitMaterial } from '../../shared/lit.ts'
import type { Pier } from '../../shared/pier.ts'
import type { World } from '../../world.ts'
import { NET, POLE } from './plan.ts'

/** Rows a net is drawn in, from the rope it hangs on to its hem. */
const ROWS = 5

/**
 * The netting: how far it is across a mesh, knot to knot along the
 * diagonal, in world units (some four times a herring net's, as the
 * leaves are bigger than life: a mesh has to be a few pixels to be seen as
 * one); how much of a mesh's width each twine takes, and how much more the
 * knots do; and how deep the head rope it is laced to is.
 */
const MESH  = 0.45
const TWINE = 0.15
const KNOT  = 0.05
const HEAD  = 0.06

/** How many of a mesh's cycles a pixel may span before the meshes are a haze of twine, and by which they are. */
const FINE = [ 0.25, 0.6 ] as const

/** How far a net leans from the wind, as a part of how far it hangs: in a lull, and what a full gust adds. */
const LEAN = [ 0.05, 0.2 ] as const

/** How far a wave running along it throws its hem, the same way: what it keeps in a lull, and what a full gust adds. */
const THROW = [ 0.03, 0.09 ] as const

/** How far over the sand a hem stops, at the least. */
const CLEAR = 0.22

/** Module-scope scratch, so a step allocates nothing. */
const hung   = new THREE.Vector3()
const before = new THREE.Vector3()

/** The nets, and the one thing they do. */
export interface Nets {
  mesh: THREE.Mesh

  /** Hang as the wind has them at `time` seconds. */
  blow (time: number): void
  dispose (): void
}

/**
 * How much of each place on a net is twine (1) and how much the air through
 * its meshes (0): diamonds on its `uv` (along the rope and down from it, in
 * world units), the twine antialiased, a knot at every crossing; far off,
 * where the meshes are finer than the picture, the share of it that is
 * twine, which the threshold it is cut at (`cutAt`) turns into a stipple.
 */
function netting (): Node<'float'> {
  const at      = uv()
  const lattice = vec2(at.x.add(at.y), at.x.sub(at.y)).div(MESH)
  const off     = abs(fract(lattice).sub(0.5))
  const blur    = fwidth(lattice).max(1e-4)
  const edge    = float(0.5 - TWINE / 2)
  const along   = smoothstep(edge.sub(blur.x), edge.add(blur.x), off.x)
  const across  = smoothstep(edge.sub(blur.y), edge.add(blur.y), off.y)
  const knot    = smoothstep(edge.sub(KNOT).sub(blur.x), edge.sub(KNOT).add(blur.x), off.x)
    .mul(smoothstep(edge.sub(KNOT).sub(blur.y), edge.sub(KNOT).add(blur.y), off.y))
  const twine = max(max(along, across), knot)
  const haze  = smoothstep(FINE[0], FINE[1], length(blur))
  const share = 1 - (1 - TWINE) ** 2

  return max(mix(twine, float(share), haze), smoothstep(HEAD, HEAD * 0.6, at.y))
}

/** The nets' material: seen from both sides, and through, the twine kept and the meshes cut away. */
function createNetMaterial (world: World, colour: THREE.Color): THREE.Material {
  const material = createLitMaterial(world, { name: 'nets', color: colour, side: THREE.DoubleSide })

  material.sheds()
  material.opacityNode   = netting()
  material.alphaTestNode = cutAt()

  return material
}

/**
 * Where a fragment of net is cut away: a threshold that differs pixel by
 * pixel in a four by four pattern (Bayer's), so a part-covered pixel is
 * kept as often as it is covered, evenly, and not as a speckle.
 */
function cutAt (): Node<'float'> {
  const bayer = (x: Node<'float'>, y: Node<'float'>): Node<'float'> => x.mul(2).add(y.mul(3))
    .sub(x.mul(y).mul(4))
  const x     = floor(screenCoordinate.x)
  const y     = floor(screenCoordinate.y)
  const fine  = bayer(mod(x, 2), mod(y, 2))
  const broad = bayer(mod(floor(x.div(2)), 2), mod(floor(y.div(2)), 2))

  return fine.mul(4).add(broad)
    .add(0.5)
    .div(16)
}

/**
 * Where the rope the nets hang from is, `part` (0 to 1) of the way from pole
 * `span` to the next: a little under the poles' heads, and sagging between
 * them. Written into `out`.
 */
export function headRope (pier: Pier, span: number, part: number, out: THREE.Vector3): THREE.Vector3 {
  const from = pier.poles[span]!
  const to   = pier.poles[span + 1]!

  return out.set(
    from.x + (to.x - from.x) * part,
    from.top + (to.top - from.top) * part - POLE.rope - POLE.sag * 4 * part * (1 - part),
    from.z + (to.z - from.z) * part,
  )
}

/**
 * The nets on their poles: hung in folds from the rope to dry, a ragged hem
 * clear of the sand, leaning from the wind and stirring as it gusts.
 *
 * Like the pennant, they read the wind on the CPU (`wind.gustAt`) where they
 * hang, so they lift as the same gust flattens the grass behind them. The
 * rope end of every fold is still; the hem moves most. The wave that runs
 * along them never changes pace, only size, so a gust cannot make them jump.
 */
export function createNets (world: World, ground: Ground, lay: SeededRng, colour: THREE.Color): Nets {
  const { pier, wind } = world
  const spans          = pier.poles.length - 1
  const columns        = NET.folds + 1
  const count          = spans * columns * ROWS
  const rest           = new Float32Array(count * 3)
  const give           = new Float32Array(count)
  const position       = new THREE.BufferAttribute(new Float32Array(count * 3), 3)
  const knit           = new Float32Array(count * 2)
  const index          = [] as number[]
  let run              = 0

  for (let span = 0; span < spans; span += 1)
    for (let column = 0; column < columns; column += 1) {
      before.copy(hung)
      headRope(pier, span, column / NET.folds, hung)

      // How far along the rope this fold is, net as it was knitted: a pleat takes up net.
      if (column > 0)
        run += hung.distanceTo(before) + 2 * NET.pleat

      // A fold stands out of the line of the poles one way, the next the other.
      const pleat = (column & 1 ? 1 : -1) * NET.pleat
      const floor = ground.heightAt(hung.x, hung.z) + CLEAR
      const hang  = Math.min(lay.range(NET.hang[0], NET.hang[1]), hung.y - floor)

      for (let row = 0; row < ROWS; row += 1) {
        const down = row / (ROWS - 1)
        const at   = (span * columns + column) * ROWS + row

        rest[at * 3]     = hung.x + pier.seaward[0] * pleat * (0.4 + 0.6 * down)
        rest[at * 3 + 1] = hung.y - hang * down
        rest[at * 3 + 2] = hung.z + pier.seaward[1] * pleat * (0.4 + 0.6 * down)
        give[at]         = hang * down ** 1.4
        knit[at * 2]     = run
        knit[at * 2 + 1] = hang * down

        if (column < NET.folds && row < ROWS - 1)
          index.push(at, at + 1, at + ROWS + 1, at, at + ROWS + 1, at + ROWS)
      }
    }

  position.setUsage(THREE.DynamicDrawUsage)

  const geometry = new THREE.BufferGeometry()
  const first    = pier.poles[0]!
  const last     = pier.poles.at(-1)!

  geometry.setAttribute('position', position)
  geometry.setAttribute('uv', new THREE.BufferAttribute(knit, 2))
  geometry.setIndex(index)

  // They move every step, so the sphere three culls by is set once, round
  // everywhere they can reach.
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3((first.x + last.x) / 2, (first.foot + first.top) / 2, (first.z + last.z) / 2), Math.hypot(last.x - first.x, last.z - first.z) / 2 + 3)

  const material = createNetMaterial(world, colour)

  const mesh     = new THREE.Mesh(geometry, material)

  // It takes no shadow from the map: that would be a program of its own.
  mesh.name = 'pier-nets'

  return {
    mesh,

    blow (time) {
      for (let span = 0; span < spans; span += 1) {
        const from = (span * columns + NET.folds / 2) * ROWS
        const gust = wind.gustAt(rest[from * 3]!, rest[from * 3 + 2]!, time)

        for (let column = 0; column < columns; column += 1) {
          const wave = Math.sin((span * NET.folds + column) * 0.7 - time * 2.3) + 0.5 * Math.sin((span * NET.folds + column) * 0.31 - time * 1.1 + 1.7)
          const lean = LEAN[0] + LEAN[1] * gust + (THROW[0] + THROW[1] * gust) * wave

          for (let row = 0; row < ROWS; row += 1) {
            const at    = (span * columns + column) * ROWS + row
            const moved = give[at]! * lean

            // Pushed aside it swings up a little, as anything hung does.
            position.setXYZ(at, rest[at * 3]! + wind.direction[0] * moved, rest[at * 3 + 1]! + moved * lean * 0.5, rest[at * 3 + 2]! + wind.direction[1] * moved)
          }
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

// perf: trivial — one draw call (two where it casts a shadow) of some 260
// triangles. A step asks the wind once a span and writes two hundred
// vertices. A fragment works out its diamond, five smoothsteps, and a hash
// of where it is on the screen to be cut at.
