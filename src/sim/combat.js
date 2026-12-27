// Combat resolution: basic attacks, abilities, effects, death and loot.
// Uses the seeded RNG in state and pushes events to state.events.
import { manhattan } from "../world/areas.js";
import { countItem, removeItem, addItem, getDerivedStats, addGold } from "../player/character.js";
import { grantXp } from "../player/progression.js";
import { recordKill } from "../player/quests.js";
import { emit, emitError } from "./events.js";

export const TICK_MS = 100;

export function ticksForMs(ms) {
  return Math.max(0, Math.ceil((ms || 0) / TICK_MS));
}

function playerName(registry, player) {
  return registry.get("vocations", player.vocation)?.name || "Adventurer";
}

export function findEntity(state, entityId) {
  if (!entityId) return null;
  return (state.entities || []).find((e) => e.id === entityId) || null;
}

export function isAttackable(entity, registry) {
  if (!entity || !entity.alive) return false;
  const def = registry.get("creatures", entity.defId);
  return Boolean(def && def.disposition !== "friendly");
}

export function nearestAttackable(state, registry, maxRange = Infinity) {
  const px = state.playerPos.x;
  const py = state.playerPos.y;
  let best = null;
  let bestDist = Infinity;
  for (const e of state.entities) {
    if (!isAttackable(e, registry)) continue;
    const dist = manhattan(px, py, e.x, e.y);
    if (dist > maxRange) continue;
    if (dist < bestDist || (dist === bestDist && best && e.y < best.y) || (dist === bestDist && best && e.y === best.y && e.x < best.x)) {
      best = e;
      bestDist = dist;
    }
  }
  return best;
}

export function resolveTarget(state, registry, requestedId, maxRange = Infinity) {
  let entity = null;
  if (requestedId) {
    entity = findEntity(state, requestedId);
  } else if (state.targetId) {
    entity = findEntity(state, state.targetId);
  }
  if (entity && (!entity.alive || !isAttackable(entity, registry))) entity = null;
  if (!entity) {
    entity = nearestAttackable(state, registry, Infinity);
  }
  if (!entity) return { error: "no_target" };
  const def = registry.get("creatures", entity.defId);
  if (def.disposition === "friendly") return { error: "friendly" };
  const dist = manhattan(state.playerPos.x, state.playerPos.y, entity.x, entity.y);
  if (dist > maxRange) return { entity, dist, outOfRange: true };
  return { entity, dist, outOfRange: false };
}

export function applyDamage(state, registry, opts) {
  const { raw, sourceId, sourceName, abilityName, targetEntity, targetPlayer } = opts;
  if (targetEntity) {
    const def = registry.get("creatures", targetEntity.defId);
    const final = Math.max(1, raw - Math.floor((def.defense || 0) / 2));
    targetEntity.hp = Math.max(0, targetEntity.hp - final);
    if (def.disposition !== "friendly") targetEntity.engaged = true;
    emit(state, {
      type: "damage",
      targetId: targetEntity.id,
      targetName: def.name,
      amount: final,
      raw,
      hpAfter: targetEntity.hp,
      maxHp: def.maxHp,
      sourceId,
      sourceName,
      abilityName,
    });
    if (targetEntity.hp <= 0) {
      handleCreatureDeath(state, registry, targetEntity, { byPlayer: sourceId === "player", abilityName });
    }
    return final;
  }
  if (targetPlayer) {
    const player = state.player;
    const stats = getDerivedStats(registry, player);
    const final = Math.max(1, raw - Math.floor(stats.defense / 2));
    player.hp = Math.max(0, player.hp - final);
    emit(state, {
      type: "damage",
      targetId: "player",
      targetName: playerName(registry, player),
      amount: final,
      raw,
      hpAfter: player.hp,
      maxHp: stats.maxHp,
      sourceId,
      sourceName,
      abilityName,
    });
    if (player.hp <= 0 && !state.dead) {
      state.dead = true;
      state.moveIntent = null;
      const area = registry.get("areas", state.areaId);
      emit(state, {
        type: "player_died",
        areaId: state.areaId,
        areaName: area?.name || state.areaId,
        x: state.playerPos.x,
        y: state.playerPos.y,
        sourceId,
        sourceName,
      });
    }
    return final;
  }
  return 0;
}

