---
title: The bay freezes, in pancakes, with leads through it and plates left on the strand
summary: The hard cold has frozen the sea. Pancake ice packs the bay and lies in fields out into the sound, dark leads winding through it. The ebb leaves plates on the strand, and the burn is iced over where it runs slow.
kind: feature
model: Claude
---

**What changed.** The sea that was a turquoise mirror in the front of `hero` is now ice:
pancakes, the round plates a hard frost makes of a sea the swell will not let set, their
rims rucked up white, grey slush between them (`shared/floes.ts`). The pack covers the whole
shelf and goes out into the sound in fields, with open water between them and dark leads
winding through, and it drifts slowly before the wind. It smothers the surf and stills the
ripples, and the mirror shows only in the leads and the open water. The boat pushes a lane
through it that closes behind her. The water stays open where the gannets dive, so none of
them folds into ice. At night the beacon's amber lies on the plates under the tower. The
ebb has left plates on the strand from high water down to the sea's edge. The burn is iced
over in its still reaches and the pool, and along its banks elsewhere; where it falls
steeply it still runs white. The sea smoke now rises from the open sound and the leads,
with only a third of it over the pack.

**In `hero`:** the bottom of the frame was turquoise water reflecting the pier. Now it is
white plates in grey slush, with plates lying on the bared strand by the wreck. The
`island`, `seaward`, `skerry`, `strand`, `haar` and `shore` views change the most: the
whole sea round the island is a pale field broken by leads.

**Why today.** Roadmap item 4 (*Ice*) taken as a whole chapter, and the one major change
the budgets have room for: mobile draws were 98 of 100 and programs 39 of 40. All of it is
done in shaders that already exist (the sea's, the land's, the burn's, the sea smoke's),
so it adds no draw call, no program, no triangle and no texture. The pattern is a Voronoi
pattern computed by hand over the nine cells nearest each point, with rounded corners. It
blends into a flat average where a plate gets smaller than a few pixels, so it does not
shimmer far off.

**Cost** (gate, `hero`): desktop 140 of 160 draws, 750,680 triangles; mobile 98 of 100,
290,909; programs 39 of 40; textures 13. All exactly as before. Each sea pixel now also
runs nine cell lookups and two noises; the land, the burn and the sea smoke one more each.

**Tests.** `floes.test.ts` checks that the pack lies over the whole shelf, is broken into
fields in the sound, thins as the water deepens, leaves the gannets' pool open, and drifts
less than a bay's length in a day.

**Next.** A foot of ice along the high-water mark; the mill lade; the yair's pool frozen
over; eiders in the leads. The roadmap's showers that snow.
