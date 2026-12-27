// Core game state, fixed-tick simulation, and command dispatch.
// Pure module: no DOM/browser globals. Presentation feeds commands and drains events.
import {
  getAreaDef,
  isWalkableTile,
  isBlockedByPlacement,
  getTransitionAt,
  getNpcPlacementAt,
  getObjectAt,
  findNpcPlacement,
  createAreaRuntime,
  entityAt,
  manhattan,
} from "../world/areas.js";
import { createRng } from "./rng.js";
import {
  createCharacter,
  getDerivedStats,
  useConsumable,
  equipItem,
  unequipItem,
} from "../player/character.js";
import { buyItem, sellItem } from "../player/economy.js";
import { syncObjectives, acceptQuest, completeQuest, getQuestDef } from "../player/quests.js";
import { emit, emitError, drainEvents } from "./events.js";
import {
  TICK_MS,
  useBasicAttack,
  useAbility,
  isAttackable,
  findEntity,
  applyPlayerEffects,
} from "./combat.js";
import { tickCreatures } from "./ai.js";
import { interact } from "./interactions.js";

export { TICK_MS, drainEvents };

function pushEvents(state, events) {
  for (const ev of events || []) emit(state, ev);
}

function syncAfter(state, registry) {
  pushEvents(state, syncObjectives(state, registry, state.player));
}

function facingFor(dx, dy) {
  if (dx > 0) return "east";
  if (dx < 0) return "west";
  if (dy > 0) return "south";
  if (dy < 0) return "north";
  return "south";
}

export function createGame(registry, { seed = 1, vocation = "fighter", name = null } = {}) {
  const prog = registry.sections.progression || {};
  const fallbackArea = registry.all("areas")[0];
  const areaDef = registry.get("areas", prog.deathRespawnArea) || fallbackArea;
  if (!areaDef) throw new Error("Content pack has no areas");
  const spawn = areaDef.spawn;
  const player = createCharacter(registry, vocation);
  if (name) player.name = name;
  const numericSeed = (Number(seed) >>> 0) || 1;
  const state = {
    version: 1,
    seed: numericSeed,
    tick: 0,
    rng: createRng(numericSeed),
    areaId: areaDef.id,
    playerPos: { x: spawn.x, y: spawn.y },
    facing: "south",
    moveIntent: null,
    nextMoveTick: 1,
    player,
    entities: createAreaRuntime(registry, areaDef.id, {}, { seed: numericSeed, tick: 0, avoid: [spawn] }),
    flags: {},
    quests: {},
    targetId: null,
    cooldowns: { basicReadyTick: 0, abilities: {} },
    dead: false,
    events: [],
    blockedMsgUntilTick: 0,
  };
  emit(state, {
    type: "area_changed",
    areaId: areaDef.id,
    name: areaDef.name,
    safe: areaDef.safe,
    dangerLabel: areaDef.dangerLabel,
    x: spawn.x,
    y: spawn.y,
    initial: true,
  });
  syncAfter(state, registry);
  return state;
}

function enterArea(state, registry, areaId, x, y, meta = {}) {
  const area = getAreaDef(registry, areaId);
  if (!area) {
    emitError(state, "blocked", "That way leads nowhere.");
    return false;
  }
  let tx = x;
  let ty = y;
  if (!isWalkableTile(registry, areaId, tx, ty) || isBlockedByPlacement(registry, areaId, tx, ty)) {
    tx = area.spawn.x;
    ty = area.spawn.y;
  }
  state.areaId = areaId;
  state.playerPos = { x: tx, y: ty };
  state.moveIntent = null;
  state.targetId = null;
  state.nextMoveTick = state.tick + 1;
  state.entities = createAreaRuntime(registry, areaId, state.flags, {
    seed: state.seed,
    tick: state.tick,
    avoid: [{ x: tx, y: ty }],
  });
  emit(state, {
    type: "area_changed",
    areaId,
    name: area.name,
    safe: area.safe,
    dangerLabel: area.dangerLabel,
    x: tx,
    y: ty,
    via: meta.via || null,
    label: meta.label || null,
  });
  syncAfter(state, registry);
  return true;
}

