# +1 Corrupted Scythe Evolution: project rules

Swing a scythe: every swing gives Corruption, which is your level and your damage alike. Fight through
eighteen stages behind the castle gate, take the Wins home, buy better scythes, eggs and training zones,
rebirth. Built to match the reference video in `reference/` (local only, never committed), with our own
art. React Three Fiber + three.js client (`client/`), Colyseus server (`server/`), shared game rules
(`shared/`). No physics engine. (The repo was +1 Centipede Legs before; that game is in the git history.)

## The goal

**The game must look good and run without lag on low-end PCs and low-end phones.** Every
change is judged against that first. Priority: performance, then gameplay, then visuals.

Design for these devices, not for the development machine:

- **Phone:** budget Android, 2-3 GB RAM, weak GPU, 4G connection.
- **PC:** integrated graphics, 2-4 cores, 4 GB RAM, no graphics card.

Target 60 FPS on both, and never a steady drop below 45.

## Budgets

Limits are with a **full room of 12 players** in the lobby, the heaviest place, each with three pets, an
aura and a scythe. "Now" was measured on 2026-12-30 with nearly every kind of pet about, the others wearing the plain blocky avatar.

| Metric                               | LOW limit | LOW now                           | MEDIUM / HIGH limit | MEDIUM / HIGH now |
|--------------------------------------|-----------|-----------------------------------|---------------------|-------------------|
| Draw calls                           | 80        | 60                                | 150                 | 57 / 106          |
| Triangles on screen                  | 100k      | 58k                               | 300k                | 70k / 136k        |
| Largest texture side                 | 512 px    | 512 px                            | 1024 px             | 1024 px           |
| Texture memory                       | 64 MB     | 2.9 MB, others' avatars excluded  | 128 MB              | - / 14.3 MB       |
| Download before playable             | 5 MB      | 0.45 MB, SDK and avatars excluded | 10 MB               | same              |
| Time to playable (4G, 4x slower CPU) | 5 s       | 3.9-7.2 s, Boxity's SDK 2.0-5.3 s of it | -                   | -                 |

- Every stage costs the lobby's or less (57-59 calls and 35-54k triangles on LOW, a full wave and its boss included); the arena 49 calls and 46k with either boss in it, 85 and 107k on HIGH.
- **Time to playable is the tight one.** The SDK's script comes first, by Boxity's rules, and when it's slow
  to arrive we're over. Ours is 1.9 to 2.9 s after it. The libraries run while we wait for it (`librariesFirst`
  in `vite.config.js`): keep anything that uses the network or the SDK out of that chunk.
- **Real players' outfits are the unknown.** `itemTriangles` caps one worn item and `avatarTriangles` a
  whole player (`quality.js`); what doesn't fit isn't worn. Never take those caps away. Twelve players at the
  cap add up to 42k triangles on LOW, and to 163k on HIGH with their shadows, which just fits: count them in before anything else gets more triangles.
- On a weak GPU the cost is pixels, not triangles: a cheaper shader or less overdraw helps
  more than a simpler shape.
- If a feature breaks a limit, simplify or remove the feature. Don't raise the limit.
- When a change moves a "Now" number, update it here.

## Looking good on LOW

Build and approve every visual on LOW first, then add extras for MEDIUM and HIGH. LOW must
look finished, not like something is missing. Use the cheap techniques already here:

- **Studs are round, everywhere.** In the world `client/src/game/materials.js` draws them in the shader (no
  texture, no triangles); in the HUD it's the `--studs` picture in `index.css`. Never square ones.
- **Surface detail:** the `STYLE` patterns in `materials.js`. Add a style before adding a texture.
- **Players** (`game/avatar/`): the Bloxity avatar baked into one mesh and one texture. The arms and legs turn
  in the vertex shader (`avatarMaterial.js`, `poses.js`): no skeleton while playing.
- **Scythes** (`game/scythes/`): sixteen, drawn in `designs.js` with a pen: tubes, blades, shards, balls, veins. `models.js` makes
  each one solid (one geometry, 600-1,350 triangles), `ui/scytheIcon.js` draws the same design flat for its icon: change the design and
  both follow. On LOW all but your own are `rough` (`roughScythes`). `hand.js` works out where the hand is.
- **Auras** (`fx/auraLooks.js`): nine, the video's: a circle of signs on the ground and flames standing up behind you, both drawn in the
  shader of `Slashes.jsx`. `ui/auraIcon.js` draws the same looks as icons. The flames only within `glowDistance`.
