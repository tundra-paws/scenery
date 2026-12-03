// src/world/features/hearth/mill.ts
import * as THREE from 'three'

import { Interior } from '../../shared/hearth.ts'
import type { Source, Triple } from '../../shared/hearth.ts'
import { MILL_ROOM_HALF_DEEP, MILL_ROOM_HALF_LONG } from '../../shared/mill.ts'
import { PALETTE } from '../../shared/palette.ts'
import { DOOR, DOOR_EASE, DOOR_HALF, DOOR_TOP, HALF_DEEP, RACE, RIDGE, TIRL, TURN, WINDOW, underRoof } from '../mill/plan.ts'

/** Half the room, across and along, and the height of its ceiling at the wall and under the ridge. */
const DEEP     = MILL_ROOM_HALF_DEEP
const LONG     = MILL_ROOM_HALF_LONG
const EAVE     = underRoof(DEEP) - 0.12
const RIDGE_IN = RIDGE - 0.14

/** How far out past the walls' own line the doorway's and the window's linings run. */
const OUT = HALF_DEEP + 0.22

/**
 * The stones: over the wheel, whose shaft comes up through the floor and
 * the stone that lies still to turn the one on it. The bench they stand
 * on, the two stones' radius and thickness, and the hoop of the tub round
 * them that catches the meal.
 */
export const STONES = { at: [ TIRL.across, RACE ], bench: 0.34, radius: 0.6, bed: 0.2, runner: 0.22 } as const

/** The hopper over them: where its mouth is, half its width there and at its spout, and where the spout is. */
const HOPPER = { top: 1.78, half: 0.42, spout: 1.24, neck: 0.1 } as const

/** The lamp: a cruisie hung from a couple, where `hero` sees it through the window. */
export const LAMP = [ -0.55, 1.72, 0.05 ] as const

/** What lights the room: the lamp, and the day at the door and at the window. */
const FIRES: readonly Source[] = [{ at: LAMP, gain: 1.9, reach: 1.45 }]
const DOORS: readonly Source[] = [
  { at: [ -DEEP - 0.35, 1, DOOR ], gain: 1.1, reach: 1.7 },
  { at: [ DEEP + 0.25, (WINDOW.sill + WINDOW.head) / 2, (WINDOW.from + WINDOW.to) / 2 ], gain: 0.5, reach: 1.1 },
]

/** What the room is made of: the mill's stone, its soot, sawn wood old and older, iron, sacking, and the meal, which is the barley's own bleached gold gone paler. */
const STONE   = new THREE.Color(PALETTE.cairn)
const GRIT    = new THREE.Color(PALETTE.rock).lerp(new THREE.Color(PALETTE.cairn), 0.55)
const SOOT    = new THREE.Color(PALETTE.rock).multiplyScalar(0.38)
const TIMBER  = new THREE.Color(PALETTE.timber)
const OLD     = new THREE.Color(PALETTE.timber).multiplyScalar(0.6)
const IRON    = new THREE.Color(PALETTE.face)
const SACKING = new THREE.Color(PALETTE.fleece).lerp(new THREE.Color(PALETTE.cairn), 0.45)
const MEAL    = new THREE.Color(PALETTE.barley).lerp(new THREE.Color(PALETTE.fleece), 0.6)

