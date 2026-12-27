# Lokarta POC — Implementation contract

Coordinator contract for the single-player browser proof of concept in this repository.
**PM owns this file, `data/manifest.json`, `tools/**`, `tests/**`, `src/main.js`, and shared wiring.**

## Deployment, local dev, and checks

- Static site served from repo root; GitHub Pages at `https://lok.lodalite.com/` (CNAME).
- Local dev: `python3 -m http.server 8080` then open `http://127.0.0.1:8080/`.
- No build step, no runtime dependencies, no bundler. Native ES modules + JSON + Canvas 2D.
- Fast checks (Node 22+, seconds):
  - `npm run validate` → `node tools/validate-content.mjs`
  - `npm test` → `node --test tests/*.test.mjs`
  - `npm run check` → validate + tests
- Browser tests (optional, use Playwright-core resolved from a sibling install or env):
  `tests/browser-smoke.mjs`, `tests/browser-journey.mjs`, `tests/browser-eastern.mjs`,
  `tests/browser-southern.mjs`, `tests/browser-western.mjs` (not part of `npm test`).

## Directory & ownership

```
index.html, styles.css              Presentation shell / layout
src/main.js                         Wiring only (load content, boot app)
src/content/                        Schema constants, registry builder, validator, browser loader
src/world/                          Area lookup, collision helpers, spawn placement, transitions
src/sim/                            RNG, game creation, tick, movement, AI, combat, effects, commands
src/player/                         Character creation, derived stats, inventory/equipment, economy, progression, quests
src/presentation/                   App orchestration, input, renderer, HUD, log, modals, save glue
src/persistence/                    Versioned localStorage save/restore
data/                               JSON content pack (see below)
tools/                              Node content validator
tests/                              Node headless tests + optional browser smoke
docs/                               Decision record, this contract
```

Rules:

- `src/content`, `src/world`, `src/sim`, `src/player` and `src/persistence` **must not touch DOM/browser globals**
  (loaders/storage adapters take injected dependencies). They run in Node for deterministic tests.
- Authored definitions in `data/` are immutable. Mutable values live on game/character instances.
- `src/main.js` only wires modules. Entry point stays small.
- Keep `concept.md`, `LICENSE`, `CNAME` intact. Keep upstream reference repos in `/tmp/opencode/refs` untouched.
- All code, maps, names, and procedural art are original; MIT licensed under root `LICENSE`.

## Content pack schema (`data/`)

`data/manifest.json`:

```json
{ "packVersion": 1, "id": "north", "files": ["tiles", "appearances", "effects", "abilities",
  "items", "vocations", "lootTables", "creatures", "npcs", "shops", "dialogues", "quests",
  "areas", "progression"] }
```

Each collection file is a JSON **array** of definitions with a unique snake_case `id`.
`data/progression.json` is a single object. IDs are stable and never contain instance data.
Validation reports source file, field and ID for every error.

### Registries

- **tiles**: `{ id, name, walkable }` — semantic tiles drawn by presentation.
- **appearances**: `{ id, name, shape, colors: { primary, secondary, accent, detail } }`.
  Shapes (`APPEARANCE_SHAPES`): `humanoid | quadruped | wolf | small | bird | spirit |
  construct | rat | rabbit | deer | boar | tortoise | crawler | imp | sheep | crab | serpent |
  titan | treant | fae`.
- **effects**: `{ id, kind, ... }` with reusable kinds:
  - `damage`: `{ min, max, perLevel? }`
  - `heal`: `{ amount, perLevel? }` (self)
  - `restore_mp`: `{ amount, perLevel? }` (self)
  - `grant_item`: `{ itemId, quantity }`
  - `add_gold`: `{ amount }`
  - `set_flag`: `{ flag, value? }`
- **abilities**: `{ id, name, description, target: "enemy"|"self", rangeTiles, cooldownMs,
  windupMs?, manaCost, unlockLevel?, hitAllInRange?, effects: [effectIds], ammoItemId?, ammoCost? }`.
  Optional `windupMs` delays creature attacks into a telegraphed cast (player can dodge by
  leaving range before `resolveTick`). Player abilities may set `unlockLevel` (default 1) and
  `hitAllInRange: true` to apply their effects to every attackable entity within `rangeTiles`.