function tryMovePlayer(state, registry, dx, dy) {
  const areaId = state.areaId;
  const nx = state.playerPos.x + dx;
  const ny = state.playerPos.y + dy;
  if (!isWalkableTile(registry, areaId, nx, ny)) return false;
  const npcPlacement = getNpcPlacementAt(registry, areaId, nx, ny);
  const object = getObjectAt(registry, areaId, nx, ny);
  const creature = entityAt(state.entities, nx, ny);
  if (npcPlacement || object || creature) {
    state.facing = facingFor(dx, dy);
    if (creature && isAttackable(creature, registry)) {
      // Bumping an attackable creature focuses it and performs a default attack when ready.
      state.targetId = creature.id;
      if ((state.cooldowns.basicReadyTick || 0) <= state.tick) {
        useBasicAttack(state, registry, creature.id);
      }
      return false;
    }
    // Bumping an NPC, sign/chest or friendly creature interacts with it automatically.
    const targetId = npcPlacement ? npcPlacement.npcId : object ? object.id : creature.id;
    interact(state, registry, targetId);
    state.moveIntent = null;
    return false;
  }
  if (isBlockedByPlacement(registry, areaId, nx, ny)) return false;
  const transition = getTransitionAt(registry, areaId, nx, ny);
  if (transition) {
    const blockedByFlag = transition.requiresFlag && !state.flags[transition.requiresFlag];
    if (transition.blocked === true || blockedByFlag) {
      if (state.tick >= (state.blockedMsgUntilTick || 0)) {
        state.blockedMsgUntilTick = state.tick + 10;
        const area = getAreaDef(registry, areaId);
        emit(state, {
          type: "transition_blocked",
          areaId,
          transitionId: transition.id,
          label: transition.label,
          areaName: area?.name || areaId,
          text: transition.blockedText || (blockedByFlag ? "The way is not yet open." : "That way is blocked."),
        });
      }
      return false;
    }
    state.facing = facingFor(dx, dy);
    const ok = enterArea(state, registry, transition.target.area, transition.target.x, transition.target.y, {
      via: transition.id,
      label: transition.label,
    });
    return ok;
  }
  state.playerPos = { x: nx, y: ny };
  state.facing = facingFor(dx, dy);
  syncAfter(state, registry);
  return true;
}

export function tickGame(state, registry) {
  state.tick += 1;
  if (!state.dead) {
    const interval = Math.max(1, registry.sections.progression?.moveIntervalTicks ?? 2);
    if (state.moveIntent && state.tick >= (state.nextMoveTick || 0)) {
      const { dx, dy } = state.moveIntent;
      // Only one axis at a time; x takes precedence if both are set.
      const stepX = dx !== 0 ? Math.sign(dx) : 0;
      const stepY = stepX === 0 && dy !== 0 ? Math.sign(dy) : 0;
      if (stepX !== 0 || stepY !== 0) {
        const moved = tryMovePlayer(state, registry, stepX, stepY);
        state.nextMoveTick = state.tick + (moved ? interval : 1);
      }
    }
    tickCreatures(state, registry);
    syncAfter(state, registry);
  }
  if (state.targetId) {
    const target = findEntity(state, state.targetId);
    if (!target || !target.alive) state.targetId = null;
  }
  return state;
}

function requireAdjacentNpc(state, registry, npcId) {
  const placement = findNpcPlacement(registry, state.areaId, npcId);
  if (!placement) return { ok: false, error: "not_near", message: "That person is not here." };
  const dist = manhattan(state.playerPos.x, state.playerPos.y, placement.x, placement.y);
  if (dist > 1) return { ok: false, error: "not_near", message: "Move next to them first." };
  const npc = registry.get("npcs", npcId);
  if (!npc) return { ok: false, error: "not_near", message: "That person is not here." };
  return { ok: true, npc, placement };
}

function requireAdjacentShop(state, registry, shopId) {
  const shop = registry.get("shops", shopId);
  if (!shop) return { ok: false, error: "unknown_shop", message: "That shop is not here." };
  const area = getAreaDef(registry, state.areaId);
  for (const placement of area?.npcs || []) {
    const npc = registry.get("npcs", placement.npcId);
    if (!npc || npc.shopId !== shopId) continue;
    if (manhattan(state.playerPos.x, state.playerPos.y, placement.x, placement.y) <= 1) {
      return { ok: true, shop, npc };
    }
  }
  return { ok: false, error: "not_near_shop", message: `Move next to the ${shop.name} keeper to trade.` };
}

function cycleTarget(state, registry) {
  const px = state.playerPos.x;
  const py = state.playerPos.y;
  const candidates = state.entities
    .filter((e) => isAttackable(e, registry))
    .map((e) => ({ e, dist: manhattan(px, py, e.x, e.y) }))
    .sort((a, b) => a.dist - b.dist || a.e.y - b.e.y || a.e.x - b.e.x || a.e.id.localeCompare(b.e.id));
  if (candidates.length === 0) {
    emitError(state, "no_target", "No enemies in sight.");
    return { ok: false, error: "no_target" };
  }
  const index = candidates.findIndex((c) => c.e.id === state.targetId);
  const next = candidates[(index + 1) % candidates.length];
  state.targetId = next.e.id;
  return { ok: true, targetId: state.targetId };
}