export function applyPlayerEffects(state, registry, player, sourceId, sourceName, abilityName, effects, eventsSink) {
  let anyApplied = false;
  for (const effectId of effects) {
    const effect = registry.get("effects", effectId);
    if (!effect) continue;
    const level = player.level || 1;
    if (effect.kind === "heal") {
      const requested = (effect.amount || 0) + (effect.perLevel || 0) * (level - 1);
      const stats = getDerivedStats(registry, player);
      const before = player.hp;
      player.hp = Math.min(stats.maxHp, player.hp + requested);
      const healed = player.hp - before;
      if (healed > 0) anyApplied = true;
      emit(state, {
        type: "heal",
        resource: "hp",
        targetId: "player",
        targetName: playerName(registry, player),
        amount: healed,
        requested,
        hpAfter: player.hp,
        maxHp: stats.maxHp,
        sourceId,
        sourceName,
        abilityName,
      });
    } else if (effect.kind === "restore_mp") {
      const requested = (effect.amount || 0) + (effect.perLevel || 0) * (level - 1);
      const stats = getDerivedStats(registry, player);
      const before = player.mp;
      player.mp = Math.min(stats.maxMp, player.mp + requested);
      const restored = player.mp - before;
      if (restored > 0) anyApplied = true;
      emit(state, {
        type: "heal",
        resource: "mp",
        targetId: "player",
        targetName: playerName(registry, player),
        amount: restored,
        requested,
        mpAfter: player.mp,
        maxMp: stats.maxMp,
        sourceId,
        sourceName,
        abilityName,
      });
    } else if (effect.kind === "grant_item") {
      const item = registry.get("items", effect.itemId);
      const res = addItem(registry, player, effect.itemId, effect.quantity || 1);
      if (res.ok) {
        anyApplied = true;
        emit(state, { type: "item_gained", itemId: effect.itemId, name: item?.name || effect.itemId, quantity: effect.quantity || 1, sourceId, sourceName });
      } else if (res.error === "backpack_full") {
        emitError(state, "backpack_full", "Backpack is full — an item could not be carried.");
      }
    } else if (effect.kind === "add_gold") {
      const gained = addGold(player, effect.amount || 0);
      if (gained > 0) anyApplied = true;
      emit(state, { type: "item_gained", gold: gained, sourceId, sourceName });
    } else if (effect.kind === "set_flag") {
      state.flags[effect.flag] = effect.value === undefined ? true : effect.value;
      anyApplied = true;
    }
  }
  return anyApplied;
}

function effectDamageRaw(state, effect, level) {
  return state.rng.int(effect.min, effect.max) + (effect.perLevel || 0) * (level - 1);
}

export function applyPlayerAbilityEffects(state, registry, ability, targetEntity) {
  const player = state.player;
  const level = player.level || 1;
  const sourceId = "player";
  const sourceName = playerName(registry, player);
  for (const effectId of ability.effects) {
    const effect = registry.get("effects", effectId);
    if (!effect) continue;
    if (effect.kind === "damage") {
      if (!targetEntity) continue;
      const raw = effectDamageRaw(state, effect, level);
      applyDamage(state, registry, {
        raw,
        sourceId,
        sourceName,
        abilityName: ability.name,
        targetEntity,
      });
    } else {
      applyPlayerEffects(state, registry, player, sourceId, sourceName, ability.name, [effectId], null);
    }
  }
}

export function applyCreatureAbilityEffects(state, registry, entity, def, ability) {
  for (const effectId of ability.effects) {
    const effect = registry.get("effects", effectId);
    if (!effect) continue;
    if (effect.kind === "damage") {
      const raw = effectDamageRaw(state, effect, def.level || 1);
      applyDamage(state, registry, {
        raw,
        sourceId: entity.id,
        sourceName: def.name,
        abilityName: ability.name,
        targetPlayer: true,
      });
    } else if (effect.kind === "heal") {
      const amount = (effect.amount || 0) + (effect.perLevel || 0) * ((def.level || 1) - 1);
      const before = entity.hp;
      entity.hp = Math.min(def.maxHp, entity.hp + amount);
      emit(state, { type: "heal", targetId: entity.id, targetName: def.name, amount: entity.hp - before, hpAfter: entity.hp, maxHp: def.maxHp, sourceName: def.name, abilityName: ability.name });
    }
  }
}

