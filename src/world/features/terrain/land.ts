// src/world/features/terrain/land.ts
import * as THREE from 'three'
import { clamp, max, mix, mx_noise_float, normalLocal, normalWorldGeometry, positionLocal, positionWorld, smoothstep, transformNormalToView, uniform } from 'three/tsl'
import type { Node } from 'three/webgpu'
import { smoothstep as eased } from 'threejs-scenes/primitives'

import { floatAttribute, vec4Attribute } from '../../shared/nodes.ts'
import { PALETTE } from '../../shared/palette.ts'
import { TANGLE_SHADE, tangleOn, wrack, wrackOn } from '../../shared/shore.ts'
import { grain, grit, ripples, seenAt, vein } from '../../shared/surface.ts'
import type { Surface } from '../../shared/surface.ts'
import type { World } from '../../world.ts'

/** How far the land under the heather goes to its bloom: the bushes on it carry the rest. */
const BLOOM = 0.8

/** How far the land under the bracken goes to its rust: the fronds carry the rest. Less than the heather: dead fronds lie in grass. */
const RUST = 0.85

/** How much of a vertex's fallen leaves it takes for a fragment to be under them, and how far the land goes to their colour where they lie thickest. */
const FALLEN = [ 0.15, 0.6 ] as const
const STREWN = 0.9

/** Fallen birch leaves: the turned crowns' gold, gone a little toward the bracken's rust as they lie. */
const LEAVES = new THREE.Color(PALETTE.leaf).lerp(new THREE.Color(PALETTE.bracken), 0.3)

/** Height over the water between which turf takes over from sand, and the part of the relief between which it dries to straw. */
const TURF  = [ 1, 2.1 ] as const
const STRAW = [ 0.35, 0.6 ] as const

/** How much of a vertex's heather it takes for a fragment to be in bloom (or of its bracken, to be rust), and the slope between which the land is bare rock. */
const LING  = [ 0.3, 0.52 ] as const
const SCREE = [ 0.19, 0.31 ] as const

/**
 * How far the land's own vertices are pushed out or in where it is rock, in
 * world units, and the pitch of the noise that says which: slower than the
 * coarsest tier's grid, so every vertex of a crag is a sample of it.
 */
const CRAG       = 0.85
const CRAG_PITCH = 0.14

/** The slope from which a vertex is pushed, and by which it is pushed all the way; and the distance from the burn between which that comes back. */
const CRAGGY   = [ 0.24, 0.42 ] as const
const BURN_BED = [ 2, 5 ] as const

/**
 * The foreshore, which the ebb bares. On rock the weed grows thick; on sand
 * it lies in clumps, this much of it by the noise. And along the top of the
 * tide, this high over high water and this broad, the line of weed the last
 * flood cast up and left.
 */
const CLUMPS = [ 0.2, 0.36 ] as const
const CAST   = { over: 0.42, broad: 0.16 } as const

/**
 * The snow on the land (`shared/snow.ts`): how much of the land's own grain
 * is in its line, so its hem is ragged at every scale; the slope between
 * which it stops lying, steeper than where the heather gives way to rock,
 * and how much of a cliff it leaves bare. (What it buries of the ground's
 * relief is the material's to say: `shared/lit.ts`.)
 */
const SNOW_GRAIN  = [ 1.3, 0.7 ] as const
const SNOW_CLINGS = [ 0.3, 0.52 ] as const
const SNOW_OFF    = 0.9

/** The height over high water between which the tide's salt keeps the snow off the shore: its hem lies along the weed the last flood cast up. */
const SNOW_SALT = [ 0.45, 1 ] as const

/**
 * What stands through a fall where the hill's growth is thick (a bed of
 * heather or of bracken): how proud of the bed's own grain a bush must
 * stand to break it, from and to, and how much of the fall it then keeps
 * off. Snow lies between the bushes and falls through them.
 */
const PROUD   = [ -0.05, 0.4 ] as const
const UNLADEN = 0.7

/**
 * The frost on the land (`shared/frost.ts`): the height over high water
 * between which the salt keeps it off; the land's own grain between which
 * it goes from none to all, and how far the frost's hardness lifts the
 * grain toward that, so it lies over the tussocks' tops in a mottle and the
 * green shows between; how much less hard it is on bare rock, which holds
 * the day's warmth, and on the weed; and how white it is where it lies.
 */
const RIME_SALT  = [ 0.7, 1.9 ] as const
const RIME_GRAIN = [ 0.9, 1.12, 0.66 ] as const
const RIME_ROCK  = 0.55
const RIME_WHITE = 0.86

/** How much of the land's own colour the weed hides: where it grows, and where it was only cast up. */
const GROWN       = 0.92
const STREWN_WEED = 0.85

/** What the land's material is given: the texture, the place its vertices go, and the grain the worn path wears. */
export interface Land {
  surface:  Surface
  position: Node<'vec3'>
  grit:     Node<'float'>

