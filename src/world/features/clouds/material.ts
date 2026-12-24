// src/world/features/clouds/material.ts
import { cameraPosition, cameraProjectionMatrix, cameraViewMatrix, cameraWorldMatrix, distance, dot, exp, float, length, max, mix, mod, mx_noise_float, normalize, positionGeometry, pow, select, smoothstep, sqrt, varying, vec3, vec4 } from 'three/tsl'
import { MeshBasicNodeMaterial } from 'three/webgpu'
import type { Node } from 'three/webgpu'

import type { DaylightNodes } from '../../shared/daylight.ts'
import { floatAttribute, vec3Attribute, vec4Attribute } from '../../shared/nodes.ts'
import { printed } from '../../shared/output.ts'
import { WEATHER_SPAN } from '../../shared/wind.ts'
import type { WindNodes } from '../../shared/wind.ts'


/** Distance from the island at which a cloud starts to dwindle, and at which it is gone. */
export const DWINDLE = [ 760, 980 ] as const

/** How fast the haze takes a cloud, per world unit. Thinner than the fog on the sea: the look is upward. */
export const HAZE = 0.0016

/** How much bigger than its puff a card is drawn, so the lumps of its outline have room. */
export const MARGIN = 1.4

/**
 * How a heavy cloud is shaded (`aHeft`, 0 to 1): how high over its base its
 * foot's darkness has gone, how dark the whole of it is and how much darker
 * the foot, and how much of that the light takes back where it falls on the
 * cloud's head. A shower is half heavy, a squall's tower all of it.
 */
const HEAD  = 190
const DULL  = 0.55
const DEEP  = 0.5
const GLEAM = 0.75

/** How dark the deep of a heavy cloud is, as a part of the sky's own deepest colour. */
const STORM = 0.5

/** How much less of the haze a heavy cloud takes: its dark comes through the air. */
const THROUGH = 0.45

/**
 * A puff's outline: how far its lumps stand out from the round, the big
 * ones and the small, and how many of each go round it.
 */
const LUMPS  = 0.2
const KNOBS  = 0.08
const LUMPY  = 1.6
const KNOBBY = 4.2

/** How hard the cauliflower turns the light on a puff's face, and how fine it is. */
const CURDS   = 0.45
const CURDLED = 1.5

/** How much a fold between the curds is shaded: the light does not get into it. */
const FOLDS = 0.1

/** How much of a ball's turn a puff's face has toward its outline. */
const LIMB = 0.95

/**
 * A cumulus's belly: how high over the floor it is cut at its shade
 * reaches, in world units, and how much of the sky's colour there is in it.
 */
const BELLY   = 26
const BELLIED = 0.55

/** How far a floor wavers up and down along a cloud's base, in world units: flat, but not ruled. */
const RAGGED = 1.6

/**
 * Light through a thin edge with the light behind it: how tight round the
 * light the look has to be, and how bright the edge goes, as a part of the
 * light's own colour.
 */
const LINING = 5
const SILVER = 1.5

/** How much darker than the sky's fill the heart of a puff's far side is: the light has been through the whole cloud to get there. */
const CORE = 0.24

/** The glow all over a cloud the light is behind: the same light, scattered through it. */
const THROUGH_LIT = 0.3

/** How far into a puff from its outline its edge is thin, as a part of its width, and how much of the air behind shows there. */
const THIN    = 0.16
const SHEERED = 0.4

/** What a puff card reads, per instance: its cloud's home and weight, its middle in its cloud with its width, and its height, floor and seed. */
interface PuffNodes {
  cloud: Node<'vec3'>
  heft:  Node<'float'>
  place: Node<'vec4'>
  body:  Node<'vec4'>
}

/** Where a card's corner is in the world, and the floor its puff is cut at. */
interface Card {
  corner: Node<'vec3'>
  floor:  Node<'float'>
}

/** What `heapOn` works out for a pixel of a card. */
interface Heap {
  inside: Node<'float'>
  floor:  Node<'float'>
  depth:  Node<'float'>
  fold:   Node<'float'>
  facing: Node<'vec3'>
}

