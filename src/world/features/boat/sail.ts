// src/world/features/boat/sail.ts
import * as THREE from 'three'

import type { World } from '../../world.ts'
import { CLOTHS, createClothMaterial } from '../../shared/canvas.ts'
import { LENGTH, LUG, MAST, ROPE, SAIL, STEMHEAD, TIMBER, YARD } from './hull.ts'

/**
 * Cells the cloth is drawn in from luff to leech and from head to foot, on a
 * phone and elsewhere: fine enough that its belly and its creases are
 * curves. The cloths it is sewn from are drawn on it (`canvas.ts`), not cut
 * into it, so the cells need not meet the seams.
 */
const PANELS = { mobile: [ 9, 7 ], desktop: [ 16, 12 ], highEnd: [ 20, 15 ]} as const

/**
 * How far off the bow the wind has to come to lay the sail right over to one
 * side, as the part of it that blows across the boat: about what the boat
 * sheers to in a lull (`SWING` in `mooring.ts`).
 */
const ABEAM = 0.15

/** How far the clew is carried to leeward when the sail is laid right over, and how deep the belly in it is then. */
const CARRY = 0.78
const BELLY = 0.3

/**
 * Under way, sheeted and full: how much deeper the belly in it is, how much
 * of its shaking is left it, and how much of the foot's angle off the boat's
 * middle line the yard at its head swings to. The rest is twist.
 */
const FULL   = 0.5
const STEADY = 0.14
const TWIST  = 0.62

/** How far a fold running from luff to leech throws the cloth, as a curtain's folds hang from its rail: what it keeps in a lull, and what a full gust adds. */
const SHAKE = [ 0.15, 0.13 ] as const

/** How far the same wave lifts the foot and the leech: in a lull, and what a gust adds. */
const LIFT = [ 0.03, 0.09 ] as const

/**
 * The creases a lugsail sets in: the strain runs from the peak down to the
 * tack, and the cloth either side of that line falls into soft folds along
 * it, how deep and how many across the sail; and the leech, which no spar
 * holds, curls a little off the wind's side, how far.
 */
const CREASE = { deep: 0.045, folds: 5.5 } as const
const CURL   = 0.06

/** The nearest the cloth comes to the middle line of the boat where the mast stands: it lies against the mast, not through it. */
const AGAINST = MAST.half * 0.8 + 0.025

/** The sheet: where it is made fast, on the stern post, how far it sags between there and the clew, and how thick it is. */
const SHEET = { along: -STEMHEAD.along, up: STEMHEAD.up + 0.1, sag: 0.16, thick: 0.045 } as const

/** The reef points: how far down the sail each row of them is tied, and how long and thick a point hangs. */
const REEFS = [ 0.58, 0.79 ] as const
const POINT = { long: 0.2, thick: 0.035 } as const

/** How far off the cloth a reef point is drawn, on either side of it. */
const OFF = 0.02

/** A reef point's line: rope gone dark with handling. */
const TIE = ROPE.clone().multiplyScalar(0.5)

/**
 * Stowed for the night: the height its foot comes down to rest at, on the
 * thwarts; how much of its hoist the bundle of yard and cloth still stands
 * over that; and how much of its belly and its shake is gathered in.
 */
const STOW = { rests: 0.86, bundle: 0.085, gathered: 0.8 } as const

/** The yard's two ends, past the sail's head, and its slope: how far along and how far up, in the sail's own plane. */
const SPAR = (() => {
  const run  = Math.hypot(LUG.peak[0] - LUG.throat[0], LUG.peak[1] - LUG.throat[1])
  const down = [ (LUG.peak[0] - LUG.throat[0]) / run, (LUG.peak[1] - LUG.throat[1]) / run ] as const

  return [
    [ LUG.throat[0] - down[0] * YARD.over, LUG.throat[1] - down[1] * YARD.over + YARD.thick / 2 ],
    [ LUG.peak[0] + down[0] * YARD.over, LUG.peak[1] + down[1] * YARD.over + YARD.thick / 2 ],
  ] as const
})()

