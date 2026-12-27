# Status — 2026-12-27

**Destination:** `lok.lodalite.com` static build · **Playable locally:** `python3 -m http.server 8080`

## Eastern coast campaign (sprint 4)

The East Gate is now open and leads to a full original coastal campaign for levels 9–16,
authored entirely in the content pack (with new procedural art/audio hooks for its themes,
tiles and creature shapes):

- **New areas (6, total 19):**
  - **Saltwind Shore** (38×26, coast) — west landing from Havenreach, watch-house, drying
    house, market plaza, pier/dock, beach, Harborwarden Lysa, Merchant Maris, friendly tide
    otter, sign, chest, saltfang crab spawns.
  - **Tidewash Marsh** (38×26, marsh) — tide pools and wooden boardwalks, Ferryman Odell's
    camp, lurkers, brine wisps, extra crabs, sign, cache.
  - **Coral Harbor** (40×28, harbor) — safe port with four bespoke buildings (The Tide's Rest,
    Shrine of the Tides, Reef Forge, Harbor Market), plaza/fountain, bay, coral, Tide-Speaker
    Nerissa, Reef Smith Calder, Shell-Singer Lyric, sign and cache.
  - **Shrine of the Tides** (30×18, interior) — walk-in temple with altar, pews, candles,
    statues, Tide-Sister Mira healing.
  - **Sunken Causeway** (38×28, causeway) — four side platforms over water, reef eels, brine
    wisps, sunken sentinels, crystals/coral, sign and chest.
  - **Tidebound Hollow** (36×26, abyss) — causeway approach, side caches, coral/monolith
    arena and the unique **Tidebound Hierophant** boss (640 HP, three abilities, enrages).
- **New quest chain (4, total 8), unlocked by `q4_moonfang_alpha`:**
  `east_strand` (4 crabs, meet Nerissa) → `east_marsh` (4 lurkers, 3 wisps) →
  `east_causeway` (4 sentinels, 2 sunken sigils consumed) → `east_hierophant` (defeat the
  Hierophant; rewards the Heart of the Tide relic).
- **New creatures (7, total 18):** friendly tide otter; saltfang crab (charge), tidewash
  lurker (ambush, ranged spit), brine wisp (ranged), reef eel (dart), sunken sentinel
  (charge), and Tidebound Hierophant (boss). All use existing tactics and effect kinds.
- **Tuning:** level 9–16 XP thresholds are 420–1,180 per level so the full eastern campaign
  lands at level 16 without grinding; eastern merchants stock greater potions, arrows and
  affordable tideforged gear.
