// Creature AI: territorial aggression, leashing, skittish flight, friendly wanderers,
// deaths/respawns. Pure module; mutates entities and pushes events.
import {
  manhattan,
  isWalkableTile,
  getNpcPlacementAt,
  getObjectAt,
  getAttackRange,
} from "../world/areas.js";
import { applyCreatureAbilityEffects, ticksForMs } from "./combat.js";
import { emit } from "./events.js";

function tileFreeForCreature(state, registry, x, y, selfId) {
  if (!isWalkableTile(registry, state.areaId, x, y)) return false;
  if (getNpcPlacementAt(registry, state.areaId, x, y)) return false;
  if (getObjectAt(registry, state.areaId, x, y)) return false;
  if (state.playerPos.x === x && state.playerPos.y === y) return false;
  for (const other of state.entities) {
    if (!other.alive || other.id === selfId) continue;
    if (other.x === x && other.y === y) return false;
  }
  return true;
}

function moveEntity(state, registry, entity, dx, dy) {
  const nx = entity.x + dx;
  const ny = entity.y + dy;
  if (!tileFreeForCreature(state, registry, nx, ny, entity.id)) return false;
  entity.x = nx;
  entity.y = ny;
  return true;
}

function orderedStepsToward(entity, tx, ty) {
  const dx = Math.sign(tx - entity.x);
  const dy = Math.sign(ty - entity.y);
  const ax = Math.abs(tx - entity.x);
  const ay = Math.abs(ty - entity.y);
  const steps = [];
  if (ax >= ay) {
    if (dx) steps.push([dx, 0]);
    if (dy) steps.push([0, dy]);
  } else {
    if (dy) steps.push([0, dy]);
    if (dx) steps.push([dx, 0]);
  }
  return steps;
}

function stepToward(state, registry, entity, tx, ty, opts = {}) {
  const steps = orderedStepsToward(entity, tx, ty);
  for (const [dx, dy] of steps) {
    if (opts.maxHomeDist !== undefined) {
      const nx = entity.x + dx;
      const ny = entity.y + dy;
      if (manhattan(nx, ny, entity.homeX, entity.homeY) > opts.maxHomeDist) continue;
    }
    if (moveEntity(state, registry, entity, dx, dy)) return true;
  }
  return false;
}

function stepAwayFromPlayer(state, registry, entity, def) {
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  const px = state.playerPos.x;
  const py = state.playerPos.y;
  const currentDist = manhattan(entity.x, entity.y, px, py);
  const scored = dirs
    .map(([dx, dy]) => {
      const nx = entity.x + dx;
      const ny = entity.y + dy;
      return {
        dx,
        dy,
        dist: manhattan(nx, ny, px, py),
        homeDist: manhattan(nx, ny, entity.homeX, entity.homeY),
      };
    })
    .filter((c) => c.dist >= currentDist)
    .sort((a, b) => b.dist - a.dist || a.homeDist - b.homeDist);
  for (const c of scored) {
    if (c.homeDist > def.leashRadius + 3) continue;
    if (moveEntity(state, registry, entity, c.dx, c.dy)) return true;
  }
  // If cornered, allow moving around without increasing distance.
  for (const c of scored) {
    if (moveEntity(state, registry, entity, c.dx, c.dy)) return true;
  }
  return false;
}

