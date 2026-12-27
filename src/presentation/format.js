// Translate simulation events into human-readable event-log lines.
const ERROR_TYPES = new Set([
  "out_of_range",
  "out_of_ammo",
  "on_cooldown",
  "not_enough_mana",
  "no_target",
  "backpack_full",
  "not_enough_gold",
  "cannot_use",
  "blocked",
]);

function itemsText(items) {
  return (items || [])
    .map((it) => `${it.name || it.itemId}${it.quantity > 1 ? ` x${it.quantity}` : ""}`)
    .join(", ");
}

function lootSummary(gold, items) {
  const parts = [];
  if (gold > 0) parts.push(`${gold} gold`);
  if (items && items.length > 0) parts.push(itemsText(items));
  return parts.join(", ");
}

export function formatEvent(ev, ctx = {}) {
  const lines = [];
  const push = (text, kind = "info") => {
    if (text) lines.push({ text, kind });
  };
  switch (ev.type) {
    case "area_changed": {
      if (ev.initial) break;
      push(`Entered ${ev.name} — ${ev.dangerLabel}.`, "info");
      break;
    }
    case "transition_blocked":
      push(ev.text || "The way is blocked.", "warn");
      break;
    case "damage": {
      if (ev.targetId === "player") {
        push(`${ev.sourceName}'s ${ev.abilityName} hits you for ${ev.amount}. (${ev.hpAfter}/${ev.maxHp} HP)`, "player-hit");
      } else if (ev.sourceId === "player") {
        push(`Your ${ev.abilityName} hits ${ev.targetName} for ${ev.amount}. (${ev.hpAfter}/${ev.maxHp} HP)`, "damage");
      } else {
        push(`${ev.sourceName}'s ${ev.abilityName} hits ${ev.targetName} for ${ev.amount}.`, "info");
      }
      break;
    }
    case "heal": {
      if (ev.resource === "mp") {
        push(`You restore ${ev.amount} MP. (${ev.mpAfter}/${ev.maxMp} MP)`, "heal");
      } else {
        push(`You restore ${ev.amount} HP. (${ev.hpAfter}/${ev.maxHp} HP)`, "heal");
      }
      break;
    }
    case "entity_died":
      push(`${ev.name} falls.`, "good");
      break;
    case "xp_gained":
      if (ev.amount > 0) push(`+${ev.amount} XP.`, "info");
      break;
    case "level_up":
      push(`Level up! You are now level ${ev.level}.`, "level");
      break;
    case "loot": {
      const summary = lootSummary(ev.gold, ev.items);
      if (summary) push(`Loot from ${ev.sourceName}: ${summary}.`, "loot");
      if (ev.lost && ev.lost.length > 0) push(`Left behind (backpack full): ${itemsText(ev.lost)}.`, "warn");
      break;
    }
    case "item_gained":
      if (ev.gold > 0) push(`Received ${ev.gold} gold.`, "loot");
      else if (ev.itemId) push(`Received ${ev.name || ev.itemId} x${ev.quantity || 1}.`, "loot");
      break;
    case "item_used": {
      let detail = "";
      if (ev.healedHp > 0) detail += ` +${ev.healedHp} HP`;
      if (ev.restoredMp > 0) detail += ` +${ev.restoredMp} MP`;
      push(`Used ${ev.name || ev.itemId}.${detail}`, ev.healedHp > 0 || ev.restoredMp > 0 ? "heal" : "info");
      break;
    }
    case "item_equipped":
      push(`Equipped ${ev.name}.`, "good");
      break;
    case "item_unequipped":
      push(`Unequipped ${ev.name}.`, "info");
      break;
    case "item_bought":
      push(`Bought ${ev.name} x${ev.quantity} for ${ev.total} gold.`, "loot");
      break;
    case "item_sold":
      push(`Sold ${ev.name} x${ev.quantity} for ${ev.total} gold.`, "loot");
      break;
    case "quest_accepted":
      push(`Quest accepted: ${ev.name}.`, "quest");
      if (ev.summary) push(ev.summary, "quest");
      break;
    case "quest_progress":
      push(`${ev.label} (${ev.progress}/${ev.count})`, ev.done ? "good" : "quest");
      break;
    case "quest_completed": {
      push(`Quest complete: ${ev.name}!`, "quest");
      const summary = lootSummary(ev.rewards?.gold || 0, ev.rewards?.items || []);
      const xp = ev.rewards?.xp ? `${ev.rewards.xp} XP` : "";
      const parts = [xp, summary].filter(Boolean).join(", ");
      if (parts) push(`Quest rewards: ${parts}.`, "loot");
      break;
    }
    case "chest_opened": {
      const summary = lootSummary(ev.gold, ev.items);
      push(`${ev.name}: ${summary || "empty"}.`, "loot");
      if (ev.lost && ev.lost.length > 0) push(`Left behind (backpack full): ${itemsText(ev.lost)}.`, "warn");
      break;
    }
    case "temple_healed":
      push(`${ev.name} restores you fully. (+${ev.healedHp} HP, +${ev.healedMp} MP)`, "heal");
      break;
    case "player_died":
      push(`You have fallen in ${ev.areaName}. The Dawn will call you back.`, "player-hit");
      break;
    case "respawned":
      push(`You wake at the Temple of ${ev.areaName}, healed and whole.`, "good");
      break;
    case "interaction":
    case "sign_read":
      break;
    case "message":
      push(ev.message || ev.text || "…", "warn");
      break;
    case "telegraph":
      push(`${ev.name} winds up ${ev.abilityName}!`, "warn");
      break;
    case "attack_evaded":
      push(ev.message || `${ev.name}'s ${ev.abilityName} misses.`, "info");
      break;
    case "boss_enraged":
      push(ev.message || `${ev.name} is enraged!`, "player-hit");
      break;
    default:
      if (ERROR_TYPES.has(ev.type)) {
        push(ev.message || ev.type.replace(/_/g, " "), "warn");
      } else if (ev.message) {
        push(ev.message, "warn");
      }
      break;
  }
  return lines;
}