- **items**: `{ id, name, type, description, value, icon?, stackable?, maxStack?,
  slot?, weapon?, stats?, consumable?, vocations? }`.
  - `type`: `weapon | shield | armor | relic | consumable | ammo | treasure | material`
  - `slot`: `main_hand | off_hand | armor | relic` (required on equippable types).
  - `weapon`: `{ minDamage, maxDamage, rangeTiles, cooldownMs?, ammoId?, ammoPerShot? }`
  - `stats`: `{ defense?, maxHp?, maxMp? }`
  - `consumable`: `{ healHp?, restoreMp? }`
  - `vocations`: optional list restricting who can equip it.
- **vocations**: `{ id, name, tagline, description, appearance, color, baseMaxHp, baseMaxMp,
  hpPerLevel, mpPerLevel, startingEquipment: { main_hand, off_hand?, armor, relic? },
  startingItems: [{ itemId, quantity }], startingGold, abilities: [abilityIds],
  basicAttackName }`. Starter gear must work immediately.
- **lootTables**: `{ id, gold?: { min, max }, entries: [{ itemId, min, max, chance }] }`.
  Each entry rolls independently (chance 0..1 included when roll < chance).
- **creatures**: `{ id, name, appearance, family, disposition: "hostile"|"neutral"|"friendly",
  behavior: "territorial"|"skittish"|"wanderer", tactic?: "swarm"|"charge"|"pack"|"dart"|"ambush"|"ranged"|"boss",
  level, maxHp, defense, xp, abilities: [ids], lootTable?, aggroRadius, leashRadius,
  moveCooldownTicks, size?, talkLines? }`. Tactics layer AI distinctions: swarm shares aggro,
  charge/pack/ranged use distance-aware kits, dart retreats after striking, ambush keeps short
  aggro, boss enrages at half health with reduced wind-ups/cooldowns.
  - `territorial`: attacks when player enters `aggroRadius` (or when attacked), chases within
    `leashRadius` of home, returns home; friendly/neutral territorial may defend.
  - `skittish`: flees when player is within aggro radius or when damaged; never attacks.
  - `wanderer`: ambles around home; friendly ones can be talked to via `talkLines`.
  - Friendly creatures cannot be attacked. Hostile/neutral ones are attackable.
- **npcs**: `{ id, name, appearance, role: "quest_giver"|"merchant"|"smith"|"temple"|"guard"|"flavor",
  dialogueId, shopId?, motion?: "idle"|"working"|"seated"|"pacing"|"praying"|"reading"|"playing",
  scale?: 0.5–1.5 }`. Quest givers are discovered from quests (`giverNpcId`/`turnInNpcId`);
  their `dialogueId` is fallback flavor.
- **shops**: `{ id, name, greeting, buyRate, stock: [itemIds] }`. Buy price = `item.value`;
  sell price = `max(1, floor(value * buyRate))`. Stock is unlimited for POC.
- **dialogues**: `{ id, lines: [strings] }` — default flavor lines for an NPC.
- **quests**: `{ id, name, summary, giverNpcId, turnInNpcId, prerequisites: [questIds],
  objectives: [{ id, type, count, label, targetId?, areaId?, x?, y?, radius?, itemId?, consume? }],
  rewards: [{ type: "xp"|"gold"|"item", amount?, itemId?, quantity? }],
  completionEffects?: [effectIds],
  offerText: [strings], progressText: [strings], completeText: [strings], turnedInText: [strings] }`.
  - Objective types: `kill` (`targetId` creature), `talk` (`targetId` npc, count 1),
    `fetch` (`itemId`, count, optional `consume: true`), `reach` (`areaId`, `x`, `y`, `radius`,
    Chebyshev distance), `interact` (`targetId` object id in any area).
  - Progress is counted only while the quest is `active`; `fetch` progress is derived from
    current backpack count. Turn-in consumes `fetch` objectives with `consume: true`.
  - Rewards are granted exactly once on turn-in; repeat turn-in is idempotent.
  - Optional `completionEffects` reference reusable self/player effects (`heal`, `restore_mp`,
    `grant_item`, `add_gold`, `set_flag`) and run once on turn-in. A content-only
    `set_flag` effect can open a transition guarded by `requiresFlag` (see validator and
    systems test).
