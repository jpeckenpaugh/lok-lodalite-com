// Quest state, objectives, and reward handling. Pure module.
import { addItem, removeItem, countItem, addGold } from "./character.js";
import { grantXp, xpNeededForNext } from "./progression.js";

export function getQuestDef(registry, questId) {
  return registry.get("quests", questId);
}

export function getQuestStatus(state, registry, questId) {
  const entry = state.quests?.[questId];
  if (entry?.status === "active") return "active";
  if (entry?.status === "turned_in") return "turned_in";
  const quest = getQuestDef(registry, questId);
  if (!quest) return "locked";
  const prereqs = quest.prerequisites || [];
  const ready = prereqs.every((pid) => state.quests?.[pid]?.status === "turned_in");
  return ready ? "available" : "locked";
}

export function getStoredProgress(state, questId, objectiveId) {
  return state.quests?.[questId]?.progress?.[objectiveId] ?? 0;
}

export function objectiveProgress(state, registry, player, questId, objective) {
  const count = objective.count;
  let current;
  if (objective.type === "fetch") {
    current = Math.min(count, countItem(player, objective.itemId));
  } else {
    current = Math.min(count, getStoredProgress(state, questId, objective.id));
  }
  return { current, count, done: current >= count };
}

export function isQuestComplete(state, registry, player, questId) {
  const quest = getQuestDef(registry, questId);
  if (!quest) return false;
  return quest.objectives.every((o) => objectiveProgress(state, registry, player, questId, o).done);
}

export function getActiveQuests(state, registry) {
  return registry.all("quests").filter((q) => state.quests?.[q.id]?.status === "active");
}

export function getTurnedInQuests(state, registry) {
  return registry.all("quests").filter((q) => state.quests?.[q.id]?.status === "turned_in");
}

function progressEvent(quest, objective, progress, count) {
  return {
    type: "quest_progress",
    questId: quest.id,
    questName: quest.name,
    objectiveId: objective.id,
    label: objective.label,
    progress,
    count,
    done: progress >= count,
  };
}

/**
 * Recompute derived objectives (fetch and reach) for all active quests.
 * Emits quest_progress events when stored progress changes.
 */
export function syncObjectives(state, registry, player) {
  const events = [];
  for (const quest of getActiveQuests(state, registry)) {
    const entry = state.quests[quest.id];
    for (const objective of quest.objectives) {
      if (objective.type === "fetch") {
        const current = Math.min(objective.count, countItem(player, objective.itemId));
        const previous = entry.progress[objective.id] ?? 0;
        if (current !== previous) {
          entry.progress[objective.id] = current;
          events.push(progressEvent(quest, objective, current, objective.count));
        }
      } else if (objective.type === "reach") {
        const previous = entry.progress[objective.id] ?? 0;
        const here = state.areaId === objective.areaId;
        const pos = state.playerPos || { x: -999, y: -999 };
        const dist = Math.max(Math.abs(pos.x - objective.x), Math.abs(pos.y - objective.y));
        if (here && dist <= objective.radius && previous < objective.count) {
          entry.progress[objective.id] = objective.count;
          events.push(progressEvent(quest, objective, objective.count, objective.count));
        }
      }
    }
  }
  return events;
}

function bumpObjectives(state, registry, type, targetField, value) {
  const events = [];
  for (const quest of getActiveQuests(state, registry)) {
    const entry = state.quests[quest.id];
    for (const objective of quest.objectives) {
      if (objective.type !== type) continue;
      if (objective[targetField] !== value) continue;
      const current = entry.progress[objective.id] ?? 0;
      if (current >= objective.count) continue;
      const next = current + 1;
      entry.progress[objective.id] = next;
      events.push(progressEvent(quest, objective, next, objective.count));
    }
  }
  return events;
}

export function recordKill(state, registry, creatureId) {
  return bumpObjectives(state, registry, "kill", "targetId", creatureId);
}

export function recordTalk(state, registry, npcId) {
  return bumpObjectives(state, registry, "talk", "targetId", npcId);
}

export function recordInteract(state, registry, objectId) {
  return bumpObjectives(state, registry, "interact", "targetId", objectId);
}

export function acceptQuest(state, registry, questId, player) {
  const quest = getQuestDef(registry, questId);
  if (!quest) return { ok: false, error: "unknown_quest", message: "Unknown quest." };
  const status = getQuestStatus(state, registry, questId);
  if (status === "active" || status === "turned_in") {
    return { ok: false, error: "quest_not_available", message: "That quest is already underway or finished." };
  }
  if (status === "locked") {
    return { ok: false, error: "quest_locked", message: "You are not yet ready for that task." };
  }
  state.quests[questId] = { status: "active", progress: {} };
  for (const objective of quest.objectives) {
    state.quests[questId].progress[objective.id] = 0;
  }
  const events = [
    {
      type: "quest_accepted",
      questId,
      name: quest.name,
      summary: quest.summary,
    },
  ];
  events.push(...syncObjectives(state, registry, player));
  return { ok: true, events };
}

function cloneCharacter(character) {
  return JSON.parse(JSON.stringify(character));
}

export function completeQuest(state, registry, questId, player) {
  const quest = getQuestDef(registry, questId);
  if (!quest) return { ok: false, error: "unknown_quest", message: "Unknown quest." };
  const entry = state.quests?.[questId];
  if (entry?.status === "turned_in") {
    return { ok: false, error: "already_completed", message: "That task has already been rewarded." };
  }
  if (!entry || entry.status !== "active") {
    return { ok: false, error: "quest_not_active", message: "That quest is not active." };
  }
  for (const objective of quest.objectives) {
    if (!objectiveProgress(state, registry, player, questId, objective).done) {
      return { ok: false, error: "objectives_incomplete", message: "The task is not finished yet." };
    }
  }
  const clone = cloneCharacter(player);
  for (const objective of quest.objectives) {
    if (objective.type === "fetch" && objective.consume) {
      const removed = removeItem(clone, objective.itemId, objective.count);
      if (!removed.ok) return { ok: false, error: "not_enough_items", message: "You no longer have the required items." };
    }
  }
  const rewardEvents = [];
  const rewardSummary = { xp: 0, gold: 0, items: [] };
  for (const reward of quest.rewards || []) {
    if (reward.type === "xp") {
      const amount = reward.amount || 0;
      rewardSummary.xp += amount;
      rewardEvents.push(...grantXp(registry, clone, amount));
    } else if (reward.type === "gold") {
      const amount = reward.amount || 0;
      rewardSummary.gold += addGold(clone, amount);
    } else if (reward.type === "item") {
      const added = addItem(registry, clone, reward.itemId, reward.quantity || 1);
      if (!added.ok) {
        return { ok: false, error: "backpack_full", message: "Make room in your backpack before turning this in." };
      }
      const item = registry.get("items", reward.itemId);
      rewardSummary.items.push({ itemId: reward.itemId, name: item?.name || reward.itemId, quantity: reward.quantity || 1 });
    }
  }
  // Commit cloned character state back onto the live character object.
  for (const key of Object.keys(clone)) player[key] = clone[key];
  entry.status = "turned_in";
  const events = [
    {
      type: "quest_completed",
      questId,
      name: quest.name,
      rewards: rewardSummary,
      xpNeeded: xpNeededForNext(registry, player),
    },
    ...rewardEvents,
  ];
  return { ok: true, events };
}
