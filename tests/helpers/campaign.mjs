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

const EASTERN_JUNK = [
  "rat_tail", "boar_tusk", "wolf_pelt", "wolf_fang", "bat_wing", "cave_moss", "imp_stone",
  "moonfang_pelt", "glowcap", "crab_claw", "tide_pearl", "kelp_fiber", "wisp_essence",
  "eel_fang", "barnacle_plate", "leviathan_pearl", "moonfang_charm",
];
const OLD_GEAR = [
  "iron_shortsword", "yew_shortbow", "ash_staff", "bronze_mace", "leather_cuirass",
  "leather_jerkin", "homespun_robe", "chain_shirt", "round_shield",
];
const EASTERN_GEAR = {
  fighter: ["tideforged_blade", "brineweave_vest"],
  archer: ["tidecaller_bow", "brineweave_vest"],
  magician: ["stormglass_staff", "brineweave_vest"],
  paladin: ["reefbreaker_maul", "guardian_shell_shield", "brineweave_vest"],
};

export function runEasternCampaign(registry, vocation, { seed = 4242 } = {}) {
  const north = runNorthernCampaign(registry, vocation, { seed });
  if (!north.ok) return { ok: false, where: `north: ${north.where}`, vocation, state: north.state };
  const state = north.state;
  const d = createDriver(registry, state);
  const fail = (where, extra = {}) => ({ ok: false, where, vocation, ...extra, state });

  const travel = (transitionId) => {
    const res = d.goThroughTransition(transitionId);
    if (!res.ok) return fail(`travel ${transitionId}`, { res });
    return null;
  };

  // Return from Moonfang Ridge to Havenreach and take the newly opened East Gate.
  for (const id of ["to_caves", "to_woods", "to_meadows", "to_farms", "to_town", "east_gate"]) {
    const err = travel(id);
    if (err) return err;
  }
  if (state.areaId !== "saltwind_shore") return fail("east gate did not reach Saltwind Shore");

  // --- Saltwind Shore: Harborwarden Lysa, Maris' supplies, saltfang crabs ---
  let talk = d.talkToNpc("harborwarden_lysa");
  if (!talk.ok) return fail("talk to Harborwarden Lysa", { talk });
  let res = d.send({ type: "accept_quest", questId: "east_strand" });
  if (!res.ok) return fail("accept east_strand", { res });

  const sellJunk = (shopId, extra = []) => {
    for (const itemId of [...EASTERN_JUNK, ...extra]) {
      const quantity = countItem(state.player, itemId);
      if (quantity > 0) d.send({ type: "shop_sell", shopId, itemId, quantity });
    }
  };
  const buyUp = (shopId, itemId, target) => {
    while (countItem(state.player, itemId) < target) {
      const item = registry.get("items", itemId);
      if (!item || state.player.gold < item.value) break;
      if (!d.send({ type: "shop_buy", shopId, itemId, quantity: 1 }).ok) break;
    }
  };

  talk = d.talkToNpc("merchant_maris");
  if (!talk.ok) return fail("talk to Merchant Maris", { talk });
  sellJunk("saltwind_market");
  buyUp("saltwind_market", "greater_health_potion", 2);
  if (vocation === "archer") buyUp("saltwind_market", "arrows", 50);
  if (vocation === "magician" || vocation === "paladin") buyUp("saltwind_market", "greater_mana_potion", 2);

  let kr = d.killCount("saltfang_crab", 4);
  if (state.dead && !kr.ok) return fail("died to saltfang crabs", { kr });
  if (!kr.ok) return fail("kill saltfang crabs", { kr });

  d.talkToNpc("merchant_maris");
  sellJunk("saltwind_market");

  for (const id of ["to_marsh", "to_harbor"]) {
    const err = travel(id);
    if (err) return err;
  }

  // --- Coral Harbor: turn in on the shore, meet Nerissa, gear up at Calder's ---
  talk = d.talkToNpc("tide_speaker_nerissa");
  if (!talk.ok) return fail("talk to Tide-Speaker Nerissa", { talk });
  res = d.send({ type: "complete_quest", questId: "east_strand" });
  if (!res.ok) return fail("complete east_strand", { res });

  talk = d.talkToNpc("reef_smith_calder");
  if (!talk.ok) return fail("talk to Reef Smith Calder", { talk });
  sellJunk("coral_harbor_smith");
  for (const itemId of EASTERN_GEAR[vocation]) {
    const item = registry.get("items", itemId);
    if (!item || state.player.gold < item.value) continue;
    const bought = d.send({ type: "shop_buy", shopId: "coral_harbor_smith", itemId, quantity: 1 });
    if (bought.ok) d.send({ type: "equip", itemId });
  }
  sellJunk("coral_harbor_smith", OLD_GEAR);
  buyUp("coral_harbor_smith", "greater_health_potion", 3);
  if (vocation === "archer") buyUp("coral_harbor_smith", "arrows", 70);
  if (vocation === "magician" || vocation === "paladin") buyUp("coral_harbor_smith", "greater_mana_potion", 3);

  // --- Tidewash Marsh: lurkers and brine wisps ---
  talk = d.talkToNpc("tide_speaker_nerissa");
  if (!talk.ok) return fail("talk to Nerissa for east_marsh", { talk });
  res = d.send({ type: "accept_quest", questId: "east_marsh" });
  if (!res.ok) return fail("accept east_marsh", { res });

  let err = travel("to_marsh");
  if (err) return err;
  kr = d.killCount("tidewash_lurker", 4);
  if (state.dead && !kr.ok) return fail("died to tidewash lurkers", { kr });
  if (!kr.ok) return fail("kill tidewash lurkers", { kr });
  kr = d.killCount("brine_wisp", 3);
  if (state.dead && !kr.ok) return fail("died to brine wisps", { kr });
  if (!kr.ok) return fail("kill brine wisps", { kr });

  err = travel("to_harbor");
  if (err) return err;
  talk = d.talkToNpc("tide_speaker_nerissa");
  if (!talk.ok) return fail("turn in east_marsh", { talk });
  res = d.send({ type: "complete_quest", questId: "east_marsh" });
  if (!res.ok) return fail("complete east_marsh", { res });

  // Restock and pick up the tideglass charm before the causeway.
  talk = d.talkToNpc("reef_smith_calder");
  if (!talk.ok) return fail("talk to Calder before causeway", { talk });
  sellJunk("coral_harbor_smith");
  const charm = registry.get("items", "tideglass_charm");
  if (charm && state.player.gold >= charm.value && state.player.equipment.relic !== "tideglass_charm") {
    if (d.send({ type: "shop_buy", shopId: "coral_harbor_smith", itemId: "tideglass_charm", quantity: 1 }).ok) {
      d.send({ type: "equip", itemId: "tideglass_charm" });
      sellJunk("coral_harbor_smith");
    }
  }
  buyUp("coral_harbor_smith", "greater_health_potion", 4);
  if (vocation === "archer") buyUp("coral_harbor_smith", "arrows", 80);
  if (vocation === "magician" || vocation === "paladin") buyUp("coral_harbor_smith", "greater_mana_potion", 4);

  // --- Sunken Causeway: break four sunken sentinels and bring back two sigils ---
  talk = d.talkToNpc("tide_speaker_nerissa");
  if (!talk.ok) return fail("talk to Nerissa for east_causeway", { talk });
  res = d.send({ type: "accept_quest", questId: "east_causeway" });
  if (!res.ok) return fail("accept east_causeway", { res });

  err = travel("to_causeway");
  if (err) return err;
  kr = d.killCount("sunken_sentinel", 4);
  if (state.dead && !kr.ok) return fail("died to sunken sentinels", { kr });
  if (!kr.ok) return fail("kill sunken sentinels", { kr });
  if (countItem(state.player, "sunken_sigil") < 2) return fail("missing sunken sigils");

  err = travel("to_harbor");
  if (err) return err;
  talk = d.talkToNpc("tide_speaker_nerissa");
  if (!talk.ok) return fail("turn in east_causeway", { talk });
  res = d.send({ type: "complete_quest", questId: "east_causeway" });
  if (!res.ok) return fail("complete east_causeway", { res });

  // --- Tidebound Hollow: face the Tidebound Hierophant ---
  talk = d.talkToNpc("tide_speaker_nerissa");
  if (!talk.ok) return fail("talk to Nerissa for east_hierophant", { talk });
  res = d.send({ type: "accept_quest", questId: "east_hierophant" });
  if (!res.ok) return fail("accept east_hierophant", { res });

  talk = d.talkToNpc("reef_smith_calder");
  if (!talk.ok) return fail("talk to Calder before Hollow", { talk });
  sellJunk("coral_harbor_smith", ["sunken_sigil"]);
  buyUp("coral_harbor_smith", "greater_health_potion", 5);
  if (vocation === "archer") buyUp("coral_harbor_smith", "arrows", 90);
  if (vocation === "magician" || vocation === "paladin") buyUp("coral_harbor_smith", "greater_mana_potion", 5);

  for (const id of ["to_causeway", "to_hollow"]) {
    const err2 = travel(id);
    if (err2) return err2;
  }
  kr = d.killCount("tidebound_hierophant", 1, { maxTicks: 50000 });
  if (state.dead && !kr.ok) return fail("died to the Tidebound Hierophant", { kr });
  if (!kr.ok) return fail("kill the Tidebound Hierophant", { kr });

  for (const id of ["to_causeway", "to_harbor"]) {
    const err3 = travel(id);
    if (err3) return err3;
  }
  talk = d.talkToNpc("tide_speaker_nerissa");
  if (!talk.ok) return fail("turn in east_hierophant", { talk });
  res = d.send({ type: "complete_quest", questId: "east_hierophant" });
  if (!res.ok) return fail("complete east_hierophant", { res });

  const allTurnedIn = ["east_strand", "east_marsh", "east_causeway", "east_hierophant"].every(
    (id) => state.quests[id]?.status === "turned_in"
  );
  return {
    ok: allTurnedIn && !state.dead,
    vocation,
    level: state.player.level,
    xp: state.player.xp,
    gold: state.player.gold,
    hp: state.player.hp,
    maxHp: getDerivedStats(registry, state.player).maxHp,
    state,
  };
}

