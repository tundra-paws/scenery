// src/world/shared/surface.ts
import * as THREE from 'three'
import { Fn, abs, clamp, dFdx, dFdy, float, fwidth, length, mix, mx_noise_float, mx_worley_noise_float, normalViewGeometry, positionGeometry, positionView, positionWorld, sin, smoothstep, step, uniform, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { QualityTier } from 'threejs-scenes'

import type { Sprayed } from './foliage.ts'
import type { FrostNodes } from './frost.ts'
import { PALETTE } from './palette.ts'
import { by } from './plume.ts'
import type { Plumed } from './plume.ts'
import type { SnowNodes } from './snow.ts'

/** Cycles of a pattern a pixel may span before it starts to fade, and by which it is gone. */
const SHARP = 0.22
const LOST  = 0.6

/**
 * What a texture gives a surface: its colour, from the plain one its material,
 * its vertices and its instances gave it, and its relief, the height of the
 * surface over its facet in world units, which turns the light on it
 * (`relief`) and, where there are vertices to move, moves them.
 */
export interface Surface {
  colour (plain: Node<'vec3'>): Node<'vec3'>
  height: Node<'float'>

  /** How much of a fall lies on it, where that is not by its height and its facet alone (`snow.lies`): a wall holds it in its joints. */
  holds?: (snow: SnowNodes) => Node<'float'>

  /** How much frost forms on it, where that is not by its facet alone (`frost.lies`): hoar grows on an edge first. */
  rimed?: (frost: FrostNodes) => Node<'float'>

  /** How much of the sea's frozen spray coats it, where that is not all that reaches it (`frost.glaze`): it runs off a standing face and freezes in streaks. */
  glazed?: (frost: FrostNodes) => Node<'float'>
}

/**
 * Where a texture is read: a place in the space the pattern lies still in
 * (the world's, for what never moves; the mesh's own, for what walks or
 * sways), how much of that space one pixel covers there, and whether this
 * tier draws the finest of the grain.
 */
export interface Seen {
  at:    Node<'vec3'>
  pixel: Node<'float'>
  fine:  boolean
}

/**
 * A pitch a material is told as it is drawn, not as it is made: two
 * surfaces whose grain differs only in its pitch are then one program.
 * Its cycles a unit each way, and the finest of them.
 */
export interface Tuned {
  cycles: Node<'vec3'>
  finest: Node<'float'>
}

/** A pattern's cycles a unit: one number, or one each way for a grain that runs, or one that is told (`tuned`). */
type Pitch = number | readonly [number, number, number] | Tuned

/** A palette colour as a node. */
export function ink (name: keyof typeof PALETTE): Node<'vec3'> {
  return uniform(new THREE.Color(PALETTE[name])) as unknown as Node<'vec3'>
}

/** A pitch as uniforms: what `grain` and `vein` take in place of numbers, for a material that shares its program. */
export function tuned ([ x, y, z ]: readonly [number, number, number]): Tuned {
  return { cycles: uniform(new THREE.Vector3(x, y, z)) as unknown as Node<'vec3'>, finest: uniform(Math.max(x, y, z)) as unknown as Node<'float'> }
}

/** The finest of a pitch, and the pitch as a vector. */
function spread (pitch: Pitch): [number | Node<'float'>, Node<'vec3'>] {
  if (typeof pitch === 'object' && 'cycles' in pitch)
    return [ pitch.finest, pitch.cycles ]

  const [ x, y, z ] = typeof pitch === 'number' ? [ pitch, pitch, pitch ] : pitch

  return [ Math.max(x, y, z), vec3(x, y, z) ]
}

/**
 * How much of a pattern is left at this distance: all of it while one cycle
 * spans a few pixels, none once a pixel spans half of one. Without it a
 * grain finer than the picture turns to sparkle, and its relief to noise.
 */
export function kept ({ pixel }: Seen, finest: number | Node<'float'>): Node<'float'> {
  return smoothstep(SHARP, LOST, pixel.mul(finest)).oneMinus()
}

/** How fast a number changes from one pixel to the next. three's typings give its derivatives to vectors only. */
function change (derive: (value: Node<'vec2'>) => Node<'vec2'>, value: Node<'float'>): Node<'float'> {
  return derive(value as unknown as Node<'vec2'>) as unknown as Node<'float'>
}

/** Where a texture is read from, on this tier. */
export function seenAt (at: Node<'vec3'>, tier: QualityTier): Seen {
  return { at, pixel: length(fwidth(at)), fine: tier !== 'mobile' }
}

/** A texture that lies still in the world: for the land, and what is built or strewn on it and never moves. */
export function inWorld (tier: QualityTier): Seen {
  return seenAt(positionWorld, tier)
}

/**
 * A texture that goes with the thing it is on: read where each vertex was
 * made, before its instance was placed, its mesh turned, or the wind moved
 * it. For what walks, floats or sways.
 */
export function inItself (tier: QualityTier): Seen {
  return seenAt(positionGeometry, tier)
}

/**
 * The one noise every texture here is made of: three's own gradient noise
 * (`mx_noise_float`, what the MaterialX nodes and the tsl-textures library
 * are built on), between about -1 and 1, so many cycles a unit, and faded
 * out where it is too fine to draw.
 */
export function grain (seen: Seen, pitch: Pitch): Node<'float'> {
  const [ finest, cycles ] = spread(pitch)

  return mx_noise_float(seen.at.mul(cycles)).mul(kept(seen, finest))
}

/** The same, for the finest of a surface: nothing at all on a phone. */
export function grit (seen: Seen, pitch: Pitch): Node<'float'> {
  return seen.fine ? grain(seen, pitch) : float(0)
}

/** A thin wandering line, 1 on it: where a noise crosses nothing. A crack, a seam, a vein. */
export function vein (seen: Seen, pitch: Pitch, width: number): Node<'float'> {
  const [ finest, cycles ] = spread(pitch)

  return smoothstep(0, width, abs(mx_noise_float(seen.at.mul(cycles)))).oneMinus()
    .mul(kept(seen, typeof finest === 'number' ? finest * 2 : finest.mul(2)))
}

/** Cells: 0 at the middle of each, toward 1 at its edge, flat across the ground (the x and z of the place). Pebbles, clumps. */
export function cells (seen: Seen, pitch: number): Node<'float'> {
  return mix(0.45, mx_worley_noise_float(seen.at.xz.mul(pitch)), kept(seen, pitch * 1.5))
}

/**
 * The normal of a surface with a relief on it, for a material's `normalNode`.
 *
 * Mikkelsen's bump mapping of an unparametrised surface, as three's own
 * `bumpMap` does it, but from a height that is worked out (three's wants a
 * texture to look up) and with nothing normalised: the height is in world
 * units, so a bump is as steep as it says and no steeper from far off.
 * Under flat shading the facet's own normal is what is turned, unless
 * another is given (`from`): a facet the snow has rounded off.
 */
export function relief (height: Node<'float'>, from: Node<'vec3'> = normalViewGeometry): Node<'vec3'> {
  return Fn(() => {
    const across = positionView.dFdx()
    const down   = positionView.dFdy()
    const normal = from
    const r1     = down.cross(normal)
    const r2     = normal.cross(across)
    const det    = across.dot(r1)
    const grade  = det.sign().mul(change(dFdx, height).mul(r1)
      .add(change(dFdy, height).mul(r2)))

    return det.abs().mul(normal)
      .sub(grade)
      .normalize()
  })()
}

/** A colour with a pattern laid on it as light and dark: `amount` of its own brightness either way. */
export function toned (colour: Node<'vec3'>, pattern: Node<'float'>, amount: number): Node<'vec3'> {
  return colour.mul(pattern.mul(amount).add(1))
}

/**
 * Turf, wherever it is not the land itself: the sods of the shelter's roof.
 * Tussocks a pace across, yellowed on their crowns, the blades' own streaks
 * within them. What is dark under it (the earth of a cut edge) stays dark.
 */
export function turf (seen: Seen): Surface {
  const tussock = grain(seen, 1.3)
  const blade   = grain(seen, [ 6.5, 2.2, 6.5 ])
  const fine    = grit(seen, 13)

  return {
    colour: plain => toned(plain.mul(mix(vec3(1, 1, 1), vec3(1.3, 1.12, 0.72), clamp(tussock.mul(1.2).add(0.3), 0, 1))), blade.mul(0.6).add(fine.mul(0.4)), 0.45),
    height: tussock.mul(0.1).add(blade.mul(0.03))
      .add(fine.mul(0.006)),
  }
}

/** Turned earth and what is sown in it: the rigs. Clods a hand across, crumbs between them. */
export function tilth (seen: Seen): Surface {
  const clod  = grain(seen, 2.4)
  const crumb = grit(seen, 8)

  return {
    colour: plain => toned(plain, clod.mul(0.65).add(crumb.mul(0.35)), 0.4),
    height: clod.mul(0.05).add(crumb.mul(0.012)),
  }
}

/**
 * A far coast: beds of rock a house thick, tilted nowhere, and screes and
 * gullies down them. Everything here is tens of units across, because it is
 * never seen from nearer than a few hundred.
 */
export function fell (seen: Seen): Surface {
  const beds  = grain(seen, [ 0.012, 0.085, 0.012 ])
  const gully = grain(seen, [ 0.05, 0.008, 0.05 ])

  return {
    colour: plain => toned(plain, beds.mul(0.6).add(gully.mul(0.4)), 0.42),
    height: beds.mul(2.4).add(gully.mul(1.6)),
  }
}

/**
 * Worked wood: the boat, its mast and oars, the gate. A grain that runs
 * along `run` (a unit direction in the space the texture is read in), dark
 * lines between its years, a knot here and there.
 */
export function timber (seen: Seen, run: readonly [number, number, number] = [ 1, 0, 0 ]): Surface {
  const [ x, y, z ] = run
  const pitch       = [ 9 - 8.3 * Math.abs(x), 9 - 8.3 * Math.abs(y), 9 - 8.3 * Math.abs(z) ] as const
  const years       = grain(seen, pitch)
  const board       = grain(seen, 0.9)
  const line        = vein(seen, [ pitch[0] * 0.6, pitch[1] * 0.6, pitch[2] * 0.6 ], 0.09)

  return {
    colour: plain => toned(plain, years.mul(0.55).add(board.mul(0.45)), 0.3).mul(line.mul(-0.32).add(1)),
    height: years.mul(0.012).sub(line.mul(0.012)),
  }
}

/**
 * Fleece: what a sheep wears. Read in the animal's own space, so it goes
 * where the animal goes. Locks and curls, never smooth.
 */
export function wool (seen: Seen): Surface {
  const lock = grain(seen, 4.5)
  const curl = grit(seen, 12)

  return {
    colour: plain => toned(plain, lock.mul(0.65).add(curl.mul(0.35)), 0.34),
    height: lock.mul(0.035).add(curl.mul(0.012)),
  }
}

/** A seal's hide, in its own space: sleek, dappled with darker spots along its back. */
export function hide (seen: Seen): Surface {
  const dapple = smoothstep(0.12, 0.3, grain(seen, 3.4))
  const sheen  = grain(seen, 1.1)

  return {
    colour: plain => toned(plain, sheen, 0.14).mul(dapple.mul(-0.3).add(1)),
    height: sheen.mul(0.012),
  }
}

/**
 * A birch, all of it, in the wood's one material: `leafy` says which of it
 * is a spray's card (1) and which bark or cut wood (0).
 *
 * The bark is the birch's own: pale, banded round the trunk with dark
 * dashes, darker and rougher toward the foot (`foot`, 1 at the ground). A
 * spray (`shared/foliage.ts`) is a dark twig and its leaves: each leaf its
 * own tone of its spray's colour, a few gone to the bracken's rust, darker
 * toward its stalk; and, too far off to tell one leaf from the next, the
 * one tone they come to.
 */
export function birch (seen: Seen, foot: Node<'float'>, leafy: Node<'float'>, sprayed: Sprayed): Surface {
  const dash    = smoothstep(0.3, 0.42, grain(seen, [ 1.6, 9, 1.6 ]).add(foot.mul(0.25)))
  const peel    = grain(seen, [ 3, 1.1, 3 ])
  const scarred = ink('face')
  const twig    = mix(ink('bark'), ink('rock').mul(0.36), 0.72)
  const rust    = ink('bracken')
  const gone    = step(0.8, sprayed.each).mul(0.55)
  const tone    = sprayed.each.mul(7.3).fract()
    .sub(0.5)
    .mul(sprayed.near)

  return {
    colour: plain => mix(
      toned(mix(plain, scarred, dash.mul(0.82)), peel, 0.1),
      mix(twig, toned(mix(plain, rust, gone.mul(sprayed.near)), tone, 0.5).mul(mix(1, sprayed.run.mul(0.34).add(0.8), sprayed.near)), sprayed.leaf),
      leafy,
    ),
    height: leafy.oneMinus().mul(dash.mul(-0.012).add(peel.mul(0.008))),
  }
}

/**
 * What grows low, on its cards (`shared/plume.ts`), in the one material:
 * `habit` says which of them a card is.
 *
 * A tussock is blades: each its own tone of its clump's colour, a good
 * few bleached to straw this late, darker at the foot. A sprig of heather
 * is wiry dark wood, a dark green leaf low on it and the bloom over that,
 * some bells spent and brown. A frond is rust: its rib darker, each
 * pinna its own tone, paler toward its point. All of them darker down in
 * the clump, where less of the sky gets in.
 */
export function growth (habit: Node<'float'>, plumed: Plumed, along: Node<'float'>): Surface {
  const dark    = ink('face')
  const straw   = ink('grassDry')
  const foliage = mix(ink('grass'), dark, 0.35)
  const woody   = by(habit, [ 0, 0.6, 0.2 ]).mul(plumed.near)
  const sunk    = by(habit, [ 0.6, 0.62, 0.8 ])
  const spent   = step(0.42, plumed.each).mul(by(habit, [ 0.8, 0, 0 ]))
  const gone    = step(0.78, plumed.each).mul(0.5)
  const tone    = plumed.each.mul(7.3).fract()
    .sub(0.5)

  return {
    colour: plain => {
      const stem   = mix(mix(plain, straw, spent), dark, woody)
      const bloom  = mix(foliage, mix(plain, straw, gone), smoothstep(0.34, 0.5, plumed.up).max(plumed.near.oneMinus().mul(0.78)))
      const pinna  = plain.mul(plumed.run.mul(0.4).add(0.72))
      const leaves = mix(bloom, pinna, step(1.5, habit))

      return toned(mix(stem, leaves, plumed.side), tone.mul(plumed.near), 0.36).mul(mix(sunk, 1, smoothstep(0, 0.5, along)))
    },
    height: float(0),
  }
}

/** Sand's ripples: lines a hand apart, square to the wind, wandering as `wander` says. For the land. */
export function ripples (seen: Seen, lee: readonly [number, number], wander: Node<'float'>): Node<'float'> {
  const along = seen.at.x.mul(lee[0]).add(seen.at.z.mul(lee[1]))

  return sin(along.mul(11).add(wander.mul(5))).mul(kept(seen, 3.5))
}

// perf: each `grain` is one gradient noise a fragment (eight hashed corners),
// each `cells` a nine-cell search. A surface is three to five of them, one
// fewer on a phone; `relief` adds two screen derivatives of their sum and no
// lookup. No texture is stored: nothing to download, nothing to tile.
