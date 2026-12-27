// NPC / object / friendly-creature interaction and no-combat dialogue payloads.
// Pure module; pushes events to state.events.
import {
  manhattan,
  getAreaDef,
  findNpcPlacement,
  getNpcPlacementAt,
  getObjectAt,
  findObject,
} from "../world/areas.js";
import {
  getQuestStatus,
  getActiveQuests,
  objectiveProgress,
  isQuestComplete,
  recordTalk,
  recordInteract,
} from "../player/quests.js";
import { addItem } from "../player/character.js";
import { rollLoot, grantLoot } from "./combat.js";
import { emit, emitError } from "./events.js";

export function findAdjacentInteractable(state, registry, requestedId) {
  const area = getAreaDef(registry, state.areaId);
  if (!area) return null;
  const px = state.playerPos.x;
  const py = state.playerPos.y;
  const candidates = [];
  for (const placement of area.npcs || []) {
    const dist = manhattan(px, py, placement.x, placement.y);
    if (dist > 1) continue;
    const npc = registry.get("npcs", placement.npcId);
    if (!npc) continue;
    candidates.push({ kind: "npc", dist, priority: 0, id: npc.id, npc });
  }
  for (const obj of area.objects || []) {
    const dist = manhattan(px, py, obj.x, obj.y);
    if (dist > 1) continue;
    candidates.push({ kind: "object", dist, priority: 1, id: obj.id, object: obj });
  }
  for (const entity of state.entities) {
    if (!entity.alive) continue;
    const dist = manhattan(px, py, entity.x, entity.y);
    if (dist > 1) continue;
    const def = registry.get("creatures", entity.defId);
    if (!def || def.disposition !== "friendly") continue;
    candidates.push({ kind: "creature", dist, priority: 2, id: entity.id, entity, def });
  }
  if (requestedId) {
    return candidates.find((c) => c.id === requestedId) || null;
  }
  candidates.sort((a, b) => a.dist - b.dist || a.priority - b.priority || a.id.localeCompare(b.id));
  return candidates[0] || null;
}

function defaultDialogueLines(registry, npc) {
  const dialogue = registry.get("dialogues", npc.dialogueId);
  return Array.isArray(dialogue?.lines) ? [...dialogue.lines] : [];
}