const SOUTHERN_JUNK = [
  ...EASTERN_JUNK, "sunken_sigil", "scrap_plate", "brass_gear", "cinder_crystal",
  "coil_wire", "slag_ingot", "regent_core",
];
const OLD_SOUTH_GEAR = [
  "tideforged_blade", "tidecaller_bow", "stormglass_staff", "reefbreaker_maul",
  "brineweave_vest", "guardian_shell_shield", "tideglass_charm", "moonfang_charm",
];
const SOUTHERN_GEAR = {
  fighter: ["cindersteel_blade", "slagplate_vest"],
  archer: ["steamstring_bow", "slagplate_vest"],
  magician: ["arc_coil_staff", "slagplate_vest"],
  paladin: ["forgewarden_maul", "aegis_gear_shield", "slagplate_vest"],
};

export function runSouthernCampaign(registry, vocation, { seed = 4242 } = {}) {
  const east = runEasternCampaign(registry, vocation, { seed });
  if (!east.ok) return { ok: false, where: `east: ${east.where}`, vocation, state: east.state };
  const state = east.state;
  const d = createDriver(registry, state);
  const fail = (where, extra = {}) => ({ ok: false, where, vocation, ...extra, state });

  const travel = (transitionId) => {
    const res = d.goThroughTransition(transitionId);
    if (!res.ok) return fail(`travel ${transitionId}`, { res });
    return null;
  };
  // Coral Harbor -> Tidewash Marsh -> Saltwind Shore -> Havenreach -> Cinderworks.
  for (const id of ["to_marsh", "to_shore", "to_town", "south_gate"]) {
    const err = travel(id);
    if (err) return err;
  }

  const sellJunk = (shopId, extra = []) => {
    for (const itemId of [...SOUTHERN_JUNK, ...extra]) {
      const quantity = countItem(state.player, itemId);
      if (quantity > 0) d.send({ type: "shop_sell", shopId, itemId, quantity });
    }
  };
  const buyUp = (shopId, itemId, target) => {
    while (countItem(state.player, itemId) < target) {
      const item = registry.get("items", itemId);
      if (!item || state.player.gold < item.value) break;
      if (!d.send({ type: "shop_buy", shopId, itemId, quantity: 1 }).ok) break;
    }
  };
  const restock = () => {
    const talk = d.talkToNpc("artificer_brann");
    if (!talk.ok) return false;
    sellJunk("cinderworks_forge", OLD_SOUTH_GEAR);
    for (const itemId of SOUTHERN_GEAR[vocation]) {
      if (Object.values(state.player.equipment).includes(itemId) || countItem(state.player, itemId) > 0) continue;
      const item = registry.get("items", itemId);
      if (!item) continue;
      if (state.player.gold >= item.value) {
        const bought = d.send({ type: "shop_buy", shopId: "cinderworks_forge", itemId, quantity: 1 });
        if (bought.ok) d.send({ type: "equip", itemId });
      }
    }
    if (state.player.equipment.relic !== "ember_loop_charm" && countItem(state.player, "ember_loop_charm") === 0) {
      const charm = registry.get("items", "ember_loop_charm");
      if (charm && state.player.gold >= charm.value) {
        const bought = d.send({ type: "shop_buy", shopId: "cinderworks_forge", itemId: "ember_loop_charm", quantity: 1 });
        if (bought.ok) {
          d.send({ type: "equip", itemId: "ember_loop_charm" });
          sellJunk("cinderworks_forge", ["tideglass_charm", "moonfang_charm"]);
        }
      }
    }
    sellJunk("cinderworks_forge", OLD_SOUTH_GEAR);
    buyUp("cinderworks_forge", "superior_health_potion", 10);
    if (vocation === "magician" || vocation === "paladin") buyUp("cinderworks_forge", "superior_mana_potion", 5);
    if (vocation === "archer") buyUp("cinderworks_forge", "arrows", 190);
    return true;
  };

  // --- Cinderworks: accept quarry quest, gear up, head south ---
  let talk = d.talkToNpc("foreman_hester");
  if (!talk.ok) return fail("talk to Foreman Hester", { talk });
  let res = d.send({ type: "accept_quest", questId: "south_quarry" });
  if (!res.ok) return fail("accept south_quarry", { res });
  if (!restock()) return fail("restock at Artificer Brann");

  let err = travel("to_quarry");
  if (err) return err;
  talk = d.talkToNpc("rigger_otis");
  if (!talk.ok) return fail("talk to Rigger Otis", { talk });
  let kr = d.killCount("scrap_hound", 4);
  if (state.dead && !kr.ok) return fail("died to scrap hounds", { kr });
  if (!kr.ok) return fail("kill scrap hounds", { kr });

  err = travel("to_cinderworks");
  if (err) return err;
  talk = d.talkToNpc("foreman_hester");
  if (!talk.ok) return fail("turn in south_quarry", { talk });
  res = d.send({ type: "complete_quest", questId: "south_quarry" });
  if (!res.ok) return fail("complete south_quarry", { res });
  if (!restock()) return fail("second restock at Artificer Brann");
  talk = d.talkToNpc("foreman_hester");
  if (!talk.ok) return fail("talk to Hester for south_foundry", { talk });
  res = d.send({ type: "accept_quest", questId: "south_foundry" });
  if (!res.ok) return fail("accept south_foundry", { res });

  // --- Foundry Yard: crawlers and cinder wisps, turn in to Kael ---
  for (const id of ["to_quarry", "to_foundry"]) {
    err = travel(id);
    if (err) return err;
  }
  kr = d.killCount("coil_crawler", 4);
  if (state.dead && !kr.ok) return fail("died to coil crawlers", { kr });
  if (!kr.ok) return fail("kill coil crawlers", { kr });
  kr = d.killCount("cinder_wisp", 3);
  if (state.dead && !kr.ok) return fail("died to cinder wisps", { kr });
  if (!kr.ok) return fail("kill cinder wisps", { kr });
  talk = d.talkToNpc("forge_mistress_kael");
  if (!talk.ok) return fail("turn in south_foundry", { talk });
  res = d.send({ type: "complete_quest", questId: "south_foundry" });
  if (!res.ok) return fail("complete south_foundry", { res });
  talk = d.talkToNpc("forge_mistress_kael");
  if (!talk.ok) return fail("talk to Kael for south_boiler", { talk });
  res = d.send({ type: "accept_quest", questId: "south_boiler" });
  if (!res.ok) return fail("accept south_boiler", { res });

  // Restock in town before descending into the Boiler Deeps.
  for (const id of ["to_quarry", "to_cinderworks"]) {
    err = travel(id);
    if (err) return err;
  }
  if (!restock()) return fail("restock before Boiler Deeps");
  for (const id of ["to_quarry", "to_foundry", "to_boiler"]) {
    err = travel(id);
    if (err) return err;
  }

  // --- Boiler Deeps: serpents, golems and two pressure cores from sentinels ---
  kr = d.killCount("steam_serpent", 3);
  if (state.dead && !kr.ok) return fail("died to steam serpents", { kr });
  if (!kr.ok) return fail("kill steam serpents", { kr });
  kr = d.killCount("slag_golem", 3);
  if (state.dead && !kr.ok) return fail("died to slag golems", { kr });
  if (!kr.ok) return fail("kill slag golems", { kr });
  kr = d.killCount("gear_sentinel", 2);
  if (state.dead && !kr.ok) return fail("died to gear sentinels", { kr });
  if (!kr.ok) return fail("kill gear sentinels", { kr });
  if (countItem(state.player, "pressure_core") < 2) return fail("missing pressure cores");

  err = travel("to_foundry");
  if (err) return err;
  talk = d.talkToNpc("forge_mistress_kael");
  if (!talk.ok) return fail("turn in south_boiler", { talk });
  res = d.send({ type: "complete_quest", questId: "south_boiler" });
  if (!res.ok) return fail("complete south_boiler", { res });
  talk = d.talkToNpc("forge_mistress_kael");
  if (!talk.ok) return fail("talk to Kael for south_regent", { talk });
  res = d.send({ type: "accept_quest", questId: "south_regent" });
  if (!res.ok) return fail("accept south_regent", { res });

  // --- Titan Assembly: the Iron Regent ---
  for (const id of ["to_boiler", "to_titan"]) {
    err = travel(id);
    if (err) return err;
  }
  kr = d.killCount("iron_regent", 1, { maxTicks: 60000 });
  if (state.dead && !kr.ok) return fail("died to the Iron Regent", { kr });
  if (!kr.ok) return fail("kill the Iron Regent", { kr });
  for (const id of ["to_boiler", "to_foundry"]) {
    err = travel(id);
    if (err) return err;
  }
  talk = d.talkToNpc("forge_mistress_kael");
  if (!talk.ok) return fail("turn in south_regent", { talk });
  res = d.send({ type: "complete_quest", questId: "south_regent" });
  if (!res.ok) return fail("complete south_regent", { res });

  const allTurnedIn = ["south_quarry", "south_foundry", "south_boiler", "south_regent"].every(
    (id) => state.quests[id]?.status === "turned_in"
  );
  return {
    ok: allTurnedIn && !state.dead,
    vocation,
    level: state.player.level,
    xp: state.player.xp,
    gold: state.player.gold,
    hp: state.player.hp,
    maxHp: getDerivedStats(registry, state.player).maxHp,
    state,
  };
}

