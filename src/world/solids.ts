// src/world/solids.ts
import { DOOR_HALF as MILL_DOOR_HALF, RIDGE as MILL_RIDGE } from './features/mill/plan.ts'
import { TOWER, WELL } from './features/pier/plan.ts'
import { placeTower } from './features/pier/tower.ts'
import { DOOR_HALF, RIDGE } from './features/shelter/plan.ts'
import type { Ground } from './shared/ground.ts'
import type { Infield } from './shared/infield.ts'
import { MILL_DEEP, MILL_DOOR, MILL_LONG, MILL_ROOM_HALF_DEEP, MILL_ROOM_HALF_LONG } from './shared/mill.ts'
import type { Mill } from './shared/mill.ts'
import { BOD_DEEP, BOD_LONG, BOD_RIDGE } from './shared/noost.ts'
import type { Noost } from './shared/noost.ts'
import type { Waypoint } from './shared/path.ts'
import type { Pier } from './shared/pier.ts'
import type { StoneRing } from './shared/ring.ts'
import { ROOM_HALF_DEEP, ROOM_HALF_LONG, SHELTER_DEEP, SHELTER_LONG } from './shared/shelter.ts'
import type { Shelter } from './shared/shelter.ts'
import { createSolids } from './shared/solid.ts'
import type { Floor, Post, Ring, Solids, Wall } from './shared/solid.ts'
import type { Wood } from './shared/wood.ts'
import { KILN_RADIUS, STACK_EAVE } from './shared/yard.ts'
import type { Yard } from './shared/yard.ts'

/** A building's wall, as a visitor meets it: how far inside the stones' outer line its middle is taken to lie, and half its thickness. */
const HOUSE = { inset: 0.25, half: 0.22 } as const

/** How far out of a doorway its sill runs: the floor goes that far through the wall. */
const SILL = 0.2

/** A field dyke: half its thickness, and how high it stands over the land. */
const DYKE = { half: 0.3, tall: 1.3 } as const

/** A birch's trunk as a visitor meets it, the kiln's height to its eaves and over, a stack's for each unit of its size, and the cairn's girth and height. */
const TRUNK = 0.2
const KILN  = 4.2
const STACK = 3.4
const CAIRN = { radius: 2.1, tall: 4 } as const

/** A place in a building's own frame, across its ridge and along it. */
type Spot = readonly [number, number]

/** Something built in a frame of its own: where a place in that frame is in the world. */
interface Framed {
  place (across: number, along: number): Waypoint
}

/** A doorway: whether it is in the wall at `-deep` or the one at `+long`, its middle along that wall, and half its width. */
interface Doorway {
  wall: 'upstream' | 'gable'
  at:   number
  half: number
}

/** What the solids are raised from: the land, and every layout with a wall in it. */
export interface Site {
  ground:  Ground
  summit:  Waypoint
  shelter: Shelter
  mill:    Mill
  pier:    Pier
  infield: Infield
  yard:    Yard
  ring:    StoneRing
  wood:    Wood
  noost:   Noost
}

/** A straight wall between two places in a building's own frame. */
function span ({ place }: Framed, from: Spot, to: Spot, top: number): Wall {
  const a = place(...from)
  const b = place(...to)

  return { ax: a.x, az: a.z, bx: b.x, bz: b.z, half: HOUSE.half, top }
}

/** A floor between two places in a building's own frame: the middles of its two ends. */
function laid ({ place }: Framed, from: Spot, to: Spot, halfAcross: number, height: number, dug?: true): Floor {
  const a    = place(...from)
  const b    = place(...to)
  const long = Math.hypot(b.x - a.x, b.z - a.z) || 1

  return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, along: [ (b.x - a.x) / long, (b.z - a.z) / long ], halfAlong: long / 2, halfAcross, height, ...dug && { dug }}
}

/** Four walls round a rectangle, one of them broken by a doorway. */
function fourWalls (frame: Framed, deep: number, long: number, door: Doorway, top: number): Wall[] {
  const d = deep - HOUSE.inset
  const l = long - HOUSE.inset

  const upstream = door.wall === 'upstream'
    ? [ span(frame, [ -d, -long ], [ -d, door.at - door.half ], top), span(frame, [ -d, door.at + door.half ], [ -d, long ], top) ]
    : [ span(frame, [ -d, -long ], [ -d, long ], top) ]

  const gable = door.wall === 'gable'
    ? [ span(frame, [ -deep, l ], [ door.at - door.half, l ], top), span(frame, [ door.at + door.half, l ], [ deep, l ], top) ]
    : [ span(frame, [ -deep, l ], [ deep, l ], top) ]

  return [ ...upstream, ...gable, span(frame, [ d, -long ], [ d, long ], top), span(frame, [ -deep, -l ], [ deep, -l ], top) ]
}

