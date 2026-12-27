import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadRegistryFromDisk } from "../tools/content-loader.mjs";
import { createGame, dispatchCommand, tickGame, drainEvents } from "../src/sim/game.js";
import { applyDamage, rollLoot, ticksForMs } from "../src/sim/combat.js";
import {
  createCharacter,
  getDerivedStats,
  addItem,
  removeItem,
  countItem,
  equipItem,
  unequipItem,
  useConsumable,
  backpackSlots,
  countPotions,
  selectPotionItem,
} from "../src/player/character.js";
import { buyItem, sellItem, sellPrice } from "../src/player/economy.js";
import { acceptQuest, completeQuest, getQuestStatus, syncObjectives, objectiveProgress } from "../src/player/quests.js";
import {
  createSnapshot,
  restoreSnapshot,
  saveToStorage,
  loadGameFromStorage,
  clearSave,
  hasSave,
  SAVE_KEY,
  SAVE_VERSION,
} from "../src/persistence/save.js";
import { createDriver } from "./helpers/driver.mjs";
import { createAreaRuntime, findNpcPlacement, findObject, isWalkableTile, isBlockedByPlacement } from "../src/world/areas.js";
import { interactWithObject } from "../src/sim/interactions.js";
import { buildRegistry } from "../src/content/schema.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const registry = loadRegistryFromDisk(root);

