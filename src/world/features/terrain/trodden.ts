// src/world/features/terrain/trodden.ts
import { cos, dot, float, floor, length, max, mix, mx_cell_noise_float, mx_noise_float, positionWorld, sin, smoothstep, vec2, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import type { Worn } from './wear.ts'


/**
 * How much of the white is left where the way is trodden: the snow packed
 * hard by feet is still snow, greyed by the earth and the peat carried up
 * on boots. A print is greyer than the snow round it; where the middle of
 * the way is worn through, there is hardly any left.
 */
const TRAMPLED = 0.62
const PRINTED  = 0.3
const THROUGH  = 0.9

/**
 * Where the middle of the way is worn through to the earth: within this
 * share of its half-width, where the way's own noise (this many cycles a
 * unit) is past these, so it goes in patches along it and is never ruled.
 */
const WORN_MIDDLE = 0.85
const WORN_PITCH  = 0.45
const WORN        = [ -0.2, 0.15 ] as const

/** How much of a fall's own dunes and ridges are left on a trodden way: feet flatten them. */
const FLATTENED = 0.2

/**
 * The bank either side, in the way's half-widths from its middle: where the
 * trench's wall starts up, where the crest of what was kicked aside is, and
 * where it is level with the fall again; how high its crest stands over an
 * even fall, in world units, and how much that wanders along it.
 */
const WALL    = [ 0.8, 1.22 ] as const
const SPILLS  = 2.7
const BANKED  = 0.3
const WANDERS = 0.55

/** How far the trench's floor lies under an even fall, in world units: the fall's depth, less what is packed down on it. */
const SUNK = 0.16

/**
 * A boot print: the cells they are scattered in, a unit across; the share of
 * cells with one; its half-length and half-width; how deep it is pressed;
 * how far it may be turned from the way, in radians; and the pixel size, in
 * world units, between which prints come in: too fine to see past it, and
 * only the grey they leave between them.
 */
const PRINT       = 0.36
const PRINTS      = 0.78
const PRINT_SIZE  = [ 0.14, 0.055 ] as const
const PRINT_DEEP  = 0.055
const PRINT_TURN  = 0.5
const PRINT_SHOWN = [ 0.06, 0.025 ] as const

/** A sheep's trod through the snow: how much lower its middle lies, in world units, how much of the white the flock has broken there, and its sides as a share of its half-width. */
const TROD_SUNK = 0.07
const TRACKED   = 0.5
const TROD_SIDE = [ 0.45, 1.25 ] as const

/** The way through a fall: how much white is left on each fragment of the land, and how far the pack there is raised over or sunk under an even fall. */
export interface Trodden {

  /** A share to multiply what lies by: 1 off every way. */
  cover: Node<'float'>

  /** A share to multiply the fall's own relief by: 1 off every way, less on it. */
  deep: Node<'float'>

  /** World units over an even fall, before the fall's own depth is taken into it. */
  raised: Node<'float'>

  /** How much of the earth under it is trodden to mud: what the snow is greyed by, and what shows where it is worn through. */
  mud: Node<'float'>
}

/**
 * The prints at a fragment of the way: a boot's oval in a scattered few of
 * the cells round it, each turned near the way the way runs, 1 at the
 * deepest of one. Four cells are read, the ones whose prints can reach.
 */
function printsAt (along: Node<'vec2'>): Node<'float'> {
  const at   = positionWorld.xz.div(PRINT)
  const base = floor(at.sub(0.5))

  let pressed: Node<'float'> = float(0)

  for (const [ dx, dz ] of [[ 0, 0 ], [ 1, 0 ], [ 0, 1 ], [ 1, 1 ]] as const) {
    const id     = base.add(vec2(dx, dz))
    const middle = id.add(vec2(mx_cell_noise_float(vec3(id, 1.5)), mx_cell_noise_float(vec3(id, 7.5))))
    const turn   = mx_cell_noise_float(vec3(id, 3.5)).sub(0.5)
      .mul(PRINT_TURN * 2)
    const there = smoothstep(1 - PRINTS, 1 - PRINTS + 0.02, mx_cell_noise_float(vec3(id, 5.5)))
    const way   = vec2(along.x.mul(cos(turn)).sub(along.y.mul(sin(turn))), along.x.mul(sin(turn)).add(along.y.mul(cos(turn))))
    const off   = at.sub(middle).mul(PRINT)
    const u     = dot(off, way).div(PRINT_SIZE[0])
    const v     = dot(off, vec2(way.y.negate(), way.x)).div(PRINT_SIZE[1])

    // A sole and a heel: narrower at the waist, a little behind the middle.
    const waist = smoothstep(0.5, 0, u.add(0.2).abs()).mul(0.3)
      .oneMinus()
    const sole  = length(vec2(u, v.div(waist)))

    pressed = max(pressed, smoothstep(1, 0.55, sole).mul(there))
  }

  return pressed
}

/**
 * The ways through the snow (`wear.ts` says where they go): somebody has
 * been up and down them since it fell. Not worn to the earth, as a path in
 * the grass is, but trodden: the snow on them packed and greyed, sunk a
 * hand under the fall either side, the snow kicked aside banked up along
 * both edges in a crest the low sun catches; boot prints in it, near
 * enough to see; and down the middle, where most feet go, worn through to
 * the earth in patches. A sheep's trod is a narrow trough. `pixel` is how
 * much of the world a pixel covers there.
 */
export function treadTheWays ({ onPath, onTrod, across, trodAcross, along }: Worn, pixel: Node<'float'>): Trodden {
  const way     = positionWorld.xz
  const wander  = mx_noise_float(vec3(way.mul(0.21), 4.2))
  const wall    = smoothstep(WALL[0], WALL[1], across.add(wander.mul(0.08)))
  const spilled = smoothstep(SPILLS, WALL[1], across)
  const crest   = wall.mul(spilled).mul(wander.mul(WANDERS).add(1))
    .mul(BANKED)
  const floor   = wall.oneMinus().mul(-SUNK)

  // The prints, where a pixel is small enough to hold one; past that, the
  // grey of the many there are.
  const shown   = smoothstep(PRINT_SHOWN[0], PRINT_SHOWN[1], pixel)
  const pressed = printsAt(along).mul(onPath)
  const printed = mix(float(0.35), pressed, shown).mul(onPath)

  // The middle, worn through in patches.
  const patchy = mx_noise_float(vec3(way.mul(WORN_PITCH), 9.1)).add(mx_noise_float(vec3(way.mul(WORN_PITCH * 3.1), 2.3)).mul(0.4))
  const middle = smoothstep(WORN_MIDDLE, 0, across).mul(smoothstep(WORN[0], WORN[1], patchy))

  const trod     = smoothstep(TROD_SIDE[1], TROD_SIDE[0], trodAcross)
  const trampled = mix(1, TRAMPLED, onPath).mul(printed.mul(-PRINTED).add(1))
    .mul(middle.mul(onPath).mul(-THROUGH)
      .add(1))

  return {
    cover:  trampled.mul(onTrod.mul(-TRACKED).add(1)),
    mud:    onPath,
    deep:   mix(1, FLATTENED, max(onPath, trod.mul(0.6))),
    raised: crest.add(floor).sub(pressed.mul(shown).mul(PRINT_DEEP))
      .sub(trod.mul(TROD_SUNK).mul(onPath.oneMinus())),
  }
}

// perf: middling, on the land's fragments only — two noises for the bank
// and the worn middle, and four cells of four cell-hashes for the prints,
// with a sine and a cosine each. No texture of its own: the way's picture
// (`wear.ts`) is read four more times for which way it runs. Nothing per frame.
