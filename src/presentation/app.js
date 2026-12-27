// Browser orchestration: session lifecycle, fixed-tick loop, event handling, overlays,
// autosave wiring. Entry point stays in main.js.
import { createGame, dispatchCommand, tickGame, drainEvents, TICK_MS } from "../sim/game.js";
import {
  saveToStorage,
  readSnapshotFromStorage,
  loadGameFromStorage,
  clearSave,
} from "../persistence/save.js";
import { getDerivedStats, selectPotionItem } from "../player/character.js";
import {
  getAreaDef,
  getNpcPlacementAt,
  getObjectAt,
  manhattan,
} from "../world/areas.js";
import { findEntity } from "../sim/combat.js";
import { createHud } from "./hud.js";
import { createOverlays } from "./overlays.js";
import { createRenderer } from "./renderer.js";
import { createInput } from "./input.js";
import { formatEvent } from "./format.js";
import { createAudio } from "./audio.js";

const SAVE_EVENTS = new Set([
  "area_changed",
  "entity_died",
  "loot",
  "xp_gained",
  "level_up",
  "quest_accepted",
  "quest_progress",
  "quest_completed",
  "chest_opened",
  "item_bought",
  "item_sold",
  "item_equipped",
  "item_unequipped",
  "item_used",
  "temple_healed",
  "respawned",
  "player_died",
]);

function safeStorage(win) {
  try {
    const storage = win.localStorage;
    const testKey = "lok.lodalite.com.storage-test";
    storage.setItem(testKey, "1");
    storage.removeItem(testKey);
    return storage;
  } catch {
    return null;
  }
}