function memoryStorage() {
  const map = new Map();
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function addTestRat(state, x, y, hp = null) {
  const def = registry.get("creatures", "field_rat");
  const ent = {
    id: "test_rat",
    defId: "field_rat",
    spawnId: "test",
    areaId: state.areaId,
    x,
    y,
    homeX: x,
    homeY: y,
    hp: hp ?? def.maxHp,
    maxHp: def.maxHp,
    alive: true,
    engaged: false,
    respawnAtTick: null,
    respawnTicks: 300,
    unique: false,
    abilityReady: {},
    moveReadyTick: state.tick + 5,
  };
  state.entities.push(ent);
  return ent;
}

test("all four vocations start with working gear, abilities and supplies", () => {
  for (const v of registry.all("vocations")) {
    const c = createCharacter(registry, v.id);
    const stats = getDerivedStats(registry, c);
    assert.equal(c.level, 1);
    assert.equal(c.hp, stats.maxHp);
    assert.equal(c.mp, stats.maxMp);
    assert.ok(stats.weapon, "basic weapon available");
    assert.ok(stats.weapon.minDamage >= 1);
    assert.ok(v.abilities.length >= 1);
    for (const abilityId of v.abilities) {
      const ability = registry.get("abilities", abilityId);
      assert.ok(ability, `ability ${abilityId} resolves`);
      assert.ok(registry.get("items", c.equipment.main_hand));
    }
    assert.equal(c.gold, v.startingGold);
    assert.ok(c.inventory.length > 0, "starts with supplies");
  }
  // Archer has arrows and a working fallback; Magician starts with mana potion.
  const archer = createCharacter(registry, "archer");
  assert.ok(countItem(archer, "arrows") >= 30);
  const magician = createCharacter(registry, "magician");
  assert.ok(countItem(magician, "mana_potion") >= 1);
  const paladin = createCharacter(registry, "paladin");
  assert.equal(paladin.equipment.off_hand, "round_shield");
});

test("deterministic RNG and identical commands reproduce combat and loot", () => {
  function run() {
    const state = createGame(registry, { seed: 12345, vocation: "fighter" });
    addTestRat(state, state.playerPos.x, state.playerPos.y - 1);
    dispatchCommand(state, registry, { type: "attack", targetId: "test_rat" });
    dispatchCommand(state, registry, { type: "ability", abilityId: "heavy_strike", targetId: "test_rat" });
    const events = drainEvents(state);
    return { hp: state.entities.find((e) => e.id === "test_rat").hp, events };
  }
  const a = run();
  const b = run();
  assert.deepEqual(a, b);
  assert.ok(a.events.some((e) => e.type === "damage"));

  function runBase() {
    const s = createGame(registry, { seed: 999, vocation: "fighter" });
    const ent = addTestRat(s, s.playerPos.x, s.playerPos.y - 1, 999);
    ent.moveReadyTick = 9999;
    dispatchCommand(s, registry, { type: "attack", targetId: "test_rat" });
    return drainEvents(s).find((e) => e.type === "damage").amount;
  }
  assert.equal(runBase(), runBase());
  const s1 = createGame(registry, { seed: 1 });
  const rollA = rollLoot(s1, registry, "alpha_loot");
  const s2 = createGame(registry, { seed: 1 });
  const rollB = rollLoot(s2, registry, "alpha_loot");
  assert.deepEqual(rollA, rollB);
});

test("basic attack respects range, cooldowns and archer ammo fallback", () => {
  const state = createGame(registry, { seed: 7, vocation: "archer" });
  addTestRat(state, state.playerPos.x, state.playerPos.y - 4); // 4 tiles away
  let res = dispatchCommand(state, registry, { type: "attack", targetId: "test_rat" });
  assert.equal(res.ok, true); // arrows and range ok
  let events = drainEvents(state);
  assert.ok(events.some((e) => e.type === "damage"));
  // Immediate second attack is on cooldown.
  res = dispatchCommand(state, registry, { type: "attack", targetId: "test_rat" });
  events = drainEvents(state);
  assert.ok(events.some((e) => e.type === "on_cooldown"));

  // Remove ammo, put rat adjacent: fallback melee works with an out_of_ammo notice.
  removeItem(state.player, "arrows", countItem(state.player, "arrows"));
  state.tick = 100;
  state.entities.find((e) => e.id === "test_rat").x = state.playerPos.x;
  state.entities.find((e) => e.id === "test_rat").y = state.playerPos.y - 1;
  res = dispatchCommand(state, registry, { type: "attack", targetId: "test_rat" });
  events = drainEvents(state);
  assert.equal(res.ok, true);
  assert.ok(events.some((e) => e.type === "out_of_ammo"));
  assert.ok(events.some((e) => e.type === "damage"));

  // Out of ammo and out of melee range refuses cleanly.
  state.tick = 200;
  state.entities.find((e) => e.id === "test_rat").y = state.playerPos.y - 4;
  res = dispatchCommand(state, registry, { type: "attack", targetId: "test_rat" });
  events = drainEvents(state);
  assert.equal(res.ok, false);
  assert.ok(events.some((e) => e.type === "out_of_ammo"));
});

test("abilities enforce vocation, mana, cooldown, range and self-heal rules", () => {
  const magician = createGame(registry, { seed: 3, vocation: "magician" });
  addTestRat(magician, magician.playerPos.x, magician.playerPos.y - 4); // 4 tiles away, within fire bolt range 5
  let res = dispatchCommand(magician, registry, { type: "ability", abilityId: "fire_bolt" });
  assert.equal(res.ok, true);
  const events = drainEvents(magician);
  assert.ok(events.some((e) => e.type === "damage"));
  assert.ok(magician.player.mp < getDerivedStats(registry, magician.player).maxMp);
  res = dispatchCommand(magician, registry, { type: "ability", abilityId: "fire_bolt" });
  assert.ok(drainEvents(magician).some((e) => e.type === "on_cooldown"));
  // Unknown ability refused.
  res = dispatchCommand(magician, registry, { type: "ability", abilityId: "heavy_strike" });
  assert.equal(res.ok, false);
  assert.ok(drainEvents(magician).some((e) => e.type === "blocked"));

  // Out of mana.
  magician.tick = 500;
  magician.player.mp = 0;
  res = dispatchCommand(magician, registry, { type: "ability", abilityId: "fire_bolt" });
  assert.equal(res.ok, false);
  assert.ok(drainEvents(magician).some((e) => e.type === "not_enough_mana"));

  // Paladin self-heal, and refusal at full health without spending mana/cooldown.
  const paladin = createGame(registry, { seed: 4, vocation: "paladin" });
  const startMp = paladin.player.mp;
  res = dispatchCommand(paladin, registry, { type: "ability", abilityId: "minor_heal" });
  assert.equal(res.ok, false);
  assert.equal(paladin.player.mp, startMp);
  assert.ok(drainEvents(paladin).some((e) => e.type === "cannot_use"));
  paladin.player.hp = 10;
  res = dispatchCommand(paladin, registry, { type: "ability", abilityId: "minor_heal" });
  assert.equal(res.ok, true);
  assert.ok(paladin.player.hp > 10);
  assert.ok(paladin.player.mp < startMp);
  assert.ok(drainEvents(paladin).some((e) => e.type === "heal"));
  assert.ok(ticksForMs(3000) === 30);
});

test("second vocation abilities unlock at level 3 and hit multiple targets", () => {
  function addTarget(state, id, x, y, hp = 200) {
    const def = registry.get("creatures", "field_rat");
    state.entities.push({
      id, defId: "field_rat", spawnId: id, areaId: state.areaId, x, y, homeX: x, homeY: y,
      hp, maxHp: hp, alive: true, engaged: false, respawnAtTick: null, respawnTicks: 300,
      unique: false, abilityReady: {}, moveReadyTick: 9999,
    });
    return state.entities[state.entities.length - 1];
  }
  // Locked at level 1.
  const locked = createGame(registry, { seed: 31, vocation: "fighter" });
  addTarget(locked, "lock_a", locked.playerPos.x, locked.playerPos.y - 1);
  let res = dispatchCommand(locked, registry, { type: "ability", abilityId: "cleave" });
  assert.equal(res.ok, false);
  assert.ok(drainEvents(locked).some((e) => /unlocks at level/i.test(e.message)));
  assert.equal(locked.entities[0].hp, 200);

  // Fighter: Sweeping Cleave hits both adjacent targets.
  const fighter = createGame(registry, { seed: 31, vocation: "fighter" });
  fighter.player.level = 3;
  addTarget(fighter, "cleave_a", fighter.playerPos.x, fighter.playerPos.y - 1);
  addTarget(fighter, "cleave_b", fighter.playerPos.x + 1, fighter.playerPos.y);
  res = dispatchCommand(fighter, registry, { type: "ability", abilityId: "cleave" });
  assert.equal(res.ok, true);
  let events = drainEvents(fighter);
  assert.equal(events.filter((e) => e.type === "damage" && e.sourceId === "player").length, 2);
  assert.ok(fighter.entities.every((e) => e.hp < 200));
  assert.ok((fighter.cooldowns.abilities.cleave || 0) > 0);

  // Archer: Volley costs two arrows and hits both targets in range.
  const archer = createGame(registry, { seed: 32, vocation: "archer" });
  archer.player.level = 3;
  addTarget(archer, "volley_a", archer.playerPos.x, archer.playerPos.y - 2);
  addTarget(archer, "volley_b", archer.playerPos.x, archer.playerPos.y - 4);
  const arrowsBefore = countItem(archer.player, "arrows");
  res = dispatchCommand(archer, registry, { type: "ability", abilityId: "volley" });
  assert.equal(res.ok, true);
  events = drainEvents(archer);
  assert.equal(countItem(archer.player, "arrows"), arrowsBefore - 2);
  assert.equal(events.filter((e) => e.type === "damage" && e.sourceId === "player").length, 2);

  // Magician: Frost Wave spends 10 mana and hits all in range 3.
  const magician = createGame(registry, { seed: 33, vocation: "magician" });
  magician.player.level = 3;
  addTarget(magician, "frost_a", magician.playerPos.x, magician.playerPos.y - 2);
  addTarget(magician, "frost_b", magician.playerPos.x + 2, magician.playerPos.y);
  const mpBefore = magician.player.mp;
  res = dispatchCommand(magician, registry, { type: "ability", abilityId: "frost_wave" });
  assert.equal(res.ok, true);
  events = drainEvents(magician);
  assert.equal(magician.player.mp, mpBefore - 10);
  assert.equal(events.filter((e) => e.type === "damage" && e.sourceId === "player").length, 2);

  // Paladin: Dawn Smite reaches two tiles and spends mana.
  const paladin = createGame(registry, { seed: 34, vocation: "paladin" });
  paladin.player.level = 3;
  addTarget(paladin, "smite_a", paladin.playerPos.x, paladin.playerPos.y - 2);
  const paladinMp = paladin.player.mp;
  res = dispatchCommand(paladin, registry, { type: "ability", abilityId: "dawn_smite" });
  assert.equal(res.ok, true);
  events = drainEvents(paladin);
  assert.equal(paladin.player.mp, paladinMp - 8);
  assert.ok(events.some((e) => e.type === "damage" && e.sourceId === "player"));
});

test("inventory, equipment swaps, consumables and backpack capacity", () => {
  const fighter = createCharacter(registry, "fighter");
  const statsBefore = getDerivedStats(registry, fighter);
  assert.equal(addItem(registry, fighter, "rat_tail", 3).ok, true);
  assert.equal(countItem(fighter, "rat_tail"), 3);
  assert.equal(addItem(registry, fighter, "rat_tail", 2).ok, true);
  assert.equal(countItem(fighter, "rat_tail"), 5);
  assert.equal(removeItem(fighter, "rat_tail", 2).ok, true);
  assert.equal(countItem(fighter, "rat_tail"), 3);

  // Equip upgrade and swap back.
  assert.equal(addItem(registry, fighter, "steel_longsword", 1).ok, true);
  const eq = equipItem(registry, fighter, "steel_longsword");
  assert.equal(eq.ok, true);
  assert.equal(fighter.equipment.main_hand, "steel_longsword");
  assert.equal(countItem(fighter, "iron_shortsword"), 1);
  assert.ok(getDerivedStats(registry, fighter).weapon.maxDamage > statsBefore.weapon.maxDamage);
  assert.equal(unequipItem(registry, fighter, "main_hand").ok, true);
  assert.equal(fighter.equipment.main_hand, null);
  assert.equal(countItem(fighter, "steel_longsword"), 1);
  assert.equal(equipItem(registry, fighter, "steel_longsword").ok, true);

  // Vocation restriction.
  const archer = createCharacter(registry, "archer");
  addItem(registry, archer, "steel_longsword", 1);
  const badEquip = equipItem(registry, archer, "steel_longsword");
  assert.equal(badEquip.ok, false);
  assert.equal(badEquip.error, "wrong_vocation");

  // Consumables cannot be wasted at full health.
  const fullUse = useConsumable(registry, fighter, "health_potion");
  assert.equal(fullUse.ok, false);
  fighter.hp = 5;
  const potion = useConsumable(registry, fighter, "health_potion");
  assert.equal(potion.ok, true);
  assert.ok(potion.healedHp > 0);
  assert.equal(fighter.hp, 5 + potion.healedHp);

  // Backpack capacity.
  const slots = backpackSlots(registry);
  const fresh = createCharacter(registry, "fighter");
  let added = 0;
  while (fresh.inventory.length < slots) {
    const res = addItem(registry, fresh, "rat_tail", 1);
    if (!res.ok) break;
    added++;
  }
  assert.equal(fresh.inventory.length, slots);
  const overflow = addItem(registry, fresh, "boar_tusk", 1);
  assert.equal(overflow.ok, false);
  assert.equal(overflow.error, "backpack_full");
});

test("shop prices, adjacency requirement, buying and selling", () => {
  const state = createGame(registry, { seed: 5, vocation: "fighter" });
  const d = createDriver(registry, state);
  const shop = registry.get("shops", "havenreach_merchant");
  const potion = registry.get("items", "health_potion");
  assert.equal(sellPrice(potion, shop), 6);
  assert.equal(sellPrice(registry.get("items", "rat_tail"), shop), 1);

  // Not adjacent: refused.
  let res = dispatchCommand(state, registry, { type: "shop_buy", shopId: "havenreach_merchant", itemId: "health_potion", quantity: 1 });
  assert.equal(res.ok, false);
  assert.ok(drainEvents(state).some((e) => e.type === "blocked"));

  let travel = d.goThroughTransition("door_trade");
  assert.equal(travel.ok, true);
  assert.equal(state.areaId, "havenreach_trade");
  const talk = d.talkToNpc("merchant_tobin");
  assert.equal(talk.ok, true);
  assert.ok(talk.interaction.actions.some((a) => a.id === "open_shop"));
  const goldBefore = state.player.gold;
  res = dispatchCommand(state, registry, { type: "shop_buy", shopId: "havenreach_merchant", itemId: "health_potion", quantity: 1 });
  assert.equal(res.ok, true);
  assert.equal(state.player.gold, goldBefore - potion.value);
  assert.equal(countItem(state.player, "health_potion"), 3);
  assert.ok(drainEvents(state).some((e) => e.type === "item_bought"));

  addItem(registry, state.player, "rat_tail", 2);
  const goldMid = state.player.gold;
  res = dispatchCommand(state, registry, { type: "shop_sell", shopId: "havenreach_merchant", itemId: "rat_tail", quantity: 2 });
  assert.equal(res.ok, true);
  assert.equal(state.player.gold, goldMid + 2);
  assert.equal(countItem(state.player, "rat_tail"), 0);
  assert.ok(drainEvents(state).some((e) => e.type === "item_sold"));

  state.player.gold = 0;
  res = dispatchCommand(state, registry, { type: "shop_buy", shopId: "havenreach_merchant", itemId: "health_potion", quantity: 1 });
  assert.equal(res.ok, false);
  assert.ok(drainEvents(state).some((e) => e.type === "not_enough_gold"));
  // Buying an out-of-stock item fails.
  const smith = registry.get("shops", "havenreach_smith");
  const buyRes = buyItem(registry, state.player, smith, "rat_tail", 1);
  assert.equal(buyRes.ok, false);
  assert.equal(buyRes.error, "not_in_stock");
});

test("quests gate on prerequisites, track objectives, and reward exactly once", () => {
  const state = createGame(registry, { seed: 6, vocation: "fighter" });
  const player = state.player;
  // Prerequisite lock.
  let res = acceptQuest(state, registry, "q2_whispering_wolves", player);
  assert.equal(res.ok, false);
  assert.equal(res.error, "quest_locked");
  res = acceptQuest(state, registry, "q1_north_road", player);
  assert.equal(res.ok, true);
  assert.equal(getQuestStatus(state, registry, "q1_north_road"), "active");

  // fetch objective derived progress (q3 fixture via direct progress set).
  state.quests.q3_blackroot_miner = { status: "active", progress: { clear_crawlers: 4, gather_glowcaps: 0 } };
  addItem(registry, player, "glowcap", 2);
  const syncEvents = syncObjectives(state, registry, player);
  assert.ok(syncEvents.some((e) => e.questId === "q3_blackroot_miner" && e.objectiveId === "gather_glowcaps" && e.done));
  assert.equal(objectiveProgress(state, registry, player, "q3_blackroot_miner", registry.get("quests", "q3_blackroot_miner").objectives[1]).done, true);

  // Complete q3 once, verify glowcaps consumed and rewards applied once.
  const goldBefore = player.gold;
  const xpLevelBefore = player.level;
  const result = completeQuest(state, registry, "q3_blackroot_miner", player);
  assert.equal(result.ok, true);
  assert.ok(result.events.some((e) => e.type === "quest_completed"));
  assert.equal(countItem(player, "glowcap"), 0);
  assert.equal(player.gold, goldBefore + 30);
  assert.ok(player.level >= xpLevelBefore);
  const second = completeQuest(state, registry, "q3_blackroot_miner", player);
  assert.equal(second.ok, false);
  assert.equal(second.error, "already_completed");
  assert.equal(player.gold, goldBefore + 30, "no duplicate gold");
});

test("potion hotkey selection uses basic doses first, then advanced tiers", () => {
  const c = createCharacter(registry, "fighter");
  addItem(registry, c, "superior_health_potion", 1);
  addItem(registry, c, "greater_health_potion", 1);
  addItem(registry, c, "superior_mana_potion", 1);
  addItem(registry, c, "moonlit_health_potion", 1);
  assert.equal(selectPotionItem(c, "health"), "health_potion");
  assert.equal(countPotions(c, "health"), 5);
  removeItem(c, "health_potion", countItem(c, "health_potion"));
  assert.equal(selectPotionItem(c, "health"), "greater_health_potion");
  removeItem(c, "greater_health_potion", countItem(c, "greater_health_potion"));
  assert.equal(selectPotionItem(c, "health"), "superior_health_potion");
  removeItem(c, "superior_health_potion", countItem(c, "superior_health_potion"));
  assert.equal(selectPotionItem(c, "health"), "moonlit_health_potion");
  assert.equal(selectPotionItem(c, "mana"), "superior_mana_potion");
  assert.equal(countPotions(c, "mana"), 1);
});

test("level-up thresholds restore health and mana", () => {
  const state = createGame(registry, { seed: 8, vocation: "fighter" });
  const before = getDerivedStats(registry, state.player);
  state.player.hp = 5;
  state.player.mp = 0;
  // Grant enough XP for level 2 (threshold 40).
  const ent = addTestRat(state, state.playerPos.x, state.playerPos.y - 1, 1);
  ent.moveReadyTick = 9999;
  state.player.xp = 39;
  // Apply damage through a crafted kill via applyDamage on the rat.
  applyDamage(state, registry, { raw: 50, sourceId: "player", sourceName: "Fighter", abilityName: "Test", targetEntity: ent });
  const events = drainEvents(state);
  assert.ok(events.some((e) => e.type === "level_up" && e.level === 2));
  const after = getDerivedStats(registry, state.player);
  assert.equal(state.player.level, 2);
  assert.equal(state.player.hp, after.maxHp);
  assert.equal(state.player.mp, after.maxMp);
  assert.ok(after.maxHp > before.maxHp);
});

test("death disables actions, respawns at the temple with gear/quests intact", () => {
  const state = createGame(registry, { seed: 9, vocation: "fighter" });
  state.flags["test_flag"] = true;
  state.quests.q1_north_road = { status: "active", progress: { talk_ilse: 0, clear_rats: 2 } };
  const goldBefore = state.player.gold;
  const invBefore = JSON.stringify(state.player.inventory);
  applyDamage(state, registry, { raw: 9999, sourceId: "test", sourceName: "Trap", abilityName: "Smash", targetPlayer: true });
  assert.equal(state.dead, true);
  assert.equal(state.player.hp, 0);
  let events = drainEvents(state);
  assert.ok(events.some((e) => e.type === "player_died"));
  let res = dispatchCommand(state, registry, { type: "attack" });
  assert.equal(res.ok, false);
  events = drainEvents(state);
  assert.ok(events.some((e) => e.type === "blocked"));

  res = dispatchCommand(state, registry, { type: "respawn" });
  assert.equal(res.ok, true);
  events = drainEvents(state);
  assert.ok(events.some((e) => e.type === "respawned"));
  assert.equal(state.dead, false);
  assert.equal(state.areaId, "havenreach");
  const respawnArea = registry.get("areas", "havenreach");
  assert.deepEqual(state.playerPos, respawnArea.respawn);
  const stats = getDerivedStats(registry, state.player);
  assert.equal(state.player.hp, stats.maxHp);
  assert.equal(state.player.mp, stats.maxMp);
  assert.equal(state.player.gold, goldBefore);
  assert.equal(JSON.stringify(state.player.inventory), invBefore);
  assert.equal(state.flags.test_flag, true);
  assert.equal(state.quests.q1_north_road.progress.clear_rats, 2);
});

test("save roundtrip persists character, inventory, quests, flags and location", () => {
  const storage = memoryStorage();
  const state = createGame(registry, { seed: 11, vocation: "magician" });
  const d = createDriver(registry, state);
  state.quests.q1_north_road = { status: "active", progress: { talk_ilse: 1, clear_rats: 2 } };
  state.flags["object:farms:farm_chest"] = true;
  state.player.gold = 77;
  state.player.xp = 25;
  addItem(registry, state.player, "glowcap", 3);
  const wrongEquip = equipItem(registry, state.player, "steel_longsword");
  assert.equal(wrongEquip.ok, false);
  addItem(registry, state.player, "oak_spellstaff", 1);
  const eq = equipItem(registry, state.player, "oak_spellstaff");
  assert.equal(eq.ok, true);
  const saved = saveToStorage(storage, state, { now: 12345 });
  assert.equal(saved.ok, true);
  assert.ok(storage.map.has(SAVE_KEY));
  assert.equal(hasSave(storage), true);
  const raw = JSON.parse(storage.getItem(SAVE_KEY));
  assert.equal(raw.version, SAVE_VERSION);

  const loaded = loadGameFromStorage(registry, storage);
  assert.equal(loaded.ok, true);
  const restored = loaded.state;
  assert.equal(restored.player.vocation, "magician");
  assert.equal(restored.player.gold, 77);
  assert.equal(restored.player.xp, 25);
  assert.equal(restored.player.equipment.main_hand, "oak_spellstaff");
  assert.equal(countItem(restored.player, "glowcap"), 3);
  assert.deepEqual(restored.quests, state.quests);
  assert.equal(restored.flags["object:farms:farm_chest"], true);
  assert.equal(restored.areaId, state.areaId);
  assert.deepEqual(restored.playerPos, state.playerPos);
  assert.deepEqual(restored.rng.getState(), state.rng.getState());

  clearSave(storage);
  assert.equal(hasSave(storage), false);
  assert.equal(loadGameFromStorage(registry, storage).ok, false);
});

test("restoring a dead save wakes at the temple; missing content is reported", () => {
  const state = createGame(registry, { seed: 12, vocation: "fighter" });
  state.dead = true;
  state.player.hp = 0;
  state.areaId = "whispering_woods";
  state.playerPos = { x: 20, y: 25 };
  const snapshot = createSnapshot(state, { now: 1 });
  const res = restoreSnapshot(registry, snapshot);
  assert.equal(res.ok, true);
  assert.equal(res.state.dead, false);
  assert.equal(res.state.areaId, "havenreach");
  assert.equal(res.state.playerPos.x, registry.get("areas", "havenreach").respawn.x);

  const snapshot2 = createSnapshot(createGame(registry, { seed: 13, vocation: "fighter" }), { now: 2 });
  snapshot2.areaId = "deleted_area";
  snapshot2.player.inventory.push({ itemId: "deleted_item", quantity: 2 });
  snapshot2.player.inventory = snapshot2.player.inventory.filter((e) => e.itemId !== "health_potion");
  snapshot2.player.equipment.armor = "deleted_armor";
  snapshot2.quests.deleted_quest = { status: "active", progress: {} };
  snapshot2.flags.allowed = "yes";
  const res2 = restoreSnapshot(registry, snapshot2);
  assert.equal(res2.ok, true);
  assert.equal(res2.state.areaId, "havenreach");
  assert.ok(res2.warnings.some((w) => w.includes("deleted_area")));
  assert.ok(res2.warnings.some((w) => w.includes("deleted_item")));
  assert.ok(res2.warnings.some((w) => w.includes("deleted_armor")));
  assert.ok(res2.warnings.some((w) => w.includes("deleted_quest")));
  assert.equal(res2.state.flags.allowed, "yes");

  const badVersion = restoreSnapshot(registry, { ...snapshot2, version: 999 });
  assert.equal(badVersion.ok, false);
  assert.equal(badVersion.error, "unsupported_version");
  const corrupt = restoreSnapshot(registry, { version: SAVE_VERSION, player: { vocation: "nope" } });
  assert.equal(corrupt.ok, false);
});

test("bumping NPCs, objects and friendly creatures auto-interacts; bumping enemies targets and attacks", () => {
  const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];

  // NPC collision opens the NPC interaction and stops held movement.
  {
    const state = createGame(registry, { seed: 31, vocation: "fighter" });
    const npc = findNpcPlacement(registry, state.areaId, "captain_orla");
    const spot = dirs.map(([dx, dy]) => ({ x: npc.x + dx, y: npc.y + dy }))
      .find((p) => isWalkableTile(registry, state.areaId, p.x, p.y) && !isBlockedByPlacement(registry, state.areaId, p.x, p.y));
    state.playerPos = { ...spot };
    state.entities = [];
    drainEvents(state);
    const dx = Math.sign(npc.x - spot.x), dy = Math.sign(npc.y - spot.y);
    dispatchCommand(state, registry, { type: "set_move", dx, dy });
    tickGame(state, registry);
    const ev = drainEvents(state);
    assert.ok(ev.some((e) => e.type === "interaction" && e.npcId === "captain_orla"));
    assert.equal(state.moveIntent, null);
    assert.deepEqual(state.playerPos, spot);
  }

  // Object collision reads/interacts with the object automatically.
  {
    const state = createGame(registry, { seed: 32, vocation: "fighter" });
    const obj = findObject(registry, state.areaId, "havenreach_notice");
    const spot = dirs.map(([dx, dy]) => ({ x: obj.x + dx, y: obj.y + dy }))
      .find((p) => isWalkableTile(registry, state.areaId, p.x, p.y) && !isBlockedByPlacement(registry, state.areaId, p.x, p.y));
    state.playerPos = { ...spot };
    state.entities = [];
    drainEvents(state);
    const dx = Math.sign(obj.x - spot.x), dy = Math.sign(obj.y - spot.y);
    dispatchCommand(state, registry, { type: "set_move", dx, dy });
    tickGame(state, registry);
    const ev = drainEvents(state);
    assert.ok(ev.some((e) => e.type === "sign_read" && e.objectId === "havenreach_notice"));
    assert.equal(state.moveIntent, null);
    assert.deepEqual(state.playerPos, spot);
  }

  // Hostile collision focuses the target and performs a basic attack.
  {
    const state = createGame(registry, { seed: 33, vocation: "fighter" });
    const spot = dirs.map(([dx, dy]) => ({ x: state.playerPos.x + dx, y: state.playerPos.y + dy }))
      .find((p) => isWalkableTile(registry, state.areaId, p.x, p.y) && !isBlockedByPlacement(registry, state.areaId, p.x, p.y)
        && !state.entities.some((e) => e.alive && e.x === p.x && e.y === p.y));
    state.playerPos = { ...spot };
    state.entities = [];
    const ratSpot = dirs.map(([dx, dy]) => ({ x: spot.x + dx, y: spot.y + dy }))
      .find((p) => isWalkableTile(registry, state.areaId, p.x, p.y) && !isBlockedByPlacement(registry, state.areaId, p.x, p.y));
    const rat = addTestRat(state, ratSpot.x, ratSpot.y);
    drainEvents(state);
    const dx = Math.sign(rat.x - spot.x), dy = Math.sign(rat.y - spot.y);
    dispatchCommand(state, registry, { type: "set_move", dx, dy });
    tickGame(state, registry);
    const ev = drainEvents(state);
    assert.equal(state.targetId, rat.id);
    assert.ok(rat.hp < rat.maxHp, "bumping a hostile should perform a basic attack");
    assert.ok(ev.some((e) => e.type === "damage" && e.sourceId === "player"));
    assert.deepEqual(state.playerPos, spot);
  }

  // Friendly creature collision greets it automatically instead of attacking.
  {
    const state = createGame(registry, { seed: 34, vocation: "fighter" });
    const spot = dirs.map(([dx, dy]) => ({ x: state.playerPos.x + dx, y: state.playerPos.y + dy }))
      .find((p) => isWalkableTile(registry, state.areaId, p.x, p.y) && !isBlockedByPlacement(registry, state.areaId, p.x, p.y)
        && !state.entities.some((e) => e.alive && e.x === p.x && e.y === p.y));
    state.playerPos = { ...spot };
    state.entities = [];
    const tortSpot = dirs.map(([dx, dy]) => ({ x: spot.x + dx, y: spot.y + dy }))
      .find((p) => isWalkableTile(registry, state.areaId, p.x, p.y) && !isBlockedByPlacement(registry, state.areaId, p.x, p.y));
    const def = registry.get("creatures", "old_tortoise");
    state.entities.push({
      id: "bump_tortoise", defId: "old_tortoise", spawnId: "test", areaId: state.areaId,
      x: tortSpot.x, y: tortSpot.y, homeX: tortSpot.x, homeY: tortSpot.y,
      hp: def.maxHp, maxHp: def.maxHp, alive: true, engaged: false, respawnAtTick: null,
      respawnTicks: 900, unique: false, abilityReady: {}, moveReadyTick: state.tick + 5,
    });
    drainEvents(state);
    const dx = Math.sign(tortSpot.x - spot.x), dy = Math.sign(tortSpot.y - spot.y);
    dispatchCommand(state, registry, { type: "set_move", dx, dy });
    tickGame(state, registry);
    const ev = drainEvents(state);
    assert.ok(ev.some((e) => e.type === "interaction" && e.entityId === "bump_tortoise"));
    assert.equal(state.targetId, null);
    assert.equal(state.moveIntent, null);
  }
});

