# Lokarta | Project manager brief

**Proposed destination** [lok.lodalite.com](https://lok.lodalite.com/) · **First release** Single-player browser proof of concept

Build a world where a level 1 adventurer can leave a walled town, learn which creatures to approach, survive an expedition, return with something useful and head out again. Prove that loop in the north through level 8. The other three gates should make players curious about where they can go next.

**Your first assignment as PM** is to choose a technical approach, delegate independent work and integrate a playable route from character creation through the north gate. You own the implementation decision. No particular fork, language migration or engine rewrite is prescribed.

## 1. Learn from the existing games

Start with a short, parallel review. Inspect source where available and distinguish working behavior from design documents. Record the relevant module paths, dependencies, reuse rights and any uncertainty. Keep the decision record to one page and move straight into implementation.

| Reference | Questions for the reviewer |
|---|---|
| [Play Park](https://pp.livive.net/) | How are areas connected, entities placed and collisions handled? Trace one character from asset definition to movement. Examine DiceBear, licensed 3D models and sprite panels. What can we use without importing the social game? |
| [Lokarta V4](https://lk.livive.net/) · [source](https://github.com/jpeckenpaugh/lokarta-v4) | Trace one input through simulation, combat, HUD and save state. Identify assumptions about tower floors, party recruitment and card drafting. Preserve the familiar player experience. |
| [Tower of Tides](https://tot.lodalite.com/) | How does geography teach the player? Study landmarks, signs, blocked routes, town services, quest clues and area transitions. |
| [Lodalite](https://lodalite.com/) | Check existing conventions for browser delivery, input, shared packages and fast builds. Adopt what fits. |
| [Tibia](https://www.tibia.com/) | Use its town-to-wilderness expeditions, real-time encounters, spatial danger and vertical exploration as design references. Create original maps, characters and assets. |

For each subsystem choose **reuse, extract, adapt or reimplement**. Compare candidate approaches on time to first playable route, coupling, content authoring, testability and independent agent ownership. Where uncertain, try loading one map and one entity before committing. Keep upstream projects intact.

## 2. Player experience

- Choose a vocation and spawn in Havenreach at level 1, equipped and able to fight immediately. Starting gear must work before accepting a quest. No mandatory opening draft.
- Lean heavily on LK's central viewport, left event log, right character panel, HP/MP/XP, hotkeys, worn equipment and backpack. Replace tower counters with location, local danger and the current objective. Keep movement and combat in the world.
- Let players explore town, ask for directions and walk north. A visible landmark and a guard's advice should make the first outing understandable without a tutorial overlay.
- Give players a reason to return with loot. Sell a drop, buy supplies or upgrade equipment, heal and venture farther. Allow hunting outside the quest chain.
- Persist character, inventory, location, relevant world changes and quest state locally across reloads. A defeated player returns to the temple with a viable way to resume.

Suggested starters are Fighter with sword and Heavy Strike, Archer with shortbow and Power Shot, Magician with staff and Fire Bolt, and Paladin with mace, shield and Minor Heal. Include a backpack and basic healing supplies. Verify ranged characters have ammunition or a usable default attack.

## 3. Build one region first

Place the walled town at the center of a large, expandable map. Provide four recognizable gatehouses and roads. North is playable in the POC. Mark unfinished exits clearly with guards or visible barriers. Once populated, favor danger and warnings over arbitrary level locks. Keep the town safe from pursuing monsters.

| Gate | Proposed levels | Theme | First release |
|---|---|---|---|
| North | 1–8 | Animals, farms, woods and caves | Complete playable region |
| East | 9–16 | Aquatic settlements and coastal creatures | Gate and preview |
| South | 17–24 | Machines, workshops and sentinels | Gate and preview |
| West | 25–32 | Fairies and enchanted forests | Gate and preview |

Themes, names and later level bands are working choices. Every region should eventually include friendly and hostile inhabitants of its theme. Separate appearance, faction and behavior so a wolf can be a threat, a neutral animal or a friendly guide.

**Havenreach.** Start with a square, four gates, a temple, a merchant and a quest giver. Use a smith, inn, cottages, bank and guild as landmarks where useful. Defer elaborate service interiors. Choose map dimensions and loading strategy after measuring movement speed and travel time.

| Northern route | Levels | What the player learns |
|---|---|---|
| Farms | 1–2 | A shepherd points out rats. Learn targeting, loot and the way home. |
| Meadows | 2–3 | Separate harmless wildlife from territorial boars. Find a useful supply. |
| Whispering Woods | 3–5 | Follow a ranger's clue, manage several wolves and find a cave entrance. |
| Blackroot Caves | 5–7 | Descend, help a stranded miner and return through a reliable exit. |
| Moonfang Ridge | 7–8 | Defeat the Alpha Wolf, collect a reward and hear about the eastern coast. |

Keep this story replaceable. A useful early milestone is one rat, one drop and one merchant transaction. Expand only after that loop works.

## 4. Engineering requirements

**Modular code and JSON-defined game primitives are mandatory.** Keep the entry point focused on wiring modules together. Split by responsibility when a file starts owning unrelated behavior. Moving a giant controller into a directory of helpers while retaining shared mutable globals would leave the same integration problem.

| Boundary | Owns |
|---|---|
| Content | Schemas, registries, stable IDs, asset references and validation |
| World | Areas, coordinates, transitions, collision and spawn zones |
| Simulation | Clock, entity instances, movement, behavior and combat resolution |
| Player systems | Equipment, inventory, economy, progression and quest modules |
| Presentation | Input mapping, camera, renderer, HUD, dialogue and feedback |
| Persistence | Versioned local saves, restoration and missing-content handling |

These are responsibilities, not a prescribed file tree. Keep rules runnable without a DOM. Feed player commands to simulation and expose state and events to presentation. Keep authored definitions immutable and store changing values on instances. Keep save keys separate from previous games. Avoid a new framework or worker migration unless it solves a demonstrated problem.

### Example content contract

This example illustrates references across definitions. Split content into independently owned files or packs. The PM chooses the final schema.

```json
{
  "effects": [
    {"id": "bite_damage", "kind": "damage", "amount": 8}
  ],
  "abilities": [
    {"id": "bite", "rangeTiles": 1, "cooldownMs": 1500, "effects": ["bite_damage"]}
  ],
  "creatures": [
    {
      "id": "grey_wolf",
      "appearance": "wolf_grey",
      "family": "animal",
      "disposition": "hostile",
      "behavior": "territorial",
      "level": 4,
      "maxHp": 48,
      "abilities": ["bite"],
      "lootTable": "wolf_common",
      "xp": 24
    }
  ],
  "spawns": [
    {"id": "west_pack", "zone": "woods_west", "creature": "grey_wolf", "count": 3}
  ]
}
```

The appearance, behavior, zone and loot table above must resolve in their own registries. Define vocations, items, NPCs, maps, shops, dialogue, quests and XP curves the same way. Support a small set of reusable operations such as damage, heal, grant item and set quest flag. Add code for genuinely new mechanics. Keep executable scripts out of JSON.

Validate shape, duplicate IDs, unresolved references, invalid spawn positions and broken destinations. Report the source file, offending field and ID. Track asset source, creator, license, attribution and transformations. Prefer existing compatible assets and reusable panels. Allow explicit placeholder assets during development.

## 5. Sub-agent operating plan

**PM owns integration.** Assign the three reference reviews for PP, LK and TOT concurrently where capacity allows. Then publish a small working example, module boundaries, shared interfaces and named owners. Start with one vocation, one map transition and one creature as fixtures. Use the following work packages in waves according to capacity.

| Owner | Deliverable | Dependency and handoff |
|---|---|---|
| A · Content and tools | Schemas, registry, sample pack, fast validator | Publish sample IDs and validation command first. |
| B · World | Town, gates, collision, northern route, cave and return | Use A's example pack. Hand off spawn locations and traversable paths. |
| C · Presentation and assets | LK-style layout, input, camera, character rendering, asset manifest | Start with fixture state. Bind to agreed commands and events. |
| D · Simulation | Movement rules, dispositions, combat, death and respawn | Test against a small fixture map. Agree collision API with B. |
| E · Character and economy | Starters, inventory, XP, merchant and save/restore | Agree reward events with D. Demonstrate equip, sale and reload. |
| F · Regional content | NPCs, encounters, loot, quest chain and boss | Author data against A's contracts and B's named zones. Report missing primitives. |
| G · Verification | Headless scenario and cross-module checks | Build a short repeatable run from creation to return. Report failures by owner. |

### Instructions to include in every assignment

1. State the player-visible outcome, owned paths, dependencies, sample inputs and acceptance check. Give each shared file one writer. Use separate branches or worktrees when available.
2. Work within the agreed interface. Propose shared changes to the PM with an example and affected consumers. Continue independent work with fixtures while waiting.
3. Keep changes scoped. Leave unrelated refactors, placeholder polish and broad browser sweeps for later. Record assumptions and known gaps.
4. Return changed paths, command and result, a reproducible demonstration, unresolved risks and the next dependency. Distinguish implemented behavior from simulated fixtures.

Integrate small changes in dependency order. The PM owns shared wiring and resolves conflicts. Run the fast checks after each merge. Replace fixtures with real modules as soon as both sides are ready. Keep a single backlog for deferred issues.

## 6. Sprint checkpoints and testing budget

| Sprint | Exit condition |
|---|---|
| 0 · Discovery | Record subsystem choices and owners, agree example data and a fast build command. Proceed directly to implementation. |
| 1 · First walk | Choose a class, see equipped gear, walk through town, exit north and return. |
| 2 · First expedition | Fight a creature, earn XP, pick up loot, sell it and reload the saved result. |
| 3 · Living region | Add neutral and friendly encounters, all four vocations, healing, death, respawn and cave traversal. |
| 4 · Northern campaign | Reach level 8 through playable encounters, finish a regional quest, defeat the boss and return for a reward. |
| 5 · Playability | Run full browser journeys, tune combat and travel, improve readability and replace weak placeholders. |

**Early iterations.** Provide one fast command for build/import checks, JSON validation and affected unit tests. Aim for seconds. Use deterministic headless scenarios for XP, equipment, combat, rewards, saves and map transitions. Include checks for duplicate quest rewards and broken return routes.

**Early milestones.** The PM runs one short integrated browser smoke check when a visible milestone is ready. Verify load, movement and the new interaction. Skip repetitive per-agent browser runs, screenshot comparisons and broad device testing. Investigate browser-specific blockers when necessary. Fix crashes, invalid data, lost saves and blocked progression promptly. Log minor visual defects and placeholder behavior for later.

**After the loop stabilizes.** Test fresh and resumed games, all vocations, extended sessions, balance, input, performance and responsive layouts. Record what was actually exercised.

## 7. Decision at the end of the POC

Ask an agent unfamiliar with the implementation to author a small eastern test pack containing a friendly aquatic NPC, one hostile creature, a spawn zone, loot and a merchant entry. Reuse existing movement and effects. Measure how much engine code changed and why. Aim for 80–90% of the expansion effort in data, maps and assets. A new underwater movement rule is a reasonable extension. Hardcoding a new fish into combat or the HUD signals a design problem.

Defer full eastern content, multiplayer, autonomous adventurers, housing, pet systems and procedural world generation. The first release succeeds when a player can complete a satisfying northern expedition and another contributor can extend the world without editing unrelated systems.