  /** How much of it is not grown over: rock, and the sand under the turf's line. */
  stony: Node<'float'>

  /** How much snow lies on it: none under the line, thin in its hem, little on a crag. */
  snow: Node<'float'>

  /** How much frost lies on it: on the faces turned from the sun, over the tussocks' tops, none on the shore. */
  frost: Node<'float'>

  /** The land as it was before it was cut into facets: the normal its corners share, in the eye's space. A fall of snow rounds the facets off to it. */
  smooth: Node<'vec3'>
}

/** A palette colour as a node. */
function ink (name: keyof typeof PALETTE): Node<'vec3'> {
  return uniform(new THREE.Color(PALETTE[name])) as unknown as Node<'vec3'>
}

/**
 * What a vertex of the land says of itself, for `aLand`: how high it stands
 * over the water, how steep the drawn land is there, how much heather grows
 * on it less how much bracken (the two never share ground, so one channel
 * holds both), and how much of a crag's push it takes: all of it on a cliff, none
 * on ground gentle enough to stand on, and none near the burn, whose water
 * lies on the land where the land's own function says it is.
 */
export function describeLand (world: World, x: number, z: number, slope: number, height: number, out: number[] | Float32Array, at: number): void {
  out[at]     = height - world.ground.waterLevel
  out[at + 1] = slope
  out[at + 2] = world.moor.heatherAt(x, z, height, slope) - world.bracken.brackenAt(x, z, height, slope)
  out[at + 3] = eased(CRAGGY[0], CRAGGY[1], slope) * eased(BURN_BED[0], BURN_BED[1], world.burn.distanceTo(x, z))
}

/**
 * The land's texture, worked out a fragment.
 *
 * What the ground is made of was a colour a vertex, blended across each
 * facet. Now a vertex only says how high, how steep and how heathery it is
 * (`aLand`), and each fragment decides for itself, with a noise added to
 * all three: so the turf ends on the sand in a ragged line, the heather
 * stands in clumps, and rock breaks out of a slope where it steepens. Each
 * of the five grounds has its own grain and its own relief: sand rippled
 * across the wind, turf in tussocks, straw the same and paler, heather
 * in dark-footed bushes, rock in beds with cracks through them.
 *
 * And where it is rock, the vertices themselves are moved: `position`.
 */
