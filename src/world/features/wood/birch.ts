// src/world/features/wood/birch.ts
import * as THREE from 'three'
import type { QualityTier, SeededRng } from 'threejs-scenes'
import { hash2, smoothstep } from 'threejs-scenes/primitives'

import { SPRAY_WIDE, sprayKey } from '../../shared/foliage.ts'
import { PALETTE } from '../../shared/palette.ts'
import type { Tree } from '../../shared/wood.ts'
import type { Ring, Timber } from './timber.ts'

/** Spans the trunk is drawn in, how many sides it has, and the boughs that leave it. */
const SPANS: Record<QualityTier, number>  = { mobile: 5, desktop: 9, highEnd: 10 }
const SIDES: Record<QualityTier, number>  = { mobile: 4, desktop: 5, highEnd: 6 }
const BOUGHS: Record<QualityTier, number> = { mobile: 4, desktop: 6, highEnd: 7 }

/**
 * A bough: the lengths it is drawn in, the branches that fork from it, and
 * the sprays of leaves it carries (`shared/foliage.ts`); the sprays round
 * the tree's top; and how much bigger a tier with fewer sprays draws each,
 * so a phone's crown is as full with half the cards.
 */
const REACHES: Record<QualityTier, number> = { mobile: 2, desktop: 3, highEnd: 3 }
const FORKS: Record<QualityTier, number>   = { mobile: 0, desktop: 2, highEnd: 2 }
const SPRAYS: Record<QualityTier, number>  = { mobile: 6, desktop: 9, highEnd: 11 }
const TOPS: Record<QualityTier, number>    = { mobile: 4, desktop: 8, highEnd: 9 }
const SPREAD: Record<QualityTier, number>  = { mobile: 1.32, desktop: 1, highEnd: 0.94 }

/** A birch is slender: the radius of its trunk at the foot, as a part of its height, and how much wider the root's flare is. */
export const GIRTH = 0.024

const FLARE        = 1.5

/** How far up the tree its trunk runs before it is lost in the leaves, and how far under the ground it starts. */
const TRUNK = 0.86
const SUNK  = 0.5

/** How far a trunk wanders off its line, as a part of its height: no birch in the wind grows straight. */
const CROOK = 0.045

/** How much darker than its bark a trunk is in a span, at most: no two spans quite alike. */
const WEATHERED = 0.07

/** Where up the trunk the boughs leave it, from the lowest to the highest. */
const LIMBS = [ 0.4, 0.9 ] as const

/** How far a bough reaches, as a part of the tree's height, from and to; how steeply it leaves the trunk, from and to, and how much of that it has lost by its tip, which hangs. */
const BOUGH = [ 0.2, 0.3 ] as const
const RISE  = [ 0.6, 1 ] as const
const SAG   = 0.56

/** How far a crown streams downwind of the trunk that carries it. */
const STREAM = 0.55

/** A branch that forks from a bough: how long, as a part of its bough, and how far round from it, from and to. */
const BRANCH = 0.44
const SPLAY  = [ 0.6, 1.1 ] as const

/** A spray: how long, as a part of the tree's height, from and to; how far it hangs down for how far it goes out, from and to; how far round its own twig it is turned, either way. */
const SPRAY = [ 0.115, 0.17 ] as const
const HANG  = [ 0.3, 1.25 ] as const
const TWIST = 0.9

/** How much of its leaf a spray still has, from and to, and how much of that a tree in the open has lost, and the top of any tree. */
const IN_LEAF = [ 0.62, 0.96 ] as const
const BLOWN   = 0.3
const THINNED = 0.25

/** How far up the tree the middle of its crown is; how much of the sky's light every spray is turned to, whichever way it faces; and how far down the lowest of them may look before that. */
const HEART   = 0.68
const SKYWARD = 0.55
const UNDER   = 0.25

/** The angle between one bough and the next round the trunk: the golden one, so no two stand over each other. */
const ROUND = 2.4

/**
 * The back end of the year: most of the wood has gone over to gold, the trees
 * in the open first and all but whole, the sheltered ones keeping some green.
 * How much of a crown has gone over, in a tree that grew in shelter and in
 * one that grew in the open (by how far it leans: `Tree.lean`); how much
 * more of it toward the top, which goes first; and how far over a lump
 * that has turned is, from and to.
 */