test("Silverbrook Barn opens and Shepherd's Cache is reachable on foot", () => {
  const state = createGame(registry, { seed: 35, vocation: "fighter" });
  const d = createDriver(registry, state);
  assert.equal(d.goThroughTransition("north_gate").ok, true);
  assert.equal(state.areaId, "farms");
  let tr = d.goThroughTransition("door_barn");
  assert.equal(tr.ok, true, "barn door should be enterable");
  assert.equal(state.areaId, "silverbrook_barn");
  tr = d.goThroughTransition("exit_barn");
  assert.equal(tr.ok, true);
  assert.equal(state.areaId, "farms");
  assert.equal(d.goThroughTransition("to_meadows").ok, true);
  assert.equal(state.areaId, "meadows");
  const chest = d.readObject("meadow_chest");
  assert.equal(chest.ok, true, "Shepherd's Cache should be reachable");
  assert.ok(chest.events.some((e) => e.type === "chest_opened" && e.objectId === "meadow_chest"));
});

test("all four Havenreach gates open to their regions", () => {
  const state = createGame(registry, { seed: 14, vocation: "fighter" });
  const d = createDriver(registry, state);
  for (const [gate, region, back] of [
    ["east_gate", "saltwind_shore", "to_town"],
    ["south_gate", "cinderworks", "to_town"],
    ["west_gate", "silverglen", "to_town"],
  ]) {
    const out = d.goThroughTransition(gate);
    assert.equal(out.ok, true, `${gate} should open`);
    assert.equal(state.areaId, region);
    const home = d.goThroughTransition(back);
    assert.equal(home.ok, true, `${region} should return to Havenreach`);
    assert.equal(state.areaId, "havenreach");
  }
  assert.equal(d.events.some((e) => e.type === "transition_blocked"), false);
});
test("quest completionEffects can set a flag that opens a flagged transition", () => {
  const sections = JSON.parse(JSON.stringify(registry.sections));
  sections.effects.push({ id: "test_open_east_gate", kind: "set_flag", flag: "east_gate_open", value: true });
  sections.quests.find((q) => q.id === "q1_north_road").completionEffects = ["test_open_east_gate"];
  const town = sections.areas.find((a) => a.id === "havenreach");
  const eastGate = town.transitions.find((t) => t.id === "east_gate");
  eastGate.requiresFlag = "east_gate_open";
  const reg = buildRegistry(sections);
  const state = createGame(reg, { seed: 77, vocation: "fighter" });
  const d = createDriver(reg, state);

  // Flag-gated transition blocks travel before the quest is turned in.
  const blocked = d.goThroughTransition("east_gate");
  assert.equal(blocked.ok, false);
  assert.equal(state.areaId, "havenreach");
  assert.ok(d.events.some((e) => e.type === "transition_blocked" && e.transitionId === "east_gate"));

  const talk = d.talkToNpc("captain_orla");
  assert.equal(talk.ok, true);
  d.send({ type: "accept_quest", questId: "q1_north_road" });
  state.quests.q1_north_road.progress.talk_ilse = 1;
  state.quests.q1_north_road.progress.clear_rats = 4;
  const res = d.send({ type: "complete_quest", questId: "q1_north_road" });
  assert.equal(res.ok, true);
  assert.equal(state.flags.east_gate_open, true);

  const open = d.goThroughTransition("east_gate");
  assert.equal(open.ok, true);
  assert.equal(state.areaId, "saltwind_shore");
});
test("friendly creature can be greeted and cannot be targeted; smith upgrades work end-to-end", () => {
  // Friendly creature fixture (Old Tortoise) adjacent to the player.
  const state = createGame(registry, { seed: 21, vocation: "fighter" });
  const tortoiseDef = registry.get("creatures", "old_tortoise");
  state.entities.push({
    id: "test_tortoise",
    defId: "old_tortoise",
    spawnId: "test",
    areaId: state.areaId,
    x: state.playerPos.x,
    y: state.playerPos.y - 1,
    homeX: state.playerPos.x,
    homeY: state.playerPos.y - 1,
    hp: tortoiseDef.maxHp,
    maxHp: tortoiseDef.maxHp,
    alive: true,
    engaged: false,
    respawnAtTick: null,
    respawnTicks: 900,
    unique: false,
    abilityReady: {},
    moveReadyTick: state.tick + 5,
  });
  let res = dispatchCommand(state, registry, { type: "select_target", entityId: "test_tortoise" });
  assert.equal(res.ok, false);
  assert.ok(drainEvents(state).some((e) => e.type === "blocked"));
  res = dispatchCommand(state, registry, { type: "interact", targetId: "test_tortoise" });
  assert.equal(res.ok, true);
  let events = drainEvents(state);
  let interaction = events.find((e) => e.type === "interaction");
  assert.ok(interaction);
  assert.equal(interaction.kind, "creature");
  assert.equal(interaction.name, "Old Tortoise");
  assert.ok(interaction.lines.length >= 1);
  assert.equal(interaction.actions.length, 0);

  // Smith upgrade flow: talk, buy sword, equip, verify stats.
  const fighter = createGame(registry, { seed: 22, vocation: "fighter" });
  fighter.player.gold = 200;
  const d = createDriver(registry, fighter);
  const forgeTravel = d.goThroughTransition("door_forge");
  assert.equal(forgeTravel.ok, true);
  assert.equal(fighter.areaId, "havenreach_forge");
  const talk = d.talkToNpc("smith_hagar");
  assert.equal(talk.ok, true);
  assert.ok(talk.interaction.actions.some((a) => a.id === "open_shop" && a.shopId === "havenreach_smith"));
  const damageBefore = getDerivedStats(registry, fighter.player).weapon.maxDamage;
  res = dispatchCommand(fighter, registry, { type: "shop_buy", shopId: "havenreach_smith", itemId: "steel_longsword", quantity: 1 });
  assert.equal(res.ok, true);
  assert.equal(fighter.player.gold, 120);
  assert.equal(countItem(fighter.player, "steel_longsword"), 1);
  res = dispatchCommand(fighter, registry, { type: "equip", itemId: "steel_longsword" });
  assert.equal(res.ok, true);
  assert.equal(fighter.player.equipment.main_hand, "steel_longsword");
  assert.ok(getDerivedStats(registry, fighter.player).weapon.maxDamage > damageBefore);
  events = drainEvents(fighter);
  assert.ok(events.some((e) => e.type === "item_bought"));
  assert.ok(events.some((e) => e.type === "item_equipped"));
});