/** Where a card's corner is in the world: a puff seen face on, from any camera (the sea's mirror's too). */
function cardCorner (wind: WindNodes, { cloud, place, body }: PuffNodes): Card {
  // The cloud rides the wind, and comes round again on the far side of the
  // weather's square.
  const home = mod(cloud.xz.add(wind.drift).add(WEATHER_SPAN / 2), WEATHER_SPAN).sub(WEATHER_SPAN / 2)

  // It is small when it does: grown from nothing out in the haze, and back
  // to nothing before it reaches the seam, so no cloud ever blinks.
  const presence = smoothstep(DWINDLE[0], DWINDLE[1], length(home)).oneMinus()
  const base     = vec3(home.x, cloud.y, home.y)
  const middle   = base.add(place.xyz.mul(presence))

  // Square to the camera, not turned to it: every card of every cloud is
  // then in a plane of the same slant, and no two can cut through each
  // other, only lie one before the next.
  const right = cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz
  const up    = cameraWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz
  const out   = right.mul(positionGeometry.x).mul(place.w)
    .add(up.mul(positionGeometry.y).mul(body.x))
    .mul(MARGIN)

  return { corner: middle.add(out.mul(presence)), floor: cloud.y.add(body.y.mul(presence)) }
}

/**
 * The heap drawn on a card: where on it this pixel is, how far in from
 * the lumpy outline, the floor it is cut at here, and its face as if it
 * were a heap, the round of it from the outline in, curdled into
 * cauliflower, turned into the world by the camera's own frame the way the
 * card was.
 */
function heapOn (seed: Node<'float'>, cut: Node<'float'>, placed: Node<'vec3'>): Heap {
  const at = varying(positionGeometry.xy).mul(MARGIN)

  // The outline: round, with lumps round it, big and small.
  const reach = mx_noise_float(vec3(at.mul(LUMPY), seed)).mul(LUMPS)
    .add(mx_noise_float(vec3(at.mul(KNOBBY), seed.add(17))).mul(KNOBS))
    .add(1)
  const flat  = at.div(reach)
  const depth = sqrt(max(dot(flat, flat).oneMinus(), 0))

  // Rounder than a ball at its edge: light scattered in a cloud does not
  // let its limb go as dark as a stone's.
  const round = normalize(vec3(flat.mul(LIMB), depth.add(1 - LIMB)))
  const grain = round.mul(CURDLED).add(seed.mul(3.1))

  // Three of the one noise and not three's vector noise, which the sky's
  // build and the sea's write out in different orders: two programs for one.
  const curd  = vec3(mx_noise_float(grain), mx_noise_float(grain.add(vec3(19.1, 0, 0))), mx_noise_float(grain.add(vec3(0, 37.3, 0))))
  const local = normalize(round.add(curd.mul(CURDS)))

  return {
    inside: reach.sub(length(at)),
    floor:  cut.add(mx_noise_float(vec3(placed.xz.mul(0.09), seed)).mul(RAGGED)),
    depth,
    fold:   smoothstep(0, 0.5, dot(curd, round).negate()).mul(FOLDS)
      .oneMinus(),
    facing: normalize(cameraWorldMatrix.mul(vec4(local, 0)).xyz),
  }
}

/**
 * A heap's colour, before the haze: two colours and the light's own
 * direction do most of it, the light's colour where the face is turned to
 * the sun or the moon and the sky's where it is turned away, the folds
 * between the curds and the belly deeper; a heavy cloud dark from its foot
 * up; and with the light behind it, a thin edge lit through.
 */
