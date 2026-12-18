// src/world/features/terrain/wet.ts
import { fwidth, materialRoughness, max, mix, mx_noise_float, positionWorld, smoothstep, vec2, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import type { DaylightNodes } from '../../shared/daylight.ts'
import type { LitMaterial } from '../../shared/lit.ts'
import { heldFloat, vec4Attribute } from '../../shared/nodes.ts'
import type { Held } from '../../shared/nodes.ts'
import { swellNode } from '../../shared/swell.ts'
import type { Tide } from '../../shared/tide.ts'
import type { Weather } from '../../shared/weather.ts'
import type { Wind } from '../../shared/wind.ts'
import { HALF_WALL, SITE } from '../../shared/yair.ts'
import type { Yair } from '../../shared/yair.ts'


/** How high over the water the sand stays wet when the sea is level, and how much higher each unit of swell sends the wash. */
const WET   = 0.42
const SWASH = 2.6

/** What the water does to the sand: how much darker it is, and how smooth, so a low light catches it. */
const DARK  = 0.58
const GLOSS = 0.32

/**
 * What the ebb leaves: the height over high water between which the last
 * tide's mark lies, how wet the top of the strand still is against its
 * foot, where the sea has only just gone from, and how much darker sand
 * the tide has been over is than sand it never reaches.
 */
const MARK    = [ 0.18, 0.4 ] as const
const DRAINED = 0.55
const STAINED = 0.66

/**
 * How high over the sea the strand has drained as far as it will. A flat
 * the sea has left stands a hand over it for a long way: by this height the
 * bars are damp sand, and only their runnels still hold water.
 */
const DRAINS = [ 0.04, 0.5 ] as const

/**
 * Water left standing on the strand, in the hollows of the same noise the
 * puddles lie in: how much of it the foot of the strand holds and how much
 * its top, and the slope (as `aLand.y`) from which it thins and past which
 * none stands. A beach is steeper than a path, and what lies on it is a
 * sheet running back, so it is let lie on more of a slope than rain is.
 */
const SHEET  = [ 0.56, 0.92 ] as const
const SLOPED = [ 0.07, 0.16 ] as const

/**
 * Ice on a puddle (`shared/frost.ts`): how hard the frost on the land
 * round it must be for it to skin over, from the first of it to all, and
 * how much of the sky the ice no longer gives back: it is cloudy with the
 * air in it.
 */
const ICE     = [ 0.25, 0.6 ] as const
const CLOUDED = 0.7

/**
 * The runnels: below the tide's mark the hollows are not round but long,
 * lying along the shore as the ebb left them between the bars. The way the
 * bay's shore runs, the pitch of the noise along it and across it, and how
 * much of the strand's top they take against a round puddle's share.
 */
const ALONG   = [ 0.88, -0.47 ] as const
const RUNNEL  = [ 0.085, 0.4 ] as const
const RUNNELS = 0.82

/**
 * Puddles: the pitch of the noise they lie in (a few paces across), the
 * slope of the land (as `aLand.y`) from which they thin and past which
 * none stands, how much a slope shrinks them, and how much of the path
 * they cover when it is soaked and when it is drying: they shrink to the
 * deepest hollows first, and are gone a while before the land is dry.
 */
const PUDDLE = 0.32
const LEVEL  = [ 0.1, 0.3 ] as const
const SHED   = 0.9
const COVER  = [ 1.02, 0.58 ] as const

/** How much of that sheen wet sand has where no water stands on it: it is the runnels that shine. */
const SAND_FILM = 0.25

/** How much of a wet stone's sheen the land has where it is grown over: the turf and the heather break the film up. */
const TURF_FILM = 0.16

/** And where it is the bare path: trodden earth holds more of a film than turf, and less than stone. */
const PATH_FILM = 0.42

/** The shore's wet: the clock its wash keeps, and how wet the tide has left each fragment of the strand. */
export interface WetShore {

  /** The world's time, set each step. */
  time: Held<number>

  /** How wet the sea has left the land here, 0 to 1: all of it in the wash, less up the strand, nothing over the tide's mark. */
  strand: Node<'float'>
}

/**
 * Wet the foot of the land: the sand the sea has just run back off is darker
 * and has a sheen, up to a line that climbs the beach as a back of the swell
 * comes ashore and falls back as it goes (`swell.ts`, the same swell the sea
 * draws and the boat rides). Rock at the waterline is wet the same way.
 *
 * And the tide: the wash goes down the beach with it, and what it leaves
 * bare stays wet behind it, from the last high water's mark down, wettest
 * where the sea has only just gone. `strand` says how wet, for the rain's
 * own film and puddles to be laid over (`poolTheRain`).
 */
export function wetTheShore (material: LitMaterial, wind: Wind, tide: Tide): WetShore {
  const time    = { value: 0 }
  const above   = positionWorld.y.sub(tide.nodes.level)
  const swash   = swellNode(wind.direction, positionWorld.xz, heldFloat(time)).x.mul(SWASH).add(WET)
  const wash    = smoothstep(swash.sub(0.1), swash, above).oneMinus()
  const tidal   = smoothstep(MARK[0], MARK[1], positionWorld.y.sub(tide.high)).oneMinus()
  const drained = tidal.mul(mix(1, DRAINED, smoothstep(DRAINS[0], DRAINS[1], above)))

  material.dye(colour => colour.mul(mix(1, STAINED, tidal)).mul(mix(1, DARK, wash)))
  material.roughnessNode = mix(materialRoughness as unknown as Node<'float'>, GLOSS, wash)

  return { time, strand: max(wash, drained) }
}

/**
 * Let the rain at the land: it darkens and shines as the island wets
 * (`shared/lit.ts`), and on the bare path, where it is near level, the
 * water stands in puddles that give back the sky. They lie in the noise's
 * hollows and shrink into them as the land dries. Where the land is grown
 * over (all but its rock, `bare`, and the path) it shines less.
 *
 * The sea wets it the same way: where the tide has been (`strand`) the land
 * is as wet as that says whatever the weather, holds a full film, and keeps
 * a sheet of water in its hollows, more of it nearer the sea. And where
 * something holds the ebb back (`held`, the yair's pool) it lies whole.
 */
export function poolTheRain (material: LitMaterial, weather: Weather, day: DaylightNodes, onPath: Node<'float'>, bare: Node<'float'>, strand: Node<'float'>, held: Node<'float'>, frozen: Node<'float'>): Node<'float'> {
  const wet    = weather.nodes.wet
  const slope  = vec4Attribute('aLand').y
  const level  = smoothstep(LEVEL[1], LEVEL[0], slope)
  const tidal  = smoothstep(0.3, 0.5, strand)
  const along  = positionWorld.x.mul(ALONG[0]).add(positionWorld.z.mul(ALONG[1]))
  const across = positionWorld.z.mul(ALONG[0]).sub(positionWorld.x.mul(ALONG[1]))
  const hollow = mx_noise_float(mix(vec3(positionWorld.x, 0, positionWorld.z).mul(PUDDLE), vec3(along.mul(RUNNEL[0]), 0, across.mul(RUNNEL[1])), tidal)).mul(0.5)
    .add(0.5)
  const brim   = mix(COVER[0], COVER[1], wet).add(slope.mul(SHED))
  const edge   = max(fwidth(hollow), 0.012)
  const pooled = smoothstep(brim, brim.add(edge), hollow).mul(level)
    .mul(onPath)
  const shore = mix(SHEET[1], SHEET[0], strand)
  const sheet = smoothstep(shore, shore.add(edge), hollow.add(strand.mul(0.3)).mul(RUNNELS)).mul(smoothstep(SLOPED[1], SLOPED[0], slope))
    .mul(tidal)

  // Rain standing on the land freezes where the frost is hard: a skin that
  // gives back less of the sky. The sea's water on the strand is salt, and
  // runs: it does not.
  const ice = pooled.mul(smoothstep(ICE[0], ICE[1], frozen))

  // Sand the sea has drained from is damp, not shining: the film is the wash's, thinly, and the runnels'.
  material.wets(max(wet, strand), day, max(pooled.mul(ice.mul(CLOUDED).oneMinus()), sheet, held), max(mix(mix(TURF_FILM, PATH_FILM, onPath), 1, bare), smoothstep(DRAINED + 0.1, 1, strand).mul(SAND_FILM)))

  return ice
}

/**
 * The pool the yair holds: the strand within its wall that lies under the
 * hurdle's sill, once the sea has fallen below that and gone from round it.
 * 0 to 1 a fragment of land.
 */
export function heldByTheYair (yair: Yair, tide: Tide): Node<'float'> {
  const [ sx, sz ] = SITE.shore
  const off        = positionWorld.xz.sub(vec2(SITE.x, SITE.z))
  const along      = off.dot(vec2(sx, sz)).div(SITE.half - HALF_WALL)
  const out        = off.dot(vec2(-sz, sx)).div(SITE.out - HALF_WALL)
  const within     = smoothstep(1, 0.86, along.mul(along).add(out.mul(out)))
  const under      = smoothstep(yair.held + 0.015, yair.held - 0.03, positionWorld.y)

  return within.mul(under).mul(smoothstep(yair.held + 0.02, yair.held - 0.06, tide.nodes.level))
}

// perf: cheap — two sines a fragment of land for the wash, one noise for
// the puddles and the strand's sheet, two products for the yair's pool and
// one smoothstep for the ice; the land's draw call and its triangles are unchanged.