test("unique boss killed before accepting its quest respawns instead of softlocking", () => {
  const state = createGame(registry, { seed: 70, vocation: "fighter" });
  state.areaId = "moonfang_ridge";
  state.playerPos = { x: 16, y: 21 };
  state.flags = {};
  state.entities = createAreaRuntime(registry, "moonfang_ridge", state.flags, { seed: 70, tick: 0, avoid: [state.playerPos] });
  const alpha = state.entities.find((e) => e.defId === "alpha_wolf");
  assert.ok(alpha);
  // Kill before q4 exists: no permanent flag, respawn scheduled.
  applyDamage(state, registry, { raw: 9999, sourceId: "player", sourceName: "Fighter", abilityName: "Test", targetEntity: alpha });
  let events = drainEvents(state);
  assert.ok(events.some((e) => e.type === "entity_died" && e.defId === "alpha_wolf"));
  assert.equal(state.flags["spawn:moonfang_ridge:alpha"], undefined);
  assert.notEqual(alpha.respawnAtTick, null);
  assert.equal(alpha.alive, false);
  for (let i = 0; i < 400 && !alpha.alive; i++) tickGame(state, registry);
  assert.equal(alpha.alive, true, "uncredited unique boss should respawn in the area");
  assert.equal(alpha.hp, registry.get("creatures", "alpha_wolf").maxHp);

  // Accept q4 once prerequisites are complete, then kill: flag stays and re-entry skips it.
  state.quests = {
    q1_north_road: { status: "turned_in", progress: {} },
    q2_whispering_wolves: { status: "turned_in", progress: {} },
    q3_blackroot_miner: { status: "turned_in", progress: {} },
  };
  const accepted = acceptQuest(state, registry, "q4_moonfang_alpha", state.player);
  assert.equal(accepted.ok, true);
  applyDamage(state, registry, { raw: 99999, sourceId: "player", sourceName: "Fighter", abilityName: "Test", targetEntity: alpha });
  events = drainEvents(state);
  assert.ok(events.some((e) => e.type === "quest_progress" && e.questId === "q4_moonfang_alpha" && e.done));
  assert.equal(state.flags["spawn:moonfang_ridge:alpha"], true);
  assert.equal(alpha.respawnAtTick, null);
  const reentered = createAreaRuntime(registry, "moonfang_ridge", state.flags, { seed: 70, tick: 0 });
  assert.equal(reentered.some((e) => e.defId === "alpha_wolf"), false);
});

