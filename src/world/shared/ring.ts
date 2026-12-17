// src/world/shared/ring.ts
import { createSeededRng } from 'threejs-scenes/primitives'

import type { Ground } from './ground.ts'
import type { Path } from './path.ts'

/**
 * The ring of stones on the shoulder, where the top of the hill is level
 * east of the cairn: its middle, and how far out its stones stand.
 *
 * Typed in to fit `hero`: right of the cairn, on the snow's skyline, its
 * tall stones over the lip of the plateau. Between the path, which bends
 * round its south side on the way up, and the peat banks to the east, and
 * round `seaward`, which looks out of it through its way in (tests).
 */
export const RING = { x: 25.5, z: 37.4, radius: 6.6 } as const

/** How many places round the ring a stone was set at, the way in among them. */
const PLACES = 15

/**
 * The ways in, as angles from +x toward +z, and how far either side of
 * each no stone stands: one from the path, which comes up past the ring's
 * south side and which the tour flies out by from `seaward`; one from the
 * moss, where `peats` stands in the gap; and one across from it, toward
 * where the sun is as the visit opens, low in the west. The tour comes in
 * by that one from `ring` and flies out by the moss's, the ring's one line.
 */
export const WAYS_IN = [
  { at: 1.2, half: 0.4 },
  { at: 0, half: 0.42 },
  { at: -2.88, half: 0.32 },
] as const

/**
 * How tall a stone stands over the land, by the path's way in and opposite it:
 * they rise away from the path's, so the tallest stand on the far side, against
 * where the sun goes down. And how broad and how thick a slab is, and how
 * far one is sunk in the land.
 */
const TALL  = [ 3.3, 7.4 ] as const
const BROAD = [ 1.45, 2.15 ] as const
const THICK = [ 0.42, 0.62 ] as const

export const SUNK = 0.5

/** How far a stone leans, at most, in radians, and how far one is off its place round the ring. */
const LEAN   = 0.07
const JOSTLE = 0.22

/**
 * The avenue: pairs of lower stones either side of the path, coming up the
 * brae to the ring's way in from the path. How far along the path from
 * where it passes nearest the ring the first pair stands, and how far
 * apart the pairs are; how many; how far either side of the path's line;
 * and how tall the first and the last stand. The path is older than it
 * looks: the stones were set along it.
 */
const AVENUE = { from: 6.6, apart: 3.3, pairs: 5, aside: 2, tall: [ 3.7, 2.6 ]} as const

/** One standing stone: where its foot is, how it stands and how grey it is. */
export interface Standing {
  x: number
  z: number

  /** The land's height at its foot. */
  foot:  number
  tall:  number
  broad: number
  thick: number

  /** Which way its broad face looks, as an angle about the vertical: along the ring's line. */
  yaw: number

  /** How far it leans, about x and about z, in radians. */
  lean: readonly [number, number]

  /** How much lighter or darker it is than the cairn's grey. */
  tint: number
}

export interface StoneRing {
  readonly x:      number
  readonly z:      number
  readonly radius: number

  /** Every stone: the ring's, then the avenue's. */
  readonly stones: readonly Standing[]

  /** How far a place is from the nearest stone's middle. */
  distanceTo (x: number, z: number): number
}

/** The angle between two directions, either way round: 0 to pi. */
function between (a: number, b: number): number {
  const turn = Math.abs((a - b) % (Math.PI * 2))

  return Math.min(turn, Math.PI * 2 - turn)
}

/**
 * The ring: a dozen slabs of the island's stone set on end in a circle on
 * the shoulder, older than the cairn, the path or the house, and the
 * avenue of lower ones that brings the path up to it. Nobody knows who set
 * them up. Where each stands is the circle's or the path's; its size, lean
 * and grey are from the seed.
 */
/**
 * The avenue's stones, in pairs along the path from where it passes the
 * ring down toward the shore, each broad face along the way.
 */