const TURNED = { lean: [ 0.1, 0.32 ], share: [ 0.7, 0.97 ], top: 0.24, gone: [ 0.65, 1 ]} as const

const BARK = new THREE.Color(PALETTE.bark)
const LEAF = new THREE.Color(PALETTE.grass)
const DRY  = new THREE.Color(PALETTE.grassDry)

/** A leaf that has turned: the barley's own gold, riper (`leaf`). */
const GOLD = new THREE.Color(PALETTE.leaf)

/** The near black of a birch's scars and of the rough bark at its foot, and the brown of its thin wood, half way to that. */
export const SCAR = new THREE.Color(PALETTE.rock).multiplyScalar(0.36)

const TWIG        = new THREE.Color(PALETTE.bark).lerp(SCAR, 0.72)

/** Module-scope scratch. */
const UP     = new THREE.Vector3(0, 1, 0)
const lean   = new THREE.Vector3()
const aside  = new THREE.Vector3()
const reach  = new THREE.Vector3()
const out    = new THREE.Vector3()
const hang   = new THREE.Vector3()
const across = new THREE.Vector3()
const facing = new THREE.Vector3()
const heart  = new THREE.Vector3()
const from   = new THREE.Vector3()
const to     = new THREE.Vector3()
const tint   = new THREE.Color()

/** What growing a tree needs beside the tree itself. */
export interface Growth {
  tier: QualityTier

  /** Where the wind goes, as a unit `[x, z]`: the way every tree leans. */
  lee: readonly [number, number]
  rng: SeededRng
}

/** What a spray is hung by: its tree, the stream it is drawn from, and how many the tree has had. */
interface Crown {
  timber: Timber
  tree:   Tree
  rng:    SeededRng
  tier:   QualityTier
  count:  number
}

/** The middle of the trunk, `part` (0 to 1) of the way from under the ground to where the leaves take it. */
function spine (tree: Tree, crook: number, phase: number, part: number, into: THREE.Vector3): THREE.Vector3 {
  const up = part * TRUNK

  // Straight at the foot and bending further the higher it goes, the way a
  // tree grows that the wind has leant on every day of its life.
  return into.set(tree.x, tree.foot - SUNK + part * (tree.height * TRUNK + SUNK), tree.z)
    .addScaledVector(lean, tree.lean * tree.height * up ** 1.7)
    .addScaledVector(aside, crook * tree.height * Math.sin(part * 4.4 + phase) * part)
}

/** A leaf green: the meadow's own two, a little deeper, no two sprays quite alike. */
function leafGreen (rng: SeededRng): THREE.Color {
  return tint.copy(LEAF).lerp(DRY, rng.range(0.3, 1))
    .offsetHSL(0, 0.05, rng.range(0.02, 0.1))
}

/**
 * The colour of a spray of leaves this late in the year: its green, or gone
 * over to gold if the turn has reached it. `part` is how far up the tree it
 * hangs. Which sprays have turned is read from where they are, not drawn
 * from the stream, so every tree is still the tree it was.
 */
function leafNow (rng: SeededRng, tree: Tree, at: THREE.Vector3, part: number): THREE.Color {
  const green = leafGreen(rng)
  const share = TURNED.share[0] + (TURNED.share[1] - TURNED.share[0]) * smoothstep(TURNED.lean[0], TURNED.lean[1], tree.lean) + TURNED.top * (part - 0.5)
  const luck  = hash2(at.x * 7.31, at.z * 7.31)

  return luck < share ? green.lerp(GOLD, TURNED.gone[0] + (TURNED.gone[1] - TURNED.gone[0]) * hash2(at.z * 3.7, at.x * 3.7)) : green
}

/**
 * Hang one spray from the wood at `root`, which is `part` of the way up its
 * tree and goes `along` there: out from the trunk and down, streaming to
 * leeward, the card turned to face out of the crown and then a little
 * round its own twig, so no two lie in one plane.
 */