/** The corners of the cloth, as how far from luff to leech and from head to foot: tack, clew, peak, throat. */
const CORNERS = [[ 0, 1 ], [ 1, 1 ], [ 1, 0 ], [ 0, 0 ]] as const

/** Module-scope scratch, so a step allocates nothing. */
const where   = new THREE.Vector3()
const along   = new THREE.Vector3()
const athwart = new THREE.Vector3()
const facing  = new THREE.Vector3()

/** The sail, and the one thing it does. */
export interface Sail {
  mesh: THREE.Mesh

  /**
   * Hang as the wind has it at `time` seconds: `gust` is how hard it blows
   * (0 to 1), `across` the part of it that blows over the boat to starboard.
   * Under way, `set` is how much of it draws (0 to 1) and `swing` how far
   * its foot is eased off the boat's middle line, to starboard, in radians.
   * `stowed` (0 to 1) is how far it has been lowered for the night: yard
   * and cloth come down the mast together to lie along the boat.
   */
  fill (time: number, gust: number, across: number, set?: number, swing?: number, stowed?: number): void

  /** Where its four corners are now, in the boat's own frame, written into `out`: tack, clew, peak, throat. */
  corners (out: readonly THREE.Vector3[]): void
  dispose (): void
}

/** Where the parts of the sail start in its geometry: the cloth's grid, the reef points, the sheet, the yard, and how many vertices in all. */
interface Layout {
  strips:  number
  down:    number
  rows:    number
  columns: number
  cloth:   number
  points:  number
  sheet:   number
  count:   number
}

/** A height in the sail, when it is `stowed` (0 to 1) of the way down. */
function lowered (y: number, stowed: number): number {
  return y + (STOW.rests + (y - LUG.tack[1]) * STOW.bundle - y) * stowed
}

function smoothstep (from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))

  return t * t * (3 - 2 * t)
}

/**
 * Where a place on the sail is, in the boat's own frame: `u` from the luff
 * (0) to the leech (1), `v` from the head (0) to the foot (1), in a wind
 * blowing `gust` hard and `across` the boat, at `time` seconds.
 *
 * A pure function of those. The head is laced to the yard and the luff is
 * taut from the throat to the tack, so neither moves; the cloth is freer
 * the further from both, and freest at the clew. With the wind ahead it is
 * a flag: it lies to whichever side the boat has sheered away from, with a
 * belly in it, and waves run down it from luff to leech and lift its foot,
 * bigger as it blows harder and never faster, so a gust cannot make it jump.
 * Where the mast stands it lies against the mast.
 *
 * Under way it is another thing (`set`, 0 to 1): sheeted, it stops shaking
 * and fills, a deep belly to leeward from luff to leech, and the whole of
 * it swings about the mast, the foot as far as the sheet is eased (`swing`)
 * and the yard at its head not so far, so it twists as a lugsail does.
 */
