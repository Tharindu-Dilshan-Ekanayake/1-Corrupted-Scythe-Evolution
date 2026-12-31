---
canDie: true
hasScore: true
---

# +1 Corrupted Scythe Evolution: Boxity integration

You play your Bloxity avatar with a scythe. Every swing gives Corruption, which is level and damage
alike; with it you fight through twenty-four stages of enemies. Pads behind each stage pay Wins and send
you home; Wins buy better scythes, eggs, training zones and upgrades, and a rebirth trades Corruption
for a bigger multiplier. Enemies can bring the player down: a "REVIVE?" screen offers to get up again or
skip the stage for Wins, or to go home, and nothing is lost. Every five minutes a boss comes for the
whole room. Friends can also fight waves together in the Rift, or each other in the battle arena; neither costs anything.

Rooms hold 12 players (`MAX_CLIENTS` in `server/src/rooms/GameRoom.js`, `ROOM_SIZE` in
`.github/workflows/deploy.yml`, sent as `roomSize`: keep them the same). How many rooms a pod takes is Boxity's
to decide; no seat cap is sent.

## Screens

`gameplay` (fighting, training, the lobby) and `panel` (a menu is open), declared with
`ads.declareScreens` right after `init()` (`client/src/bloxity/integration.js`). Both say
`show: false`: this game wants no banner ads anywhere. Rewarded videos (below) are its only ads.

## Events

The game server declares the knobs in `shared/knobs.js` when it starts and follows the live
values (`server/src/events.js`). Every client hears them on joining and on every change (`knobs`).
The game shows nothing about events itself.

| Knob                   | Range        | What it does                                                 |
|------------------------|--------------|--------------------------------------------------------------|
| `winsMultiplier`       | 1-3 step 0.5 | Wins from pads, chests, bosses, quests, dailies and gifts    |
| `corruptionMultiplier` | 1-3 step 0.5 | Corruption of every swing                                    |
| `luck`                 | 1-3 step 0.5 | Chance of rare pets, rare auras and dropped items            |
| `goldenRush`           | 1-5 step 0.5 | How often an enemy is golden (pays extra, always drops)      |
| `skyColor`             | colour       | The sky                                                      |
| `fogColor`             | colour       | The horizon and the haze                                     |
| `fogDensity`           | 0-1 step 0.1 | How thick the haze is (at 1 far walls disappear, near ones never) |

Things bought are never multiplied. Not declared, because the game can't do them on every device
or they'd break the server's checks: weather, time of day, light, walking speed, jump, gravity.

## Emotes

The game has eight emotes of its own; each one picked in Boxity's menu plays the closest
of them (`client/src/bloxity/emotes.js`, by the names from `/v1/avatar/emotes`).
Ids that aren't on that list do nothing.

## Leaderboards

Scores are reported by the **game server**, never by the client
(`server/src/bloxityLeaderboards.js`, `BLOXITY_LEADERBOARDS`). Every ~20 s and when a
player leaves, each pod sends the changed scores of its verified players to
`POST {api}/v1/leaderboards/hosted/{BLOXITY_GAME_ID}/report` as `legion_<userId>`.

| Board      | Label          | Score                                | Format  |
|------------|----------------|--------------------------------------|---------|
| `rebirths` | Rebirths       | `profile.rebirths`                   | number  |
| `wins`     | Total Wins     | `profile.stats.totalWins`            | compact |
| `playtime` | Minutes Played | `floor(profile.stats.playtime / 60)` | number  |

All three are `order: desc`, `mode: best`, `reset: none`.

## Purchases

None. Everything in the game is bought with Wins, which are earned by playing (`SCYTHES`, `EGGS`,
`ZONES` and `PRODUCTS` in `shared/balance.js`): no Gems products, no purchase webhook.

## Rewarded ads

Two in the store (x2 Corruption and x2 Wins for 3 minutes), shown only where the SDK says a
rewarded ad is available. The client sends `adReward { placement, rewardToken }`; the
server verifies the token with `POST {api}/v1/ads/reward/verify` before granting anything.

## Open Rooms

Each pod reports its rooms every 2 s to `POST {MATCHMAKER_REPORT_URL}/{BLOXITY_GAME_ID}/rooms`
(`server/src/legionRoomReporter.js`, installed after `listen()`), so they show under
"Open Rooms" on the game page. The client joins `?roomId=` when it starts and falls back
to normal matchmaking if that room is gone or full.

## Avatars

The whole avatar is used: body, skin and everything worn. `client/src/game/avatar/bake.js` downloads the
parts and bakes them into one mesh with one texture per player (256 px on LOW, 512 px above), so a
player is one draw call whatever they wear. An item with too many triangles isn't worn, and neither is
what no longer fits in the limit for a whole player (`itemTriangles` and `avatarTriangles` in
`client/src/store/quality.js`). A player wearing an uploaded character (`characterId`) gets that character
via `avatar.getCharacter()` / `getCharacterFor()`, with hair and hats fitted by
`characterAccessoryMatrix`. Until an avatar has loaded, and if its download fails, a plain blocky one is shown.

## Server environment

| Variable                | Purpose                                                       |
|-------------------------|---------------------------------------------------------------|
| `BLOXITY_REPORT_TOKEN`  | Token for leaderboards, rooms and events (none set = none of them) |
| `MATCHMAKER_REPORT_URL` | Where the Open Rooms reporter posts (injected by Boxity hosting) |
| `BLOXITY_GAME_ID`       | Hosted game id for reports (default `1-corrupted-scythe-evolution`) |
| `MONGODB_URI`           | Shared database for profiles (SQLite without)                 |
| `BLOXITY_API_URL` etc.  | Platform URLs; production defaults (`server/src/bloxityEnv.js`) |