test("chest opening refuses to destroy loot when the backpack is full", () => {
  const state = createGame(registry, { seed: 80, vocation: "fighter" });
  state.areaId = "farms";
  const chest = registry.get("areas", "farms").objects.find((o) => o.id === "farm_chest");
  // Fill every backpack slot with non-stackable swords.
  state.player.inventory = [];
  while (state.player.inventory.length < backpackSlots(registry)) {
    assert.equal(addItem(registry, state.player, "iron_shortsword", 1).ok, true);
  }
  interactWithObject(state, registry, "farms", chest);
  let events = drainEvents(state);
  assert.ok(events.some((e) => e.type === "backpack_full"));
  assert.equal(events.some((e) => e.type === "chest_opened"), false);
  assert.equal(state.flags["object:farms:farm_chest"], undefined);
  assert.equal(countItem(state.player, "health_potion"), 0);
  assert.equal(countItem(state.player, "arrows"), 0);

  // Free two slots and open successfully.
  removeItem(state.player, "iron_shortsword", 2);
  interactWithObject(state, registry, "farms", chest);
  events = drainEvents(state);
  const opened = events.find((e) => e.type === "chest_opened");
  assert.ok(opened);
  assert.equal(state.flags["object:farms:farm_chest"], true);
  assert.ok(countItem(state.player, "health_potion") >= 1);
  assert.ok(countItem(state.player, "arrows") >= 10);
  assert.equal(opened.lost.length, 0);

  // Re-opening reports empty and grants nothing.
  const invBefore = JSON.stringify(state.player.inventory);
  interactWithObject(state, registry, "farms", chest);
  events = drainEvents(state);
  assert.ok(events.some((e) => e.type === "message" && /already empty/.test(e.message)));
  assert.equal(JSON.stringify(state.player.inventory), invBefore);
});

