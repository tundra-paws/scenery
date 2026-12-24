// src/world/features/clouds/crown.ts
import type { SeededRng } from 'threejs-scenes'

import type { Cloud, Puff } from './layout.ts'


/** Heads a puff of the widest a cloud has is crowned with, at most; a smaller one fewer, by its share of that. */
const HEADS = 3

/** How wide a head is, as a part of the puff it stands on: from and to. */
const HEAD_SIZE = [ 0.4, 0.66 ] as const

/** How far up its puff a head's middle stands, as a part of that puff's height: from and to. */
const HEAD_RISE = [ 0.55, 1.05 ] as const

/** How far out from its puff's middle a head may stand, as a part of that puff's width. */
const HEAD_REACH = 0.5

/** Lumps along the flanks of a puff, low down, that break the line of a row of them: at most. */
const FLANKS = 2

/** A cloud this heavy or heavier is a squall's, already towers, and is not crowned. */
const TOWERING = 0.9

/**
 * The cauliflower on a cumulus: smaller heads heaped on the puffs of each
 * row, the widest puffs given the most, and lumps along the flanks low down,
 * so a cloud is a crowd of rounded heads and not a row of loaves.
 *
 * From a stream of its own and after the clouds are laid out, so the rows,
 * their places and their shadows are the sky they were: a head stands on
 * its puff, inside the ground that puff already shades (`cap`).
 */
export function crownClouds (clouds: readonly Cloud[], rng: SeededRng): Cloud[] {
  return clouds.map(cloud => {
    if ((cloud.heft ?? 0) >= TOWERING)
      return cloud

    const widest = Math.max(...cloud.puffs.map(puff => puff.scale[0]))
    const heads  = cloud.puffs.flatMap(puff => crown(puff, widest, rng))

    return { ...cloud, puffs: [ ...cloud.puffs, ...heads ]}
  })
}

/** The heads and flank lumps of one puff. */
function crown (puff: Puff, widest: number, rng: SeededRng): Puff[] {
  const [ x, y, z ]    = puff.offset
  const [ wide, high ] = puff.scale
  const share          = wide / widest
  const count          = Math.round(rng.range(0.4, HEADS) * share)
  const flanks         = rng.int(0, FLANKS)
  const lumps: Puff[]  = []
  const base           = y - high * 0.35

  for (let index = 0; index < count; index += 1) {
    const turn   = rng.range(0, Math.PI * 2)
    const out    = wide * HEAD_REACH * Math.sqrt(rng.next())
    const radius = wide * rng.range(...HEAD_SIZE)

    lumps.push({
      offset: [ x + Math.cos(turn) * out, y + high * rng.range(...HEAD_RISE), z + Math.sin(turn) * out ],
      scale:  [ radius, radius * rng.range(0.72, 0.92), radius ],
      turn:   rng.range(0, Math.PI * 2),
      cap:    true,
      floor:  base,
    })
  }

  for (let index = 0; index < flanks; index += 1) {
    const turn   = rng.range(0, Math.PI * 2)
    const radius = wide * rng.range(0.32, 0.5)

    lumps.push({
      // Its middle a little over the base and its foot cut at the cloud's own
      // floor, so a cloud's base stays one level.
      offset: [ x + Math.cos(turn) * wide * 0.7, base + radius * 0.5, z + Math.sin(turn) * wide * 0.7 ],
      scale:  [ radius, radius * 0.75, radius ],
      turn:   rng.range(0, Math.PI * 2),
      cap:    true,
      floor:  base,
    })
  }

  return lumps
}

// perf: trivial — a few draws from the stream a puff, once, at build.
