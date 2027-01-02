// src/world/shared/crags.ts
import type { QualityTier, SeededRng } from 'threejs-scenes'
import { createNoise3D, createSeededRng, smoothstep } from 'threejs-scenes/primitives'

import { cutRock, layJoints } from './bedrock.ts'
import type { Ground } from './ground.ts'

/**
 * Where the island's own rock breaks out of the hill: its middle, how long
 * the crag runs along the slope, and how high its face stands over the
 * ground at the foot, at its highest. Which way a crag faces is the land's
 * fall there (`Crag.up`). The first ten are typed in to fit `hero`: on the
 * hill's face toward the bay, either side of the cairn and over the house,
 * where that frame looks square at them; the rest are where the hill is
 * steepest, round its back and its western and northern sides, for the
 * views that go round it.
 */
export const SITES = [
  { x: 20.5, z: 74, long: 16, tall: 6 },
  { x: 6, z: 73, long: 17, tall: 7 },
  { x: 8.5, z: 64.5, long: 11, tall: 6 },
  { x: -12, z: 80, long: 24, tall: 6.6 },
  { x: -28, z: 76, long: 19, tall: 6 },
  { x: 23.5, z: 53.5, long: 11, tall: 5 },
  { x: 40, z: 56.5, long: 13, tall: 5 },
  { x: 55, z: 43, long: 15, tall: 5.6 },
  { x: 70, z: 43, long: 11, tall: 3.4 },
  { x: -2, z: 58, long: 13, tall: 6 },
  { x: 22, z: -66, long: 26, tall: 7.5 },
  { x: -46, z: 14, long: 24, tall: 7 },
  { x: -34, z: -36, long: 22, tall: 6.5 },
  { x: -44, z: -18, long: 18, tall: 5.5 },
  { x: -57, z: -4, long: 18, tall: 6.5 },
  { x: 18, z: -28, long: 18, tall: 5.5 },
  { x: 0, z: -76, long: 20, tall: 6.5 },
  { x: 34, z: -50, long: 16, tall: 5 },
  { x: -10, z: 24, long: 16, tall: 5 },
  { x: -32, z: 48, long: 14, tall: 4.5 },
  { x: 66, z: -46, long: 14, tall: 4.5 },
  { x: -24, z: -86, long: 16, tall: 5 },
  { x: 10, z: -94, long: 14, tall: 4.5 },
] as const

/**
 * The beds, which run level right through the island, crag to crag: from
 * under the sea bed to over the summit, each a flag of its own thickness,
 * the thinner on a phone's coarser cut; and how far each stands out past
 * the face line or back from it, which is what makes a ledge of one and an
 * overhang of the next.
 */
const BEDS = { from: -6, to: 48, thick: { mobile: [ 0.7, 1.5 ], desktop: [ 0.38, 1.05 ], highEnd: [ 0.38, 1.05 ]}, jut: [ -0.95, 0.7 ]} as const

/** The joints, two sets square to each other, one along the crag: how far apart, and how far a corner is knocked off them. */
const JOINTS = { apart: { mobile: [ 1.7, 3.2 ], desktop: [ 1.05, 2.2 ], highEnd: [ 1.05, 2.2 ]}, knocked: { x: 0.22, y: 0.06, z: 0.22 }} as const

/**
 * The crag's shape over the ground. Its face rises steep from its foot, on
 * a batter (how far back the face steps for each unit it rises, so the
 * beds come down it in narrow ledges and no face is a wall), to its brow;
 * behind the brow the rock rounds over and goes back under the turf within
 * `back` of its face's height, the way a scarp does, not a wall round a
 * plateau. Its face line wanders out and back along it, `wander` far and
 * every `every`; its height falls and rises along it, buttress and gully,
 * by `buttress` and `often`, and here and there a gully is cut down most of
 * its height (`gully`, where the noise is past `cut`, as often as
 * `gullies`); its ends are ragged (`ends`). `least` is the least it runs
 * back from the face anywhere, for what keeps off it.
 */
const SHAPE = { back: 0.95, least: 4.5, wander: 2.6, every: 0.19, buttress: 0.6, often: 0.34, gully: 0.75, cut: [ 0.35, 0.75 ], gullies: 0.21, ends: 3.2, batter: 0.22 } as const

/**
 * How the weather has had the crags since the ice left them (`Quarry.weathered`):
 * every corner moved this far on the level and up, over this many units,
 * so a face leans and bulges and a bed sags, and a brow is rounded.
 */
const WEATHERED = { far: 1.1, up: 0.4, often: 7.5 } as const

/**
 * Each bed's face line wanders along the crag on its own, as far as this
 * and as often, so no two ledges run true; and a block on the crag's brow
 * (within `brow` of its top) has fallen, as often as `fallen` of them.
 */
const BED_WANDER = { far: 0.6, often: 0.27 } as const
const FALLEN     = { brow: 1.1, share: 0.2 } as const

/** How far under the ground every column is footed, so no block is seen to float on the slope's low side; and the least a crag stands over it anywhere it is rock. */
const FOOT  = 0.7
const LEAST = 0.12