export function textureLand (world: World): Land {
  const seen  = seenAt(positionWorld, world.quality.tier)
  const land  = vec4Attribute('aLand')
  const sand  = ink('sand')
  const grass = ink('grass')
  const straw = ink('grassDry')
  const ling  = ink('heather')
  const fern  = ink('bracken')
  const leaf  = uniform(LEAVES) as unknown as Node<'vec3'>
  const lying = floatAttribute('aLitter')
  const rock  = ink('rock')

  const macro  = grain(seen, 0.17)
  const mid    = grain(seen, 0.75)
  const fine   = grain(seen, 3.2)
  const finest = grit(seen, 11)
  const beds   = grain(seen, [ 0.32, 2.6, 0.32 ])
  const crack  = vein(seen, 0.85, 0.05)
  const ripple = ripples(seen, world.wind.direction, mid)

  // The three things a vertex says, each made ragged.
  const high  = land.x.add(macro.mul(0.5)).add(mid.mul(0.3))
  const steep = land.y.add(mid.mul(0.035)).add(fine.mul(0.02))
  const heath = land.z.add(mid.mul(0.2)).add(fine.mul(0.12))

  const turfed = smoothstep(TURF[0], TURF[1], high)
  const dried  = smoothstep(STRAW[0], STRAW[1], high.div(world.ground.relief))
  const bloom  = smoothstep(LING[0], LING[1], heath).mul(BLOOM)
  const rusted = smoothstep(LING[0], LING[1], heath.negate()).mul(RUST)
  const strewn = smoothstep(FALLEN[0], FALLEN[1], lying.add(fine.mul(0.25)).add(finest.mul(0.2))).mul(turfed)
    .mul(STREWN)
  const bare   = smoothstep(SCREE[0], SCREE[1], steep)

  // The foreshore: weed grown on its rock, clumps of it on its sand, the
  // line the last tide left along the top of the beach, and the tangle
  // under low water, which the sea shows through its shallows.
  const lumpy = mid.add(fine.mul(0.5))
  const grown = wrackOn(land.x, mid.mul(0.6).add(fine.mul(0.4)))
  const cast  = smoothstep(CAST.broad, 0, land.x.add(mid.mul(0.08)).sub(CAST.over)
    .abs()).mul(smoothstep(-0.25, 0.2, macro.add(fine.mul(0.6))))
    .mul(bare.oneMinus())
  const tangle = tangleOn(positionWorld.xz, land.x.negate())
  const weedy  = max(max(grown.mul(mix(smoothstep(CLUMPS[0], CLUMPS[1], lumpy), 1, bare)).mul(GROWN), cast.mul(STREWN_WEED)), tangle.mul(GROWN))
  const weed   = wrack()

  // The snow: above the hill's line, which wanders, and the land's own
  // grain in that, drifted a little by the same noise that beds the rock;
  // and never under the tide's mark, however low the line.
  const snow = world.snow.nodes
  const lain = snow.deep(land.x.add(snow.wander(positionWorld.xz)).add(mid.mul(SNOW_GRAIN[0]))
    .add(fine.mul(SNOW_GRAIN[1]))).mul(smoothstep(SNOW_CLINGS[0], SNOW_CLINGS[1], steep).mul(SNOW_OFF)
    .oneMinus())
    .mul(smoothstep(SNOW_SALT[0], SNOW_SALT[1], high.add(fine.mul(0.2))))
    .mul(smoothstep(LING[0], LING[1], heath.abs()).mul(smoothstep(PROUD[0], PROUD[1], fine.mul(0.7).add(mid.mul(0.5))))
      .mul(UNLADEN)
      .oneMinus())

  // The frost: on every face the sun has gone from, furred over what
  // stands up of the turf, the heather and the rock, kept off by the salt.
  const hoary = mid.mul(0.15).add(fine.mul(0.35))
    .add(finest.mul(0.55))
    .add(0.5)
  const hard  = world.frost.nodes.on(normalWorldGeometry).mul(smoothstep(RIME_SALT[0], RIME_SALT[1], high))
    .mul(mix(1, RIME_ROCK, max(bare, weedy)))
  const rime  = smoothstep(RIME_GRAIN[0], RIME_GRAIN[1], hoary.add(hard.mul(RIME_GRAIN[2]))).mul(hard.mul(4).clamp(0, 1))
    .mul(RIME_WHITE)

  // Tussocks: the turf's light and dark, a pace across, the blades in them,
  // and the terraces a grazed slope wears along its own level (the beds'
  // noise again: it runs flat, as they do).
  const tussock = mid.mul(0.45).add(fine.mul(0.25))
    .add(finest.mul(0.12))
    .add(beds.mul(0.35))
  const bush    = fine.mul(0.7).add(finest.mul(0.3))

  return {
    surface: {
      colour () {
        const beach  = sand.mul(ripple.mul(0.1).add(fine.mul(0.08))
          .add(finest.mul(0.05))
          .add(macro.mul(0.1))
          .add(1))
        const meadow = mix(grass, straw, clamp(macro.mul(1.3).add(0.2), 0, 1).mul(0.6)).mul(tussock.mul(0.8).add(1))
        const tops   = straw.mul(tussock.mul(0.7).add(macro.mul(0.2))
          .add(1))
        const moor   = ling.mul(bush.mul(0.8).add(mid.mul(0.35))
          .add(1))
        const brake  = fern.mul(bush.mul(0.6).add(mid.mul(0.4))
          .add(macro.mul(0.15))
          .add(1))
        const crag   = rock.mul(beds.mul(0.5).add(mid.mul(0.2))
          .add(finest.mul(0.1))
          .add(1))
          .mul(crack.mul(-0.55).add(1))

        const litter = leaf.mul(finest.mul(0.5).add(fine.mul(0.3))
          .add(1))

        const fronds = weed.mul(lumpy.mul(0.4).add(finest.mul(0.2))
          .add(1))
          .mul(mix(1, TANGLE_SHADE, tangle))

        return mix(mix(mix(mix(mix(mix(mix(beach, meadow, turfed), tops, dried), brake, rusted), moor, bloom), litter, strewn), crag, bare), fronds, weedy)
      },

      height: mix(
        mix(
          mix(ripple.mul(0.03).add(finest.mul(0.004)), tussock.mul(0.24), turfed),
          bush.mul(0.26).add(mid.mul(0.12)),
          bloom.add(rusted),
        ),
        beds.mul(0.34).add(mid.mul(0.12))
          .add(finest.mul(0.006))
          .sub(crack.mul(0.07)),
        bare,
      ).add(weedy.mul(lumpy).mul(0.05)),
    },

    position: positionLocal.add(normalLocal.mul(mx_noise_float(positionLocal.mul(CRAG_PITCH)).mul(CRAG)
      .mul(land.w))),

    grit: fine.mul(0.6).add(finest.mul(0.4)),

    stony: max(bare, turfed.oneMinus()),

    snow: lain,

    frost: rime,

    smooth: transformNormalToView(normalLocal).toVarying('vLandSmooth')
      .normalize(),
  }
}

// perf: six noises a fragment of land on desktop (five on a phone), shared
// between its five grounds, one more for the snow's line, and one more a
// vertex for the crags. No lookup:
// the land's only textures are still the path's picture and the clouds'.