export function useBasicAttack(state, registry, requestedTargetId) {
  if (state.dead) {
    emitError(state, "blocked", "You are defeated — wake at the temple first.");
    return { ok: false };
  }
  const player = state.player;
  const stats = getDerivedStats(registry, player);
  const weapon = stats.weapon;
  const readyAt = state.cooldowns.basicReadyTick || 0;
  if (state.tick < readyAt) {
    emitError(state, "on_cooldown", `${stats.basicAttackName} is not ready yet.`, { readyInTicks: readyAt - state.tick });
    return { ok: false };
  }
  const resolved = resolveTarget(state, registry, requestedTargetId, weapon.rangeTiles);
  if (resolved.error === "no_target") {
    emitError(state, "no_target", "No enemy in sight.");
    return { ok: false };
  }
  if (resolved.error === "friendly") {
    emitError(state, "blocked", "You cannot attack a friendly creature.");
    return { ok: false };
  }
  const entity = resolved.entity;
  state.targetId = entity.id;
  const def = registry.get("creatures", entity.defId);
  const sourceName = playerName(registry, player);
  const dist = resolved.dist;

  // Ranged weapon with ammo: verify ammunition. Fall back to a weak melee strike if out.
  let raw;
  let abilityName = stats.basicAttackName;
  let damageable = true;
  if (weapon.ammoId) {
    const needed = weapon.ammoPerShot || 1;
    const ammo = countItem(player, weapon.ammoId);
    const ammoItem = registry.get("items", weapon.ammoId);
    if (ammo < needed) {
      if (dist <= 1) {
        emitError(state, "out_of_ammo", `Out of ${ammoItem?.name || "ammo"}! You strike with the ${stats.weaponItem?.name || "weapon"} instead.`);
        abilityName = "Improvised Strike";
        raw = state.rng.int(1, 2);
      } else {
        emitError(state, "out_of_ammo", `Out of ${ammoItem?.name || "ammo"}! Move next to the enemy to strike with your ${stats.weaponItem?.name || "weapon"}.`);
        return { ok: false };
      }
    } else if (dist > weapon.rangeTiles) {
      emitError(state, "out_of_range", `${def.name} is out of range — move closer.`, {
        targetId: entity.id,
        distance: dist,
        range: weapon.rangeTiles,
      });
      return { ok: false };
    } else {
      removeItem(player, weapon.ammoId, needed);
      raw = state.rng.int(weapon.minDamage, weapon.maxDamage) + Math.floor(((player.level || 1) - 1) * 0.5);
    }
  } else {
    if (dist > weapon.rangeTiles) {
      emitError(state, "out_of_range", `${def.name} is out of range — move closer.`, {
        targetId: entity.id,
        distance: dist,
        range: weapon.rangeTiles,
      });
      return { ok: false };
    }
    raw = state.rng.int(weapon.minDamage, weapon.maxDamage) + Math.floor(((player.level || 1) - 1) * 0.5);
  }
  if (!damageable) return { ok: false };
  state.cooldowns.basicReadyTick = state.tick + ticksForMs(weapon.cooldownMs || 1000);
  applyDamage(state, registry, { raw, sourceId: "player", sourceName, abilityName, targetEntity: entity });
  return { ok: true };
}

