# Lokarta — lok.lodalite.com

*A single-player browser RPG proof of concept.* Choose a vocation in the walled town of
Havenreach, leave by the north gate, fight real-time in the world, bring loot home, trade,
and push through the northern campaign to level 8 and the Alpha Wolf of Moonfang Ridge.
Then take the opened East Gate to the coastal campaign — Saltwind Shore, Tidewash Marsh,
Coral Harbor, Sunken Causeway and Tidebound Hollow — and face the Tidebound Hierophant on
the way to level 16. Then unseal the South Gate and descend into the machine workshops
of Cinderworks, Slagfall Quarry, Foundry Yard, Boiler Deeps and Titan Assembly to shut down
the Iron Regent on the way to level 24. At last, follow the lanterns through the West Gate
to Silverglen, Gloamwood, Moonmere and the Dreamspire to break the Gloam Sovereign's song
and reach the level-32 cap.

Live destination (GitHub Pages): `https://lok.lodalite.com/` (`CNAME`).
Everything is **original** code, data, maps and procedural Canvas pixel art under the MIT
license. No build step, bundler, or runtime dependencies.

## Run locally

```bash
python3 -m http.server 8080
# open http://127.0.0.1:8080/
```

The dev server is needed because the game fetches its JSON content pack (`./data/`).

## Play

- **Choose a vocation:** Fighter (sword, Heavy Strike), Archer (shortbow, Power Shot, arrows),
  Magician (staff, Fire Bolt), Paladin (mace + shield, Minor Heal). You start at level 1
  with working gear, a backpack, potions/gold, and no mandatory draft or tutorial overlay.
- **Controls:** `WASD`/Arrows move · `Space` attack · `1` first ability · `2` second ability
  (unlocks at level 3) · `3` health potion (auto-selects carried tier) · `4` mana potion (auto-selects carried tier) ·
  `E` talk/read/open/rest ·
  `Tab` cycle target · click an enemy to target · click backpack items to use/equip ·
  `Esc` closes dialogs and opens help. Small icon HUD buttons toggle procedural audio, help
  and the title menu. The sidebar holds an 8-slot auto Loadout and 6×6 illustrated Backpack
  grid; click loadout slots to use abilities/potions or unequip gear, and click backpack tiles
  to use/equip items. `Sound: On/Off` in the HUD toggles procedural Web Audio.
  Walk into an NPC, sign, chest or friendly creature to interact automatically; walk into
  an attackable enemy to focus and basic-attack it. Enemy attacks telegraph with a wind-up
  bar and target ring — step out of range before it resolves to dodge.
- **Second abilities (level 3):** Fighter Sweeping Cleave (all adjacent), Archer Volley
  (all in range, costs 2 arrows), Magician Frost Wave (10 MP, all within 3 tiles), Paladin
  Dawn Smite (8 MP, range 2).
- **First expedition:** Talk to Captain Orla by the north gate, head north to Silverbrook
  Farms (farmhouse, barn, windmill, pond, sheep paddock, field rats), return to town, sell
  loot to Tobin in the Trading Post, heal at the Temple of the Dawn, then continue north
  across the Meadows' bridge past the monolith ring and peddler camp, through the Whispering
  Woods camp and mossy stone ring, across the Blackroot Caves stream bridge, and up to
  Moonfang Ridge's frost ring where the Alpha Wolf enrages at half health. All four gates
  out of Havenreach are now open; each regional quest chain unlocks after the previous
  campaign's boss falls.
- **Eastern coast (levels 9–16):** Cross the East Gate to **Saltwind Shore** (crab
  hunting, Harborwarden Lysa, Merchant Maris), follow the boardwalks through **Tidewash
  Marsh** (lurkers, brine wisps, Ferryman Odell) to **Coral Harbor** (Tide-Speaker Nerissa,
  the walk-in Shrine of the Tides, Reef Smith Calder's tideforged gear and Shell-Singer
  Lyric), cross the **Sunken Causeway** (reef eels, sunken sentinels), and enter the
  **Tidebound Hollow** to defeat the enraged Tidebound Hierophant. Four new quests reward
  XP, gold, greater potions, arrows and the Heart of the Tide relic.
- **Southern works (levels 17–24):** Pass through the South Gate to **Cinderworks**
  (Foreman Hester, Quartermaster Della, Artificer Brann, the walk-in Steamclinic and the
  friendly clockwork hound Ticker). Hunt scrap hounds and coil crawlers through **Slagfall
  Quarry** and **Foundry Yard**, descend into the catwalks and coolant of **Boiler Deeps**
  for steam serpents, slag golems, gear sentinels and pressure cores, then enter **Titan
  Assembly** to defeat the **Iron Regent** and claim the Heart of the Forge.
