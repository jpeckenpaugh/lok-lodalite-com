import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadRegistryFromDisk } from "../tools/content-loader.mjs";
import { createGame, dispatchCommand, tickGame, drainEvents } from "../src/sim/game.js";
import { createDriver } from "./helpers/driver.mjs";
import { countItem, getDerivedStats } from "../src/player/character.js";
import { saveToStorage, loadGameFromStorage } from "../src/persistence/save.js";
import { runNorthernCampaign, runEasternCampaign, runSouthernCampaign, runWesternCampaign } from "./helpers/campaign.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const registry = loadRegistryFromDisk(root);

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function addRatFixture(state, x, y) {
  const def = registry.get("creatures", "field_rat");
  state.entities.push({
    id: "fixture_rat",
    defId: "field_rat",
    spawnId: "fixture",
    areaId: state.areaId,
    x,
    y,
    homeX: x,
    homeY: y,
    hp: def.maxHp,
    maxHp: def.maxHp,
    alive: true,
    engaged: false,
    respawnAtTick: null,
    respawnTicks: 300,
    unique: false,
    abilityReady: {},
    moveReadyTick: state.tick + 5,
  });
}

test("all four vocations can defeat a field rat with starter kit", () => {
  for (const vdef of registry.all("vocations")) {
    const state = createGame(registry, { seed: 100, vocation: vdef.id });
    addRatFixture(state, state.playerPos.x, state.playerPos.y - 1);
    const abilityId = vdef.abilities[0];
    const ability = registry.get("abilities", abilityId);
    const events = [];
    let killed = false;
    for (let i = 0; i < 80 && !killed; i++) {
      const rat = state.entities.find((e) => e.id === "fixture_rat");
      if (!rat || !rat.alive) {
        killed = true;
        break;
      }
      const abilityReady = (state.cooldowns.abilities[abilityId] || 0) <= state.tick;
      const manaOk = state.player.mp >= (ability.manaCost || 0);
      const ammoOk = !ability.ammoItemId || countItem(state.player, ability.ammoItemId) >= (ability.ammoCost || 1);
      if (ability.target === "enemy" && abilityReady && manaOk && ammoOk) {
        dispatchCommand(state, registry, { type: "ability", abilityId });
      } else {
        dispatchCommand(state, registry, { type: "attack" });
      }
      events.push(...drainEvents(state));
      if (events.some((e) => e.type === "entity_died" && e.defId === "field_rat")) killed = true;
      if (!killed) tickGame(state, registry);
    }
    assert.ok(killed, `${vdef.id} should kill a field rat`);
    assert.equal(state.dead, false, `${vdef.id} should survive the rat`);
    assert.ok(events.some((e) => e.type === "xp_gained"), `${vdef.id} gains XP`);
  }
});