export function clothAt (u: number, v: number, time: number, gust: number, across: number, out: THREE.Vector3, set = 0, swing = 0): THREE.Vector3 {
  const headX = LUG.throat[0] + (LUG.peak[0] - LUG.throat[0]) * u
  const headY = LUG.throat[1] + (LUG.peak[1] - LUG.throat[1]) * u
  const footX = LUG.tack[0] + (LUG.clew[0] - LUG.tack[0]) * u
  const footY = LUG.tack[1] + (LUG.clew[1] - LUG.tack[1]) * u

  // The foot is cut with a little round to it, and hangs below the straight line.
  const round = 0.3 * Math.sin(Math.PI * u) * v * v
  const free  = u ** 0.8 * v ** 0.9
  const laid  = Math.max(-1, Math.min(1, across / ABEAM))
  const slack = (1 - 0.5 * Math.abs(laid)) * (1 - (1 - STEADY) * set)
  const shake = (SHAKE[0] + SHAKE[1] * gust) * slack
  const wave  = Math.sin(u * 16 + v * 2.4 - time * 2.2) + 0.5 * Math.sin(u * 9 - v * 3.1 - time * 1.5 + 1.1)
  const lift  = (LIFT[0] + LIFT[1] * gust) * (1 - set) * Math.sin(u * 5.1 - time * 3.7 + 0.8)

  // Slack, the clew is carried off to leeward and the cloth bellies after
  // it. Sheeted, the sheet has the clew and the swing below puts it where
  // it is: what is left is the belly, deepest a little forward of the middle.
  const carried = CARRY * (1 - set) * u * v ** 0.7
  const belly   = BELLY * (1 - set) * Math.sin(Math.PI * u) * v ** 0.6 + FULL * set * Math.sin(Math.PI * u ** 0.8) * Math.sin(Math.PI * (0.12 + 0.6 * v))

  // Its creases lie along the line from the peak to the tack (u from 1 to
  // 0 as v goes from 0 to 1), deepest half way along it and gone at the
  // edges that are held; and the free leech curls to leeward of its belly.
  const fold = CREASE.deep * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * Math.sin((u + v) * CREASE.folds * Math.PI)
  const curl = CURL * u ** 3 * Math.sin(Math.PI * Math.min(1, v * 1.15)) * (laid === 0 ? 1 : Math.sign(laid))

  let aside = LUG.aside + laid * (carried + belly) + shake * free * wave + fold * (0.5 + 0.5 * set) + curl * set

  const x = headX + (footX - headX) * v + 0.25 * free * shake * wave
  const y = headY + (footY - headY) * v - round + free * v * lift

  // The mast is to starboard of the cloth, from the foot up to the yard.
  aside = Math.min(aside, -AGAINST + 2 * smoothstep(0.1, 1.1, Math.abs(x - MAST.along)))

  return swung(x, y, aside, swing * (TWIST + (1 - TWIST) * v), out)
}

/** A place in the sail's own plane, swung about the mast by `angle`, to starboard: what is aft of the mast goes to starboard, what is forward of it to port. */
function swung (x: number, y: number, aside: number, angle: number, out: THREE.Vector3): THREE.Vector3 {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)

  return out.set(MAST.along + (x - MAST.along) * cos + aside * sin, y, aside * cos - (x - MAST.along) * sin)
}


/** How a sail of so many cells is laid out in its geometry. */
function layoutOf ([ strips, down ]: readonly [number, number]): Layout {
  const rows    = down + 1
  const columns = strips + 1
  const cloth   = columns * rows
  const points  = cloth + CLOTHS * REEFS.length * 8
  const sheet   = points + 6

  return { strips, down, rows, columns, cloth, points, sheet, count: sheet + 8 }
}

/**
 * The sail's geometry, its places all still to be filled: the cloth as one
 * sheet of vertices, shared, so it is shaded smooth, where each lies in the
 * sail as it was cut its pattern's place (`uv`); a quad for each side of
 * each reef point, the sheet in two, and the yard as a square spar.
 */
