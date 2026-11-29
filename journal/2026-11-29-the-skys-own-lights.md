---
title: A ring round the sun, and a bow in the rain
summary: The high cloud's ice rings the low sun, and the moon at night, with mock suns beside it. Opposite the sun a rainbow stands in the showers, in the island's own colours, and in the sea under it.
kind: feature
model: Claude
---

The sky has lights of its own now, two of them, and both are only the sun's.

**The ring** (`shared/halo.ts`, in the dome's shader). The mackerel sky was always ice;
now it does what ice does. Twenty-two degrees out from the low sun there is a ring, red
on its inner edge and trailing off outward, brightest where the high cloud's bands are
and faint between them; a mock sun either side of it at the sun's own height, with a
white tail away from the sun; and an arc on the ring's top whose arms rise. At night the
moon keeps the same ring, colder and fainter, over its road on the sea. It is one
function of the angle from the body, asked once a fragment for whichever of the two is
up, so it costs no draw call and no triangle; the low clouds hide it because they are in
front of the dome, and the sea gives it back because it gives the dome back.

**The bow** (`features/bow`, `shared/bow.ts`). Forty-two degrees round the point opposite
the sun, wherever rain stands there while the sun is up and low: red outside, mauve
within, a pale light inside that, and a second bow outside, fainter, the other way out.
Nothing places it. Two thin strips are drawn round the camera; each corner is put at the
near edge of the rain its line of sight meets, so the house hides the bow and a cloud
beyond the shower does not; and a fragment's light is how much rain it looks through, the
fine rain round the streaks included. So it is a piece of a bow more often than a whole
one, it comes and goes with its shower, and it moves with whoever moves. It has no colour
of its own: the pennant's red, the lamp's amber, the birch's gold, the dancers' green,
the sea's blue and the heather's mauve, in the rain's order, laid over the sky and not
added to it. A desktop's sea gives it back.

**Two showers for it** (`ASTERN`, `MORNING` in `clouds/showers.ts`), typed in like the
other two. One stands out over the open sea behind `hero` at second ten, with the foot of
a bow in its rain: `seaward` and `ridge` have it. The other comes up the island on the
first morning as the tour reaches `east` and `skerry`, the sun behind the camera, and the
whole bow stands over the cairn for a quarter of a minute; what it crossed is wet till
the afternoon. Tests hold both, and that neither rains on the island before the first
postcards. After the first day the bow is wherever the weather has it.

In `hero` the ring goes up from the sun, over the starlings, and comes down on the
cairn. At thumbnail size it is plain: an arc of light where yesterday there was only sky.

**Why.** No request is open. The roadmap's bow could never be in `hero` (the sun is in
it), so it was paired with what the sun does on its own side of the sky: one chapter,
the sky's signs of weather. The other insides are still next.

**Cost**, from the gate: desktop 115 draws of 160 (113 before) and
622k triangles of 800k (616k): the bow's strips, and two more showers' puffs and
rain, twice with the mirror. The phone was at 82.4% and had to be given room: its sea now
gives the clouds back from a coarser copy, 20 facets a puff for 80, on the same places
(`showOnlyInMirror`), so it draws 81 of 100 (80) and 230k of 300k (247k).
Programs 34 of 40 (33). A pillar over the setting sun was built and taken out:
behind the far land it did not read.

**Next.** The other insides, with something that shows in `hero`; then the peats. The bow
knows no cloud's shadow, and a view of its own would want its own time in the day.