test("full northern route: Havenreach -> farms -> meadows -> woods -> caves -> ridge", () => {
  const storage = memoryStorage();
  let state = createGame(registry, { seed: 4242, vocation: "fighter" });
  let d = createDriver(registry, state);

  // --- Town: sign, Captain Orla, accept q1 ---
  const sign = d.readObject("havenreach_notice");
  assert.equal(sign.ok, true);
  assert.ok(sign.events.some((e) => e.type === "sign_read"));

  let talk = d.talkToNpc("captain_orla");
  assert.equal(talk.ok, true);
  assert.ok(talk.interaction.actions.some((a) => a.id === "accept_quest" && a.questId === "q1_north_road"));
  // Wrong NPC cannot accept for the player.
  let res = d.send({ type: "accept_quest", questId: "q1_north_road" });
  assert.equal(res.ok, true);
  assert.equal(state.quests.q1_north_road.status, "active");
  // Cannot accept q2 while q1 is active.
  res = d.send({ type: "accept_quest", questId: "q2_whispering_wolves" });
  assert.equal(res.ok, false);

  // --- North gate -> Farms ---
  let travel = d.goThroughTransition("north_gate");
  assert.equal(travel.ok, true);
  assert.equal(state.areaId, "farms");
  assert.equal(state.playerPos.x, 16);
  assert.equal(state.playerPos.y, 22);

  // Shepherd Ilse counts the talk objective.
  talk = d.talkToNpc("shepherd_ilse");
  assert.equal(talk.ok, true);
  assert.equal(state.quests.q1_north_road.progress.talk_ilse, 1);

  // Kill four field rats.
  const ratResult = d.killCount("field_rat", 4);
  assert.equal(ratResult.ok, true, "should kill four field rats");
  assert.equal(ratResult.killed >= 4, true);
  assert.equal(state.dead, false);
  assert.equal(state.quests.q1_north_road.progress.clear_rats, 4);
  assert.ok(d.eventCount("loot", (e) => e.sourceName === "Field Rat") >= 1);

  // Return through the south gate to town.
  travel = d.goThroughTransition("to_town");
  assert.equal(travel.ok, true);
  assert.equal(state.areaId, "havenreach");
  assert.deepEqual(state.playerPos, { x: 22, y: 2 });

  // Turn in q1 at Captain Orla.
  talk = d.talkToNpc("captain_orla");
  assert.ok(talk.interaction.actions.some((a) => a.id === "complete_quest" && a.questId === "q1_north_road"));
  const goldBeforeQ1 = state.player.gold;
  res = d.send({ type: "complete_quest", questId: "q1_north_road" });
  assert.equal(res.ok, true);
  assert.equal(state.quests.q1_north_road.status, "turned_in");
  assert.ok(state.player.level >= 2);
  assert.equal(state.player.gold, goldBeforeQ1 + 15);
  assert.ok(countItem(state.player, "health_potion") >= 1);
  // Idempotent: no double reward.
  const goldAfterQ1 = state.player.gold;
  res = d.send({ type: "complete_quest", questId: "q1_north_road" });
  assert.equal(res.ok, false);
  assert.equal(state.player.gold, goldAfterQ1);

  // --- Trading Post: sell loot, buy supplies ---
  travel = d.goThroughTransition("door_trade");
  assert.equal(travel.ok, true);
  assert.equal(state.areaId, "havenreach_trade");
  talk = d.talkToNpc("merchant_tobin");
  assert.ok(talk.interaction.actions.some((a) => a.id === "open_shop" && a.shopId === "havenreach_merchant"));
  const tails = countItem(state.player, "rat_tail");
  assert.ok(tails > 0, "rats should drop some tails");
  const goldBeforeSell = state.player.gold;
  res = d.send({ type: "shop_sell", shopId: "havenreach_merchant", itemId: "rat_tail", quantity: tails });
  assert.equal(res.ok, true);
  assert.equal(countItem(state.player, "rat_tail"), 0);
  assert.equal(state.player.gold, goldBeforeSell + tails * 1);

  const potionsBefore = countItem(state.player, "health_potion");
  const goldBeforeBuy = state.player.gold;
  res = d.send({ type: "shop_buy", shopId: "havenreach_merchant", itemId: "health_potion", quantity: 1 });
  assert.equal(res.ok, true);
  assert.equal(state.player.gold, goldBeforeBuy - 12);
  assert.equal(countItem(state.player, "health_potion"), potionsBefore + 1);
  let exit = d.goThroughTransition("exit_trade");
  assert.equal(exit.ok, true);
  assert.equal(state.areaId, "havenreach");
  assert.deepEqual(state.playerPos, { x: 28, y: 8 });

  // --- Temple healing ---
  travel = d.goThroughTransition("door_temple");
  assert.equal(travel.ok, true);
  assert.equal(state.areaId, "havenreach_temple");
  state.player.hp = 10;
  state.player.mp = 0;
  talk = d.talkToNpc("sister_elowen");
  assert.ok(talk.interaction.actions.some((a) => a.id === "heal" && a.npcId === "sister_elowen"));
  res = d.send({ type: "heal_at_temple", npcId: "sister_elowen" });
  assert.equal(res.ok, true);
  const derived = getDerivedStats(registry, state.player);
  assert.equal(state.player.hp, derived.maxHp);
  assert.equal(state.player.mp, derived.maxMp);
  exit = d.goThroughTransition("exit_temple");
  assert.equal(exit.ok, true);
  assert.equal(state.areaId, "havenreach");
  assert.deepEqual(state.playerPos, { x: 9, y: 8 });

  // --- Travel north through farms & meadows to Whispering Woods ---
  travel = d.goThroughTransition("north_gate");
  assert.equal(travel.ok, true);
  assert.equal(state.areaId, "farms");
  travel = d.goThroughTransition("to_meadows");
  assert.equal(travel.ok, true);
  assert.equal(state.areaId, "meadows");
  // Meadows contains neutral skittish wildlife, territorial boars and a friendly talk target.
  const meadowDefs = new Set(state.entities.map((e) => e.defId));
  assert.ok(meadowDefs.has("meadow_rabbit") || meadowDefs.has("meadow_deer"));
  assert.ok(meadowDefs.has("wild_boar"));
  assert.ok(meadowDefs.has("old_tortoise"));
  const tortoise = state.entities.find((e) => e.defId === "old_tortoise");
  assert.ok(registry.get("creatures", tortoise.defId).talkLines.length >= 1);
  travel = d.goThroughTransition("to_woods");
  assert.equal(travel.ok, true);
  assert.equal(state.areaId, "whispering_woods");
  assert.equal(state.dead, false);

  // --- Ranger Tamsin: q2 wolves ---
  talk = d.talkToNpc("ranger_tamsin");
  assert.equal(talk.ok, true);
  assert.ok(talk.interaction.actions.some((a) => a.id === "accept_quest" && a.questId === "q2_whispering_wolves"));
  res = d.send({ type: "accept_quest", questId: "q2_whispering_wolves" });
  assert.equal(res.ok, true);
  const wolfResult = d.killCount("grey_wolf", 4);
  assert.equal(wolfResult.ok, true, "should kill four grey wolves");
  assert.equal(state.dead, false);
  talk = d.talkToNpc("ranger_tamsin");
  assert.ok(talk.interaction.actions.some((a) => a.id === "complete_quest" && a.questId === "q2_whispering_wolves"));
  res = d.send({ type: "complete_quest", questId: "q2_whispering_wolves" });
  assert.equal(res.ok, true);
  assert.equal(state.quests.q2_whispering_wolves.status, "turned_in");
  assert.ok(countItem(state.player, "arrows") >= 10);

  // --- Mid-run save + reload continuity ---
  const beforeSave = {
    level: state.player.level,
    gold: state.player.gold,
    inventory: JSON.stringify(state.player.inventory),
    quests: JSON.stringify(state.quests),
    area: state.areaId,
  };
  assert.equal(saveToStorage(storage, state, { now: 1 }).ok, true);
  const loaded = loadGameFromStorage(registry, storage);
  assert.equal(loaded.ok, true);
  state = loaded.state;
  d = createDriver(registry, state);
  assert.equal(state.player.level, beforeSave.level);
  assert.equal(state.player.gold, beforeSave.gold);
  assert.equal(JSON.stringify(state.player.inventory), beforeSave.inventory);
  assert.equal(JSON.stringify(state.quests), beforeSave.quests);
  assert.equal(state.areaId, beforeSave.area);
  assert.equal(state.entities.length > 0, true);

  // --- Cave mouth -> Blackroot Caves ---
  travel = d.goThroughTransition("to_caves");
  assert.equal(travel.ok, true);
  assert.equal(state.areaId, "blackroot_caves");
  assert.ok(state.entities.some((e) => e.defId === "cave_crawler"));
  assert.ok(state.entities.some((e) => e.defId === "cave_bat"));
  talk = d.talkToNpc("miner_bram");
  assert.ok(talk.interaction.actions.some((a) => a.id === "accept_quest" && a.questId === "q3_blackroot_miner"));
  res = d.send({ type: "accept_quest", questId: "q3_blackroot_miner" });
  assert.equal(res.ok, true);
  const crawlerResult = d.killCount("cave_crawler", 4);
  assert.equal(crawlerResult.ok, true, "should kill four cave crawlers");
  assert.equal(state.dead, false);
  assert.ok(countItem(state.player, "glowcap") >= 2, "crawlers must supply glowcaps for fetch objective");
  talk = d.talkToNpc("miner_bram");
  assert.ok(talk.interaction.actions.some((a) => a.id === "complete_quest" && a.questId === "q3_blackroot_miner"));
  const glowBefore = countItem(state.player, "glowcap");
  res = d.send({ type: "complete_quest", questId: "q3_blackroot_miner" });
  assert.equal(res.ok, true);
  assert.equal(state.quests.q3_blackroot_miner.status, "turned_in");
  assert.equal(countItem(state.player, "glowcap"), glowBefore - 2, "fetch objective consumes two glowcaps");

  // --- North tunnel -> Moonfang Ridge ---
  travel = d.goThroughTransition("to_ridge");
  assert.equal(travel.ok, true);
  assert.equal(state.areaId, "moonfang_ridge");
  assert.ok(state.entities.some((e) => e.defId === "alpha_wolf"));
  assert.ok(state.entities.some((e) => e.defId === "rock_imp"));
  talk = d.talkToNpc("warden_corwin");
  assert.ok(talk.interaction.actions.some((a) => a.id === "accept_quest" && a.questId === "q4_moonfang_alpha"));
  res = d.send({ type: "accept_quest", questId: "q4_moonfang_alpha" });
  assert.equal(res.ok, true);

  const alphaResult = d.killCount("alpha_wolf", 1, { maxTicks: 12000 });
  assert.equal(alphaResult.ok, true, "should defeat the Alpha Wolf");
  assert.equal(state.dead, false);
  assert.equal(state.flags["spawn:moonfang_ridge:alpha"], true);
  const alpha = state.entities.find((e) => e.defId === "alpha_wolf");
  assert.equal(alpha.alive, false);

  talk = d.talkToNpc("warden_corwin");
  const completeText = talk.interaction.lines.join(" ");
  assert.match(completeText, /eastern coast|tide gates|sea-folk/i);
  assert.ok(talk.interaction.actions.some((a) => a.id === "complete_quest" && a.questId === "q4_moonfang_alpha"));
  res = d.send({ type: "complete_quest", questId: "q4_moonfang_alpha" });
  assert.equal(res.ok, true);
  assert.equal(state.quests.q4_moonfang_alpha.status, "turned_in");
  assert.ok(countItem(state.player, "moonfang_charm") >= 1);
  assert.equal(state.player.equipment.relic, null);
  assert.ok(state.player.level >= 8, `expected level 8+ by end of northern campaign, got ${state.player.level}`);
  assert.equal(state.dead, false);

  // After turn-in Warden Corwin hints at the eastern coast / tide gates.
  talk = d.talkToNpc("warden_corwin");
  assert.equal(talk.ok, true);
  assert.match(talk.interaction.lines.join(" "), /eastern|coast|tide|sea/i);

  // Rewards cannot be claimed twice.
  const goldBeforeRepeat = state.player.gold;
  talk = d.talkToNpc("warden_corwin");
  assert.equal(talk.interaction.actions.some((a) => a.id === "complete_quest"), false);
  res = d.send({ type: "complete_quest", questId: "q4_moonfang_alpha" });
  assert.equal(res.ok, false);
  assert.equal(state.player.gold, goldBeforeRepeat);

  // Unique boss stays dead across area re-entry.
  travel = d.goThroughTransition("to_caves");
  assert.equal(travel.ok, true);
  assert.equal(state.areaId, "blackroot_caves");
  travel = d.goThroughTransition("to_ridge");
  assert.equal(travel.ok, true);
  assert.equal(state.areaId, "moonfang_ridge");
  assert.equal(state.entities.some((e) => e.defId === "alpha_wolf"), false, "alpha wolf must not respawn");
  assert.ok(state.entities.some((e) => e.defId === "rock_imp"));
});