function createSailGeometry ({ strips, down, rows, columns, cloth, points, sheet, count }: Layout): THREE.BufferGeometry {
  const colour = new Float32Array(count * 3)
  const cut    = new Float32Array(count * 2).fill(-1)
  const index  = [] as number[]

  /** Two triangles between four vertices, given as the first of each pair. */
  const quad = (a: number, b: number): void => {
    index.push(a, a + 1, b + 1, a, b + 1, b)
  }

  for (let column = 0; column < columns; column += 1)
    for (let row = 0; row < rows; row += 1) {
      const at = column * rows + row

      SAIL.toArray(colour, at * 3)
      cut[at * 2]     = column / strips
      cut[at * 2 + 1] = row / down

      if (column < strips && row < down)
        quad(at, at + rows)
    }

  for (let point = 0; point < CLOTHS * REEFS.length * 2; point += 1) {
    for (let corner = 0; corner < 4; corner += 1)
      TIE.toArray(colour, (cloth + point * 4 + corner) * 3)

    quad(cloth + point * 4, cloth + point * 4 + 2)
  }

  for (let place = 0; place < 3; place += 1) {
    ROPE.toArray(colour, (points + place * 2) * 3)
    ROPE.toArray(colour, (points + place * 2 + 1) * 3)

    if (place < 2)
      quad(points + place * 2, points + place * 2 + 2)
  }

  for (let corner = 0; corner < 8; corner += 1)
    TIMBER.toArray(colour, (sheet + corner) * 3)

  for (let side = 0; side < 4; side += 1) {
    const next = (side + 1) % 4

    index.push(sheet + side, sheet + next, sheet + 4 + next, sheet + side, sheet + 4 + next, sheet + 4 + side)
  }

  const geometry = new THREE.BufferGeometry()

  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage))
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage))
  geometry.setAttribute('color', new THREE.BufferAttribute(colour, 3))
  geometry.setAttribute('uv', new THREE.BufferAttribute(cut, 2))
  geometry.setIndex(index)

  // It moves every step, so the sphere three culls by is set once, round
  // everywhere it can reach.
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(-0.8, 3.4, 0), LENGTH / 2 + 1)

  return geometry
}

/**
 * The boat's sail, hoisted to dry: a lugsail of undyed wool on its yard,
 * the sheet slack, shaking in the wind the boat lies head to.
 *
 * The largest thing the wind moves here, and it moves as the pennant over
 * it and the nets ashore do, from the same gust. It is the boat's child, so
 * it rides and swings with her, and is worked out in her frame. The low sun
 * shines through it (`letThrough`), and shows its seams against it. One
 * mesh: the cloth, smooth, its cloths, seams, patches and bolt rope drawn
 * on it (`canvas.ts`); the reef points tied across it, the sheet from its
 * clew to the stern post, and the yard its head is laced to, which swings
 * with it when she sails.
 */