function layAvenue (ground: Ground, path: Path, seed: number): Standing[] {
  const rng                = createSeededRng(seed).fork('ring:avenue')
  const points             = path.points
  const near               = points.reduce((best, point, index) => Math.hypot(point.x - RING.x, point.z - RING.z) < Math.hypot(points[best]!.x - RING.x, points[best]!.z - RING.z) ? index : best, 0)
  const stones: Standing[] = []

  // Down the path toward the shore: the points run from the shore up.
  let walked = 0

  for (let index = near; index > 0 && stones.length < AVENUE.pairs * 2; index -= 1) {
    const a    = points[index]!
    const b    = points[index - 1]!
    const leg  = Math.hypot(b.x - a.x, b.z - a.z)
    const pair = stones.length / 2
    const at   = AVENUE.from + pair * AVENUE.apart

    if (walked + leg >= at) {
      const part = (at - walked) / leg
      const x    = a.x + (b.x - a.x) * part
      const z    = a.z + (b.z - a.z) * part
      const dx   = (b.x - a.x) / leg
      const dz   = (b.z - a.z) / leg
      const tall = AVENUE.tall[0] + (AVENUE.tall[1] - AVENUE.tall[0]) * pair / (AVENUE.pairs - 1)

      for (const side of [ -1, 1 ]) {
        const sx = x - dz * side * AVENUE.aside
        const sz = z + dx * side * AVENUE.aside

        stones.push({
          x:     sx,
          z:     sz,
          foot:  ground.heightAt(sx, sz),
          tall:  tall * rng.range(0.9, 1.1),
          broad: rng.range(BROAD[0], BROAD[1]) * 0.7,
          thick: rng.range(THICK[0], THICK[1]) * 0.85,
          yaw:   -Math.atan2(dz, dx) + rng.range(-0.12, 0.12) + (rng.next() < 0.5 ? Math.PI : 0),
          lean:  [ rng.range(-LEAN, LEAN), rng.range(-LEAN, LEAN) ],
          tint:  rng.range(-0.06, 0.04),
        })
      }

      // The same leg may hold the next pair too.
      index += 1
      continue
    }

    walked += leg
  }

  return stones
}

export function createRing (ground: Ground, seed: number, path: Path): StoneRing {
  const rng                = createSeededRng(seed).fork('ring:stones')
  const stones: Standing[] = []

  for (let place = 0; place < PLACES; place += 1) {
    const angle = (place + 0.5) / PLACES * Math.PI * 2 + rng.range(-0.06, 0.06)
    const away  = between(angle, WAYS_IN[0].at) / Math.PI

    // Draw every place's numbers, stone or not, so each stone keeps its own.
    const reach = RING.radius + rng.range(-JOSTLE, JOSTLE)
    const tall  = (TALL[0] + (TALL[1] - TALL[0]) * away * away) * rng.range(0.88, 1.08)
    const broad = rng.range(BROAD[0], BROAD[1])
    const thick = rng.range(THICK[0], THICK[1])
    const turn  = rng.range(-0.15, 0.15) + (rng.next() < 0.5 ? Math.PI : 0)
    const lean  = [ rng.range(-LEAN, LEAN), rng.range(-LEAN, LEAN) ] as const
    const tint  = rng.range(-0.06, 0.04)

    if (WAYS_IN.some(way => between(angle, way.at) < way.half))
      continue

    const x = RING.x + Math.cos(angle) * reach
    const z = RING.z + Math.sin(angle) * reach

    stones.push({ x, z, foot: ground.heightAt(x, z), tall, broad, thick, yaw: -angle + Math.PI / 2 + turn, lean, tint })
  }

  stones.push(...layAvenue(ground, path, seed))

  return {
    ...RING,
    stones,

    distanceTo (x, z) {
      return stones.reduce((nearest, stone) => Math.min(nearest, Math.hypot(x - stone.x, z - stone.z)), Infinity)
    },
  }
}

// perf: trivial — a dozen draws from the stream, once, at build.