test("all four vocations can complete the northern campaign and reach level 8", () => {
  for (const vocation of ["fighter", "archer", "magician", "paladin"]) {
    const result = runNorthernCampaign(registry, vocation);
    assert.equal(result.ok, true, `${vocation} should complete the campaign${result.where ? ` (failed at ${result.where})` : ""}`);
    assert.ok(result.level >= 8, `${vocation} expected level 8, got ${result.level}`);
    assert.equal(result.state.quests.q4_moonfang_alpha.status, "turned_in");
    assert.equal(result.state.flags["spawn:moonfang_ridge:alpha"], true);
  }
});

test("all four vocations can complete the eastern campaign and reach level 16", () => {
  for (const vocation of ["fighter", "archer", "magician", "paladin"]) {
    const result = runEasternCampaign(registry, vocation);
    assert.equal(result.ok, true, `${vocation} should complete the eastern campaign${result.where ? ` (failed at ${result.where})` : ""}`);
    for (const questId of ["east_strand", "east_marsh", "east_causeway", "east_hierophant"]) {
      assert.equal(result.state.quests[questId]?.status, "turned_in", `${vocation} should turn in ${questId}`);
    }
    assert.ok(result.level >= 16, `${vocation} expected level 16, got ${result.level}`);
    assert.equal(countItem(result.state.player, "heart_of_the_tide"), 1);
    assert.equal(result.state.flags["spawn:tidebound_hollow:hierophant"], true);
    assert.equal(result.state.dead, false);
  }
});