export function useAbility(state, registry, abilityId, requestedTargetId) {
  if (state.dead) {
    emitError(state, "blocked", "You are defeated — wake at the temple first.");
    return { ok: false };
  }
  const player = state.player;
  const vdef = registry.get("vocations", player.vocation);
  if (!vdef.abilities.includes(abilityId)) {
    emitError(state, "blocked", "You do not know that ability.");
    return { ok: false };
  }
  const ability = registry.get("abilities", abilityId);
  if (!ability) {
    emitError(state, "blocked", "Unknown ability.");
    return { ok: false };
  }
  const unlockLevel = ability.unlockLevel || 1;
  if ((player.level || 1) < unlockLevel) {
    emitError(state, "blocked", `${ability.name} unlocks at level ${unlockLevel}.`, { abilityId });
    return { ok: false };
  }
  const readyAt = state.cooldowns.abilities[abilityId] || 0;
  if (state.tick < readyAt) {
    emitError(state, "on_cooldown", `${ability.name} is not ready yet.`, { abilityId, readyInTicks: readyAt - state.tick });
    return { ok: false };
  }
  if (player.mp < (ability.manaCost || 0)) {
    emitError(state, "not_enough_mana", `Not enough mana for ${ability.name}.`, { abilityId, mana: player.mp, cost: ability.manaCost });
    return { ok: false };
  }
  if (ability.ammoItemId) {
    const cost = ability.ammoCost || 1;
    if (countItem(player, ability.ammoItemId) < cost) {
      const ammoItem = registry.get("items", ability.ammoItemId);
      emitError(state, "out_of_ammo", `Out of ${ammoItem?.name || "ammo"} for ${ability.name}.`, { abilityId });
      return { ok: false };
    }
  }
  const sourceName = playerName(registry, player);
  if (ability.target === "self") {
    // Reject entirely if the ability would do nothing (e.g., heal at full health).
    const level = player.level || 1;
    const stats = getDerivedStats(registry, player);
    let wouldApply = false;
    for (const effectId of ability.effects) {
      const effect = registry.get("effects", effectId);
      if (!effect) continue;
      if (effect.kind === "heal") {
        const amt = (effect.amount || 0) + (effect.perLevel || 0) * (level - 1);
        if (player.hp < stats.maxHp && amt > 0) wouldApply = true;
      } else if (effect.kind === "restore_mp") {
        const amt = (effect.amount || 0) + (effect.perLevel || 0) * (level - 1);
        if (player.mp < stats.maxMp && amt > 0) wouldApply = true;
      } else {
        wouldApply = true;
      }
    }
    if (!wouldApply) {
      emitError(state, "cannot_use", "You are already at full strength.", { abilityId });
      return { ok: false };
    }
    player.mp -= ability.manaCost || 0;
    state.cooldowns.abilities[abilityId] = state.tick + ticksForMs(ability.cooldownMs);
    applyPlayerAbilityEffects(state, registry, ability, null);
    return { ok: true };
  }
  if (ability.hitAllInRange) {
    const px = state.playerPos.x;
    const py = state.playerPos.y;
    const inRange = state.entities
      .filter((e) => e.alive && isAttackable(e, registry) && manhattan(px, py, e.x, e.y) <= ability.rangeTiles)
      .sort((a, b) => manhattan(px, py, a.x, a.y) - manhattan(px, py, b.x, b.y) || a.y - b.y || a.x - b.x || a.id.localeCompare(b.id));
    if (inRange.length === 0) {
      const nearest = resolveTarget(state, registry, requestedTargetId, ability.rangeTiles);
      if (nearest.error === "no_target") {
        emitError(state, "no_target", "No enemy in sight.");
      } else if (nearest.outOfRange) {
        const def = registry.get("creatures", nearest.entity.defId);
        emitError(state, "out_of_range", `${def.name} is out of range for ${ability.name} — move closer.`, {
          abilityId,
          targetId: nearest.entity.id,
          distance: nearest.dist,
          range: ability.rangeTiles,
        });
      } else {
        emitError(state, "no_target", "No enemy in range.");
      }
      return { ok: false };
    }
    player.mp -= ability.manaCost || 0;
    if (ability.ammoItemId) removeItem(player, ability.ammoItemId, ability.ammoCost || 1);
    state.cooldowns.abilities[abilityId] = state.tick + ticksForMs(ability.cooldownMs);
    state.targetId = inRange[0].id;
    for (const entity of inRange) {
      applyPlayerAbilityEffects(state, registry, ability, entity);
    }
    return { ok: true };
  }
  const resolved = resolveTarget(state, registry, requestedTargetId, ability.rangeTiles);
  if (resolved.error === "no_target") {
    emitError(state, "no_target", "No enemy in sight.");
    return { ok: false };
  }
  if (resolved.error === "friendly") {
    emitError(state, "blocked", "You cannot attack a friendly creature.");
    return { ok: false };
  }
  if (resolved.outOfRange) {
    const def = registry.get("creatures", resolved.entity.defId);
    emitError(state, "out_of_range", `${def.name} is out of range for ${ability.name} — move closer.`, {
      abilityId,
      targetId: resolved.entity.id,
      distance: resolved.dist,
      range: ability.rangeTiles,
    });
    return { ok: false };
  }
  state.targetId = resolved.entity.id;
  player.mp -= ability.manaCost || 0;
  if (ability.ammoItemId) removeItem(player, ability.ammoItemId, ability.ammoCost || 1);
  state.cooldowns.abilities[abilityId] = state.tick + ticksForMs(ability.cooldownMs);
  applyPlayerAbilityEffects(state, registry, ability, resolved.entity);
  return { ok: true };
}