- **areas**: `{ id, name, region, safe, theme, levelRange: [min,max], dangerLabel,
  ambientText?, map: [strings], legend: { char: tileId }, spawn: { x, y },
  zones?: { zoneId: { x, y, w, h } },
  spawns?: [{ id, zone, creature, count, respawnTicks?, unique? }],
  npcs?: [{ npcId, x, y }],
  objects?: [{ id, type: "sign"|"chest", x, y, name, lines?, lootTable? }],
  transitions?: [{ id, x, y, target: { area, x, y }, label, requiresFlag?, blocked?, blockedText? }],
  respawn?: { x, y } }`.
- **areas** also accept optional `buildings` (`{ id, name, style, x, y, w, h, door, roof? }`,
  styles: `temple|trade|forge|inn|guild|bank|house`; non-door footprint tiles must be
  non-walkable; walkable door tiles require a transition there) and `props`
  (`{ id, type, x, y }`, types in `PROP_TYPES`; must sit on a non-walkable `prop_slot` tile,
  used for interior furniture and outdoor benches/wells/barrels). The town of Havenreach is
  44×32 with eight buildings and six enterable interiors (`havenreach_temple`, `_trade`,
  `_forge`, `_inn`, `_guild`, `_bank`).
  - `theme` must be one of `AREA_THEMES`: `town | farm | meadow | woods | cave | ridge |
    coast | marsh | harbor | causeway | abyss | foundry | quarry | factory | boiler | engine |
    feywood | gloam | moonmere | dream | interior_fey | interior_wood | interior_temple |
    interior_forge`. Each theme has a renderer palette/ambient setup and audio ambience.
  - Bundled semantic tiles include all base terrain plus `dock` (walkable wooden pier /
    boardwalk), `coral` (non-walkable reef decoration), `iron_plate` and `grate` (walkable
    industrial floors), `rail` (walkable ore track) and `slag` (non-walkable molten pool),
    all procedurally drawn. Industrial props include `boiler`, `gear_pile`, `steam_vent` and
    `crane` in addition to `PROP_TYPES`.
  - Map rows are rectangular; every char must exist in `legend`; legend tiles must resolve.
  - Spawn positions of entities/objects/transitions and target coordinates must be in bounds on
    walkable tiles; spawn zones must be in bounds and contain at least `count` walkable tiles.
  - Safe areas may not contain hostile spawns. Town transitions to unfinished gates are
    `blocked: true` with `blockedText`, plus guards; all four Havenreach gates are currently
    open to playable regions. The eastern coast consists of `saltwind_shore`, `tidewash_marsh`,
    `coral_harbor`, `sunken_causeway`, `tidebound_hollow` and the walk-in
    `coral_harbor_shrine`. The southern works consist of `cinderworks`, the walk-in
    `cinderworks_clinic`, `slagfall_quarry`, `foundry_yard`, `boiler_deeps` and
    `titan_assembly`. The western fairy woods consist of `silverglen`, the walk-in
    `moonwell_grove`, `gloamwood`, `moonmere` and `dreamspire`. The northern walk-in
    interiors are `silverbrook_farmhouse` and `silverbrook_barn`.
- **progression**: `{ maxLevel, xpToNext: [thresholds per level], levelUpFullRestore: true,
  backpackSlots (36 in current pack), moveIntervalTicks, deathRespawnArea }` (`xpToNext[level-1]` = XP needed to go
  from `level` to `level+1`; length `maxLevel - 1`).

## Simulation contract

- Fixed tick: **100 ms**. All durations in commands/data use ms or ticks as named.
- Distance metric: **Manhattan** (range/aggro/interaction/Chebyshev only for `reach` objectives).
- Player move interval: `progression.moveIntervalTicks` (2 ticks = 200 ms). Movement is
  grid-based, 4-direction, validated against walkability, NPCs, objects and living creatures.
  Attempting to move into an NPC, sign/chest or friendly creature automatically triggers
  `interact` (and stops held movement). Attempting to move into an attackable creature sets
  `state.targetId` and performs a basic attack when off cooldown; held movement keeps
  attempting attacks.
- Ranges: `rangeTiles` N means Manhattan distance ≤ N. Basic attack uses equipped weapon's
  `rangeTiles`; bow/staff ranged attacks require ammo if `weapon.ammoId` is set. If an archer
  has no arrows, basic attack falls back to a weak melee strike (1–2 dmg) — never locks out.
- Damage formula: `raw = rng.int(min, max) + perLevel * (level - 1)`; basic weapon attacks use
  `rng.int(weapon.minDamage, weapon.maxDamage) + floor((level - 1) * 0.5)` (improvised archer
  fallback is `rng.int(1, 2)`). Final damage = `max(1, raw - floor(target.defense / 2))` for
  player→creature and creature→player (player defense comes from armor/shield stats). Round
  down. All random draws use the seeded RNG in state; same seed + same commands = same result.
