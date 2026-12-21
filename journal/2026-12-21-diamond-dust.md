---
title: Diamond dust, and the light standing up in pillars
summary: In the hard cold the air itself freezes. A pillar of light stands straight up out of the low sun, crystals glint round the eye, and at night a column of amber stands over every lamp on the island.
kind: feature
model: Claude
---

**What changed.** The frost has reached the air. On the evening of the longest night
the island lies in diamond dust: plates of ice too small to see, drifting down in
clear still air, each seen only as it turns its face to the light.

- **The sun's pillar** (`pillarLight` in `shared/halo.ts`). A column of light stands
  straight up out of the low sun, and a shorter one down under it, white, growing a
  little wider as it climbs. The sky round the sun in `hero` was already white, so the
  pillar is drawn twice: on the dome, and in the lit air (`shafts/material.ts`), where
  it is added light only, never a shadow. It is the plain difference in `hero`: a column
  of light over the western shoulder, from the hill's brow to the top of the frame.
- **The ice makes the whole halo.** The ring, the mock suns and the arc no longer need
  high cloud: the dust is ice too (`max(high.ice, dust)` in `environment/sky.ts`).
- **The glitter** (`features/flurry`). The flurry's mesh is now every crystal of the
  dust, all over the island, not only snow over the line: a crystal glints as its turn
  and the eye's way line up, most of all looking toward the light, in the sun's cream by
  day and the moon's white at night. Snow is still the first so many flakes, as before
  (`SNOWING`), and the crystals step aside while a shower falls.
- **The lamps' pillars** (`features/pillars`, new). In the dark, a column of amber over
  every lantern of ice as the taper lights it, taller over the fire in the ring, tallest
  over the light at the pier's head once it is lit. One mesh, one quad a light, turned
  to the eye, added over the picture, let go near the eye (`NEAR`), in the sea's mirror
  off a phone. They are only seen on the tour: at second ten they are not drawn, and
  never made into a program.
- **One signal** (`frost.dust`, `dustFor`): all of it with the sun under 6 degrees, none
  over 17. Tests: full at night, more than half at second ten, none at noon.

**Why this, today.** No request was open and the roadmap's chapters are either a
framework day or small in `hero`. The last four days built the hard cold (frost, sea
smoke, the squall, the lanterns); the cold's most striking sight was missing, and it
is a system for the whole day: the afternoon's pillar, the glitter at every stop, and
the night's pillars over the round that was lit yesterday.

**What it cost** (hero, from the gate). Desktop 139 → 140 draws, 736k → 754k triangles
(the crystals: two triangles each, 9000 of them). Phone 97 → 98 draws, 288k → 292k
(1800). Programs 39 → 40 of 40: the flurry's program used to be made only when snow
first fell; the dust draws it in `hero`. The pillars' program is the night's only.

**Looked at.** `hero` before and after at thumbnail size, both tiers; every postcard at
second ten; `hero`, `landing`, `climb`, `seaward`, `summit`, `island`, `pier` and
`gannets` at `--t 75` and `--t 110`: the round's pillars, the beacon's, the moon's.

**Next.** Programs are full in `hero`: merge two before any new material. The night's
pillars are the strongest case yet for a second thumbnail, of the night (roadmap 1).
