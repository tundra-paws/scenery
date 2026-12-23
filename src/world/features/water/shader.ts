// src/world/features/water/shader.ts
import * as THREE from 'three'
import { Discard, Fn, If, abs, cameraPosition, clamp, distance, dot, exp, float, fract, fwidth, length, max, min, mix, mx_noise_float, normalize, positionWorld, pow, select, sin, smoothstep, texture, uniform, varying, vec2, vec3, vec4 } from 'three/tsl'
import { NodeMaterial } from 'three/webgpu'
import type { Node } from 'three/webgpu'

import type { CloudShadow } from '../../shared/cloud-shadow.ts'
import type { Daylight } from '../../shared/daylight.ts'
import { DRIFT, coverOn, pancakesOn, plateWhite } from '../../shared/floes.ts'
import type { Pancakes } from '../../shared/floes.ts'
import { DEEP_WATER } from '../../shared/ground.ts'
import type { HeightMap } from '../../shared/height-map.ts'
import { heldFloat, heldVec2, heldVec4 } from '../../shared/nodes.ts'
import type { Held } from '../../shared/nodes.ts'
import { developed, hazed } from '../../shared/output.ts'
import { PALETTE } from '../../shared/palette.ts'
import { TANGLE_SHADE, tangleOn, wrack } from '../../shared/shore.ts'
import { crystals, glitter } from '../../shared/snowpack.ts'
import { leadNode, swellNode } from '../../shared/swell.ts'
import type { Wash } from '../../shared/wash.ts'
import type { Weather } from '../../shared/weather.ts'
import type { Wind } from '../../shared/wind.ts'
import { RANGE } from '../../shared/tide.ts'
import type { Tide } from '../../shared/tide.ts'
import { breakersOn } from './breakers.ts'
import type { Mirror } from './mirror.ts'
import { BREAKS, FEELS, GROWS, heaveSheet, riseOf } from './sheet.ts'
import { sailShadeOn, wakeOn } from './wake.ts'
import type { WashMap } from './wash.ts'

/** Depth of water, in world units, over which the sea thins out to nothing on the sand. */
const SHALLOWS = 0.9

/** Depth down to which the sea keeps all of its pale colour, and the depth from which it is its darkest and hides whatever is under it. */
const PALE = 0.3
const DEEP = DEEP_WATER

/** How much of what is under the shallows shows when looking straight down. */
const CLEAR = 0.18

/**
 * The tangle: beds of weed on the bottom under low water (`shore.ts`),
 * dark through the shallows when the tide has gone down to them. The depth
 * of water over a bed by which it is lost to sight, how much of the sea's
 * own colour it takes, and how much it closes the water over the sand.
 */
const TANGLE = { lost: 2.1, dark: 0.85, closes: 0.75 } as const

/** And where the water over a bed is this shallow its fronds lie on the surface, and take this much of the mirror from it. */
const AWASH = { under: 0.85, dulls: 0.88 } as const

/** How much of the world the surface gives back at most, how far its ripples shake the picture in it, and how much less a gust leaves of it. */
const MIRROR = 1
const WOBBLE = 0.25
const BREAK  = 0.3

/**
 * How much more the swell tilts the light than it tilts the sheet: its
 * backs are long and low, and a picture of them wants the face of each one
 * to show as a band of the sky's light and the next as the land's dark.
 */
const TILT = 2.6

/** Depth the foam on the waterline reaches out to when the swell is level. */
const RIM = 0.18

/**
 * The surf behind the rim, where the swell stands up and breaks: its lines
 * per unit of depth, how fast they run in (one every few seconds, and one
 * breaking at the tenth second, when the postcards are taken), the depth
 * they first break at, and how much of the foam a broken line leaves behind.
 */
const SURF_DENSITY = 5.5
const SURF_SPEED   = 2.4
const SURF_START   = 1.8
const SURF_TRAIL   = 0.45

/**
 * Round what stands in the sea: how far its foam reaches, and the rings
 * that run out from it, their lines per unit and how far they carry.
 */
const LAP        = 0.45
const HULL_LAP   = 0.22
const RING       = 3.2
const RING_SPEED = 1.5
const RING_REACH = 2.4

/**
 * How far upwind to feel for the bottom, to tell a shore the wind blows onto
 * from one it blows off, and the drop in depth over that reach that makes a
 * shore fully one or the other.
 */