/** The shell: four walls, the underside of the roof, the floor of boards, and what lines the doorway and the window through the thickness of the wall. */
function raise (room: Interior, land: (across: number, along: number) => number, grain: number): void {
  const rise  = RIDGE_IN - EAVE
  const slope = Math.hypot(DEEP, rise)
  const door  = DOOR_HALF + DOOR_EASE
  const head  = DOOR_TOP + 0.05
  const near  = DOOR - door
  const far   = DOOR + door

  // The long walls: the one up the burn with the door in it, the one down it with the window.
  room.pierced([ -LONG, 0, LONG, EAVE ], [ -far, 0, -near, head ], (across, up) => [ -DEEP, up, -across ], STONE, grain)
  room.pierced([ -LONG, 0, LONG, EAVE ], [ WINDOW.from, WINDOW.sill, WINDOW.to, WINDOW.head ], (across, up) => [ DEEP, up, across ], STONE, grain)

  // The gables, and their points under the ridge.
  room.sheet([ -DEEP, 0, DEEP, EAVE ], (across, up) => [ across, up, -LONG ], STONE, grain)
  room.sheet([ -DEEP, 0, DEEP, EAVE ], (across, up) => [ -across, up, LONG ], STONE, grain)
  room.triangle([ -DEEP, EAVE, -LONG ], [ DEEP, EAVE, -LONG ], [ 0, RIDGE_IN, -LONG ], SOOT)
  room.triangle([ DEEP, EAVE, LONG ], [ -DEEP, EAVE, LONG ], [ 0, RIDGE_IN, LONG ], SOOT)

  // The underside of the roof, grey with meal dust over its soot.
  room.sheet([ -LONG, 0, LONG, slope ], (across, up) => [ -DEEP + DEEP * up / slope, EAVE + rise * up / slope, -across ], SOOT, grain * 1.7)
  room.sheet([ -LONG, 0, LONG, slope ], (across, up) => [ DEEP - DEEP * up / slope, EAVE + rise * up / slope, across ], SOOT, grain * 1.7)

  // The floor: boards over the wheel's room, laid along the ridge, and out through the doorway to its sill.
  room.sheet([ -LONG, -DEEP, LONG, DEEP ], (across, up) => [ -up, 0, -across ], TIMBER, grain * 0.6)
  room.quad([ -OUT, 0, far ], [ -DEEP, 0, far ], [ -DEEP, 0, near ], [ -OUT, 0, near ], TIMBER)

  // Under the sill, down to the step: as far as the land outside lies under the floor.
  const foot = Math.min(0, land(-OUT - 0.3, DOOR)) - 0.2

  room.quad([ -OUT, foot, near ], [ -OUT, foot, far ], [ -OUT, 0, far ], [ -OUT, 0, near ], GRIT)

  // The doorway's cheeks and its head, through the wall.
  room.quad([ -OUT, 0, near ], [ -DEEP, 0, near ], [ -DEEP, head, near ], [ -OUT, head, near ], STONE)
  room.quad([ -DEEP, 0, far ], [ -OUT, 0, far ], [ -OUT, head, far ], [ -DEEP, head, far ], STONE)
  room.quad([ -OUT, head, near ], [ -DEEP, head, near ], [ -DEEP, head, far ], [ -OUT, head, far ], STONE)

  // The window's.
  const { from, to, sill, head: top } = WINDOW

  room.quad([ DEEP, sill, from ], [ OUT, sill, from ], [ OUT, top, from ], [ DEEP, top, from ], STONE)
  room.quad([ OUT, sill, to ], [ DEEP, sill, to ], [ DEEP, top, to ], [ OUT, top, to ], STONE)
  room.quad([ DEEP, sill, to ], [ OUT, sill, to ], [ OUT, sill, from ], [ DEEP, sill, from ], STONE)
  room.quad([ DEEP, top, from ], [ OUT, top, from ], [ OUT, top, to ], [ DEEP, top, to ], STONE)
}

/** The roof's timbers: couples from wall to ridge, each with a tie across it. */
function frame (room: Interior, couples: readonly number[]): void {
  const rise  = RIDGE_IN - EAVE
  const pitch = Math.atan2(rise, DEEP)
  const long  = Math.hypot(DEEP, rise)

  for (const along of couples) {
    room.box([ long, 0.14, 0.12 ], [ -DEEP / 2, EAVE + rise / 2 - 0.09, along ], OLD, 0, 0, pitch)
    room.box([ long, 0.14, 0.12 ], [ DEEP / 2, EAVE + rise / 2 - 0.09, along ], OLD, 0, 0, -pitch)
    room.box([ DEEP * 0.95, 0.1, 0.09 ], [ 0, EAVE + rise * 0.5, along ], OLD)
  }
}

/**
 * The stones, on their bench over the wheel: the one that lies still, the
 * one that turns on it, and the tub round both. The runner goes round with
 * the wheel under the floor, at its pace and its way: what shows it is the
 * iron across its eye, and the peg that shakes the hopper's shoe.
 */