test("creature attacks telegraph and can be dodged by stepping out of range", () => {
  // Dodged attack.
  const state = createGame(registry, { seed: 90, vocation: "fighter" });
  addTestRat(state, state.playerPos.x, state.playerPos.y - 1);
  tickGame(state, registry);
  let events = drainEvents(state);
  const telegraph = events.find((e) => e.type === "telegraph");
  assert.ok(telegraph, "creature starts a telegraphed attack");
  assert.equal(telegraph.abilityName, "Rat Bite");
  assert.ok(state.entities.find((e) => e.id === "test_rat").pendingCast);
  dispatchCommand(state, registry, { type: "set_move", dx: 0, dy: 1 });
  tickGame(state, registry);
  dispatchCommand(state, registry, { type: "set_move", dx: 0, dy: 0 });
  events = drainEvents(state);
  for (let i = 0; i < 5; i++) {
    tickGame(state, registry);
    events.push(...drainEvents(state));
  }
  assert.ok(events.some((e) => e.type === "attack_evaded" && e.name === "Field Rat"));
  assert.equal(events.some((e) => e.type === "damage" && e.targetId === "player"), false);
  assert.equal(state.entities.find((e) => e.id === "test_rat").pendingCast, null);

  // Staying in range takes the hit when the wind-up resolves.
  const state2 = createGame(registry, { seed: 91, vocation: "fighter" });
  addTestRat(state2, state2.playerPos.x, state2.playerPos.y - 1);
  const events2 = [];
  for (let i = 0; i < 6; i++) {
    tickGame(state2, registry);
    events2.push(...drainEvents(state2));
  }
  assert.ok(events2.some((e) => e.type === "damage" && e.targetId === "player" && e.sourceName === "Field Rat"));
});

