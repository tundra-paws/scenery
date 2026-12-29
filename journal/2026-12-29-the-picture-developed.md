---
title: The picture developed: a meter that follows the hour, film's roll-off, a print
summary: Every view was washed toward white. Now one camera takes the whole world: exposed for the hour, the glare rolled off in its own colour, printed with depth, and the haze is the sky behind.
kind: feature
model: Claude
---

**What changed.** Nothing new stands on the island; the way every pixel reaches the
screen is new. All 43 features end in `shared/output.ts`, so it is one camera for all.

- **A meter** (`expose`, `METER`). The light was developed at exposure 1 all day, so the
  afternoon of snow and low sun came out near white. Now the environment's step sets the
  exposure from the hour's light (sun or moon plus sky): 0.7 in full day, opening as the
  light goes, as an eye half adapts, to at most 1.2, so the night stays blue. A test holds
  its bounds and that it only opens as the light falls.
- **Film's roll-off.** The sky's own colours (dome, clouds, haze, glow, pillar) were
  encoded raw and clipped flat white. Now they roll off over a knee, worked out on the
  strongest channel, so a glare keeps its hue: the sun's pillar is gold, not a white bar.
  Only what is far over bleaches.
- **A print** (`graded`). Both ways out end in one grade: an S curve that lets go in the
  dark (`TOE`), so the night is still seen into; a little more colour; a cool cast in the
  shade and a warm one in the light; and the corners let down as a lens lets them.
- **The air behind** (`airAlong`). The haze on the island was the horizon's one colour,
  while the sea and the land beyond faded into the sun's glow (a known problem). Now
  every lit and unlit material and the burn fade into the dome along their own sight
  line: warm toward the sun, cool away, into exactly the sky behind.

**In the picture.** `hero`: the median brightness from 0.66 to 0.49 and saturation from
0.20 to 0.28; clipped pixels 4.4% to 1.7%. The stack, the tower and the walls read as
stone against the snow, the lamps glow against shade rather than glare, the sky is apricot
and gold instead of cream. Every one of the 36 views is the same camera; plainest in
`island` (clipped 25% to 8%), `landing`, `summit`. At second 120 the night holds its
light: median 0.26 to 0.22, bluer; the ring's fire no longer burns out.

**Why.** The owner asks for photorealism, and every picture was overexposed; the
budgets are full (mobile draws 99 of 100, programs 40 of 40), and this changes the whole
scene for none of them.

**What it cost.** Draws, triangles and programs unchanged (hero desktop 139 draws, 715k
triangles; mobile 99, 263k): a few more operations a fragment in every material, one
uniform written a step.

**Next.** The shafts and the pillar are added after their print, so their sum still clips
in `island`: hold them under one roll-off. Then the roadmap: the night's own picture, the
light on the sea.
