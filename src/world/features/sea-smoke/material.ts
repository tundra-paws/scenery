// src/world/features/sea-smoke/material.ts
import * as THREE from 'three'
import { cameraPosition, exp2, float, floor, fract, hash, length, max, mix, mod, mx_noise_float, normalize, positionGeometry, pow, sin, smoothstep, texture, varying, vec2, vec3, vec4 } from 'three/tsl'
import { NodeMaterial } from 'three/webgpu'
import type { Node } from 'three/webgpu'

import { DRIFT, coverOn } from '../../shared/floes.ts'
import type { HeightMap } from '../../shared/height-map.ts'
import { heldFloat, vec4Attribute } from '../../shared/nodes.ts'
import type { Held } from '../../shared/nodes.ts'
import { printed } from '../../shared/output.ts'
import { RIM } from '../../shared/sea-smoke.ts'
import type { World } from '../../world.ts'


/** How far a wisp's top is carried downwind, for every unit it stands over the water. */
const LEAN = 0.3

/** How far a wisp curls aside as it rises, as a share of its foot's width, and how many radians a second. */
const CURL      = 0.45
const CURL_PACE = 0.45

/** How much wider a wisp is at its top than at its foot: it spreads as it goes. */
const SPREAD = 1.5

/** How deep the water must be under a wisp for it to rise, from none to all of it: the sand at the edge gives up nothing. */
const DEPTH = [ 0.1, 0.8 ] as const

/** How much less smoke the pack gives up than open water (`shared/floes.ts`): the ice lids the sea, and it steams from the leads and the open sound. */
const LIDDED = 0.7

/** How near the eye a wisp that is let go there may come, from gone to whole. */
const NEAR = [ 1.5, 6 ] as const

/** The least a wisp stands to its full height between the streets the smoke lies in. */
const STREETS = 0.4

/** Distance through the air at which half of what a wisp shows is the sky's. */
const HALF_HAZE = 900

/** How much of its light a wisp keeps at night, and how much of the light behind it a wisp straight in front of the sun gives back. */
const NIGHT = 0.55
const GLOW  = 0.9

/** What the material reads that the feature writes each step. */
export interface SmokeHeld {

  /** Seconds into the world. */
  time: Held<number>

  /** How far the air on the water has gone along the wind, unwrapped. */
  run: Held<number>

  /** How much the sea is smoking, 0 to 1 (`smokingAt`). */
  smoking: Held<number>
}

/** What a vertex works out of its wisp, for the strip to be placed and drawn by. */
interface Rising {

  /** Where the wisp's foot is on the water, `[x, z]`. */
  foot: Node<'vec2'>

  /** How much of it there is: 0 none, 1 all. */
  there: Node<'float'>

  /** Where in its life it is, 0 to 1. */
  life: Node<'float'>
}

/**
 * Where a wisp comes up, and how much of it there is: its place in the
 * lattice nearest the eye, moved aside each life and carried on the wind;
 * then the water under it and the ice on that, the box's rim, the eye, the street of smoke it
 * is in, its time in the air, and the cold.
 */
function riseOf (world: World, heights: HeightMap, { time, run, smoking }: SmokeHeld): Rising {
  const wisp  = vec4Attribute('aWisp')
  const size  = vec4Attribute('aSize')
  const layer = vec4Attribute('aLayer')
  const side  = wisp.w
  const now   = heldFloat(time)

  const age   = now.div(size.z).add(wisp.z)
  const life  = fract(age)
  const which = floor(age).add(wisp.z.mul(97.31))
  const aside = vec2(hash(which), hash(which.add(41.7))).sub(0.5)
    .mul(layer.x)
  const wind = vec2(...world.wind.direction).mul(heldFloat(run))
  const free = positionGeometry.xz.add(mod(wind, side)).add(aside)
  const foot = cameraPosition.xz.add(mod(free.sub(cameraPosition.xz).add(side.mul(0.5)), side)).sub(side.mul(0.5))

  const land  = texture(heights.texture, foot.mul(heights.scale).add(0.5), float(0)).r
  const water = smoothstep(DEPTH[0], DEPTH[1], world.tide.nodes.level.sub(world.ground.waterLevel).sub(land))
    .mul(coverOn(foot.sub(vec2(...world.wind.direction).mul(now.mul(DRIFT))), foot, land.negate()).mul(-LIDDED)
      .add(1))
  const off    = length(foot.sub(cameraPosition.xz))
  const rim    = smoothstep(side.mul(RIM[1] / 2), side.mul(RIM[0] / 2), off)
  const inside = smoothstep(layer.y, layer.z, off)
  const air    = world.wind.nodes.frame(foot)
  const street = sin(air.x.mul(9).add(1.3)).mul(sin(air.y.mul(7).add(0.4)))
    .add(sin(air.x.add(air.y).mul(5)
      .add(2.1)))
  const aloft = smoothstep(0, 0.22, life).mul(smoothstep(1, 0.68, life))
  const there = water.mul(rim).mul(inside)
    .mul(mix(float(STREETS), float(1), smoothstep(-1, 0.9, street)))
    .mul(aloft)
    .mul(heldFloat(smoking))

  return { foot, there, life }
}