- **Everything made of light** is one draw call (`fx/Slashes.jsx`, its pool in `fx/arcs.js`): arcs, whirls, auras, the
  wisps round blades (`glowDistance`), the red circles of a blast, foes' health bars. See-through, so keep it thin.
- **Pets** (`game/pets/`): twelve, built of little blocks in `designs.js`. `models.js` makes each solid (280-630 triangles, 150-390 `rough`:
  everybody else's on LOW, `roughPets`), `ui/petIcon.js` draws the same blocks as its icon. A draw call for each kind about; legs, wings, heads and
  tails turn in the vertex shader (`petHead` in `materials.js`), compiled once you're playing.
- **Eggs** (`game/eggs.js`): four, flat faces only: rock in plates over a glowing core, or scales. The lobby's (about 450 triangles each) and
  their icons (`ui/eggIcon.js`) are the same faces.
- **Everything small that moves** is one draw call of boxes (`actors/Actors.jsx`): chests and the
  blocks that fly about. Trophies are a second, blob shadows a third.
- **Foes** (`actors/Foes.jsx`): the video's up to Stage 12, ours after that. Seven kinds and nine bosses in `foeLooks.js`, drawn with the pen of
  `foePen.js`, each one geometry of 670-1,800 triangles; at most three draw calls (the kind, its golden ones, the boss). Their arms and legs
  turn in the pets' shader, and they flash red when hit. Golden ones are all gold but for what's drawn with `keep`. Sizes and names: `people.js`.
  The biggest (`isGiant`) have their name and health only at the top of the screen.
- **The room's bosses** (`actors/Kraken.jsx`, `actors/Reaper.jsx`): four and five draw calls, only while one is up, in the stages' chunk.
  Round shapes merged by a `PropBuilder` for what's stiff, one mesh of balls for what winds (arms, smoke, souls). `bossPose.js` says which way
  they turn and when they strike. All of them has to fit under the health bar on screen.
- **The world:** `world/lobby.js`, `world/pens.js` (training zones) and `world/Stages.jsx` with `world/themes.js` (what each stage
  looks like). Two draw calls a stage: boxes in a `BlockSet`, round things in a `PropBuilder`. Only the stages
  near you exist (`stagesAhead`).
- **The lobby is the video's:** you arrive before the scythes, the gate straight ahead; two stands beside it (`SHOWS`); the eggs in a row along the
  road south; four portals side by side where it ends (`PORTALS`), the boards east of them. Lawn and paving in big squares, low walls you see
  over, a green hill with houses and trees behind. The training zones are ours, numbered, with yellow words on the ground (`paint`). Keep it so.
- **The lobby is drawn in two halves,** cut at `HALVES` (`world/lobby.js`): `World.jsx` hides the one the camera can't see. Where you arrive only
  the north one is drawn; keep it that way, and nothing reaching more than 2 m north or 4 m south over the cut.
- **The stages are the video's** as far as it goes (1-12): village, stone, bamboo, snow; crimson and abyss are ours in the same style. `hills()` stacks the ragged
  steps, `chance()` makes them the same every time. Nothing hangs before the words on the wall.
  Every edge given to `pave()` is cut right across the lobby (4k triangles for a dozen small squares): lay small squares as thin boxes instead.
- **Words in the world:** `game/text/`. Every sign shares one letter texture and two draw calls. Never a
  canvas per sign. Floating signs never lie over each other: the nearer one stays (`text/declutter.js`; a `fade` of 0 keeps out of it).
  They hang low enough to stay under the hint, and clear of the menus at the sides.
- **Colour and mood:** `sceneStyle.js` and `world/themes.js`, plus fog and sky.
- **Shadows:** blob shadows. Realtime shadows are HIGH only.
- No bloom or other post-processing on LOW. Keep see-through areas small: the wall at the end of a stage
  can only be seen through on MEDIUM and HIGH (`clearWalls`).

## Rendering rules

- **Everyone starts on LOW**, on strong PCs too; MEDIUM and HIGH are picked in Settings.
- **Presets decide.** Every visual feature reads its settings from
  `client/src/store/quality.js`: `useQuality` in React, `getQuality()` in frame loops. Add a
  field to all three presets instead of checking for a device inside a component.
- **No separate meshes for repeated objects.** Static boxes go in a `BlockSet`, other static
  shapes in a `PropBuilder` (`blocks.js`), moving copies in one `InstancedMesh`.
- **No two surfaces in one plane, or they flicker.** Flat decoration stands at least `PROUD` (0.04) off what
  it's on, boxes never share a face, and coloured floors are cut to fit each other with `pave()`
  (`world/paving.js`) instead of being stacked.
- **Nothing between the camera and the player.** The camera stays inside the arena (`FollowCamera.jsx`); nothing
  tall near the spawn, the shelves or the pads.
- **Draw order:** players first, then the world, the ground, and the sky last, so nothing hidden is shaded.
- **Share materials** through `sharedMaterials()`. A new shader must be compiled before it is
  first drawn (`ShaderWarmup.jsx`, or `compileAsync` then `linkPrograms`), or it causes a
  visible freeze on weak GPUs. Production builds don't report shader errors; `npm run dev` does.
- **Nothing allocated per frame.** No `new Vector3/Color/Matrix4...`, `.clone()`, `.map()`,
  `.filter()` or object spread inside `useFrame`. Use module-level scratch objects (`_m`,
  `_q`, `_p`, as the existing files do).
- **No React or store updates inside `useFrame`.** Per-frame state lives in
  `game/runtime.js`. The 10 Hz loop in `game/ticker.js` copies slow-changing state to the
  store, and only when it changed.
- **Fixed pools** for particles, popups, arcs and flying blocks. Reuse the oldest when full.
- **LOW gets no particles.**
- **Dispose** geometries, materials and textures on unmount. A change of graphics level
  rebuilds the whole 3D view.
- Two files whose names differ only in capitals are one file on Windows (hence `arcs.js` beside `Slashes.jsx`, `foeLooks.js` beside `Foes.jsx`).

## Loading and weak networks

- **The loading screen stays until you stand in a room** (`arrived` in the store, `entered` in `App.jsx`).
  The networking code is fetched meanwhile.
- The lobby loads first. The stages (`world/Stages.jsx`) and every panel stay in their own chunks.
- Work not needed for the first frame waits until the game is playable, then runs in
  `requestIdleCallback`.
- **Every `lazy()` component and every remote asset needs an `ErrorBoundary` or a fallback.**
  `Suspense` does not catch a failed download, and one uncaught failure removes the whole
  game from the screen.
- State the bundle size of any new dependency before adding it. Prefer writing 50 lines to
  adding a library.
- Models: GLB, compressed, at most 1 MB (there are none but Boxity's avatars). Images: WebP, within the texture limit.

## HUD and controls

- Every feature works by touch and by keyboard/mouse from the first version. Click, or hold, or F: swing. E: the
  special, or the card you're at (egg, zone). Space: jump. G and 1-8: emotes. On touch: a joystick, a swing button to hold, a jump button.
- **Touchscreen laptops use fingers, mouse and keys in one game.** `useTouch` goes by the last one used.
  The joystick takes fingers only (`TouchControls.jsx`); the mouse turns the camera anywhere.
- Check the HUD at 844x390 and **724x319** (phone landscape, without and with the browser's bars), 390x844
  (phone portrait) and 1366x768 (small laptop): no overlaps, no cut-off text.
- Animate only `transform` and `opacity`. No `backdrop-filter`, and no animated `filter`,
  `box-shadow` or layout properties.
- **No gradients on boxes, no conic gradients, no masks.** The browser builds a GPU shader
  the first time each kind shows up, and the game freezes for 200-500 ms meanwhile. Use
  `brick(COLORS.x)` from `ui/hud/style.js`, and flat SVG shapes for light. Cards slide in;
  they never scale in. Gradient lettering (`StrokeText`) is fine.
- Values that change every frame are written through refs, not React state.
- **The opening film** (`game/film.js`): new players only, about four seconds, any tap or key skips it.

## Game rules and network

- `shared/` runs on both sides: `balance.js` (every number), `logic.js`, `session.js` (one
  player's game), `combat.js` (foes in a stage), `arena.js` (the room's boss), `world.js` (where everything is),
  `mover.js` (walking), `quests.js`, `emotes.js`, `knobs.js`.
- **The loop:** swing for Corruption, clear a stage's foes to open its wall, step on a pad behind it. The yellow pad pays
  the stage's Wins and sends you home; the purple one pays `TRIPLE` times as much, then charges for `TRIPLE_MS`. Every run starts at Stage 1.
- **A swing's Corruption** is the scythe's `add` times everything else (rebirths, zone, pets, aura, items, boosts, passes): `swingGain` in `logic.js`,
  the only place it's worked out. A hit does your Corruption in damage.
- **Everybody fights their own foes.** The server runs them with your session and decides who is hit and who's down; the
  client runs the same `combat.js` to draw them. Others' foes aren't drawn.
- **Down:** `REVIVE.ms` to get up again for Wins, to skip the stage for Wins, or not. Then you're home, and you keep everything.
- **Training zones** (`ZONES`): standing in one trains by itself (`keepSwinging`), and pays more. The first is open to everybody, the next four open with rebirths, the rest
  for Wins. All nine stand in one straight line along the east wall, in order and numbered on the floor
  (`ZONE_SPOTS`): 1 at the south end with its own road from the west, 9 by the north wall. Every one opens west onto the one street along them (`STREET`):
  keep them in that line, never one behind another. `beforeZone` gives the point before its way in.
- **A rebirth** takes Corruption and gives a bigger multiplier for good (`rebirthLevel`, `rebirthMultiplier`). Wins, scythes, pets and items stay.
- **The room's boss** (`BOSS`): every five minutes, in the arena behind the red portal. Its health is in hits, and everybody's hit
  counts the same, so new players help as much as old ones.
- **The portals** (`through` in `session.js`): blue to Stage 1, purple to the best zone open to you, yellow to the ring, red to the boss.
- **Duels** (`DUEL`): two in the lobby's ring; everybody is as strong there.
- **Everything is sold for Wins.** No Bloxity Gems. Prices are in `balance.js` (`SCYTHES`, `EGGS`, `ZONES`, `PRODUCTS`).
- **The guide runs once** (`TUTORIAL`): swing, train, Stage 1, pad, buy, rebirth. Doing one early skips on. No "skip" buttons or offers in it.
- **Reasons to come back** scale with your best stage: daily quests, daily rewards and gifts pay in shares of it (`winsOf`),
  and time away pays Corruption for up to 8 hours (`AWAY`).
- **Sound is made in code, no files** (`client/src/audio/`). Your feet are one calm pit-pat, the same everywhere.
  Whatever is heard often stays well under the music, with nothing low and nothing strictly in time.
- **Emotes** (`shared/emotes.js`): a pose in `avatar/poses.js`, a sound in `sfx.js`, a face in `icons.js` and a line in a
  bubble. The server passes on only ids it knows.
- The server decides everything; the client only sends intents (`net/actions.js`). The server checks each
  position against walking speed and open walls, and how often you swing.
- 12 players a room: `MAX_CLIENTS` in `GameRoom.js` and `ROOM_SIZE` in `deploy.yml`.
- **Boxity events** change the game through the knobs in `shared/knobs.js`, and nothing else does. All
  Wins and Corruption earned in play go through `earned()`; things bought never do. Keys are permanent, every value
  in a range must work, and Boxity draws all event news: build none here.
- **Boxity may draw banners around popups**: a popup leaves room at both sides and the bottom (`.pp-panel-room` in
  `index.css`), and new popups go through `Panel.jsx`. The game draws no ads of its own.
  The only ads are the store's two rewarded videos: x2 Corruption and x2 Wins.
- A token Boxity refuses makes a guest, never the account the client names (`bloxityApi.js`).
- Position updates stay at 10 Hz with interpolation. Never send from `useFrame`.
- After changing `balance.js`, run `node scripts/balance-sim.mjs` to see the pacing. Now: Stage 7 after 5 minutes,
  Stage 10 after 40, Stage 15 after about 4.5 hours, Stage 18 (the last) after about 11. It's a model of a player, not real ones.

## Before calling a change done

1. In `client/`: `npm run lint` and `npm run build`. Report chunk sizes that grew.
   In `server/`, if `shared/` or `server/` changed: `npm test`.
2. `npm run preview`, then open `/?debug&offline`. Set the level with
   `__pp.useQuality.getState().setLevel('LOW')` and read `__ppPerf`: `maxCalls`,
   `maxTriangles`, `fps`, `textures`. The offline save is `scythe.save.v1` in localStorage.
3. Measure the lobby and a stage with a full room: `__pp.upsertRemotePlayer(id, state)` adds
   pretend players, eleven of them. (One tab at a time: a hidden tab doesn't draw.)
4. In Chrome DevTools, repeat with CPU 4x slowdown and Fast 4G for load time and stutter. Use
   a fresh browser profile: shaders are cached, so a freeze shows only the first time.
5. Look at it on LOW, with a screenshot.
6. Report the budget table with real numbers. FPS from a fast PC says nothing about a
   low-end device: say which device it came from, and say so if no low-end device was tried.

## Known gaps

Remove each line once it is fixed.

- No low-end phone or PC has been tried yet; every number above comes from a fast laptop.
- A full room in real Bloxity outfits hasn't been measured, only plain avatars.
- `docs/` and `promo/` are still about the centipede game.
