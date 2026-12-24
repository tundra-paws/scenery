---
title: The clouds made real: cumulus in rounded heads, shaded bellies, silver edges
summary: The sky's clouds were faceted lumps, and the smoke too. Every puff is now drawn round and lumpy per pixel: cauliflower heads, a flat grey belly, edges lit through with the light behind.
kind: feature
model: Claude
---

**What changed.** The clouds were the last thing in `hero` still made the old way: heaps
of faceted icosahedra, eighty flat triangles a puff, two colours across their facets. A
quarter of the picture is sky, and it read as low-poly paper. Every puff of every cloud is
now a card held square to the camera (`clouds/material.ts`), on which its heap is drawn
per pixel: a lumpy outline from two octaves of noise, a round face curdled into
cauliflower and turned into the world by the camera's own frame, so the low sun lights
the side turned to it and the sky fills the rest; folds between the curds, a belly
shaded over a floor that is flat but not ruled, a far side darker at its heart. With the
light behind a cloud its thin edges go silver or gold and the whole of it glows; away
from it the edge lets the air through. The showers and the squall keep their weight
(dark from the foot, lit at the head). The cards are all in planes of one slant, so no
two cut through each other.

A cumulus is a crowd, not a row: `crown.ts` heaps heads on every puff of a row, the
widest puffs most, and flank lumps low down, from a stream of its own, so the rows,
their places and the shadow they lay are the sky they were (a head lays no shadow; tests).

The smoke and the spray (`shared/smoke.ts`) are cards the same way, in the lit material:
the peat's reek, the kiln, the kelp rolling up the brae, the ring's banner and every
burst on the rocks. They write a heap's depth per pixel, so a puff rolling on the land
meets it in a curve. Smoke no longer has snow lying on it.

**In the picture.** In `hero` the sky over the cairn is heaped cumulus where it was
faceted lumps; the squall at the right edge is soft towers; the reek over the house and
the ring's smoke are soft. Every postcard's sky, the sea's mirror of it, and the whole
day round (night clouds under the moon, the day's white cumulus) changed with it.

**Why today.** No request is open, and the roadmap's first item is a framework day the
owner did not ask for; the owner asks for photorealism and detail on what is there.
Rock, snow, ice and stone were made real over the last days; the clouds and smoke were
the biggest unmade thing left in the frame.

**What it cost** (gate, `hero`). Desktop 140 draws of 160, triangles 718k → 641k;
mobile 98 of 100, 270k → 245k: the sky is 2.2k triangles where it was 36k, and the sea
draws the same cards again where it drew a coarser copy. Programs 39 of 40, as before:
three's vector noise made the sea's build of each card a second program (its helpers are
written out in another order), so both use float noise only. The cost is in the
fragments now: three or four noises over the sky's share of the picture.

**Next.** The far land beyond is still faceted planes either side of `hero` (roadmap 4);
then the light coming down (roadmap 2).
