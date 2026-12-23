# Vision

What this world is for, and where it is going. Two voices: the owner's constraints, which hold
whatever the direction becomes, and the direction itself, which the curator writes and keeps.

## Constraints (the owner's)

The curator works within these and does not rewrite this section.

- **One place, growing.** Each day adds to or deepens the world that is already there. Nothing is
  thrown away for novelty; what stops working is reshaped, not replaced.
- **Made from code.** Shapes, colours, textures and motion are generated. A binary asset is the
  rare exception, small, and argued for in the journal.
- **It runs on a phone.** The mobile tier gets the same world, with fewer of things. A change
  that only looks right on a desktop is not finished.
- **It needs nothing but itself.** No network, no account, no storage a visitor would miss.
- **Quiet by default.** A visitor who touches nothing gets a slow tour of somewhere worth
  looking at. Taking the camera is an invitation, not a requirement.
- **A place anyone can visit.** Nothing violent, sexual or hateful. No real people, brands or
  logos.

## Direction (the curator's)

**What this place is.** A small northern island that someone walked before you. Nobody is ever
seen on it, only what they left: first a ring of stones on the shoulder, an avenue of them up the
brae to it, then stones stacked on the summit, later a path along the avenue, a shelter, a light.
A stranger should know it as "the island with the cairn"; under it a house, its
door open on the fire, a boat, washing on a line, and still nobody.
Beside the landing a pier of the house's stone runs out to deep water, a round tower on its
head, a stair in it up to a lantern somebody lights at sunset: a small boat in its lee, aground
when the tide is out, creels, nets drying on poles; past it a ship's bones on the strand, her stem and her mast's stump standing. Over the landing the catch dries on flakes up the brae, tier over tier, gulls over it. The bay shelves:
the ebb bares a broad strand either side of the pier, and waders work its edge. Across
the burn's mouth a yair, a crescent of dry wall the flood covers, holds a pool at the
ebb, a heron in it, gulls over it. Over the bay on the west beach a böd for the
gear, an old boat in a noost dug into the bank, a way over the burn's stepping stones; past
it the kelp burns in kilns at the beach's top, its smoke rolling up the brae. A
burn rises at a kerbed spring under the cairn and comes down the brae to the sea by the
landing: why the house, the fold and the landing are where they are. Above the
fold it turns a mill no bigger than a byre, its door open. The
barley is mostly cut: its stacks stand roped before the door, one still building, and
a kiln smokes on the shelf by the fold. On the moss on the shoulder the peat is cut in
banks: the day's peats drying on top, last week's in rickles, the spade left standing,
a road down the brae to the stack at the house's wall.
Beside the house is the island's only wood,
birch, bent by the wind, its leaves mostly gold and coming down; the trees nearest the door
are stumps, and their logs are stacked under the eave. Below the house is the ground they
worked: a field of rigs, barley and potatoes, walled round with the stones that came out of it,
its gate left open; a fold across the path; and the head-dyke that keeps both from the hill,
running down into the sea. Its sheep are on the hill, four penned in the fold.
Higher, wild geese go over, bound south. Off
the east shore a skerry the tide never covers has a mark on it, seals on its slabs,
and scarfs drying their wings; eiders raft under it. Off the south-west point the sea has cut a stack from the
land, turf on its top nobody has stood on, fulmars on it; beside
it a door holed through the last of the ness. Gannets fish the bay; scarfs go over low. It lies off a mountain coast to the north-west, which
the sun goes down behind into the haar lying in the sound.

**Mood and light.** One day at the year's back end in the north, turning once in the time the tour takes, so
every stop has its hour. The visit opens on the last of a clear, cool afternoon: a low sun over
the western shoulder, the land in long shadow under an apricot sky. It sets as the tour comes in
to the landing; the walk up is dusk, the lamp and the window lit; the cairn
stands under the first stars; a full moon, never high, lays its path on the sea, and the
merry dancers come and go low in the north; then first
light, a rose sunrise, and round by a short bright noon to the gold again. The
air is moving but gentle: things sway, nothing thrashes. Calm, a little lonely, never bleak:
the night is blue, not black, and there is always a light to see by.

**Palette.** A handful, all in `src/world/shared/palette.ts`. Cool sky blues and a pale horizon
for distance. Moss and dry-straw greens for the living ground. Warm sand at the edge. Grey stone:
darker for what lies where it fell (`rock`), paler for what a hand has placed (`cairn`). One cold
white (`foam`), where the sea runs out on the land, as the snow, on the far land and the island's own, and on the gulls and gannets. Bare earth (`path`), sand's duller kin,
only where feet have worn the grass away. Two warm notes, both reserved for light itself: the
sun's cream, and the deeper amber of a flame someone lit (`lamp`): the lamps, the fires, and the roads
they lay on the water.
One cold green that is nobody's (`aurora`), the merry dancers', a rose over it. One olive brown that is the sea's (`wrack`): weed, where the tide covers or carried up to burn. Clouds have no colour of their own. Rain and the haar are the same; smoke is a little sky, the peat's reek blue, the kelp's white.
One dark brown that is the moss's own (`peat`), wet in the cut; dried, it goes toward bare earth. Weathered wood (`timber`) for what
came by sea and did not grow here; tarred near black where it
keeps the water out, and a net's brown where bark has steeped it. Cloth is the flock's own
wool, undyed, greyed by salt in the sail; linen is that cream gone toward stone, split fish toward sand. One pale thing that grows: birch `bark`, near white, scarred with the
rock's grey taken almost to black; its leaves the meadow's greens going over to a riper gold (`leaf`), its cut
wood the bark warmed. One thing sown, `barley`, a pale green-gold, only on the rigs, and
bleached where it is cut (stubble, stooks, stacks), dulled toward earth where it thatches; the potatoes the meadow's green
gone darker.
The hill above the head-dyke wears one colour the meadow does not: `heather`, a dusky mauve,
in bloom on the moor and only there; and under it, on the lower hill, the
dying bracken's rust (`bracken`), in beds between the grazing, never where heather grows. The flock's wool is its own: a dull cream white (`fleece`), a brown (`moorit`) for a few, and
the near black of their faces and legs (`face`), which a black sheep is all over, and the
starlings and the scarfs are too. And one dyed
thing, a worn red (`pennant`): cloth made only to be seen
from the water, and never more than a scrap of it. A new colour needs a job none of these does.