test("northern creature tactics are authored and the Alpha Wolf enrages at half health", () => {
  const expected = {
    field_rat: "swarm",
    wild_boar: "charge",
    grey_wolf: "pack",
    cave_bat: "dart",
    cave_crawler: "ambush",
    rock_imp: "ranged",
    alpha_wolf: "boss",
  };
  for (const [id, tactic] of Object.entries(expected)) {
    assert.equal(registry.get("creatures", id).tactic, tactic, `${id} tactic`);
  }
  assert.ok(registry.get("creatures", "wild_boar").abilities.includes("boar_charge"));
  assert.ok(registry.get("creatures", "alpha_wolf").abilities.includes("alpha_leap"));
  const state = createGame(registry, { seed: 51, vocation: "fighter" });
  state.areaId = "moonfang_ridge";
  state.playerPos = { x: 16, y: 21 };
  state.entities = createAreaRuntime(registry, "moonfang_ridge", state.flags, { seed: 51, tick: 0, avoid: [state.playerPos] });
  const alpha = state.entities.find((e) => e.defId === "alpha_wolf");
  assert.ok(alpha);
  alpha.hp = Math.floor(alpha.maxHp * 0.5);
  tickGame(state, registry);
  const events = drainEvents(state);
  assert.equal(alpha.enraged, true);
  assert.ok(events.some((e) => e.type === "boss_enraged" && /enraged/i.test(e.message)));
});

