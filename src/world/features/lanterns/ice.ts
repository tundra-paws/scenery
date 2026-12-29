// src/world/features/lanterns/ice.ts
import * as THREE from 'three'
import type { QualityTier, SeededRng } from 'threejs-scenes'

import { blow } from '../../shared/lamp-glass.ts'
import type { Blown, Holding } from '../../shared/lamp-glass.ts'
import { LANTERN } from '../../shared/lanterns.ts'
import type { Lantern } from '../../shared/lanterns.ts'
import { PALETTE } from '../../shared/palette.ts'

/** Sides a lantern is turned with, by tier: round enough that its light, which is worked out a pixel, has a round thing to be on. */
export const SIDES: Record<QualityTier, number> = { mobile: 8, desktop: 10, highEnd: 14 }

/**
 * The block, as it came out of the bucket and was stood on what was its
 * top: how far its foot is let into the snow, its radius there and at its
 * head (a bucket is wider at the brim), and how much of that the wall
 * round the hollow is.
 */
const SUNK = 0.06
const FOOT = LANTERN.wide * 0.54
const HEAD = LANTERN.wide * 0.45
const WALL = 0.3

/** How much lower the hollow's floor is across than at its head, as a share of its width: the water that was poured out left a bowl. */
const BOWL = 0.82

/** How uneven the rim is, in world units: it is where the last water froze, and where the flame's heat goes. */
const RIM_ROUGH = 0.045

/**
 * The flame in the hollow: how far over the floor it stands (the wick),
 * how wide and how tall it is, and where up it its belly is.
 */
const FLAME = { over: 0.05, wide: 0.075, tall: 0.42, belly: 0.3, sides: 4 } as const

/** How bright the ice is with the flame's colour, and the flame itself: it has to keep its amber through the tone curve, and the flame is all but white. */
const LIT_ICE = 1
const BARE    = 2.6

/** The colours: the lamp's gone a little toward the pennant's red in ice, as light is that has come through it; the flame the lamp's own. */
const THROUGH_ICE = new THREE.Color(PALETTE.lamp).lerp(new THREE.Color(PALETTE.pennant), 0.14)
  .multiplyScalar(LIT_ICE)
const NAKED       = new THREE.Color(PALETTE.lamp).multiplyScalar(BARE)

/** Straight up: the way a rim, a floor and a flame are turned. */
const UP = [ 0, 1, 0 ] as const

/** Three numbers; and a corner: where it is, and which way its face is turned. */
type Triple = readonly [number, number, number]
type Corner = readonly [at: Triple, normal: Triple]

/** Triangles one lantern is drawn with, by its sides. */
export function trianglesOf (sides: number): number {
  return sides * 7 + FLAME.sides * 2
}

/** How high over a lantern's foot its flame's middle is. */
export function flameOver (): number {
  return LANTERN.tall * LANTERN.hollow + FLAME.over + FLAME.tall * FLAME.belly
}

/** Corners of one kind, in threes: where each is and which way its face is turned. */
function faces (blown: Blown, holding: Holding, ...corners: readonly Corner[]): void {
  for (const [ at, normal ] of corners)
    blow(blown, at, normal, holding)
}

/** The flame: a spindle on its wick at `[x, wick, z]`, its belly low. */
function blowFlame (blown: Blown, flame: Holding, [ x, wick, z ]: Triple, turn: number): void {
  const belly = wick + FLAME.tall * FLAME.belly
  const round = (side: number): Corner => {
    const angle = side / FLAME.sides * Math.PI * 2 + turn

    return [[ x + Math.cos(angle) * FLAME.wide, belly, z - Math.sin(angle) * FLAME.wide ], UP ]
  }

  for (let side = 0; side < FLAME.sides; side += 1)
    faces(blown, flame, [[ x, wick, z ], UP ], round(side + 1), round(side), round(side), round(side + 1), [[ x, wick + FLAME.tall, z ], UP ])
}

/**
 * One lantern of ice, into `blown`: a round block narrowing a little to its
 * head, the hollow the unfrozen water left, a rough rim round it, and the
 * flame standing on the hollow's floor. Every corner knows where the flame
 * is and which lantern it is of, and the material makes the light of that
 * (`shared/lamp-glass.ts`); what is here is only the shape of the ice.
 */
export function blowLantern (blown: Blown, { x, z, foot, order }: Lantern, sides: number, rng: SeededRng): void {
  const turn   = rng.range(0, Math.PI * 2)
  const rough  = Array.from({ length: sides }, () => rng.range(-RIM_ROUGH, RIM_ROUGH))
  const low    = foot - SUNK
  const floor  = foot + LANTERN.tall * LANTERN.hollow
  const wickAt = [ x, foot + flameOver(), z ] as const
  const ice    = { colour: THROUGH_ICE, wick: wickAt, radius: (FOOT + HEAD) / 2, order, cloud: 1 } satisfies Holding
  const lean   = (FOOT - HEAD) / (LANTERN.tall + SUNK)
  const slant  = 1 / Math.hypot(1, lean)
  const bore   = HEAD * (1 - WALL)

  /** Which way side `side` looks, level. */
  const out = (side: number): readonly [number, number] => [ Math.cos(turn + side / sides * Math.PI * 2), -Math.sin(turn + side / sides * Math.PI * 2) ]

  /** A place `radius` out toward side `side`, at height `y`. */
  const at = (side: number, radius: number, y: number): Triple => [ x + out(side)[0] * radius, y, z + out(side)[1] * radius ]

  /** The rim's height at a side: never quite level. */
  const rim = (side: number): number => foot + LANTERN.tall + rough[side % sides]!

  /** A corner of the wall seen from outside, of the rim or the floor seen from over it, and of the hollow's wall seen from inside it. */
  const outer = (side: number, radius: number, y: number): Corner => [ at(side, radius, y), [ out(side)[0] * slant, lean * slant, out(side)[1] * slant ]]
  const level = (side: number, radius: number, y: number): Corner => [ at(side, radius, y), UP ]
  const inner = (side: number, radius: number, y: number): Corner => [ at(side, radius, y), [ -out(side)[0], 0.2, -out(side)[1] ]]

  for (let side = 0; side < sides; side += 1) {
    const next = side + 1

    faces(blown, ice, outer(side, FOOT, low), outer(next, FOOT, low), outer(next, HEAD, rim(next)), outer(side, FOOT, low), outer(next, HEAD, rim(next)), outer(side, HEAD, rim(side)))
    faces(blown, ice, level(side, bore, rim(side)), level(side, HEAD, rim(side)), level(next, HEAD, rim(next)), level(side, bore, rim(side)), level(next, HEAD, rim(next)), level(next, bore, rim(next)))
    faces(blown, ice, inner(side, bore * BOWL, floor), inner(next, bore, rim(next)), inner(next, bore * BOWL, floor), inner(side, bore * BOWL, floor), inner(side, bore, rim(side)), inner(next, bore, rim(next)))
    faces(blown, ice, [[ x, floor, z ], UP ], level(side, bore * BOWL, floor), level(next, bore * BOWL, floor))
  }

  blowFlame(blown, { colour: NAKED, wick: wickAt, radius: 0, order, cloud: 0 }, [ x, floor + FLAME.over, z ], turn)
}

// perf: built once: 7 triangles a side and 8 of flame a lantern (78 on a
// desktop, 64 on a phone), some 2k for the island's round.