function tryStartCreatureAbility(state, registry, entity, def, distPlayer) {
  if (entity.pendingCast) return false;
  for (const abilityId of def.abilities || []) {
    const ability = registry.get("abilities", abilityId);
    if (!ability) continue;
    if (ability.target !== "enemy") continue;
    if (distPlayer > ability.rangeTiles) continue;
    const readyAt = entity.abilityReady[abilityId] || 0;
    if (state.tick < readyAt) continue;
    let windupTicks = Math.max(1, ticksForMs(ability.windupMs ?? 300));
    let cdTicks = ticksForMs(ability.cooldownMs || 0);
    if (def.tactic === "pack") {
      const packCount = state.entities.filter(
        (other) => other.alive && other.engaged && other.id !== entity.id && other.defId === entity.defId &&
          manhattan(other.x, other.y, entity.x, entity.y) <= 6
      ).length;
      if (packCount >= 1) windupTicks = Math.max(1, windupTicks - 1);
    }
    if (entity.enraged) {
      windupTicks = Math.max(1, windupTicks - 1);
      cdTicks = Math.max(1, cdTicks - 2);
    }
    entity.abilityReady[abilityId] = state.tick + Math.max(windupTicks, cdTicks);
    entity.pendingCast = {
      abilityId,
      abilityName: ability.name,
      startedTick: state.tick,
      windupTicks,
      resolveTick: state.tick + windupTicks,
      targetX: state.playerPos.x,
      targetY: state.playerPos.y,
    };
    emit(state, {
      type: "telegraph",
      entityId: entity.id,
      name: def.name,
      abilityName: ability.name,
      x: entity.x,
      y: entity.y,
      targetX: state.playerPos.x,
      targetY: state.playerPos.y,
      windupTicks,
      resolveInTicks: windupTicks,
    });
    return true;
  }
  return false;
}

function tryRespawn(state, registry, entity, def) {
  if (!entity.respawnAtTick || state.tick < entity.respawnAtTick) return;
  if (!tileFreeForCreature(state, registry, entity.homeX, entity.homeY, entity.id)) {
    entity.respawnAtTick = state.tick + 5;
    return;
  }
  entity.alive = true;
  entity.hp = def.maxHp;
  entity.x = entity.homeX;
  entity.y = entity.homeY;
  entity.engaged = false;
  entity.respawnAtTick = null;
  entity.abilityReady = {};
  entity.pendingCast = null;
  entity.enraged = false;
  entity.retreatUntilTick = 0;
  entity.moveReadyTick = state.tick + 2;
}

