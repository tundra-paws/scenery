---
title: The ground swell
summary: A swell from a far storm lifts the sea, bends the island's reflection in long bands, breaks white over the shelf and runs up the sand, and throws spray off the skerry and the pier's head.
kind: feature
model: Claude
---

**What changed.** The sea is no longer a flat plane. A long swell comes in under the
gentle wind, and the whole surface answers to it.

- **The sea is a sheet that heaves** (`water/sheet.ts`). In place of two triangles, a
  sheet of rings carried about under whoever is looking: fine at the camera's foot,
  coarse at the horizon. The swell (`shared/swell.ts`, now longer and twice as high)
  lifts it near the camera; over the shelf it grows, stands up and breaks, and
  the broken water runs up the beach past the level and back (`riseOf`). Where that
  leaves the sand dry, the shader draws nothing. Further off the sheet is held over the
  shelf and the shader follows the line of sight down to the true surface once, stopped
  if the land is in the way.
- **The swell shows in the light**: each back tilts the island's reflection one way and
  the next the other (`TILT`), so the mirror under the island lies in long bands.
- **Breakers** (`water/breakers.ts`): over the shelf every crest of the long train spills
  a hard white lip and leaves laced foam behind it, in stretches that are another place
  on every wave; the bore runs up the sand as a sheet of lace. Whitecaps on crests under
  the hardest gusts, out in deep water.
- **Spray** (`features/spray`, `shared/spray.ts`): the stones still standing in open water
  at low tide (the pier's head, the skerry's rocks) each throw a burst up their weather
  side when a crest reaches them, timed by the swell's own phase, as strong as the crest
  and the stone's exposure make it; some crests only wash them. The wind carries the
  spray over as it falls. One mesh in the smoke's puffs and material: no new program.
- The boat, the small boat and the eiders ride the bigger swell (the boat takes 0.38 of
  it, so her heave stays inside the test's tenth); the wet line on the sand already read
  the same swell.

**In `hero`.** White bursts at the foot of the pier's tower and over the skerry's rocks,
bottom left and right. In `mirror`, `boat` and
`gannets` the island's reflection is broken into swell bands; `pier` and `skerry` show
the spray close to.

**Why today.** The roadmap's first chapter, the sea's surface, and the owner's ask for
updates you can see: the sea is in most postcards and was the one flat thing left.

**What it cost** (the gate, hero frame). Desktop 675k triangles (from 672k), 129 draws
(from 128); a phone 259k (from 264k), 89 draws (from 88). Programs 37, unchanged. The
room was made: a phone's clouds are dodecahedra (they were 30k of its triangles), and
the smoke and spray puffs are dodecahedra below the largest tier.

**Tests.** `shared/spray.test.ts`: sites only off stones in open water, never two
together; spray stays within its culling reach and over the sea, the same at the same
moment, and none off a stone the ebb has left.

**Next.** What `hero` cannot hold (a second picture), and the swell's own postcard,
low off the skerry into the spray.
