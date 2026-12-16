# Roadmap

The curator's own rolling plan. Each run removes what it did, adds what it learned, and keeps
this short.

## Next

Each item is one day: a whole chapter, complete, plain in `hero` (no room left: the
water is a strip, the headland's foot is the haar's, the sky the shafts', its left
edge the stack's, the hill's top the snow's, the strand the wreck's).

1. **What `hero` cannot hold.** The next big things want their own postcard and a
   thumbnail of their own (a framework day: a second picture).
2. **The swell on the land beyond**: surf at the mainland's foot. (The island's shore
   shelves: no rock for spray; the ness has no cliff top for a gloup.)
3. **The light comes down**: the shafts' rays from the dome's own ripples; pools of
   light on the sea under them; the haar and the smoke lit where one crosses.
4. **The cold**: the far tops whitened by the same fall; drifts in the lee of the
   dykes; ice on the peat floors and the puddles at first light; the trods trodden.

Leftovers: the window's light on the grass, a meteor, a moonbow; water in the peat
floors; birds on the wreck; waders that rise and wheel; eiders that dive; sand that reads as sand in
`hero`; dew where the haar lay; a lasting wake; a stair climbed; a lamp in the böd;
a second colour of dawn; tangle that sways; a scythe on the dyke, a kailyard.

## Known problems

- **The snow is one line for the whole island** (`shared/snow.ts`): `SNOW_LINE` fresh,
  thawing up to `SNOW_GONE`; a shower over any of it lays it, as the wet. What is lit
  takes it by height and facet (`lies`), the land by its slope, trodden off the path;
  clumps and blades on their crowns (`over`); what sheds, none. No aspect, no drift.
  The far tops are baked (`beyond.ts`). Flakes (`features/flurry`) fall round the eye
  over the line only: the 39th program, made when they first fall.
- **The ring is the sky's** (`shared/halo.ts`), tuned on `hero` at second ten. It lights nothing.
- **The bow is drawn round the camera** (`features/bow`, `shared/bow.ts`), in the rain
  of two typed showers (`ASTERN`, `MORNING` in `clouds/showers.ts`): a foot of it in
  `seaward` and `ridge` at second ten, all of it over the cairn from `east` and
  `skerry` at `--t 239` (tests).

- **The moss is typed in to fit `hero`** (`BANKS`, `ROAD`, `BY_KILN` in `shared/peats.ts`):
  three banks on the shoulder, every face looking at its camera (a test). The cut is
  real (`openTheFloor`); the road home is the path's own search (`findWay`). The leg
  out of `peats` is slow.

- **The tide is one level for the whole sea** (`shared/tide.ts`): `RANGE` 1.2 under high
  water at second ten (`LOW_AT`), twice in `DAY`: the sea only falls from high water.
  `RANGE` is what the boat's berth allows (a test).
- **The strand is the bottom lifted, in two typed bays** (`BAYS` in `shared/strand.ts`,
  asked by `ground.heightAt`): under high water only. The east bay stops short of the
  boat's swing (two tests, 0.1 to spare). The boulders keep the old bottom (`ground.bare`).
- **Wet sand** (`terrain/wet.ts`): drained by height over the sea (`DRAINS`), typed for
  this bay. Toward the sun it is as pale as the sea: what says sand in `hero` is the
  birds and the runnels.
- **The yair is typed in** (`SITE`, `FENCE` in `shared/yair.ts`) across the burn's mouth;
  its arms end at the beach's crest, which is found. Stones and stakes are the pier's
  meshes, its birds the pier's gulls' (`Guests`); a phone's net is still. The pool is a
  rule in the land's shader (`heldByTheYair`). The heron keeps one line (`wade`).
- **The waders keep to lines** (`shared/waders.ts`) down the strand, the sea's edge asked
  of a smoothed, tilted copy of the land (`fallAlong`). They never fly. No line crosses
  the yair (`OFF_WALL`); their stream (`waders:c`) was picked by the tests.
- **The foreshore is three rules** (`shared/shore.ts`): weed on every `stone()` below high
  water; on the land's rock, in clumps on its sand, and a line cast up (`terrain/land.ts`);
  tangle under low water (`water/shader.ts`).
