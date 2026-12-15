// src/world/features/catch/birds.ts
import { elevationAt } from '../../shared/daylight.ts'
import type { Glide, Gulls } from '../../shared/gulls.ts'
import { LUMPS, MANTLE, WHITE, poseGull } from '../pier/gulls.ts'
import type { Guests } from '../pier/gulls.ts'

/** Module-scope scratch, so a step allocates nothing. */
const glide: Glide = { x: 0, y: 0, z: 0, yaw: 0, bank: 0, pitch: 0, spread: 0 }

/**
 * The gulls at the flakes (`shared/catch-gulls.ts`), as guests of the
 * pier's: the same lump, the same plumage, drawn in their mesh by their own
 * hand (`poseGull`). They, and the stack's fulmars after them, must be the first of the guests: a gull is drawn
 * by its number in the mesh, four lumps to a bird, and the lots after the
 * yair's heron no longer begin on a bird.
 */
export function createGullGuests (gulls: Gulls): Guests {
  return {
    lumps: gulls.birds.length * LUMPS,

    colour (mesh, first) {
      gulls.birds.forEach((_, index) => {
        mesh.setColorAt(first + index * LUMPS, WHITE)
        mesh.setColorAt(first + index * LUMPS + 1, WHITE)
        mesh.setColorAt(first + index * LUMPS + 2, MANTLE)
        mesh.setColorAt(first + index * LUMPS + 3, MANTLE)
      })
    },

    place (mesh, start, time) {
      const elevation = elevationAt(time)

      gulls.birds.forEach((gull, index) => {
        poseGull(mesh, start / LUMPS + index, gull, gulls.at(gull, time, elevation, glide), time)
      })
    },
  }
}

// perf: trivial — no draw call of its own: four lumps a bird in the pier's
// gulls' mesh, 32 triangles. A step is a dozen sines and four matrices a bird.
