// src/world/features/catch/plan.ts
import * as THREE from 'three'

import type { Flake } from '../../shared/catch.ts'

/** A flake's rails: how far past its end trestles they run, and how far in from a rail's end the first fish hangs. */
export const RAILS = { over: 0.25, clear: 0.35 } as const

/** A split fish: how long it hangs, how broad it is at the shoulder, and how far apart they hang along a rail. */
export const FISH = { long: 0.86, broad: 0.24, gap: 0.32 } as const

/** A rail of a flake, from one end of its middle line to the other, and the way out from under the flake on its side. */
export interface Rail {
  from: THREE.Vector3
  to:   THREE.Vector3
}

/** One fish hung on a rail: where its tail is tied, the way its flat faces, and its size. */
export interface Hung {
  tail:  THREE.Vector3
  face:  THREE.Vector3
  long:  number
  broad: number

  /** How far along its flake it hangs, 0 to 1: the order it was hung in. */
  along: number
}

/** A place on a flake: `along` its rails from its middle, `aside` out from under them down the land's fall, `up` over the land at its middle. */
export function onFlake (flake: Flake, along: number, aside: number, up: number): THREE.Vector3 {
  const outX = -flake.run[1]
  const outZ = flake.run[0]

  return new THREE.Vector3(flake.x + flake.run[0] * along + outX * aside, flake.foot + up, flake.z + flake.run[1] * along + outZ * aside)
}

/** A flake's rails: the one in its crotch first, then each tier down, a rail a side. They are level, whatever the land does under them. */
export function railsOf (flake: Flake): Rail[] {
  const reach = flake.half + RAILS.over
  const sides = flake.tiers.flatMap(up => [ -1, 1 ].map(side => [ side, up ] as const))

  return [ [ 0, 1 ] as const, ...sides ].map(([ side, up ]) => {
    const aside = side * flake.splay * (1 - up) * 1.08

    return { from: onFlake(flake, -reach, aside, flake.tall * up), to: onFlake(flake, reach, aside, flake.tall * up) }
  })
}

// perf: trivial — a few vectors a flake, once.