/** How far from what somebody built or keeps clear the rock goes under the turf, and how far over that it takes to come up to its full height. */
const ROOM = [ 0, 2.6 ] as const

/** A crag: where, which way along it and up the slope behind it (unit vectors), how long, how high its face stands, how far back it runs. */
export interface Crag {
  readonly x:     number
  readonly z:     number
  readonly along: readonly [number, number]
  readonly up:    readonly [number, number]
  readonly long:  number
  readonly tall:  number
  readonly deep:  number
  readonly seed:  number
}

/** The crags: where each is, how high the rock stands over the ground anywhere, and all of it as one mesh's triangles. */
export interface Crags {
  readonly crags: readonly Crag[]

  /** All their rock, cut into its blocks (`shared/bedrock.ts`), as triangles in the world's own frame. Nothing under the ground is drawn. */
  readonly rock: Float32Array

  /** How high the rock stands over the ground at a place: 0 where there is none. The face line's own, before any bed juts. */
  standsAt (x: number, z: number): number

  /** How far a place is from the nearest crag's footprint: negative inside one. */
  distanceTo (x: number, z: number): number
}

/** The beds, laid once for the whole island: where each starts, and how far it juts. */
type LayBedsReturnType = { ys: number[], juts: number[] }

function layBeds (rng: SeededRng, tier: QualityTier): LayBedsReturnType {
  const ys   = layJoints(rng.fork('crags:beds'), BEDS.from, BEDS.to, BEDS.thick[tier])
  const jut  = rng.fork('crags:jut')
  const juts = ys.map(() => jut.range(...BEDS.jut))

  return { ys, juts }
}

/** Which way the land falls at a place, as the way up it: a unit vector on the level. */
function upAt (ground: Ground, x: number, z: number): [number, number] {
  const step = 1.5
  const gx   = ground.heightAt(x + step, z) - ground.heightAt(x - step, z)
  const gz   = ground.heightAt(x, z + step) - ground.heightAt(x, z - step)
  const long = Math.hypot(gx, gz) || 1

  return [ gx / long, gz / long ]
}

/** A crag's own frame: along it, and up the slope behind the face line. */
function localOf (crag: Crag, x: number, z: number): [number, number] {
  const dx = x - crag.x
  const dz = z - crag.z

  return [ dx * crag.along[0] + dz * crag.along[1], dx * crag.up[0] + dz * crag.up[1] ]
}

/**
 * The island's own rock where it breaks out of the hill: the flagstone the
 * stack and the skerry are cut from, the same beds running level through
 * it all, each crag a face of them where the slope is steep, stepping back
 * up the hill in ledges, every flag broken on its joints into blocks, until
 * it sinks back under the turf behind. It keeps off whatever somebody
 * built or keeps clear (`room`, in units: negative where they are), going
 * under the turf as it comes to them.
 *
 * A layout, DOM-free and GPU-free: drawn as the stack's rock is, and asked
 * by what grows, lies or grazes on the land so it keeps off.
 */