export function createSail (world: World): Sail {
  const layout                                                       = layoutOf(PANELS[world.quality.tier])
  const { strips, down, rows, columns, cloth, points, sheet, count } = layout
  const geometry                                                     = createSailGeometry(layout)
  const position                                                     = geometry.getAttribute('position') as THREE.BufferAttribute
  const normal                                                       = geometry.getAttribute('normal') as THREE.BufferAttribute

  // Cloth is soft: shaded smooth, not in facets, with its weave on it, and
  // the light through it less where it is doubled.
  const material = createClothMaterial(world, 'sail')

  const mesh = new THREE.Mesh(geometry, material)

  mesh.name = 'boat-sail'

  /** How it was last filled, for whoever asks where its corners are. */
  const held = { time: 0, gust: 0, over: 0, set: 0, swing: 0, stowed: 0 }

  /** The sheet, from the clew to the stern post, hanging slack between or hauled all but straight; and the yard, swung as far as the head of the sail is. */
  function rig (clewX: number, clewY: number, clewZ: number, set: number, swing: number): void {
    for (let place = 0; place < 3; place += 1) {
      const part = place / 2
      const x    = clewX + (SHEET.along - clewX) * part
      const y    = clewY + (SHEET.up - clewY) * part - SHEET.sag * (1 - 0.8 * set) * 4 * part * (1 - part)
      const z    = clewZ * (1 - part)

      position.setXYZ(points + place * 2, x, y + SHEET.thick / 2, z)
      position.setXYZ(points + place * 2 + 1, x, y - SHEET.thick / 2, z)
    }

    for (let end = 0; end < 2; end += 1)
      for (let corner = 0; corner < 4; corner += 1) {
        const up  = (corner === 0 || corner === 3 ? -1 : 1) * YARD.thick / 2
        const off = (corner < 2 ? -1 : 1) * YARD.thick / 2

        swung(SPAR[end]![0], SPAR[end]![1] + up, LUG.aside + off, swing * TWIST, where)
        position.setXYZ(sheet + end * 4 + corner, where.x, where.y, where.z)
      }
  }

  /**
   * The cloth's normals, across the sheet from its neighbours either way:
   * the sheet is a grid, so this is two differences a vertex and nothing
   * allocated. What is not cloth is lit as if it faced the way the cloth
   * does nearest it (a reef point, the sheet) or up (the yard): too thin to
   * be shaded any other way.
   */
  function shadeCloth (): void {
    for (let column = 0; column < columns; column += 1)
      for (let row = 0; row < rows; row += 1) {
        const left  = Math.max(column - 1, 0) * rows + row
        const right = Math.min(column + 1, strips) * rows + row
        const up    = column * rows + Math.max(row - 1, 0)
        const below = column * rows + Math.min(row + 1, down)

        along.fromBufferAttribute(position, right).sub(where.fromBufferAttribute(position, left))
        athwart.fromBufferAttribute(position, below).sub(where.fromBufferAttribute(position, up))
        facing.crossVectors(along, athwart).normalize()
        normal.setXYZ(column * rows + row, facing.x, facing.y, facing.z)
      }

    for (let at = cloth; at < count; at += 1)
      normal.setXYZ(at, 0, 1, 0)

    normal.needsUpdate = true
  }

  return {
    mesh,

    fill (time, gust, over, set = 0, swing = 0, stowed = 0) {
      held.time   = time
      held.gust   = gust
      held.over   = over
      held.set    = set
      held.swing  = swing
      held.stowed = stowed

      for (let column = 0; column < columns; column += 1)
        for (let row = 0; row < rows; row += 1) {
          clothAt(column / strips, row / down, time, gust, over, where, set, swing)
          position.setXYZ(column * rows + row, where.x, where.y, where.z)
        }

      // The clew is the last of the cloth.
      const clewX = where.x
      const clewY = where.y
      const clewZ = where.z

      // A reef point hangs from where it goes through the cloth, a hair off it on either side.
      for (let line = 0; line < REEFS.length; line += 1)
        for (let web = 0; web < CLOTHS; web += 1) {
          clothAt((web + 0.5) / CLOTHS, REEFS[line]!, time, gust, over, where, set, swing)

          for (let side = 0; side < 2; side += 1) {
            const at  = cloth + ((line * CLOTHS + web) * 2 + side) * 4
            const off = where.z + (side ? OFF : -OFF)

            position.setXYZ(at, where.x - POINT.thick / 2, where.y, off)
            position.setXYZ(at + 1, where.x - POINT.thick / 2, where.y - POINT.long, off)
            position.setXYZ(at + 2, where.x + POINT.thick / 2, where.y, off)
            position.setXYZ(at + 3, where.x + POINT.thick / 2, where.y - POINT.long, off)
          }
        }

      rig(clewX, clewY, clewZ, set, swing)

      // Lowered, all of it comes down toward the thwarts and in toward the mast: the yard on top, the cloth gathered under it, the sheet on the boards.
      if (stowed > 0)
        for (let at = 0; at < count; at += 1)
          position.setXYZ(at, position.getX(at), lowered(position.getY(at), stowed), position.getZ(at) * (1 - STOW.gathered * stowed))

      shadeCloth()
      position.needsUpdate = true
    },

    corners (out) {
      CORNERS.forEach(([ u, v ], corner) => {
        clothAt(u, v, held.time, held.gust, held.over, out[corner]!, held.set, held.swing)
        out[corner]!.y  = lowered(out[corner]!.y, held.stowed)
        out[corner]!.z *= 1 - STOW.gathered * held.stowed
      })
    },

    dispose () {
      geometry.dispose()
      material.dispose()
      mesh.removeFromParent()
    },
  }
}

// perf: cheap — one draw call of some 470 triangles (a phone: 210), one more
// in the sun's shadow pass off a phone, and one in the sea's mirror. A step
// is a few sines for each of its 280 vertices (a phone: 150) and two
// differences for each of the cloth's normals; two buffers.
