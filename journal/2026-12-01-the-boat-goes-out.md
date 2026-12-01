---
title: The boat goes out
summary: Of an afternoon the boat sails a round of the bay and comes home as the visit opens, her sail full, a wake and her sail's shadow on the sea, gulls wheeling over her, to round up at her anchor.
kind: feature
model: Claude
---

She had lain to her anchor for nineteen days with her sail up to dry. Now she uses it.

**The round** (`boat/voyage.ts`). Once a day, in the afternoon, she is hauled up to her
anchor, pays off on the starboard tack and stands out to the south-east; goes round well
off with the wind behind her, gybes, and comes home along the shore on the other tack,
past the skerry, to be put head to wind over her berth, where she loses her way, her sail
shaking, and falls back to lie as she lay. Some 105 seconds and 205 units, a pure
function of the time: one smooth line through places typed in, gone along at a pace that
gathers, eases near home and is checked at the end. She is home before her riding light
is lit. Tests hold her off the skerry, the pier and the small boat, keep water under her
at the bottom of the ebb, and keep her a length and a half from the tour's camera.

**Under sail.** The sail has two new numbers (`set`, `swing` in `sail.ts`): sheeted, it
stops shaking and fills, a belly to leeward, and swings about the mast as far as the wind
is free, the yard not so far, so it twists as a lugsail does. The yard was the hull's; it
is the sail's now, to swing with it. She lies over from it, her anchor's rope is aboard
(left out of what is drawn), and the low sun comes through the cloth as it did.

**On the sea** (`water/wake.ts`). The sea is told where she has been (`wash.trail`): two
arms opening astern of her bow and the churned water between, drawn along her way, so
it bends where she turned. And where her sail's shadow falls: its four corners carried
down the light. The hull's own shadow was laid in the wrong frame (never turned with
her); it is right now.

**The gulls** (`boat/followers.ts`). Fourteen (seven on a phone) find her out in the bay
and come home with her, four low over her wake and the rest wheeling over her masthead;
they are gone to seaward again before she has swung to her anchor. Drawn by the pier's
gulls' own code and program; none while she lies at anchor.

**The pictures.** `hero` shows little water: a pocket round her berth and no more. So
she is timed to be in it at second ten, half a length short of her berth and still
sailing: a bigger sail than yesterday's, seen from astern, the gulls over the kiln and
the infield behind her. Honestly: her wake and her sail's shadow lie nearer the camera
than the frame's foot, and her stern is under it; `boat` (moved out to seaward of her
way home) and `mirror` show them. The visit now opens with her sail coming in across the
foot of `hero`. `diff`: `hero` 5.3% moved, nine views of twenty-seven.

**Why.** No request is open. The roadmap's second chapter, the one that shows in `hero`.

**Cost**, from the gate: desktop 124 draws of 160 (122 before) and 622k triangles of
800k (unchanged, 77.8%). Phone 86 draws of 100 (85) and 236k of 300k (unchanged). The gulls are a draw
call and one more in the sea's mirror; the yard moved from one mesh to another.
Programs 34 of 40, unchanged. No lib-stack entry, no new colour.

**Next.** The other insides. For the boat: something landed when she is home, the sail
lowered at dusk, a wake that outlasts her way.
