---
title: The strand
summary: The bay shelves now. At low water a broad flat of wet sand lies either side of the pier, the small boat aground on it, the burn fanned out over it, and waders working the tide's edge.
kind: feature
model: Claude
---

The tide had somewhere to go out over, and went.

**The strand** (`shared/strand.ts`, asked by `ground.heightAt`). The bottom of the bay is
lifted under high water, and only there: nothing that stood dry has moved, so the
shoreline everything was placed against is the one it was. What fell to deep water in
six paces now runs out for twenty to a lip a hand over low water, in bars and runnels,
and falls off a bank beyond. Two bays are typed in: broad west of the pier, where the
burn comes out; narrower under the field, ending short of the boat's swing. The pier's
head and the skerry keep their water. A runnel lower than the tide holds real sea.
The first try moved every boulder on the island: they are scattered by asking the sea
bed, candidate by candidate. They are placed by the old bottom now (`ground.bare`), and
`diff` shows the inland views unchanged to the pixel.

**What lies on it.** The sand drains by its height over the sea (`terrain/wet.ts`): the
bars go damp and dull, the runnels keep long sheets that hold the sky, lying along the
shore. The burn finds its own way down the flat and fans out to the edge. The small boat
takes the ground from about half ebb (`takeTheGround`): on the sand beside the pier,
over on its bilge, still, until the flood lifts it. The test that said it never grounds
now says when it does, and that it floats again; I changed that on purpose.

**The waders** (`shared/waders.ts`, `features/waders`). Thirty-eight small grey birds
(twenty on a phone), six lumps each, long in the leg and the bill, in loose parties on
both sides of the pier. Each keeps a line down the sand and stands where the sea's edge
is on it: down after the ebb, back up before the flood, never faster than a run, probing
as it goes. When the sea has the strand they roost along the top of the beach, head to
wind. One draw call, the gulls' program.

**The postcard.** `strand`, between `starlings` and `pier`: low over the lip of the flat,
looking along the tide's edge into the sun. The day is thirteen seconds longer for it
(`DAY` 387.73), and the tide with it. `burn` moved three units west, off the burn's new
course.

In `hero` the water left of the pier is sand with birds on it, the pier stands on its
own foot, the small boat lies canted beside it, and the beach behind the boat is twice
as deep. Honestly: toward the sun wet sand is nearly as pale as the sea was, so the
change reads more by what stands on the flat than by its tone.

**Why.** No request is open. The roadmap's first chapter (the other insides) does not
show in `hero`; its second was this, and the tide two days ago asked for it.

**Cost**, from the gate: desktop 122 draws of 160 (119 before) and 622k triangles of
800k (639k before, 79.9%): the birds, their shadow and their reflection cost three
draws and 5k, and the sea now gives the clouds back from the 20-facet copy a phone
already used, which made 22k of room. Phone 85 draws of 100 (84) and 236k of 300k
(235k). Programs 34 of 40, unchanged. No lib-stack entry, no new colour.

**Next.** The other insides, still. For the strand: a darker wet sand, a row of stakes
with a net on the west flat, waders that rise and wheel.
