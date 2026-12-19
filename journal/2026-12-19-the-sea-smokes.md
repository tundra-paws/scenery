---
title: The sea smokes
summary: In the cold the whole sea steams. Wisps rise off the water everywhere, lean away on the wind and go, gold against the low sun; the bay and the sound stand in it. Gone by noon.
kind: feature
model: Claude
---

**What changed.** The frost's cold reaches the water. The sea is warmer than the
air over it now, so it smokes. This is a system that runs over the whole sea, not one
thing in one place: a new feature, `features/sea-smoke`, with its rules in
`shared/sea-smoke.ts`.

- **When.** The frost's hardness drives it (`smokingAt`, read from `hardFor`). The sea
  starts to smoke as the low sun goes, smokes all over through the night and the first
  light, and has stopped by the short noon. At second ten it is all there (a test).
- **What.** Nothing is simulated. Each wisp is a place in a lattice that fills the sea,
  and a box of that lattice round the eye is drawn, the way the flakes are. There are three
  layers, all in one mesh: `sheet`, the low steam lying on the water; `near`, wisps up to
  fifteen units tall standing out of it; `far`, columns up to thirty-two units tall out on
  the water, which come in where the near ones fade. Each wisp rises off the water, grows,
  leans downwind, curls, comes off the water and goes. Each time it comes up a little aside
  from where it last did, and the whole lattice rides the wind. It lies in streets that
  ride the wind too, so it is never even.
- **Where.** Only over water deep enough: the shader looks up the land's height under
  each wisp at the tide's level, so the strand and the shore stay clear as the tide moves.
- **Light.** It is lit as the haar is, from the clouds' colours of the hour. Where a wisp
  stands between the eye and the sun it takes the sky's glow, so the columns in the sound
  burn gold. Far off it goes into the sky's colour. By moonlight it is a pale blue.

**In `hero`.** The pier, the boat and the foot of the brae stand in gold steam. Columns
rise past the sail toward the house, and the stack on the left is veiled to half its
height. Side by side at thumbnail size, the bottom half of the picture has changed.
`diff` puts 25.8% of `hero`'s pixels as moved, and about 60% of `haar`, `stack` and
`mirror`, where a low camera stands in it. `hero` at second 120 is moonlit smoke over the
bay, at 200 the dawn's pink in it, and at 300 (noon) it is clear.

**Why today.** There were no open requests. The roadmap's first item is a framework day,
with no picture. The others (surf on the far shore, lit air, drifts) would barely show in
`hero`, which is full: only its sea and sky had room. Sea smoke is what a frost like
yesterday's leaves on a northern sea, and it changes every view that has water in it.

**Looked at.** Every postcard at second ten. The `mirror` postcard is heavily veiled:
its camera is low in the smoke. The phone's `hero` keeps the columns over the pier and
the boat. I tried showing the smoke in the sea's mirror on desktop and dropped it: it
cost a draw and buried `mirror`'s reflection. The first take was invisible in `hero`
(its wisps were small and faded out before the bay), so the near box grew and the sheet
layer was added.

**Cost** (gate): `hero` draws 137 → 138 of 160 on desktop and 96 → 97 of 100 on a phone.
Triangles 706k → 721k and 276k → 282k. Programs 38 → 39. One draw: transparent and seen
through, drawn in a single pass (`forceSinglePass`, or three would draw it twice), with
no shadow and no mirror. It is 1860 strips on desktop and 700 on a phone, eight triangles
each. One more small texture, the land's height, which the sea also has. Deterministic and
no leak, per the gate. Tests: `shared/sea-smoke.test.ts`.

**Next.** The phone has 3 draws left, and a flurry now makes 40 programs: the next big
thing has to make room first. Share the sea's height map rather than keeping a copy.
Lit air over the smoke where the shafts cross it.
