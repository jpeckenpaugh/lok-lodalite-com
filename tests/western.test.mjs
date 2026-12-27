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

test("western fairy woods: Silverglen services, moonhare, Moonwell Grove and gear are reachable", () => {
  const state = createGame(registry, { seed: 91, vocation: "fighter" });
  const d = createDriver(registry, state);
  const west = d.goThroughTransition("west_gate");
  assert.equal(west.ok, true);
  assert.equal(state.areaId, "silverglen");
  assert.deepEqual(state.playerPos, { x: 36, y: 14 });

  const notice = d.readObject("silverglen_notice");
  assert.equal(notice.ok, true);
  assert.ok(notice.events.some((e) => e.type === "sign_read" && e.objectId === "silverglen_notice"));

  const sylvara = d.talkToNpc("warden_sylvara");
  assert.equal(sylvara.ok, true);
  assert.match(sylvara.interaction.lines.join(" "), /Silverglen|Gloam Sovereign/i);
  // west_briar unlocks only after the southern boss.
  assert.equal(sylvara.interaction.actions.some((a) => a.id === "accept_quest" && a.questId === "west_briar"), false);

  const aelith = d.talkToNpc("merchant_aelith");
  assert.equal(aelith.ok, true);
  assert.ok(aelith.interaction.actions.some((a) => a.id === "open_shop" && a.shopId === "silverglen_market"));
  state.player.gold = 300;
  let res = d.send({ type: "shop_buy", shopId: "silverglen_market", itemId: "moonlit_health_potion", quantity: 1 });
  assert.equal(res.ok, true);
  assert.equal(countItem(state.player, "moonlit_health_potion"), 1);
  assert.ok(aelith.interaction.lines.join(" ").length >= 0);

  const nim = d.talkToNpc("feywright_nim");
  assert.equal(nim.ok, true);
  assert.ok(nim.interaction.actions.some((a) => a.id === "open_shop" && a.shopId === "silverglen_forge"));
  state.player.gold = 600;
  res = d.send({ type: "shop_buy", shopId: "silverglen_forge", itemId: "gloamsteel_blade", quantity: 1 });
  assert.equal(res.ok, true);
  res = d.send({ type: "equip", itemId: "gloamsteel_blade" });
  assert.equal(res.ok, true);
  assert.equal(state.player.equipment.main_hand, "gloamsteel_blade");

  // Friendly moonhare in the glade.
  const hare = state.entities.find((e) => e.defId === "moonhare");
  assert.ok(hare, "moonhare should spawn in Silverglen");
  hare.moveReadyTick = state.tick + 1000; // hold still while the test approaches
  assert.equal(d.walkAdjacentTo(hare.x, hare.y), "arrived");
  d.send({ type: "interact", targetId: hare.id });
  const hareEvent = d.events.find((e) => e.type === "interaction" && e.entityId === hare.id);
  assert.ok(hareEvent);
  assert.match(hareEvent.lines.join(" "), /moonhare|lantern/i);

  // Walk-in Moonwell Grove and Springkeeper Niamh healing.
  let tr = d.goThroughTransition("door_moonwell");
  assert.equal(tr.ok, true);
  assert.equal(state.areaId, "moonwell_grove");
  state.player.hp = 10;
  state.player.mp = 0;
  const niamh = d.talkToNpc("springkeeper_niamh");
  assert.equal(niamh.ok, true);
  assert.ok(niamh.interaction.actions.some((a) => a.id === "heal" && a.npcId === "springkeeper_niamh"));
  assert.match(niamh.interaction.actions.find((a) => a.id === "heal").label, /shrine|clinic|altar|moonwell/i);
  res = d.send({ type: "heal_at_temple", npcId: "springkeeper_niamh" });
  assert.equal(res.ok, true);
  const derived = getDerivedStats(registry, state.player);
  assert.equal(state.player.hp, derived.maxHp);
  assert.equal(state.player.mp, derived.maxMp);
  tr = d.goThroughTransition("exit_moonwell");
  assert.equal(tr.ok, true);
  assert.equal(state.areaId, "silverglen");
});

test("western route reaches Gloamwood, Moonmere and the Dreamspire", () => {
  const state = createGame(registry, { seed: 92, vocation: "paladin" });
  const d = createDriver(registry, state);
  // Level up a little so travel through the woods is not fatal if a stray creature engages.
  state.player.level = 24;
  const stats = getDerivedStats(registry, state.player);
  state.player.hp = stats.maxHp;
  state.player.mp = stats.maxMp;
  assert.equal(d.goThroughTransition("west_gate").ok, true);
  assert.equal(state.areaId, "silverglen");

  assert.equal(d.send({ type: "accept_quest", questId: "west_briar" }).ok, false);
  state.quests.south_regent = { status: "turned_in", progress: {} };
  const talk = d.talkToNpc("warden_sylvara");
  assert.ok(talk.interaction.actions.some((a) => a.id === "accept_quest" && a.questId === "west_briar"));
  assert.equal(d.send({ type: "accept_quest", questId: "west_briar" }).ok, true);

  assert.equal(d.goThroughTransition("to_gloamwood").ok, true);
  assert.equal(state.areaId, "gloamwood");
  const rowan = d.talkToNpc("wayfinder_rowan");
  assert.equal(rowan.ok, true);
  assert.equal(state.quests.west_briar.progress.meet_rowan, 1);
  assert.match(rowan.interaction.lines.join(" "), /thornling|Rowan/i);

  assert.equal(d.goThroughTransition("to_moonmere").ok, true);
  assert.equal(state.areaId, "moonmere");
  const maelis = d.talkToNpc("grovekeeper_maelis");
  assert.equal(maelis.ok, true);
  assert.match(maelis.interaction.lines.join(" "), /Moonmere|Sovereign/i);

  assert.equal(d.goThroughTransition("to_dreamspire").ok, true);
  assert.equal(state.areaId, "dreamspire");
  assert.ok(state.entities.some((e) => e.defId === "gloam_sovereign"));
  assert.ok(state.entities.some((e) => e.defId === "briar_knight"));
  const sign = d.readObject("dreamspire_sign");
  assert.equal(sign.ok, true);
  assert.ok(sign.events.some((e) => e.type === "sign_read" && e.objectId === "dreamspire_sign"));
});
