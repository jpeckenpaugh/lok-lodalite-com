# Status — 2026-12-27

**Destination:** `lok.lodalite.com` static build · **Playable locally:** `python3 -m http.server 8080`

## Scale & layout pass (post-playtest)

First production playtest flagged world scale, left-hand margins/log, building labels
and collision behavior. Fixed locally:

- **World zoom ~2×:** canvas logical resolution changed from 1152×800 (36×25 tiles) to
  **576×464 (18×14.5 tiles)** while upscaling into a full-width/full-height stage. At
  1429×857 the canvas displays at **1037×835 CSS px**; the player sprite is **~29×47 CSS px**
  instead of ~12×19 px (~3.25%). Camera follows the player.
- **Full-bleed layout:** removed the top LOKARTA header and centered max-width margins. The
  two-column shell (stage + 360px sidebar) fills the viewport with 10px side padding and
  fits 1429×857 exactly (`scrollHeight: 857`, no page scrollbar).
- **8-slot auto Loadout replaces the bottom action bar:** sidebar Loadout now has four keyed
  active slots (`1` Ability 1, `2` Ability 2, `3` Health, `4` Mana) plus four auto gear slots
  (`MAIN`, `OFF`, `BODY`, `RELIC`) with icons, text overlays, key labels, cooldown/lock state
  and click-to-use/unequip. The old Worn Equipment list and bottom action bar are removed.
- **6×6 Backpack grid (36 slots):** `backpackSlots` raised from 24 to 36; the backpack is
  rendered as a 6×6 grid of icon tiles with short text overlays, stack-count badges,
  hover/focus detail strip and click-to-use/equip. All items use original inline SVG category
  icons rather than long row labels.
- **Top bar removed / HUD icons:** Sound, Help and Title are now small icon-only HUD buttons
  overlaying the viewport top-right, with a compact save indicator. The world prompt is now a
  translucent overlay at the bottom-left of the canvas instead of a bar underneath.
- **Building names above doors:** town building labels now render on a compact dark plaque
  above each door instead of on the ground in front of the building.
- **Bump interactions / bump attacks:** walking into an NPC, sign/chest or friendly creature
  automatically interacts with it and stops held movement. Walking into an attackable enemy
  sets `state.targetId` to that enemy, faces it and performs a basic attack when ready;
  held movement keeps attacking on cooldown.
- **Interiors resized to match exterior buildings:** all ten walk-in interiors rebuilt from
  uniform 30×18 rooms to compact layouts:
  - Havenreach: Temple 16×11, Guildhall 13×9, Tobin's 13×9, Bank 13×9, Silver Stag 15×10,
    Hagar's Forge 13×9.
  - Elsewhere: Silverbrook Farmhouse 13×9, Shrine of the Tides 14×10, Steamclinic 13×9,
    Moonwell Grove 15×10.
  Linear interior/exterior oversizing drops from 3.3–6× wide × 3.6× tall to roughly 1.4–2.2×,
  and door targets/spawns/talk positions were updated.
- **Event Log moved:** removed the permanent left panel. It is now a compact scrollable
  footnote under the Backpack in the right sidebar (max-height 86px, smaller type).
- **Small text fixes:** header subtitle "Four-Region Proof of Concept"; in-game hint
  `1/2 abilities · 3/4 potions`.
- **Follow-up playtest fixes:**
  - **Silverbrook Barn opens:** barn map tile changed to a doorway with a cleared lane from
    the main farm path; added a compact 13×9 `silverbrook_barn` interior (hay bales, troughs,
    crates, barrels, loft shelf, exit) so the door is no longer blocked.
  - **Shepherd's Cache unblocked:** cleared the two tree tiles at The Meadows (30,3) and
    (31,3) so the chest at (32,3) is reachable on foot.
  - **Chest reward feedback:** opening a chest now stacks floating `+item` / `+gold` labels
    above the player for ~2.4 s (and keeps the toast/log line), so grants are visible in-world.
  - **Larger dialogue text:** NPC dialogue copy increased from 14px to 17px (1.65 line-height)
    and the dialogue modal widened to 640px for readability.

### Verification (local)