- **Western fairy woods (levels 25–32):** Cross the West Gate to **Silverglen** (Warden
  Sylvara, Merchant Aelith, Feywright Nim, the walk-in Moonwell Grove and the friendly
  moonhare). Clear thornlings, gloam moths and briar wolves in **Gloamwood**, calm the moon
  wisps, mire treants and moonmere serpents in **Moonmere**, then climb **The Dreamspire**
  to defeat the **Gloam Sovereign** and claim the Crown of the Gloam at the level-32 cap.
- **Saving:** Progress saves automatically to `localStorage` under
  `lok.lodalite.com.save.v1`; use **Title** to continue or start over. Reloading a defeated
  save wakes you at the temple.
- **Defeat:** You wake at the Temple of Havenreach with your gear, backpack and quests intact.

### Havenreach

The town is a walk-in hub rather than a backdrop: eight bespoke buildings (Temple of the
Dawn, Guildhall, Tobin's Trading Post, Bank of Havenreach, The Silver Stag inn, Hagar's
Forge and two cottages), six enterable interiors, a cobbled fountain square, market stalls,
gardens, a pond park, lamps, readable signs, and 26 named townsfolk with their own dialogue
and idle/work animations. Walk into a lit doorway to enter its interior; walk back out
through the bottom doorway to return to the street.

## Content & architecture

- `data/` — the JSON content pack: tiles, appearances, effects, abilities, items, vocations,
  loot tables, creatures, NPCs, shops, dialogues, quests, 31 areas, progression. All
  definitions have stable IDs and are validated together.
- `src/content/` — schema constants, registry, validator, browser loader (no DOM in rules).
- `src/world/` — area grids, collision, deterministic spawn placement, transitions, BFS pathing.
- `src/sim/` — deterministic 10 Hz tick simulation, RNG, combat, effects, AI, commands/events.
- `src/player/` — character stats, inventory/equipment, economy, progression, quests.
- `src/presentation/` — app loop, input, canvas renderer, HUD, overlays, event formatting.
- `src/persistence/` — versioned localStorage snapshot/restore with missing-content handling.
- `src/main.js` — wiring only.
- `docs/decision-record.md` — one-page decisions from the reference review.
- `docs/implementation-contract.md` — interfaces, data schema, commands/events, ownership.
- `docs/assets.md` — asset provenance (original procedural art; no third-party imports).
- `tools/validate-content.mjs` — content validation CLI with file/field/ID diagnostics.
- `tests/` — Node headless systems/route/content/campaign tests (46) and optional browser
  smoke, northern journey, eastern coast, southern works and western fairy-woods checks.

## Checks

```bash
npm run validate   # JSON content validation
npm test           # headless Node tests (fast, deterministic)
npm run check      # validate + tests
```

Optional browser tests (need a static server on port 8080 and Playwright-core; for example
`NODE_PATH=../lodalite-com/tests/node_modules`):

```bash
python3 -m http.server 8080
NODE_PATH=../lodalite-com/tests/node_modules node tests/browser-smoke.mjs
NODE_PATH=../lodalite-com/tests/node_modules node tests/browser-journey.mjs
NODE_PATH=../lodalite-com/tests/node_modules node tests/browser-eastern.mjs
NODE_PATH=../lodalite-com/tests/node_modules node tests/browser-southern.mjs
NODE_PATH=../lodalite-com/tests/node_modules node tests/browser-western.mjs
```

`browser-smoke.mjs` checks start/move/sign/help/continue and no console errors.
`browser-journey.mjs` is the full northern UI journey: services, all quests, reload,
death/respawn, real transitions, keyboard combat through the Alpha Wolf, finishing at level 8.
`browser-eastern.mjs` covers the East Gate, Maris' shop, crab combat, Tidewash Marsh,
Coral Harbor, the Tide shrine, Calder's forge and no console errors.
`browser-southern.mjs` covers the South Gate, Hester's quest, Della's supplies, Brann's
forge, the Steamclinic, superior-potion hotkey fallback, Slagfall Quarry and a scrap hound
fight with no console errors.
`browser-western.mjs` covers the West Gate, Sylvara's quest, Aelith's market, Nim's forge,
Moonwell Grove healing, Gloamwood, a thornling fight, Moonmere and the Dreamspire threshold
with no console errors.

## Scope of this POC

Playable four-region POC: northern campaign (Farms → Meadows → Whispering Woods → Blackroot
Caves → Moonfang Ridge, levels 1–8), eastern coastal campaign (Saltwind Shore → Tidewash
Marsh → Coral Harbor → Sunken Causeway → Tidebound Hollow, levels 9–16), southern
machine-workshop campaign (Cinderworks → Slagfall Quarry → Foundry Yard → Boiler Deeps →
Titan Assembly, levels 17–24) and western fairy-woods campaign (Silverglen → Moonwell Grove
→ Gloamwood → Moonmere → Dreamspire, levels 25–32). Four vocations, real-time combat with
tactics and telegraphed attacks, loot/economy, four quest chains, four bosses, local saves,
death/respawn. Deferred by design: multiplayer, housing, pets, procedural generation, and
broad mobile/device sweeps.