export function rollLoot(state, registry, lootTableId) {
  const table = registry.get("lootTables", lootTableId);
  if (!table) return { gold: 0, items: [] };
  let gold = 0;
  if (table.gold) gold = state.rng.int(table.gold.min, table.gold.max);
  const items = [];
  for (const entry of table.entries || []) {
    if (!state.rng.chance(entry.chance)) continue;
    const quantity = state.rng.int(entry.min, entry.max);
    const item = registry.get("items", entry.itemId);
    items.push({ itemId: entry.itemId, name: item?.name || entry.itemId, quantity });
  }
  return { gold, items };
}

export function grantLoot(state, registry, player, loot) {
  const gained = { gold: 0, items: [], lost: [] };
  if (loot.gold > 0) {
    gained.gold = addGold(player, loot.gold);
  }
  for (const item of loot.items) {
    const res = addItem(registry, player, item.itemId, item.quantity);
    if (res.ok) gained.items.push({ ...item });
    else {
      gained.lost.push({ ...item });
      emitError(state, "backpack_full", `Backpack is full — ${item.name} x${item.quantity} was left behind.`, { itemId: item.itemId, quantity: item.quantity });
    }
  }
  return gained;
}

export function handleCreatureDeath(state, registry, entity, opts = {}) {
  if (!entity.alive) return;
  const def = registry.get("creatures", entity.defId);
  const byPlayer = Boolean(opts.byPlayer);
  entity.alive = false;
  entity.hp = 0;
  entity.engaged = false;
  entity.pendingCast = null;
  // Quest kill credit is computed before deciding whether a unique spawn stays dead.
  // A unique creature killed before its quest is accepted must remain obtainable.
  const questEvents = byPlayer && def ? recordKill(state, registry, def.id) : [];
  const credited = questEvents.length > 0;
  if (entity.unique && byPlayer && credited) {
    state.flags[`spawn:${state.areaId}:${entity.spawnId}`] = true;
    entity.respawnAtTick = null;
  } else {
    entity.respawnAtTick = state.tick + (entity.respawnTicks || 300);
  }
  if (state.targetId === entity.id) state.targetId = null;
  if (!def) return;
  emit(state, {
    type: "entity_died",
    entityId: entity.id,
    defId: entity.defId,
    name: def.name,
    level: def.level,
    xp: byPlayer ? def.xp || 0 : 0,
    byPlayer,
    areaId: state.areaId,
    abilityName: opts.abilityName || null,
  });
  if (!byPlayer) return;
  for (const ev of questEvents) emit(state, ev);
  // Experience and level-ups.
  const xpEvents = grantXp(registry, state.player, def.xp || 0);
  for (const ev of xpEvents) emit(state, ev);
  // Loot.
  if (def.lootTable) {
    const rolled = rollLoot(state, registry, def.lootTable);
    const gained = grantLoot(state, registry, state.player, rolled);
    if (gained.gold > 0 || gained.items.length > 0 || gained.lost.length > 0) {
      emit(state, {
        type: "loot",
        sourceId: entity.id,
        sourceName: def.name,
        gold: gained.gold,
        items: gained.items,
        lost: gained.lost,
      });
    }
  }
}
