# Lokarta POC — Decision record (one page)

**Date:** 2026-12-26 · **Owner:** Project manager agent · **Destination:** [lok.lodalite.com](https://lok.lodalite.com/)

## Scope chosen

Single-player browser POC in **lok-lodalite-com**: choose a vocation, spawn in Havenreach,
walk the playable northern route (Farms → Meadows → Whispering Woods → Blackroot Caves →
Moonfang Ridge), fight in real time, loot, trade, level to 8, complete a short regional
quest chain, defeat the Alpha Wolf and return for a reward. East/South/West gates are
visibly guarded previews. Defer full eastern content, multiplayer, housing, pets,
procedural generation (per `concept.md` §7).

## Reference review summary (parallel review)

| Reference | Findings | Decision |
|---|---|---|
| **Lodalite.com** (`jpeckenpaugh/lodalite-com`, MIT) | Zero-build static ES modules served from repo root by GitHub Pages; Node syntax/test scripts; PM-owned coordination docs; no external runtime deps. | **Adopt** delivery, docs, validation/test conventions. |
| **Lokarta V4** (`lokarta-v4`, author-owned; **no LICENSE file**) | 10 Hz grid simulation in a Web Worker, IndexedDB saves, 23 JSON catalogs, heavy party/tower/Fate-Grant systems; OpenMoji and other third-party assets bundled. Strong player-facing layout: central viewport, event log, right character panel, HP/MP/XP, hotkeys, equipment, backpack. | **Adapt concept** (UX layout, data-catalog mindset, effect/ability/creature separation). **Reimplement** all code and make original art/world; do not copy unlicensed code/assets. Do not port worker, IndexedDB, party, tower, drafting. |
| **Tower of Tides** (`tot-lodalite-com`, MIT) | JSON campaign with manifest, map legends, content validator, geography-led teaching (roads, landmarks, signs, guarded routes, explicit blocked doors); deterministic tests. | **Adapt** JSON-authoring/validation patterns and geography-teaching approach. **Reimplement** runtime for real-time grid play. |
| **Play Park** (`pp-livive-net`, MIT) | Reviewed for area connection, entity placement, collision and avatar/sprite-panel approach; bundles some third-party assets with uncertain provenance. Social systems and external assets are out of scope. | **Reimplement** simple tile collision/placement and deterministic local sprites; import nothing from the social game or its assets. |
| **Tibia** (design reference only) | Town-to-wilderness expeditions, real-time spatial danger, visible warnings before danger, vertical cave exploration. | Original maps/names/characters/assets only. |

**Reuse rights:** all new code, data and procedural art in this repo are original and covered
by the root MIT license. Upstream repos stay untouched in `/tmp/opencode/refs`; only the
Lodalite/TOT MIT patterns were studied for conventions. No third-party assets are imported.

## Technical approach (subsystem choices)

| Subsystem | Choice | Why |
|---|---|---|
| Delivery | Static, zero-build native ES modules + JSON + Canvas 2D at repo root; `python3 -m http.server` for dev | Matches Lodalite conventions; fast checks; easy GitHub Pages hosting; no dependency risk. |
| Content | JSON files under `data/` + `tools/validate-content.mjs` + `src/content/` registry/schema; immutable definitions, stable IDs | Mandatory modularity; validates shape, duplicate IDs, unresolved refs, spawn tiles, transitions, and reports file/field/ID. |
| World | Tile grids with per-area legend, walkability/collision, named spawn zones, NPC placements, object/chest placements, transition tiles | Data-only maps; geography teaches routes; expandable for eastern pack. |
| Simulation | Pure DOM-free deterministic 10 Hz fixed tick (100 ms); grid movement and range; seeded PRNG; commands in, state/events out | Testable headless route; real-time feel; no worker needed for POC; small code surface. |
| Player systems | Pure modules: vocations/starters, inventory/equipment, economy/shops, progression, quests/interactions | Rules runnable in Node; save keys separated; economy/quest rewards idempotent. |
| Presentation | Vanilla DOM HUD + Canvas renderer, original procedural pixel sprites/tiles, LK-inspired three-column layout | Familiar player experience without copying assets; zero runtime dependencies. |
| Persistence | Versioned `localStorage` save (`lok.lodalite.com.save.v1`), pure serialize/restore helpers with missing-content handling | Separate from prior games; cross-reload persistence tested headlessly. |
| Tests | `node --test tests/*.test.mjs` + `npm run validate`/`npm test`; deterministic headless scenario from creation to boss; optional browser smoke | Fast feedback in seconds; agent-owned verification. |

## Uncertainty / known gaps

- Play Park monorepo review was broad rather than exhaustive; nothing from it is needed for the POC runtime.
- Browser layout/polish and balance need human playtesting; defer broad device sweeps until the loop is stable.
- LK's original sprite assets were not reused because their licensing is unclear; visual polish uses original procedural art first.
