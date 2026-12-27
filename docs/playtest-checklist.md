# Human playtest checklist — Lokarta POC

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
6. Walk past the temple/smith/inn/guards. Does the East Gate read as an open road to
   Saltwind Shore, while South and West remain clearly marked sealed previews?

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
- **End state:** Did you reach level 8? Did Warden Corwin's final dialogue point you to the
  opened East Gate, and did the northern run feel complete?

## Eastern coast (levels 9–16)

11. Leave Havenreach through the **East Gate** to Saltwind Shore. Talk to Harborwarden
    Lysa, visit Merchant Maris for greater potions/arrows, greet the friendly tide otter,
    and clear four saltfang crabs. Is the shore readable and pleasant to explore?
12. Travel north through Tidewash Marsh (lurkers in the pools, brine wisps over the
    channels, Ferryman Odell's camp) to Coral Harbor. Does the route feel discoverable and
    survivable without excessive grinding?
13. In Coral Harbor: turn in to Tide-Speaker Nerissa, rest at Tide-Sister Mira in the Shrine
    of the Tides, and check Calder's Reef Forge for tideforged weapons, brineweave armor,
    the shell shield and the tideglass charm. Is gear progression clear and affordable?
14. Run the marsh quest (4 lurkers, 3 wisps), then cross the Sunken Causeway (reef eels,
    sunken sentinels; recover two sigils), and enter Tidebound Hollow to face the Tidebound
    Hierophant. Does the boss telegraph and enrage read clearly? Is the fight fair?
15. Confirm you reach level 16, receive the Heart of the Tide, and can still return through
    Coral Harbor to Havenreach. Check labels, tile art, lighting/ambience and any overlapping
    names in the new areas.

## Southern works (levels 17–24)

16. Return to Havenreach and take the **South Gate** to Cinderworks. Meet Foreman Hester,
    check Quartermaster Della's supplies, browse Artificer Brann's cindersteel gear, rest at
    Mender Ysolde in the Steamclinic, and greet Ticker. Is the hub readable and useful?
17. Take the south road to Slagfall Quarry: check in with Rigger Otis and clear four scrap
    hounds. Do the rails, slag pools, camp and hound/crawler telegraphs read clearly?
18. Follow the east rail to Foundry Yard, clear coil crawlers and cinder wisps, and report to
    Forge-Mistress Kael. Does the factory floor feel distinct from the quarry and earlier
    regions?
19. Descend to Boiler Deeps: drive off steam serpents, break slag golems, and recover two
    pressure cores from gear sentinels. Are the catwalk fights fair, and are potion hotkeys
    using your best available tier?
20. Enter Titan Assembly and defeat the **Iron Regent**. Does the new titan silhouette,
    furnace core, telegraphs and enrage phase feel boss-worthy without being unfair?
21. Confirm you reach level 24, receive the Heart of the Forge, and can return to Havenreach.
    Check labels, tile/prop art, lighting/ambience and overlapping names in the southern
    areas; note that only the West Gate remains sealed.

Report format: step, what happened, device/browser, smallest proposed fix (if any), and
whether you'd retest. Screenshots welcome.
