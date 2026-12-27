// Character creation, derived stats, inventory, equipment and consumables.
// Pure functions (DOM-free); mutate the passed character only on success.
import { EQUIP_SLOTS, EQUIP_TYPES } from "../content/schema.js";

const STACKABLE_TYPES = new Set(["consumable", "ammo", "treasure", "material"]);

export function createCharacter(registry, vocationId) {
  const vdef = registry.get("vocations", vocationId);
  if (!vdef) throw new Error(`Unknown vocation "${vocationId}"`);
  const character = {
    vocation: vocationId,
    level: 1,
    xp: 0,
    hp: 1,
    mp: 0,
    gold: vdef.startingGold || 0,
    equipment: { main_hand: null, off_hand: null, armor: null, relic: null },
    inventory: [],
  };
  for (const [slot, itemId] of Object.entries(vdef.startingEquipment || {})) {
    if (EQUIP_SLOTS.includes(slot) && itemId) character.equipment[slot] = itemId;
  }
  for (const entry of vdef.startingItems || []) {
    const res = addItem(registry, character, entry.itemId, entry.quantity || 1);
    if (!res.ok) throw new Error(`Starting item ${entry.itemId} could not be added: ${res.error}`);
  }
  const stats = getDerivedStats(registry, character);
  character.hp = stats.maxHp;
  character.mp = stats.maxMp;
  return character;
}

export function isStackable(item) {
  if (item.stackable === undefined) return STACKABLE_TYPES.has(item.type);
  return Boolean(item.stackable);
}

export function maxStackFor(item) {
  if (!isStackable(item)) return 1;
  return item.maxStack ?? 99;
}

export function backpackSlots(registry) {
  const prog = registry.sections.progression || {};
  return prog.backpackSlots ?? 24;
}

export function getDerivedStats(registry, character) {
  const vdef = registry.get("vocations", character.vocation);
  const level = character.level || 1;
  let maxHp = vdef.baseMaxHp + vdef.hpPerLevel * (level - 1);
  let maxMp = vdef.baseMaxMp + vdef.mpPerLevel * (level - 1);
  let defense = 0;
  let weaponItem = null;
  for (const slot of EQUIP_SLOTS) {
    const itemId = character.equipment?.[slot];
    if (!itemId) continue;
    const item = registry.get("items", itemId);
    if (!item) continue;
    if (item.stats) {
      defense += item.stats.defense || 0;
      maxHp += item.stats.maxHp || 0;
      maxMp += item.stats.maxMp || 0;
    }
    if (slot === "main_hand") weaponItem = item;
  }
  let weapon;
  let basicAttackName = vdef.basicAttackName;
  if (weaponItem && weaponItem.weapon) {
    weapon = {
      minDamage: weaponItem.weapon.minDamage,
      maxDamage: weaponItem.weapon.maxDamage,
      rangeTiles: weaponItem.weapon.rangeTiles,
      cooldownMs: weaponItem.weapon.cooldownMs ?? 1000,
      ammoId: weaponItem.weapon.ammoId ?? null,
      ammoPerShot: weaponItem.weapon.ammoPerShot ?? 1,
    };
  } else {
    weapon = { minDamage: 1, maxDamage: 2, rangeTiles: 1, cooldownMs: 1100, ammoId: null, ammoPerShot: 1 };
    basicAttackName = "Unarmed Strike";
  }
  return { maxHp, maxMp, defense, weapon, weaponItem, basicAttackName };
}

export function clampResources(registry, character) {
  const stats = getDerivedStats(registry, character);
  character.hp = Math.max(0, Math.min(character.hp, stats.maxHp));
  character.mp = Math.max(0, Math.min(character.mp, stats.maxMp));
  return stats;
}

export function countItem(character, itemId) {
  let total = 0;
  for (const entry of character.inventory) {
    if (entry.itemId === itemId) total += entry.quantity;
  }
  return total;
}

export function addItem(registry, character, itemId, quantity = 1) {
  const item = registry.get("items", itemId);
  if (!item) return { ok: false, error: "unknown_item", message: `Unknown item "${itemId}"` };
  if (!Number.isInteger(quantity) || quantity < 1) {
    return { ok: false, error: "invalid_quantity", message: "Quantity must be a positive integer." };
  }
  const max = maxStackFor(item);
  const slots = backpackSlots(registry);
  // Calculate needed new slots without mutating.
  const sim = character.inventory.map((e) => (e.itemId === itemId ? e.quantity : 0));
  let remaining = quantity;
  for (let i = 0; i < sim.length && remaining > 0; i++) {
    if (character.inventory[i].itemId !== itemId) continue;
    const space = max - sim[i];
    if (space > 0) {
      const put = Math.min(space, remaining);
      sim[i] += put;
      remaining -= put;
    }
  }
  let newSlots = 0;
  while (remaining > 0) {
    newSlots++;
    remaining -= Math.min(max, remaining);
  }
  if (character.inventory.length + newSlots > slots) {
    return { ok: false, error: "backpack_full", message: "Backpack is full." };
  }
  // Apply.
  remaining = quantity;
  for (const entry of character.inventory) {
    if (remaining <= 0) break;
    if (entry.itemId !== itemId) continue;
    const space = max - entry.quantity;
    if (space <= 0) continue;
    const put = Math.min(space, remaining);
    entry.quantity += put;
    remaining -= put;
  }
  while (remaining > 0) {
    const put = Math.min(max, remaining);
    character.inventory.push({ itemId, quantity: put });
    remaining -= put;
  }
  return { ok: true, itemId, quantity };
}