function hangSpray (crown: Crown, root: THREE.Vector3, along: THREE.Vector3, part: number): void {
  const { timber, tree, rng, tier } = crown
  const long                        = tree.height * rng.range(SPRAY[0], SPRAY[1]) * SPREAD[tier] * (1.3 - part * 0.45)
  const turn                        = rng.range(-TWIST, TWIST)

  out.set(root.x - heart.x, 0, root.z - heart.z).normalize()
  hang.copy(out).multiplyScalar(rng.range(0.3, 0.9))
    .addScaledVector(lean, STREAM * 0.8)
    .addScaledVector(along, 0.45)
    .addScaledVector(UP, -rng.range(HANG[0], HANG[1]))
    .normalize()

  // Across the card: square to the way it hangs and to the way out of the crown, then turned.
  facing.copy(out).addScaledVector(UP, 0.8)
  across.crossVectors(hang, facing).normalize()
  facing.crossVectors(hang, across)
  across.multiplyScalar(Math.cos(turn)).addScaledVector(facing, Math.sin(turn))
    .normalize()

  to.copy(root).addScaledVector(hang, long)

  // How level the card lies (what snow it can hold), and the light it
  // takes: its crown's, turned up to the sky, not its own.
  const level = Math.abs(facing.crossVectors(across, hang).y)

  facing.lerpVectors(root, to, 0.5).sub(heart)
    .normalize()
  facing.setY(Math.max(facing.y, -UNDER)).addScaledVector(UP, SKYWARD)
    .normalize()

  const leaf = rng.range(IN_LEAF[0], IN_LEAF[1]) * (1 - BLOWN * smoothstep(0.12, 0.32, tree.lean)) * (1 - THINNED * part)

  timber.spray({ from: root, to, across, half: long * SPRAY_WIDE, facing, key: sprayKey(crown.count, level), leaf, flutter: rng.range(0.05, 1) }, leafNow(rng, tree, to, part))
  crown.count += 1
}

/**
 * One bough: it leaves the trunk at `foot`, `part` of the way up, bearing
 * `bear` round it, climbs, and hangs at its tip; branches fork from it, and
 * the sprays hang from all of it past its first third.
 */
function growBough (crown: Crown, foot: THREE.Vector3, thick: number, part: number, bear: number): void {
  const { timber, tree, rng, tier } = crown
  const long                        = tree.height * rng.range(BOUGH[0], BOUGH[1]) * (1.45 - part)
  const rise                        = rng.range(RISE[0], RISE[1])
  const reaches                     = REACHES[tier]
  const forks                       = FORKS[tier]
  const sprays                      = SPRAYS[tier]

  reach.set(Math.cos(bear), 0, Math.sin(bear)).addScaledVector(lean, STREAM)
    .normalize()

  /** Where the bough is, `far` (0 to 1) along it, and which way it goes there. */
  const at  = (far: number, into: THREE.Vector3): THREE.Vector3 => into.copy(foot).addScaledVector(reach, long * far)
    .addScaledVector(UP, long * rise * (far - SAG * far * far))
  const way = (far: number, into: THREE.Vector3): THREE.Vector3 => into.copy(reach).addScaledVector(UP, rise * (1 - 2 * SAG * far))
    .normalize()

  const rings: Ring[] = Array.from({ length: reaches + 1 }, (_, ring) => ({ at: at(ring / reaches, new THREE.Vector3()), radius: ring === reaches ? 0 : thick * (1 - 0.75 * ring / reaches) }))

  // Pale where it leaves the trunk, and the dark of thin wood by its tip.
  timber.limb(rings, 3, ring => tint.copy(BARK).lerp(TWIG, smoothstep(-0.2, 0.7, ring / reaches)))

  const branches = Array.from({ length: forks }, (_, fork) => {
    const far   = 0.38 + 0.34 * fork
    const round = rng.range(SPLAY[0], SPLAY[1]) * (fork % 2 === 0 ? 1 : -1)
    const start = at(far, new THREE.Vector3())
    const along = way(far, new THREE.Vector3()).applyAxisAngle(UP, round)
    const end   = start.clone().addScaledVector(along, long * BRANCH * (1 - 0.25 * fork))

    timber.limb([{ at: start, radius: thick * (1 - 0.75 * far) * 0.7 }, { at: end, radius: 0 }], 3, () => TWIG)

    return { start, end, along }
  })

  for (let spray = 0; spray < sprays; spray += 1) {
    const carrier = spray % (forks + 1)
    const far     = 0.3 + 0.7 * (spray + rng.next()) / sprays

    // The bough's own, thicker toward its tip; and its branches', turn about.
    if (carrier === 0)
      hangSpray(crown, at(far, from), way(far, reach.clone()), part)
    else {
      const branch = branches[carrier - 1]!

      hangSpray(crown, from.lerpVectors(branch.start, branch.end, 0.25 + 0.75 * rng.next()), branch.along, part)
    }
  }
}