export function createApp({ registry, document: doc = document, window: win = window } = {}) {
  const storage = safeStorage(win);
  let state = null;
  let overlayOpen = false;
  let modalContext = null;
  let lastFrame = 0;
  let accumulator = 0;
  let lastHudUpdate = 0;
  let lastSaveTime = 0;
  let lastFootPos = null;
  const audio = createAudio();
  const AUDIO_PREF_KEY = "lok.lodalite.com.audio.v1";
  const soundBtn = doc.getElementById("sound-btn");
  const portraitCanvas = doc.getElementById("portrait-canvas");
  if (storage && storage.getItem(AUDIO_PREF_KEY) === "off") audio.setEnabled(false);

  function updateSoundButton() {
    if (!soundBtn) return;
    const enabled = audio.isEnabled();
    const label = enabled ? "Sound: On" : "Sound: Off";
    soundBtn.classList.toggle("is-off", !enabled);
    soundBtn.setAttribute("aria-pressed", enabled ? "true" : "false");
    soundBtn.setAttribute("aria-label", label);
    soundBtn.setAttribute("title", label);
  }
  updateSoundButton();
  soundBtn?.addEventListener("click", () => {
    audio.unlock();
    const next = audio.setEnabled(!audio.isEnabled());
    if (storage) {
      try {
        storage.setItem(AUDIO_PREF_KEY, next ? "on" : "off");
      } catch {
        // ignore storage errors
      }
    }
    updateSoundButton();
    if (next) audio.play("ui");
  });
  win.addEventListener("pointerdown", () => audio.unlock(), { passive: true });
  win.addEventListener("keydown", () => audio.unlock(), { passive: true });
  doc.addEventListener("click", (event) => {
    if (event.target.closest && event.target.closest("button")) audio.play("ui");
  });

  const appRoot = doc.getElementById("app");
  const canvas = doc.getElementById("game-canvas");
  const renderer = createRenderer({ canvas, registry });
  const hud = createHud({ root: doc, registry, onAction: handleHudAction });
  const overlays = createOverlays({ root: doc, registry, getState: () => state });
  const input = createInput({
    canvas,
    canControl: () => Boolean(state) && !overlayOpen && !state.dead,
    actions: {
      onMove: (dx, dy) => {
        if (!state || state.dead) return;
        dispatchCommand(state, registry, { type: "set_move", dx, dy });
      },
      onAction: (action) => handleHudAction(action),
      onEscape: handleEscape,
      onCancelHeld: () => {
        input.clearHeld();
        if (state && !state.dead) {
          dispatchCommand(state, registry, { type: "set_move", dx: 0, dy: 0 });
        }
      },
      onCanvasClick: handleCanvasClick,
    },
  });

  doc.getElementById("help-btn")?.addEventListener("click", () => openHelp());
  doc.getElementById("title-btn")?.addEventListener("click", () => {
    if (overlayOpen) return;
    openStartOverlay();
  });

  function persistNow({ silent = true } = {}) {
    if (!state) return;
    if (!storage) {
      if (!silent) hud.toast("This browser blocks local saves.");
      hud.setSaveIndicator("Save unavailable");
      return;
    }
    const res = saveToStorage(storage, state, { now: Date.now() });
    if (res.ok) {
      lastSaveTime = performance.now();
      hud.setSaveIndicator("Saved");
      if (!silent) hud.toast("Progress saved locally.");
    } else {
      hud.setSaveIndicator("Save failed");
    }
  }

  function resetInputAndPauseMovement() {
    input.clearHeld();
    if (state && !state.dead) {
      dispatchCommand(state, registry, { type: "set_move", dx: 0, dy: 0 });
    }
  }

  function openHelp() {
    if (overlayOpen) return;
    overlayOpen = true;
    modalContext = { type: "help" };
    resetInputAndPauseMovement();
    overlays.showHelp({ onClose: closeOverlay });
  }

  function closeOverlay() {
    overlays.close();
    overlayOpen = false;
    modalContext = null;
    input.clearHeld();
    updateUi();
  }

  function handleEscape() {
    if (!overlayOpen) {
      if (state && !state.dead) openHelp();
      return;
    }
    const type = overlays.getType();
    if (type === "defeat" || type === "start" || type === "vocation") return;
    if (type === "shop" || type === "dialogue" || type === "notice" || type === "help") {
      closeOverlay();
    }
  }

  function saveInfoFromSnapshot(snapshot) {
    if (!snapshot) return "";
    const v = registry.get("vocations", snapshot.player?.vocation);
    const area = getAreaDef(registry, snapshot.areaId);
    const hp = snapshot.dead ? "fallen" : `${snapshot.player?.hp ?? "?"} HP`;
    return `${v?.name || "Adventurer"} · Level ${snapshot.player?.level || 1} · ${area?.name || "Havenreach"} · ${
      snapshot.player?.gold ?? 0
    } gold · ${hp}`;
  }

  function openStartOverlay() {
    if (state) persistNow({ silent: true });
    appRoot?.classList.toggle("title-screen", !state);
    overlayOpen = true;
    modalContext = { type: "start" };
    resetInputAndPauseMovement();
    audio.setAmbient(state ? getAreaDef(registry, state.areaId)?.theme || "town" : "title");
    const read = storage ? readSnapshotFromStorage(storage) : { ok: false };
    const snapshot = read.ok ? read.snapshot : null;
    overlays.showStart({
      hasSave: Boolean(snapshot),
      saveInfo: saveInfoFromSnapshot(snapshot),
      onContinue: continueGame,
      onNewGame: newGameFlow,
    });
  }

  function newGameFlow() {
    overlayOpen = true;
    modalContext = { type: "vocation" };
    overlays.showVocationSelect({
      onChoose: (vocationId) => beginNewGame(vocationId),
      onCancel: openStartOverlay,
    });
  }

  function beginNewGame(vocationId) {
    let fresh;
    try {
      const seed = ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1;
      fresh = createGame(registry, { seed, vocation: vocationId });
    } catch (error) {
      hud.toast(`Could not start game: ${error.message || error}`);
      return;
    }
    clearSave(storage);
    startSession(fresh, { fresh: true });
  }

  function continueGame() {
    if (!storage) {
      newGameFlow();
      return;
    }
    const res = loadGameFromStorage(registry, storage);
    if (!res.ok) {
      hud.toast("That save could not be loaded. Starting a new game.");
      clearSave(storage);
      newGameFlow();
      return;
    }
    startSession(res.state, { warnings: res.warnings });
  }

  function startSession(newState, opts = {}) {
    state = newState;
    appRoot?.classList.remove("title-screen");
    overlays.close();
    overlayOpen = false;
    modalContext = null;
    input.clearHeld();
    accumulator = 0;
    lastHudUpdate = 0;
    lastFootPos = null;
    renderer.reset();
    hud.clearLog();
    const area = getAreaDef(registry, state.areaId);
    audio.setAmbient(area?.theme || "town");
    hud.log(`${area?.name || "Havenreach"} — ${area?.dangerLabel || ""}`, "system");
    if (area?.ambientText) hud.log(area.ambientText, "system");
    hud.log("WASD/Arrows move · Space attack · 1/2 abilities · 3/4 potions · E interact · Tab target.", "system");
    if (opts.warnings?.length) {
      for (const warning of opts.warnings) hud.log(warning, "warn");
    }
    processEvents();
    updateUi();
    persistNow({ silent: true });
    hud.toast(opts.fresh ? "Welcome to Havenreach." : "Welcome back.", 1800);
  }

  function processEvents() {
    if (!state) return;
    const events = drainEvents(state);
    if (events.length === 0) return;
    renderer.pushEvents(events, state);
    let shouldSave = false;
    for (const ev of events) {
      for (const line of formatEvent(ev, { registry, state })) {
        hud.log(line.text, line.kind);
      }
      if (SAVE_EVENTS.has(ev.type)) {
        if (ev.type === "area_changed" && ev.initial) {
          // initial event does not need an extra save
        } else {
          shouldSave = true;
        }
      }
      switch (ev.type) {
        case "area_changed":
          audio.setAmbient(getAreaDef(registry, ev.areaId)?.theme || "town");
          break;
        case "damage":
          if (ev.targetId === "player") audio.play("hurt");
          else if (/fire|cinder/i.test(ev.abilityName || "")) audio.play("fire");
          else if (/heavy/i.test(ev.abilityName || "")) audio.play("heavy");
          else if (/shot|bolt/i.test(ev.abilityName || "")) audio.play("bow");
          else audio.play("hit");
          break;
        case "heal":
          audio.play("heal");
          break;
        case "entity_died":
          audio.play("death");
          break;
        case "level_up":
          audio.play("levelup");
          break;
        case "loot":
        case "item_bought":
        case "item_sold":
          audio.play("coin");
          break;
        case "chest_opened":
          audio.play("chest");
          break;
        case "item_used":
          if (ev.healedHp > 0 || ev.restoredMp > 0) audio.play("potion");
          break;
        case "quest_accepted":
        case "quest_completed":
          audio.play("quest");
          break;
        case "player_died":
          audio.play("death");
          break;
        case "respawned":
        case "temple_healed":
          audio.play("heal");
          break;
        case "telegraph":
          audio.play("telegraph");
          break;
        case "boss_enraged":
          audio.play("heavy");
          audio.play("telegraph");
          break;
        case "attack_evaded":
          audio.play("miss");
          break;
        case "blocked":
        case "not_enough_gold":
        case "backpack_full":
        case "not_enough_mana":
        case "out_of_ammo":
        case "cannot_use":
          audio.play("error");
          break;
        default:
          break;
      }
      if (ev.type === "interaction") {
        openDialogue(ev);
      } else if (ev.type === "sign_read") {
        openNotice({ title: ev.name, subtitle: "Inscribed sign", lines: ev.lines });
      } else if (ev.type === "player_died") {
        openDefeat(ev);
      } else if (ev.type === "chest_opened") {
        const parts = [];
        if (ev.gold > 0) parts.push(`${ev.gold} gold`);
        for (const it of ev.items || []) parts.push(`${it.name}${it.quantity > 1 ? ` x${it.quantity}` : ""}`);
        hud.toast(`${ev.name}: ${parts.join(", ") || "empty"}`, 2600);
      }
    }
    if (shouldSave) persistNow({ silent: true });
  }

  function openDialogue(interaction) {
    overlayOpen = true;
    modalContext = { type: "dialogue", interaction };
    resetInputAndPauseMovement();
    overlays.showDialogue(interaction, {
      onAction: handleDialogueAction,
      onClose: closeOverlay,
    });
  }

  function openNotice({ title, subtitle, lines }) {
    overlayOpen = true;
    modalContext = { type: "notice" };
    resetInputAndPauseMovement();
    overlays.showNotice({ title, subtitle, lines }, { onClose: closeOverlay });
  }

  function openDefeat(ev) {
    overlayOpen = true;
    modalContext = { type: "defeat" };
    input.clearHeld();
    overlays.showDefeat({ areaName: ev.areaName }, { onRespawn: respawnPlayer });
    persistNow({ silent: true });
  }

  function handleDialogueAction(action, _interaction) {
    if (action.id === "open_shop") {
      const shop = registry.get("shops", action.shopId);
      if (!shop) {
        closeOverlay();
        return;
      }
      modalContext = { type: "shop", shopId: shop.id };
      overlays.showShop(shop.id, { onCommand: handleShopCommand, onClose: closeOverlay });
      return;
    }
    closeOverlay();
    if (action.id === "accept_quest") {
      dispatchCommand(state, registry, { type: "accept_quest", questId: action.questId });
    } else if (action.id === "complete_quest") {
      dispatchCommand(state, registry, { type: "complete_quest", questId: action.questId });
    } else if (action.id === "heal") {
      dispatchCommand(state, registry, { type: "heal_at_temple", npcId: action.npcId });
    }
    processEvents();
    updateUi();
  }

  function handleShopCommand(command) {
    dispatchCommand(state, registry, command);
    processEvents();
    overlays.refresh();
    updateUi();
  }

  function respawnPlayer() {
    overlays.close();
    overlayOpen = false;
    modalContext = null;
    input.clearHeld();
    dispatchCommand(state, registry, { type: "respawn" });
    processEvents();
    updateUi();
    persistNow({ silent: true });
  }

  function handleHudAction(action) {
    if (!state) return;
    if (typeof action === "object") {
      if (overlayOpen || state.dead) return;
      dispatchCommand(state, registry, action);
      processEvents();
      updateUi();
      return;
    }
    if (action === "escape") {
      handleEscape();
      return;
    }
    if (action === "help") {
      openHelp();
      return;
    }
    if (overlayOpen || state.dead) return;
    const vdef = registry.get("vocations", state.player.vocation);
    switch (action) {
      case "attack":
        dispatchCommand(state, registry, { type: "attack" });
        break;
      case "ability":
      case "ability2": {
        const abilityId = vdef?.abilities?.[action === "ability2" ? 1 : 0];
        if (abilityId) dispatchCommand(state, registry, { type: "ability", abilityId });
        break;
      }
      case "health_potion": {
        const itemId = selectPotionItem(state.player, "health") || "health_potion";
        dispatchCommand(state, registry, { type: "use_item", itemId });
        break;
      }
      case "mana_potion": {
        const itemId = selectPotionItem(state.player, "mana") || "mana_potion";
        dispatchCommand(state, registry, { type: "use_item", itemId });
        break;
      }
      case "interact":
        dispatchCommand(state, registry, { type: "interact" });
        break;
      case "cycle_target":
        dispatchCommand(state, registry, { type: "cycle_target" });
        break;
      default:
        return;
    }
    processEvents();
    updateUi();
  }

  function handleCanvasClick(event) {
    if (!state || overlayOpen || state.dead) return;
    const tile = renderer.screenToTile(event.clientX, event.clientY);
    if (!tile) return;
    const entity = state.entities.find((e) => e.alive && e.x === tile.x && e.y === tile.y);
    const adjacent = manhattan(state.playerPos.x, state.playerPos.y, tile.x, tile.y) <= 1;
    if (entity) {
      const def = registry.get("creatures", entity.defId);
      if (def?.disposition === "friendly") {
        if (adjacent) {
          dispatchCommand(state, registry, { type: "interact", targetId: entity.id });
          processEvents();
        } else {
          hud.toast(`Move next to ${def.name} to greet it.`);
        }
      } else {
        dispatchCommand(state, registry, { type: "select_target", entityId: entity.id });
        processEvents();
      }
      updateUi();
      return;
    }
    const placement = getNpcPlacementAt(registry, state.areaId, tile.x, tile.y);
    if (placement) {
      const npc = registry.get("npcs", placement.npcId);
      if (adjacent) {
        dispatchCommand(state, registry, { type: "interact", targetId: placement.npcId });
        processEvents();
      } else {
        hud.toast(`Move next to ${npc?.name || "them"} to talk.`);
      }
      updateUi();
      return;
    }
    const object = getObjectAt(registry, state.areaId, tile.x, tile.y);
    if (object) {
      if (adjacent) {
        dispatchCommand(state, registry, { type: "interact", targetId: object.id });
        processEvents();
      } else {
        hud.toast(`Move next to ${object.name} to interact.`);
      }
      updateUi();
    }
  }

  function updateUi() {
    if (!state) return;
    hud.update(state);
    renderer.drawPortrait(portraitCanvas, state);
  }

  function frame(now) {
    if (!lastFrame) lastFrame = now;
    const dt = Math.min(250, Math.max(0, now - lastFrame));
    lastFrame = now;
    if (state && !overlayOpen) {
      accumulator += dt;
      let steps = 0;
      while (accumulator >= TICK_MS && steps < 5 && !overlayOpen) {
        accumulator -= TICK_MS;
        steps++;
        tickGame(state, registry);
        processEvents();
        if (overlayOpen) break;
      }
      if (accumulator > TICK_MS * 3) accumulator = 0;
      if (now - lastHudUpdate > 90) {
        updateUi();
        lastHudUpdate = now;
      }
      if (now - lastSaveTime > 5000) {
        persistNow({ silent: true });
      }
      if (state.dead && overlays.getType() !== "defeat") {
        processEvents();
        if (overlays.getType() !== "defeat") {
          openDefeat({ areaName: getAreaDef(registry, state.areaId)?.name || "the wilds" });
        }
      }
      const footPos = `${state.playerPos.x},${state.playerPos.y}`;
      if (!state.dead && lastFootPos !== footPos) {
        if (lastFootPos !== null) audio.play("step");
        lastFootPos = footPos;
      }
    }
    renderer.render(state, now);
    win.requestAnimationFrame(frame);
  }

  win.addEventListener("beforeunload", () => persistNow({ silent: true }));
  doc.addEventListener("visibilitychange", () => {
    if (doc.hidden) persistNow({ silent: true });
  });

  function start() {
    renderer.render(null, 0);
    appRoot?.classList.add("title-screen");
    openStartOverlay();
    win.requestAnimationFrame(frame);
  }

  // Read-only QA hook mirroring Lodalite test-hook conventions.
  win.__LOKARTA_TEST__ = {
    getState: () => state,
    getRegistry: () => registry,
    getOverlayType: () => overlays.getType(),
    isOverlayOpen: () => overlayOpen,
    dispatch: (command) => {
      if (!state) return null;
      const res = dispatchCommand(state, registry, command);
      processEvents();
      updateUi();
      return res;
    },
  };

  return { start };
}