export function removeItem(character, itemId, quantity = 1) {
  if (!Number.isInteger(quantity) || quantity < 1) {
    return { ok: false, error: "invalid_quantity", message: "Quantity must be a positive integer." };
  }
  const available = countItem(character, itemId);
  if (available < quantity) {
    return { ok: false, error: "not_enough_items", message: "You do not have enough of that item." };
  }
  let remaining = quantity;
  for (let i = character.inventory.length - 1; i >= 0 && remaining > 0; i--) {
    const entry = character.inventory[i];
    if (entry.itemId !== itemId) continue;
    const take = Math.min(entry.quantity, remaining);
    entry.quantity -= take;
    remaining -= take;
    if (entry.quantity <= 0) character.inventory.splice(i, 1);
  }
  return { ok: true };
}

export function canEquip(character, item) {
  if (!EQUIP_TYPES.includes(item.type)) return { ok: false, error: "not_equippable" };
  if (!EQUIP_SLOTS.includes(item.slot)) return { ok: false, error: "not_equippable" };
  if (Array.isArray(item.vocations) && !item.vocations.includes(character.vocation)) {
    return { ok: false, error: "wrong_vocation" };
  }
  return { ok: true, slot: item.slot };
}

export function equipItem(registry, character, itemId) {
  const item = registry.get("items", itemId);
  if (!item) return { ok: false, error: "unknown_item", message: "Unknown item." };
  if (countItem(character, itemId) < 1) {
    return { ok: false, error: "not_in_backpack", message: "That item is not in your backpack." };
  }
  const check = canEquip(character, item);
  if (!check.ok) {
    const messages = {
      not_equippable: `${item.name} cannot be equipped.`,
      wrong_vocation: `${item.name} cannot be used by a ${character.vocation}.`,
    };
    return { ok: false, error: check.error, message: messages[check.error] || "Cannot equip that item." };
  }
  const slot = check.slot;
  const previous = character.equipment[slot] || null;
  removeItem(character, itemId, 1);
  character.equipment[slot] = itemId;
  if (previous) {
    const added = addItem(registry, character, previous, 1);
    if (!added.ok) {
      // Roll back for safety.
      character.equipment[slot] = previous;
      addItem(registry, character, itemId, 1);
      return added;
    }
  }
  clampResources(registry, character);
  return { ok: true, slot, itemId, previous, item };
}

export function unequipItem(registry, character, slot) {
  if (!EQUIP_SLOTS.includes(slot)) return { ok: false, error: "invalid_slot", message: "Unknown equipment slot." };
  const itemId = character.equipment[slot];
  if (!itemId) return { ok: false, error: "empty_slot", message: "Nothing is equipped in that slot." };
  const added = addItem(registry, character, itemId, 1);
  if (!added.ok) return added;
  character.equipment[slot] = null;
  clampResources(registry, character);
  return { ok: true, slot, itemId, item: registry.get("items", itemId) };
}

export function useConsumable(registry, character, itemId) {
  const item = registry.get("items", itemId);
  if (!item) return { ok: false, error: "unknown_item", message: "Unknown item." };
  if (countItem(character, itemId) < 1) {
    return { ok: false, error: "not_in_backpack", message: "That item is not in your backpack." };
  }
  if (item.type !== "consumable" || !item.consumable) {
    return { ok: false, error: "cannot_use", message: `${item.name} is not a consumable.` };
  }
  const stats = getDerivedStats(registry, character);
  const healHp = item.consumable.healHp || 0;
  const restoreMp = item.consumable.restoreMp || 0;
  const needHp = healHp > 0 && character.hp < stats.maxHp;
  const needMp = restoreMp > 0 && character.mp < stats.maxMp;
  if (!needHp && !needMp) {
    return { ok: false, error: "cannot_use", message: "You are already at full strength." };
  }
  removeItem(character, itemId, 1);
  const beforeHp = character.hp;
  const beforeMp = character.mp;
  if (healHp > 0) character.hp = Math.min(stats.maxHp, character.hp + healHp);
  if (restoreMp > 0) character.mp = Math.min(stats.maxMp, character.mp + restoreMp);
  return {
    ok: true,
    itemId,
    name: item.name,
    healedHp: character.hp - beforeHp,
    restoredMp: character.mp - beforeMp,
    hpAfter: character.hp,
    mpAfter: character.mp,
  };
}

const HEALTH_POTION_IDS = ["health_potion", "greater_health_potion", "superior_health_potion", "moonlit_health_potion"];
const MANA_POTION_IDS = ["mana_potion", "greater_mana_potion", "superior_mana_potion", "moonlit_mana_potion"];

export function potionIdsFor(kind) {
  return kind === "mana" ? MANA_POTION_IDS : HEALTH_POTION_IDS;
}

export function countPotions(character, kind) {
  return potionIdsFor(kind).reduce((total, itemId) => total + countItem(character, itemId), 0);
}

/** Lowest-tier potion currently carried (so hotkeys use basic doses before rare ones). */
export function selectPotionItem(character, kind) {
  const ids = potionIdsFor(kind);
  for (const itemId of ids) {
    if (countItem(character, itemId) > 0) return itemId;
  }
  return null;
}

export function addGold(character, amount) {
  const gain = Math.max(0, Math.floor(amount || 0));
  character.gold += gain;
  return gain;
}
