// BFS pathfinding over area tile grids. Pure module; used by tests/tools and available to agents.
import { getAreaDef, getAreaGrid, getNpcPlacementAt, getObjectAt } from "./areas.js";

/**
 * Shortest 4-direction path from start to goal.
 * @param {object} registry
 * @param {string} areaId
 * @param {{x:number,y:number}} start
 * @param {{x:number,y:number}} goal
 * @param {{blocked?: Set<string>, blockCreatures?: Array<{x:number,y:number,id?:string}>, ignorePlacements?: boolean}} opts
 * @returns {Array<{x:number,y:number}> | null} path excluding start, including goal
 */
export function findPath(registry, areaId, start, goal, opts = {}) {
  const area = getAreaDef(registry, areaId);
  if (!area) return null;
  const g = getAreaGrid(registry, areaId);
  if (!g) return null;
  const inBounds = (x, y) => x >= 0 && y >= 0 && x < g.width && y < g.height;
  if (!inBounds(start.x, start.y) || !inBounds(goal.x, goal.y)) return null;
  if (!g.walk[goal.y]?.[goal.x]) return null;
  const blocked = new Set(opts.blocked || []);
  for (const c of opts.blockCreatures || []) blocked.add(`${c.x},${c.y}`);
  const canEnter = (x, y) => {
    if (!inBounds(x, y)) return false;
    if (!g.walk[y][x]) return false;
    const key = `${x},${y}`;
    if (blocked.has(key)) return false;
    if (!opts.ignorePlacements) {
      if (getNpcPlacementAt(registry, areaId, x, y)) return false;
      if (getObjectAt(registry, areaId, x, y)) return false;
    }
    return true;
  };
  if (start.x === goal.x && start.y === goal.y) return [];
  if (!canEnter(goal.x, goal.y) && !opts.allowBlockedGoal) return null;
  const dirs = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];
  const startKey = `${start.x},${start.y}`;
  const goalKey = `${goal.x},${goal.y}`;
  const queue = [{ x: start.x, y: start.y }];
  const prev = new Map([[startKey, null]]);
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const curKey = `${cur.x},${cur.y}`;
    if (curKey === goalKey) break;
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const key = `${nx},${ny}`;
      if (prev.has(key)) continue;
      const isGoal = key === goalKey;
      if (!isGoal && !canEnter(nx, ny)) continue;
      if (isGoal && !opts.allowBlockedGoal && !canEnter(nx, ny)) continue;
      prev.set(key, curKey);
      queue.push({ x: nx, y: ny });
    }
  }
  if (!prev.has(goalKey)) return null;
  const path = [];
  let key = goalKey;
  while (key !== startKey) {
    const [x, y] = key.split(",").map(Number);
    path.push({ x, y });
    key = prev.get(key);
    if (key === null) break;
  }
  path.reverse();
  return path;
}

export function findPathToAdjacent(registry, areaId, start, target, opts = {}) {
  const candidates = [
    { x: target.x, y: target.y - 1 },
    { x: target.x + 1, y: target.y },
    { x: target.x, y: target.y + 1 },
    { x: target.x - 1, y: target.y },
  ];
  let best = null;
  for (const goal of candidates) {
    const path = findPath(registry, areaId, start, goal, opts);
    if (path && (!best || path.length < best.length)) best = path;
  }
  return best;
}