function respawnAtTemple(state, registry) {
  const prog = registry.sections.progression || {};
  const area = registry.get("areas", prog.deathRespawnArea) || registry.all("areas")[0];
  if (!area) return { ok: false };
  const pos = area.respawn || area.spawn;
  state.dead = false;
  state.cooldowns = { basicReadyTick: 0, abilities: {} };
  state.targetId = null;
  state.moveIntent = null;
  state.blockedMsgUntilTick = 0;
  const stats = getDerivedStats(registry, state.player);
  state.player.hp = stats.maxHp;
  state.player.mp = stats.maxMp;
  const healedHp = stats.maxHp;
  const healedMp = stats.maxMp;
  emit(state, {
    type: "respawned",
    areaId: area.id,
    areaName: area.name,
    x: pos.x,
    y: pos.y,
    hp: state.player.hp,
    mp: state.player.mp,
  });
  enterArea(state, registry, area.id, pos.x, pos.y, { via: "respawn" });
  return { ok: true, healedHp, healedMp };
}

export function dispatchCommand(state, registry, command) {
  if (!command || typeof command.type !== "string") {
    emitError(state, "blocked", "Invalid command.");
    return { ok: false, error: "invalid_command" };
  }
  if (state.dead && command.type !== "respawn") {
    emitError(state, "blocked", "You are defeated — wake at the temple before acting.");
    return { ok: false, error: "defeated" };
  }

  switch (command.type) {
    case "set_move": {
      let dx = Math.sign(command.dx || 0);
      let dy = Math.sign(command.dy || 0);
      if (dx !== 0 && dy !== 0) dy = 0;
      state.moveIntent = dx !== 0 || dy !== 0 ? { dx, dy } : null;
      return { ok: true };
    }
    case "attack": {
      const res = useBasicAttack(state, registry, command.targetId);
      syncAfter(state, registry);
      return res;
    }
    case "ability": {
      const res = useAbility(state, registry, command.abilityId, command.targetId);
      syncAfter(state, registry);
      return res;
    }
    case "use_item": {
      const res = useConsumable(registry, state.player, command.itemId);
      if (!res.ok) {
        emitError(state, res.error, res.message, { itemId: command.itemId });
        return res;
      }
      emit(state, { type: "item_used", ...res });
      syncAfter(state, registry);
      return { ok: true };
    }
    case "equip": {
      const res = equipItem(registry, state.player, command.itemId);
      if (!res.ok) {
        emitError(state, res.error, res.message, { itemId: command.itemId });
        return res;
      }
      emit(state, {
        type: "item_equipped",
        slot: res.slot,
        itemId: res.itemId,
        name: res.item.name,
        previous: res.previous,
      });
      return { ok: true };
    }
    case "unequip": {
      const res = unequipItem(registry, state.player, command.slot);
      if (!res.ok) {
        emitError(state, res.error, res.message, { slot: command.slot });
        return res;
      }
      emit(state, {
        type: "item_unequipped",
        slot: res.slot,
        itemId: res.itemId,
        name: res.item?.name || res.itemId,
      });
      return { ok: true };
    }
    case "interact": {
      return interact(state, registry, command.targetId);
    }
    case "cycle_target": {
      return cycleTarget(state, registry);
    }
    case "select_target": {
      const entity = findEntity(state, command.entityId);
      if (!entity || !entity.alive) {
        emitError(state, "no_target", "Nothing to target there.");
        return { ok: false, error: "no_target" };
      }
      const def = registry.get("creatures", entity.defId);
      if (!def || def.disposition === "friendly") {
        emitError(state, "blocked", "You cannot target a friendly creature.");
        return { ok: false, error: "friendly" };
      }
      state.targetId = entity.id;
      return { ok: true, targetId: entity.id };
    }
    case "accept_quest": {
      const quest = getQuestDef(registry, command.questId);
      if (!quest) {
        emitError(state, "blocked", "Unknown quest.");
        return { ok: false, error: "unknown_quest" };
      }
      const near = requireAdjacentNpc(state, registry, quest.giverNpcId);
      if (!near.ok) {
        emitError(state, "blocked", `You must speak with ${registry.get("npcs", quest.giverNpcId)?.name || "the quest giver"} in person.`);
        return { ok: false, error: "not_near" };
      }
      const res = acceptQuest(state, registry, quest.id, state.player);
      if (!res.ok) {
        emitError(state, res.error, res.message, { questId: quest.id });
        return res;
      }
      pushEvents(state, res.events);
      return { ok: true };
    }
    case "complete_quest": {
      const quest = getQuestDef(registry, command.questId);
      if (!quest) {
        emitError(state, "blocked", "Unknown quest.");
        return { ok: false, error: "unknown_quest" };
      }
      const near = requireAdjacentNpc(state, registry, quest.turnInNpcId);
      if (!near.ok) {
        emitError(state, "blocked", `You must return to ${registry.get("npcs", quest.turnInNpcId)?.name || "the quest giver"} to turn this in.`);
        return { ok: false, error: "not_near" };
      }
      const res = completeQuest(state, registry, quest.id, state.player);
      if (!res.ok) {
        const type = res.error === "objectives_incomplete" ? "cannot_use" : res.error;
        emitError(state, type, res.message, { questId: quest.id });
        return res;
      }
      pushEvents(state, res.events);
      if (Array.isArray(quest.completionEffects) && quest.completionEffects.length > 0) {
        applyPlayerEffects(
          state,
          registry,
          state.player,
          "quest",
          quest.name,
          "Quest complete",
          quest.completionEffects,
          res.events
        );
      }
      syncAfter(state, registry);
      return { ok: true };
    }
    case "shop_buy": {
      const near = requireAdjacentShop(state, registry, command.shopId);
      if (!near.ok) {
        emitError(state, "blocked", near.message);
        return { ok: false, error: near.error };
      }
      const res = buyItem(registry, state.player, near.shop, command.itemId, command.quantity ?? 1);
      if (!res.ok) {
        emitError(state, res.error, res.message, { shopId: command.shopId, itemId: command.itemId });
        return res;
      }
      emit(state, {
        type: "item_bought",
        shopId: near.shop.id,
        shopName: near.shop.name,
        itemId: res.itemId,
        name: res.item.name,
        quantity: res.quantity,
        unitPrice: res.unitPrice,
        total: res.total,
        goldAfter: res.goldAfter,
      });
      syncAfter(state, registry);
      return { ok: true };
    }
    case "shop_sell": {
      const near = requireAdjacentShop(state, registry, command.shopId);
      if (!near.ok) {
        emitError(state, "blocked", near.message);
        return { ok: false, error: near.error };
      }
      const res = sellItem(registry, state.player, near.shop, command.itemId, command.quantity ?? 1);
      if (!res.ok) {
        emitError(state, res.error, res.message, { shopId: command.shopId, itemId: command.itemId });
        return res;
      }
      emit(state, {
        type: "item_sold",
        shopId: near.shop.id,
        shopName: near.shop.name,
        itemId: res.itemId,
        name: res.item.name,
        quantity: res.quantity,
        unitPrice: res.unitPrice,
        total: res.total,
        goldAfter: res.goldAfter,
      });
      syncAfter(state, registry);
      return { ok: true };
    }
    case "heal_at_temple": {
      const near = requireAdjacentNpc(state, registry, command.npcId);
      if (!near.ok) {
        emitError(state, "blocked", "Move next to the temple keeper to rest.");
        return { ok: false, error: "not_near" };
      }
      if (near.npc.role !== "temple") {
        emitError(state, "blocked", "That service is not offered here.");
        return { ok: false, error: "not_temple" };
      }
      const stats = getDerivedStats(registry, state.player);
      const beforeHp = state.player.hp;
      const beforeMp = state.player.mp;
      if (beforeHp >= stats.maxHp && beforeMp >= stats.maxMp) {
        emitError(state, "cannot_use", "You are already rested.");
        return { ok: false, error: "cannot_use" };
      }
      state.player.hp = stats.maxHp;
      state.player.mp = stats.maxMp;
      emit(state, {
        type: "temple_healed",
        npcId: near.npc.id,
        name: near.npc.name,
        healedHp: state.player.hp - beforeHp,
        healedMp: state.player.mp - beforeMp,
        hpAfter: state.player.hp,
        mpAfter: state.player.mp,
        cost: 0,
      });
      return { ok: true };
    }
    case "respawn": {
      if (!state.dead) {
        emitError(state, "blocked", "You are not defeated.");
        return { ok: false, error: "not_dead" };
      }
      return respawnAtTemple(state, registry);
    }
    default: {
      emitError(state, "blocked", `Unknown command "${command.type}".`);
      return { ok: false, error: "unknown_command" };
    }
  }
}

// Convenience helpers for tests and presentation.
export function advanceTicks(state, registry, count = 1) {
  for (let i = 0; i < count; i++) tickGame(state, registry);
  return state;
}

export function getAreaInfo(registry, areaId) {
  return getAreaDef(registry, areaId) || null;
}