/**
 * One downy birch, written into the timber: a pale, scarred trunk that leans
 * with the wind, boughs that climb from it and hang at their tips, and from
 * them and their branches a crown of sprays streaming to leeward, each a
 * twig and its leaves, the sky between them.
 *
 * Every draw of the stream is taken in the same order whatever the tier, as
 * far as the tier's counts allow, so a tree is the same tree on a phone with
 * fewer sides to it.
 */
export function growBirch (timber: Timber, tree: Tree, { tier, lee, rng }: Growth): void {
  const turn   = rng.range(-0.4, 0.4)
  const crook  = rng.range(0.4, 1) * CROOK * (rng.next() < 0.5 ? -1 : 1)
  const phase  = rng.range(0, Math.PI * 2)
  const girth  = tree.height * GIRTH * rng.range(0.85, 1.2)
  const spans  = SPANS[tier]
  const boughs = BOUGHS[tier]
  const radius = (part: number): number => girth * (1 - 0.8 * part)
  const crown  = { timber, tree, rng, tier, count: Math.round(hash2(tree.x, tree.z) * 900) }

  // Each tree leans its own way a little, round the one way they all lean.
  lean.set(lee[0] * Math.cos(turn) - lee[1] * Math.sin(turn), 0, lee[0] * Math.sin(turn) + lee[1] * Math.cos(turn))
  aside.set(-lean.z, 0, lean.x)

  timber.root(tree)

  const trunk: Ring[] = Array.from({ length: spans + 1 }, (_, ring) => {
    const part = ring / spans

    return { at: spine(tree, crook, phase, part, new THREE.Vector3()), radius: radius(part) * (ring === 0 ? FLARE : 1) }
  })

  // The foot of a birch is all rough, dark bark; over it the pale, which the
  // bark's own texture scars (`shared/surface.ts`).
  const spanned = Array.from({ length: spans }, () => rng.range(0, WEATHERED))

  timber.limb(trunk, SIDES[tier], ring => ring === 0 ? tint.copy(SCAR).offsetHSL(0, 0, 0.03) : tint.copy(BARK).offsetHSL(0, 0, -spanned[ring]!))

  spine(tree, crook, phase, HEART / TRUNK, heart).addScaledVector(lean, tree.height * STREAM * 0.1)

  const foot = new THREE.Vector3()

  for (let bough = 0; bough < boughs; bough += 1) {
    const part = LIMBS[0] + (LIMBS[1] - LIMBS[0]) * (bough + rng.next()) / boughs

    growBough(crown, spine(tree, crook, phase, part, foot), radius(part) * 0.6, part, bough * ROUND + rng.range(-0.5, 0.5))
  }

  // The leader: the trunk's last thin length, and the sprays round it that are the tree's top.
  const top = trunk.at(-1)!
  const tip = top.at.clone().addScaledVector(UP, tree.height * (1 - TRUNK) * 0.8)
    .addScaledVector(lean, tree.height * 0.03)

  timber.limb([ top, { at: tip, radius: 0 }], 3, () => TWIG)

  for (let spray = 0; spray < TOPS[tier]; spray += 1) {
    const bear = spray * ROUND + rng.range(-0.5, 0.5)

    from.lerpVectors(top.at, tip, rng.next())
    hangSpray(crown, from, reach.set(Math.cos(bear), rng.range(0.4, 1.6), Math.sin(bear)).normalize()
      .clone(), 1)
  }
}

// perf: cheap — a tree is its trunk (two triangles a side a span), its
// boughs (fifteen triangles each on desktop, and six for its two branches)
// and two triangles a spray: 62 sprays on desktop, 28 on a phone; some 340
// triangles a tree on desktop and 130 on a phone. Built once.
