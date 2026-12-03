// src/world/features/noost/stones.ts
import type { Ground } from '../../shared/ground.ts'
import { runAround, runCourse, setStone } from '../../shared/masonry.ts'
import type { Mason, Spot } from '../../shared/masonry.ts'
import { BOD_DEEP, BOD_DOOR, BOD_DOOR_HALF, BOD_EAVE, BOD_LONG, BOD_RIDGE } from '../../shared/noost.ts'
import type { Bod, Hollow, Noost } from '../../shared/noost.ts'
import { BOAT, DOOR_TOP, LOFT, QUOIN, ROPES, WEIGHT } from './plan.ts'

/** A place in the böd's frame as a spot in the world's, which is the frame the pier's mason lays in. */
function spot (bod: Bod, across: number, along: number): Spot {
  const { x, z } = bod.place(across, along)

  return [ x, z ]
}

/** The turn about the upright that lays a stone's length along a unit direction on the ground. */
function heading ([ dx, dz ]: readonly [number, number]): number {
  return Math.atan2(-dz, dx)
}

/**
 * The böd's four walls up to the eaves, from the lowest ground at their foot:
 * its seaward wall stands on the beach and its back is dug into the bank, so
 * the courses start where the land does on each side. The door is left out
 * of the seaward wall, and the loft's door out of the gable toward the noost.
 */
function raiseWalls (mason: Mason, bod: Bod, lowest: number): void {
  const half  = BOD_DEEP / 2
  const long  = BOD_LONG / 2
  const first = bod.floor - Math.ceil((bod.floor - lowest) / mason.course) * mason.course

  for (let base = first; base < bod.floor + BOD_EAVE - 0.01; base += mason.course) {
    const odd  = Math.round((base - first) / mason.course) & 1
    const side = odd ? long - QUOIN : long
    const end  = odd ? half : half - QUOIN
    const door = base + mason.course > bod.floor && base < bod.floor + DOOR_TOP
    const loft = base + mason.course > bod.floor + LOFT.sill && base < bod.floor + LOFT.head

    runAround(mason, spot(bod, -half, -side), spot(bod, -half, side), base, null)
    runAround(mason, spot(bod, half, -side), spot(bod, half, side), base, door ? [ spot(bod, half, BOD_DOOR - BOD_DOOR_HALF), spot(bod, half, BOD_DOOR + BOD_DOOR_HALF) ] : null)
    runAround(mason, spot(bod, -end, -long), spot(bod, end, -long), base, null)
    runAround(mason, spot(bod, -end, long), spot(bod, end, long), base, loft ? [ spot(bod, -LOFT.half, long), spot(bod, LOFT.half, long) ] : null)
  }
}

/** The two gables, from the eaves up under the boards, each course shorter than the one it sits on. */
function raiseGables (mason: Mason, bod: Bod): void {
  const eave  = bod.floor + BOD_EAVE
  const ridge = bod.floor + BOD_RIDGE

  for (let base = eave; base < ridge - mason.course * 0.5; base += mason.course) {
    const half = BOD_DEEP / 2 * (1 - (base + mason.course * 0.7 - eave) / (ridge - eave))

    for (const along of [ -BOD_LONG / 2, BOD_LONG / 2 ])
      if (half > 0.5)
        runCourse(mason, spot(bod, -half, along), spot(bod, half, along), base)
      else
        setStone(mason, { at: spot(bod, 0, along), base, half: 0.5, turn: heading(bod.fall), thick: mason.course * 0.8 })
  }
}

/** The stones that are not wall: a lintel over each door, and two steps down from the door's sill to the beach. */
function dress (mason: Mason, bod: Bod, ground: Ground): void {
  const half = BOD_DEEP / 2

  setStone(mason, { at: spot(bod, half + 0.05, BOD_DOOR), base: bod.floor + DOOR_TOP - 0.06, half: BOD_DOOR_HALF + 0.5, turn: heading(bod.along), thick: 0.32, depth: 0.5 })
  setStone(mason, { at: spot(bod, 0, BOD_LONG / 2 + 0.05), base: bod.floor + LOFT.head - 0.06, half: LOFT.half + 0.45, turn: heading(bod.fall), thick: 0.3, depth: 0.48 })

  for (const [ out, drop ] of [[ 0.55, 0.3 ], [ 1.05, 0.65 ]] as const) {
    const [ x, z ] = spot(bod, half + out, BOD_DOOR)
    const top      = Math.max(ground.heightAt(x, z) + 0.05, bod.floor - drop)

    setStone(mason, { at: [ x, z ], base: top - 0.3, half: BOD_DOOR_HALF + 0.25, turn: heading(bod.along), thick: 0.3, depth: 0.32 })
  }
}

