---
title: The squall goes north
summary: The line of snow showers that brought the snow stands across the north as the visit opens, its towers dark from the foot up and lit gold at the head, behind the sunlit island, a pale veil of snow under it.
kind: feature
model: Claude
---

**What changed.** The weather has a front now, not just showers. A squall line, five
cells of snow shower grown into towers, stands across the north of the sky as the
visit opens. It is the weather that brought the snow lying on the island: it went over
twenty seconds before the visit opens and is going away north on the wind.

- **The towers** (`clouds/squall.ts`). Each cell is a cumulonimbus in puffs: a broad row
  floored at one base (58 units up, lower than any shower), a tower of paired lumps that
  narrows as it climbs and leans downwind, and an anvil spread downwind at its head. The
  middle of the line is tallest, up to 190 units over its base. The cells are staggered
  along the wind so the line is not ruled. They are in the clouds' one mesh, from a stream
  of their own, so every other cloud is the one it was.
- **Heavy cloud** (`aHeft` in `clouds/material.ts`). A cloud has a weight now: 0 for
  fair weather, a half for a shower, 1 for the squall. A heavy cloud is dark from the
  foot up, in the sky's own deepest colour gone dark. The light gets into it only at the
  head, where a face is turned to the sun. It takes less of the haze, so its dark comes
  through the air. The showers' bases are greyer for it as well.
- **Its snow** (`aSnow` in `clouds/rain.ts`). Under the towers the rain's streaks fall as
  snow. They are wider, fall at a third of the rain's pace, and are the lit cloud's colour
  thinned with the horizon's. Far off they close into a soft pale veil down to the sea.
- **Where.** `SQUALL` is typed to fit `hero` at second ten. A test holds every tower
  right of the cairn with sky between, so the cairn keeps its open sky. Another holds the
  line off the island from second 0 to the end of the day, and over it just before.

**In `hero`.** The right half of the sky was pale mackerel and white heaps. Now it is a
slate wall of towers, their sunward faces gold. The ring's stones and the wood stand in
front of it, and the near white cloud stands out against it. The island, lit by the low
sun from the left, stands against the dark. You can see the change at thumbnail size.
`summit`, `island`, `stack` and `mirror` show the whole line and its veils. The tour sees
it for its first minute, until the haze takes it.

**Why today.** The owner wants every day to be a chapter you can see in `hero`, and
`hero` is nearly full. Only its sky had room for something that size. The snow, the
frost and the sea smoke of the last three days had no weather that brought them. The
squall is that weather.

**What it cost** (gate, hero at second ten). Draw calls are unchanged: 138 of 160 on
desktop, 97 of 100 on a phone. Programs are unchanged at 39 of 40, since the squall
shares the clouds' program and its snow shares the rain's. Triangles went from 721k to
737k of 800k on desktop, and from 282k to 290k of 300k on a phone. That is eighty puffs
and two thousand streaks, the same on every tier.

**What I would do next.** Make the squall one of the weather's, so that when it comes
round (over the island at second 886) it lays snow and sets the flakes falling. That
needs `MOST_SHOWERS` past eight, a cost to every material that reads `rainOn`. On a
phone there is little triangle room left (97%): the next day there has to make room
first.