- Creature AI per tick: cooldowns tick down; territorial creatures aggro when player within
  `aggroRadius` or when damaged, move greedily toward player until adjacent, use first ready
  ability in range; return home & heal when beyond `leashRadius` and no longer engaged;
  skittish flee; wanderers amble deterministically. Dead regular creatures respawn after
  `respawnTicks` (default 300 ticks); unique spawns set flag `spawn:<areaId>:<spawnId>` and do
  not return. Entering an area rebuilds its entities, skipping unique spawns already flagged.
- Commands (`dispatchCommand(state, registry, command)`): `set_move {dx,dy}` (held intent),
  `attack {targetId?}`, `ability {abilityId, targetId?}`, `use_item {itemId}`,
  `equip {itemId}`, `unequip {slot}`, `interact {targetId?}`, `cycle_target`,
  `select_target {entityId}`, `accept_quest {questId}`, `complete_quest {questId}`,
  `shop_buy {shopId, itemId, quantity?}`, `shop_sell {shopId, itemId, quantity?}`,
  `heal_at_temple {npcId}`, `respawn`. Invalid commands emit an informative event; no throws
  for gameplay input.
- Events: `state.events` is an append-only queue drained by presentation/tests. Event types:
  `area_changed`, `transition_blocked`, `damage`, `heal`, `entity_died`, `xp_gained`,
  `level_up`, `loot`, `item_gained`, `item_used`, `item_equipped`, `item_unequipped`,
  `item_bought`, `item_sold`, `interaction`, `sign_read`, `chest_opened`, `quest_accepted`,
  `quest_progress`, `quest_completed`, `player_died`, `respawned`, `temple_healed`,
  `out_of_range`, `out_of_ammo`, `on_cooldown`, `not_enough_mana`, `no_target`,
  `backpack_full`, `not_enough_gold`, `cannot_use`, `blocked`, `message`, `telegraph` (a creature
  begins a wind-up cast with `entityId`, `abilityName`, `windupTicks`), `attack_evaded`
  (the telegraphed cast missed because the player left range), `boss_enraged` (a boss-tactic
  creature crossed 50% HP and entered its enraged phase).
- Death: at 0 HP the player is defeated (`state.dead = true`, movement disabled). `respawn`
  moves to the town temple (`areas` respawn point), restores HP/MP fully, clears defeat. No
  item loss. Save before reload persists the character; reloading a dead save respawns at the
  temple. Unique spawns are flagged permanently only when the kill credited an active quest
  objective; an uncredited unique kill (for example, killing the Alpha Wolf before accepting
  q4) is scheduled to respawn and is not flagged, preventing progression softlocks.
- Chests check backpack capacity for every rolled item before they open. If the loot does not
  fit, the chest stays closed and emits `backpack_full`, so items are never destroyed.

## Player systems

- Character fields: `vocation, level, xp, hp, mp, gold, equipment{main_hand,off_hand,armor,relic},
  inventory: [{ itemId, quantity }]`.
- Derived: `maxHp = baseMaxHp + hpPerLevel*(level-1) + equipment stats.maxHp`;
  `maxMp` likewise; `defense = sum(equipment stats.defense)`.
- Level up: subtract threshold from `xp`, increment level, full restore (hp/mp to new max).
  Cap at `progression.maxLevel`.
- Backpack: stackable items stack up to `maxStack`; equipment is one slot each; capacity
  `progression.backpackSlots`. Full backpack rejects pickups/purchases with `backpack_full`.
- Economy: `shop_buy` requires adjacency (Manhattan ≤ 1) to an NPC whose `shopId` matches;
  `shop_sell` same. `accept_quest`/`complete_quest` require adjacency to the giver/turn-in NPC.
  `interact` finds an adjacent NPC/friendly creature/object; returns `interaction` event with
  NPC name, lines and available actions (`accept_quest`, `complete_quest`, `open_shop`,
  `heal`). Talking to NPCs counts `talk` objectives.
- Starting loop: new game → choose vocation → spawn in Havenreach with starter gear/backpack
  and supplies → no mandatory draft/tutorial.

## Presentation contract