const FETCH  = 3
const SHELVE = 0.35

/** How much darker a gust ruffles the water, and how much of its light the sea loses under a cloud. */
const RUFFLE = 0.13
const GLOOM  = 0.5

/** The boat on the water: how much of the sea's own colour its shadow takes, how much of that its sail's does, how far from her either is looked for, and how long the calm it leaves in its lee is. */
const SHADE      = 0.45
const SAIL_SHADE = 0.85
const ABOUT_BOAT = 34

/**
 * The road a lamp lays on the water: how bright it is at the lamp's full
 * light, how far from under the lamp it has gone to half, and how wide the
 * column is under the lamp and how much wider for each unit nearer.
 */
const LAMP_GAIN   = 2
const LAMP_HALF   = 11
const LAMP_WIDE   = float(0.45)
const LAMP_SPREAD = 0.05

/** How rough the water is to the lamp: the higher, the less far from the one place the level sea would give it back the road reaches. */
const LAMP_TILT = 90

/** How finely the ripples break the road across, in radians of their pattern a unit along it. */
const LAMP_DASH = 4.6
const LEE       = 16

/**
 * Rain on the sea: how much of a gust's roughness it gives the water
 * under a shower, the pitch and pace of the pocks it pricks in it (rings a
 * hand across, each a moment), and how much of the foam's white they are.
 */
const PELT       = 0.85
const POCK       = 2.6
const POCK_PACE  = 7
const POCK_WHITE = 0.5

/**
 * The pack (`shared/floes.ts`): how much of the ripples the slush stills, how
 * much of the mirror it dulls, how far it greys the sea's own colour and how
 * grey that is, and how much of the surf it smothers: ice lies on a swell
 * and takes the break out of it. And how far from her hull the boat has
 * pushed the plates off.
 */
const STILLED = 0.8
const DULLED  = 0.82
const SLUSH   = 0.8
const GREY    = 0.46
const SMOTHER = 0.65
const SHOVED  = [ 0.15, 0.7 ] as const

/** The lamp's light on the plates round under it: how bright at its foot, and how far out it has gone to half. */
const POOLED    = 0.7
const POOL_HALF = 9

/**
 * The sun on the plates: how much of its light a face of them square to it
 * takes, against the sky's on a level one. A low sun lights the rims turned
 * to it and leaves their far faces and the flooded middles to the sky.
 */
const SUNLIT = 1.5

/** What the sea is made from: the air over it, what stands in it, the land under it, and its own mirror and clock. */
export interface SeaOptions {
  wind:    Wind
  clouds:  CloudShadow
  day:     Daylight
  wash:    Wash
  weather: Weather

  /** How far the sea now stands under the level the land's heights were measured from. */
  tide: Tide

  /** The land's height over the water, on the terrain's own grid. */
  ground: HeightMap

  /** How far each point of the sea is from the nearest thing standing in it. */
  standing: WashMap
  mirror:   Mirror

  /** The world's time, set each step. */
  time: Held<number>
}

/** What the foam is worked out from: the place, the still water's depth there and the depth with the swell on it, how fast that changes a pixel, the place in the boat's frame, the gust, the swell's height and the ripples' sum. */
interface Sea {
  at:    Node<'vec2'>
  still: Node<'float'>
  depth: Node<'float'>
  pixel: Node<'float'>
  local: Node<'vec2'>
  gust:  Node<'float'>
  swell: Node<'float'>
  chop:  Node<'float'>
}

/** A reversed `smoothstep`: 1 under `from`, 0 over `to`. */
function fade (from: number | Node<'float'>, to: number | Node<'float'>, value: Node<'float'>): Node<'float'> {
  return smoothstep(from, to, value).oneMinus()
}

/**
 * The sea's surface, as one node material: its colour by depth, the ripples
 * and the swell that tilt it, the world it gives back, the foam on every
 * shore and round everything that stands in it, and the haze far out.
 */
