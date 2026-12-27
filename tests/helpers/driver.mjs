// Headless test driver: walks the simulated player around using real commands/ticks.
export function createDriver(registry, state) {
  const events = [];
  return buildDriver(registry, state, events);
}

import { dispatchCommand, tickGame } from "../../src/sim/game.js";
import {
  findPath,
  findPathToAdjacent,
} from "../../src/world/pathing.js";
import {
  isWalkableTile,
  isBlockedByPlacement,
  manhattan,
  findNpcPlacement,
  findTransition,
  findObject,
} from "../../src/world/areas.js";
import { countItem, getDerivedStats } from "../../src/player/character.js";
import { findEntity, isAttackable } from "../../src/sim/combat.js";

function buildDriver(registry, state, events) {
  function drainNew() {
    if (state.events && state.events.length > 0) {
      events.push(...state.events);
      state.events.length = 0;
    }
  }

  function send(cmd) {
    const res = dispatchCommand(state, registry, cmd);
    drainNew();
    return res;
  }

  function tick(n = 1) {
    for (let i = 0; i < n; i++) {
      tickGame(state, registry);
      drainNew();
    }
  }

  function eventCount(type, predicate = () => true) {
    return events.filter((e) => e.type === type && predicate(e)).length;
  }

  function aliveCreatures(excludeId = null) {
    return state.entities.filter((e) => e.alive && e.id !== excludeId);
  }

  function walkTo(x, y, opts = {}) {
    const maxIter = opts.maxIter ?? 2000;
    const startArea = state.areaId;
    let lastPos = `${state.playerPos.x},${state.playerPos.y}`;
    let stuck = 0;
    for (let iter = 0; iter < maxIter; iter++) {
      if (state.dead) return "dead";
      tryHeal();
      if (state.areaId !== startArea && !opts.stopOnAreaChange) return "area_changed";
      if (state.playerPos.x === x && state.playerPos.y === y) return "arrived";
      const adjacentFoe = state.entities.find(
        (e) => e.alive && isAttackable(e, registry) && manhattan(state.playerPos.x, state.playerPos.y, e.x, e.y) <= 1
      );
      if (adjacentFoe) {
        send({ type: "select_target", entityId: adjacentFoe.id });
        if (!attackTick(adjacentFoe)) tick(1);
        continue;
      }
      const blockers = aliveCreatures().map((e) => ({ x: e.x, y: e.y }));
      let path = findPath(registry, state.areaId, state.playerPos, { x, y }, { blockCreatures: blockers });
      if (!path) path = findPath(registry, state.areaId, state.playerPos, { x, y }, {});
      if (!path) return "no_path";
      if (path.length === 0) return "arrived";
      const next = path[0];
      const dx = Math.sign(next.x - state.playerPos.x);
      const dy = Math.sign(next.y - state.playerPos.y);
      const sx = state.playerPos.x;
      const sy = state.playerPos.y;
      send({ type: "set_move", dx, dy });
      let moved = false;
      for (let t = 0; t < 8; t++) {
        tick(1);
        if (state.dead) break;
        if (state.areaId !== startArea) break;
        tryHeal();
        if (state.playerPos.x !== sx || state.playerPos.y !== sy) {
          moved = true;
          break;
        }
      }
      send({ type: "set_move", dx: 0, dy: 0 });
      if (state.dead) return "dead";
      if (state.areaId !== startArea) {
        if (opts.expectArea && state.areaId !== opts.expectArea) return "wrong_area";
        if (opts.expectArea) return "arrived";
        return "area_changed";
      }
      const nowPos = `${state.playerPos.x},${state.playerPos.y}`;
      if (!moved && nowPos === lastPos) stuck++;
      else stuck = 0;
      lastPos = nowPos;
      if (stuck > 25) return "stuck";
    }
    return "timeout";
  }

  function findVisitSpot(targetX, targetY) {
    const candidates = [
      { x: targetX, y: targetY - 1 },
      { x: targetX + 1, y: targetY },
      { x: targetX, y: targetY + 1 },
      { x: targetX - 1, y: targetY },
    ].filter((p) => {
      if (!isWalkableTile(registry, state.areaId, p.x, p.y)) return false;
      if (isBlockedByPlacement(registry, state.areaId, p.x, p.y)) return false;
      if (state.entities.some((e) => e.alive && e.x === p.x && e.y === p.y)) return false;
      return true;
    });
    let best = null;
    for (const c of candidates) {
      const blockers = aliveCreatures().map((e) => ({ x: e.x, y: e.y }));
      const path = findPath(registry, state.areaId, state.playerPos, c, { blockCreatures: blockers });
      if (path && (!best || path.length < best.path.length)) best = { ...c, path };
      if (!path) continue;
    }
    if (best) return best;
    // Try ignoring creature blockers if all adjacent tiles are surrounded.
    for (const c of candidates) {
      const path = findPath(registry, state.areaId, state.playerPos, c, {});
      if (path && (!best || path.length < best.path.length)) best = { ...c, path };
    }
    return best;
  }

  function walkAdjacentTo(targetX, targetY, opts = {}) {
    const spot = findVisitSpot(targetX, targetY);
    if (!spot) return "no_spot";
    if (state.playerPos.x === spot.x && state.playerPos.y === spot.y) return "arrived";
    return walkTo(spot.x, spot.y, opts);
  }

  function talkToNpc(npcId) {
    const placement = findNpcPlacement(registry, state.areaId, npcId);
    if (!placement) return { ok: false, error: "npc_not_here" };
    const walk = walkAdjacentTo(placement.x, placement.y);
    if (walk !== "arrived") return { ok: false, error: walk };
    const before = events.length;
    send({ type: "interact", targetId: npcId });
    const newEvents = events.slice(before);
    const interaction = newEvents.find((e) => e.type === "interaction" && e.npcId === npcId);
    return { ok: Boolean(interaction), walk, interaction, events: newEvents };
  }

  function readObject(objectId) {
    const obj = findObject(registry, state.areaId, objectId);
    if (!obj) return { ok: false, error: "object_not_here" };
    const walk = walkAdjacentTo(obj.x, obj.y);
    if (walk !== "arrived") return { ok: false, error: walk };
    const before = events.length;
    send({ type: "interact", targetId: objectId });
    return { ok: true, walk, events: events.slice(before) };
  }

  function goThroughTransition(transitionId) {
    const tr = findTransition(registry, state.areaId, transitionId);
    if (!tr) return { ok: false, error: "transition_not_here" };
    const fromArea = state.areaId;
    const walk = walkTo(tr.x, tr.y, { stopOnAreaChange: false });
    const moved = state.areaId !== fromArea;
    return { ok: moved, walk, fromArea, areaId: state.areaId, pos: { ...state.playerPos }, transition: tr };
  }

  function tryHeal() {
    if (state.dead) return;
    const derived = getDerivedStats(registry, state.player);
    const ratio = state.player.hp / derived.maxHp;
    const vdef = registry.get("vocations", state.player.vocation);
    // Restore mana when low so casters and healers can keep using abilities.
    if (derived.maxMp > 0 && state.player.mp / derived.maxMp < 0.3) {
      for (const potion of ["moonlit_mana_potion", "superior_mana_potion", "greater_mana_potion", "mana_potion"]) {
        if (countItem(state.player, potion) > 0) {
          send({ type: "use_item", itemId: potion });
          drainNew();
          break;
        }
      }
    }
    if (ratio >= 0.55) return;
    // Paladin self-heal first if available.
    for (const abilityId of vdef.abilities) {
      const ability = registry.get("abilities", abilityId);
      if (ability?.target === "self" && (state.cooldowns.abilities[abilityId] || 0) <= state.tick && state.player.mp >= (ability.manaCost || 0)) {
        send({ type: "ability", abilityId });
        drainNew();
        return;
      }
    }
    const missing = derived.maxHp - state.player.hp;
    const potion = missing >= 140 && countItem(state.player, "moonlit_health_potion") > 0
      ? "moonlit_health_potion"
      : missing >= 90 && countItem(state.player, "superior_health_potion") > 0
        ? "superior_health_potion"
        : missing >= 55 && countItem(state.player, "greater_health_potion") > 0
          ? "greater_health_potion"
          : countItem(state.player, "health_potion") > 0
            ? "health_potion"
            : countItem(state.player, "moonlit_health_potion") > 0
              ? "moonlit_health_potion"
              : countItem(state.player, "superior_health_potion") > 0
                ? "superior_health_potion"
                : countItem(state.player, "greater_health_potion") > 0
                  ? "greater_health_potion"
                  : null;
    if (potion) {
      send({ type: "use_item", itemId: potion });
      drainNew();
    }
  }

  function nearestAliveOf(defId) {
    const px = state.playerPos.x;
    const py = state.playerPos.y;
    let best = null;
    let bestDist = Infinity;
    for (const e of state.entities) {
      if (!e.alive || e.defId !== defId) continue;
      const d = manhattan(px, py, e.x, e.y);
      if (d < bestDist) {
        best = e;
        bestDist = d;
      }
    }
    return best;
  }

  function attackTick(target) {
    const px = state.playerPos.x;
    const py = state.playerPos.y;
    const dist = manhattan(px, py, target.x, target.y);
    const vdef = registry.get("vocations", state.player.vocation);
    const derived = getDerivedStats(registry, state.player);
    for (const abilityId of vdef.abilities || []) {
      const ability = registry.get("abilities", abilityId);
      if (!ability || ability.target === "self") continue;
      if ((state.player.level || 1) < (ability.unlockLevel || 1)) continue;
      if ((state.cooldowns.abilities[abilityId] || 0) > state.tick) continue;
      if (state.player.mp < (ability.manaCost || 0)) continue;
      if (ability.ammoItemId && countItem(state.player, ability.ammoItemId) < (ability.ammoCost || 1)) continue;
      if (dist > ability.rangeTiles) continue;
      send({ type: "ability", abilityId });
      tick(1);
      return true;
    }
    if (dist <= derived.weapon.rangeTiles && (state.cooldowns.basicReadyTick || 0) <= state.tick) {
      if (!derived.weapon.ammoId || countItem(state.player, derived.weapon.ammoId) >= (derived.weapon.ammoPerShot || 1)) {
        send({ type: "attack", targetId: target.id });
        tick(1);
        return true;
      }
      // Out of ammo melee fallback only if adjacent.
      if (derived.weapon.ammoId && dist <= 1) {
        send({ type: "attack", targetId: target.id });
        tick(1);
        return true;
      }
    }
    return false;
  }

  function killTarget(defId, opts = {}) {
    const maxTicks = opts.maxTicks ?? 8000;
    const deathsBefore = eventCount("entity_died", (e) => e.defId === defId);
    let guard = 0;
    while (guard < maxTicks) {
      guard++;
      if (state.dead) return { ok: false, error: "dead", ticks: guard };
      if (eventCount("entity_died", (e) => e.defId === defId) > deathsBefore) {
        return { ok: true, ticks: guard };
      }
      tryHeal();
      let target = state.targetId ? findEntity(state, state.targetId) : null;
      if (!target || !target.alive || !isAttackable(target, registry) || (defId && target.defId !== defId)) {
        target = defId ? nearestAliveOf(defId) : null;
        if (!target) {
          // Maybe another creature blocks; wait a little for respawn if none alive.
          const any = state.entities.find((e) => e.alive && isAttackable(e, registry));
          if (!any) {
            // Wait up to respawn time for a dead one.
            const dead = state.entities.find((e) => !e.alive && e.defId === defId && !e.unique);
            if (dead && dead.respawnAtTick != null) {
              const wait = Math.min(dead.respawnAtTick - state.tick, 50);
              if (wait > 0) {
                tick(Math.max(1, wait));
                continue;
              }
            }
            // Fight any other hostile if present.
            target = any;
          } else {
            target = any;
          }
        }
        if (!target) return { ok: false, error: "no_target", ticks: guard };
        send({ type: "select_target", entityId: target.id });
      }
      const px = state.playerPos.x;
      const py = state.playerPos.y;
      const dist = manhattan(px, py, target.x, target.y);
      const derived = getDerivedStats(registry, state.player);
      if (attackTick(target)) continue;
      if (dist <= 1) {
        // Adjacent but cooldown not ready / out of ammo: tick to wait.
        tick(1);
        continue;
      }
      // Move toward an adjacent tile of target.
      const blockers = aliveCreatures(target.id).map((e) => ({ x: e.x, y: e.y }));
      let path = findPathToAdjacent(registry, state.areaId, state.playerPos, target, { blockCreatures: blockers });
      if (!path) path = findPathToAdjacent(registry, state.areaId, state.playerPos, target, {});
      if (!path || path.length === 0) {
        tick(1);
        continue;
      }
      const next = path[0];
      const dx = Math.sign(next.x - state.playerPos.x);
      const dy = Math.sign(next.y - state.playerPos.y);
      const sx = state.playerPos.x;
      const sy = state.playerPos.y;
      send({ type: "set_move", dx, dy });
      let moved = false;
      for (let t = 0; t < 6; t++) {
        tick(1);
        if (state.dead) break;
        if (state.playerPos.x !== sx || state.playerPos.y !== sy) {
          moved = true;
          break;
        }
      }
      send({ type: "set_move", dx: 0, dy: 0 });
      if (!moved) {
        // Blocked by another creature: attack nearest attacker if adjacent.
        const adj = state.entities.find((e) => e.alive && isAttackable(e, registry) && manhattan(state.playerPos.x, state.playerPos.y, e.x, e.y) <= 1);
        if (adj) {
          send({ type: "select_target", entityId: adj.id });
          if (!attackTick(adj)) tick(1);
        } else {
          tick(1);
        }
      }
    }
    return { ok: false, error: "timeout", ticks: guard };
  }

  function killCount(defId, count, opts = {}) {
    const startDeaths = eventCount("entity_died", (e) => e.defId === defId);
    let guard = 0;
    while (eventCount("entity_died", (e) => e.defId === defId) - startDeaths < count && guard < count + 5) {
      guard++;
      const res = killTarget(defId, opts);
      if (!res.ok) return { ok: false, ...res, killed: eventCount("entity_died", (e) => e.defId === defId) - startDeaths };
    }
    const killed = eventCount("entity_died", (e) => e.defId === defId) - startDeaths;
    return { ok: killed >= count, killed };
  }

  function questProgress(questId) {
    return state.quests?.[questId] || null;
  }

  return {
    state,
    events,
    drainNew,
    send,
    tick,
    eventCount,
    walkTo,
    walkAdjacentTo,
    talkToNpc,
    readObject,
    goThroughTransition,
    killTarget,
    killCount,
    tryHeal,
    nearestAliveOf,
    questProgress,
  };
}

export function initDriver(registry, state) {
  return createDriver(registry, state);
}
