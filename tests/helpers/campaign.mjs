// Shared headless full-campaign runner used by tests (all vocations).
import { createGame } from "../../src/sim/game.js";
import { createDriver } from "./driver.mjs";
import { countItem, getDerivedStats } from "../../src/player/character.js";

export function runNorthernCampaign(registry, vocation, { seed = 4242 } = {}) {
  const state = createGame(registry, { seed, vocation });
  const d = createDriver(registry, state);
  const fail = (where, extra = {}) => ({ ok: false, where, vocation, ...extra, state });

  d.talkToNpc("captain_orla");
  let res = d.send({ type: "accept_quest", questId: "q1_north_road" });
  if (!res.ok) return fail("accept q1");
  d.goThroughTransition("north_gate");
  d.talkToNpc("shepherd_ilse");
  let kr = d.killCount("field_rat", 4);
  if (state.dead) return fail("died rats");
  if (!kr.ok) return fail("kill rats", { kr });
  d.goThroughTransition("to_town");
  d.talkToNpc("captain_orla");
  res = d.send({ type: "complete_quest", questId: "q1_north_road" });
  if (!res.ok) return fail("complete q1");

  // Town resupply + optional services.
  d.goThroughTransition("door_trade");
  d.talkToNpc("merchant_tobin");
  for (const item of ["rat_tail", "boar_tusk", "wolf_pelt", "wolf_fang", "bat_wing", "cave_moss", "imp_stone", "moonfang_pelt"]) {
    const qty = countItem(state.player, item);
    if (qty > 0) d.send({ type: "shop_sell", shopId: "havenreach_merchant", itemId: item, quantity: qty });
  }
  const buyUp = (itemId, target) => {
    while (countItem(state.player, itemId) < target) {
      const item = registry.get("items", itemId);
      if (state.player.gold < item.value) break;
      if (!d.send({ type: "shop_buy", shopId: "havenreach_merchant", itemId, quantity: 1 }).ok) break;
    }
  };
  buyUp("health_potion", 4);
  if (vocation === "archer") buyUp("arrows", 70);
  if (vocation === "magician" || vocation === "paladin") buyUp("mana_potion", 3);
  d.goThroughTransition("exit_trade");
  if (state.player.hp < getDerivedStats(registry, state.player).maxHp * 0.9) {
    d.goThroughTransition("door_temple");
    d.talkToNpc("sister_elowen");
    d.send({ type: "heal_at_temple", npcId: "sister_elowen" });
    d.goThroughTransition("exit_temple");
  }

  d.goThroughTransition("north_gate");
  d.goThroughTransition("to_meadows");
  d.goThroughTransition("to_woods");
  if (state.dead) return fail("died travelling to woods");
  d.talkToNpc("ranger_tamsin");
  res = d.send({ type: "accept_quest", questId: "q2_whispering_wolves" });
  if (!res.ok) return fail("accept q2");
  kr = d.killCount("grey_wolf", 4);
  if (state.dead) return fail("died wolves");
  if (!kr.ok) return fail("kill wolves", { kr });
  let talk = d.talkToNpc("ranger_tamsin");
  if (!talk.ok || !talk.interaction.actions.some((a) => a.id === "complete_quest")) return fail("turn in q2", { talk });
  res = d.send({ type: "complete_quest", questId: "q2_whispering_wolves" });
  if (!res.ok) return fail("complete q2");

  let tr = d.goThroughTransition("to_caves");
  if (!tr.ok) return fail("to caves", { tr });
  d.talkToNpc("miner_bram");
  res = d.send({ type: "accept_quest", questId: "q3_blackroot_miner" });
  if (!res.ok) return fail("accept q3");
  kr = d.killCount("cave_crawler", 4);
  if (state.dead) return fail("died crawlers");
  if (!kr.ok) return fail("kill crawlers", { kr });
  talk = d.talkToNpc("miner_bram");
  if (!talk.ok || !talk.interaction.actions.some((a) => a.id === "complete_quest")) return fail("turn in q3", { talk });
  res = d.send({ type: "complete_quest", questId: "q3_blackroot_miner" });
  if (!res.ok) return fail("complete q3");

  tr = d.goThroughTransition("to_ridge");
  if (!tr.ok) return fail("to ridge", { tr });
  d.talkToNpc("warden_corwin");
  res = d.send({ type: "accept_quest", questId: "q4_moonfang_alpha" });
  if (!res.ok) return fail("accept q4");
  kr = d.killCount("alpha_wolf", 1, { maxTicks: 18000 });
  if (state.dead) return fail("died alpha");
  if (!kr.ok) return fail("kill alpha", { kr });
  talk = d.talkToNpc("warden_corwin");
  if (!talk.ok || !talk.interaction.actions.some((a) => a.id === "complete_quest")) return fail("turn in q4", { talk });
  res = d.send({ type: "complete_quest", questId: "q4_moonfang_alpha" });
  if (!res.ok) return fail("complete q4");

  return {
    ok: state.quests.q4_moonfang_alpha?.status === "turned_in" && !state.dead,
    vocation,
    level: state.player.level,
    xp: state.player.xp,
    gold: state.player.gold,
    hp: state.player.hp,
    maxHp: getDerivedStats(registry, state.player).maxHp,
    arrows: countItem(state.player, "arrows"),
    state,
  };
}