- What stands in the sea tells it for high water and for low (`wash.stand`). The views'
  heights and the tour's are over high water; a visitor's floor is the tide's
  (`RigEnv.sea`). The far shores, the seals, the gulls and the nets keep no tide.

- **The wood is typed in to fit `hero`** (`HEART`, `REACH` in `shared/wood.ts`): right of the
  house, clear of the cairn's hill. Which trees stand is a rule.
- **The infield is typed in to fit `hero`** (`FIELD`, `HEAD`, `FOLD` in `shared/infield.ts`).
  Tests keep its walls off the path, the house, every tree and every low camera.
- **What is solid is a list** (`world/solids.ts`, `shared/solid.ts`): the house, the mill,
  the tower, the dykes, the kiln, the stacks, the cairn and the trunks hold a walker;
  the two floors and the pier's deck are stood on. Not solid: boulders, the pier's
  sides, the yair, the skerry, stumps, the flakes, the kelp. The stair is not climbed.
- **The afternoon's legs are as short as they go** (33 degrees a second of 35). A stop
  after `ridge` adds its time to `DAY` (`haar` did); one before it moves the morning. A
  far look-point bends the leg before it into a whip: keep it near, on the same line.
- Nothing knows a tree is there but the boulders. The crowns are lit as if half turned
  to the sky (`SKYWARD` in `wood/timber.ts`), and throw no dappled shade.

- Flown legs keep five units over the ground, blind to what stands on it.
- `landing` and `climb` are typed in at the path's foot and 68 units up it: move them with
  `LANDING_BEARING` (`shared/path.ts`).
- The shelter's site (`shared/shelter.ts`) and its postcard are typed in; how it sits is read
  from the land. The lamp casts no shadow.
- **The room is the house's** (`features/hearth`; `ROOM_*` in `shared/shelter.ts`): one
  unlit mesh for every inside, its light worked out a corner (`Interior`). No shadow
  inside; no fire lights anything past its door. Rain and leaves fall through roofs.
- **The geese are typed in to fit `hero`** (`SKEINS` in `shared/geese.ts`). They never land.
- **Her round is typed in to fit `hero` and the tour** (`ROUND`, `HOME_AT` in
  `boat/voyage.ts`): away 105 seconds, home at second 17.5; tests hold her off what is
  in the bay. Her wake is the last nine seconds of her way (`wash.trail`).
- **Cloth and feathers let light through** (`letThrough` in `shared/lit.ts`): the sail,
  the washing and every bird of the gulls' mesh, not the pennant or the nets.
- **The böd and the noost are typed in to fit `hero`** (`BOD_SITE`, `NOOST` in
  `shared/noost.ts`), left of the tower. The böd's door stays shut. The noost is the land
  left out (`openTheFloor`); the old boat is the hull at 0.72. All in the pier's meshes.
- **The kelp is typed in to fit `hero`** (`KILNS` in `shared/kelp.ts`): three kilns, two
  burning. The smoke is the
  island's one mesh and rolls up the brae (`floor`, `CLEAR`): too far east it lies under
  `summit`, too far west the leg from `island` to `shore` flies into it (tests). Not solid.
- **The washing line is typed in to fit `hero`** (`GREEN` in `shared/washing.ts`). The
  flock is told (`clutter`); a visitor is not.
- **The pier is typed in to fit `hero`** (`JETTY`, `NETS`, `RACK`, `TENDER` in
  `shared/pier.ts`), short of the boat's swing; the boat moved for it (`ASIDE`; tests).
- A phone's gate, stooks, sheep's heads and small boat throw no shadow; its sea gives back
  no boulder, pennant, smoke or waymark. A phone's puffs (smoke, haar) are dodecahedra.
- **The catch is typed in to fit `hero`** (`FLAKES` in `shared/catch.ts`): three flakes
  on the brae right of the tower, in the hill's shadow at second ten. Timber, stones and gulls are the
  pier's (`catch-gulls.ts`); the fish are one mesh in the sail's program, drawn to the
  hour's count (`hungAt`). Not solid.
  The yair's gulls fly lower (`HEIGHT`), under the leg from `catch` to `flock`.
