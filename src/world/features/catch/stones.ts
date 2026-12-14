// src/world/features/catch/stones.ts
import type { Catch } from '../../shared/catch.ts'
import type { Ground } from '../../shared/ground.ts'
import { setStone } from '../../shared/masonry.ts'
import type { Mason } from '../../shared/masonry.ts'

/** A stepping stone: half its length across the way, how thick it is, how much of that the burn's bed has, and half its depth along the way. */
const STEP = { half: 0.44, thick: 0.4, bedded: 0.16, depth: 0.3 } as const

/**
 * The catch's stones, laid with the pier's (the same stone, off the same
 * beach): the stepping stones across the burn, each a flat one bedded in
 * the gravel with its top dry, and a stone wedged against the foot of every
 * leg of the flakes on the brae, where a leg would otherwise walk downhill.
 */
export function raiseCatch (mason: Mason, ground: Ground, landed: Catch): void {
  const { lay } = mason

  for (const step of landed.steps)
    setStone(mason, { at: [ step.x, step.z ], base: step.bed - STEP.bedded, half: STEP.half * lay.range(0.9, 1.1), turn: step.turn, thick: STEP.thick, depth: STEP.depth })

  for (const flake of landed.flakes.filter(each => !each.old))
    for (const along of flake.trestles)
      for (const hand of [ -1, 1 ]) {
        // Below the foot, on the side the land falls to.
        const x = flake.x + flake.run[0] * along - flake.run[1] * hand * flake.splay + flake.fall[0] * 0.22
        const z = flake.z + flake.run[1] * along + flake.run[0] * hand * flake.splay + flake.fall[1] * 0.22

        setStone(mason, { at: [ x, z ], base: ground.heightAt(x, z) - 0.12, half: lay.range(0.26, 0.36), turn: lay.range(0, Math.PI), thick: lay.range(0.24, 0.32), depth: 0.26 })
      }
}

// perf: trivial — two dozen stones into the pier's mesh, once.