const WESTERN_JUNK = [
  ...SOUTHERN_JUNK, "moonstone", "gloam_silk", "fairy_dust", "briar_heart", "sovereign_star",
];
const OLD_WEST_GEAR = [
  "cindersteel_blade", "steamstring_bow", "arc_coil_staff", "forgewarden_maul",
  "slagplate_vest", "aegis_gear_shield", "ember_loop_charm", "tideglass_charm",
  "moonfang_charm",
];
const WESTERN_GEAR = {
  fighter: ["gloamsteel_blade", "moonweave_mantle"],
  archer: ["moonstring_bow", "moonweave_mantle"],
  magician: ["starlight_staff", "moonweave_mantle"],
  paladin: ["briarwarden_maul", "moonglass_aegis", "moonweave_mantle"],
};

export function runWesternCampaign(registry, vocation, { seed = 4242 } = {}) {
  const south = runSouthernCampaign(registry, vocation, { seed });
  if (!south.ok) return { ok: false, where: `south: ${south.where}`, vocation, state: south.state };
  const state = south.state;
  const d = createDriver(registry, state);
  const fail = (where, extra = {}) => ({ ok: false, where, vocation, ...extra, state });

  const travel = (transitionId) => {
    const res = d.goThroughTransition(transitionId);
    if (!res.ok) return fail(`travel ${transitionId}`, { res });
    return null;
  };
  // Foundry Yard -> Quarry -> Cinderworks -> Havenreach -> West Gate -> Silverglen.
  for (const id of ["to_quarry", "to_cinderworks", "to_town", "west_gate"]) {
    const err = travel(id);
    if (err) return err;
  }

  const sellJunk = (shopId, extra = []) => {
    for (const itemId of [...WESTERN_JUNK, ...extra]) {
      const quantity = countItem(state.player, itemId);
      if (quantity > 0) d.send({ type: "shop_sell", shopId, itemId, quantity });
    }
  };
  const buyUp = (shopId, itemId, target) => {
    while (countItem(state.player, itemId) < target) {
      const item = registry.get("items", itemId);
      if (!item || state.player.gold < item.value) break;
      if (!d.send({ type: "shop_buy", shopId, itemId, quantity: 1 }).ok) break;
    }
  };
  const restock = () => {
    const talk = d.talkToNpc("feywright_nim");
    if (!talk.ok) return false;
    sellJunk("silverglen_forge", OLD_WEST_GEAR);
    for (const itemId of WESTERN_GEAR[vocation]) {
      if (Object.values(state.player.equipment).includes(itemId) || countItem(state.player, itemId) > 0) continue;
      const item = registry.get("items", itemId);
      if (!item) continue;
      if (state.player.gold >= item.value) {
        const bought = d.send({ type: "shop_buy", shopId: "silverglen_forge", itemId, quantity: 1 });
        if (bought.ok) d.send({ type: "equip", itemId });
      }
    }
    if (state.player.equipment.relic !== "gloam_amulet" && countItem(state.player, "gloam_amulet") === 0) {
      const charm = registry.get("items", "gloam_amulet");
      if (charm && state.player.gold >= charm.value) {
        const bought = d.send({ type: "shop_buy", shopId: "silverglen_forge", itemId: "gloam_amulet", quantity: 1 });
        if (bought.ok) {
          d.send({ type: "equip", itemId: "gloam_amulet" });
          sellJunk("silverglen_forge", ["ember_loop_charm", "tideglass_charm", "moonfang_charm"]);
        }
      }
    }
    sellJunk("silverglen_forge", OLD_WEST_GEAR);
    buyUp("silverglen_forge", "moonlit_health_potion", 6);
    if (vocation === "magician" || vocation === "paladin") buyUp("silverglen_forge", "moonlit_mana_potion", 5);
    if (vocation === "archer") buyUp("silverglen_forge", "arrows", 230);
    return true;
  };

  // --- Silverglen: take the Briar quest, gear up, enter Gloamwood ---
  let talk = d.talkToNpc("warden_sylvara");
  if (!talk.ok) return fail("talk to Warden Sylvara", { talk });
  let res = d.send({ type: "accept_quest", questId: "west_briar" });
  if (!res.ok) return fail("accept west_briar", { res });
  if (!restock()) return fail("restock at Feywright Nim");

  let err = travel("to_gloamwood");
  if (err) return err;
  talk = d.talkToNpc("wayfinder_rowan");
  if (!talk.ok) return fail("talk to Wayfinder Rowan", { talk });
  let kr = d.killCount("thornling", 4);
  if (state.dead && !kr.ok) return fail("died to thornlings", { kr });
  if (!kr.ok) return fail("kill thornlings", { kr });

  err = travel("to_silverglen");
  if (err) return err;
  talk = d.talkToNpc("warden_sylvara");
  if (!talk.ok) return fail("turn in west_briar", { talk });
  res = d.send({ type: "complete_quest", questId: "west_briar" });
  if (!res.ok) return fail("complete west_briar", { res });
  if (!restock()) return fail("second restock at Feywright Nim");
  talk = d.talkToNpc("warden_sylvara");
  if (!talk.ok) return fail("talk to Sylvara for west_gloam", { talk });
  res = d.send({ type: "accept_quest", questId: "west_gloam" });
  if (!res.ok) return fail("accept west_gloam", { res });

  // --- Gloamwood: gloam moths and briar wolves, then on to Moonmere ---
  err = travel("to_gloamwood");
  if (err) return err;
  kr = d.killCount("gloam_moth", 4);
  if (state.dead && !kr.ok) return fail("died to gloam moths", { kr });
  if (!kr.ok) return fail("kill gloam moths", { kr });
  kr = d.killCount("briar_wolf", 3);
  if (state.dead && !kr.ok) return fail("died to briar wolves", { kr });
  if (!kr.ok) return fail("kill briar wolves", { kr });
  err = travel("to_moonmere");
  if (err) return err;
  talk = d.talkToNpc("grovekeeper_maelis");
  if (!talk.ok) return fail("turn in west_gloam", { talk });
  res = d.send({ type: "complete_quest", questId: "west_gloam" });
  if (!res.ok) return fail("complete west_gloam", { res });
  talk = d.talkToNpc("grovekeeper_maelis");
  if (!talk.ok) return fail("talk to Maelis for west_moonmere", { talk });
  res = d.send({ type: "accept_quest", questId: "west_moonmere" });
  if (!res.ok) return fail("accept west_moonmere", { res });

  // Restock in Silverglen before the Moonmere hunt.
  for (const id of ["to_gloamwood", "to_silverglen"]) {
    err = travel(id);
    if (err) return err;
  }
  if (!restock()) return fail("restock before Moonmere");
  for (const id of ["to_gloamwood", "to_moonmere"]) {
    err = travel(id);
    if (err) return err;
  }

  // --- Moonmere: moon wisps, mire treants and moonwell essence ---
  kr = d.killCount("moon_wisp", 3);
  if (state.dead && !kr.ok) return fail("died to moon wisps", { kr });
  if (!kr.ok) return fail("kill moon wisps", { kr });
  kr = d.killCount("mire_treant", 3);
  if (state.dead && !kr.ok) return fail("died to mire treants", { kr });
  if (!kr.ok) return fail("kill mire treants", { kr });
  if (countItem(state.player, "moonwell_essence") < 2) return fail("missing moonwell essence");
  talk = d.talkToNpc("grovekeeper_maelis");
  if (!talk.ok) return fail("turn in west_moonmere", { talk });
  res = d.send({ type: "complete_quest", questId: "west_moonmere" });
  if (!res.ok) return fail("complete west_moonmere", { res });
  talk = d.talkToNpc("grovekeeper_maelis");
  if (!talk.ok) return fail("talk to Maelis for west_sovereign", { talk });
  res = d.send({ type: "accept_quest", questId: "west_sovereign" });
  if (!res.ok) return fail("accept west_sovereign", { res });

  // --- Dreamspire: the Gloam Sovereign ---
  err = travel("to_dreamspire");
  if (err) return err;
  kr = d.killCount("gloam_sovereign", 1, { maxTicks: 70000 });
  if (state.dead && !kr.ok) return fail("died to the Gloam Sovereign", { kr });
  if (!kr.ok) return fail("kill the Gloam Sovereign", { kr });
  err = travel("to_moonmere");
  if (err) return err;
  talk = d.talkToNpc("grovekeeper_maelis");
  if (!talk.ok) return fail("turn in west_sovereign", { talk });
  res = d.send({ type: "complete_quest", questId: "west_sovereign" });
  if (!res.ok) return fail("complete west_sovereign", { res });

  const allTurnedIn = ["west_briar", "west_gloam", "west_moonmere", "west_sovereign"].every(
    (id) => state.quests[id]?.status === "turned_in"
  );
  return {
    ok: allTurnedIn && !state.dead,
    vocation,
    level: state.player.level,
    xp: state.player.xp,
    gold: state.player.gold,
    hp: state.player.hp,
    maxHp: getDerivedStats(registry, state.player).maxHp,
    state,
  };
}