/**
 * The noost's lining: dry stone up both its sides and across its head,
 * from its floor to the lip of the bank, so the hollow holds its shape. The
 * bank is higher the further up it goes, and the lining with it.
 */
function line (mason: Mason, noost: Hollow, ground: Ground): void {
  const run = heading(noost.up)
  const lip = (along: number, across: number): number => {
    const { x, z } = noost.place(along, across)

    return ground.heightAt(x, z) + 0.12
  }

  for (const hand of [ -1, 1 ])
    for (let along = 0.45; along < noost.length; along += 0.92) {
      const top = lip(along, hand * (noost.half + 0.3))

      for (let base = noost.floorAt(along) - 0.08; base < top - mason.course * 0.45; base += mason.course) {
        const { x, z } = noost.place(along + (Math.round(base / mason.course) & 1) * 0.3, hand * (noost.half + 0.06))

        setStone(mason, { at: [ x, z ], base, half: mason.lay.range(0.5, 0.58), turn: run, depth: 0.36 })
      }
    }

  for (let across = -noost.half + 0.4; across < noost.half; across += 0.9) {
    const top = lip(noost.length + 0.3, across)

    for (let base = noost.floorAt(noost.length) - 0.08; base < top - mason.course * 0.45; base += mason.course) {
      const { x, z } = noost.place(noost.length + 0.06, across)

      setStone(mason, { at: [ x, z ], base, half: 0.52, turn: run + Math.PI / 2, depth: 0.36 })
    }
  }

  // A big stone either side of the mouth, where the keel goes out between them.
  for (const hand of [ -1, 1 ]) {
    const { x, z } = noost.place(-0.1, hand * (noost.half + 0.2))

    setStone(mason, { at: [ x, z ], base: ground.heightAt(x, z) - 0.25, half: 0.62, turn: run, thick: 0.55, depth: 0.5 })
  }
}

/** The weights: a stone at each end of the ropes thrown over the boat, hanging between her side and the lining, so a gale does not take her. */
function weigh (mason: Mason, noost: Hollow): void {
  const middle = noost.length / 2 + BOAT.back

  for (const off of ROPES)
    for (const hand of [ -1, 1 ]) {
      const { x, z } = noost.place(middle + off, hand * WEIGHT.out)

      setStone(mason, { at: [ x, z ], base: noost.floorAt(middle + off) + WEIGHT.hang, half: WEIGHT.half, turn: heading(noost.up), thick: WEIGHT.half * 1.3, depth: WEIGHT.half })
    }
}

/**
 * Every stone of the shore the boats are kept on, laid by the pier's mason
 * into the pier's mesh in the world's own frame: the böd's walls, gables
 * and door stones, the noost's lining, and the weights on the old boat.
 */
export function raiseNoost (mason: Mason, ground: Ground, { bod, noost }: Noost): void {
  let lowest = bod.floor

  for (const across of [ -BOD_DEEP / 2, BOD_DEEP / 2 ])
    for (let along = -BOD_LONG / 2; along <= BOD_LONG / 2; along += 0.5) {
      const [ x, z ] = spot(bod, across, along)

      lowest = Math.min(lowest, ground.heightAt(x, z) - 0.3)
    }

  raiseWalls(mason, bod, lowest)
  raiseGables(mason, bod)
  dress(mason, bod, ground)
  line(mason, noost, ground)
  weigh(mason, noost)
}

// perf: cheap — some 230 stones of 20 triangles, in the pier's
// one instanced mesh: no draw call of its own. Laid once; nothing per frame.