/** Four walls round a rectangle whose door is kept shut: the böd's. */
function shutIn (frame: Framed, deep: number, long: number, top: number): Wall[] {
  const d = deep - HOUSE.inset
  const l = long - HOUSE.inset

  return [
    span(frame, [ -d, -long ], [ -d, long ], top),
    span(frame, [ d, -long ], [ d, long ], top),
    span(frame, [ -deep, -l ], [ deep, -l ], top),
    span(frame, [ -deep, l ], [ deep, l ], top),
  ]
}

/**
 * Everything built on the island that a visitor on foot is stopped by, and
 * the floors they stand on indoors, from the layouts that say where it all
 * is: the house and the mill, each four walls and a doorway; the böd, its door shut; the light's
 * tower, a round with a doorway; the pier's deck; the field's dykes, their
 * gates left open; the kiln, the stacks, the cairn, the ring's stones and every
 * birch.
 *
 * The composition root for what is solid, as `world.ts` is for the rest: it
 * reads the plans the features build from, so a door moved there is a door
 * moved here.
 */
export function raiseSolids ({ ground, summit, shelter, mill, pier, infield, yard, wood, noost, ring }: Site): Solids {
  const tower = placeTower(pier)
  const bod   = { place: (across: number, along: number): Waypoint => noost.bod.place(across, along) }
  const deep  = SHELTER_DEEP / 2
  const long  = SHELTER_LONG / 2
  const high  = (at: Waypoint): number => ground.heightAt(at.x, at.z)

  const walls: Wall[] = [
    ...fourWalls(shelter, deep, long, { wall: 'gable', at: 0, half: DOOR_HALF }, shelter.floor + RIDGE),
    ...fourWalls(mill, MILL_DEEP / 2, MILL_LONG / 2, { wall: 'upstream', at: MILL_DOOR, half: MILL_DOOR_HALF }, mill.floor + MILL_RIDGE),
    ...shutIn(bod, BOD_DEEP / 2, BOD_LONG / 2, noost.bod.floor + BOD_RIDGE),
  ]

  // The dykes ride the land: each span's top is that much over the ground at its middle.
  for (const run of infield.runs)
    for (let index = 1; index < run.length; index += 1) {
      const a = run[index - 1]!
      const b = run[index]!

      walls.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, half: DYKE.half, top: high({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }) + DYKE.tall })
    }

  const rings: Ring[] = [{ x: tower.x, z: tower.z, radius: (WELL.foot + TOWER.foot) / 2, half: 0.16, top: tower.head, gap: { at: tower.door, half: TOWER.door }}]

  const posts: Post[] = [
    { x: yard.kiln.x, z: yard.kiln.z, radius: KILN_RADIUS, top: yard.kiln.floor + KILN },
    ...yard.stacks.map(stack => ({ x: stack.x, z: stack.z, radius: STACK_EAVE * stack.size, top: stack.base + STACK * stack.size * stack.raised })),
    ...[ ...wood.trees, ...wood.outliers ].map(tree => ({ x: tree.x, z: tree.z, radius: TRUNK, top: tree.foot + tree.height * 0.6 })),
    { ...summit, radius: CAIRN.radius, top: high(summit) + CAIRN.tall },
    ...ring.stones.map(stone => ({ x: stone.x, z: stone.z, radius: stone.broad / 2, top: stone.foot + stone.tall })),
  ]

  const floors: Floor[] = [
    laid(shelter, [ 0, -ROOM_HALF_LONG ], [ 0, long + SILL ], ROOM_HALF_DEEP, shelter.floor, true),
    laid(mill, [ -MILL_ROOM_HALF_DEEP, 0 ], [ MILL_ROOM_HALF_DEEP, 0 ], MILL_ROOM_HALF_LONG, mill.floor),
    laid(mill, [ -MILL_DEEP / 2 - SILL, MILL_DOOR ], [ -MILL_ROOM_HALF_DEEP, MILL_DOOR ], MILL_DOOR_HALF, mill.floor),
    { ...pier.place(pier.jetty.length / 2, 0), along: pier.seaward, halfAlong: pier.jetty.length / 2, halfAcross: pier.jetty.half, height: pier.jetty.deck },
  ]

  return createSolids({ walls, rings, posts, floors })
}

// perf: trivial — some fifty spans of wall, one ring, a hundred and fifty
// posts and four floors, listed once.
