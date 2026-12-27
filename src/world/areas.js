// World helpers: area tile grids, collision, reserved placements, transitions,
// and deterministic spawn placement. Pure module (DOM-free).
import { createRng, hashString } from "../sim/rng.js";

const gridCache = new WeakMap();
const reservedCache = new WeakMap();

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

export function chebyshev(ax, ay, bx, by) {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

export function getAreaDef(registry, areaId) {
  return registry.get("areas", areaId);
}

export function getTileDefinitions(registry) {
  return registry.sections.tiles || [];
}

function buildGrid(registry, area) {
  const rows = area.map;
  const height = rows.length;
  const width = rows[0].length;
  const legend = area.legend || {};
  const walk = [];
  const tileIds = [];
  for (let y = 0; y < height; y++) {
    const walkRow = new Uint8Array(width);
    const tileRow = new Array(width);
    for (let x = 0; x < width; x++) {
      const tileId = legend[rows[y][x]];
      const tile = registry.get("tiles", tileId);
      tileRow[x] = tileId;
      walkRow[x] = tile && tile.walkable ? 1 : 0;
    }
    walk.push(walkRow);
    tileIds.push(tileRow);
  }
  return { width, height, walk, tileIds };
}

export function getAreaGrid(registry, areaId) {
  const area = getAreaDef(registry, areaId);
  if (!area) return null;
  let grid = gridCache.get(area);
  if (!grid) {
    grid = buildGrid(registry, area);
    gridCache.set(area, grid);
  }
  return grid;
}

export function inBounds(registry, areaId, x, y) {
  const grid = getAreaGrid(registry, areaId);
  if (!grid) return false;
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < grid.width && y < grid.height;
}

export function getTileIdAt(registry, areaId, x, y) {
  const grid = getAreaGrid(registry, areaId);
  if (!grid || x < 0 || y < 0 || x >= grid.width || y >= grid.height) return null;
  return grid.tileIds[y][x];
}

export function isWalkableTile(registry, areaId, x, y) {
  const grid = getAreaGrid(registry, areaId);
  if (!grid || !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= grid.width || y >= grid.height) return false;
  return grid.walk[y][x] === 1;
}

function buildReserved(registry, area) {
  const map = new Map();
  for (const placement of area.npcs || []) {
    map.set(`${placement.x},${placement.y}`, { kind: "npc", npcId: placement.npcId, x: placement.x, y: placement.y });
  }
  for (const obj of area.objects || []) {
    map.set(`${obj.x},${obj.y}`, { kind: "object", objectId: obj.id, x: obj.x, y: obj.y });
  }
  for (const tr of area.transitions || []) {
    map.set(`${tr.x},${tr.y}`, { kind: "transition", transitionId: tr.id, x: tr.x, y: tr.y });
  }
  return map;
}

export function getReservedTiles(registry, areaId) {
  const area = getAreaDef(registry, areaId);
  if (!area) return new Map();
  let map = reservedCache.get(area);
  if (!map) {
    map = buildReserved(registry, area);
    reservedCache.set(area, map);
  }
  return map;
}

export function getNpcPlacementAt(registry, areaId, x, y) {
  const area = getAreaDef(registry, areaId);
  if (!area) return null;
  for (const p of area.npcs || []) {
    if (p.x === x && p.y === y) return p;
  }
  return null;
}

export function findNpcPlacement(registry, areaId, npcId) {
  const area = getAreaDef(registry, areaId);
  if (!area) return null;
  return (area.npcs || []).find((p) => p.npcId === npcId) || null;
}

export function getObjectAt(registry, areaId, x, y) {
  const area = getAreaDef(registry, areaId);
  if (!area) return null;
  return (area.objects || []).find((o) => o.x === x && o.y === y) || null;
}

export function findObject(registry, areaId, objectId) {
  const area = getAreaDef(registry, areaId);
  if (!area) return null;
  return (area.objects || []).find((o) => o.id === objectId) || null;
}

export function getTransitionAt(registry, areaId, x, y) {
  const area = getAreaDef(registry, areaId);
  if (!area) return null;
  return (area.transitions || []).find((t) => t.x === x && t.y === y) || null;
}

export function findTransition(registry, areaId, transitionId) {
  const area = getAreaDef(registry, areaId);
  if (!area) return null;
  return (area.transitions || []).find((t) => t.id === transitionId) || null;
}

/**
 * Whether a tile is blocked by static world placements (NPCs, objects).
 * Transition tiles are walkable. Creatures/player collision is checked by the sim.
 */
export function isBlockedByPlacement(registry, areaId, x, y) {
  return Boolean(getNpcPlacementAt(registry, areaId, x, y) || getObjectAt(registry, areaId, x, y));
}

/**
 * Build runtime creature entities for an area from its spawn definitions.
 * Deterministic for a given area/spawn/seed. Unique spawns already flagged are skipped.
 */
export function createAreaRuntime(registry, areaId, flags = {}, opts = {}) {
  const area = getAreaDef(registry, areaId);
  if (!area) return [];
  const grid = getAreaGrid(registry, areaId);
  const reserved = getReservedTiles(registry, areaId);
  const avoid = new Set(reserved.keys());
  if (opts.avoid) {
    for (const p of opts.avoid) avoid.add(`${p.x},${p.y}`);
  }
  const occupied = new Set();
  const entities = [];
  const tick = opts.tick ?? 0;
  const seedBase = `${areaId}:${opts.seed ?? 1}`;
  for (const spawn of area.spawns || []) {
    const flagKey = `spawn:${areaId}:${spawn.id}`;
    if (spawn.unique && flags[flagKey]) continue;
    const zone = area.zones ? area.zones[spawn.zone] : null;
    if (!zone) continue;
    const cells = [];
    for (let y = zone.y; y < zone.y + zone.h; y++) {
      for (let x = zone.x; x < zone.x + zone.w; x++) {
        if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) continue;
        if (!grid.walk[y][x]) continue;
        const key = `${x},${y}`;
        if (avoid.has(key) || occupied.has(key)) continue;
        cells.push({ x, y });
      }
    }
    const rng = createRng(hashString(`${seedBase}:${spawn.id}`));
    for (let i = cells.length - 1; i > 0; i--) {
      const j = rng.int(0, i);
      const tmp = cells[i];
      cells[i] = cells[j];
      cells[j] = tmp;
    }
    const creature = registry.get("creatures", spawn.creature);
    if (!creature) continue;
    const count = Math.min(spawn.count, cells.length);
    for (let i = 0; i < count; i++) {
      const { x, y } = cells[i];
      occupied.add(`${x},${y}`);
      entities.push({
        id: `${spawn.id}_${i}`,
        defId: spawn.creature,
        spawnId: spawn.id,
        areaId,
        x,
        y,
        homeX: x,
        homeY: y,
        hp: creature.maxHp,
        maxHp: creature.maxHp,
        alive: true,
        engaged: false,
        respawnAtTick: null,
        respawnTicks: spawn.respawnTicks ?? 300,
        unique: Boolean(spawn.unique),
        abilityReady: {},
        pendingCast: null,
        moveReadyTick: tick + 1 + (i % 3),
      });
    }
  }
  return entities;
}

export function entityAt(entities, x, y, opts = {}) {
  for (const e of entities) {
    if (!e.alive) continue;
    if (e.x === x && e.y === y) {
      if (opts.excludeId && e.id === opts.excludeId) continue;
      return e;
    }
  }
  return null;
}

export function getAttackRange(registry, creatureDef) {
  let best = 1;
  for (const abilityId of creatureDef.abilities || []) {
    const ability = registry.get("abilities", abilityId);
    if (ability && ability.rangeTiles > best) best = ability.rangeTiles;
  }
  return best;
}
