// src/world/features/water/breakers.ts
import { fract, fwidth, max, mix, mx_noise_float, pow, smoothstep, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'

import { BREAKS } from './sheet.ts'

/** A turn, for the long train's phase. */
const TURN = Math.PI * 2

/**
 * Where a crest breaks: from this many times `BREAKS` deep, where it first
 * stands too steep and its top spills, in to the last of the bore, which is
 * white right across until it runs up the sand.
 */
const SPILLS = 4.5
const SPENT  = 0.25

/**
 * A breaker: the lip, a hard white line on the front of the crest a
 * moment's width, then the foam it leaves behind it, fading back toward the
 * next, laced: torn into streaks and holes by a noise this fine.
 */
const LIP  = 0.1
const LEFT = 0.6
const LACE = 0.55

/** How far along a crest one stretch of it breaks before the next lies unbroken, as a noise's pitch. */
const ALONG = 0.11

/**
 * Whitecaps: out where a gust is hardest a crest tips over in small white
 * patches, gone in a moment. How hard the gust must be, and how many of the
 * patches a crest shows.
 */
const CAPS_FROM  = 0.62
const CAPS_PITCH = 0.45

/** What the breakers are worked out from: the place, the still water's depth there, the long train's phase, the gust, and how much of the swell comes onto this shore. */
export interface Surf {
  at:       Node<'vec2'>
  still:    Node<'float'>
  lead:     Node<'float'>
  gust:     Node<'float'>
  windward: Node<'float'>
}

/**
 * The swell breaking: over the shelf each crest of the long train, grown
 * steep (`sheet.ts`), spills white from its lip and leaves a laced sheet of
 * foam behind it that runs in as a bore, in stretches along the crest that
 * are another place on every wave; and out in deep water, under the hardest
 * gusts, the odd whitecap on a crest. A crest is a quarter turn of `lead`.
 * Where a pixel spans a good part of a wave, it is the foam's average.
 */
export function breakersOn ({ at, still, lead, gust, windward }: Surf): Node<'float'> {
  const turns = lead.div(TURN).sub(0.25)
  const past  = fract(turns)
  const wave  = turns.floor()
  const blur  = smoothstep(0.15, 0.45, fwidth(turns))

  // Which stretches of this crest break, and the lace in the foam behind.
  const stretch = smoothstep(-0.35, 0.15, mx_noise_float(vec3(at.mul(ALONG), wave.mul(3.7))))
  const lace    = smoothstep(-0.2, 0.45, mx_noise_float(vec3(at.mul(LACE), wave.mul(1.9).add(past.mul(2.5)))))

  const lip    = smoothstep(0, 0.012, past).mul(smoothstep(LIP, LIP * 0.3, past))
  const behind = pow(smoothstep(1 - LEFT, 1, past), 2).mul(lace)
  const sharp  = max(lip, behind)
  const white  = mix(sharp, 0.3, blur)

  // How far in over the shelf this is: none out past where they spill, all
  // in the bore, which runs on up the sand as a sheet of lace.
  const zone = smoothstep(BREAKS * SPILLS, BREAKS * 1.2, still).mul(smoothstep(BREAKS * SPENT * 0.3, BREAKS * SPENT, still))
  const bore = smoothstep(BREAKS, BREAKS * 0.4, still).mul(lace)
    .mul(0.6)

  const surf = max(white.mul(stretch).mul(zone), bore)
    .mul(mix(0.35, 1, windward))

  // And whitecaps, out where nothing breaks: a few patches on the face of a
  // crest under a hard gust.
  const caps = smoothstep(CAPS_FROM, 0.9, gust).mul(smoothstep(0, 0.01, past))
    .mul(smoothstep(0.12, 0.03, past))
    .mul(smoothstep(0.35, 0.6, mx_noise_float(vec3(at.mul(CAPS_PITCH), wave.mul(5.3)))))
    .mul(smoothstep(BREAKS * SPILLS, BREAKS * SPILLS * 2, still))
    .mul(blur.oneMinus())

  return max(surf, caps.mul(0.9))
}

// perf: three noises and a handful of steps a fragment of the sea: the
// lace, which stretch of a crest breaks, and where a whitecap is.