- **The light's tower is the pier's** (`pier/tower.ts`); stair and lantern are the
  hearth's mesh. The lamp is a second point light (`pier/beacon.ts`).
- **The haar is typed in** (`BANKS` in `shared/haar.ts`): six banks of flattened puffs,
  `sound` across the headland's foot in `hero` at second ten (a test); `haarAt` of the
  sun's height, and the night's mist on the bay's low ground (`mistAt`). Tests keep the
  tour out of both. Opaque; the sea gives back a 20-facet copy.
- The clouds' shadow and the sun's shadow map do not know each other (`REACH`).
- `HEAD_START` in `shared/wind.ts` was picked by looking at second ten: the low sun stands
  clear of the clouds in `hero`. Change the clouds, the wind or the sun's place then and
  pick it again, and the first shower's `OPENING` with it.

- **The day is typed in to fit the tour.** `DAY` in `shared/daylight.ts` is the loop's length
  (487 s; the tide is half of it). `NIGHT`
  and `TURNED` hold the stops from `landing` to `ridge` at their hours, and `TEN` holds
  second ten's sun; the rest follow. `ridge` is half a degree after sunrise.
- Every thumbnail is taken at second ten: the gallery never shows the night. A second
  picture of an iteration is a framework day.
- At the handover (sun seven degrees down) nothing casts a shadow for a few seconds.
- The haze on the island is the horizon's one colour; only the sea and the land beyond fade
  into the glow on the sun's side (`features/beyond`; for all: `shown` in `shared/lit.ts`).

- **The land beyond is typed in to fit `hero`** (`REACHES` in `shared/beyond.ts`). The
  headland's shoulder stops just short of the sun at second ten (a test): move the sun's
  place then, or `hero`, and retune it by printing the skyline as the test does.

- **The mirror draws the world twice** (`water/mirror.ts`), at half size (a third on a
  phone); what is many and small is kept out (`keepOutOfMirror`).
- `main.ts` reaches into three's backend (instance matrices): look again on a bump.
- **The sea is a sheet under the camera** (`water/sheet.ts`), lifted near it, held up
  `LIFT` over the shelf for the wash; the shader follows the sight line down once.
  The swell (`swell.ts`) is 0.21 at most, `TILT` shows it; the boat takes 0.38 (a
  test). Breakers are straight crests (`breakers.ts`), not bent to the shore.
- **The spray is the footings'** (`shared/spray.ts`): a burst a crest, heavier as a
  rock is wider (`heftOf`): the stack's column stands at second ten in `hero` by the
  hash's luck on the swell's phase. The door's surge is `shared/surge.ts`. All in the
  smoke's puffs and material; the skerry's postcard looks into it.
- **The wreck is typed in to fit `hero`** (`WRECK` in `shared/wreck.ts`): broadside to
  it in the pier's lee; tests hold her off the pier, the small boat and every camera.
  In the pier's gear mesh. Not solid; waders walk through her; no bird stands on her.
- What stands in the sea is told at build (`world.wash.stand`): `water` stays last in
  `index.ts` to hear it. The boat is three uniforms a step; the small boat is not told.

- **The hefts are typed in to fit `hero`** (`HEFTS` in `shared/flock.ts`). Which ground a
  sheep stands on is a rule (a test). Boulders are known once `rocks` has built.
- The flock lies down where it stood at sunset. The sheep do not walk their trods.

- **The skerry is typed in to fit `hero`** (`REEF` in `shared/skerry.ts`): bottom right,
  in the one free patch of water (a test). Its rocks are not land. The scarfs stand where
  `roosts` finds room (a test); they and every other sea bird are the pier's gulls' guests.
- **The gannets are typed in to fit `hero`** (`WHEEL`, `SHOAL` in `shared/gannets.ts`):
  round over the berth; every dive slants into one shoal off the pier's head, none
  while she goes out (`QUIET`). The string of scarfs (`WAY` in `shared/scarf-string.ts`) keeps south
  of every camera.

- **The heather is a rule, not a map** (`shared/moor.ts`): above a fifth of the relief, off
  slopes over 0.3, in noise patches. The land's colour and the bushes read it.