function lightOn (day: DaylightNodes, { inside, floor, depth, fold, facing }: Heap, placed: Node<'vec3'>, heft: Node<'float'>, cloudY: Node<'float'>): Node<'vec3'> {
  const turned = dot(facing, day.bodyDirection)
  const toward = smoothstep(-0.3, 0.45, turned)
  const under  = smoothstep(0.5, 0.95, facing.y.negate())
  const belly  = smoothstep(BELLY, 0, placed.y.sub(floor)).mul(BELLIED)
  const shade  = day.cloudShade.mul(smoothstep(0.1, -0.7, turned).mul(depth)
    .mul(-CORE)
    .add(1))
  const plain  = mix(mix(shade, day.cloudLit, toward), shade.mul(0.92), belly).mul(under.mul(-0.1).add(1))
    .mul(fold)

  // A heavy cloud is dark from its foot up, and the light gets into it
  // mostly at its head.
  const rise  = smoothstep(0, HEAD, placed.y.sub(cloudY))
  const gloom = heft.mul(rise.oneMinus().mul(DEEP)
    .add(DULL)).add(under.mul(heft).mul(0.15))
    .mul(toward.mul(rise.mul(0.5).add(0.5)).mul(GLEAM)
      .oneMinus())
    .min(1)

  // With the light behind it, a cloud's thin edge is lit through, silver
  // or gold, and the whole of it glows a little; least the heavy ones.
  const behind = pow(max(dot(normalize(placed.sub(cameraPosition)), day.bodyDirection), 0), LINING)
  const thin   = smoothstep(THIN, 0, inside).max(depth.oneMinus().pow(3))
  const lit    = mix(plain, day.zenith.mul(STORM), gloom).add(day.cloudLit.mul(behind.mul(thin.mul(SILVER).add(THROUGH_LIT)))
    .mul(heft.mul(-0.9).add(1)))

  // And at its edge, where the light is not behind it, a thin cloud lets
  // the air behind it through.
  return mix(lit, day.horizon, thin.mul(SHEERED).mul(behind.oneMinus())
    .mul(heft.oneMinus()))
}

/**
 * Cloud stuff, puff by puff: each a card held square to the camera, on
 * which a rounded, lumpy heap is drawn as if it had depth, lit by the hour,
 * and cut flat at its cloud's base. It drifts on the wind in the vertex
 * stage, in the colours the hour gives it.
 *
 * `aCloud` is where each puff's cloud is at home and `aHeft` how heavy it
 * is; `aPlace` the puff's middle in its cloud and its width; `aBody` its
 * height, the floor it is cut at over the base, and its seed.
 *
 * A card has four corners, where the faceted puff it replaces had eighty
 * triangles: the outline, the roundness and the cauliflower on its face are
 * worked out per pixel, so a cloud is as soft near as far, and a few hundred
 * of them cost the sky a thousand triangles. Unlit and cut out by its
 * alpha test, as the smoke's cards are: one program, in the sea's mirror
 * as in the picture.
 */
export function createCloudMaterial (wind: WindNodes, day: DaylightNodes): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial()
  const puff     = { cloud: vec3Attribute('aCloud'), heft: floatAttribute('aHeft'), place: vec4Attribute('aPlace'), body: vec4Attribute('aBody') }
  const card     = cardCorner(wind, puff)
  const placed   = varying(card.corner)
  const heft     = varying(puff.heft)
  const heap     = heapOn(varying(puff.body.z), varying(card.floor), placed)

  // Haze by hand, and printed, not developed, for the reason the sky is: a
  // far cloud has to arrive at the horizon in the horizon's exact colour.
  const far  = distance(cameraPosition, placed).mul(HAZE)
  const haze = exp(far.mul(far).negate()).oneMinus()
    .mul(heft.mul(-THROUGH).add(1))

  material.name        = 'cloud'
  material.vertexNode  = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(card.corner, 1)))
  material.colorNode   = printed(mix(lightOn(day, heap, placed, heft, varying(puff.cloud.y)), day.horizon, haze))
  material.opacityNode = select(heap.inside.lessThan(0).or(placed.y.lessThan(heap.floor)), float(0), float(1))
  material.alphaTest   = 0.5
  material.fog         = false

  return material
}

// perf: cheap in the vertex stage (four corners a puff, the drift one `mod`)
// and middling in the fragment one: three noises, a square root, a power
// and an `exp` a pixel, over the sky's share of the picture and the cards'
// overlap. Opaque and cut out, so a puff behind another costs only the test.
