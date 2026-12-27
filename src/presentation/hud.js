// DOM HUD: status bars, objective tracker, action bar, equipment, backpack, log.
import { getDerivedStats, countItem, countPotions, selectPotionItem, backpackSlots } from "../player/character.js";
import { getActiveQuests, objectiveProgress, getQuestStatus } from "../player/quests.js";
import { xpNeededForNext } from "../player/progression.js";
import { EQUIP_SLOTS } from "../content/schema.js";
import {
  getAreaDef,
  manhattan,
} from "../world/areas.js";
import { findEntity } from "../sim/combat.js";

const SLOT_LABELS = {
  main_hand: "Main Hand",
  off_hand: "Off Hand",
  armor: "Armor",
  relic: "Relic",
  backpack: "Backpack",
};

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function barRow(label, cls, value, max, display) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return `<div class="bar-row">
    <span>${label}</span>
    <div class="bar-track"><div class="bar-fill ${cls}" style="width:${pct.toFixed(1)}%"></div></div>
    <span class="bar-value">${display}</span>
  </div>`;
}

export function itemStatsText(item) {
  if (!item) return "";
  const parts = [];
  if (item.weapon) {
    parts.push(`DMG ${item.weapon.minDamage}-${item.weapon.maxDamage}`);
    parts.push(`RNG ${item.weapon.rangeTiles}`);
    if (item.weapon.ammoId) parts.push(`uses ${item.weapon.ammoId}`);
  }
  if (item.stats) {
    if (item.stats.defense) parts.push(`DEF +${item.stats.defense}`);
    if (item.stats.maxHp) parts.push(`HP +${item.stats.maxHp}`);
    if (item.stats.maxMp) parts.push(`MP +${item.stats.maxMp}`);
  }
  if (item.consumable) {
    if (item.consumable.healHp) parts.push(`heals ${item.consumable.healHp} HP`);
    if (item.consumable.restoreMp) parts.push(`restores ${item.consumable.restoreMp} MP`);
  }
  return parts.join(" · ");
}

function itemGlyph(item) {
  if (!item) return "?";
  if (item.icon) return item.icon;
  const map = {
    weapon: "W",
    shield: "S",
    armor: "A",
    relic: "R",
    consumable: "C",
    ammo: "»",
    treasure: "$",
    material: "*",
  };
  return map[item.type] || "?";
}

