# Roadmap

The curator's own rolling plan. Each run removes what it did, adds what it learned, and keeps
this short.

## Next

Each item is one day: a whole chapter, complete, plain in `hero` (little room: the
lights moved 6% of it).

1. **What `hero` cannot hold.** The next big things want their own postcard and a
   thumbnail of their own (a framework day: a second picture, of the night: every
   thumbnail is second ten's).
2. **The swell on the land beyond**: surf at the mainland's foot. (The island's shore
   shelves: no rock for spray, no cliff for a gloup.)
3. **The light comes down**: the shafts' rays from the dome's own ripples; pools of
   light on the sea under them; the haar and the smoke lit where one crosses.
4. **The squall comes round**: one of the weather's (`MOST_SHOWERS`), snowing as it
   crosses.
5. **The drifts**: snow blown into the lee of the dykes and the stones, lasting
   under the line; the far tops whitened by the same fall.

Leftovers: the lanterns' light on walls and stones, the window's on the snow, a meteor, a moonbow; ice on the burn; birds on the wreck; waders that rise and wheel; eiders that dive; dew where the
haar lay; a lamp in the böd; a scythe on the dyke, a kailyard.

## Known problems

- **The lights are the clock's** (`shared/lanterns.ts`): lit from `DAY - 24`, one every
  0.85 s (pier, path, ring, peat road), out from the last down from second 214. Each
  stands by a rule (`room`, `world.ts`). Ice and kerb are the waymarks' mesh; the flames
  one unlit mesh with the doorway's lamp, drawn by range; their light is on the land
  only (the path's picture). The fire is the hearth's mesh, never out, its light a third
  point light; `FIRE` keeps it and its smoke off the tour (tests).

- **The frost is the hour's** (`shared/frost.ts`): on faces turned from the sun, all of
  them from dusk, off lit ones 40 s after sunrise; blind to cast shadow. The land's is a
  mottle (`RIME_*`, `terrain/land.ts`) tuned on `hero`: a phone reads whiter.

- **The snow is one line for the whole island** (`shared/snow.ts`): `SNOW_LINE` fresh,
  thawing up to `SNOW_GONE`; a shower over any of it lays it, as the wet. What is lit
  takes it by height and facet (`lies`), the land by its slope, trodden off the path;
  clumps and blades on their crowns (`over`); what sheds, none. No aspect, no drift.
  The far tops are baked (`beyond.ts`). Flakes (`features/flurry`) fall round the eye
  over the line only: a program made when they first fall.
- **The sea smoke is round the eye** (`features/sea-smoke`): three lattices of strips in one
  mesh (`LAYERS`), by the frost's hardness (`smokingAt`), over water by its own copy of the
  land's height. Not in the mirror.
- **The bow is drawn round the camera** (`features/bow`, `shared/bow.ts`), in the rain
  of two typed showers (`ASTERN`, `MORNING` in `clouds/showers.ts`): a foot of it in
  `seaward` and `ridge` at second ten, all of it over the cairn from `east` and
  `skerry` at `--t 239` (tests).

- **The moss is typed in to fit `hero`** (`BANKS`, `ROAD`, `BY_KILN` in `shared/peats.ts`):
  three banks on the shoulder, every face looking at its camera (a test). The cut is
  real (`openTheFloor`); the road home is the path's own search (`findWay`).

- **The tide is one level for the whole sea** (`shared/tide.ts`): `RANGE` 1.2 under high
  water at second ten (`LOW_AT`), twice in `DAY`: the sea only falls from high water.
  `RANGE` is what the boat's berth allows (a test).
- **The strand is the bottom lifted, in two typed bays** (`BAYS` in `shared/strand.ts`,
  asked by `ground.heightAt`): under high water only. The east bay stops short of the
  boat's swing (two tests, 0.1 to spare). The boulders keep the old bottom (`ground.bare`).
- **Wet sand** (`terrain/wet.ts`): drained by height (`DRAINS`), typed for this bay.
- **The yair is typed in** (`SITE`, `FENCE` in `shared/yair.ts`); in the pier's meshes and
  gulls (`Guests`). The pool is a rule in the land's shader (`heldByTheYair`).
- **The waders keep to lines** (`shared/waders.ts`) down the strand, the sea's edge asked
  of a smoothed, tilted copy of the land (`fallAlong`). They never fly. No line crosses
  the yair (`OFF_WALL`); their stream (`waders:c`) was picked by the tests.
- **The foreshore is three rules** (`shared/shore.ts`): weed on stones and rock below high
  water, a cast-up line (`terrain/land.ts`), tangle under low water (`water/shader.ts`).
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
  sides, the yair, the skerry, stumps, the flakes, the kelp.
- **The afternoon's legs are as short as they go** (33 degrees a second of 35). A stop
  after `ridge` adds its time to `DAY` (`haar` did); one before it moves the morning. A
  far look-point bends the leg before it into a whip: keep it near, on the same line.

- `landing` and `climb` are typed in at the path's foot and 68 units up it: move them with
  `LANDING_BEARING` (`shared/path.ts`).
- The shelter's site (`shared/shelter.ts`) and its postcard are typed in; how it sits is read
  from the land. The lamp casts no shadow.
- **The room is the house's** (`features/hearth`; `ROOM_*` in `shared/shelter.ts`): one
  unlit mesh for every inside, its light worked out a corner (`Interior`). No shadow
  inside; no fire lights anything past its door. Leaves fall through roofs.
- **The geese are typed in to fit `hero`** (`SKEINS` in `shared/geese.ts`). They never land.
- **The ring is typed in to fit `hero`** (`RING`, `WAYS_IN` in `shared/ring.ts`): on the
  plateau east of the cairn, three ways in (the path's, the moss's, the low sun's at second
  ten); the avenue is five pairs along the path, two either side of its line. Solid,
  grazed round; the cairn's program. Tests keep it off the path, the banks, the burn,
  every postcard and the tour. Only the far stones' tops and the avenue show in `hero`.
- **The tour's sway is the clock's** (`rig/tour.ts`): a stop added before `grist` moves
  it into the brae unless the time added is about 6.5 s or 18-27 s (`ring` took 6.5).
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
  no boulder, pennant, smoke or waymark. A phone's smoke and spray are icosahedra.
- **The catch is typed in to fit `hero`** (`FLAKES` in `shared/catch.ts`): three flakes
  on the brae right of the tower, in the hill's shadow at second ten. Timber, stones and gulls are the
  pier's (`catch-gulls.ts`); the fish are one mesh in the sail's program, drawn to the
  hour's count (`hungAt`). Not solid.
  The yair's gulls fly lower (`HEIGHT`), under the leg from `catch` to `flock`.
- **The light's tower is the pier's** (`pier/tower.ts`); stair and lantern are the
  hearth's mesh. The lamp is a second point light (`pier/beacon.ts`).
- **The haar is typed in** (`BANKS` in `shared/haar.ts`): six banks, `sound` across the
  headland's foot in `hero` (a test); `haarAt` the sun's height, `mistAt` the night's.
- The clouds' shadow and the sun's shadow map do not know each other (`REACH`).
- `HEAD_START` (`shared/wind.ts`) keeps the low sun clear of cloud in `hero` at second ten:
  change the clouds, wind or sun and pick it again, and `OPENING` with it.

- `main.ts` reaches into three's backend (instance matrices): look again on a bump.

- **The day is typed in to fit the tour.** `DAY` in `shared/daylight.ts` is the loop's length
  (494 s; the tide is half of it). `NIGHT`
  and `TURNED` hold the stops from `landing` to `ridge` at their hours, and `TEN` holds
  second ten's sun; the rest follow. `ridge` is half a degree after sunrise.
- The haze on the island is the horizon's one colour; only the sea and the land beyond fade
  into the glow on the sun's side (`features/beyond`; for all: `shown` in `shared/lit.ts`).

- **The land beyond is typed in to fit `hero`** (`REACHES` in `shared/beyond.ts`). The
  headland's shoulder stops just short of the sun at second ten (a test): move the sun's
  place then, or `hero`, and retune it by printing the skyline as the test does.

- **The mirror draws the world twice** (`water/mirror.ts`), at half size (a third on a
  phone); what is many and small is kept out (`keepOutOfMirror`).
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

- **Every surface has a texture** (`shared/surface.ts`): noise a fragment, no image; still
  things `inWorld`, moving ones `inItself`. Each finish is a program: copy an old one.
- **Displacement is only the crags**: the land's vertices are pushed where it is rock
  (`aLand.w`), never where anything stands, nor near the burn.
- **The burn's course is the land's** (`shared/burn.ts`): it falls from `SPRING` (typed in to
  fit `hero`) and turns aside from the path and the landing's slip (`SHY`, `NEAR`). Its
  water lies on the land, which is not cut for it. The pool is a slow reach, not level.
- **The mill is typed in to fit `hero`** (`ABOVE_POOL`, `MILL_RACE` in `shared/mill.ts`),
  astride the burn. Its room is in the hearth's mesh; the slit (`WINDOW`) is typed so
  `hero` sees its lamp (a test).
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
- **The squall is typed in to fit `hero`** (`SQUALL` in `clouds/squall.ts`): right of
  the cairn at second ten, dark by `aHeft`. Not the weather's (`MOST_SHOWERS` is full):
  off the island all day (a test); over it, dry, at second 886.
- **The shafts are a far thing drawn near** (`shared/shafts.ts`): rays read round the sun
  each frame from the clouds' shadow and bars for the high cloud; only the land's shadow
  (`createCeiling`) in the world. Sixteen shells, eight on a phone; not in the mirror.
- **The stack is typed in to fit `hero`** (`PILLAR`, `DOOR`, `STUMPS` in `shared/stack.ts`):
  left of the sun at second ten (a test). The rock is one instance in the boulders'
  program, the cap in the shelter roof's. Not solid. The leg in from `island` passes
  the door's landward end two over it (a test). On a phone the cap is not in the mirror.
- Triangles: desktop 92%, mobile 96%; draws 139 of 160 and 97 of 100. Programs 39 of 40
  (40 in a flurry). The next room on desktop is the land, drawn three times. On a phone no
  building's stones or dyke's cope throw a shadow, and none is in the mirror, nor the
  burn; no sea gives back a sheep's legs.
