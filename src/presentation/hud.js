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

function itemIconSvg(item) {
  const type = item?.type || "material";
  const wrap = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
  if (type === "consumable") {
    return wrap('<path d="M9 3h6"/><path d="M10 3v5l-5 8a3 3 0 0 0 2.5 5h9A3 3 0 0 0 19 16l-5-8V3"/><path d="M7.5 15h9"/>');
  }
  if (type === "ammo") return wrap('<path d="M4 20L20 4"/><path d="M13 4h7v7"/><path d="M4 15l5 5"/>');
  if (type === "shield") return wrap('<path d="M12 3l8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6z"/><path d="M12 7v10"/>');
  if (type === "armor") return wrap('<path d="M8 4l4 2 4-2 4 4-3 3v9H7v-9L4 8z"/><path d="M12 6v14"/>');
  if (type === "relic") return wrap('<circle cx="12" cy="14" r="5"/><path d="M9 7l3-4 3 4-3 3z"/>');
  if (type === "treasure") return wrap('<path d="M12 3l7 5-7 13L5 8z"/><path d="M5 8h14"/><path d="M9 8l3 13 3-13"/>');
  if (type === "material") return wrap('<path d="M12 3l7 5-2 10-5 3-5-3L5 8z"/><path d="M12 3v18"/><path d="M5 8l7 4 7-4"/>');
  if (type === "weapon") {
    if (item.weapon?.ammoId) {
      return wrap('<path d="M5 5c7 0 13 6 13 13"/><path d="M5 5l13 13"/><path d="M18 18l-3-1 2-2"/>');
    }
    if (/staff/i.test(item.id || "")) {
      return wrap('<path d="M6 21l9-14"/><circle cx="17" cy="6" r="3"/><path d="M14 7l-2 4"/>');
    }
    if (/mace|maul|hammer/i.test(item.id || "")) {
      return wrap('<path d="M5 20l8-8"/><path d="M12 11l5-5"/><path d="M14 5l5-1-1 5-3 1z"/>');
    }
    return wrap('<path d="M4 20l3-2 11-11 1-4-4 1L4 15l-2 3z"/><path d="M13 6l5 5"/><path d="M3 21l3-4"/>');
  }
  return wrap('<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 9h6v6H9z"/>');
}

function itemIconClass(item) {
  if (!item) return "icon-generic";
  if (item.type === "consumable") return item.consumable?.healHp ? "icon-health" : "icon-mana";
  return `icon-${item.type}`;
}

function abilityIconSvg(abilityId) {
  const wrap = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
  if (/cleave/i.test(abilityId)) return wrap('<path d="M4 18c4-8 10-12 16-14"/><path d="M4 12c4-6 9-8 14-9"/><path d="M8 20c5-5 9-9 12-14"/>');
  if (/heavy/i.test(abilityId)) return wrap('<path d="M4 20l4-3 10-10 1-4-4 1L5 14l-2 4z"/><path d="M13 6l5 5"/><path d="M3 21l3-4"/>');
  if (/volley/i.test(abilityId)) return wrap('<path d="M5 19L19 5"/><path d="M8 20L21 8"/><path d="M2 16L15 3"/><path d="M15 4h5v5"/>');
  if (/power|shot/i.test(abilityId)) return wrap('<path d="M5 5c7 0 13 6 13 13"/><path d="M5 5l13 13"/><path d="M18 18l-3-1 2-2"/>');
  if (/frost/i.test(abilityId)) return wrap('<path d="M12 3v18M4 7l16 10M20 7L4 17"/><path d="M9 5l3 2 3-2M9 19l3-2 3 2"/>');
  if (/fire/i.test(abilityId)) return wrap('<path d="M12 3c3 4 5 6 5 10a5 5 0 0 1-10 0c0-2 1-4 2-5 0 2 1 3 2 3 0-3 0-5 1-8z"/>');
  if (/heal/i.test(abilityId)) return wrap('<path d="M9 4h6v5h5v6h-5v5H9v-5H4V9h5z"/>');
  if (/dawn|smite/i.test(abilityId)) return wrap('<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>');
  return wrap('<path d="M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2 8 12.7 4 8.8 9.5 8z"/>');
}

function abilityIconClass(abilityId) {
  if (/heavy|cleave/i.test(abilityId)) return "icon-melee";
  if (/power|volley/i.test(abilityId)) return "icon-ranged";
  if (/fire|frost/i.test(abilityId)) return "icon-magic";
  return "icon-holy";
}