test("all four vocations can complete the southern campaign and reach level 24", () => {
  for (const vocation of ["fighter", "archer", "magician", "paladin"]) {
    const result = runSouthernCampaign(registry, vocation);
    assert.equal(result.ok, true, `${vocation} should complete the southern campaign${result.where ? ` (failed at ${result.where})` : ""}`);
    for (const questId of ["south_quarry", "south_foundry", "south_boiler", "south_regent"]) {
      assert.equal(result.state.quests[questId]?.status, "turned_in", `${vocation} should turn in ${questId}`);
    }
    assert.ok(result.level >= 24, `${vocation} expected level 24, got ${result.level}`);
    assert.equal(result.state.player.level, 24, `${vocation} should finish the southern band at level 24`);
    assert.equal(countItem(result.state.player, "heart_of_the_forge"), 1);
    assert.equal(result.state.flags["spawn:titan_assembly:iron_regent"], true);
    assert.equal(result.state.dead, false);
  }
});

test("all four vocations can complete the western campaign and reach max level 32", () => {
  for (const vocation of ["fighter", "archer", "magician", "paladin"]) {
    const result = runWesternCampaign(registry, vocation);
    assert.equal(result.ok, true, `${vocation} should complete the western campaign${result.where ? ` (failed at ${result.where})` : ""}`);
    for (const questId of ["west_briar", "west_gloam", "west_moonmere", "west_sovereign"]) {
      assert.equal(result.state.quests[questId]?.status, "turned_in", `${vocation} should turn in ${questId}`);
    }
    assert.equal(result.level, 32, `${vocation} expected max level 32`);
    assert.equal(result.state.player.xp, 0);
    assert.equal(countItem(result.state.player, "crown_of_the_gloam"), 1);
    assert.equal(result.state.flags["spawn:dreamspire:gloam_sovereign"], true);
    assert.equal(result.state.dead, false);
  }
});

test("northern region is completable without developer commands or teleports for all quest steps", () => {
  // This is intentionally covered by the route test above; keep a fast sanity check
  // that the route starts in Havenreach with no mandatory draft/tutorial overlay.
  const state = createGame(registry, { seed: 1, vocation: "paladin" });
  assert.equal(state.areaId, "havenreach");
  assert.equal(state.level, undefined);
  assert.equal(state.player.level, 1);
  assert.equal(state.player.equipment.main_hand, "bronze_mace");
  const ev = drainEvents(state);
  assert.ok(ev.some((e) => e.type === "area_changed"));
  assert.equal(state.quests.q1_north_road, undefined);
});
