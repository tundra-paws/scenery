---
title: The big snow, down to the tide's mark, and drifts by every dyke
summary: The squall's fall now lies over the whole island to the shore, the wood laden with it. No night takes it; the morning sun does, from the foot up, and leaves drifts white along every wall.
kind: feature
model: Claude
---

**What changed.** Until today the snow was the top's: a line on the hill, above the mill.
Now a fall lies all the way down to the weed the last tide cast up.

- **One more clock in the snow** (`shared/snow.ts`). The line that lasts on the high
  ground is as it was (`SNOW_LINE`). Under it there is now the low ground's own snow
  (`snow.low`): a shower lays it to the shore (`SNOW_FOOT`), no night takes it, and the
  sun does by its height, none of it under 16 degrees and all of it over 34, and none
  while a shower is over the island. So the day has a shape it did not have: white from
  the afternoon's squall through sunset, the lanterns and the aurora to a white sunrise;
  the thaw climbing the brae from the shore between `hearth` and `flock` on the tour;
  the green, the heather and the bracken back by noon under the old line; and the
  shower before `pier` and `gannets` laying it again, flakes coming down to the sea.
- **What holds it.** The land to the tide's mark, where the salt stops it
  (`SNOW_SALT`); every roof, cope, stack and stone as before, now at any height; the
  birches' crowns, white on top of every lump with the gold under (`LADEN`); the far
  land, to its own shore on a fresh fall and thawing up to its baked tops (`FAR_RISE`).
- **The drifts** (`shared/drifts.ts`, new). The wind does not let a fall lie even. Along
  every wall that stands across it (`solids.walls`: the dykes, the fold, the house, the
  mill, the böd) there is a wedge in its lee, banked on the wall, crest a stride out,
  tail run out downwind, and a shorter bank on the face the wind meets. They are
  ribbons of triangles added to the land's own mesh, so they cost no draw call and no
  program, take the lanterns' light and the trodden path as the land does, and go down
  into it as they thaw (`aDrift`, `snow.drifted`). They thaw four times slower than
  the low ground: through the afternoon they are white wedges along the dykes on green.
- **Flakes everywhere.** While a shower crosses, the flurry falls round the eye at any
  height, to the sea.

**In `hero`.** The wood on the right has gone from gold and green to white over gold;
the low ground, the infield, every roof and the strand's top are whole white where they
were a mottle of frost. `diff`: 15% of `hero` moved, and 35 of 36 postcards, `cove` 48%.

**Why this, today.** No request was open. The roadmap's first chapter is a framework day
and today was asked to be a change to the scene, so this is its chapters four and five
as one: the shower that snows as it crosses, the drifts, the far land whitened by the
same fall. It is also the system the last five days of cold were missing: they froze
the island, and nothing had yet fallen on its low ground.

**What it cost, and the room made** (hero, from the gate). The drifts are 2.5k
triangles on desktop and 0.8k on a phone, drawn three times with the land: +7.5k and
+2.5k, on budgets at 94% and 97%. So a whole fall now buries half the grass: half the
tufts and half the blades are not sent to be drawn while it lies (`BURIED`), and come
back with the thaw. Desktop 754,034 → 750,680 triangles of 800,000; phone 291,806 →
290,909 of 300,000. Draws 140 of 160 and 98 of 100, programs 39 of 40, all as they
were. On the land the blades count too: `cove` was 802k and is 776k. New bytes 553k
of 1.5M.

**Tests.** The snow's are rewritten for what it now does (whole to the tide's mark at
second ten, there all night, off the low ground by noon, laid again by the afternoon's
shower); the drifts have seven of their own (against walls, deepest in the lee, off the
strand, the path, the burn and every floor, every triangle face up, fewer on a phone).

**Looked at.** `hero` before and after side by side, both tiers; all 36 postcards at
second ten; `summit` at 95, `climb` at 45, `infield` at 284, `yard` at 306, `mill` at
332, six views at 365 for the drifts on green, `pier` at 450 in the falling snow.

**Not done.** No new postcard: every one of them is the snow's, and a stop added to the
tour moves the day. The lee of the walls is their north side, so `hero` sees only the
windward banks. No tails behind the standing stones, the stacks or the tower.

**Next.** Ice (the burn's pool, a foot of it along the tide's mark), or the showers'
own streaks falling as snow. `VISION.md` has thirteen bytes left: recompose it before adding.
