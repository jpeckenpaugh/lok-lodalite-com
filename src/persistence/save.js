// Versioned localStorage persistence. Pure helpers take an injected storage object.
import { createGame } from "../sim/game.js";
import { addItem, clampResources } from "../player/character.js";
import { EQUIP_SLOTS } from "../content/schema.js";
import { createAreaRuntime, getAreaDef, isWalkableTile, isBlockedByPlacement } from "../world/areas.js";

export const SAVE_KEY = "lok.lodalite.com.save.v1";
export const SAVE_VERSION = 1;

export function createSnapshot(state, opts = {}) {
  return {
    version: SAVE_VERSION,
    savedAt: opts.now ?? 0,
    seed: state.seed,
    tick: state.tick,
    rngState: state.rng.getState(),
    areaId: state.areaId,
    playerPos: { x: state.playerPos.x, y: state.playerPos.y },
    facing: state.facing || "south",
    player: JSON.parse(JSON.stringify(state.player)),
    flags: JSON.parse(JSON.stringify(state.flags || {})),
    quests: JSON.parse(JSON.stringify(state.quests || {})),
    dead: Boolean(state.dead),
  };
}

export function restoreSnapshot(registry, snapshot) {
  const warnings = [];
  if (!snapshot || typeof snapshot !== "object") {
    return { ok: false, error: "invalid_save", warnings };
  }
  if (snapshot.version !== SAVE_VERSION) {
    return { ok: false, error: "unsupported_version", warnings: [`Unsupported save version ${snapshot.version}`] };
  }
  const savedPlayer = snapshot.player;
  const vocation = savedPlayer && registry.get("vocations", savedPlayer.vocation);
  if (!savedPlayer || !vocation) {
    return { ok: false, error: "unknown_vocation", warnings: ["Save references a vocation that no longer exists."] };
  }
  const prog = registry.sections.progression || {};
  let state;
  try {
    state = createGame(registry, { seed: snapshot.seed, vocation: vocation.id });
  } catch (error) {
    return { ok: false, error: "restore_failed", warnings: [String(error.message || error)] };
  }
  state.rng.setState(Number.isInteger(snapshot.rngState) ? snapshot.rngState : state.seed);
  state.tick = Number.isInteger(snapshot.tick) && snapshot.tick >= 0 ? snapshot.tick : 0;

  // Flags (only primitives).
  const flags = {};
  if (snapshot.flags && typeof snapshot.flags === "object") {
    for (const [key, value] of Object.entries(snapshot.flags)) {
      if (typeof value === "boolean" || typeof value === "string") flags[key] = value;
    }
  }
  state.flags = flags;

  // Quest state.
  const quests = {};
  if (snapshot.quests && typeof snapshot.quests === "object") {
    for (const [questId, entry] of Object.entries(snapshot.quests)) {
      const qdef = registry.get("quests", questId);
      if (!qdef) {
        warnings.push(`Removed unknown quest "${questId}" from save.`);
        continue;
      }
      if (!entry || (entry.status !== "active" && entry.status !== "turned_in")) continue;
      const progress = {};
      for (const objective of qdef.objectives) {
        const raw = entry.progress?.[objective.id];
        progress[objective.id] = Number.isFinite(raw) ? Math.max(0, Math.min(objective.count, Math.floor(raw))) : 0;
      }
      quests[questId] = { status: entry.status, progress };
    }
  }
  state.quests = quests;

  // Player core fields.
  const player = state.player;
  player.level = Math.max(1, Math.min(prog.maxLevel || 1, Math.floor(Number(savedPlayer.level) || 1)));
  player.xp = Math.max(0, Math.floor(Number(savedPlayer.xp) || 0));
  player.gold = Math.max(0, Math.floor(Number(savedPlayer.gold) || 0));
  if (typeof savedPlayer.name === "string" && savedPlayer.name) player.name = savedPlayer.name;

  // Equipment validation.
  player.equipment = { main_hand: null, off_hand: null, armor: null, relic: null };
  if (savedPlayer.equipment && typeof savedPlayer.equipment === "object") {
    for (const slot of EQUIP_SLOTS) {
      const itemId = savedPlayer.equipment[slot];
      if (!itemId) continue;
      const item = registry.get("items", itemId);
      if (!item) {
        warnings.push(`Removed unknown equipped item "${itemId}" from save.`);
        continue;
      }
      if (item.slot !== slot || (Array.isArray(item.vocations) && !item.vocations.includes(player.vocation))) {
        warnings.push(`Removed incompatible equipped item "${itemId}" from save.`);
        continue;
      }
      player.equipment[slot] = itemId;
    }
  }

  // Inventory rebuild.
  player.inventory = [];
  const savedInventory = Array.isArray(savedPlayer.inventory) ? savedPlayer.inventory : [];
  for (const entry of savedInventory) {
    if (!entry || typeof entry.itemId !== "string") continue;
    const item = registry.get("items", entry.itemId);
    const quantity = Math.max(1, Math.floor(Number(entry.quantity) || 1));
    if (!item) {
      warnings.push(`Removed unknown item "${entry.itemId}" from save.`);
      continue;
    }
    const added = addItem(registry, player, entry.itemId, quantity);
    if (!added.ok) {
      warnings.push(`Could not restore ${item.name} x${quantity} (${added.error}).`);
    }
  }

  // Vitals.
  const stats = clampResources(registry, player);
  player.hp = Number.isFinite(savedPlayer.hp) ? Math.max(0, Math.min(stats.maxHp, Math.floor(savedPlayer.hp))) : stats.maxHp;
  player.mp = Number.isFinite(savedPlayer.mp) ? Math.max(0, Math.min(stats.maxMp, Math.floor(savedPlayer.mp))) : stats.maxMp;

  const wasDead = Boolean(snapshot.dead) || player.hp <= 0;
  let areaId = snapshot.areaId;
  let pos = snapshot.playerPos && Number.isFinite(snapshot.playerPos.x) && Number.isFinite(snapshot.playerPos.y)
    ? { x: snapshot.playerPos.x, y: snapshot.playerPos.y }
    : null;
  if (wasDead) {
    const respawnArea = registry.get("areas", prog.deathRespawnArea) || registry.all("areas")[0];
    areaId = respawnArea.id;
    pos = respawnArea.respawn || respawnArea.spawn;
    player.hp = stats.maxHp;
    player.mp = stats.maxMp;
  } else {
    if (!areaId || !getAreaDef(registry, areaId)) {
      warnings.push(`Save area "${areaId}" no longer exists; returning to Havenreach.`);
      const fallback = registry.get("areas", prog.deathRespawnArea) || registry.all("areas")[0];
      areaId = fallback.id;
      pos = fallback.spawn;
    }
    if (!pos || !isWalkableTile(registry, areaId, pos.x, pos.y) || isBlockedByPlacement(registry, areaId, pos.x, pos.y)) {
      warnings.push("Saved position was blocked or invalid; moved to the area entrance.");
      const area = getAreaDef(registry, areaId);
      pos = area.spawn;
    }
  }
  state.areaId = areaId;
  state.playerPos = { x: pos.x, y: pos.y };
  state.facing = typeof snapshot.facing === "string" ? snapshot.facing : "south";
  state.dead = false;
  state.targetId = null;
  state.moveIntent = null;
  state.cooldowns = { basicReadyTick: 0, abilities: {} };
  state.nextMoveTick = state.tick + 1;
  state.blockedMsgUntilTick = 0;
  state.entities = createAreaRuntime(registry, areaId, state.flags, {
    seed: state.seed,
    tick: state.tick,
    avoid: [{ x: pos.x, y: pos.y }],
  });
  state.events = [];
  return { ok: true, state, warnings };
}

export function saveToStorage(storage, state, opts = {}) {
  if (!storage) return { ok: false, error: "no_storage" };
  try {
    const snapshot = createSnapshot(state, opts);
    storage.setItem(SAVE_KEY, JSON.stringify(snapshot));
    return { ok: true, snapshot };
  } catch (error) {
    return { ok: false, error: "write_failed", message: String(error.message || error) };
  }
}

export function readSnapshotFromStorage(storage) {
  if (!storage) return { ok: false, error: "no_storage" };
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return { ok: false, error: "no_save" };
    const snapshot = JSON.parse(raw);
    return { ok: true, snapshot };
  } catch (error) {
    return { ok: false, error: "corrupt_save", message: String(error.message || error) };
  }
}

export function loadGameFromStorage(registry, storage) {
  const read = readSnapshotFromStorage(storage);
  if (!read.ok) return { ok: false, error: read.error, warnings: [] };
  return restoreSnapshot(registry, read.snapshot);
}

export function hasSave(storage) {
  try {
    return Boolean(storage && storage.getItem(SAVE_KEY));
  } catch {
    return false;
  }
}

export function clearSave(storage) {
  try {
    if (storage) storage.removeItem(SAVE_KEY);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: String(error.message || error) };
  }
}