export function createSeaMaterial ({ wind, clouds, day, wash, weather, tide, ground, standing, mirror, time }: SeaOptions): NodeMaterial {
  const [ windX, windZ ] = wind.direction
  const lee              = vec2(windX, windZ)
  const now              = heldFloat(time)
  const boat             = heldVec4(wash.uniforms.uBoat)
  const hullSize         = heldVec2(wash.uniforms.uBoatHull)
  const boatShade        = heldVec2(wash.uniforms.uBoatShade)
  const trail            = [ heldVec4(wash.uniforms.uBoatWake[0]), heldVec4(wash.uniforms.uBoatWake[1]) ] as const
  const sailShade        = [ heldVec4(wash.uniforms.uSailShade[0]), heldVec4(wash.uniforms.uSailShade[1]) ] as const
  const lamp             = heldVec4(wash.uniforms.uLamp)
  const amber            = uniform(new THREE.Color(PALETTE.lamp)) as unknown as Node<'vec3'>
  const deep             = uniform(new THREE.Color(PALETTE.waterDeep)) as unknown as Node<'vec3'>
  const shallow          = uniform(new THREE.Color(PALETTE.waterShallow)) as unknown as Node<'vec3'>
  const white            = uniform(new THREE.Color(PALETTE.foam)) as unknown as Node<'vec3'>
  const weed             = wrack().mul(TANGLE_SHADE)
  const mirrorAt         = varying(uniform(mirror.matrix).mul(vec4(positionWorld, 1)))
  const { nodes }        = day

  /** How deep the water is at a place, as the tide now stands: the map is on the terrain's own grid, so zero is where the mesh breaks the surface. */
  const ebb     = tide.nodes.ebb
  const depthAt = (place: Node<'vec2'>): Node<'float'> => texture(ground.texture, place.mul(ground.scale).add(0.5), float(0)).r.negate()
    .sub(ebb)

  /** How far a place is from the nearest thing standing in the water (`wash.ts`), between what the map says of high water and of low. */
  const ebbed   = ebb.div(RANGE)
  const between = (said: Node<'vec4'>): Node<'float'> => mix(said.r, said.g, ebbed)
  const standAt = (place: Node<'vec2'>): Node<'float'> => between(texture(standing.texture, place.mul(standing.scale).add(0.5), float(0)))

  /** Distance from the boat's waterline, in world units, negative inside it, with the point in the boat's own frame (x to the bow). */
  const hullDistance = (local: Node<'vec2'>): Node<'float'> => {
    const q = local.div(hullSize)
    const e = length(q)

    return e.sub(1).mul(e)
      .div(max(length(q.div(hullSize)), 1e-3))
  }

  /** A step along the ground, as the boat's own frame sees it. */
  const inBoat = (step: Node<'vec2'>): Node<'vec2'> => vec2(dot(step, boat.zw), dot(step, vec2(boat.w.negate(), boat.z)))

  /**
   * The white on the sea at a place: along every shore, in the surf behind
   * it, and round whatever stands in the water. Called from inside the
   * surface's own function, where its branches belong.
   */
  const foamOn = ({ at, still, depth, pixel, local, gust, swell, chop }: Sea): Node<'float'> => {
    // Which shore this is. Where the bottom is deeper upwind, the wind is
    // bringing the sea in; where it is shallower, the land is in the way and
    // the water lies in its lee. Looked up only near the land.
    const upwind = depth.toVar()

    If(depth.lessThan(SURF_START * 1.5), () => {
      upwind.assign(depthAt(at.sub(lee.mul(FETCH))))
    })

    const windward = clamp(upwind.sub(depth).div(SHELVE)
      .mul(0.5)
      .add(0.5), 0, 1)

    // Foam where it runs out, reaching further and whiter where the swell is
    // up or a gust is behind it, further still on the windward shore, and all
    // but gone in the lee. Never thinner than a pixel or so, so from a distance
    // the island still has a drawn shoreline all the way round.
    const rise  = chop.mul(0.25)
      .add(gust.sub(0.5).mul(0.5))
      .add(swell.mul(1.6))
    const reach = rise.mul(0.6).add(1)
      .mul(RIM)
      .mul(mix(0.6, 1.5, windward))
      .add(pixel.mul(1.5))
    const rim   = fade(reach.mul(0.5), reach, depth).mul(clamp(rise.mul(0.5).add(0.65), 0, 1))

    // The surf: the swell stands up over the shelf and breaks, a line of
    // white with a sharp shoreward edge that runs in over the shallows and
    // leaves its foam spread behind it, two or three at a time on the shore
    // the wind blows onto and one, thin, in the lee. Where a pixel spans more
    // than the gap between two lines there is nothing to draw but moire, so
    // it fades out with distance.
    const surge   = fract(depth.mul(SURF_DENSITY).add(now.mul(SURF_SPEED))
      .add(swell.mul(2.5))
      .add(rise)
      .div(6.2832))
    const breaker = smoothstep(0, 0.04, surge).mul(fade(0.04, SURF_TRAIL, surge))
    const surf    = breaker
      .mul(smoothstep(SURF_START, SURF_START * 0.45, depth))
      .mul(smoothstep(RIM * 0.5, RIM * 2, depth))
      .mul(fade(0.4, 1.6, pixel.mul(SURF_DENSITY)))

    const broken = breakersOn({ at, still, lead: leadNode(wind.direction, at, now), gust, windward })
    const foam   = max(max(rim, broken), surf.mul(mix(0.3, 0.9, windward))).toVar()

    // What stands in the sea breaks it: a stone, the dyke's foot, the boat.
    // The map holds how far each point is from the nearest thing standing in
    // the water; the boat is worked out here, since it moves. Foam laps the
    // side the sea comes from, and rings run out from them all. The side the
    // sea comes onto is the side where a step upwind leads away from the
    // thing: the boat's own frame turns the wind with it.
    const washed = between(texture(standing.texture, at.mul(standing.scale).add(0.5)))
    const hull   = hullDistance(local)
    const stand  = min(washed, hull)
    const edge   = fwidth(stand)

    If(stand.lessThan(RING_REACH), () => {
      const drift   = lee.mul(0.6)
      const further = min(standAt(at.sub(drift)), hullDistance(local.sub(inBoat(drift))))
      const onto    = clamp(further.sub(stand).mul(1.2)
        .add(0.5), 0, 1)
      const lap     = select(hull.lessThan(washed), float(HULL_LAP), float(LAP)).mul(rise.mul(0.7).add(1))
        .mul(mix(0.5, 1.4, onto))
        .add(edge.mul(1.5))
      const ring    = smoothstep(0.88, 1, sin(stand.mul(RING).sub(now.mul(RING_SPEED))
        .add(rise)))
        .mul(fade(lap, RING_REACH, stand))
        .mul(fade(0.4, 1.4, edge.mul(RING)))

      foam.assign(max(foam, max(fade(lap.mul(0.35), lap, stand).mul(clamp(rise.mul(0.5).add(0.7), 0, 1)), ring.mul(mix(0.08, 0.35, onto)))))
    })

    return foam
  }

  /**
   * A lamp that is lit over the water lays its own road on it, from under
   * the lamp toward whoever looks: a narrow column, wider as it comes
   * nearer, that the ripples break into pieces across it. `chop` is the
   * ripples' own pattern, so the pieces move with them.
   */
  const roadOn = (chop: Node<'float'>, view: Node<'vec3'>): Node<'vec3'> => {
    const lampWay = lamp.xz.sub(cameraPosition.xz)
    const lampFar = length(lampWay)
    const offset  = positionWorld.xz.sub(cameraPosition.xz)
    const outward = offset.dot(lampWay).div(lampFar)
    const abeam   = abs(offset.x.mul(lampWay.y).sub(offset.y.mul(lampWay.x))
      .div(lampFar))
    const short  = lampFar.sub(outward)
    const column = fade(0, LAMP_WIDE.mul(short.mul(LAMP_SPREAD).add(1)), abeam)
      .mul(smoothstep(-0.5, 1.5, short))
      .mul(smoothstep(0, 4, outward))
    const ripple = outward.mul(LAMP_DASH).add(chop.mul(1.4))
      .add(sin(abeam.mul(4.1).add(now.mul(0.9))).mul(1.2))
      .add(sin(outward.mul(1.3).sub(now.mul(0.6))).mul(1.6))
      .sub(now.mul(1.7))
    const broken = mix(smoothstep(-0.15, 0.85, sin(ripple)), 0.42, smoothstep(0.6, 2.2, fwidth(ripple)))

    // Only where a ripple need not tilt far to show it: the water level
    // would give the lamp back at one place, and the road spreads from there.
    const tilted = exp(normalize(normalize(lamp.xyz.sub(positionWorld)).add(view)).y
      .oneMinus()
      .mul(-LAMP_TILT))

    return amber.mul(lamp.w.mul(LAMP_GAIN))
      .mul(column)
      .mul(broken)
      .mul(tilted)
      .div(short.div(LAMP_HALF).add(1))
  }

  /**
   * Where the sheet is drawn it may stand over the true surface (held up
   * where the sea might run up the land, or flat far off): over the shelf
   * the place looked at is followed down the line of sight to the height the
   * sea stands at there, once, which is near enough for so gentle a surface.
   * The place, and the still water's depth there.
   */
  type FollowDownReturnType = { at: Node<'vec2'>, still: Node<'float'> }

  const followDown = (): FollowDownReturnType => {
    const at    = positionWorld.xz.toVar()
    const still = depthAt(at).toVar()

    If(still.lessThan(FEELS), () => {
      const ray   = normalize(positionWorld.sub(cameraPosition))
      const over  = positionWorld.y.sub(tide.nodes.level)
      const above = over.sub(riseOf(swellNode(wind.direction, at, now).x, still))
      const along = clamp(above.div(max(ray.y.negate(), 0.04)), -3, 6)
      const half  = at.add(ray.xz.mul(along.mul(0.5)))

      // Halfway there the land may already stand over the line: then the
      // line meets the land first, and there is no water to see here.
      const blocked = depthAt(half).negate()
        .greaterThan(over.sub(above.mul(0.5)))

      at.assign(at.add(ray.xz.mul(along)))
      still.assign(select(blocked, float(-1), depthAt(at)))
    })

    return { at, still }
  }

  /** The pack (`shared/floes.ts`) at a place, drifting before the wind, packed by the sea's depth there at high water. */
  const packAt = (at: Node<'vec2'>, still: Node<'float'>): Pancakes => {
    const drifted = at.sub(lee.mul(now.mul(DRIFT)))

    return pancakesOn(drifted, coverOn(drifted, at, still.add(ebb)))
  }

  /**
   * Under a cloud, or in the boat's shadow or her sail's, the sea is
   * duller: its own colour is light that went into it and came back out.
   * Her wake, and the lane she has pushed through the ice, are looked for
   * with the sail's shadow, only near her.
   */
  type AboutBoatReturnType = { shaded: Node<'float'>, wake: Node<'float'>, lane: Node<'float'> }

  const aboutBoat = (at: Node<'vec2'>, local: Node<'vec2'>, chop: Node<'float'>): AboutBoatReturnType => {
    const shaded = fade(-0.3, 0.4, hullDistance(local.sub(boatShade))).toVar()
    const wake   = float(0).toVar()
    const lane   = float(0).toVar()

    If(length(local).lessThan(ABOUT_BOAT), () => {
      const astern = wakeOn({ at, boat, hull: hullSize, trail, now, chop })

      shaded.assign(max(shaded, sailShadeOn(local, sailShade).mul(SAIL_SHADE)))
      wake.assign(astern.white)
      lane.assign(max(astern.lane, fade(SHOVED[0], SHOVED[1], hullDistance(local))))
    })

    return { shaded, wake, lane }
  }

  /** The plates on the open sea's colour, lit by the sun on their rims' faces (`pack.tilt`) and by the sky, and shaded with the sea, and by the lamp when it is lit, except where she has shoved them aside; and the snow that lies on them, which throws the sun back as the land's does (`frosted`, of the sun's light): the colour, and how much of it is ice. */
  type IcedOverReturnType = { colour: Node<'vec3'>, plate: Node<'float'> }

  const icedOver = (open: Node<'vec3'>, pack: Pancakes, lane: Node<'float'>, shade: Node<'float'>, sunny: Node<'float'>, frosted: Node<'float'>): IcedOverReturnType => {
    const plate = pack.plate.mul(lane.oneMinus())
    const lit   = amber.mul(lamp.w.mul(POOLED)).div(length(lamp.xz.sub(positionWorld.xz)).div(POOL_HALF)
      .pow(2)
      .add(1))
    const face = normalize(vec3(pack.tilt.x, 1, pack.tilt.y))
    const sun  = max(dot(face, nodes.lightDirection), 0).mul(SUNLIT)
      .mul(sunny)
    const ice   = white.mul(plateWhite(pack)).mul(nodes.seaTint.mul(shade).add(lit)
      .add(nodes.seaGlint.mul(sun.add(frosted))))

    return { colour: mix(open, ice, plate), plate }
  }

  const surface = Fn(() => {
    const { at, still } = followDown()
    const pack          = packAt(at, still)

    // Four travelling sines stand in for a normal map: cheap, endless, and a
    // pure function of position and time. All four run before the wind, two
    // straight down it and two off to either side, so the sea has a grain and
    // the grain has a direction.
    const run   = vec2(dot(at, lee), dot(at, vec2(-windZ, windX)))
    const along = sin(run.x.mul(0.35).sub(now.mul(0.9))).add(sin(run.x.mul(0.98).add(run.y.mul(0.21))
      .mul(0.43)
      .sub(now.mul(1.1))))
    const aside = sin(run.x.mul(0.82).add(run.y.mul(0.57))
      .mul(0.27)
      .sub(now.mul(0.7))).sub(sin(run.x.mul(0.87).sub(run.y.mul(0.5))
      .mul(0.21)
      .sub(now.mul(0.5))))

    // The gusts the grass bends to cross the water too, as patches where it
    // is ruffled. A patch narrower than a pixel is only shimmer, so far off
    // they even out to the average.
    const blown = wind.nodes.gust(at)
    const even  = mix(blown, 0.5, smoothstep(0.08, 0.4, fwidth(blown)))

    // The boat, in its own frame, and the calm it makes downwind of itself:
    // a slick the length of a few boats where the gusts do not reach.
    const local = inBoat(at.sub(boat.xy))
    const slick = fade(hullSize.y, hullSize.y.mul(3), abs(local.y))
      .mul(smoothstep(hullSize.x.mul(0.5), hullSize.x.negate(), local.x))
      .mul(fade(LEE * 0.4, LEE, local.x.negate()))
    const pelted = weather.nodes.rainOn(at)
    const gust   = max(even.mul(slick.mul(-0.8).add(1)), pelted.mul(PELT))

    // How much water lies over the land here: the still water's depth and
    // the swell's height over it, grown over the shelf and run up the beach
    // (`sheet.ts`). Where that leaves none, the sand is dry and nothing is
    // drawn.
    const swell = swellNode(wind.direction, at, now)
    const depth = still.add(riseOf(swell.x, still))
    const pixel = fwidth(depth)

    Discard(depth.lessThan(0))

    // Far away a ripple is smaller than a pixel and turns into a moire of the
    // sampling grid, so the waves flatten out with distance.
    const calm = gust.mul(0.04).add(0.03)
      .div(distance(cameraPosition, positionWorld).mul(0.012)
        .add(1))
      .mul(slick.mul(-0.6).add(1))
      .mul(pack.slush.mul(-STILLED).add(1))

    // Under the ripples, the swell: long low backs that tilt the whole
    // picture in the water one way and then the other as they pass. It
    // stands up and is spent in the shallows, and far off it is finer than a
    // pixel and lies flat.
    const slope = swell.yz.mul(TILT).mul(smoothstep(BREAKS * 0.15, BREAKS, still))
      .mul(mix(GROWS, 1, smoothstep(BREAKS, FEELS, still)))
      .mul(fade(1.5, 4, length(fwidth(at))))

    const normal = normalize(vec3(
      along.mul(windX).sub(aside.mul(windZ))
        .mul(calm)
        .sub(slope.x),
      1,
      along.mul(windZ).add(aside.mul(windX))
        .mul(calm)
        .sub(slope.y),
    ))
    const view   = normalize(cameraPosition.sub(positionWorld))

    // The sea's own colour is how much of it there is to look through: pale
    // over the shelf, where the sand is close under it, and dark past the
    // drop. The hour leaves less of it as the light goes.
    const murk   = smoothstep(PALE, DEEP, depth)
    const facing = max(dot(normal, view), 0)

    // The tangle under low water, where the sea is now shallow enough to
    // show it: looked for only there.
    const tangle = float(0).toVar()

    If(depth.lessThan(TANGLE.lost), () => {
      tangle.assign(tangleOn(at, depth.add(ebb)).mul(fade(TANGLE.lost * 0.35, TANGLE.lost, depth)))
    })

    const body = mix(mix(mix(mix(shallow, deep, murk), deep, gust.mul(RUFFLE)), weed, tangle.mul(TANGLE.dark)), white.mul(GREY), pack.slush.mul(SLUSH)).mul(nodes.seaTint)

    const light                  = clouds.light(positionWorld)
    const { shaded, wake, lane } = aboutBoat(at, local, along.add(aside))
    const shade                  = mix(1 - GLOOM, 1, light).mul(shaded.mul(light).mul(-SHADE)
      .add(1))
    const dulled                  = body.mul(shade)

    // On top of that it gives back the world: the sky, the land, whatever
    // stands over it, upside down, more of it the flatter it is looked across
    // (Schlick's fresnel) and less where a gust has roughened it. The ripples
    // shake the picture, and the sun's or the moon's glint is on top.
    const mirrorUv    = mirrorAt.xy.div(mirrorAt.w).add(normal.xz.mul(WOBBLE))
    const mirrored    = texture(mirror.texture, vec2(mirrorUv.x, mirrorUv.y.oneMinus())).rgb
    const reflectance = pow(facing.oneMinus(), 3).mul(0.94)
      .add(0.06)
      .mul(MIRROR)
      .mul(gust.mul(-BREAK).add(1))
      .mul(tangle.mul(fade(AWASH.under * 0.2, AWASH.under, depth)).mul(-AWASH.dulls)
        .add(1))
      .mul(pack.slush.mul(-DULLED).add(1))
    const glint   = nodes.seaGlint.mul(pow(max(dot(normal, normalize(nodes.lightDirection.add(view))), 0), 220)).mul(0.9)
      .mul(light)
      .mul(light)

    // The plates lie level: what they throw back of the sun is by where it and the eye stand, and the clouds.
    const frosted = glitter(max(normalize(nodes.lightDirection.add(view)).y, 0), max(view.y, 0), crystals({ at: vec3(at.x, 0, at.y), pixel: length(fwidth(at)), fine: true })).mul(light)

    const { colour, plate } = icedOver(mix(dulled, mirrored, reflectance).add(glint)
      .add(roadOn(along, view)), pack, lane, shade, light.mul(shaded.mul(-SHADE).add(1)), frosted)

    // The sea has no edge of its own: it thins over the last of the sand until
    // the sand is all there is. Over a couple of pixels at least, so the edge
    // stays soft from across the bay. The other way it closes early, at half
    // its darkness: a slanting look through the shallows runs on under the
    // deep water, where the terrain has built no floor to find. What it gives
    // back it gives back over the sand too.
    const veil  = max(reflectance, min(murk.mul(2), 1))
    const alpha = mix(1 - CLEAR, 1, veil).mul(max(smoothstep(0, pixel.mul(2).add(SHALLOWS), depth), tangle.mul(TANGLE.closes).mul(smoothstep(0, pixel.mul(2).add(0.2), depth))))

    // Under a shower the sea is pocked: a ring for every drop, which near
    // to are flecks of white and far off only the roughness they leave.
    const pocks = smoothstep(0.62, 0.8, mx_noise_float(vec3(at.mul(POCK), now.mul(POCK_PACE))))
      .mul(fade(0.04, 0.25, length(fwidth(at)).mul(POCK)))
      .mul(pelted)
      .mul(POCK_WHITE)
    const foam  = max(foamOn({ at, still, depth, pixel, local, gust, swell: swell.x, chop: along.add(aside) }), max(pocks, wake)).mul(pack.slush.mul(lane.oneMinus()).mul(-SMOTHER)
      .add(1))

    // Developed like the land, then the haze by hand: the same fog as the
    // land's, but into the sky's colour in the direction looked in, so toward
    // a low sun the far sea takes the glow that is on the horizon over it and
    // the two still meet as one.
    const lit = developed(mix(colour, white.mul(nodes.seaTint), foam))

    return vec4(hazed(lit, nodes.horizon.add(nodes.skyGlow(view.negate()))), mix(alpha, 1, max(foam, plate)))
  })

  const material = new NodeMaterial()

  material.name         = 'water'
  material.fragmentNode = surface()
  material.positionNode = heaveSheet(place => {
    const depth = depthAt(place)

    return { rise: riseOf(swellNode(wind.direction, place, now).x, depth), depth }
  })
  material.transparent = true
  material.fog         = false

  return material
}

// perf: the pack's nine cells and two noises (`floes.ts`), some twenty trig calls, the breakers' three noises and four lookups
// a fragment (the land under it, the clouds over it, the mirror, what stands
// in it), with three more only over the shelf or near a stone. It covers a
// lot of screen, so keep it that small.