`npm run validate` → 0 errors; `npm test` → **48 passed, 0 failed** (including new bump
NPC/object/friendly/hostile, barn-door and Shepherd's Cache reachability coverage); browser
smoke, northern journey, eastern, southern and western checks all pass against
`http://127.0.0.1:8080/` with no console errors. Browser bump and chest-float checks passed
(dialogue, notice, target+attack on rat, chest grants above player).

### Deployment state (post-scale pass)

- Production remains at `d2ae4ec` (all four regions, pre-scale pass).
- Scale/layout, interior resizing, bump interactions and updated tests are **uncommitted in
  the working tree** for localhost review before pushing live.

## Western fairy-woods campaign (sprint 6)

The West Gate is now open and completes the four-region POC with an original enchanted-forest
campaign for levels 25–32 and the level-32 cap:

- **New areas (5, total 30):**
  - **Silverglen** (40×28, feywood, safe) — lantern-lit fairy market hub with Warden Lodge,
    Moonwell Grove entrance, Aelith's Moon Market, Feywright Forge, The Mossy Lantern inn,
    plaza/fountain, pond, Warden Sylvara, Merchant Aelith, Feywright Nim, Lorekeeper Thistle,
    friendly moonhare, lantern board and chest.
  - **Moonwell Grove** (15×10 after scale pass, interior_fey, safe) — walk-in moonwell sanctuary with glowing
    pool, crystal corners, altar, benches, Springkeeper Niamh healing.
  - **Gloamwood** (38×26, gloam) — twilight stream and bridge, Wayfinder Rowan and Forager
    Briony's camp, thornlings, gloam moths and briar wolves across four zones, trail marker
    and cache.
  - **Moonmere** (38×26, moonmere) — moonlit lake with crystal islets, shore trails, camp of
    Grovekeeper Maelis, moon wisps, mire treants and moonmere serpents, shore marker and
    offering chest.
  - **The Dreamspire** (36×26, dream) — star-drowned floating court with carpeted cross,
    crystal/monolith dais, side terraces with briar knights and cache, Herald Lark, threshold
    sign and the unique **Gloam Sovereign** boss (1,600 HP, three abilities, enrages).
- **New quest chain (4, total 16), unlocked by `south_regent`:**
  `west_briar` (4 thornlings, check in with Rowan) → `west_gloam` (4 gloam moths, 3 briar
  wolves, report to Maelis) → `west_moonmere` (3 moon wisps, 3 mire treants, 2 moonwell
  essence consumed) → `west_sovereign` (defeat the Gloam Sovereign; rewards the Crown of the
  Gloam relic and ends at max level 32).
- **New creatures (9, total 35):** friendly moonhare; thornling (ambush), gloam moth
  (ranged), briar wolf (pack), moon wisp (ranged, always drops moonwell essence), mire
  treant (charge), moonmere serpent (dart), briar knight (charge) and the Gloam Sovereign
  (boss). All use existing tactics/effect kinds.
- **New NPCs (9, total 55):** Warden Sylvara, Merchant Aelith, Feywright Nim, Springkeeper
  Niamh, Wayfinder Rowan, Forager Briony, Grovekeeper Maelis, Lorekeeper Thistle and Herald
  Lark, with custom looks, dialogue, quests, shops and healing. Town guards/notice board/
  traveler/clerk/banker and prior quest hints now reflect all four gates being open.
- **New gear/items/tables:** gloamsteel blade, moonstring bow, starlight staff, briarwarden
  maul, moonweave mantle, moonglass aegis, gloam amulet, Crown of the Gloam; moonlit
  health/mana potions (150 HP / 100 MP); moonwell essence, gloam silk, fairy dust, briar
  heart, moonstone and sovereign star; 12 loot tables and 2 shops (Aelith's Moon Market,
  Nim's Feywright Forge). Hotkey potion selection now includes the moonlit tier.
- **Tuning:** level 24–32 XP thresholds are 2,200–4,300 per level; all four vocations finish
  the complete northern+eastern+southern+western run at **level 32 / max level** with
  ~1,650–2,600 gold. Boss damage/HP and quest potion rewards were tuned so every vocation
  can defeat the Gloam Sovereign with sensible gear/supply shopping.
- **New renderer/audio content:** `fae` and `treant` silhouettes, nine NPC looks, five
  palettes (`feywood`, `gloam`, `moonmere`, `dream`, `interior_fey`), vignette/lighting,
  drifting star-mote particles and procedural ambience beds. No new tiles/props were needed;
  the region reuses the existing tile/prop primitives.
- **Verification:** `npm run validate` → 0 errors (`tiles=37, appearances=86, effects=62,
  abilities=62, items=79, vocations=4, lootTables=47, creatures=35, npcs=55, shops=8,
  dialogues=55, quests=16, areas=30`); `npm test` → **46 passed, 0 failed** (~4 s), including
  all four vocations completing all four campaigns to level 32; browser smoke, northern
  journey, eastern, southern and new `tests/browser-western.mjs` pass with no console
  errors; all western areas visually inspected via canvas screenshots.

### Deployment state

- Sprint 3 POC was committed as `2b0024e` and pushed to `origin/main`.
- Eastern coast expansion was committed as `527c641` / `8c8b28c` and pushed.
- Southern works were committed as `2ec854d` and western fairy woods as `4a3cb2a`;
  all four regions are pushed to `origin/main` and served live at
  `https://lok.lodalite.com/`.

## Southern machine-workshop campaign (sprint 5)

The South Gate is now open to a full original industrial campaign for levels 17–24, built
data-first on the existing primitives plus clustered industrial art/audio themes:

- **New areas (6, total 25):**
  - **Cinderworks** (40×28, foundry) — safe workshop town with Gearworks Hall, Steamclinic,
    Supply Depot, Artificer Forge, The Copper Kettle, market plaza/fountain, Foreman Hester,
    Quartermaster Della, Artificer Brann, Clerk Fenwick, Stoker Gus, friendly clockwork hound
    Ticker, sign and chest.
  - **Steamclinic** (13×9 after scale pass, interior) — walk-in clinic with beds, boiler, candles, counters
    and Mender Ysolde healing.
  - **Slagfall Quarry** (38×26, quarry) — red-rock quarry with rails, slag pools, Rigger
    Otis's camp, scrap hounds and coil crawlers across four zones, sign and lockbox.
  - **Foundry Yard** (38×28, factory) — foundry hall, smelter, clocktower, workshop, iron
    apron with Forge-Mistress Kael, coil crawlers, cinder wisps, sign and cache.
  - **Boiler Deeps** (36×26, boiler) — iron catwalks and grates over coolant with steam
    serpents, slag golems, gear sentinels, Sentry Halden, sign and locker.
  - **Titan Assembly** (36×26, engine) — central engine arena with side platforms/cache, the
    unique **Iron Regent** boss (1,100 HP, three abilities, enrages) and warning sign.
- **New quest chain (4, total 12), unlocked by `east_hierophant`:**
  `south_quarry` (4 scrap hounds, check in with Otis) → `south_foundry` (4 coil crawlers,
  3 cinder wisps, report to Kael) → `south_boiler` (3 steam serpents, 3 slag golems, 2
  pressure cores consumed) → `south_regent` (defeat the Iron Regent; rewards the Heart of
  the Forge relic).
- **New creatures (8, total 26):** friendly Ticker; scrap hound (pack), coil crawler (dart),
  cinder wisp (ranged), slag golem (charge), steam serpent (ambush), gear sentinel (charge,
  always drops pressure cores), and the Iron Regent (boss). All use existing tactics/effects.
- **New NPCs (9, total 46):** Foreman Hester, Quartermaster Della, Artificer Brann, Mender
  Ysolde, Rigger Otis, Forge-Mistress Kael, Sentry Halden, Clerk Fenwick and Stoker Gus,
  with custom humanoid looks, quest dialogue, guild/forge/supply services and updated town
  gate/notice/guard/traveler text.
- **New gear/items/tables:** cindersteel blade, steamstring bow, arc-coil staff,
  forgewarden maul, slagplate vest, aegis gear shield, ember-loop charm, Heart of the Forge;
  superior health/mana potions; scrap plate, brass gear, cinder crystal, coil wire, slag
  ingot, pressure core, regent core; 12 loot tables and 2 shops (Della's Supply Depot,
  Brann's Artificer Forge).
- **Tuning:** level 16–24 XP thresholds are 1,400–3,000 per level; all four vocations finish
  the full northern+eastern+southern run at **level 24** (XP 1,323–1,638) with ~850–1,350
  gold. Enemy damage/HP and reward potions were tuned so every vocation can beat the Iron
  Regent with reasonable gear/supply shopping.
- **Potion hotkeys:** `3`/`4` now automatically select from carried potion tiers (basic →
  greater → superior; HUD meta shows total count and the heal/restore of the next dose).
- **New renderer/audio content:** `titan` boss shape, `iron_plate`/`grate`/`rail`/`slag`
  tiles, `boiler`/`gear_pile`/`steam_vent`/`crane` props, nine NPC looks, five industrial
  palettes (`foundry`, `quarry`, `factory`, `boiler`, `engine`), light sources, embers/steam
  particles and procedural ambience beds.
- **Verification:** `npm run validate` → 0 errors (`tiles=37, appearances=68, effects=45,
  abilities=45, items=63, vocations=4, lootTables=35, creatures=26, npcs=46, shops=6,
  dialogues=46, quests=12, areas=25`); `npm test` → **43 passed, 0 failed** (~2 s), including
  all four vocations completing all three regional campaigns to level 24; browser smoke,
  northern journey, eastern check and new `tests/browser-southern.mjs` pass with no console
  errors; new areas visually inspected via canvas screenshots.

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
  - **Shrine of the Tides** (14×10 after scale pass, interior) — walk-in temple with altar, pews, candles,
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
- **Six walk-in interiors** (compact 13×9–16×11 rooms after the later scale pass) with wood/stone floors, carpets, warm lighting,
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
  corridor. *(Superseded by the later scale pass: 576 × 400 logical / 18 × 12.5 tiles visible.)*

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
| 6 · Eastern coast | **Done and deployed** | Full original eastern pack: 6 areas, 4-quest chain, 7 NPCs, 7 creatures, gear, shops, boss, themes/art/audio; all four vocations reach level 16; browser eastern check passes. |
| 7 · Southern works | **Done and live** | Full southern pack: 6 areas, 4-quest chain, 9 NPCs, 8 creatures, gear, shops, Iron Regent boss, 5 themes/tiles/props/art/audio; all four vocations reach level 24; browser southern check passes. |
| 8 · Western fairy woods | **Done and live** | Full western pack: 5 areas, 4-quest chain, 9 NPCs, 9 creatures, gear, shops, Gloam Sovereign boss, 5 themes/2 new shapes/art/audio; all four vocations reach level 32; browser western check passes. |

## Verification commands

- `npm run validate` — content schema/refs/maps/quests/themes validation, 0 errors (31 areas,
  16 quests, 55 NPCs, 86 appearances, 79 items, 37 tiles).
- `npm test` — 48 headless tests, 0 failures (~4 s): content validation, all four vocations
  completing the full northern campaign (level 8), eastern campaign (level 16), southern
  campaign (level 24) and western campaign (max level 32), second abilities/AoE/unlock rules,
  deterministic combat/RNG/loot, ranges/cooldowns/ammo/mana, inventory/equipment/backpack,
  potion tier selection, shops, quest gating/idempotency/fetch consumption, level-up restore,
  death/respawn, save round-trip + dead-save + missing-content handling, all four Havenreach
  gates, content-only quest flag triggers, friendly/smith flows, unique boss persistence,
  eastern/southern/western content flows, full northern route with mid-run save/reload.
- `tests/browser-smoke.mjs` — optional Playwright smoke (new game, movement, sign, help,
  title/continue, no browser errors).
- `tests/browser-journey.mjs` — optional full northern UI journey, finishing at level 8.
- `tests/browser-eastern.mjs` — optional eastern UI check: East Gate, Lysa, Maris' shop,
  crab combat, marsh/harbor transitions, Nerissa turn-in, Tide shrine heal, Calder's forge.
- `tests/browser-southern.mjs` — optional southern UI check: South Gate, Hester's quest,
  Della's supplies, Brann's forge, Steamclinic heal, superior potion hotkey, quarry travel
  and a real scrap hound fight.
- `tests/browser-western.mjs` — optional western UI check: West Gate, Sylvara's quest,
  Aelith's market, Nim's forge, Moonwell Grove heal, Gloamwood thornling fight, Moonmere and
  the Dreamspire threshold with Herald Lark.

## Known gaps / deferred

- Human playtest feedback (combat feel, route clarity, balance, readability, all four
  regional tuning) not yet collected.
- No touch/mobile controls; broad device/performance sweeps deferred as planned.
- All four regions of the four-region POC are playable; no blocked region gates remain.
- All four regions are live at `4a3cb2a` (southern at `2ec854d`, eastern at `8c8b28c`,
  northern POC at `2b0024e`).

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