export function tickCreatures(state, registry) {
  if (state.dead) return;
  const playerPos = state.playerPos;
  for (const entity of state.entities) {
    const def = registry.get("creatures", entity.defId);
    if (!def) continue;
    if (!entity.alive) {
      // Unique spawns only stay permanently dead when flagged; uncredited kills respawn.
      if (entity.respawnAtTick != null) tryRespawn(state, registry, entity, def);
      continue;
    }
    if (def.tactic === "boss" && !entity.enraged && entity.hp <= def.maxHp * 0.5) {
      entity.enraged = true;
      emit(state, {
        type: "boss_enraged",
        entityId: entity.id,
        name: def.name,
        message: `${def.name} lets out a furious howl — enraged!`,
      });
    }
    // A pending telegraphed cast freezes the creature until it lands or is dodged.
    if (entity.pendingCast) {
      const cast = entity.pendingCast;
      if (state.tick >= cast.resolveTick) {
        entity.pendingCast = null;
        const ability = registry.get("abilities", cast.abilityId);
        if (ability) {
          const distNow = manhattan(entity.x, entity.y, playerPos.x, playerPos.y);
          if (distNow <= ability.rangeTiles) {
            applyCreatureAbilityEffects(state, registry, entity, def, ability);
            if (def.tactic === "dart") entity.retreatUntilTick = state.tick + 4;
          } else {
            emit(state, {
              type: "attack_evaded",
              entityId: entity.id,
              name: def.name,
              abilityName: cast.abilityName,
              message: `${def.name}'s ${cast.abilityName} misses as you slip away.`,
            });
          }
        }
      }
      continue;
    }
    const distPlayer = manhattan(entity.x, entity.y, playerPos.x, playerPos.y);
    const homeDist = manhattan(entity.x, entity.y, entity.homeX, entity.homeY);

    if (def.disposition === "friendly" || def.behavior === "wanderer") {
      if (state.tick >= (entity.moveReadyTick || 0)) {
        entity.moveReadyTick = state.tick + (def.moveCooldownTicks || 4);
        if (state.rng.chance(0.25)) {
          const dirs = [
            [1, 0],
            [0, 1],
            [-1, 0],
            [0, -1],
          ];
          for (let i = dirs.length - 1; i > 0; i--) {
            const j = state.rng.int(0, i);
            [dirs[i], dirs[j]] = [dirs[j], dirs[i]];
          }
          for (const [dx, dy] of dirs) {
            if (manhattan(entity.x + dx, entity.y + dy, entity.homeX, entity.homeY) > def.leashRadius) continue;
            if (moveEntity(state, registry, entity, dx, dy)) break;
          }
        }
      }
      continue;
    }

    if (def.behavior === "skittish") {
      if (distPlayer <= def.aggroRadius) entity.engaged = true;
      if (entity.engaged) {
        if (distPlayer > def.aggroRadius + 3 && homeDist > 0) {
          // Calm down and drift back home.
          if (entity.x === entity.homeX && entity.y === entity.homeY) {
            entity.engaged = false;
          } else if (state.tick >= (entity.moveReadyTick || 0)) {
            if (stepToward(state, registry, entity, entity.homeX, entity.homeY, { maxHomeDist: def.leashRadius })) {
              entity.moveReadyTick = state.tick + (def.moveCooldownTicks || 2);
            }
          }
          if (entity.x === entity.homeX && entity.y === entity.homeY) {
            entity.engaged = false;
          }
        } else if (state.tick >= (entity.moveReadyTick || 0)) {
          stepAwayFromPlayer(state, registry, entity, def);
          entity.moveReadyTick = state.tick + (def.moveCooldownTicks || 2);
        }
      } else if (homeDist > 0 && state.tick >= (entity.moveReadyTick || 0)) {
        if (stepToward(state, registry, entity, entity.homeX, entity.homeY, { maxHomeDist: def.leashRadius })) {
          entity.moveReadyTick = state.tick + (def.moveCooldownTicks || 2);
        }
      }
      continue;
    }

    // Territorial / hostile (also neutral boars).
    if (!entity.engaged) {
      if (def.disposition !== "friendly" && def.aggroRadius > 0 && distPlayer <= def.aggroRadius) {
        entity.engaged = true;
        if (def.tactic === "swarm") {
          for (const other of state.entities) {
            if (!other.alive || other.engaged || other.id === entity.id || other.defId !== entity.defId) continue;
            if (manhattan(other.x, other.y, playerPos.x, playerPos.y) <= def.aggroRadius + 2) {
              other.engaged = true;
            }
          }
        }
      } else {
        if (homeDist > 0 && state.tick >= (entity.moveReadyTick || 0)) {
          if (stepToward(state, registry, entity, entity.homeX, entity.homeY, { maxHomeDist: def.leashRadius })) {
            entity.moveReadyTick = state.tick + (def.moveCooldownTicks || 2);
          }
        } else if (homeDist === 0) {
          // Recover to full health once safely home.
          if (entity.hp < def.maxHp) entity.hp = def.maxHp;
        }
        continue;
      }
    }
    if (entity.engaged) {
      if (homeDist > def.leashRadius) {
        entity.engaged = false;
        continue;
      }
      if (def.tactic === "dart" && entity.retreatUntilTick && state.tick < entity.retreatUntilTick) {
        if (state.tick >= (entity.moveReadyTick || 0)) {
          stepAwayFromPlayer(state, registry, entity, def);
          entity.moveReadyTick = state.tick + (def.moveCooldownTicks || 2);
        }
        continue;
      }
      if (def.tactic === "ranged" && distPlayer <= 1) {
        let retreated = false;
        if (state.tick >= (entity.moveReadyTick || 0)) {
          retreated = stepAwayFromPlayer(state, registry, entity, def);
          entity.moveReadyTick = state.tick + (def.moveCooldownTicks || 2);
        }
        if (retreated) continue;
      }
      const attackRange = getAttackRange(registry, def);
      if (distPlayer <= attackRange) {
        tryStartCreatureAbility(state, registry, entity, def, distPlayer);
        continue;
      }
      if (state.tick >= (entity.moveReadyTick || 0)) {
        const moved = stepToward(state, registry, entity, playerPos.x, playerPos.y, {
          maxHomeDist: def.leashRadius,
        });
        if (moved) {
          entity.moveReadyTick = state.tick + (def.moveCooldownTicks || 2);
        } else {
          entity.moveReadyTick = state.tick + 1;
        }
      }
    }
  }
}