function grind (room: Interior, spare: boolean): void {
  const [ x, z ] = STONES.at
  const bed      = STONES.bench
  const top      = bed + STONES.bed + 0.03
  const sides    = spare ? 8 : 12

  // The bench: two heavy beams across the joists, boarded over.
  room.box([ 1.56, 0.12, 1.56 ], [ x, bed - 0.06, z ], TIMBER)

  for (const side of [ -1, 1 ])
    room.box([ 1.5, bed - 0.12, 0.2 ], [ x, (bed - 0.12) / 2, z + side * 0.55 ], OLD)

  room.drum([ x, bed, z ], STONES.radius + 0.02, STONES.bed, sides, GRIT)

  room.turning([ x, 0, z ], -TURN, () => {
    room.drum([ x, top, z ], STONES.radius, STONES.runner, sides, STONE)

    // The eye, the iron across it, and the peg.
    room.drum([ x, top + STONES.runner, z ], 0.12, 0.012, 6, SOOT)
    room.box([ 0.5, 0.035, 0.08 ], [ x, top + STONES.runner + 0.03, z ], IRON)
    room.box([ 0.07, 0.16, 0.07 ], [ x + 0.3, top + STONES.runner + 0.08, z ], OLD)

    // The marks of the pick, which go round with it: without them a turning stone is a still one.
    if (!spare)
      for (let mark = 0; mark < 5; mark += 1) {
        const round = mark / 5 * Math.PI * 2 + 0.5

        room.box([ 0.3, 0.012, 0.05 ], [ x + Math.cos(round) * 0.38, top + STONES.runner + 0.008, z + Math.sin(round) * 0.38 ], GRIT, -round)
      }
  })

  // The meal comes out at the stones' lip, on the door's side, into a kist.
  room.box([ 0.5, 0.42, 0.8 ], [ x - STONES.radius - 0.36, 0.21, z + 0.1 ], OLD)
  room.box([ 0.4, 0.06, 0.7 ], [ x - STONES.radius - 0.36, 0.4, z + 0.1 ], MEAL)
  room.box([ 0.2, 0.05, 0.16 ], [ x - STONES.radius - 0.02, bed + STONES.bed - 0.04, z + 0.1 ], OLD, 0, 0, -0.5)
}

/** The hopper: a funnel of boards on four posts, the barley in it, and the shoe that feeds the eye a little at each click. */
function feed (room: Interior, spare: boolean): void {
  const [ x, z ]                   = STONES.at
  const { top, half, spout, neck } = HOPPER
  const corner                     = (sx: number, sz: number, wide: number, y: number): Triple => [ x + sx * wide, y, z + sz * wide ]

  // Four sloping boards, seen from outside and from within.
  for (const [ ax, az, bx, bz ] of [[ -1, -1, 1, -1 ], [ 1, -1, 1, 1 ], [ 1, 1, -1, 1 ], [ -1, 1, -1, -1 ]] as const) {
    room.quad(corner(bx, bz, neck, spout), corner(ax, az, neck, spout), corner(ax, az, half, top), corner(bx, bz, half, top), TIMBER)
    room.quad(corner(ax, az, neck, spout), corner(bx, bz, neck, spout), corner(bx, bz, half, top), corner(ax, az, half, top), OLD)
  }

  // The barley in it, heaped.
  room.triangle(corner(-1, -1, half * 0.8, top - 0.1), corner(1, 1, half * 0.8, top - 0.1), corner(1, -1, half * 0.8, top - 0.1), MEAL)
  room.triangle(corner(-1, -1, half * 0.8, top - 0.1), corner(-1, 1, half * 0.8, top - 0.1), corner(1, 1, half * 0.8, top - 0.1), MEAL)

  // The horse it sits in: four posts and the rails between their heads.
  for (const [ sx, sz ] of [[ -1, -1 ], [ 1, -1 ], [ 1, 1 ], [ -1, 1 ]] as const)
    room.box([ 0.08, top - 0.3, 0.08 ], [ x + sx * (half + 0.06), (top - 0.3) / 2 + 0.3, z + sz * (half + 0.06) ], OLD)

  for (const side of [ -1, 1 ]) {
    room.box([ half * 2 + 0.2, 0.07, 0.07 ], [ x, top - 0.04, z + side * (half + 0.06) ], OLD)

    if (!spare)
      room.box([ 0.07, 0.07, half * 2 + 0.2 ], [ x + side * (half + 0.06), top - 0.04, z ], OLD)
  }

  // The shoe, tipped toward the eye.
  room.box([ 0.34, 0.05, 0.16 ], [ x + 0.04, spout - 0.12, z ], TIMBER, 0, 0, -0.3)
}

