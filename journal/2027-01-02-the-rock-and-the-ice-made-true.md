---
title: "The rock and the ice made true: crags worn to scarps, the reef unstriped, a slim pillar"
summary: The crags were staircases of boxes, the skerry a wall of striped crates, the sun a blazing beam in a shower of gold diamonds. Now the rock is weathered, its ice hangs thin, and the low sun's pillar is a slim one.
kind: feature
model: Claude
---

**What changed.** Everything the island's living rock was cut from was a lattice of boxes
(`shared/bedrock.ts`), and it showed. Today the rock is weathered, and the ice in the air is
drawn the size it really is.

- **The weather has had the rock** (`Quarry.weathered`). Once a corner is placed it is moved
  by a slow noise in the space it is drawn in, in two voices: on the level far, in height
  little. Every block that meets at a corner moves with it, so the rock stays closed. A face
  leans and bulges, a bed sags and swells, and no joint runs true. Corners are worked out
  once now, not once a face (`corners`).
- **The crags are scarps** (`shared/crags.ts`). They were boxes standing a crag's height over
  the hill, all the way back up the slope. Now a face rises steep on a batter of 0.22, not
  0.42, so the beds come down it in narrow snowy ledges, and over the brow the rock rounds
  back under the turf within `back` of its height. Its face line wanders more, its height
  rises and falls in buttresses, and gullies are cut down most of it. Weathered, a crag in
  `summit` is big leaning slabs capped with snow, and in `cove` broken rock, not a brick wall.
- **The reef is worn** (`shared/skerry.ts`). Its slab is weathered in its own space (`WORN`),
  its sides battered back the higher they stand (`BATTER`), its tops left level: the seven
  scarfs need them (`roosts`, a test). The door and the stumps are weathered too. The pillar
  is left true, because its birds stand on its ledges as cut and its cap sits on its top.
- **The ice hangs thin.** On standing rock the spray's ice was a coat with dark lines down
  it, which read as stripes on every face of the reef and the stack. Now it is sparse, thin
  drips on dark rock (`LIVING.iced` 0.2–0.4 to 0.62–0.9).
- **The diamond dust is dust.** A crystal's glint was a diamond a tenth of a unit across,
  gold confetti over every view. Now it is 0.04 across and brighter (`GLINT`, `SPARK` in
  `features/flurry`): a spark, not a flake.
- **The sun's pillar is slim** (`PILLAR_*` in `shared/halo.ts`). It rose from the horizon
  out of the frame, over four degrees wide. Now it is 0.7 degrees wide and fades within
  some eight degrees, as plates of ice drifting low make one. The shafts share it.

**In `hero`.** The blazing beam left of the cairn is a slim column fading into the mackerel
sky. The gold diamonds over the whole frame are gone. The skerry at bottom right was a dark
wall striped white; now it is worn slabs with snow on their tops. The crag left of the cairn
is lower and broken. `diff` moved 34 of 36 views: `summit` 27%, `skerry` 25%, `cove` 17%,
`ridge` 15%, `climb` 12%, `hero` 7%.

**Why today.** The owner asks for photorealism and for detail on what is there. Looked at
this morning, the rock was the least real thing on the island: a voxel staircase in `summit`,
`cove`, `moor` and `ridge`, crates in `skerry`. In `hero` the brightest things were the beam
and the confetti. It is one idea, the cold things made true: the rock the frost works, and
the ice in the air.

**What it cost.** Nothing a frame: no draw call, no program, no texture. Triangles in `hero`:
desktop 753k → 733k, phone 268k → 259k. Draws stay 139 and 99. The crags are 12.5k triangles
(4.8k on a phone), down from 20.8k (8.1k), drawn three times. Crag site (-12, 80) stands
6.6 high, not 7.5, so the tour still clears its brow by 0.6.

**Tried and dropped.** Shading the rock round (`toCreasedNormals`, `flatShading: false`)
would be a 41st program, and programs are at 40 of 40. A domed reef slab turned its beds into
walls, because every rock is stretched five times upward. A sagging top lost two scarfs
their perches.

**Next.** The pillar of the stack is still a cylinder of boxes. Free a program, then shade
the living rock round. The skerry's rocks are still one slab, copied.
