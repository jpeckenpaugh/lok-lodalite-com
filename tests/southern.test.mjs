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

test("southern works: Cinderworks services, friendly ticker, clinic and gear are reachable", () => {
  const state = createGame(registry, { seed: 81, vocation: "fighter" });
  const d = createDriver(registry, state);
  const south = d.goThroughTransition("south_gate");
  assert.equal(south.ok, true);
  assert.equal(state.areaId, "cinderworks");
  assert.deepEqual(state.playerPos, { x: 20, y: 2 });

  const notice = d.readObject("cinderworks_notice");
  assert.equal(notice.ok, true);
  assert.ok(notice.events.some((e) => e.type === "sign_read" && e.objectId === "cinderworks_notice"));

  const hester = d.talkToNpc("foreman_hester");
  assert.equal(hester.ok, true);
  assert.match(hester.interaction.lines.join(" "), /Cinderworks/i);
  // south_quarry is gated behind the eastern boss.
  assert.equal(hester.interaction.actions.some((a) => a.id === "accept_quest" && a.questId === "south_quarry"), false);

  const della = d.talkToNpc("quartermaster_della");
  assert.equal(della.ok, true);
  assert.ok(della.interaction.actions.some((a) => a.id === "open_shop" && a.shopId === "cinderworks_supply"));
  state.player.gold = 200;
  let res = d.send({ type: "shop_buy", shopId: "cinderworks_supply", itemId: "superior_health_potion", quantity: 1 });
  assert.equal(res.ok, true);
  assert.equal(countItem(state.player, "superior_health_potion"), 1);

  const brann = d.talkToNpc("artificer_brann");
  assert.equal(brann.ok, true);
  assert.ok(brann.interaction.actions.some((a) => a.id === "open_shop" && a.shopId === "cinderworks_forge"));
  state.player.gold = 400;
  res = d.send({ type: "shop_buy", shopId: "cinderworks_forge", itemId: "cindersteel_blade", quantity: 1 });
  assert.equal(res.ok, true);
  res = d.send({ type: "equip", itemId: "cindersteel_blade" });
  assert.equal(res.ok, true);
  assert.equal(state.player.equipment.main_hand, "cindersteel_blade");

  // Friendly clockwork hound.
  const ticker = state.entities.find((e) => e.defId === "ticker");
  assert.ok(ticker, "Ticker should spawn in Cinderworks");
  assert.equal(d.walkAdjacentTo(ticker.x, ticker.y), "arrived");
  d.send({ type: "interact", targetId: ticker.id });
  const tickerEvent = d.events.find((e) => e.type === "interaction" && e.entityId === ticker.id);
  assert.ok(tickerEvent);
  assert.match(tickerEvent.lines.join(" "), /Ticker|boiler/i);

  // Walk-in Steamclinic and Mender Ysolde healing.
  let tr = d.goThroughTransition("door_clinic");
  assert.equal(tr.ok, true);
  assert.equal(state.areaId, "cinderworks_clinic");
  state.player.hp = 10;
  state.player.mp = 0;
  const ysolde = d.talkToNpc("mender_ysolde");
  assert.equal(ysolde.ok, true);
  assert.ok(ysolde.interaction.actions.some((a) => a.id === "heal" && a.npcId === "mender_ysolde"));
  assert.match(ysolde.interaction.actions.find((a) => a.id === "heal").label, /shrine|clinic|altar/i);
  res = d.send({ type: "heal_at_temple", npcId: "mender_ysolde" });
  assert.equal(res.ok, true);
  const derived = getDerivedStats(registry, state.player);
  assert.equal(state.player.hp, derived.maxHp);
  assert.equal(state.player.mp, derived.maxMp);
  tr = d.goThroughTransition("exit_clinic");
  assert.equal(tr.ok, true);
  assert.equal(state.areaId, "cinderworks");
});

test("southern route reaches Slagfall Quarry, Foundry Yard, Boiler Deeps and Titan Assembly", () => {
  const state = createGame(registry, { seed: 82, vocation: "paladin" });
  const d = createDriver(registry, state);
  assert.equal(d.goThroughTransition("south_gate").ok, true);
  assert.equal(state.areaId, "cinderworks");

  // Gate south_quarry behind east_hierophant and verify the offer.
  assert.equal(d.send({ type: "accept_quest", questId: "south_quarry" }).ok, false);
  state.quests.east_hierophant = { status: "turned_in", progress: {} };
  const talk = d.talkToNpc("foreman_hester");
  assert.ok(talk.interaction.actions.some((a) => a.id === "accept_quest" && a.questId === "south_quarry"));
  assert.equal(d.send({ type: "accept_quest", questId: "south_quarry" }).ok, true);

  assert.equal(d.goThroughTransition("to_quarry").ok, true);
  assert.equal(state.areaId, "slagfall_quarry");
  const otis = d.talkToNpc("rigger_otis");
  assert.equal(otis.ok, true);
  assert.equal(state.quests.south_quarry.progress.meet_otis, 1);
  assert.equal(d.goThroughTransition("to_foundry").ok, true);
  assert.equal(state.areaId, "foundry_yard");
  const kael = d.talkToNpc("forge_mistress_kael");
  assert.equal(kael.ok, true);
  assert.match(kael.interaction.lines.join(" "), /Foundry|boiler/i);
  assert.equal(d.goThroughTransition("to_boiler").ok, true);
  assert.equal(state.areaId, "boiler_deeps");
  const halden = d.talkToNpc("sentry_halden");
  assert.equal(halden.ok, true);
  assert.match(halden.interaction.lines.join(" "), /Titan|boiler/i);
  assert.equal(d.goThroughTransition("to_titan").ok, true);
  assert.equal(state.areaId, "titan_assembly");
  assert.ok(state.entities.some((e) => e.defId === "iron_regent"));
  const sign = d.readObject("assembly_sign");
  assert.equal(sign.ok, true);
  assert.ok(sign.events.some((e) => e.type === "sign_read" && e.objectId === "assembly_sign"));
});
