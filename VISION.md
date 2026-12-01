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
seen on it, only what they left: stones stacked on the summit, later a path, a shelter, a light.
A stranger should know it as "the island with the cairn"; under it now is a house, its
door open on the fire, a boat at anchor, washing on a line, and still nobody.
Of an afternoon the boat is away: a round of the bay under sail, and home past the skerry
as the visit opens, gulls over her, to round up at her anchor before the lamp is lit.
Beside the landing a pier of the house's stone runs out to deep water, a round tower on its
head with a lantern somebody lights at sunset: a small boat in its lee, aground when the
tide is out, creels, nets drying on poles, fish on a rack, gulls over it. The bay shelves:
the ebb bares a broad strand either side of the pier, and waders work its edge. A
burn rises at a kerbed spring under the cairn and comes down the brae to the sea beside the
landing: the reason the house, the fold and the landing are where they are. Above the
fold it goes under a mill no bigger than a byre, and turns the wheel under its floor. The
barley is mostly cut: its stacks stand roped before the door, one still building, and
a kiln smokes on the shelf by the fold. On the moss on the shoulder the peat is cut in
banks: the day's peats drying on top, last week's in rickles, the spade left standing,
a road down the brae to the stack at the house's wall.
Beside the house is the only wood on the island,
birch, bent by the wind, its leaves mostly gold and coming down; the trees nearest the door
are stumps, and their logs are stacked under the eave. Below the house is the ground they
worked: a field of rigs, barley and potatoes, walled round with the stones that came out of it,
its gate left open; a fold across the path; and the head-dyke that keeps both from the hill,
running down into the sea. Its sheep are on the hill; four are penned in the fold. The starlings come in
over the sea of an evening, wheel over the brae in one cloud, and roost in the head-dyke.
Higher, wild geese go over, bound south. Off
the east shore a skerry the tide never covers has a small mark on it, and seals on its slabs,
never nearer than that. It lies off a mountain coast in the haze to the north-west, which
the sun goes down behind.

**Mood and light.** One day at the summer's end in the north, turning once in the time the tour takes, so
every stop has its hour. The visit opens on the last of a clear, cool afternoon: a low sun over
the western shoulder, the land in long shadow under an apricot sky. It sets as the tour comes in
to the landing; the walk up is dusk, and the lamp and the window come into their own; the cairn
stands under the first stars; a full moon, never high, lays its path on the sea, and the
merry dancers come and go low in the north; then first
light, a rose sunrise, the morning, and round by a short bright noon to the gold again. The
air is moving but gentle: things sway, nothing thrashes. Calm, a little lonely, never bleak:
the night is blue, not black, and there is always a light to see by.

**Palette.** A handful, all in `src/world/shared/palette.ts`. Cool sky blues and a pale horizon
for distance. Moss and dry-straw greens for the living ground. Warm sand at the edge. Grey stone:
darker for what lies where it fell (`rock`), paler for what a hand has placed (`cairn`). One cold
white (`foam`), where the sea runs out on the land, as first snow on the far tops, and on the gulls. Bare earth (`path`), sand's duller kin,
only where feet have worn the grass away. Two warm notes, both reserved for light itself: the
sun's cream, and the deeper amber of a flame someone lit (`lamp`): the shelter's lamp, the
light at the pier's head and the boat's riding light, and the roads they lay on the water.
One cold green that is nobody's (`aurora`), the merry dancers', a rose over it. One olive brown that is the sea's (`wrack`): weed, only where the tide covers. The bow has none: it is the island's own, in the rain's order. Clouds have no colour of their own: the sun's cream where they are
lit, the sky's blues where they are not. Rain is the same; smoke is a little sky, the peat's reek blue.
One dark brown that is the moss's own (`peat`), wet in the cut; dried, it goes toward bare earth. Weathered wood (`timber`) for what
came by sea and did not grow here: the boat, its oars, its mast; tarred near black where it
keeps the water out, and a net's brown where bark has steeped it. Cloth is the flock's own
wool, undyed, greyed by salt in the sail; linen is the same cream gone toward stone. One pale thing that grows: birch `bark`, near white, scarred with the
rock's grey taken almost to black; its leaves are the meadow's own two greens, going over to the barley's gold made riper (`leaf`), and its cut
wood the bark's colour warmed. One thing sown, `barley`, a pale green-gold, only on the rigs, and
bleached where it is cut (stubble, stooks, stacks), dulled toward earth where it thatches; the potatoes beside it are the meadow's green
gone darker, the furrows bare earth turned darker still.
The hill above the head-dyke wears one colour the meadow does not: `heather`, a dusky mauve,
in bloom on the moor and only there; and under it, on the lower hill, the
dying bracken's rust (`bracken`), in beds between the grazing, never where heather grows. The flock's wool is its own: a dull cream white (`fleece`), a brown (`moorit`) for a few, and
the near black of their faces and legs (`face`), which a black sheep is all over, and the
starlings are too. And one dyed
thing, a worn red (`pennant`): cloth made only to be seen
from the water, and never more than a scrap of it. A new colour needs a job none of these does.
The sky's few roles (zenith, horizon, light, fill, ground) are blended over five hours
(`HOURS`) by the sun's height. At night the light is the moon's cold blue-white, which the stars share.

