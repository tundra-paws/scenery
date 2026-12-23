// src/world/features/yair/stones.ts
import type { Ground } from '../../shared/ground.ts'
import { runCourse, setStone } from '../../shared/masonry.ts'
import type { Mason, Spot } from '../../shared/masonry.ts'
import { RANGE } from '../../shared/tide.ts'
import type { Wash } from '../../shared/wash.ts'
import { HALF_WALL } from '../../shared/yair.ts'
import type { Yair } from '../../shared/yair.ts'
import { COURSE, WALL } from './plan.ts'

/** How far apart along the wall the sea is told of it, and how far under the water its foot must be for the sea to break there. */
const TOLD  = 1
const AWASH = 0.05

/**
 * One stretch of the wall, from `from` to `to` along it: the top course a
 * single row down the middle, each course under it two faces, further
 * apart the lower they lie. A stone the sand has buried is not laid, so the
 * wall is three courses at its seaward arc and dwindles up the beach to one,
 * and to none where the land has come up to its top.
 */
function raise (mason: Mason, yair: Yair, from: number, to: number): void {
  const runs = Math.max(1, Math.round((to - from) / WALL.run))
  const at   = (along: number, off: number): Spot => {
    const { x, z } = yair.place(along, off)

    return [ x, z ]
  }

  for (let run = 0; run < runs; run += 1) {
    const begin = from + (to - from) * run / runs
    const end   = from + (to - from) * (run + 1) / runs

    for (let course = 0; course < WALL.courses; course += 1) {
      const base = yair.crest - (course + 1) * COURSE

      if (course === 0) {
        runCourse(mason, at(begin, 0), at(end, 0), base)

        continue
      }

      for (const hand of [ -1, 1 ])
        runCourse(mason, at(begin, hand * (WALL.face + WALL.batter * (course - 1))), at(end, hand * (WALL.face + WALL.batter * (course - 1))), base)
    }
  }
}

/** A big stone on each course either side of the eye, set across the wall: the cheeks the hurdle stands between. */
function cheek (mason: Mason, yair: Yair, along: number): void {
  const { x, z } = yair.place(along)
  const point    = yair.place(along, 1)
  const across   = Math.atan2(-(point.z - z), point.x - x)

  for (let course = 0; course < WALL.courses; course += 1) {
    const base = yair.crest - (course + 1) * COURSE

    if (base + COURSE > mason.ground(x, z) - 0.1)
      setStone(mason, { at: [ x, z ], base, half: HALF_WALL + 0.06 * course, turn: across, depth: 0.34 })
  }
}

/**
 * Lay every stone of the yair, in the world's own frame, with the mason
 * who laid the pier: they are one mesh. And the sea is told where the wall
 * stands in it at high water, when its top is all that shows: a line of
 * white round the bay. At low water it stands dry on the sand, and is told so.
 *
 * The pier's stone, a block of twelve triangles on every tier; grown over with
 * weed from the tide's mark down like every stone the sea covers
 * (`shared/surface.ts`), which is nearly all of it.
 */
export function raiseYair (mason: Mason, ground: Ground, yair: Yair, wash: Wash): void {
  const { eye } = yair

  raise(mason, yair, 0, eye.along - eye.half - 0.3)
  raise(mason, yair, eye.along + eye.half + 0.3, yair.length)

  for (const hand of [ -1, 1 ])
    cheek(mason, yair, eye.along + hand * (eye.half + 0.1))

  for (let along = 0; along <= yair.length; along += TOLD) {
    const { x, z } = yair.place(along)
    const bed      = ground.heightAt(x, z)
    const stood    = (level: number): number => bed < level - AWASH && Math.abs(along - eye.along) > eye.half ? HALF_WALL : 0

    wash.stand(x, z, stood(ground.waterLevel), stood(ground.waterLevel - RANGE))
  }
}

// perf: cheap — some 110 blocks of 12 triangles in the pier's own draw
// call, on every tier. Laid once; nothing per frame.