**Motifs.**
- *Placed stone.* Cairns and markers are boulders, stacked. A wall is flagstone split
  and laid on its bed (`shared/stonework.ts`): level courses, joints in shade, lichen
  south, moss north; a turf roof; a dyke's cope on edge. The oldest are slabs set on
  end, gone grey: the ring, tallest across from the path; the avenue. Not a ruin.
- *Wind.* One shared signal everything that bends reads. Steady and gentle.
- *Cloth.* The wind's loudest voice, hung out and left: the sail, the washing
  on its line, the nets, the pennant. It hangs in folds that travel and never
  thrash, and it is thin: a low sun comes through it.
- *What grows.* Grass, and birch: one wood on low ground. A tree is a pale trunk and a
  few lumps of leaves.
- *The high air.* A thin mackerel sky over the low clouds, combed by another wind.
  Its ice rings a low sun and the moon, a mock sun at either hand.
- *The shafts.* A low sun's light seen in the haze: rays between what stands beside
  it, the hill's shadow under them. The moon's, fainter.
- *Showers.* A few clouds trail rain: one in the sound as the visit opens. What they
  leave (`world.weather`): stone shining, puddles, run-off, the burn in spate. A bow.
- *The squall.* The snow's showers going north as the visit opens: towers dark from
  the foot, lit at the head, a veil under.
- *The big snow* (`world.snow`). A shower lays it to the tide's mark, a pack
  (`shared/snowpack.ts`): round on the land, wind-cut, blue in shade, glinting,
  lighting walls from below; drifts by every dyke. The morning's sun takes it.
- *The frost* (`world.frost`): a hoar on what a low sun has left, green through it;
  all over from dusk to first light, puddles iced.
- *The moor.* Above the worked ground the hill is heather, in patches: low faceted
  bushes on a mauve ground.
- *The hour.* The other shared signal (`world.day`): the sun, and from it the sky, the
  light, the haze, the sea. The lamps are somebody's, lit at dusk.
- *The tide.* The sea's clock (`world.tide`): out as the visit opens, twice a day. It
  bares the strand: runnels holding the sky, weed on every stone below the mark.
- *The line between.* Shore, ridge, horizon: edges are where the detail goes.
- *The sea gives back.* A mirror, shaken by its ripples, where the ice leaves it open.
- *The ground swell.* Long backs from a far storm: they bend the mirror and break
  white on all that stands in it, to its size, where the ice lets them.
- *Distance.* What is far is seen through air: fainter, bluer.
- *The flock.* Sheep, never people: grazing, looking round;
  lying down as the sun goes. A faceted woolsack, a dark head and four sticks.
- *The starlings.* One cloud, never a bird you can pick out: it folds and darkens
  where they bunch. Into the walls at sunset, away at first light.
- *The seals.* Pale lumps on dark rock; one shows its head.
- *The stack.* What the sea leaves of the land: a pillar in beds, a holed fin, stumps.
- *The gannets.* White, black-handed, high; one folds and dives.
- *The haar.* Sea fog in long banks on the water: in as the sun goes down, over the
  bay's low ground at night, burnt off by noon.
- *The sea smoke.* In the hard cold the open sea steams: wisps, gold against a low sun.
- *The pack* (`shared/floes.ts`). The bay frozen in pancakes packed edge to edge,
  rims rucked up and lit on the sun's side, middles flooded grey, slush in the
  cracks, leads dark through it, out into the sound in fields; plates the ebb
  leaves on the strand; the burn skinned where it runs slow. It takes the break
  out of the swell: what spray there was is a glaze on every rock in the sea,
  icicles under it, high up the stack's weather face; an ice foot at the tide's mark.
- *The diamond dust* (`frost.dust`). The air freezes too: a crystal glints round
  the eye as it turns, a pillar stands over the low sun, and at night over every lamp.
- *The fishing.* Gear left, never anyone at it: a pier and its light, nets that
  stir, the yair, an old boat roped down, fish split on flakes.
- *Fresh water.* One burn, found by the land's fall: white where it is steep, a pool by
  the fold.
- *Work left running.* The mill turns, the kiln smokes, the kelp burns, the spade stands in the bank:
  somebody is about, and is never seen.
- *Inside.* A room is lit by its own fire and the day at its door: amber within.
- *The year.* Its back end: harvest, the birches gold, the bracken rust, snow on the top.
- *The longest night.* The round is lit: lanterns of ice along the pier, up the path,
  home by the peat road, amber on the snow; a fire in the ring.
- *Facets for form, real light.* Low-poly, few colours; each stuff takes the
  light as it does: grain, relief, snow's glow.

**What it is not.** Not a game: no score, no quest, no characters. Not tropical, not
fantasy, no ruins but the sea's, no magic glow. Not busy: every added thing leaves the picture as quiet
as it was. Its shapes are facets; its light aims to be real.

## Where it starts

An island in open water under a clear sky: grass, sand, rock. A place to begin from.