**Motifs.**
- *Placed stone.* Cairns, markers, walls: the same boulder shape, stacked on purpose. A house
  wall is laid in level courses with its corners locked; a roof is the hill's own turf. A field
  dyke rides the land, three courses and a cope set on edge.
- *Wind.* One shared signal that grass, water, clouds, smoke, a boat at its anchor, every
  birch and the barley all read. Steady and gentle; what shows it is that everything
  answers to it together.
- *Cloth.* The wind's loudest voice, hung out and left: the sail slack on its yard, blankets
  and a shirt on the line, the nets, the pennant. It hangs in folds that travel and never
  thrash, and it is thin: a low sun comes through it, warmer.
- *What grows.* Grass, and birch. One wood, where the ground is low and gentle, thinning to
  scrub at its edge; none on the cairn's hill. A tree is a pale
  trunk and a few faceted lumps of leaves, never a model of a tree.
- *The high air.* Over the low clouds a thin mackerel sky, combed into streaks by a wind
  aloft that turns from the one below; it thins at night so the stars show between.
  Its ice rings a low sun, and the moon, with a mock sun at either hand.
- *Showers.* A few heavier clouds trail rain. One is in the sound as the visit opens;
  another has just gone over. What they leave is one signal (`world.weather`): stone and
  turf dark and shining with the sky, puddles on the path, threads in the furrows, white
  run-off down the steep faces, the burn in spate, the sea pocked under them. Opposite a
  low sun a bow stands in their rain, whole or a piece of one.
- *The moor.* Above the worked ground the hill is heather, in patches, thickest on the
  tops: low faceted bushes on a mauve ground.
- *The hour.* The other shared signal (`world.day`): where the sun is, and from that the
  sky, the one light and its shadows, the haze, the sea's colours and the clouds'. Sun and
  moon are one light; the lamps are the only lights that are somebody's, lit at dusk.
- *The tide.* The sea's own clock (`world.tide`): it falls a fathom and comes back twice in
  the day, and is out as the visit opens. It bares the strand: damp bars, runnels that hold
  the sky, the burn fanned out over it, weed on every stone below the mark, tangle beyond.
- *The waders.* Small grey birds, long in leg and bill, in parties at the tide's edge:
  down the sand after it, back up before it, at roost when the sea has their ground.
- *The line between.* Shore, ridge, horizon: edges are where the detail goes.
- *The sea gives back.* The water is a mirror, shaken by its ripples and a low swell: the
  island and the sky lie upside down in it, and the lamp at night. It breaks white round
  whatever stands in it, and wets the sand it runs back off.
- *Distance.* What is far is seen through air: fainter, bluer, into the sky on that side.
- *The flock.* Sheep, never people: grazing, looking round, walking a few strides round
  their heft; lying down as the sun goes. A faceted woolsack, a dark head and four sticks.
  Their trods are worn into the turf, fainter than the path.
- *The starlings.* One cloud, never a bird you can pick out: it folds, stretches and
  darkens where they bunch. In after noon, into the walls at sunset, away at first light.
- *The geese.* Overhead: a ragged chevron behind one bird, out of the north and gone.
- *The seals.* The flock's opposite number: pale lumps on dark rock; one shows its head
  in the water and is gone.
- *The fishing.* Gear left to dry, never anyone at it: a pier laid like a house wall, a
  light on its head, nets that stir, a boat to row out in. Gulls over the bay. The boat
  herself goes and comes back: her sail full, a white wake, the gulls behind her.
- *Fresh water.* One burn, found by the land's fall: white where it is steep, a pool by
  the fold.
- *Work left running.* The mill turns, the kiln smokes, the spade stands in the bank, a stack is
  half built with the sledge beside it: somebody is about, and is never seen.
- *Inside.* A room is lit by its own fire and by the day at its door, never by the sun:
  amber at the hearth, cooler by the door. What is in it is what somebody uses.
- *The year.* Its back end, turning with the work: harvest, the birches gold from the
  outside in, their leaves down under them, the bracken gone to rust.
- *The sward.* Grass by the blade where the visitor stands; far off, the land's grain.
- *Facets for form, grain for surface.* Low-poly and flat-shaded, few colours; a texture on
  every surface: noise in the shader, never a photograph, grain and relief and no colour.

**What it is not.** Not a game: no score, no quest, no characters. Not tropical, not
fantasy, no ruins, no magic glow. Not busy: every added thing leaves the picture as quiet
as it found it. Not photoreal: its textures stop at grain.

**The chapters ahead.** Each is one day's major update. The journal holds the ones done;
the last was the boat's round of the bay. Next: the other insides.

## Where it starts

A small island in open water under a clear sky: grass, sand, rock, boulders, tufts.
Deliberately plain: a place to begin from, not a style to keep.