export function buildNpcInteraction(state, registry, npc, talkEvents = []) {
  const player = state.player;
  const questLines = [];
  const actions = [];
  let questLineAdded = false;

  for (const quest of registry.all("quests")) {
    const isGiver = quest.giverNpcId === npc.id;
    const isTurnIn = quest.turnInNpcId === npc.id;
    if (!isGiver && !isTurnIn) continue;
    const status = getQuestStatus(state, registry, quest.id);
    if (status === "available" && isGiver) {
      questLines.push(...quest.offerText);
      actions.push({ id: "accept_quest", questId: quest.id, label: `Accept: ${quest.name}` });
      questLineAdded = true;
    } else if (status === "active") {
      const complete = isQuestComplete(state, registry, player, quest.id);
      if (complete && isTurnIn) {
        questLines.push(...quest.completeText);
        actions.push({ id: "complete_quest", questId: quest.id, label: `Turn in: ${quest.name}` });
        questLineAdded = true;
      } else if (isGiver) {
        questLines.push(...quest.progressText);
        questLineAdded = true;
      } else if (isTurnIn) {
        questLines.push(...quest.progressText);
        questLineAdded = true;
      }
    } else if (status === "turned_in") {
      if (isTurnIn || isGiver) {
        questLines.push(...quest.turnedInText);
        questLineAdded = true;
      }
    }
  }

  // Active quests that ask the player to talk to this NPC.
  for (const quest of getActiveQuests(state, registry)) {
    const relevant = quest.objectives.some((o) => o.type === "talk" && o.targetId === npc.id);
    if (!relevant) continue;
    if (npc.id === quest.giverNpcId || npc.id === quest.turnInNpcId) continue;
    const complete = isQuestComplete(state, registry, player, quest.id);
    if (!complete) {
      questLines.push(...quest.progressText);
      questLineAdded = true;
    }
  }

  const lines = [];
  if (questLineAdded) {
    lines.push(...questLines);
  } else {
    const base = defaultDialogueLines(registry, npc);
    lines.push(...base);
    if (questLines.length > 0) lines.push(...questLines);
  }

  const shop = npc.shopId ? registry.get("shops", npc.shopId) : null;
  if (shop) {
    actions.push({ id: "open_shop", shopId: shop.id, label: `Browse ${shop.name}` });
  }
  if (npc.role === "temple") {
    const healLabels = {
      tide_sister_mira: "Rest at the Tide shrine (full heal)",
      mender_ysolde: "Rest at the Steamclinic (full heal)",
      springkeeper_niamh: "Rest at the Moonwell (full heal)",
    };
    actions.push({ id: "heal", npcId: npc.id, label: healLabels[npc.id] || "Rest at the Dawn altar (full heal)" });
  }
  // De-duplicate actions by id + questId/shopId.
  const seen = new Set();
  const uniqueActions = [];
  for (const action of actions) {
    const key = `${action.id}:${action.questId || action.shopId || action.npcId || ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueActions.push(action);
  }
  return { lines, actions: uniqueActions, shopId: shop ? shop.id : null, role: npc.role };
}

export function interactWithNpc(state, registry, npc) {
  const talkEvents = recordTalk(state, registry, npc.id);
  for (const ev of talkEvents) emit(state, ev);
  const payload = buildNpcInteraction(state, registry, npc, talkEvents);
  emit(state, {
    type: "interaction",
    kind: "npc",
    npcId: npc.id,
    name: npc.name,
    lines: payload.lines,
    actions: payload.actions,
    shopId: payload.shopId,
    role: payload.role,
  });
}

export function interactWithObject(state, registry, areaId, object) {
  const area = getAreaDef(registry, state.areaId);
  if (object.type === "sign") {
    for (const ev of recordInteract(state, registry, object.id)) emit(state, ev);
    emit(state, {
      type: "sign_read",
      areaId: state.areaId,
      objectId: object.id,
      name: object.name,
      lines: object.lines || [],
    });
    return;
  }
  if (object.type === "chest") {
    const flagKey = `object:${state.areaId}:${object.id}`;
    if (state.flags[flagKey]) {
      emitError(state, "message", `${object.name} is already empty.`);
      return;
    }
    const rolled = rollLoot(state, registry, object.lootTable);
    // Check backpack capacity for every rolled item before opening the chest, so
    // nothing is destroyed when the backpack is full.
    const trial = { inventory: JSON.parse(JSON.stringify(state.player.inventory)) };
    for (const item of rolled.items) {
      if (!addItem(registry, trial, item.itemId, item.quantity).ok) {
        emitError(state, "backpack_full", `Make room in your backpack before opening ${object.name}.`);
        return;
      }
    }
    state.flags[flagKey] = true;
    for (const ev of recordInteract(state, registry, object.id)) emit(state, ev);
    const gained = grantLoot(state, registry, state.player, rolled);
    emit(state, {
      type: "chest_opened",
      areaId: state.areaId,
      objectId: object.id,
      name: object.name,
      gold: gained.gold,
      items: gained.items,
      lost: gained.lost,
    });
  }
}

export function interactWithFriendlyCreature(state, registry, entity) {
  const def = registry.get("creatures", entity.defId);
  const lines = Array.isArray(def.talkLines) && def.talkLines.length > 0
    ? def.talkLines
    : ["It regards you quietly."];
  emit(state, {
    type: "interaction",
    kind: "creature",
    entityId: entity.id,
    name: def.name,
    lines: [...lines],
    actions: [],
  });
}

export function interact(state, registry, requestedId) {
  const target = findAdjacentInteractable(state, registry, requestedId);
  if (!target) {
    emitError(state, "no_target", "Nothing within reach to interact with.");
    return { ok: false, error: "no_target" };
  }
  if (target.kind === "npc") {
    interactWithNpc(state, registry, target.npc);
    return { ok: true, kind: "npc", id: target.id };
  }
  if (target.kind === "object") {
    interactWithObject(state, registry, state.areaId, target.object);
    return { ok: true, kind: "object", id: target.id };
  }
  interactWithFriendlyCreature(state, registry, target.entity);
  return { ok: true, kind: "creature", id: target.id };
}
