# Lokarta — lok.lodalite.com

*A single-player browser RPG proof of concept.* Choose a vocation in the walled town of
Havenreach, leave by the north gate, fight real-time in the world, bring loot home, trade,
and push through the northern campaign to level 8 and the Alpha Wolf of Moonfang Ridge.
Then take the opened East Gate to the coastal campaign — Saltwind Shore, Tidewash Marsh,
Coral Harbor, Sunken Causeway and Tidebound Hollow — and face the Tidebound Hierophant on
the way to level 16.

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
  (unlocks at level 3) · `3` health potion · `4` mana potion · `E` talk/read/open/rest ·
  `Tab` cycle target · click an enemy to target · click backpack items to use/equip ·
  `Esc` closes dialogs and opens help. `Sound: On/Off` toggles procedural Web Audio.
  Enemy attacks telegraph with a wind-up bar and target ring — step out of range before it
  resolves to dodge.
- **Second abilities (level 3):** Fighter Sweeping Cleave (all adjacent), Archer Volley
  (all in range, costs 2 arrows), Magician Frost Wave (10 MP, all within 3 tiles), Paladin
  Dawn Smite (8 MP, range 2).
- **First expedition:** Talk to Captain Orla by the north gate, head north to Silverbrook
  Farms (farmhouse, barn, windmill, pond, sheep paddock, field rats), return to town, sell
  loot to Tobin in the Trading Post, heal at the Temple of the Dawn, then continue north
  across the Meadows' bridge past the monolith ring and peddler camp, through the Whispering
  Woods camp and mossy stone ring, across the Blackroot Caves stream bridge, and up to
  Moonfang Ridge's frost ring where the Alpha Wolf enrages at half health. South and West
  gates remain guarded, sealed previews; the East Gate opens to the eastern coast (the
  quest chain there unlocks after the Alpha Wolf falls).
- **Eastern coast (levels 9–16):** Cross the East Gate to **Saltwind Shore** (crab
  hunting, Harborwarden Lysa, Merchant Maris), follow the boardwalks through **Tidewash
  Marsh** (lurkers, brine wisps, Ferryman Odell) to **Coral Harbor** (Tide-Speaker Nerissa,
  the walk-in Shrine of the Tides, Reef Smith Calder's tideforged gear and Shell-Singer
  Lyric), cross the **Sunken Causeway** (reef eels, sunken sentinels), and enter the
  **Tidebound Hollow** to defeat the enraged Tidebound Hierophant. Four new quests reward
  XP, gold, greater potions, arrows and the Heart of the Tide relic.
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
  loot tables, creatures, NPCs, shops, dialogues, quests, 19 areas, progression. All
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
- `tests/` — Node headless systems/route/content/campaign tests (39) and optional browser
  smoke, full northern journey and eastern coast journey scripts.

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
```

`browser-smoke.mjs` checks start/move/sign/help/continue and no console errors.
`browser-journey.mjs` is the full northern UI journey: services, all quests, reload,
death/respawn, real transitions, keyboard combat through the Alpha Wolf, finishing at level 8.
`browser-eastern.mjs` covers the East Gate, Maris' shop, crab combat, Tidewash Marsh,
Coral Harbor, the Tide shrine, Calder's forge and no console errors.

## Scope of this POC

Playable northern campaign (Farms → Meadows → Whispering Woods → Blackroot Caves → Moonfang
Ridge, levels 1–8) and eastern coastal campaign (Saltwind Shore → Tidewash Marsh → Coral
Harbor → Sunken Causeway → Tidebound Hollow, levels 9–16), four vocations, real-time combat
with tactics and telegraphed attacks, loot/economy, two quest chains, two bosses, local
saves, death/respawn. Deferred by design: southern and western regions (the West fairy
woods remain a sealed preview), multiplayer, housing, pets, procedural generation, and
broad mobile/device sweeps.
