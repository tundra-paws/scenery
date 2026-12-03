---
title: The other insides, and the scarfs on the skerry
summary: The mill's door is open on its stones turning under a lamp, the light's tower is three courses taller with a stair and a window, walls stop a walker, and scarfs dry their wings on the skerry.
kind: feature
model: Claude
---

Two of the island's buildings were shells, and its walls were solid only to the eye.

**The mill** (`features/hearth/mill.ts`). Its door stands open. Inside, on boards over the
wheel, the stones stand on their bench: the lower still, the upper going round with the
wheel under the floor, at its pace and its way (the insides' material now turns what it is
told to about its own upright, `aSpin`; what turns is lit as one, so only its marks go
round). A hopper of barley on four posts over them, the meal coming out into a kist, sacks
against the wall, a measure, a shovel, and a lamp on a hook. A slit two courses tall is
left in the downstream wall, typed so that `hero` sees the lamp through it and not the
door beyond: one more warm light on the brae.

**The light's tower** (`features/hearth/tower.ts`, `pier/tower.ts`) is eleven courses
now, three more than it was, for it has a stair to carry them: sixteen wedges of stone
wound once and a half round a newel, from the deck to under the lantern, with a lantern
of its own on a hook part way. A window a stone wide looks out to sea, opposite the
door, and the dark behind the stones is opened at both. In `hero` the tower stands
taller in the left foreground, its window lit.

**A wall is a wall** (`shared/solid.ts`, `world/solids.ts`, `rig/step.ts`). A visitor on
foot is held by the house, the mill, the tower, the dykes, the kiln, the stacks, the
cairn and every birch, slides along a wall's face, goes in at the doors and through the
field's gate, stands on the two floors and the pier's deck (stepped up onto, not leapt),
and is stopped by none of it when flying over. Tests walk the real island: every door
leads in, every wall turns a walker, nothing stands in the path, and no postcard is
taken from inside a wall.

**What the sea sends** (`shared/seabirds.ts`, `skerry/birds.ts`). Seven scarfs stand on
the skerry where its rock leaves room (`skerry.roosts`), upright and black, wings held
out to dry and folded again, every wing out at second ten; folded for the night. A
raft of eiders, drakes black and white and ducks brown, rides the swell and the tide
under the reef and sleeps with heads laid back. All are drawn in the pier's gulls'
draw call, as the yair's birds are.

**The pictures.** A new postcard, `grist`, at the mill's door looking in at the stones;
the tour comes to it from `yard` over the mill's roof and goes back over it to `mill`,
19.5 seconds, which the day grew by (418.23 s). The door looks up a steep brae: the
view stands a unit over the turf, and the tests that hold the tour off the land and
off the mill say it clears both. The night turns a tenth of a degree further
(`TURNED`), so sunrise keeps its second. `diff`: nine views of twenty-nine moved,
`landing` 9.5%, `pier` 3.5%, `boat` 1.7%, `skerry` and `mill` 1.6%. Honestly: `hero`
1.4%. The taller tower with its lit window and the row of scarfs are plain when the
two thumbnails are flipped, but most of this day is behind doors, where only a
visitor who takes the camera sees it; and the eiders are behind the boat at second
ten. The tower was raised for that reason as well as for its stair.

**Why.** No request is open. This is the roadmap's first chapter, "the other insides",
paired, as it asked, with the part of the second that shows in `hero`.

**Cost**, from the gate: desktop 125 draws of 160 (125 before) and 636k triangles of
800k (633k). A phone 86 draws of 100 and 238k of 300k (86, 236k). No draw call was
added: the insides are the hearth's one mesh, the birds the gulls'. Programs 34 of 40.
No new colour, no lib-stack entry. Tests: 439 (402 before).

**Not done, and known.** The stair is not climbed: fly. Both lamps burn all day. A
phone gets four scarfs, four eiders and plainer rooms. Boulders, the pier's sides and
the skerry are still walked through.

**Next.** The noost: an older boat hauled up by the pier's root, a bothy for the gear,
the catch in the small boat and the rack filling. Then the sea's birds on the wing.