- **The high cloud lies on the dome** (`shared/cirrus.ts`): no parallax, no shadow.
  `COVER` and `OPACITY` tuned on `hero` at second ten; the night thins it.

- **The starlings are typed in to fit `hero`** (`OVER`, `LIE`, `ROOST_AT` in
  `shared/starlings.ts`): broadside to it at second ten (a test). Its round is its own
  (`LAP`); its times are the sun's height.

- **Every surface has a texture** (`shared/surface.ts`): noise worked out a fragment, no
  image. Still things read `inWorld`, moving ones `inItself`. The land decides sand, turf,
  heather and rock from `aLand` (`terrain/land.ts`). Each kind of finish is a program:
  a material made like an old one costs none.
- **Displacement is only the crags**: the land's vertices are pushed where it is rock
  (`aLand.w`), never where anything stands, nor near the burn.
- **The burn's course is the land's** (`shared/burn.ts`): it falls from `SPRING` (typed in to
  fit `hero`) and turns aside from the path and the landing's slip (`SHY`, `NEAR`). Its
  water lies on the land, which is not cut for it. The pool is a slow reach, not level.
- **The mill is typed in to fit `hero`** (`ABOVE_POOL`, `MILL_RACE` in `shared/mill.ts`),
  astride the burn. Its room is in the hearth's mesh; the slit (`WINDOW`) is typed so
  `hero` sees its lamp (a test). `grist` is low on a steep brae: a stop added before it
  moves the tour's sway there.
- **The yard is typed in to fit `hero`** (`KILN`, `STACKS` in `shared/yard.ts`): four
  stacks before the door, no room for a fifth. Tests hold it off everything else.
- **The back end of the year is three rules.** The turn (`TURNED` in `wood/birch.ts`), the
  bracken (`shared/bracken.ts`, sharing `aLand.z` with the heather) and the litter
  (`wood.litterAt`). The falling leaves (`wood/fall.ts`) are 720 matrices set on the CPU.
- **The grass is not planted** (`features/grass`): the same blades are gathered ahead of the
  camera (`PATCH`). Where it grows is one picture (`sward.ts`): move a wall or the path
  and it follows. Blades cast no shadow. Tufts are still planted.
- **The wet is one number for the whole island** (`shared/weather.ts`): a shower over any
  of it wets all of it, and it dries in some four minutes (`DRY`). `PASSED` in
  `clouds/showers.ts` is typed in to fit `hero` (a test). Nothing under a roof keeps dry.
  A wet face gives back the dome's colours (`skyGivenBack`), never a cloud or the land.
- **The run-off faces `hero`** (`TOWARD` in `shared/runoff.ts`): rills on steep high
  faces looking at its camera, in the burn's material, out of the mirror.
- **The showers are clouds** (`clouds/showers.ts`, `rain.ts`): five from a stream of
  their own, the first typed to stand left of the sun in `hero` at second ten (`OPENING`,
  a test), and three more typed. Rain is opaque streaks, and falls through roofs.
- **The shafts are a far thing drawn near** (`features/shafts`, `shared/shafts.ts`). The
  rays are read round the sun on the eye's sky each frame: low
  clouds from their shadow's picture, the high cloud from bars (`createVeil`), not the
  dome's ripples. In the world only the land's shadow (`createCeiling`: no house, tree,
  headland or stack) and the haze's layer (`LAYER`). Sixteen shells, eight on a phone;
  not in the mirror. `GLOW`, `DIM`, `VEIL`, `LOW_LIGHT` picked by looking.
- **The stack is typed in to fit `hero`** (`PILLAR`, `DOOR`, `STUMPS` in `shared/stack.ts`):
  left of the sun at second ten (a test). The rock is one instance in the boulders'
  program, the cap in the shelter roof's. Not solid. The leg in from `island` passes
  the door's landward end two over it (a test). On a phone the cap is not in the mirror.
- Triangles: desktop 88%, mobile 91%; draws 134 of 160 and 93 of 100. Programs 38 of 40
  (39 in a flurry). The next room on desktop is the land, drawn three times. On a phone no
  building's stones or dyke's cope throw a shadow, and none is in the mirror, nor the
  burn; no sea gives back a sheep's legs.