/** The light on a wisp seen along `ray`, `away` from the eye: the cloud's, bright toward the light, into the sky's colour far off. */
function lightOf (world: World, ray: Node<'vec3'>, away: Node<'float'>): Node<'vec3'> {
  const day  = world.day.nodes
  const into = pow(max(ray.dot(day.bodyDirection), 0), 6)
  const sky  = day.horizon.add(day.skyGlow(ray))
  const lit  = mix(day.cloudShade, day.cloudLit, 0.75).add(sky.mul(into).mul(GLOW))
    .mul(day.night.mul(NIGHT - 1).add(1))

  return mix(mix(lit, day.horizon, 0.1), sky, exp2(away.div(-HALF_HAZE)).oneMinus()) as Node<'vec3'>
}

/**
 * A strip of wisp, turned about the upright to face the eye.
 *
 * `position` is where a wisp's foot starts in its layer's box; `aWisp` is
 * which side of the strip a vertex is on (-1, 1), how far up it (0 to 1),
 * where in its life the wisp started, and its box's side; `aSize` its full
 * height, its foot's width, its life in seconds, and how thick it is;
 * `aLayer` how far apart its layer's wisps stand, where that layer comes in
 * from the eye (from, to), and 1 if it is let go near the eye.
 *
 * Nothing is simulated. Every wisp is a place in a lattice that fills the
 * sea, carried on the wind, and comes up there again each life a little
 * aside from where it last did. It rises from the water, grows, leans away
 * downwind, curls, comes off the water and is gone into the air. Only over
 * water deep enough, and as much as the sea is smoking there: in streets
 * that ride the wind (`frame`), not everywhere at once.
 */
export function createSmokeMaterial (world: World, heights: HeightMap, held: SmokeHeld): NodeMaterial {
  const material   = new NodeMaterial()
  const wisp       = vec4Attribute('aWisp')
  const size       = vec4Attribute('aSize')
  const layer      = vec4Attribute('aLayer')
  const [ ax, az ] = world.wind.direction
  const now        = heldFloat(held.time)

  const { foot, there, life } = riseOf(world, heights, held)

  // The column it stands as now: growing up off the water, then coming off it.
  const tall = size.x.mul(there.mul(0.4).add(0.6))
  const top  = tall.mul(mix(float(0.3), float(1), smoothstep(0, 0.55, life)))
  const base = tall.mul(0.55).mul(smoothstep(0.55, 1, life))
  const up   = mix(base, top, wisp.y)

  // Faced to the eye about the upright, leant downwind and curled aside.
  const toEye  = normalize(cameraPosition.xz.sub(foot))
  const across = vec3(toEye.y.negate(), 0, toEye.x)
  const width  = size.y.mul(wisp.y.mul(SPREAD - 1).add(1))
  const curl   = sin(wisp.y.mul(2.6).add(now.mul(CURL_PACE))
    .add(wisp.z.mul(Math.PI * 2))).mul(size.y)
    .mul(CURL)
    .mul(wisp.y)
  const placed = vec3(foot.x, world.tide.nodes.level.add(up), foot.y)
    .add(vec3(ax, 0, az).mul(up.mul(LEAN).mul(wisp.y)))
    .add(across.mul(wisp.x.mul(width).mul(0.5)
      .add(curl)))

  // Too near the eye, a wisp is a white wall: let it go.
  const sight = placed.sub(cameraPosition)
  const away  = length(sight)
  const clear = mix(float(1), smoothstep(NEAR[0], NEAR[1], away), layer.w)

  material.positionNode = placed

  // Soft across and along, frayed by a noise that rises with it.
  const v       = wisp.y
  const profile = wisp.x.mul(wisp.x).oneMinus()
    .pow(2)
  const along = smoothstep(0, 0.2, v).mul(smoothstep(1, 0.4, v))
  const fray  = mx_noise_float(vec3(wisp.x.mul(1.4).add(wisp.z.mul(17)), v.mul(varying(size.x).mul(0.3)).sub(now.mul(0.25)), wisp.z.mul(31)))
    .mul(0.6)
    .add(0.6)
  const alpha   = pow(varying(there.mul(clear)).mul(profile)
    .mul(along)
    .mul(fray)
    .clamp(0, 1), 0.5).mul(varying(size.w))

  material.name         = 'sea smoke'
  material.fragmentNode = vec4(printed(lightOf(world, varying(sight.div(max(away, 0.001))), varying(away))), alpha)
  material.fog          = false
  material.transparent  = true
  material.depthWrite   = false
  material.side         = THREE.DoubleSide

  // Seen through, and the same from either side: one pass, not three's two.
  material.forceSinglePass = true

  return material
}

// perf: cheap — a lookup in the land's height, three sines, two hashes and
// a handful of mixes a vertex, ten vertices a wisp; one noise, a pow and the
// sky's glow a fragment. Thin strips, mostly far and small: little overdraw.
