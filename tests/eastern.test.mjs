import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadRegistryFromDisk } from "../tools/content-loader.mjs";
import { createGame } from "../src/sim/game.js";
import { createDriver } from "./helpers/driver.mjs";
import { countItem, getDerivedStats } from "../src/player/character.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const registry = loadRegistryFromDisk(root);

test("eastern coast: town gate, friendly otter, merchant, shrine and smith are reachable", () => {
  const state = createGame(registry, { seed: 71, vocation: "fighter" });
  const d = createDriver(registry, state);
  assert.equal(state.areaId, "havenreach");
  const east = d.goThroughTransition("east_gate");
  assert.equal(east.ok, true);
  assert.equal(state.areaId, "saltwind_shore");
  assert.deepEqual(state.playerPos, { x: 3, y: 12 });

  const sign = d.readObject("saltwind_sign");
  assert.equal(sign.ok, true);
  assert.ok(sign.events.some((e) => e.type === "sign_read" && e.objectId === "saltwind_sign"));

  const talkLysa = d.talkToNpc("harborwarden_lysa");
  assert.equal(talkLysa.ok, true);
  assert.match(talkLysa.interaction.lines.join(" "), /Saltwind Shore|Saltfang crab/i);

  const talkMaris = d.talkToNpc("merchant_maris");
  assert.equal(talkMaris.ok, true);
  assert.ok(talkMaris.interaction.actions.some((a) => a.id === "open_shop" && a.shopId === "saltwind_market"));
  state.player.gold = 100;
  let res = d.send({ type: "shop_buy", shopId: "saltwind_market", itemId: "greater_health_potion", quantity: 1 });
  assert.equal(res.ok, true);
  assert.equal(countItem(state.player, "greater_health_potion"), 1);

  // Greet the friendly tide otter on the shore.
  const otter = state.entities.find((e) => e.defId === "tide_otter");
  assert.ok(otter, "tide otter should spawn on Saltwind Shore");
  assert.equal(d.walkAdjacentTo(otter.x, otter.y), "arrived");
  d.send({ type: "interact", targetId: otter.id });
  const otterEvent = d.events.find((e) => (e.type === "interaction" || e.type === "creature_talk") && e.entityId === otter.id);
  assert.ok(otterEvent, "greeting the otter should produce a talk event");
  assert.match((otterEvent.lines || []).join(" "), /tide otter|marsh/i);

  // Travel through Tidewash Marsh to safe Coral Harbor without fighting.
  let tr = d.goThroughTransition("to_marsh");
  assert.equal(tr.ok, true);
  assert.equal(state.areaId, "tidewash_marsh");
  tr = d.goThroughTransition("to_harbor");
  assert.equal(tr.ok, true, `expected safe travel to Coral Harbor, got ${tr.walk}`);
  assert.equal(state.areaId, "coral_harbor");

  const talkNerissa = d.talkToNpc("tide_speaker_nerissa");
  assert.equal(talkNerissa.ok, true);
  assert.match(talkNerissa.interaction.lines.join(" "), /Coral Harbor|Tide-Speaker/i);

  // Rest at the Shrine of the Tides.
  tr = d.goThroughTransition("door_shrine");
  assert.equal(tr.ok, true);
  assert.equal(state.areaId, "coral_harbor_shrine");
  state.player.hp = 12;
  state.player.mp = 0;
  const talkMira = d.talkToNpc("tide_sister_mira");
  assert.equal(talkMira.ok, true);
  assert.ok(talkMira.interaction.actions.some((a) => a.id === "heal" && a.npcId === "tide_sister_mira"));
  res = d.send({ type: "heal_at_temple", npcId: "tide_sister_mira" });
  assert.equal(res.ok, true);
  const derived = getDerivedStats(registry, state.player);
  assert.equal(state.player.hp, derived.maxHp);
  assert.equal(state.player.mp, derived.maxMp);
  tr = d.goThroughTransition("exit_shrine");
  assert.equal(tr.ok, true);
  assert.equal(state.areaId, "coral_harbor");

  // Buy and equip eastern gear from Calder's Reef Forge.
  const talkCalder = d.talkToNpc("reef_smith_calder");
  assert.equal(talkCalder.ok, true);
  assert.ok(talkCalder.interaction.actions.some((a) => a.id === "open_shop" && a.shopId === "coral_harbor_smith"));
  state.player.gold = 500;
  res = d.send({ type: "shop_buy", shopId: "coral_harbor_smith", itemId: "tideforged_blade", quantity: 1 });
  assert.equal(res.ok, true);
  res = d.send({ type: "equip", itemId: "tideforged_blade" });
  assert.equal(res.ok, true);
  assert.equal(state.player.equipment.main_hand, "tideforged_blade");
});

test("eastern quest chain gates on the Alpha Wolf and rewards the Tidebound Hierophant", () => {
  const state = createGame(registry, { seed: 72, vocation: "paladin" });
  const d = createDriver(registry, state);
  // Travel to Saltwind Shore; east_strand is locked until q4 is turned in.
  assert.equal(d.goThroughTransition("east_gate").ok, true);
  assert.equal(d.talkToNpc("harborwarden_lysa").interaction.actions.some((a) => a.id === "accept_quest" && a.questId === "east_strand"), false);
  assert.equal(d.send({ type: "accept_quest", questId: "east_strand" }).ok, false);

  state.quests.q4_moonfang_alpha = { status: "turned_in", progress: {} };
  const talk = d.talkToNpc("harborwarden_lysa");
  assert.ok(talk.interaction.actions.some((a) => a.id === "accept_quest" && a.questId === "east_strand"));
  assert.equal(d.send({ type: "accept_quest", questId: "east_strand" }).ok, true);
  assert.equal(d.send({ type: "accept_quest", questId: "east_marsh" }).ok, false);

  // Complete the strand quest via objectives and turn it in with Nerissa in Coral Harbor.
  state.quests.east_strand.progress.clear_crabs = 4;
  assert.equal(d.goThroughTransition("to_marsh").ok, true);
  assert.equal(d.goThroughTransition("to_harbor").ok, true);
  d.talkToNpc("tide_speaker_nerissa");
  // Talk objective is credited by talking to Nerissa.
  assert.equal(state.quests.east_strand.progress.meet_nerissa, 1);
  const res = d.send({ type: "complete_quest", questId: "east_strand" });
  assert.equal(res.ok, true);
  assert.equal(state.quests.east_strand.status, "turned_in");
  assert.ok(countItem(state.player, "greater_health_potion") >= 2);
  assert.equal(registry.get("quests", "east_hierophant").rewards.some((r) => r.itemId === "heart_of_the_tide"), true);
});
