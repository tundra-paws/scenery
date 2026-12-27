// src/world/shared/plumage.ts
import { abs, atan, floor, fract, length, mix, normalFlat, normalViewGeometry, positionGeometry, smoothstep, step, varying, vec2, vec3 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { QualityTier } from 'threejs-scenes'

import { createLitMaterial } from './lit.ts'
import type { LitMaterial } from './lit.ts'
import { vec4Attribute } from './nodes.ts'
import { ink, kept, seenAt } from './surface.ts'

/** The share of a low sun behind a bird that comes through its wings: a white one glows. */
const THIN = 0.85

/** How wide the edge of a dark tip is, as a share of the lump's length, and how much further in it reaches along a wing's leading edge than its trailing one. */
const SOFT  = 0.05
const WEDGE = 0.1

/** Where an underside begins, round a body from 1 on its back to -1 under it: a soft line low on its flank. */
const FLANK = [ -0.05, -0.5 ] as const

/** A body's mantle, along it: where the white before it ends, and where the white behind it begins and is whole. */
const MANTLE = [ 0.14, 0.26, 0.56, 0.7 ] as const

/** A wing's trailing edge, across its chord from 1 at its leading edge to -1: where the white along it begins and is whole, and where its flight feathers leave its coverts. */
const TRAILS = [ -0.5, -0.72 ] as const
const FLIGHT = [ 0.3, 0.05 ] as const

/**
 * Feathers. The quills of a wing, so many from shoulder to tip, and how far
 * each leans out along it from its root to its end; the scales of a back,
 * so many rows along a lump and so many round it; how wide the dark between
 * two feathers is; how much of its colour a feather loses there; and how
 * much of the rock's grey shows on the middle of one, which is all that
 * tells a black feather from the next.
 */
const QUILLS = { count: 15, lean: 1.6, gap: 0.2 } as const
const SCALES = { rows: 8, round: 7, rim: 0.16 } as const
const SHADE  = 0.32
const GLOSS  = 0.05

/** An eye: how far along a head and how far up its side, and half its size each way. */
const EYE = { along: 0.5, up: 0.32, long: 0.06, tall: 0.26 } as const

/** What a feather material is told of the world: what any lit material is, and the tier it is drawn on. */
type Air = Parameters<typeof createLitMaterial>[0] & { quality: { tier: QualityTier }}

/**
 * Where a vertex lies on its lump, the same whatever the lump is unfolded
 * into: ahead and up round it, 1 on its leading side and on its back, and
 * how far along it as a body. Read off the lump as it was cut
 * (`createBirdGeometry`), whose four sides lie on its axes.
 */
function layOf (): Node<'vec3'> {
  const girth = abs(positionGeometry.x).add(abs(positionGeometry.y))
    .max(1e-4)

  return varying(vec3(positionGeometry.xy.div(girth), positionGeometry.z.mul(0.5).add(0.5)), 'vLay') as unknown as Node<'vec3'>
}

/**
 * The material every bird is drawn in: gulls and fulmars, gannets, scarfs,
 * eiders, the heron, the geese and the waders. One program.
 *
 * A bird is lumps (`shared/lump.ts`), and this is what makes them a bird.
 * A lump told it is a wing is unfolded into one, before it is placed: a
 * broad arm out to the wrist, a hand raked back to the tip, bent at the
 * wrist as far as it is told. A body is round and takes the light as one
 * thing; a wing is flat, and thin: a low sun comes through it. And each
 * lump wears its feathers as it is told (`Marks`): a dark tip to a wing or
 * a tail, horn for a bill, white under it, white or dark along a wing's
 * trailing edge, an eye, and the feathers themselves, quills on a wing and
 * scales on a back, until they are too fine to draw.
 *
 * Rain runs off a feather, and no snow lies on one.
 */
export function createFeathers (air: Air, name: string): LitMaterial {
  const material = createLitMaterial(air, { name, flatShading: false })
  const mould    = vec4Attribute('aMould')
  const marks    = vec4Attribute('aMarks')
  const cut      = vec4Attribute('aWing')
  const lay      = layOf()
  const spread   = mould.x
  const upper    = lay.y.mul(mould.z)
  const along    = mix(lay.z, cut.z.mul(0.5).add(0.5), spread)

  material.sheds()
  material.letThrough(spread.mul(THIN))

  // Worked out in the lump's own space, before its instance is placed.
  material.positionNode = mix(positionGeometry, cut.xyz.add(vec3(0, mould.y.mul(cut.w), 0)), spread)

  // A body is round; a wing is a flat thing, each face of it its own.
  material.normalNode = mix(normalViewGeometry, normalFlat, spread).normalize()

  const pale = ink('foam')
  const dark = ink('face')
  const grey = ink('rock')
  const horn = mix(ink('barley'), ink('rock'), 0.2)

  material.dye(plain => {
    // The feathers: quills leaning out along a wing, behind its coverts; scales in rows on a body, each row half a scale round from the last.
    const quill = along.mul(QUILLS.count).sub(lay.x.mul(QUILLS.lean))
    const flown = smoothstep(FLIGHT[0], FLIGHT[1], lay.x)
    const gaps  = smoothstep(0, QUILLS.gap, abs(fract(quill).sub(0.5)).mul(2)
      .oneMinus()).oneMinus()
      .mul(flown)
      .mul(kept(seenAt(vec3(quill, 0, 0), air.quality.tier), 1))
    const row   = along.mul(SCALES.rows)
    const round = atan(lay.y, lay.x).mul(SCALES.round / (Math.PI * 2))
      .add(floor(row).mul(0.5))
    const scale = length(vec2(fract(round).sub(0.5), fract(row)))
    const rims  = smoothstep(SCALES.rim, 0, abs(scale.sub(0.62)))
      .mul(kept(seenAt(vec3(round, row, 0), air.quality.tier), 1))
    const drawn = mix(rims, gaps, spread).mul(marks.w)

    // Its underside, by a soft line low on a body's flank, and all of a wing's.
    const under = mix(smoothstep(FLANK[0], FLANK[1], upper), step(upper, -0.001), spread).mul(marks.y)

    // The edge behind: white along it, or the flight feathers dark behind the coverts.
    // On a body it is white fore and aft of the mantle instead: a gull's breast and its tail.
    const ends  = smoothstep(MANTLE[1], MANTLE[0], along).max(smoothstep(MANTLE[2], MANTLE[3], along))
    const white = mix(ends, smoothstep(TRAILS[0], TRAILS[1], lay.x), spread).mul(marks.z.max(0))
    const dusky = flown.mul(marks.z.negate().max(0)).mul(spread)

    // The tip, from the point back, further along the leading edge; dark, or horn for a bill.
    const tipped = smoothstep(abs(marks.x).oneMinus()
      .sub(SOFT), abs(marks.x).oneMinus()
      .add(SOFT), along.add(lay.x.mul(spread).mul(WEDGE)))
      .mul(step(0.001, abs(marks.x)))
    const tip    = mix(horn, dark, step(0, marks.x))

    // The eye, on a head: a dark bead either side.
    const eye = smoothstep(1, 0.7, length(vec2(along.sub(EYE.along).div(EYE.long), lay.y.sub(EYE.up).div(EYE.tall)))).mul(mould.w)

    const feathered = mix(plain, pale, under.max(white)).mul(dusky.mul(0.45).oneMinus())
      .mul(drawn.mul(-SHADE).add(1))
      .add(grey.mul(drawn.oneMinus().mul(marks.w)
        .mul(GLOSS)))

    return mix(mix(feathered, tip, tipped), dark, eye)
  })

  return material
}

// perf: cheap — one program for every bird. A vertex is a mix of two
// places; a fragment a dozen steps, an arctangent and two fades, on things a
// few pixels across.