- Layout: full-viewport two-column app shell with no top header bar — central Canvas viewport
  (with small icon-only Sound/Help/Title HUD buttons and an overlaid world prompt) and a right
  character rail: hero status, objective, 8-slot Loadout (active slots `1`/`2`/`3`/`4` plus
  auto gear slots MAIN/OFF/BODY/RELIC), 6×6 Backpack icon grid with detail strip, and compact
  Event Log footnote. `Space` attacks, `E` interacts, `Tab` cycles targets; clicking loadout
  slots uses abilities/potions or unequips gear, clicking backpack tiles uses/equips items.
- Controls: arrows/WASD move; Space attack; `1` first ability; `2` second ability (level 3);
  `3` health potion (auto-selects carried tier); `4` mana potion (auto-selects carried tier); `E` interact/talk/open;
  `Tab` cycle target; `Esc` close modal/help; click creature to target, click inventory item
  to use/equip, click equipment to unequip; `Sound: On/Off` toggles procedural audio.
- Screens/modals: vocation choice (title/create), NPC dialogue with action buttons, shop
  (buy/sell), defeat overlay with “Wake at Temple”, help/controls, save indicator. No tutorial
  overlay; guard/landmark/signs teach the north road.
- Renderer: original procedural pixel art only (no external images/fonts/network). Logical
  canvas 576×464 px (18×14.5 tiles at 32 px/tile, upscaled into a full-width/full-height
  stage), camera follows player, nearest-neighbor pixel scaling, area themes vary palettes, ambient
  particles and audio beds. Creature health bars, target highlight, floating damage/heal
  numbers, NPC/object labels (building names render on a plaque above the door). Eastern
  additions include `crab` and `serpent` creature shapes,
  `dock`/`coral` tiles, the `boat` prop, five coastal palettes and themed ambience. Southern
  additions include the `titan` boss silhouette, `iron_plate`/`grate`/`rail`/`slag` tiles,
  `boiler`/`gear_pile`/`steam_vent`/`crane` props, five industrial palettes and themed
  embers/steam ambience. Western additions include the `fae` and `treant` silhouettes, five
  twilight/moonlit palettes (`feywood`, `gloam`, `moonmere`, `dream`, `interior_fey`), and
  drifting star/mote particles with themed ambience beds.
- Save: automatic after area change, combat rewards/level-up, loot, trades, quest events, and
  every 5 s during play; also on `beforeunload`. Title offers Continue when a save exists.
- Build in Havenreach; prefer clarity and reliability over effects. Defer broad device testing.

## Milestones (sprint checkpoints)

| Sprint | Exit condition | Verification |
|---|---|---|
| 0 · Discovery | Decision record + contract + schema/validator + fast commands | `npm run validate`, sample fixtures |
| 1 · First walk | Vocation start gear, walk Havenreach, north gate → Farms, return | headless transition + browser smoke |
| 2 · First expedition | Kill a rat, collect loot, sell at merchant, reload saved result | deterministic tests + save roundtrip |
| 3 · Living region | All vocations, neutral/friendly creatures, healing, death/respawn, cave loop | systems tests |
| 4 · Northern campaign | Level 8 reachable via play, quest chain, Alpha Wolf boss, reward + eastern hint | full headless route test |
| 5 · Playability | Browser journeys, tuning, readability, polish | browser smoke + human playtest notes |
| 6 · Eastern coast | Levels 9–16 reachable via play through Saltwind Shore, Tidewash Marsh, Coral Harbor, Sunken Causeway and Tidebound Hollow; Tidebound Hierophant boss | full eastern campaign test for all vocations + browser eastern check |
| 7 · Southern works | Levels 17–24 reachable via play through Cinderworks, Slagfall Quarry, Foundry Yard, Boiler Deeps and Titan Assembly; Iron Regent boss | full southern campaign test for all vocations + browser southern check |
| 8 · Western fairy woods | Levels 25–32 reachable via play through Silverglen, Moonwell Grove, Gloamwood, Moonmere and Dreamspire; Gloam Sovereign boss | full western campaign test for all vocations + browser western check |

## Dispatch notes

- A · Content & tools: schema/registry/validator, sample pack, final northern content data.
- B · World + C · Presentation + D · Simulation + E · Character & economy + F · Regional content
  + G · Verification are owned in waves; shared files have one writer (PM).
- Each handoff returns changed paths, command/result, reproducible demo, risks, next dependency.
- Distinguish implemented behavior from fixtures in every report.