export function createHud({ root, registry, onAction }) {
  const el = {
    log: root.getElementById("log-entries"),
    actionBar: root.getElementById("action-bar"),
    status: root.getElementById("status-panel"),
    objective: root.getElementById("objective-panel"),
    equipment: root.getElementById("equipment-panel"),
    backpack: root.getElementById("backpack-panel"),
    location: root.getElementById("location-banner"),
    target: root.getElementById("target-banner"),
    prompt: root.getElementById("world-prompt"),
    saveIndicator: root.getElementById("save-indicator"),
    toast: root.getElementById("toast"),
  };
  let toastTimer = null;

  el.actionBar.addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-action]");
    if (!btn || btn.disabled) return;
    onAction(btn.dataset.action);
  });

  el.equipment.addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-unequip]");
    if (!btn || btn.disabled) return;
    onAction({ type: "unequip", slot: btn.dataset.unequip });
  });

  el.backpack.addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-item-command]");
    if (!btn || btn.disabled) return;
    onAction({ type: btn.dataset.itemCommand, itemId: btn.dataset.itemId });
  });

  function log(text, kind = "info") {
    if (!text) return;
    const line = root.createElement("div");
    line.className = `log-line ${kind}`;
    line.textContent = text;
    el.log.appendChild(line);
    while (el.log.children.length > 140) el.log.removeChild(el.log.firstChild);
    el.log.scrollTop = el.log.scrollHeight;
  }

  function clearLog() {
    el.log.innerHTML = "";
  }

  function toast(text, duration = 2300) {
    if (!text) return;
    el.toast.textContent = text;
    el.toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.hidden = true;
    }, duration);
  }

  function setSaveIndicator(text) {
    el.saveIndicator.textContent = text || "";
  }

  function nextHint(state) {
    const active = getActiveQuests(state, registry);
    if (active.length > 0) return "";
    for (const quest of registry.all("quests")) {
      if (getQuestStatus(state, registry, quest.id) !== "available") continue;
      const npc = registry.get("npcs", quest.giverNpcId);
      let areaName = "the north road";
      for (const area of registry.all("areas")) {
        if ((area.npcs || []).some((p) => p.npcId === quest.giverNpcId)) {
          areaName = area.name;
          break;
        }
      }
      return `Speak with ${npc?.name || "the quest giver"} in ${areaName} to take on “${quest.name}”.`;
    }
    if (state.quests?.west_sovereign?.status === "turned_in") {
      return "All four regions are at peace. Every road out of Havenreach is open.";
    }
    if (state.quests?.south_regent?.status === "turned_in") {
      return "The northern, eastern and southern roads are at peace. Lanterns glow beyond the West Gate.";
    }
    if (state.quests?.east_hierophant?.status === "turned_in") {
      return "The eastern coast is at peace. The southern and western roads are open.";
    }
    if (state.quests?.q4_moonfang_alpha?.status === "turned_in") {
      return "The northern road is safe. The East Gate is open to Saltwind Shore and the eastern coast.";
    }
    return "Explore Havenreach and look for a way north.";
  }

  function renderObjectives(state) {
    const active = getActiveQuests(state, registry);
    const cards = [];
    for (const quest of active) {
      const objs = quest.objectives
        .map((o) => {
          const prog = objectiveProgress(state, registry, state.player, quest.id, o);
          return `<div class="quest-obj ${prog.done ? "done" : ""}">
            <span>${prog.done ? "✓ " : ""}${esc(o.label)}</span>
            <span class="obj-progress">${prog.current}/${prog.count}</span>
          </div>`;
        })
        .join("");
      cards.push(`<div class="quest-card">
        <div class="quest-name">${esc(quest.name)}</div>
        <div class="quest-summary">${esc(quest.summary)}</div>
        ${objs}
      </div>`);
    }
    if (cards.length > 0) {
      el.objective.innerHTML = `<div class="section-title">Current Objective</div>${cards.join("")}`;
    } else {
      const hint = nextHint(state);
      el.objective.innerHTML = `<div class="section-title">Current Objective</div>
        <div class="objective-empty">${esc(hint)}</div>`;
    }
  }

  function renderStatus(state) {
    const p = state.player;
    const vdef = registry.get("vocations", p.vocation);
    const stats = getDerivedStats(registry, p);
    const xpNeed = xpNeededForNext(registry, p);
    const xpDisplay = xpNeed === null ? "MAX" : `${p.xp}/${xpNeed}`;
    const xpPctValue = xpNeed === null ? 1 : p.xp;
    const xpPctMax = xpNeed === null ? 1 : xpNeed;
    el.status.innerHTML = `
      <div class="char-head">
        <div class="char-name">${esc(vdef?.name || p.vocation)}</div>
        <div class="char-meta">Lv ${p.level} · ${esc(vdef?.tagline || "")}</div>
      </div>
      ${barRow("HP", "hp", p.hp, stats.maxHp, `${p.hp}/${stats.maxHp}`)}
      ${barRow("MP", "mp", p.mp, stats.maxMp, `${p.mp}/${stats.maxMp}`)}
      ${barRow("XP", "xp", xpPctValue, xpPctMax, xpDisplay)}
      <div class="gold-line"><span>Gold</span><strong>${p.gold} g</strong></div>
    `;
  }

  function renderActionBar(state) {
    const p = state.player;
    const stats = getDerivedStats(registry, p);
    const vdef = registry.get("vocations", p.vocation);
    const hpCount = countPotions(p, "health");
    const mpCount = countPotions(p, "mana");
    const nextHeal = registry.get("items", selectPotionItem(p, "health"))?.consumable?.healHp || 32;
    const nextRestore = registry.get("items", selectPotionItem(p, "mana"))?.consumable?.restoreMp || 24;
    const target = state.targetId ? findEntity(state, state.targetId) : null;
    const targetName = target && target.alive ? registry.get("creatures", target.defId)?.name : null;
    const abilityButtons = (vdef?.abilities || []).slice(0, 2).map((abilityId, index) => {
      const ability = registry.get("abilities", abilityId);
      const unlock = ability?.unlockLevel || 1;
      const locked = (p.level || 1) < unlock;
      const cdTicks = Math.max(0, (state.cooldowns.abilities[abilityId] || 0) - state.tick);
      const manaOk = ability ? p.mp >= (ability.manaCost || 0) : false;
      const ammoOk = !ability?.ammoItemId || countItem(p, ability.ammoItemId) >= (ability.ammoCost || 1);
      let meta = "—";
      if (ability) {
        if (locked) meta = `Unlocks at Lv ${unlock}`;
        else if (cdTicks > 0) meta = `Ready in ${(cdTicks * 0.1).toFixed(1)}s`;
        else {
          const bits = [ability.manaCost ? `${ability.manaCost} MP` : "free"];
          if (ability.ammoItemId) {
            bits.push(`${ability.ammoCost || 1} ${registry.get("items", ability.ammoItemId)?.name || "ammo"}`);
          }
          bits.push(ability.hitAllInRange ? "all in range" : `range ${ability.rangeTiles}`);
          meta = bits.join(" · ");
        }
      }
      const canUse = Boolean(ability && !locked && cdTicks <= 0 && manaOk && ammoOk && !state.dead);
      return {
        action: index === 0 ? "ability" : "ability2",
        key: String(index + 1),
        label: ability?.name || `Ability ${index + 1}`,
        meta,
        disabled: !canUse,
        ready: canUse,
      };
    });
    const buttons = [
      {
        action: "attack",
        key: "Space",
        label: stats.basicAttackName,
        meta: `${stats.weapon.minDamage}-${stats.weapon.maxDamage} dmg · range ${stats.weapon.rangeTiles}`,
        disabled: state.dead || (state.cooldowns.basicReadyTick || 0) > state.tick,
        ready: !state.dead && (state.cooldowns.basicReadyTick || 0) <= state.tick,
      },
      ...abilityButtons,
      {
        action: "health_potion",
        key: "3",
        label: "Health Potion",
        meta: `x${hpCount} · +${nextHeal} HP`,
        disabled: state.dead || hpCount <= 0,
        ready: hpCount > 0,
      },
      {
        action: "mana_potion",
        key: "4",
        label: "Mana Potion",
        meta: `x${mpCount} · +${nextRestore} MP`,
        disabled: state.dead || mpCount <= 0,
        ready: mpCount > 0,
      },
      {
        action: "cycle_target",
        key: "Tab",
        label: targetName || "Next Target",
        meta: targetName ? "cycling enemies" : "select enemy",
        disabled: Boolean(state.dead),
        ready: Boolean(targetName),
      },
      {
        action: "interact",
        key: "E",
        label: "Interact",
        meta: "Talk / read / open",
        disabled: Boolean(state.dead),
        ready: false,
      },
    ];
    el.actionBar.innerHTML = buttons
      .map(
        (b) => `<button type="button" class="action-btn ${b.ready ? "ready" : ""}" data-action="${b.action}" ${
          b.disabled ? "disabled" : ""
        } title="${esc(b.meta)}">
          <span class="key">${esc(b.key)}</span>
          <span class="action-label">${esc(b.label)}</span>
          <span class="action-meta">${esc(b.meta)}</span>
        </button>`
      )
      .join("");
  }

  function renderEquipment(state) {
    const p = state.player;
    const rows = EQUIP_SLOTS.map((slot) => {
      const itemId = p.equipment[slot];
      const item = itemId ? registry.get("items", itemId) : null;
      if (!item) {
        return `<div class="slot-row"><span class="slot-label">${SLOT_LABELS[slot]}</span><span class="slot-item empty">—</span></div>`;
      }
      const stats = itemStatsText(item);
      return `<div class="slot-row">
        <span class="slot-label">${SLOT_LABELS[slot]}</span>
        <span class="slot-item" title="${esc(item.description)}">${esc(item.name)} ${
          stats ? `<span class="slot-stats">(${esc(stats)})</span>` : ""
        }</span>
        <button type="button" class="btn small ghost" data-unequip="${slot}" ${state.dead ? "disabled" : ""}>Take off</button>
      </div>`;
    }).join("");
    el.equipment.innerHTML = `<div class="section-title">Worn Equipment</div>${rows}`;
  }

  function renderBackpack(state) {
    const p = state.player;
    const cap = backpackSlots(registry);
    if (p.inventory.length === 0) {
      el.backpack.innerHTML = `<div class="section-title">Backpack <span class="muted">0/${cap}</span></div>
        <div class="objective-empty">Empty. Loot from creatures and chests lands here.</div>`;
      return;
    }
    const rows = p.inventory
      .map((entry) => {
        const item = registry.get("items", entry.itemId);
        if (!item) return "";
        const equipTypes = ["weapon", "shield", "armor", "relic"];
        const canEquip = equipTypes.includes(item.type) && !(Array.isArray(item.vocations) && !item.vocations.includes(p.vocation));
        let btn = "";
        if (item.type === "consumable") {
          btn = `<button type="button" class="btn small ghost" data-item-command="use_item" data-item-id="${esc(entry.itemId)}" ${
            state.dead ? "disabled" : ""
          }>Use</button>`;
        } else if (canEquip) {
          btn = `<button type="button" class="btn small ghost" data-item-command="equip" data-item-id="${esc(entry.itemId)}" ${
            state.dead ? "disabled" : ""
          }>Equip</button>`;
        }
        const stats = itemStatsText(item);
        return `<div class="pack-row" title="${esc(item.description || "")}">
          <span class="pack-glyph">${esc(itemGlyph(item))}</span>
          <span class="pack-info">
            <div class="pack-name">${esc(item.name)}${entry.quantity > 1 ? ` ×${entry.quantity}` : ""}</div>
            <div class="pack-meta">${esc(stats || `${item.type} · ${item.value} g`)}</div>
          </span>
          ${btn}
        </div>`;
      })
      .join("");
    el.backpack.innerHTML = `<div class="section-title">Backpack <span class="muted">${p.inventory.length}/${cap}</span></div>
      <div class="backpack-list">${rows}</div>`;
  }

  function renderWorldPrompt(state) {
    const area = getAreaDef(registry, state.areaId);
    const px = state.playerPos.x;
    const py = state.playerPos.y;
    let prompt = "";
    if (area) {
      const nearNpc = (area.npcs || []).find((p) => manhattan(px, py, p.x, p.y) <= 1);
      const nearObj = (area.objects || []).find((o) => manhattan(px, py, o.x, o.y) <= 1);
      const nearFriend = state.entities.find(
        (e) => e.alive && manhattan(px, py, e.x, e.y) <= 1 && registry.get("creatures", e.defId)?.disposition === "friendly"
      );
      const nearTransition = (area.transitions || []).find((t) => manhattan(px, py, t.x, t.y) <= 1);
      if (nearNpc) {
        const npc = registry.get("npcs", nearNpc.npcId);
        prompt = `<strong>E</strong> Talk to ${esc(npc?.name || nearNpc.npcId)}`;
      } else if (nearObj) {
        const verb = nearObj.type === "chest" ? "Open" : "Read";
        prompt = `<strong>E</strong> ${verb} ${esc(nearObj.name)}`;
      } else if (nearFriend) {
        prompt = `<strong>E</strong> Greet ${esc(registry.get("creatures", nearFriend.defId)?.name || "creature")}`;
      } else if (nearTransition) {
        prompt = nearTransition.blocked
          ? `<strong>Sealed</strong> ${esc(nearTransition.label)}`
          : `<strong>Walk into</strong> ${esc(nearTransition.label)}`;
      } else {
        prompt = `<strong>E</strong> Interact · <strong>Tab</strong> Target · Click an enemy to select it`;
      }
    }
    el.prompt.innerHTML = prompt;
  }

  function renderTarget(state) {
    const entity = state.targetId ? findEntity(state, state.targetId) : null;
    if (!entity || !entity.alive) {
      el.target.hidden = true;
      return;
    }
    const def = registry.get("creatures", entity.defId);
    if (!def) {
      el.target.hidden = true;
      return;
    }
    el.target.hidden = false;
    el.target.innerHTML = `<div class="target-name"><span>${esc(def.name)}</span><span>Lv ${def.level}</span></div>
      <div class="target-hp">HP ${entity.hp}/${entity.maxHp}</div>`;
  }

  function renderLocation(state) {
    const area = getAreaDef(registry, state.areaId);
    if (!area) return;
    el.location.innerHTML = `<span class="loc-name">${esc(area.name)}</span><span class="loc-danger">${esc(area.dangerLabel)}</span>`;
  }

  function update(state) {
    if (!state) return;
    renderStatus(state);
    renderObjectives(state);
    renderActionBar(state);
    renderEquipment(state);
    renderBackpack(state);
    renderTarget(state);
    renderLocation(state);
    renderWorldPrompt(state);
  }

  return {
    update,
    log,
    clearLog,
    toast,
    setSaveIndicator,
  };
}
