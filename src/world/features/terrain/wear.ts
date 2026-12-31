// src/world/features/terrain/wear.ts
import * as THREE from 'three'
import { diffuseColor, fwidth, max, mix, normalize, positionWorld, smoothstep, texture, uniform, vec2 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { QualityTier } from 'threejs-scenes'

import { POOL, POOL_FALL, POOL_LIGHT } from '../../shared/lamplight.ts'
import type { Lanterns } from '../../shared/lanterns.ts'
import type { LitMaterial } from '../../shared/lit.ts'
import { heldFloat } from '../../shared/nodes.ts'
import { PALETTE } from '../../shared/palette.ts'
import { distanceToSpan } from '../../shared/path.ts'
import type { Path, Waypoint } from '../../shared/path.ts'


/** Texels along the longer side of the picture of the path. */
const SIDE: Record<QualityTier, number> = { mobile: 160, desktop: 256, highEnd: 384 }

/** Half the width of the bare ground, in world units, and how far that wanders along the way. */
const HALF_WIDTH = 1.35
const WANDER     = 0.28

/** Half the width of a side way: one pair of feet, now and then. */
const SPUR_HALF = 0.75

/** Half the width of a track across the open snow (`shared/tracks.ts`): one pair of feet, once or twice, single file. */
const TRACK_HALF = 0.55

/** How far from the path the picture still knows the distance, in half-widths. Past that it is plain ground. */
const REACH = 4

/**
 * Half the width of a sheep's trod, how far from one the picture's second
 * channel knows the distance (in its half-widths), and how much of the
 * grass it wears to earth: a trod is a line in the turf, not bare ground.
 */
const TROD_HALF  = 0.3
const TROD_REACH = 3
const TROD_BARE  = 0.45

/** Where the yellowed grass beside the path ends, in half-widths, and how much of the ground's own colour it takes. */
const VERGE      = 2.8
const VERGE_TINT = 0.55

/** How much of the ground's own colour the bare path replaces: not all, so the beach and the rock still show through. */
const BARE = 0.92

/** How much lighter and darker the grit in the bare earth is than the earth. */
const GRAVEL = 0.2

/** Height over the water between which grass takes over from sand: only grass has a verge to yellow. */
const TURF = [ 0.7, 2.4 ] as const

/** How far round a lantern the picture's fourth channel says which lantern it is: past the pool's edge, so the edge is never read as another's. */
const NAMED = POOL + 1.2

/** How far either side of a fragment, in world units, the picture is read for which way the way runs. */
const ALONG_READ = 0.6

/** Channels a texel: the path, the trods, a lantern's light, and which lantern. */
const CHANNELS = 4

/** The path as something the terrain's shader can look up. */
export interface PathWear {

  /** Four channels: red 255 on the middle of the path, 0 from `REACH` half-widths away; green the same for the trods; blue the light of the nearest lantern, and alpha which one it is, counted from one. */
  texture: THREE.DataTexture

  /** World position to texture coordinate: `uv = (xz - frame.xy) * frame.zw`. */
  frame: THREE.Vector4
}

/**
 * How much a fragment of the land is worn: on the bare path, and on a
 * sheep's trod; how far it is from the middle of each, in its half-widths
 * (`REACH` and `TROD_REACH` at most); and which way the way runs there, on
 * the ground, as a unit vector (either way along it: no way has a front).
 */
export interface Worn {
  onPath:     Node<'float'>
  onTrod:     Node<'float'>
  across:     Node<'float'>
  trodAcross: Node<'float'>
  along:      Node<'vec2'>
}

/** The picture being painted: its texels (`CHANNELS` each), how many, how big, and where its corner is in the world. */
interface Canvas {
  data:    Uint8Array<ArrayBuffer>
  columns: number
  rows:    number
  texel:   number
  minX:    number
  minZ:    number
}

/** How wide the bare ground is at a distance along the path: two slow waves, so no stretch is ruled. */
function halfWidthAt (along: number): number {
  return HALF_WIDTH * (1 + WANDER * (0.6 * Math.sin(along * 0.31) + 0.4 * Math.sin(along * 0.113 + 1.7)))
}

/**
 * Stamp one span of a way into the texels around it, as the nearest it comes
 * in units of its own half-width there, so a wider stretch is simply a
 * stretch whose edge lies further out.
 */
function stamp ({ data, columns, rows, texel, minX, minZ }: Canvas, from: Waypoint, to: Waypoint, half: number, [ channel, extent ] = [ 0, REACH ]): void {
  const reach = Math.ceil(extent * half / texel) + 1
  const left  = Math.max(0, Math.floor((Math.min(from.x, to.x) - minX) / texel) - reach)
  const right = Math.min(columns - 1, Math.floor((Math.max(from.x, to.x) - minX) / texel) + reach)
  const near  = Math.max(0, Math.floor((Math.min(from.z, to.z) - minZ) / texel) - reach)
  const far   = Math.min(rows - 1, Math.floor((Math.max(from.z, to.z) - minZ) / texel) + reach)

  for (let row = near; row <= far; row += 1)
    for (let column = left; column <= right; column += 1) {
      const away  = distanceToSpan(minX + (column + 0.5) * texel, minZ + (row + 0.5) * texel, from, to) / half
      const value = Math.round(255 * (1 - away / extent))
      const at    = (row * columns + column) * CHANNELS + channel

      data[at] = Math.max(data[at]!, value)
    }
}

/**
 * Stamp one lantern into the texels round it: how much of its light falls
 * on each, and which lantern it is, so the land can tell whether it is lit.
 * Where two pools meet a texel is the nearer one's.
 */
function shine ({ data, columns, rows, texel, minX, minZ }: Canvas, { x, z, order }: Lanterns['lights'][number]): void {
  const reach = Math.ceil(NAMED / texel) + 1
  const mx    = Math.floor((x - minX) / texel)
  const mz    = Math.floor((z - minZ) / texel)

  // Never the picture's outermost texels: past its edge the land reads those, and would be lit for ever.
  for (let row = Math.max(1, mz - reach); row <= Math.min(rows - 2, mz + reach); row += 1)
    for (let column = Math.max(1, mx - reach); column <= Math.min(columns - 2, mx + reach); column += 1) {
      const away  = Math.hypot(minX + (column + 0.5) * texel - x, minZ + (row + 0.5) * texel - z)
      const value = Math.round(255 * Math.max(0, 1 - away / POOL) ** POOL_FALL)
      const at    = (row * columns + column) * CHANNELS

      if (away <= NAMED && value >= data[at + 2]!) {
        data[at + 2] = value
        data[at + 3] = order + 1
      }
    }
}

/**
 * Paint distance from the path into a picture of the ground it crosses, and
 * from the side ways that leave it, which are narrower.
 *
 * The picture covers the bounds of all of them and a margin; everything
 * outside reads as its edge, which is zero. The sheep's trods go in its
 * second channel, as far as it reaches: it is not made bigger for them, so
 * the path keeps its texels, and a trod off its edge is not worn. The
 * lanterns beside the path go in its third and fourth (`shine`). The
 * tracks across the open snow go in with the ways, narrower than any.
 */
export function createPathWear (path: Path, tier: QualityTier, spurs: readonly (readonly Waypoint[])[] = [], trods: readonly (readonly Waypoint[])[] = [], lights: Lanterns['lights'] = [], tracks: readonly (readonly Waypoint[])[] = []): PathWear {
  const { points } = path
  const all        = [ ...points, ...spurs.flat(), ...tracks.flat() ]
  const pad        = REACH * HALF_WIDTH * (1 + WANDER) + 2
  const minX       = Math.min(...all.map(point => point.x)) - pad
  const minZ       = Math.min(...all.map(point => point.z)) - pad
  const spanX      = Math.max(...all.map(point => point.x)) + pad - minX
  const spanZ      = Math.max(...all.map(point => point.z)) + pad - minZ
  const texel      = Math.max(spanX, spanZ) / SIDE[tier]
  const columns    = Math.ceil(spanX / texel)
  const rows       = Math.ceil(spanZ / texel)
  const canvas     = { data: new Uint8Array(columns * rows * CHANNELS), columns, rows, texel, minX, minZ }

  for (let index = 1; index < points.length; index += 1)
    stamp(canvas, points[index - 1]!, points[index]!, halfWidthAt(index * path.spacing))

  for (const spur of spurs)
    for (let index = 1; index < spur.length; index += 1)
      stamp(canvas, spur[index - 1]!, spur[index]!, SPUR_HALF)

  for (const track of tracks)
    for (let index = 1; index < track.length; index += 1)
      stamp(canvas, track[index - 1]!, track[index]!, TRACK_HALF)

  for (const trod of trods)
    for (let index = 1; index < trod.length; index += 1)
      stamp(canvas, trod[index - 1]!, trod[index]!, TROD_HALF, [ 1, TROD_REACH ])

  // Those on the land: a lantern on the pier's deck lights no ground, and stands past the picture's edge.
  for (const light of lights.filter(each => each.way !== 'pier'))
    shine(canvas, light)

  const texture = new THREE.DataTexture(canvas.data, columns, rows, THREE.RGBAFormat, THREE.UnsignedByteType)

  texture.name        = 'path-wear'
  texture.magFilter   = THREE.LinearFilter
  texture.minFilter   = THREE.LinearFilter
  texture.needsUpdate = true

  return { texture, frame: new THREE.Vector4(minX, minZ, 1 / (columns * texel), 1 / (rows * texel)) }
}

/**
 * Let a ground material show the path: bare earth down its middle, gritty
 * with the land's own grain (`grit`), yellowed grass beside it, and the
 * sheep's trods fainter than either. Says back how much a fragment is on
 * the bare path, where the rain stands in puddles (`wet.ts`), and on a
 * trod, which the flock keeps open through a fall of snow.
 *
 * The picture holds distance from the path, not the path, so the edge is
 * found between texels the way a distance-field font's is and stays clean
 * however coarse the terrain's own grid is on this tier.
 */
export function wearPath (material: LitMaterial, wear: PathWear, grit: Node<'float'>, lanterns?: Lanterns): Worn {
  const frame = uniform(wear.frame)
  const uv    = positionWorld.xz.sub(frame.xy).mul(frame.zw)
  const worn  = texture(wear.texture, uv)
  const bare  = uniform(new THREE.Color(PALETTE.path)).mul(grit.mul(GRAVEL).add(1))
  const verge = uniform(new THREE.Color(PALETTE.grassDry))
  const turf  = smoothstep(TURF[0], TURF[1], positionWorld.y)

  const pathAway = worn.r.oneMinus().mul(REACH)
  const pathEdge = max(fwidth(pathAway), 0.05)
  const trodAway = worn.g.oneMinus().mul(TROD_REACH)
  const trodEdge = max(fwidth(trodAway), 0.08)
  const onPath   = smoothstep(pathEdge.oneMinus(), pathEdge.add(1), pathAway).oneMinus()
  const onTrod   = smoothstep(trodEdge.oneMinus(), trodEdge.add(1), trodAway).oneMinus()

  material.dye(colour => {
    const verged = mix(colour, verge, smoothstep(1, VERGE, pathAway).oneMinus()
      .mul(turf)
      .mul(VERGE_TINT))
    const walked = mix(verged, bare, onPath.mul(BARE))

    return mix(walked, bare, onTrod.mul(turf).mul(TROD_BARE))
  })

  // The lanterns' light, on whatever the land is there: snow takes all of
  // it, bare earth little. A pool comes up as its lantern is lit, the
  // lantern being the one whose number the count has reached.
  if (lanterns) {
    const warm  = uniform(POOL_LIGHT) as unknown as Node<'vec3'>
    const which = worn.a.mul(255)
    const lit   = smoothstep(which.sub(0.5), which, heldFloat(lanterns.lit)).mul(smoothstep(0.5, 1, which))

    material.emissiveNode = warm.mul(diffuseColor.rgb.add(0.2))
      .mul(worn.b)
      .mul(lit)
      .mul(heldFloat(lanterns.glow))
  }

  // Which way the way runs: square to the way its distance grows, read a
  // stride either side, which a fragment's own derivatives would not say
  // across a texel's flat.
  const stride = frame.zw.mul(ALONG_READ)
  const rise   = vec2(
    texture(wear.texture, uv.add(vec2(stride.x, 0))).r.sub(texture(wear.texture, uv.sub(vec2(stride.x, 0))).r),
    texture(wear.texture, uv.add(vec2(0, stride.y))).r.sub(texture(wear.texture, uv.sub(vec2(0, stride.y))).r),
  )
  const along  = normalize(vec2(rise.y.negate(), rise.x).add(vec2(1e-4, 0)))

  return { onPath, onTrod, across: pathAway, trodAcross: trodAway, along }
}

// perf: cheap — one four-channel texture of at most 160, 256 or 384 texels a
// side (0.1 MB to 0.6 MB), painted once from the path's hundred-odd spans, the
// trods' few hundred and a disc a lantern, and one lookup a fragment of the
// terrain. Nothing per frame.