test("northern guides and the farmhouse interior are reachable", () => {
  const state = createGame(registry, { seed: 52, vocation: "fighter" });
  const d = createDriver(registry, state);
  let travel = d.goThroughTransition("north_gate");
  assert.equal(travel.ok, true);
  assert.equal(state.areaId, "farms");
  let talk = d.talkToNpc("shepherd_ilse");
  assert.equal(talk.ok, true);
  travel = d.goThroughTransition("door_farmhouse");
  assert.equal(travel.ok, true);
  assert.equal(state.areaId, "silverbrook_farmhouse");
  talk = d.talkToNpc("farmer_holt");
  assert.equal(talk.ok, true);
  travel = d.goThroughTransition("exit_farmhouse");
  assert.equal(travel.ok, true);
  assert.equal(state.areaId, "farms");
  travel = d.goThroughTransition("to_meadows");
  assert.equal(travel.ok, true);
  assert.equal(state.areaId, "meadows");
  talk = d.talkToNpc("peddler_lorcan");
  assert.equal(talk.ok, true);
  travel = d.goThroughTransition("to_woods");
  assert.equal(travel.ok, true);
  assert.equal(state.areaId, "whispering_woods");
  talk = d.talkToNpc("ranger_tamsin");
  assert.equal(talk.ok, true);
  talk = d.talkToNpc("woodcutter_bren");
  assert.equal(talk.ok, true);
  travel = d.goThroughTransition("to_caves");
  assert.equal(travel.ok, true);
  assert.equal(state.areaId, "blackroot_caves");
  talk = d.talkToNpc("miner_bram");
  assert.equal(talk.ok, true);
  travel = d.goThroughTransition("to_ridge");
  assert.equal(travel.ok, true);
  assert.equal(state.areaId, "moonfang_ridge");
  talk = d.talkToNpc("warden_corwin");
  assert.equal(talk.ok, true);
  talk = d.talkToNpc("ridge_scout_maddox");
  assert.equal(talk.ok, true);
});

test("every town building, service, sign and inhabitant is reachable on foot", () => {
  const state = createGame(registry, { seed: 33, vocation: "fighter" });
  const d = createDriver(registry, state);
  const town = registry.get("areas", "havenreach");
  for (const obj of town.objects) {
    const res = d.readObject(obj.id);
    assert.equal(res.ok, true, `sign ${obj.id} should be readable`);
  }
  for (const placement of town.npcs) {
    const res = d.talkToNpc(placement.npcId);
    assert.equal(res.ok, true, `town NPC ${placement.npcId} should be reachable`);
    assert.ok(res.interaction.lines.length >= 1);
  }
  const interiors = [
    ["door_temple", "havenreach_temple", "exit_temple", ["sister_elowen", "acolyte_fenn"]],
    ["door_guild", "havenreach_guild", "exit_guild", ["guildmaster_edric", "guild_scout_lyra"]],
    ["door_trade", "havenreach_trade", "exit_trade", ["merchant_tobin", "clerk_sylvie"]],
    ["door_bank", "havenreach_bank", "exit_bank", ["banker_quill", "teller_odile"]],
    ["door_inn", "havenreach_inn", "exit_inn", ["innkeeper_merta", "bard_wren", "traveler_garrick"]],
    ["door_forge", "havenreach_forge", "exit_forge", ["smith_hagar", "apprentice_pip"]],
  ];
  for (const [door, areaId, exit, npcIds] of interiors) {
    const enter = d.goThroughTransition(door);
    assert.equal(enter.ok, true, `should enter ${areaId} through ${door}`);
    assert.equal(state.areaId, areaId);
    for (const npcId of npcIds) {
      const res = d.talkToNpc(npcId);
      assert.equal(res.ok, true, `${npcId} should be reachable in ${areaId}`);
      assert.ok(res.interaction.lines.length >= 1);
    }
    const leave = d.goThroughTransition(exit);
    assert.equal(leave.ok, true, `should leave ${areaId} through ${exit}`);
    assert.equal(state.areaId, "havenreach");
  }
});

test("area spawns are deterministic and unique spawns stay defeated", () => {
  const s1 = createGame(registry, { seed: 55, vocation: "fighter" });
  const s2 = createGame(registry, { seed: 55, vocation: "fighter" });
  // Enter farms via direct sim state transition helper through driver.
  const d1 = createDriver(registry, s1);
  const d2 = createDriver(registry, s2);
  d1.goThroughTransition("north_gate");
  d2.goThroughTransition("north_gate");
  assert.equal(s1.areaId, "farms");
  assert.deepEqual(
    s1.entities.map((e) => [e.id, e.x, e.y, e.hp]),
    s2.entities.map((e) => [e.id, e.x, e.y, e.hp])
  );
  // Unique boss flag: kill via damage and re-enter ridge fixture.
  const ridge = createGame(registry, { seed: 56, vocation: "fighter" });
  ridge.areaId = "moonfang_ridge";
  ridge.playerPos = { x: 16, y: 21 };
  ridge.entities = [];
  ridge.flags["spawn:moonfang_ridge:alpha"] = true;
  const ents = createAreaRuntime(registry, "moonfang_ridge", ridge.flags, { seed: 56, tick: 0, avoid: [ridge.playerPos] });
  assert.equal(ents.some((e) => e.defId === "alpha_wolf"), false);
  assert.equal(ents.length, 3, "only rock imps respawn");
});

test("blue fountain testing cache grants 1,000 gold once and has a testing note", () => {
  const state = createGame(registry, { seed: 91, vocation: "magician" });
  const d = createDriver(registry, state);
  const before = state.player.gold;
  const res = d.readObject("fountain_test_gold");
  assert.equal(res.ok, true);
  assert.ok(res.events.some((e) => e.type === "chest_opened" && e.gold === 1000));
  assert.equal(state.player.gold, before + 1000);
  const reopenBefore = state.player.gold;
  const again = d.readObject("fountain_test_gold");
  assert.equal(again.ok, true);
  assert.equal(state.player.gold, reopenBefore, "testing cache cannot be claimed twice");
  const note = d.readObject("fountain_test_note");
  assert.equal(note.ok, true);
  const read = note.events.find((e) => e.type === "sign_read");
  assert.ok(read && read.lines.some((line) => /testing/i.test(line)));
});