- **New gear/items/tables:** tideforged blade, tidecaller bow, stormglass staff, reefbreaker
  maul, brineweave vest, guardian shell shield, tideglass charm, Heart of the Tide; greater
  health/mana potions; crab claw, tide pearl, kelp fiber, wisp essence, eel fang, barnacle
  plate, sunken sigil, leviathan pearl; 11 loot tables and 2 shops (Maris' Tidegoods,
  Calder's Reef Forge).
- **New NPCs (7, total 37):** Harborwarden Lysa, Merchant Maris, Tide-Speaker Nerissa,
  Tide-Sister Mira, Reef Smith Calder, Ferryman Odell, Shell-Singer Lyric, with custom
  humanoid looks and dialogue. East quests and Warden Corwin/town/notice text now point to
  the open East Gate.
- **New renderer/audio content:** `crab` and `serpent` appearance shapes, `dock` and `coral`
  tiles, `boat` prop, six new appearances for NPCs, five coastal palettes (`coast`, `marsh`,
  `harbor`, `causeway`, `abyss`), ambient lighting/particles and procedural ambience beds.
- **Extensibility gaps closed:** `AREA_THEMES` is now validated in the contract; quests accept
  optional `completionEffects` (validated self/player effects applied once on turn-in) so a
  content author can set a flag and open a `requiresFlag` gate without engine edits. The
  validator's shape and tile contract is updated for the new primitives.
- **Verification:** `npm run validate` → 0 errors (`tiles=33, appearances=52, effects=30,
  abilities=30, items=46, vocations=4, lootTables=23, creatures=18, npcs=37, shops=4,
  dialogues=37, quests=8, areas=19`); `npm test` → **39 passed, 0 failed** (~1 s), including
  all four vocations completing the full northern+eastern campaign to **level 16** with
  ~380–545 gold; browser smoke, full northern browser journey and new
  `tests/browser-eastern.mjs` all pass with no console errors.

### Deployment state

- Sprint 3 POC was committed as `2b0024e` and pushed to `origin/main`; GitHub Pages built and
  `https://lok.lodalite.com/` passed browser smoke.
- Eastern coast work is present in the working tree for local playtest at
  `http://127.0.0.1:8080/` (not yet committed/pushed pending review).

## Combat depth & POC acceptance pass (sprint 3)

- **Second ability per vocation (unlocks at level 3)** with new reusable ability properties
  `unlockLevel` and `hitAllInRange`:
  - Fighter — **Sweeping Cleave**: hits every adjacent enemy, 5 s cooldown.
  - Archer — **Volley**: hits all enemies within 6 tiles, costs 2 arrows, 6 s cooldown.
  - Magician — **Frost Wave**: hits all enemies within 3 tiles, 10 MP, 5.5 s cooldown.
  - Paladin — **Dawn Smite**: 2-tile holy strike, 8 MP, 4.2 s cooldown.
- **Hotkeys/UI updated**: `1`/`2` abilities, `3` health potion, `4` mana potion; action bar
  shows unlocked/locked state, MP/ammo costs, cooldown timers and AoE scope; help modal updated.
- **Campaign verification**: new headless test runs the full northern campaign for all four
  vocations; all finish at level 8 with reasonable gold/potions/ammo.
- **Full browser journey test** (`tests/browser-journey.mjs`): new game → notice board →
  Captain Orla → farmhouse/Farmer Holt → Shepherd Ilse → four rats → turn-in → Tobin shop UI →
  Sister Elowen healing UI → Hagar forge UI → mid-run reload/Continue → death/defeat overlay →
  temple respawn → real gate/transition travel through farms/meadows/woods/caves/ridge →
  all remaining quests and Alpha Wolf with real keyboard combat → level 8 completion.
- **Fixed death-overlay race** where an external defeat could leave a stale `player_died`
  event queued and reopen the defeat modal after respawn.
- **Independent eastern test-pack trial: PASSED with zero engine edits.** A fresh agent working
  only in `/tmp/opencode/eastern-trial` read the contract and authored `saltwind_shore` (36×24
  coastal area), friendly `tide_otter`, hostile `saltfang_crab` with two abilities + loot,
  merchant `merchant_maris` + `saltwind_market`, plus new items/effects/appearances/shop and a
  new `tests/eastern.test.mjs`. **0 files changed in `src/`**; changes were 10 data files,
  1 updated count assertion, and 1 new test. Validation passed and **35/35 tests** passed in
  the copy. The author routed a new `east_tide_stair` gate next to the sealed East Gate to keep
  existing blocked-gate contracts intact. Friction noted: flag-gated gate openings have no
  content-only trigger path (only the `set_flag` effect registry exists), and area themes are
  not enumerated in the contract (unknown themes fall back to town palette).

## Northern Road pass (sprint 2)

Applying Havenreach's craft bar to the five outdoor areas and the encounter loop:

- **Silverbrook Farms rebuilt** — gabled farmhouse with walk-in interior and Farmer Holt,
  barn, fenced crop fields, sheep paddock with friendly sheep, rabbits, cornfield scarecrow,
  rotating windmill, pond with sandy shore, hay bales, cart, trough, lamp and readable signs.
- **The Meadows rebuilt** — a meandering stream crossed by a wooden bridge, an ancient
  monolith ring with a readable waystone, Peddler Lorcan's tent/campfire camp, flowering
  clearings, boars, deer, hares and the friendly tortoise.
- **Whispering Woods rebuilt** — a winding leaf-litter trail, Ranger Tamsin's and Woodcutter
  Bren's camp, a mossy standing-stone ring with a hidden cache, glowing mushroom clusters,
  dense pine forest, rock-faced cave mouth and updated trail/cave markers.
- **Blackroot Caves rebuilt** — dark glowing crystal chambers, an underground stream with a
  stone bridge, miner Bram's camp with bedroll/table/crates/ringing candles, glowcap mushroom
  cluster, and updated etched warning marks.
- **Moonfang Ridge rebuilt** — cliff-bound frost ridge with ragged snowfields, Warden camp
  (tent, campfire, weapon rack, crates, banners, Scout Maddox), a monolith ring around the
  Alpha Wolf's arena, snow plateau with cache, imp outcrop, and the blocked eastern cliff gate.
- **Encounter ecology** — added `tactic` behaviours: rats swarm, boars charge with a
  telegraphed `Tusked Charge`, wolves pack up for faster wind-ups, bats dart in and retreat,
  crawlers ambush from short range, rock imps kite with ranged bolts, and the Alpha Wolf is a
  boss that enrages at half health, gaining a `Moonlit Leap` and faster attacks.
- **Farmhouse interior** — 13th area, with rugs, hearth, beds, shelves, table and Farmer Holt.
- **Expanded verification** — the full headless route passes with the new layouts/tactics, and
  new tests cover boss enrage, tactic authoring, northern guide access and every town service.

## Town quality pass (compared with tot.lodalite.com)

The previous Havenreach was a sparse walled square with four simple blocks and eight mostly
static NPCs. Compared to TOT's dense, walk-in settlement, it read as a placeholder. The town
was rebuilt around TOT-level craft (without adopting TOT's item-story feature):

- **Town map 44 × 32 tiles** with a cobbled market square and working 2×2 fountain, paved
  north/south lanes, apron streets, a temple garden, south-west pond park, south-east orchard,
  14 lamps, four striped market stalls, and walled gates.
- **Eight bespoke multi-tile buildings** drawn with style-specific roofs, shingles, chimneys
  with smoke, timber framing or stone courses, glowing windows, hanging emblem plaques,
  door frames, lantern glows, awnings, banners and flower boxes: Temple of the Dawn,
  Guildhall, Tobin's Trading Post, Bank of Havenreach, The Silver Stag inn, Hagar's Forge,
  and two cottages.
- **Six walk-in interiors** (30 × 18 rooms) with wood/stone floors, carpets, warm lighting,
  and dozens of props: temple altar/pews/candles/statues, shop counter/shelves/crates,
  forge/fire/anvil/weapon racks, inn bar/tables/stools/hearth, guild map table/quest board,
  bank counters/strongbox/bookcases — each with its own NPCs and an exit door.
- **26 named inhabitants** (up from 12) with distinct appearances, portraits/humanoid look
  overrides, motion styles (working, praying, playing, pacing), and contextual dialogue:
  townsfolk, gate guards, elder, baker, child, stablehand, herbalist, acolyte, clerk,
  apprentice, bard, courier, guildmaster, scout, banker and teller in addition to the
  original quest and service cast (moved into their proper interiors).
- **More readable signage** — notice board, market board, gate notices and temple plaque
  direct players to every service; building names appear near doors and the HUD prompt tells
  you which door/transition you're standing beside.
- **Camera & canvas widened** to 1152 × 800 (36 × 25 tiles visible) so the town composition,
  fountain, surrounding buildings and townsfolk are visible at once rather than as a narrow
  corridor.

## Craft pass (after first human feedback)

The first human playtest called the build "a cheap/worse version of the reference games."
Root cause: the vertical slice was functionally complete but visually flat and mechanically thin.
A focused craft pass addressed the feel first:

- **Smooth movement & camera** — tile positions interpolate at 60 fps with a smooth-following
  camera instead of snapping at the 10 Hz simulation tick; walking animation/stride and dust.
- **Dynamic lighting & atmosphere** — per-region ambient darkness/light pools (warm town lamps,
  dark caves with player/NPC/crystal lights, cold ridge), edge vignette, drifting ambient
  particles (leaves, pollen, dust, snow, cave motes), animated water and crop sway.
- **Richer original art** — detailed humanoid sprites for vocations and NPC roles, distinct
  creature silhouette renderers for rat/rabbit/deer/boar/wolf/tortoise/crawler/bat/imp, shingled
  roofs with facades/windows/doors, crenellated walls, textured trees, fields/fences/fountains,
  standing stones, glow crystals, market stalls; per-area title illustration.
- **Combat feel & depth** — creature attacks now **telegraph** (wind-up bar, target ring, `!`
  warning, audio cue) and can be **dodged** by stepping out of range before resolution. Added
  melee slash arcs, ranged projectiles, hit flashes, impact particles, player-hurt/heavy-hit
  screen shake, heal/level-up rings, death puffs, loot sparkles.
- **Procedural audio** — Web Audio SFX for steps, attacks, abilities, hits, potions, coins,
  chests, quests, level-up, death, telegraphs/misses, plus per-theme ambient beds; `Sound`
  toggle persists locally.
- **UI presence** — full-bleed title illustration, styled title screen, character portrait
  canvas in the sidebar, stronger panel/button styling.

## Sprint checkpoints

| Checkpoint | State | Evidence |
|---|---|---|
| 0 · Discovery | **Done** | `docs/decision-record.md`; parallel reference review subagents (PP, LK, TOT); Lodalite conventions adopted; no upstream code/assets copied. |
| 1 · First walk | **Done** | Content pack validates; Havenreach → north gate → Farms → town walk; headless route test + browser smoke. |
| 2 · First expedition | **Done** | Kill rats, loot, sell at Tobin, buy supplies, autosave, reload/Continue restores state; headless tests + browser check. |
| 3 · Living region | **Done** | Four vocations with working starter kits; skittish wildlife, neutral boars, friendly tortoise talk; temple heal; death → temple respawn; cave traversal; blocked East/South/West gate previews. |
| 4 · Northern campaign | **Done** | Full headless route from creation through Farms → Meadows → Whispering Woods → Blackroot Caves → Moonfang Ridge, four-quest chain, Alpha Wolf, reward + eastern-coast hint, level 8 reached. |
| 5 · Playability | **In progress** | Browser smoke/journey/eastern checks pass with no console/page errors; autosave/reload, dialogue, shop, sign and help modals visually checked. **Human playtest pending** using `docs/playtest-checklist.md`. |
| 6 · Eastern coast | **Done (local, pending review)** | Full original eastern pack: 6 areas, 4-quest chain, 7 NPCs, 7 creatures, gear, shops, boss, themes/art/audio; all four vocations reach level 16; browser eastern check passes. |

## Verification commands

- `npm run validate` — content schema/refs/maps/quests/themes validation, 0 errors (19 areas,
  8 quests, 37 NPCs).
- `npm test` — 39 headless tests, 0 failures (~1 s): content validation, all four vocations
  completing the full northern campaign (level 8) and eastern campaign (level 16), second
  abilities/AoE/unlock rules, deterministic combat/RNG/loot, ranges/cooldowns/ammo/mana,
  inventory/equipment/backpack, shops, quest gating/idempotency/fetch consumption,
  level-up restore, death/respawn, save round-trip + dead-save + missing-content handling,
  open East Gate + sealed south/west gates, content-only quest flag triggers, friendly/smith
  flows, unique boss persistence, eastern content flow, full northern route with mid-run
  save/reload.
- `tests/browser-smoke.mjs` — optional Playwright smoke (new game, movement, sign, help,
  title/continue, no browser errors).
- `tests/browser-journey.mjs` — optional full northern UI journey, finishing at level 8.
- `tests/browser-eastern.mjs` — optional eastern UI check: East Gate, Lysa, Maris' shop,
  crab combat, marsh/harbor transitions, Nerissa turn-in, Tide shrine heal, Calder's forge.

## Known gaps / deferred

- Human playtest feedback (combat feel, route clarity, balance, readability, eastern tuning)
  not yet collected.
- No touch/mobile controls; broad device/performance sweeps deferred as planned.
- Southern and Western regions remain blocked gate previews; the West fairy woods are future
  scope. The eastern coast is playable.
- Sprint 3 POC is deployed at `2b0024e`; eastern coast changes remain uncommitted in the
  working tree pending review/playtest.

## Independent audit (verification agent G)

The read-only audit passed `npm run check` and browser smoke and confirmed all four vocations can
finish the campaign. Findings were fixed and covered with regression tests:

1. Unique boss killed before accepting q4 no longer softlocks: uncredited unique kills respawn
   and are not flagged; only a quest-credited kill persistently marks the spawn dead.
2. Validator now rejects quests whose NPC giver/turn-in/talk target is unplaced, whose kill
   target has no spawn, or whose `reach` target tile is not walkable.
3. Transition/NPC/object labels clamp inside the canvas edges (north gate label is visible).
4. `loadContentFromUrl` accepts an injected `fetchImpl` and is tested without browser globals.
5. Chest opening checks backpack capacity before opening, so loot is not destroyed when full.
