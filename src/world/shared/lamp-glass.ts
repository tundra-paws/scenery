// src/world/shared/lamp-glass.ts
import * as THREE from 'three'
import { cameraPosition, dot, exp, length, materialColor, max, mix, modelWorldMatrix, normalWorld, normalize, positionLocal, positionWorld, pow, smoothstep, step, varying, vec3, vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { QualityTier } from 'threejs-scenes'

import type { Daylight } from './daylight.ts'
import { createUnlitMaterial } from './lit.ts'
import type { UnlitMaterial } from './lit.ts'
import { heldFloat, vec2Attribute, vec3Attribute, vec4Attribute } from './nodes.ts'
import type { Held } from './nodes.ts'
import { PALETTE } from './palette.ts'
import { grain, seenAt, vein } from './surface.ts'

/**
 * How a flame shows through what holds it, against its own colour: what
 * the whole vessel has of it wherever it is looked at (light that has gone
 * round in the ice), what the body adds toward the line from the eye to
 * the flame, and what the flame itself adds on that line, where it is all
 * but seen.
 */
const EDGE = 0.2
const BODY = 0.75
const CORE = 1.1

/** How wide the body's glow and the flame's own are, in the vessel's radius. */
const BODY_WIDE = 1.15
const CORE_WIDE = 0.36

/** What the light keeps of each colour where it has come the long way through: redder, as embers are. */
const LONG_WAY = new THREE.Vector3(1, 0.56, 0.3)

/**
 * Ice is never clear all through. Bubbles stand in it in columns, as the
 * frost drove them (how many cycles a unit across and up, and how much
 * they dim or clear it); it is cloudier in one place than another (cycles,
 * and how much); and it is cracked, and a crack catches the flame (cycles,
 * how wide a crack is in the noise it is read from, and how bright).
 */
const COLUMNS = { cycles: [ 9, 1.1, 9 ], deep: 0.3 } as const
const CLOUDS  = { cycles: 2.1, deep: 0.2 } as const
const CRACKS  = { cycles: [ 3.3, 2.3, 3.3 ], wide: 0.026, bright: 0.34 } as const

/** Ice in the day's own light: the cold white gone a little toward the sky, how bright it is against a cloud in the same light, and how much of that is left where its own flame fills it. */
const ICE      = new THREE.Color(PALETTE.foam).lerp(new THREE.Color(PALETTE.zenith), 0.2)
const DAYLIT   = 0.68
const OUTSHONE = 0.25

/** The sky a smooth face gives back at a glance: how much, and how sharply it comes on toward the edge. */
const SHEEN       = 0.55
const SHEEN_SHARP = 3

/** What a lamp-glass geometry is made of, a number a vertex: see `createLampGlassMaterial`. */
export interface Blown {
  position: number[]
  normal:   number[]
  colour:   number[]
  wick:     number[]
  held:     number[]
}

/** How one vertex of a vessel is held: its flame's colour there, where the flame is, the vessel's radius (0: the flame itself), which lantern it is of in the order they are lit (-1: always alight), and how cloudy what holds it is (0 glass, 1 ice). */
export interface Holding {
  colour: THREE.Color
  wick:   readonly [number, number, number]
  radius: number
  order:  number
  cloud:  number
}

/** Somebody who knows the hour and how many lanterns are alight. */
interface Lit {
  day:      Daylight
  lanterns: { lit: Held<number> }
  quality:  { tier: QualityTier }
}

/** Nothing yet, to blow glass into. */
export function createBlown (): Blown {
  return { position: [], normal: [], colour: [], wick: [], held: []}
}

/** One vertex more: where it is, which way its face is turned, and how it is held. */
export function blow (blown: Blown, at: readonly [number, number, number], normal: readonly [number, number, number], { colour, wick, radius, order, cloud }: Holding): void {
  blown.position.push(...at)
  blown.normal.push(...normal)
  blown.colour.push(colour.r, colour.g, colour.b)
  blown.wick.push(...wick, radius)
  blown.held.push(order, cloud)
}

/** Every corner of a geometry three made, one vessel: it keeps its own normals (or is given upright ones) and is carried by `into` first. */
export function blowGeometry (blown: Blown, made: THREE.BufferGeometry, holding: Holding, into?: THREE.Matrix4): void {
  const whole = made.index ? made.toNonIndexed() : made.clone()

  if (into)
    whole.applyMatrix4(into)

  const position = whole.getAttribute('position')
  const normal   = whole.getAttribute('normal') as THREE.BufferAttribute | undefined

  for (let index = 0; index < position.count; index += 1)
    blow(blown, [ position.getX(index), position.getY(index), position.getZ(index) ], normal ? [ normal.getX(index), normal.getY(index), normal.getZ(index) ] : [ 0, 1, 0 ], holding)

  whole.dispose()
}

/** What was blown, as a geometry the lamp-glass material draws. */
export function finishBlown (blown: Blown): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry()

  geometry.setAttribute('position', new THREE.Float32BufferAttribute(blown.position, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(blown.normal, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(blown.colour, 3))
  geometry.setAttribute('aWick', new THREE.Float32BufferAttribute(blown.wick, 4))
  geometry.setAttribute('aHeld', new THREE.Float32BufferAttribute(blown.held, 2))
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()

  return geometry
}

/**
 * A flame, and what holds it: a lantern of ice, a lamp's glass, a wick in
 * the open. Unlit, since it is the light; but not a patch of one colour,
 * which is what every small light here was.
 *
 * A vessel lit from inside is brightest where the eye looks through it at
 * the flame, and that place goes round it as the eye does: so each
 * fragment asks how near the flame its line of sight passes (`aWick`: where
 * the flame is, in the mesh's own frame, and the vessel's radius). On the
 * line it is the flame all but seen; near it the body's glow; at the rim,
 * the foot and the head, light that has come the long way round, dimmer
 * and redder. Ice (`aHeld.y`) is cloudy, bubbled in columns and cracked,
 * and by day it is white ice in the day's light whether its flame is lit
 * or not (`aHeld.x`: which lantern it is of, as they are lit in order);
 * glass is clear. Both give back the sky at a glance. A radius of nothing
 * is the flame itself: one colour, and gone to a point when it is out.
 *
 * The material's own `color` is how high the flame burns. Every material
 * made here is one program, whatever it is on: give each geometry the same
 * attributes (`finishBlown`).
 */
export function createLampGlassMaterial ({ day, lanterns, quality }: Lit, name: string): UnlitMaterial {
  const material = createUnlitMaterial({ day }, { name })
  const wick     = vec4Attribute('aWick')
  const held     = vec2Attribute('aHeld')
  const flame    = vec3Attribute('color')

  // Alight from halfway to its number, as the taper comes to it; what was never one of the lanterns always is.
  const which   = held.x.add(1)
  const kindled = smoothstep(which.sub(0.5), which, heldFloat(lanterns.lit))
  const alight  = varying(kindled).mul((materialColor as unknown as Node<'vec3'>).x)
  const vessel  = step(1e-4, wick.w)
  const cloud   = held.y

  // A flame that is out is nowhere: its corners go to its wick.
  material.positionNode = mix(wick.xyz, positionLocal, max(kindled, step(1e-4, wick.w)))

  // How near the flame the line from the eye through this fragment passes, in the vessel's radius.
  const wickAt  = varying(modelWorldMatrix.mul(vec4(wick.xyz, 1)).xyz)
  const sight   = normalize(positionWorld.sub(cameraPosition))
  const toFlame = wickAt.sub(positionWorld)
  const miss    = length(toFlame.sub(sight.mul(dot(toFlame, sight)))).div(wick.w.max(1e-3))
  const body    = exp(miss.mul(miss).div(-BODY_WIDE * BODY_WIDE))
  const core    = exp(miss.mul(miss).div(-CORE_WIDE * CORE_WIDE))
  const through = mix(1, body.mul(BODY).add(core.mul(CORE))
    .add(EDGE), vessel)
  const redder = mix(vec3(1), mix(vec3(LONG_WAY.x, LONG_WAY.y, LONG_WAY.z), vec3(1), body), vessel)

  // The ice's own flaws, where it lies still: in the mesh's frame.
  const seen   = seenAt(positionLocal, quality.tier)
  const flawed = grain(seen, COLUMNS.cycles).mul(COLUMNS.deep)
    .add(grain(seen, CLOUDS.cycles).mul(CLOUDS.deep))
  const cracked = vein(seen, CRACKS.cycles, CRACKS.wide).mul(CRACKS.bright)
  const clarity = flawed.add(cracked).mul(cloud)
    .add(1)

  const glow = flame.mul(redder).mul(through.mul(clarity).mul(alight))

  // By day ice is ice: lit as a cloud is, on the side the light is.
  const sunward = dot(normalWorld, day.nodes.lightDirection).mul(0.5)
    .add(0.5)
  const daylit = mix(day.nodes.cloudShade, day.nodes.cloudLit, sunward.mul(sunward)).mul(vec3(ICE.r, ICE.g, ICE.b))
    .mul(clarity.mul(DAYLIT))
    .mul(cloud)
    .mul(mix(1, OUTSHONE, alight.min(1)))

  // And the sky in a smooth face seen edge on.
  const glance = pow(max(dot(normalWorld, sight.negate()), 0).oneMinus(), SHEEN_SHARP)
  const sheen  = mix(day.nodes.horizon, day.nodes.zenith, normalWorld.y.mul(0.5).add(0.5)).mul(glance.mul(SHEEN).mul(vessel))

  material.colorNode = glow.add(daylit).add(sheen) as Node<'vec3'>

  return material
}

// perf: one program for every small light. A fragment: a square root, two
// exponentials, three noises (two on a phone's far ones, faded) and a
// power; a vertex: one matrix product more. Nothing a step but the
// material's own colour.