export function createCrags (ground: Ground, seed: number, tier: QualityTier, room: (x: number, z: number) => number): Crags {
  const rng          = createSeededRng(seed).fork('crags')
  const { ys, juts } = layBeds(rng, tier)
  const noise        = createNoise3D(rng.fork('crags:shape').int(1, 1_000_000))

  const crags: Crag[] = SITES.map((site, index) => {
    const up = upAt(ground, site.x, site.z)

    return { ...site, up, along: [ up[1], -up[0] ], deep: Math.max(SHAPE.least, site.tall * (SHAPE.batter + SHAPE.back)), seed: index * 7.31 }
  })

  // How high one crag stands over the ground at a place in its frame, its face line moved down the slope by `jut`.
  const standing = (crag: Crag, u: number, w: number, jut: number): number => {
    const half = crag.long / 2
    const ends = 1 - (Math.abs(u) / (half + SHAPE.ends * noise.sample(u * 0.4, crag.seed, 3))) ** 2.4

    if (ends <= 0)
      return 0

    const t     = w + jut - SHAPE.wander * noise.sample(u * SHAPE.every, crag.seed, 0)
    const gully = SHAPE.gully * smoothstep(SHAPE.cut[0], SHAPE.cut[1], noise.sample(u * SHAPE.gullies, crag.seed, 19))
    const tall  = crag.tall * (1 - SHAPE.buttress / 2 + SHAPE.buttress / 2 * noise.sample(u * SHAPE.often, crag.seed, 7)) * (1 - gully) * Math.sqrt(ends)
    const brow  = tall * SHAPE.batter
    const over  = (t - brow) / (crag.tall * SHAPE.back)

    // Up the face on its batter; over the brow, rounding back under the turf.
    return t <= 0 || over >= 1 ? 0 : over <= 0 ? Math.min(t / SHAPE.batter, tall) : tall * (1 - over * over)
  }

  // How far a bed stands out past the face line at a place along a crag: its own jut, wandering.
  const jutOf = (crag: Crag, bed: number, u: number): number => juts[bed]! + BED_WANDER.far * noise.sample(u * BED_WANDER.often, bed * 1.7, crag.seed + 11)

  // Whether a block on the brow has fallen: a hash of where it is, the same every build.
  const fallen = (i: number, j: number, k: number, crag: Crag): boolean => {
    const hash = Math.sin(i * 127.1 + j * 311.7 + k * 74.7 + crag.seed * 19.3) * 43_758.545

    return hash - Math.floor(hash) < FALLEN.share
  }

  const roomed = (x: number, z: number): number => smoothstep(ROOM[0], ROOM[1], room(x, z))

  const triangles = [] as number[]

  for (const crag of crags) {
    const reach      = crag.long / 2 + SHAPE.ends + 1
    const joint      = rng.fork(`crags:joints:${crags.indexOf(crag)}`)
    const xs         = layJoints(joint, -reach, reach, JOINTS.apart[tier])
    const zs         = layJoints(joint, -SHAPE.wander - 1.5, crag.deep + SHAPE.wander + 1, JOINTS.apart[tier])
    const [ ax, az ] = crag.along
    const [ ux, uz ] = crag.up

    // Along it is the lattice's x, up the slope its z: a turn, not a mirror, so every face still looks out.
    const place = (u: number, y: number, w: number): [number, number, number] => [ crag.x + ax * u + ux * w, y, crag.z + az * u + uz * w ]

    const columns = new Map<number, { floor: number, ground: number, room: number }>()

    type ColumnReturnType = { floor: number, ground: number, room: number }

    const column = (i: number, k: number): ColumnReturnType => {
      const key = i * zs.length + k

      if (!columns.has(key)) {
        const corners = [[ xs[i]!, zs[k]! ], [ xs[i + 1]!, zs[k]! ], [ xs[i]!, zs[k + 1]! ], [ xs[i + 1]!, zs[k + 1]! ]].map(([ u, w ]) => {
          const [ x, , z ] = place(u!, 0, w!)

          return ground.heightAt(x, z)
        })
        const [ x, , z ] = place((xs[i]! + xs[i + 1]!) / 2, 0, (zs[k]! + zs[k + 1]!) / 2)

        columns.set(key, { floor: Math.min(...corners) - FOOT, ground: ground.heightAt(x, z), room: roomed(x, z) })
      }

      return columns.get(key)!
    }

    const cut = cutRock({
      xs,
      ys,
      zs,
      knocked:   JOINTS.knocked,
      weathered: WEATHERED,
      seed:      rng.fork(`crags:knocked:${crags.indexOf(crag)}`).int(1, 1_000_000),
      place,

      solid (i, j, k) {
        const here = column(i, k)

        if (ys[j + 1]! <= here.floor || ys[j]! > here.ground + crag.tall + 1 || here.room <= 0)
          return false

        const u      = (xs[i]! + xs[i + 1]!) / 2
        const stands = standing(crag, u, (zs[k]! + zs[k + 1]!) / 2, jutOf(crag, j, u)) * here.room
        const top    = here.ground + stands

        return stands > LEAST && (ys[j]! + ys[j + 1]!) / 2 < top && !(ys[j + 1]! > top - FALLEN.brow && fallen(i, j, k, crag))
      },
    }).triangles

    // What lies under the ground is never seen: only a face with a corner over it is kept.
    for (let at = 0; at < cut.length; at += 9) {
      let over = false

      for (let corner = 0; corner < 9 && !over; corner += 3)
        over = cut[at + corner + 1]! > ground.heightAt(cut[at + corner]!, cut[at + corner + 2]!) - 0.02

      if (over)
        for (let value = 0; value < 9; value += 1)
          triangles.push(cut[at + value]!)
    }
  }

  return {
    crags,
    rock: new Float32Array(triangles),

    standsAt (x, z) {
      let most = 0

      for (const crag of crags) {
        const [ u, w ] = localOf(crag, x, z)

        if (Math.abs(u) < crag.long / 2 + SHAPE.ends && w > -SHAPE.wander - 1 && w < crag.deep + 1)
          most = Math.max(most, standing(crag, u, w, 0) * roomed(x, z))
      }

      return most
    },

    distanceTo (x, z) {
      let nearest = Infinity

      for (const crag of crags) {
        const [ u, w ] = localOf(crag, x, z)
        const du       = Math.abs(u) - crag.long / 2
        const dw       = Math.abs(w - crag.deep / 2 + SHAPE.wander / 2) - (crag.deep + SHAPE.wander) / 2
        const outside  = Math.hypot(Math.max(du, 0), Math.max(dw, 0))

        nearest = Math.min(nearest, outside > 0 ? outside : Math.max(du, dw))
      }

      return nearest
    },
  }
}

// perf: built once, some tens of milliseconds: a lattice a crag (a few
// thousand blocks, most of them air or earth), the land's height four times
// a column and once a corner of every face cut, to drop what is buried.
// `standsAt` and `distanceTo` walk every crag: ask them at build time.
