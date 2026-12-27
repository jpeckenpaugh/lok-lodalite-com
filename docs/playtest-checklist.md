# Human playtest checklist — northern POC

Run locally: `python3 -m http.server 8080` → `http://127.0.0.1:8080/`

Please record what you actually did and anything confusing, unfair, or broken.

## First 5 minutes

1. Open the page with no save. Click **New Game**, choose a vocation, and confirm you spawn
   in Havenreach with gear, backpack supplies, and no tutorial/draft interruption.
2. Try each vocation briefly (or one fresh run each): can you attack with Space, fire your
   `1` ability, and see the `2` ability unlock at level 3? Archer: do arrow counts drop and
   does out-of-ammo fallback work? Magician: does mana drain/restore and Frost Wave hit
   multiple enemies? Paladin: do Minor Heal and Dawn Smite work? Fighter: does Sweeping Cleave
   hit adjacent enemies?
3. Walk north with `W`/`↑`. Find Captain Orla by the north gate and read the plaza notice
   board. Is the north road/objective understandable without reading this checklist?
4. Enter Silverbrook Farms. Talk to Shepherd Ilse, kill four field rats, collect drops.
   Did you understand targeting, loot, and the way back to town?
5. Return to Captain Orla and turn in the quest. Sell rat tails to Tobin, buy a supply, and
   rest at Sister Elowen if hurt. Does the economy feel worth it?
6. Walk past the temple/smith/inn/guards. Are East, South, and West gates clearly marked as
   closed previews, with a guard or barrier explaining why?

## Mid-run

7. Reload the page mid-quest and click **Continue Journey**. Verify location, gold, gear,
   backpack, quest progress, and level survived.
8. Go north through Meadows (note harmless deer/rabbits, territorial boars, the friendly
   tortoise), into Whispering Woods (Ranger Tamsin → kill wolves → find the cave mouth),
   through Blackroot Caves (Miner Bram → crawlers/glowcaps → north tunnel), and up to
   Moonfang Ridge (Warden Corwin → Alpha Wolf → reward).
9. Let yourself be defeated once (or try a dangerous pull). Confirm you wake at the temple
   with gear/quests intact and can continue.
10. Re-enter Moonfang Ridge after beating the Alpha Wolf. Confirm it stays defeated.

## Things to judge

- **Targeting/combat:** Is the target clear (ring, label, target panel)? Are ranges and
  cooldowns understandable? Is any fight unfair or tedious? Does the Alpha Wolf feel like a
  boss without being a slog?
- **Readability:** Can you read HP/MP/XP, the current objective, event log, and creature HP at
  a glance? Does the canvas art/tileset suit each region? Any overlapping labels?
- **Travel:** Does the north route feel discoverable? Are any paths blocked or confusing?
- **Saving:** Any lost progress, duplicate rewards, or weird state after reload?
- **End state:** Did you reach level 8? Did Warden Corwin's final dialogue tell you about
  the eastern coast, and did the run feel complete?

Report format: step, what happened, device/browser, smallest proposed fix (if any), and
whether you'd retest. Screenshots welcome.
