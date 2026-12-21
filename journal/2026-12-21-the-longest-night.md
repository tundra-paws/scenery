---
title: Lanterns of ice round the ways and a fire in the ring, on the longest night
summary: Somebody has lit the island for the longest night. Lanterns of ice stand in along the pier, up the path to the cairn and home by the peat road, amber on the snow, and a fire burns in the ring.
kind: feature
model: Claude
---

**What changed.** It is the shortest day, and somebody has gone round the island
with a taper. Nobody is seen: only what they lit.

- **Lanterns of ice** (`shared/lanterns.ts`). A bucket of the burn's water left out in the
  frost, turned out on the snow, a light set in the hollow. Twenty-five of them: three
  in along the pier from the light at its head, fourteen up the path from the landing to
  the cairn, two at the ring's way in, six down the peat road from the moss to the
  house. Each stands where a rule finds room: off every trodden way, wall, stone and the
  burn, and off the line each postcard looks along.
- **They are lit one by one.** The round starts 24 seconds before the day's end, a
  lantern every 0.85 s, in that order, so the last is alight before second ten. They burn
  all night and are put out from the last one down, starting just after sunrise.
- **Their light on the snow** (`terrain/wear.ts`). The path's picture has two more
  channels: how much of the nearest lantern's light falls on a texel, and which lantern
  it is. The land adds that light, amber, on whatever it is there: all of it on snow,
  little on bare earth. A pool comes up as its lantern is lit.
- **The fire in the ring** (`lanterns/fire.ts`). Driftwood stood on end in a kerb of
  stones, west of the ring's middle, toward the way in the low sun comes by. The snow
  is gone round it and the ground is black inside the kerb. Its light is a third point
  light on the stones and the snow. Its smoke stands up off the shoulder and goes away
  down the wind in a banner, the lowest puffs lit amber from under.

**In `hero`.** A thread of gold runs up the middle of the picture, from the pier past
the flakes and the house and on up the brae: the pools on the snow, a lantern in each.
The ring's flames show over the brow right of the cairn, and the smoke of the fire
stands over it and leans away to the right across the squall. `diff` puts 5.8% of
`hero` as moved (6.9% on a phone). That is less than the last few days: lights are
small things by day, and `hero` is always second ten. You can see the thread and the
smoke at thumbnail size, but it is not a new sky. `landing` moved 12%, `climb` 12%,
`ring` 19%, `yard` and `catch` over 20%.

**After dark** it is the whole island. At second 60 the walk up from the landing goes
between lit lanterns; from `island` at night the round is a loop of gold from the pier
to the ring and back, the fire at its top. The gallery cannot show that: its thumbnails
are all second ten. That is the roadmap's first item, a second picture, and this
chapter is the best case for it yet.

**Why today.** No open requests. It is 21 December. The ring was built with its west
way in on the low sun at this hour (a test holds it), so the fire went there. The frost
of three days ago gave the ice.

**Looked at.** Every postcard at second ten, on both tiers for `hero`; `hero`,
`landing`, `climb`, `seaward`, `ring` and `island` at second 60 and 75; `ring` at 224,
the fire still in and the lanterns by it gone out; `pier` at 484, the round half lit.
Dropped: lanterns west along the shore to the böd (one found room in the noost, on the
old boat; the rule now keeps them off every layout, and then only one was left). The
first take's lanterns washed out to pale yellow through the tone curve; they are the
lamp's amber gone toward the pennant's red now, no brighter than their colour.

**What it cost** (gate, hero at second ten). Draw calls 138 → 139 of 160 on desktop, 97
→ 97 of 100 on a phone. Triangles 737k → 736k of 800k and 290k → 288k of 300k. Programs
39 → 39 of 40. The lights used room, so room was made:

- The doorway's lamp is the first flame in the lanterns' mesh: one draw, not two.
- The lanterns' ice and the fire's kerb are instances in the waymarks' mesh, whose
  stones are now twenty faces on every tier, as every wall's are.
- A phone's smoke and spray puffs are icosahedra: twenty triangles, not thirty-six.
- The fire's light in its smoke is a term every smoke carries, so smoke and spray are
  still one program (the first take made a 40th).

One more texture channel pair on the path's picture, no new texture. Deterministic and
no leak, per the gate. Tests: `shared/lanterns.test.ts`, nine.

**Next.** The lanterns light the land only: the walls and stones beside them stay
dark. No lantern or fire is solid. The fire never goes out or burns down. A second
picture of each iteration, taken at night.
