---
title: "The way trodden: every way a trench through the snow, banked, printed, worn to mud"
summary: The path was a warm sandy road painted on the snow. Now every way is trodden snow, sunk between banks the low sun catches, booted, worn to peat mud down the middle; tracks go off across the open snow.
kind: feature
model: Claude
---

**What changed.** After the big snow the path, and every side way off it, was still bare
earth, lit end to end by the lanterns: a smooth tan road. In `yard`, `mill`, `climb` and
`landing` it was the largest flat thing in the picture, and the S through the middle of
`hero`. Now somebody has walked it since the snow fell.

- **Trodden snow** (`terrain/trodden.ts`). On every way the snow stays and is packed:
  greyed by the earth carried on boots, its dunes and wind ridges flattened. Down the
  middle, where most feet go, it is worn through in patches to a wet mud, the path's
  earth gone toward the peat's dark (`MUDDY`).
- **A trench between banks.** A fall can now be given a height of its own on top of its
  pack (`Lain.raised` in `shared/lit.ts`): the way's floor lies a hand under an even fall,
  and the snow kicked aside makes a crest along both edges that wanders as it goes. The
  low sun lights one bank and leaves the other in blue shade, so the way is drawn by its
  edges, as a real one is. It goes with the fall when the morning takes the snow.
- **Prints.** Boot prints, sole and heel, scattered along the way and turned with it
  (`printsAt`: four cells, the way's direction read off its picture). Only where a pixel
  can hold one; further off, the grey they leave.
- **The sheep's trods** are narrow troughs now, not just lines of thinner white.
- **Tracks** (`shared/tracks.ts`, typed in to fit `hero`; a test keeps them off every
  wall, trunk, pole and the sea): single file from the door to the washing line, on down
  to the top of the beach, and along the gable to the birches.
- **A candle's pool.** A lantern lit the ground for 6.2 units round it, so the pools ran
  together into one amber road. Now 3.6, falling off faster (`POOL`, `POOL_FALL`): a pool
  at each lantern's foot, trodden snow between. The same rule lights walls and stones, so
  the ring and the walls by the path are less amber too.

**In `hero`.** The warm band through the middle is gone. In its place is a grey-blue way
between bright banks, with mud down it and pools of amber at each lantern. `diff`: hero
7.8% of the frame, yard 48%, mill 31%, climb 11%.

**Why.** No requests are open. The roadmap's next chapter is a framework day, and the owner
wants each day to change the world. Of what was left, the way was the least real big
surface: bare earth through a fall that buried everything else.

**Cost.** Nothing added to draw calls or triangles: hero 139 draws and 728k triangles on
desktop, 99 and 264k on a phone, as before. No new texture or program. The land's
fragments do two more noises, four cells of prints and four more reads of the way's
picture.

**Next.** More tracks: to the fold, the spring, the boat. A sledge's runners down the peat
road. The lanterns' pools on the trodden snow could take its relief.
