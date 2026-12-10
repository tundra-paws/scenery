// src/world/features/kelp/stones.ts
import type { Ground } from '../../shared/ground.ts'
import { KILN_PIT, KILN_RADIUS } from '../../shared/kelp.ts'
import type { Kelp, Kiln, Stance } from '../../shared/kelp.ts'
import { setStone } from '../../shared/masonry.ts'
import type { Mason } from '../../shared/masonry.ts'

/** Stones round a kiln's lip, how far they stand over the beach, and how thick a slab is through. */
const LINING = { stones: 11, proud: 0.22, slab: 0.16 } as const

/** A stance's courses: how many, how high each, and how much narrower each is than the one under it. */
const STANCE = { courses: 2, course: 0.26, wide: 0.62, batter: 0.12 } as const

/**
 * A kiln's lining: slabs set on edge round the pit, each turned along the
 * round, their feet down in the beach where the pit was dug and their tops a
 * hand over it, so the burning weed is held in a ring of stone. A stone of
 * the ring is left out on the side toward the sea, where it is raked.
 */
function line (mason: Mason, kiln: Kiln): void {
  const { lay } = mason
  const middle  = KILN_RADIUS - LINING.slab / 2
  const open    = Math.atan2(kiln.fall[1], kiln.fall[0])

  for (let stone = 0; stone < LINING.stones; stone += 1) {
    const angle = open + (stone + 1) / (LINING.stones + 1) * Math.PI * 2
    const x     = kiln.x + Math.cos(angle) * middle
    const z     = kiln.z + Math.sin(angle) * middle
    const tall  = KILN_PIT + LINING.proud + lay.range(-0.05, 0.06)

    setStone(mason, { at: [ x, z ], base: kiln.floor - KILN_PIT, half: Math.PI * middle / (LINING.stones + 1) * lay.range(0.95, 1.12), turn: -angle + Math.PI / 2, thick: tall, depth: LINING.slab })
  }
}

/**
 * A stance: a low dry dyke along the beach, two courses and a narrower one
 * on them, that the tangles are laid over to dry with the wind through them.
 */
function stance (mason: Mason, ground: Ground, { from, to }: Stance): void {
  const { lay } = mason
  const long    = Math.hypot(to.x - from.x, to.z - from.z)
  const turn    = Math.atan2(from.z - to.z, to.x - from.x)
  const count   = Math.max(2, Math.round(long / 0.62))

  for (let course = 0; course < STANCE.courses; course += 1)
    for (let stone = 0; stone < count - course; stone += 1) {
      const along = (stone + 0.5 + course / 2 + lay.range(-0.08, 0.08)) / count
      const x     = from.x + (to.x - from.x) * along
      const z     = from.z + (to.z - from.z) * along
      const foot  = ground.heightAt(x, z) - 0.06

      setStone(mason, { at: [ x, z ], base: foot + course * STANCE.course, half: long / count * lay.range(0.5, 0.6), turn, thick: STANCE.course * lay.range(0.95, 1.1), depth: (STANCE.wide - course * STANCE.batter) / 2 })
    }
}

/**
 * The kelp's stones, laid with the pier's (they are the same stone, picked
 * off the same beach): every kiln's lining, and the stances above them.
 */
export function raiseKelp (mason: Mason, ground: Ground, kelp: Kelp): void {
  for (const kiln of kelp.kilns)
    line(mason, kiln)

  for (const each of kelp.stances)
    stance(mason, ground, each)
}

// perf: trivial — some sixty stones into the pier's mesh, once.