/** What the miller works with: sacks of barley to grind and of meal to carry home, a measure, a shovel, the lamp, and the door, stood open. */
function furnish (room: Interior, spare: boolean): void {
  // Sacks against the wall down the burn, in the miller's end: two stood up and tied, one laid over.
  for (const [ along, turn, tall ] of [[ 1.42, 0.12, 0.74 ], [ 0.92, -0.2, 0.68 ]] as const) {
    room.box([ 0.4, tall, 0.46 ], [ DEEP - 0.32, tall / 2, along ], SACKING, turn)
    room.box([ 0.17, 0.13, 0.19 ], [ DEEP - 0.32, tall + 0.05, along ], SACKING, turn + 0.4)
  }

  room.box([ 0.42, 0.3, 0.8 ], [ DEEP - 0.86, 0.15, 1.5 ], SACKING, 0.5)

  // The door: boards on two ledges, swung in against the gable.
  room.box([ 1.08, 1.72, 0.06 ], [ -DEEP + 0.6, 0.88, LONG - 0.1 ], TIMBER, 0.1)

  // The lamp: a cruisie on a hook from the tie, its flame and the iron under it.
  room.lamp(LAMP, 0.16)
  room.box([ 0.13, 0.03, 0.2 ], [ LAMP[0], LAMP[1] - 0.1, LAMP[2] ], IRON)
  room.box([ 0.02, EAVE + (RIDGE_IN - EAVE) * 0.5 - LAMP[1] + 0.1, 0.02 ], [ LAMP[0], (EAVE + (RIDGE_IN - EAVE) * 0.5 + LAMP[1] - 0.1) / 2, LAMP[2] ], IRON)

  if (spare)
    return

  for (const up of [ 0.4, 1.35 ])
    room.box([ 0.96, 0.12, 0.05 ], [ -DEEP + 0.61, up, LONG - 0.15 ], OLD, 0.1)

  // A measure by the sacks, meal in it; and the wooden shovel, leaned in the corner.
  room.drum([ DEEP - 0.9, 0, 0.72 ], 0.19, 0.26, 8, OLD)
  room.drum([ DEEP - 0.9, 0.26, 0.72 ], 0.16, 0.012, 8, MEAL)
  room.box([ 0.05, 1.3, 0.05 ], [ DEEP - 0.14, 0.66, -LONG + 0.2 ], TIMBER, 0, 0.12, 0.1)
  room.box([ 0.26, 0.34, 0.04 ], [ DEEP - 0.19, 0.2, -LONG + 0.28 ], TIMBER, 0.3, 0.12, 0.1)
}

/**
 * The room inside the mill, in the mill's own frame (x across the ridge and
 * down the burn, y up from the floor, z along the ridge) and carried by
 * `into` to the world's.
 *
 * One room under the bare underside of the roof, on a floor of boards over
 * the wheel. The stones stand over the wheel's shaft, the upper one turning
 * with it; the hopper over them is full, the meal comes out into a kist,
 * sacks wait against the wall, and a lamp hangs from a tie where the slit
 * in the downstream wall shows it to the bay. The door stands open. Nobody
 * is in it: it grinds by itself, as a click mill does. A phone gets the
 * room in bigger stones and without the small things.
 */
export function createMillRoom (land: (across: number, along: number) => number, phone: boolean, into: THREE.Matrix4): THREE.BufferGeometry {
  const room = new Interior(FIRES, DOORS)

  raise(room, land, phone ? 1.6 : 1)
  frame(room, phone ? [ 0.5 ] : [ -0.75, 0.5 ])
  grind(room, phone)
  feed(room, phone)
  furnish(room, phone)

  return room.build(into)
}

// perf: built once: some 1.3k triangles on desktop, 700 on a phone, in the
// hearth's one draw call. The runner's turning is the material's.
