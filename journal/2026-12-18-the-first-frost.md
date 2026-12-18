---
title: The first frost
summary: A clear cold evening: a hoar lies on every face the low sun has gone from, the brae silvered with the green through it, every stone and roof rimed. From dusk the whole island is white; the sun takes it back.
kind: feature
model: Claude
---

**What changed.** The cold came, as the vision said it would next. It is a system, not a
thing: one signal, `world.frost` (`shared/frost.ts`), that everything lit reads, like the
snow and the wet.

- **How hard, and where.** Only the hour drives it. In the shade the frost is as hard as
  the sun is low (all of it once the sun is four degrees under; three tenths of it at a
  short noon). A face holds it as far as it is turned from the sun and as level as it
  is. From dusk to first light it lies on every face. After sunrise a lit face keeps it
  twelve seconds, then loses it over thirty, so the island goes back to green through
  the first of the morning and not all at once. The shade keeps it all day.
- **The land** (`terrain/land.ts`): a mottle, not a cover. The land's own grain is
  lifted by the frost's hardness through a threshold, so the frost lies white on the
  tussocks' tops with the green between, and lies thicker the harder it is. There is
  less of it on rock and weed, none on the shore under the salt line, and the path is
  trodden through it.
- **Everything else lit**: every stone, dyke, roof, the cairn, the ring, the tower and
  the far land take it on the faces turned from the sun (`LitMaterial.rimes`, applied
  under the snow). The tufts, the heather and the bracken take it on their crowns, and
  the grass blades on the sides turned from the sun. What sheds the snow sheds this too
  (the flock, the birds, cloth, leaves), and the smoke and the seals are kept bare.
- **Ice**: rain standing on the land skins over where the frost is hard. It is paler,
  takes the land's grit as cracks, and gives back much less sky (`terrain/wet.ts`). Salt
  water on the strand and in the yair does not freeze.

**In `hero`.** The camera looks into the low sun, so what it sees is the island's
shaded side. The brae, which was green and gold, is silvered, with the green showing
through. The dykes, the cairn, the tower and the roofs are rimed white on their tops,
and the wood and the sky stay warm against that. `diff` puts 10.7% of `hero`'s pixels
as moved; side by side at thumbnail size, the frost is the first thing you see.

**Why today.** The vision had "Next: the cold" and the roadmap had it as a chapter. The
roadmap's note that "rime by aspect would not show" in `hero` was wrong: at second ten
the sun is at bearing (-0.95, -0.26) and `hero` looks along (-0.74, -0.67), almost into
it. The other roadmap items were a framework day (no picture) or things too small for
the frame.

**Looked at.** All 36 postcards at second ten: every one carries frost on its shaded
faces and none on its lit ones. `hero` at seconds 120 (night: white under the moon),
212 (sunrise: white, rose), 225 (green coming back) and 300 (noon: frost only in the
shade). The phone's `hero` and `infield`: the same, a little whiter, because the phone
has one fewer grain to break the frost up.

**Cost** (gate): `hero` is still 137 of 160 draw calls on desktop and 96 of 100 on
mobile; triangles 706k and 276k, unchanged; 38 programs. No mesh was added. A fragment
does a dot product, a few smoothsteps and one noise where nothing else gives it grain.
A step asks the sun's height 22 times for the melt. Tests: `shared/frost.test.ts`.

**Next.** The drifts: snow blown into the lee of the dykes. Frost that knows cast
shadow. Ice on the burn's edges.