export function createHud({ root, registry, onAction }) {
  const el = {
    log: root.getElementById("log-entries"),
    status: root.getElementById("status-panel"),
    objective: root.getElementById("objective-panel"),
    loadout: root.getElementById("loadout-panel"),
    backpack: root.getElementById("backpack-panel"),
    location: root.getElementById("location-banner"),
    target: root.getElementById("target-banner"),
    prompt: root.getElementById("world-prompt"),
    saveIndicator: root.getElementById("save-indicator"),
    toast: root.getElementById("toast"),
  };
  let toastTimer = null;
  let loadoutBuilt = false;
  let loadoutSlotEls = [];
  let packBuilt = false;
  let packGrid = null;
  let packCount = null;
  let packDetailEl = null;
  let packSig = null;
  let packDetailHtml = "";
  let packActive = null;

  const setText = (node, text) => {
    if (node && node.textContent !== text) node.textContent = text;
  };

  const setTitle = (node, text) => {
    if (node && node.title !== text) node.title = text;
  };

  const setDisabled = (node, disabled) => {
    if (node && node.disabled !== disabled) node.disabled = disabled;
  };

  const setIcon = (node, className, svg, key) => {
    if (!node || node.dataset.iconKey === key) return;
    node.dataset.iconKey = key;
    node.className = `slot-icon ${className}`;
    node.innerHTML = svg;
  };

  el.loadout.addEventListener("click", (event) => {
    const unequip = event.target.closest("button[data-unequip]");
    if (unequip && !unequip.disabled) {
      onAction({ type: "unequip", slot: unequip.dataset.unequip });
      return;
    }
    const action = event.target.closest("button[data-hud-action]");
    if (!action || action.disabled) return;
    onAction(action.dataset.hudAction);
  });

  el.backpack.addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-item-command]");
    if (!btn || btn.disabled) return;
    onAction({ type: btn.dataset.itemCommand, itemId: btn.dataset.itemId });
  });

  const paintPackDetail = (itemId, hint = "") => {
    if (!packDetailEl) return;
    const item = itemId ? registry.get("items", itemId) : null;
    const html = item
      ? `<strong>${esc(item.name)}</strong>${itemStatsText(item) ? ` <span class="pack-detail-stats">${esc(itemStatsText(item))}</span>` : ""}${hint ? ` <em>${esc(hint)}</em>` : ""}`
      : "Click an item to use or equip · hover for details";
    if (packDetailHtml !== html) {
      packDetailHtml = html;
      packDetailEl.innerHTML = html;
    }
  };
  const showPackDetail = (itemId, hint = "") => {
    packActive = itemId ? { itemId, hint } : null;
    paintPackDetail(itemId, hint);
  };
  const packBtn = (event) => event.target.closest && event.target.closest("button[data-item-id]");
  el.backpack.addEventListener("pointerover", (event) => {
    const btn = packBtn(event);
    if (btn) showPackDetail(btn.dataset.itemId, btn.dataset.itemHint || "");
  });
  el.backpack.addEventListener("focusin", (event) => {
    const btn = packBtn(event);
    if (btn) showPackDetail(btn.dataset.itemId, btn.dataset.itemHint || "");
  });
  el.backpack.addEventListener("pointerleave", () => {
    if (!el.backpack.contains(root.activeElement)) showPackDetail(null);
  });
  el.backpack.addEventListener("focusout", (event) => {
    if (!el.backpack.contains(event.relatedTarget)) showPackDetail(null);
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

  function buildLoadout() {
    const abilityButtons = [0, 1].map(
      (i) => `<button type="button" class="loadout-slot" data-hud-action="${i === 0 ? "ability" : "ability2"}">
        <span class="slot-key">${i + 1}</span>
        <span class="slot-icon"></span>
        <span class="slot-text"></span>
        <span class="slot-overlay" hidden></span>
      </button>`
    );
    const potionButtons = [
      { action: "health_potion", key: "3" },
      { action: "mana_potion", key: "4" },
    ].map(
      (pot) => `<button type="button" class="loadout-slot" data-hud-action="${pot.action}">
        <span class="slot-key">${pot.key}</span>
        <span class="slot-icon"></span>
        <span class="slot-text"></span>
        <span class="slot-count"></span>
      </button>`
    );
    const gearButtons = [
      { slot: "main_hand", tag: "MAIN" },
      { slot: "off_hand", tag: "OFF" },
      { slot: "armor", tag: "BODY" },
      { slot: "relic", tag: "RELIC" },
    ].map(
      (g) => `<button type="button" class="loadout-slot gear-slot" data-unequip="${g.slot}">
        <span class="slot-role">${g.tag}</span>
        <span class="slot-auto">AUTO</span>
        <span class="slot-icon"></span>
        <span class="slot-text"></span>
      </button>`
    );
    el.loadout.innerHTML = `<div class="section-title">Loadout <span class="muted">8 AUTO</span></div>
      <div class="loadout-grid">${[...abilityButtons, ...potionButtons, ...gearButtons].join("")}</div>
      <div class="loadout-hint"><kbd>Space</kbd> Attack <i>·</i> <kbd>E</kbd> Interact <i>·</i> <kbd>Tab</kbd> Target</div>`;
    loadoutSlotEls = Array.from(el.loadout.querySelectorAll(".loadout-slot")).map((btn) => ({
      btn,
      icon: btn.querySelector(".slot-icon"),
      text: btn.querySelector(".slot-text"),
      overlay: btn.querySelector(".slot-overlay"),
      count: btn.querySelector(".slot-count"),
    }));
    loadoutBuilt = true;
  }

  function renderLoadout(state) {
    if (!loadoutBuilt) buildLoadout();
    const p = state.player;
    const vdef = registry.get("vocations", p.vocation);
    const hpCount = countPotions(p, "health");
    const mpCount = countPotions(p, "mana");
    const nextHealthId = selectPotionItem(p, "health");
    const nextManaId = selectPotionItem(p, "mana");
    const nextHeal = registry.get("items", nextHealthId)?.consumable?.healHp || 32;
    const nextRestore = registry.get("items", nextManaId)?.consumable?.restoreMp || 24;

    const abilities = (vdef?.abilities || []).slice(0, 2);
    for (let i = 0; i < 2; i++) {
      const ref = loadoutSlotEls[i];
      const abilityId = abilities[i];
      const ability = abilityId ? registry.get("abilities", abilityId) : null;
      const unlock = ability?.unlockLevel || 1;
      const locked = !ability || (p.level || 1) < unlock;
      const cdTicks = abilityId ? Math.max(0, (state.cooldowns.abilities[abilityId] || 0) - state.tick) : 0;
      const manaOk = ability ? p.mp >= (ability.manaCost || 0) : false;
      const ammoOk = !ability?.ammoItemId || countItem(p, ability.ammoItemId) >= (ability.ammoCost || 1);
      const canUse = Boolean(ability && !locked && cdTicks <= 0 && manaOk && ammoOk && !state.dead);
      const metaBits = ability ? [ability.manaCost ? `${ability.manaCost} MP` : "free"] : [];
      if (ability?.ammoItemId) metaBits.push(`${ability.ammoCost || 1} ${registry.get("items", ability.ammoItemId)?.name || "ammo"}`);
      if (ability) metaBits.push(ability.hitAllInRange ? "all in range" : `range ${ability.rangeTiles}`);
      const meta = locked ? `Unlocks at Lv ${unlock}` : cdTicks > 0 ? `Ready in ${(cdTicks * 0.1).toFixed(1)}s` : metaBits.join(" · ");
      const overlay = locked ? `Lv ${unlock}` : cdTicks > 0 ? `${(cdTicks * 0.1).toFixed(1)}s` : "";
      ref.btn.classList.toggle("ready", canUse);
      ref.btn.classList.toggle("locked", locked);
      setDisabled(ref.btn, !canUse);
      setTitle(ref.btn, `${ability?.name || `Ability ${i + 1}`} — ${meta}`);
      setIcon(ref.icon, abilityIconClass(abilityId || ""), abilityIconSvg(abilityId || ""), `ability-${abilityId || i}`);
      setText(ref.text, ability?.name || `Ability ${i + 1}`);
      setText(ref.overlay, overlay);
      ref.overlay.hidden = !overlay;
    }

    const potionSlots = [
      { index: 2, label: "Health", count: hpCount, amount: nextHeal, unit: "HP", iconClass: "icon-health", item: registry.get("items", nextHealthId) },
      { index: 3, label: "Mana", count: mpCount, amount: nextRestore, unit: "MP", iconClass: "icon-mana", item: registry.get("items", nextManaId) },
    ];
    for (const pot of potionSlots) {
      const ref = loadoutSlotEls[pot.index];
      const usable = pot.count > 0 && !state.dead;
      const iconItem = pot.item || { type: "consumable", consumable: { [pot.unit === "HP" ? "healHp" : "restoreMp"]: pot.amount } };
      ref.btn.classList.toggle("ready", usable);
      ref.btn.classList.toggle("empty-slot", pot.count <= 0);
      setDisabled(ref.btn, !usable);
      setTitle(ref.btn, `${pot.label} Potion — x${pot.count} · +${pot.amount} ${pot.unit}`);
      setIcon(ref.icon, pot.iconClass, itemIconSvg(iconItem), `potion-${pot.iconClass}-${pot.item?.id || "default"}`);
      setText(ref.text, pot.label);
      setText(ref.count, `x${pot.count}`);
    }

    const gear = ["main_hand", "off_hand", "armor", "relic"];
    for (let i = 0; i < gear.length; i++) {
      const ref = loadoutSlotEls[4 + i];
      const slot = gear[i];
      const itemId = p.equipment[slot];
      const item = itemId ? registry.get("items", itemId) : null;
      const stats = itemStatsText(item);
      const canUnequip = Boolean(item) && !state.dead;
      ref.btn.classList.toggle("filled", Boolean(item));
      ref.btn.classList.toggle("empty-slot", !item);
      setDisabled(ref.btn, !canUnequip);
      setTitle(
        ref.btn,
        item
          ? `${slot.replace("_", " ").toUpperCase()}: ${item.name}${stats ? ` — ${stats}` : ""} (click to unequip)`
          : `${slot.replace("_", " ").toUpperCase()} — empty`
      );
      setIcon(
        ref.icon,
        itemIconClass(item),
        item ? itemIconSvg(item) : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14v12H5z"/><path d="M8 7V5h8v2"/></svg>',
        item?.id || "empty"
      );
      setText(ref.text, item ? item.name : "Empty");
    }
  }

  function buildBackpack() {
    el.backpack.innerHTML = `<div class="section-title">Backpack <span class="muted"></span></div>
      <div class="backpack-grid" role="group" aria-label="Backpack"></div>
      <div class="pack-detail"></div>`;
    packCount = el.backpack.querySelector(".section-title .muted");
    packGrid = el.backpack.querySelector(".backpack-grid");
    packDetailEl = el.backpack.querySelector(".pack-detail");
    packBuilt = true;
    paintPackDetail(null);
  }

  function renderBackpack(state) {
    if (!packBuilt) buildBackpack();
    const p = state.player;
    const cap = backpackSlots(registry);
    const cells = [];
    for (let i = 0; i < cap; i++) {
      const entry = p.inventory[i];
      if (!entry) {
        cells.push('<div class="backpack-slot empty" aria-hidden="true"></div>');
        continue;
      }
      const item = registry.get("items", entry.itemId);
      if (!item) {
        cells.push('<div class="backpack-slot empty" aria-hidden="true"></div>');
        continue;
      }
      const equipTypes = ["weapon", "shield", "armor", "relic"];
      const canEquip = equipTypes.includes(item.type) && !(Array.isArray(item.vocations) && !item.vocations.includes(p.vocation));
      const command = item.type === "consumable" ? "use_item" : canEquip ? "equip" : "";
      const hint = item.type === "consumable" ? "Click to use" : canEquip ? "Click to equip" : "";
      const stats = itemStatsText(item);
      const detailTitle = `${item.name}${entry.quantity > 1 ? ` x${entry.quantity}` : ""}${stats ? ` — ${stats}` : ""}${item.description ? ` — ${item.description}` : ""}`;
      cells.push(`<button type="button" class="backpack-slot item-tile ${canEquip ? "equippable" : ""} ${state.dead ? "dead" : ""}" data-item-id="${esc(entry.itemId)}" data-item-hint="${esc(hint)}" ${
        command ? `data-item-command="${command}"` : ""
      } title="${esc(detailTitle)}">
        ${entry.quantity > 1 ? `<span class="slot-count">x${entry.quantity}</span>` : ""}
        <span class="slot-icon ${itemIconClass(item)}">${itemIconSvg(item)}</span>
        <span class="slot-text">${esc(item.name)}</span>
      </button>`);
    }
    const gridHtml = cells.join("");
    if (packSig !== gridHtml) {
      packSig = gridHtml;
      packGrid.innerHTML = gridHtml;
      if (packActive) {
        const stillHeld = p.inventory.some((entry) => entry.itemId === packActive.itemId);
        if (!stillHeld) {
          packActive = null;
          paintPackDetail(null);
        }
      }
    }
    setText(packCount, `${p.inventory.length}/${cap}`);
    if (packActive) paintPackDetail(packActive.itemId, packActive.hint);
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
    renderLoadout(state);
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
