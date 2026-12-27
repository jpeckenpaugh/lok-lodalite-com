// Content pack validator. Pure module: used by browser loader and Node CLI/tests.
import {
  ID_RE,
  FLAG_RE,
  COLLECTION_SECTIONS,
  OBJECT_SECTIONS,
  REQUIRED_SECTIONS,
  APPEARANCE_SHAPES,
  ITEM_TYPES,
  EQUIP_TYPES,
  EQUIP_SLOTS,
  SLOT_ITEM_TYPE,
  EFFECT_KINDS,
  ABILITY_TARGETS,
  DISPOSITIONS,
  BEHAVIORS,
  NPC_ROLES,
  OBJECT_TYPES,
  BUILDING_STYLES,
  PROP_TYPES,
  CREATURE_TACTICS,
  NPC_MOTIONS,
  OBJECTIVE_TYPES,
  REWARD_TYPES,
  CREATURE_SIZES,
  AREA_THEMES,
} from "./schema.js";

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isInt = (v) => Number.isInteger(v);
const isStr = (v) => typeof v === "string" && v.length > 0;
const isNum = (v) => typeof v === "number" && Number.isFinite(v);

export function formatError(error) {
  const idPart = error.id ? `[${error.id}]` : "[?]";
  const fieldPart = error.field ? `.${error.field}` : "";
  return `${error.file}: ${error.section}${idPart}${fieldPart} — ${error.message}`;
}

export function formatErrors(errors) {
  return errors.map(formatError).join("\n");
}

/**
 * Validate the complete content pack.
 * @param {Record<string, any>} sections includes `manifest`
 * @returns {Array<{file:string, section:string, id:string|null, field:string|null, message:string}>}
 */
export function validateContent(sections) {
  const errors = [];
  const sourceFor = (section) => (section === "manifest" ? "data/manifest.json" : `data/${section}.json`);
  const add = (section, id, field, message) => {
    errors.push({ file: sourceFor(section), section, id: id ?? null, field: field ?? null, message });
  };
  const ref = (section, id, targetSection, field, contextId) => {
    if (typeof id !== "string" || !id) {
      add(section, contextId, field, "expected a definition id");
      return false;
    }
    const target = indexes.get(targetSection);
    if (!target || !target.has(id)) {
      add(section, contextId, field, `unresolved reference "${id}" in ${targetSection}`);
      return false;
    }
    return true;
  };

  // ---- manifest ----
  const manifest = sections.manifest;
  if (!isObj(manifest)) {
    add("manifest", null, null, "missing manifest object");
  } else {
    if (!isInt(manifest.packVersion) || manifest.packVersion < 1) {
      add("manifest", null, "packVersion", "must be a positive integer");
    }
    if (!isStr(manifest.id) || !ID_RE.test(manifest.id)) {
      add("manifest", null, "id", "must be snake_case id");
    }
    if (!Array.isArray(manifest.files) || manifest.files.length === 0) {
      add("manifest", null, "files", "must be a non-empty array of section names");
    } else {
      const seen = new Set();
      for (const file of manifest.files) {
        if (!REQUIRED_SECTIONS.includes(file)) {
          add("manifest", null, "files", `unknown section "${file}"`);
        }
        if (seen.has(file)) add("manifest", null, "files", `duplicate section "${file}"`);
        seen.add(file);
      }
      for (const req of REQUIRED_SECTIONS) {
        if (!seen.has(req)) add("manifest", null, "files", `missing required section "${req}"`);
      }
    }
  }

  // ---- shape of sections, ids, duplicates ----
  const indexes = new Map();
  for (const section of COLLECTION_SECTIONS) {
    const raw = sections[section];
    if (!Array.isArray(raw)) {
      if (raw !== undefined) add(section, null, null, "must be a JSON array");
      indexes.set(section, new Map());
      continue;
    }
    const map = new Map();
    raw.forEach((def, index) => {
      if (!isObj(def)) {
        add(section, null, `[${index}]`, "definition must be an object");
        return;
      }
      if (typeof def.id !== "string" || !ID_RE.test(def.id)) {
        add(section, def.id ?? null, `[${index}].id`, "id must match snake_case pattern");
        return;
      }
      if (map.has(def.id)) {
        add(section, def.id, "id", "duplicate id");
        return;
      }
      map.set(def.id, def);
    });
    indexes.set(section, map);
  }

  const progression = sections.progression;
  if (!isObj(progression)) {
    if (progression !== undefined) add("progression", null, null, "must be a JSON object");
  }

  const tileDef = (id) => indexes.get("tiles")?.get(id);
  const itemDef = (id) => indexes.get("items")?.get(id);
  const defs = (section) => [...(indexes.get(section)?.values() ?? [])];

  // ---- tiles ----
  for (const t of defs("tiles")) {
    if (!isStr(t.name)) add("tiles", t.id, "name", "must be a non-empty string");
    if (typeof t.walkable !== "boolean") add("tiles", t.id, "walkable", "must be boolean");
  }

  // ---- appearances ----
  for (const a of defs("appearances")) {
    if (!isStr(a.name)) add("appearances", a.id, "name", "must be a non-empty string");
    if (!APPEARANCE_SHAPES.includes(a.shape)) {
      add("appearances", a.id, "shape", `must be one of ${APPEARANCE_SHAPES.join(", ")}`);
    }
    if (!isObj(a.colors)) {
      add("appearances", a.id, "colors", "must be an object");
    } else {
      for (const key of ["primary", "secondary", "accent", "detail"]) {
        if (!isStr(a.colors[key])) add("appearances", a.id, `colors.${key}`, "must be a color string");
      }
    }
  }

  // ---- effects ----
  for (const e of defs("effects")) {
    if (!EFFECT_KINDS.includes(e.kind)) {
      add("effects", e.id, "kind", `must be one of ${EFFECT_KINDS.join(", ")}`);
      continue;
    }
    switch (e.kind) {
      case "damage":
        if (!isInt(e.min) || !isInt(e.max) || e.min < 0 || e.max < e.min) {
          add("effects", e.id, "min/max", "damage requires integers 0 <= min <= max");
        }
        if (e.perLevel !== undefined && (!isInt(e.perLevel) || e.perLevel < 0)) {
          add("effects", e.id, "perLevel", "must be a non-negative integer");
        }
        break;
      case "heal":
      case "restore_mp":
        if (!isInt(e.amount) || e.amount < 1) add("effects", e.id, "amount", "must be a positive integer");
        if (e.perLevel !== undefined && (!isInt(e.perLevel) || e.perLevel < 0)) {
          add("effects", e.id, "perLevel", "must be a non-negative integer");
        }
        break;
      case "grant_item":
        ref("effects", e.itemId, "items", "itemId", e.id);
        if (!isInt(e.quantity) || e.quantity < 1) add("effects", e.id, "quantity", "must be a positive integer");
        break;
      case "add_gold":
        if (!isInt(e.amount) || e.amount < 0) add("effects", e.id, "amount", "must be a non-negative integer");
        break;
      case "set_flag":
        if (!isStr(e.flag) || !FLAG_RE.test(e.flag)) add("effects", e.id, "flag", "must be a valid flag name");
        if (e.value !== undefined && typeof e.value !== "boolean" && typeof e.value !== "string") {
          add("effects", e.id, "value", "must be boolean or string when present");
        }
        break;
    }
  }

  // ---- abilities ----
  for (const ab of defs("abilities")) {
    if (!isStr(ab.name)) add("abilities", ab.id, "name", "must be a non-empty string");
    if (!isStr(ab.description)) add("abilities", ab.id, "description", "must be a non-empty string");
    if (!ABILITY_TARGETS.includes(ab.target)) {
      add("abilities", ab.id, "target", `must be one of ${ABILITY_TARGETS.join(", ")}`);
    }
    if (!isInt(ab.rangeTiles) || ab.rangeTiles < (ab.target === "self" ? 0 : 1)) {
      add("abilities", ab.id, "rangeTiles", "must be a valid integer range");
    }
    if (!isInt(ab.cooldownMs) || ab.cooldownMs < 0) add("abilities", ab.id, "cooldownMs", "must be a non-negative integer");
    if (ab.windupMs !== undefined && (!isInt(ab.windupMs) || ab.windupMs < 0)) {
      add("abilities", ab.id, "windupMs", "must be a non-negative integer");
    }
    if (ab.unlockLevel !== undefined && (!isInt(ab.unlockLevel) || ab.unlockLevel < 1)) {
      add("abilities", ab.id, "unlockLevel", "must be a positive integer");
    }
    if (ab.hitAllInRange !== undefined && typeof ab.hitAllInRange !== "boolean") {
      add("abilities", ab.id, "hitAllInRange", "must be boolean when present");
    }
    if (ab.hitAllInRange === true && ab.target !== "enemy") {
      add("abilities", ab.id, "hitAllInRange", "only enemy-target abilities can hit all in range");
    }
    if (!isInt(ab.manaCost) || ab.manaCost < 0) add("abilities", ab.id, "manaCost", "must be a non-negative integer");
    if (!Array.isArray(ab.effects) || ab.effects.length === 0) {
      add("abilities", ab.id, "effects", "must be a non-empty array of effect ids");
    } else {
      ab.effects.forEach((effId, i) => ref("abilities", effId, "effects", `effects[${i}]`, ab.id));
    }
    if (ab.ammoItemId !== undefined) {
      if (ref("abilities", ab.ammoItemId, "items", "ammoItemId", ab.id)) {
        const ammo = itemDef(ab.ammoItemId);
        if (ammo && ammo.type !== "ammo") add("abilities", ab.id, "ammoItemId", "must reference an ammo item");
      }
    }
    if (ab.ammoCost !== undefined && (!isInt(ab.ammoCost) || ab.ammoCost < 1)) {
      add("abilities", ab.id, "ammoCost", "must be a positive integer");
    }
    if (ab.ammoCost !== undefined && ab.ammoItemId === undefined) {
      add("abilities", ab.id, "ammoItemId", "required when ammoCost is set");
    }
  }

  // ---- items ----
  const stackableByDefault = new Set(["consumable", "ammo", "treasure", "material"]);
  for (const it of defs("items")) {
    if (!isStr(it.name)) add("items", it.id, "name", "must be a non-empty string");
    if (!isStr(it.description)) add("items", it.id, "description", "must be a non-empty string");
    if (!ITEM_TYPES.includes(it.type)) {
      add("items", it.id, "type", `must be one of ${ITEM_TYPES.join(", ")}`);
      continue;
    }
    if (!isInt(it.value) || it.value < 0) add("items", it.id, "value", "must be a non-negative integer");
    if (it.icon !== undefined && typeof it.icon !== "string") add("items", it.id, "icon", "must be a string");
    const stackable = it.stackable === undefined ? stackableByDefault.has(it.type) : it.stackable;
    if (typeof stackable !== "boolean") add("items", it.id, "stackable", "must be boolean when present");
    if (it.maxStack !== undefined && (!isInt(it.maxStack) || it.maxStack < 1)) {
      add("items", it.id, "maxStack", "must be a positive integer");
    }
    if (!stackable && it.maxStack !== undefined && it.maxStack !== 1) {
      add("items", it.id, "maxStack", "non-stackable items must not set maxStack > 1");
    }
    if (it.vocations !== undefined) {
      if (!Array.isArray(it.vocations)) add("items", it.id, "vocations", "must be an array of vocation ids");
      else it.vocations.forEach((v, i) => ref("items", v, "vocations", `vocations[${i}]`, it.id));
    }
    if (EQUIP_TYPES.includes(it.type)) {
      if (!EQUIP_SLOTS.includes(it.slot)) {
        add("items", it.id, "slot", `equippable ${it.type} requires slot (${EQUIP_SLOTS.join(", ")})`);
      } else if (SLOT_ITEM_TYPE[it.slot] !== it.type) {
        add("items", it.id, "slot", `${it.type} must use slot "${SLOT_ITEM_TYPE[it.type]}"`);
      }
      if (it.type === "weapon") {
        const w = it.weapon;
        if (!isObj(w)) {
          add("items", it.id, "weapon", "weapon items require a weapon object");
        } else {
          if (!isInt(w.minDamage) || !isInt(w.maxDamage) || w.minDamage < 1 || w.maxDamage < w.minDamage) {
            add("items", it.id, "weapon.minDamage/maxDamage", "requires integers 1 <= minDamage <= maxDamage");
          }
          if (!isInt(w.rangeTiles) || w.rangeTiles < 1) add("items", it.id, "weapon.rangeTiles", "must be a positive integer");
          if (w.cooldownMs !== undefined && (!isInt(w.cooldownMs) || w.cooldownMs < 0)) {
            add("items", it.id, "weapon.cooldownMs", "must be a non-negative integer");
          }
          if (w.ammoId !== undefined) {
            if (ref("items", w.ammoId, "items", "weapon.ammoId", it.id)) {
              const ammo = itemDef(w.ammoId);
              if (ammo && ammo.type !== "ammo") add("items", it.id, "weapon.ammoId", "must reference an ammo item");
            }
          }
          if (w.ammoPerShot !== undefined && (!isInt(w.ammoPerShot) || w.ammoPerShot < 1)) {
            add("items", it.id, "weapon.ammoPerShot", "must be a positive integer");
          }
          if (w.ammoPerShot !== undefined && w.ammoId === undefined) {
            add("items", it.id, "weapon.ammoId", "required when ammoPerShot is set");
          }
        }
      }
      if (it.stats !== undefined) {
        if (!isObj(it.stats)) add("items", it.id, "stats", "must be an object");
        else {
          for (const key of ["defense", "maxHp", "maxMp"]) {
            if (it.stats[key] !== undefined && (!isInt(it.stats[key]) || it.stats[key] < 0)) {
              add("items", it.id, `stats.${key}`, "must be a non-negative integer");
            }
          }
        }
      }
    }
    if (it.type === "consumable") {
      if (!isObj(it.consumable)) {
        add("items", it.id, "consumable", "consumable items require a consumable effect object");
      } else {
        const has = ["healHp", "restoreMp"].some((k) => isInt(it.consumable[k]) && it.consumable[k] > 0);
        if (!has) add("items", it.id, "consumable", "must provide positive healHp and/or restoreMp");
        for (const key of ["healHp", "restoreMp"]) {
          if (it.consumable[key] !== undefined && (!isInt(it.consumable[key]) || it.consumable[key] < 0)) {
            add("items", it.id, `consumable.${key}`, "must be a non-negative integer");
          }
        }
      }
    }
  }

  // ---- vocations ----
  for (const v of defs("vocations")) {
    if (!isStr(v.name)) add("vocations", v.id, "name", "must be a non-empty string");
    if (!isStr(v.tagline)) add("vocations", v.id, "tagline", "must be a non-empty string");
    if (!isStr(v.description)) add("vocations", v.id, "description", "must be a non-empty string");
    if (!isStr(v.color)) add("vocations", v.id, "color", "must be a color string");
    if (!isStr(v.basicAttackName)) add("vocations", v.id, "basicAttackName", "must be a non-empty string");
    ref("vocations", v.appearance, "appearances", "appearance", v.id);
    for (const key of ["baseMaxHp", "baseMaxMp"]) {
      if (!isInt(v[key]) || v[key] < 1) add("vocations", v.id, key, "must be a positive integer");
    }
    for (const key of ["hpPerLevel", "mpPerLevel"]) {
      if (!isInt(v[key]) || v[key] < 0) add("vocations", v.id, key, "must be a non-negative integer");
    }
    if (!isInt(v.startingGold) || v.startingGold < 0) add("vocations", v.id, "startingGold", "must be a non-negative integer");
    if (!isObj(v.startingEquipment)) {
      add("vocations", v.id, "startingEquipment", "must be an object");
    } else {
      if (!v.startingEquipment.main_hand) add("vocations", v.id, "startingEquipment.main_hand", "starter weapon is required");
      for (const [slot, itemId] of Object.entries(v.startingEquipment)) {
        if (!EQUIP_SLOTS.includes(slot)) {
          add("vocations", v.id, `startingEquipment.${slot}`, "unknown equipment slot");
          continue;
        }
        if (ref("vocations", itemId, "items", `startingEquipment.${slot}`, v.id)) {
          const item = itemDef(itemId);
          if (item) {
            if (item.slot !== slot) add("vocations", v.id, `startingEquipment.${slot}`, `item "${itemId}" belongs in slot "${item.slot}"`);
            if (slot === "main_hand" && item.type !== "weapon") add("vocations", v.id, "startingEquipment.main_hand", "must be a weapon");
            if (Array.isArray(item.vocations) && !item.vocations.includes(v.id)) {
              add("vocations", v.id, `startingEquipment.${slot}`, `item "${itemId}" is restricted to other vocations`);
            }
          }
        }
      }
    }
    if (!Array.isArray(v.startingItems)) {
      add("vocations", v.id, "startingItems", "must be an array");
    } else {
      v.startingItems.forEach((s, i) => {
        const field = `startingItems[${i}]`;
        const itemId = isObj(s) ? s.itemId : undefined;
        ref("vocations", itemId, "items", `${field}.itemId`, v.id);
        if (!isObj(s) || !isInt(s.quantity) || s.quantity < 1) add("vocations", v.id, `${field}.quantity`, "must be a positive integer");
      });
    }
    if (!Array.isArray(v.abilities) || v.abilities.length === 0) {
      add("vocations", v.id, "abilities", "must be a non-empty array of ability ids");
    } else {
      v.abilities.forEach((a, i) => ref("vocations", a, "abilities", `abilities[${i}]`, v.id));
    }
  }

  // ---- loot tables ----
  for (const lt of defs("lootTables")) {
    if (lt.gold !== undefined) {
      if (!isObj(lt.gold) || !isInt(lt.gold.min) || !isInt(lt.gold.max) || lt.gold.min < 0 || lt.gold.max < lt.gold.min) {
        add("lootTables", lt.id, "gold", "requires integers 0 <= min <= max");
      }
    }
    if (!Array.isArray(lt.entries)) {
      add("lootTables", lt.id, "entries", "must be an array");
    } else {
      lt.entries.forEach((entry, i) => {
        const field = `entries[${i}]`;
        if (!isObj(entry)) {
          add("lootTables", lt.id, field, "entry must be an object");
          return;
        }
        ref("lootTables", entry.itemId, "items", `${field}.itemId`, lt.id);
        if (!isInt(entry.min) || !isInt(entry.max) || entry.min < 1 || entry.max < entry.min) {
          add("lootTables", lt.id, `${field}.min/max`, "requires integers 1 <= min <= max");
        }
        if (!isNum(entry.chance) || entry.chance <= 0 || entry.chance > 1) {
          add("lootTables", lt.id, `${field}.chance`, "must be a number in (0, 1]");
        }
      });
    }
  }

  // ---- creatures ----
  for (const c of defs("creatures")) {
    if (!isStr(c.name)) add("creatures", c.id, "name", "must be a non-empty string");
    ref("creatures", c.appearance, "appearances", "appearance", c.id);
    if (!isStr(c.family)) add("creatures", c.id, "family", "must be a non-empty string");
    if (!DISPOSITIONS.includes(c.disposition)) add("creatures", c.id, "disposition", `must be one of ${DISPOSITIONS.join(", ")}`);
    if (!BEHAVIORS.includes(c.behavior)) add("creatures", c.id, "behavior", `must be one of ${BEHAVIORS.join(", ")}`);
    for (const key of ["level", "maxHp"]) {
      if (!isInt(c[key]) || c[key] < 1) add("creatures", c.id, key, "must be a positive integer");
    }
    for (const key of ["defense", "xp", "aggroRadius"]) {
      if (!isInt(c[key]) || c[key] < 0) add("creatures", c.id, key, "must be a non-negative integer");
    }
    if (!isInt(c.leashRadius) || c.leashRadius < 1) add("creatures", c.id, "leashRadius", "must be a positive integer");
    if (c.aggroRadius > c.leashRadius) add("creatures", c.id, "aggroRadius", "must not exceed leashRadius");
    if (!isInt(c.moveCooldownTicks) || c.moveCooldownTicks < 1) add("creatures", c.id, "moveCooldownTicks", "must be a positive integer");
    if (c.size !== undefined && !CREATURE_SIZES.includes(c.size)) add("creatures", c.id, "size", `must be one of ${CREATURE_SIZES.join(", ")}`);
    if (c.tactic !== undefined && !CREATURE_TACTICS.includes(c.tactic)) {
      add("creatures", c.id, "tactic", `must be one of ${CREATURE_TACTICS.join(", ")}`);
    }
    if (!Array.isArray(c.abilities)) {
      add("creatures", c.id, "abilities", "must be an array of ability ids");
    } else {
      c.abilities.forEach((a, i) => ref("creatures", a, "abilities", `abilities[${i}]`, c.id));
      if (c.behavior === "territorial" && c.disposition !== "friendly" && c.abilities.length === 0) {
        add("creatures", c.id, "abilities", "hostile/neutral territorial creatures require at least one ability");
      }
    }
    if (c.lootTable !== undefined) ref("creatures", c.lootTable, "lootTables", "lootTable", c.id);
    if (c.talkLines !== undefined) {
      if (!Array.isArray(c.talkLines) || c.talkLines.some((l) => !isStr(l))) {
        add("creatures", c.id, "talkLines", "must be an array of non-empty strings");
      }
    }
  }

  // ---- shops ----
  for (const s of defs("shops")) {
    if (!isStr(s.name)) add("shops", s.id, "name", "must be a non-empty string");
    if (!isStr(s.greeting)) add("shops", s.id, "greeting", "must be a non-empty string");
    if (!isNum(s.buyRate) || s.buyRate <= 0 || s.buyRate > 1) add("shops", s.id, "buyRate", "must be a number in (0, 1]");
    if (!Array.isArray(s.stock)) add("shops", s.id, "stock", "must be an array of item ids");
    else s.stock.forEach((itemId, i) => ref("shops", itemId, "items", `stock[${i}]`, s.id));
  }

  // ---- dialogues ----
  for (const d of defs("dialogues")) {
    if (!Array.isArray(d.lines) || d.lines.length === 0 || d.lines.some((l) => !isStr(l))) {
      add("dialogues", d.id, "lines", "must be a non-empty array of strings");
    }
  }

  // ---- npcs ----
  for (const n of defs("npcs")) {
    if (!isStr(n.name)) add("npcs", n.id, "name", "must be a non-empty string");
    ref("npcs", n.appearance, "appearances", "appearance", n.id);
    if (!NPC_ROLES.includes(n.role)) add("npcs", n.id, "role", `must be one of ${NPC_ROLES.join(", ")}`);
    ref("npcs", n.dialogueId, "dialogues", "dialogueId", n.id);
    if (n.shopId !== undefined) ref("npcs", n.shopId, "shops", "shopId", n.id);
    if ((n.role === "merchant" || n.role === "smith") && !n.shopId) {
      add("npcs", n.id, "shopId", `${n.role} requires a shopId`);
    }
    if (n.scale !== undefined && (!isNum(n.scale) || n.scale < 0.5 || n.scale > 1.5)) {
      add("npcs", n.id, "scale", "must be a number between 0.5 and 1.5");
    }
    if (n.motion !== undefined && !NPC_MOTIONS.includes(n.motion)) {
      add("npcs", n.id, "motion", `must be one of ${NPC_MOTIONS.join(", ")}`);
    }
  }

  // ---- quests ----
  const objectIdsByArea = new Map();
  const allObjectIds = new Set();
  for (const area of defs("areas")) {
    const ids = new Set();
    if (Array.isArray(area.objects)) {
      for (const obj of area.objects) {
        if (isObj(obj) && typeof obj.id === "string") {
          ids.add(obj.id);
          allObjectIds.add(obj.id);
        }
      }
    }
    objectIdsByArea.set(area.id, ids);
  }

  const questDefs = defs("quests");
  for (const q of questDefs) {
    if (!isStr(q.name)) add("quests", q.id, "name", "must be a non-empty string");
    if (!isStr(q.summary)) add("quests", q.id, "summary", "must be a non-empty string");
    ref("quests", q.giverNpcId, "npcs", "giverNpcId", q.id);
    ref("quests", q.turnInNpcId, "npcs", "turnInNpcId", q.id);
    if (!Array.isArray(q.prerequisites)) add("quests", q.id, "prerequisites", "must be an array of quest ids");
    else {
      q.prerequisites.forEach((p, i) => {
        if (p === q.id) add("quests", q.id, "prerequisites", "quest cannot depend on itself");
        else ref("quests", p, "quests", `prerequisites[${i}]`, q.id);
      });
    }
    for (const key of ["offerText", "progressText", "completeText", "turnedInText"]) {
      if (!Array.isArray(q[key]) || q[key].length === 0 || q[key].some((l) => !isStr(l))) {
        add("quests", q.id, key, "must be a non-empty array of strings");
      }
    }
    if (!Array.isArray(q.objectives) || q.objectives.length === 0) {
      add("quests", q.id, "objectives", "must be a non-empty array");
    } else {
      const objIds = new Set();
      q.objectives.forEach((o, i) => {
        const field = `objectives[${i}]`;
        if (!isObj(o)) {
          add("quests", q.id, field, "objective must be an object");
          return;
        }
        if (!isStr(o.id) || !ID_RE.test(o.id)) add("quests", q.id, `${field}.id`, "must be snake_case id");
        else if (objIds.has(o.id)) add("quests", q.id, `${field}.id`, `duplicate objective id "${o.id}"`);
        objIds.add(o.id);
        if (!isStr(o.label)) add("quests", q.id, `${field}.label`, "must be a non-empty string");
        if (!OBJECTIVE_TYPES.includes(o.type)) {
          add("quests", q.id, `${field}.type`, `must be one of ${OBJECTIVE_TYPES.join(", ")}`);
          return;
        }
        if (!isInt(o.count) || o.count < 1) add("quests", q.id, `${field}.count`, "must be a positive integer");
        if (o.type === "kill") ref("quests", o.targetId, "creatures", `${field}.targetId`, q.id);
        if (o.type === "talk") {
          ref("quests", o.targetId, "npcs", `${field}.targetId`, q.id);
          if (o.count !== 1) add("quests", q.id, `${field}.count`, "talk objectives must have count 1");
        }
        if (o.type === "fetch") ref("quests", o.itemId, "items", `${field}.itemId`, q.id);
        if (o.type === "interact") {
          if (typeof o.targetId !== "string" || !o.targetId) add("quests", q.id, `${field}.targetId`, "must be an object id");
          else if (!allObjectIds.has(o.targetId)) add("quests", q.id, `${field}.targetId`, `unresolved object id "${o.targetId}"`);
        }
        if (o.type === "reach") {
          const area = indexes.get("areas")?.get(o.areaId);
          if (!isStr(o.areaId) || !area) {
            add("quests", q.id, `${field}.areaId`, `unresolved area "${o.areaId}"`);
          } else if (isObj(area.map) || Array.isArray(area.map)) {
            const h = Array.isArray(area.map) ? area.map.length : 0;
            const w = h ? String(area.map[0]).length : 0;
            if (!isInt(o.x) || !isInt(o.y) || o.x < 0 || o.y < 0 || o.x >= w || o.y >= h) {
              add("quests", q.id, `${field}.x/y`, `out of bounds for area "${o.areaId}"`);
            }
          }
          if (!isInt(o.radius) || o.radius < 0) add("quests", q.id, `${field}.radius`, "must be a non-negative integer");
        }
      });
    }
    if (q.completionEffects !== undefined) {
      if (!Array.isArray(q.completionEffects)) {
        add("quests", q.id, "completionEffects", "must be an array of effect ids");
      } else {
        q.completionEffects.forEach((effId, i) => {
          const field = `completionEffects[${i}]`;
          if (ref("quests", effId, "effects", field, q.id)) {
            const eff = indexes.get("effects")?.get(effId);
            if (eff && !["heal", "restore_mp", "grant_item", "add_gold", "set_flag"].includes(eff.kind)) {
              add("quests", q.id, field, "quest completion effects must be self/player effects");
            }
          }
        });
      }
    }
    if (!Array.isArray(q.rewards)) {
      add("quests", q.id, "rewards", "must be an array");
    } else {
      q.rewards.forEach((r, i) => {
        const field = `rewards[${i}]`;
        if (!isObj(r) || !REWARD_TYPES.includes(r.type)) {
          add("quests", q.id, `${field}.type`, `must be one of ${REWARD_TYPES.join(", ")}`);
          return;
        }
        if (r.type === "xp" || r.type === "gold") {
          if (!isInt(r.amount) || r.amount < 0) add("quests", q.id, `${field}.amount`, "must be a non-negative integer");
        }
        if (r.type === "item") {
          ref("quests", r.itemId, "items", `${field}.itemId`, q.id);
          if (!isInt(r.quantity) || r.quantity < 1) add("quests", q.id, `${field}.quantity`, "must be a positive integer");
        }
      });
    }
  }
  // Quest prerequisite cycles
  {
    const state = new Map();
    const visit = (qid, trail) => {
      const def = indexes.get("quests")?.get(qid);
      if (!def) return;
      if (state.get(qid) === 1) {
        add("quests", qid, "prerequisites", `prerequisite cycle: ${[...trail, qid].join(" -> ")}`);
        return;
      }
      if (state.get(qid) === 2) return;
      state.set(qid, 1);
      for (const p of Array.isArray(def.prerequisites) ? def.prerequisites : []) visit(p, [...trail, qid]);
      state.set(qid, 2);
    };
    for (const q of questDefs) visit(q.id, []);
  }

  // ---- areas ----
  const areaDefs = defs("areas");
  const areaMapInfo = new Map();
  for (const area of areaDefs) {
    const id = area.id;
    if (!isStr(area.name)) add("areas", id, "name", "must be a non-empty string");
    if (!isStr(area.region)) add("areas", id, "region", "must be a non-empty string");
    if (typeof area.safe !== "boolean") add("areas", id, "safe", "must be boolean");
    if (!isStr(area.theme)) add("areas", id, "theme", "must be a non-empty string");
    else if (!AREA_THEMES.includes(area.theme)) {
      add("areas", id, "theme", `must be one of ${AREA_THEMES.join(", ")}`);
    }
    if (!isStr(area.dangerLabel)) add("areas", id, "dangerLabel", "must be a non-empty string");
    if (
      !Array.isArray(area.levelRange) ||
      area.levelRange.length !== 2 ||
      !isInt(area.levelRange[0]) ||
      !isInt(area.levelRange[1]) ||
      area.levelRange[0] < 1 ||
      area.levelRange[1] < area.levelRange[0]
    ) {
      add("areas", id, "levelRange", "must be [minLevel, maxLevel] positive integers");
    }
    if (!isObj(area.legend) || Object.keys(area.legend).length === 0) {
      add("areas", id, "legend", "must be a non-empty object");
    } else {
      for (const [ch, tileId] of Object.entries(area.legend)) {
        if (ch.length !== 1) add("areas", id, `legend["${ch}"]`, "legend keys must be single characters");
        ref("areas", tileId, "tiles", `legend["${ch}"]`, id);
      }
    }
    const rows = Array.isArray(area.map) ? area.map : null;
    if (!rows || rows.length === 0 || rows.some((r) => typeof r !== "string" || r.length === 0)) {
      add("areas", id, "map", "must be a non-empty array of non-empty strings");
      continue;
    }
    const height = rows.length;
    const width = rows[0].length;
    if (rows.some((r) => r.length !== width)) {
      add("areas", id, "map", "all map rows must have equal length");
      continue;
    }
    const legend = isObj(area.legend) ? area.legend : {};
    // check chars and build walkability grid
    const walk = [];
    let badChars = false;
    for (let y = 0; y < height; y++) {
      const line = [];
      for (let x = 0; x < width; x++) {
        const ch = rows[y][x];
        const tileId = legend[ch];
        if (tileId === undefined) {
          if (!badChars) add("areas", id, "map", `unknown legend character "${ch}" at (${x},${y})`);
          badChars = true;
          line.push(false);
          continue;
        }
        const tile = tileDef(tileId);
        line.push(Boolean(tile && tile.walkable));
      }
      walk.push(line);
    }
    areaMapInfo.set(id, { width, height, walk });
    const inBounds = (x, y) => isInt(x) && isInt(y) && x >= 0 && y >= 0 && x < width && y < height;
    const isWalkable = (x, y) => inBounds(x, y) && walk[y][x];
    const checkPos = (x, y, field, { needWalkable = true } = {}) => {
      if (!inBounds(x, y)) {
        add("areas", id, field, `position (${x},${y}) is out of bounds (${width}x${height})`);
        return false;
      }
      if (needWalkable && !walk[y][x]) {
        add("areas", id, field, `position (${x},${y}) is on non-walkable tile "${rows[y][x]}"`);
        return false;
      }
      return true;
    };

    // spawn point
    if (!isObj(area.spawn)) add("areas", id, "spawn", "must be {x,y}");
    else checkPos(area.spawn.x, area.spawn.y, "spawn");
    if (area.respawn !== undefined) {
      if (!isObj(area.respawn)) add("areas", id, "respawn", "must be {x,y}");
      else checkPos(area.respawn.x, area.respawn.y, "respawn");
    }

    // reserved tiles for duplicate placement detection
    const reserved = new Map();
    const reserve = (x, y, field) => {
      if (!inBounds(x, y)) return;
      const key = `${x},${y}`;
      if (reserved.has(key)) add("areas", id, field, `tile (${x},${y}) already used by ${reserved.get(key)}`);
      else reserved.set(key, field);
    };

    // zones
    const zones = isObj(area.zones) ? area.zones : {};
    if (area.zones !== undefined && !isObj(area.zones)) add("areas", id, "zones", "must be an object");
    for (const [zoneId, zone] of Object.entries(zones)) {
      if (typeof zoneId !== "string" || !ID_RE.test(zoneId)) add("areas", id, `zones.${zoneId}`, "zone id must be snake_case");
      if (
        !isObj(zone) ||
        !isInt(zone.x) ||
        !isInt(zone.y) ||
        !isInt(zone.w) ||
        !isInt(zone.h) ||
        zone.w < 1 ||
        zone.h < 1 ||
        zone.x < 0 ||
        zone.y < 0 ||
        zone.x + zone.w > width ||
        zone.y + zone.h > height
      ) {
        add("areas", id, `zones.${zoneId}`, "zone must be an in-bounds {x,y,w,h} rectangle");
      }
    }

    // npc placements
    if (area.npcs !== undefined) {
      if (!Array.isArray(area.npcs)) add("areas", id, "npcs", "must be an array");
      else {
        const seenNpcs = new Set();
        area.npcs.forEach((p, i) => {
          const field = `npcs[${i}]`;
          if (!isObj(p)) {
            add("areas", id, field, "placement must be an object");
            return;
          }
          ref("areas", p.npcId, "npcs", `${field}.npcId`, id);
          if (seenNpcs.has(p.npcId)) add("areas", id, `${field}.npcId`, `NPC "${p.npcId}" placed twice in this area`);
          seenNpcs.add(p.npcId);
          if (checkPos(p.x, p.y, field)) reserve(p.x, p.y, `NPC ${p.npcId}`);
        });
      }
    }

    // objects
    const objectIds = new Set();
    if (area.objects !== undefined) {
      if (!Array.isArray(area.objects)) add("areas", id, "objects", "must be an array");
      else {
        area.objects.forEach((o, i) => {
          const field = `objects[${i}]`;
          if (!isObj(o)) {
            add("areas", id, field, "object must be an object");
            return;
          }
          if (typeof o.id !== "string" || !ID_RE.test(o.id)) add("areas", id, `${field}.id`, "must be snake_case id");
          else if (objectIds.has(o.id)) add("areas", id, `${field}.id`, `duplicate object id "${o.id}"`);
          else objectIds.add(o.id);
          if (!OBJECT_TYPES.includes(o.type)) add("areas", id, `${field}.type`, `must be one of ${OBJECT_TYPES.join(", ")}`);
          if (!isStr(o.name)) add("areas", id, `${field}.name`, "must be a non-empty string");
          if (checkPos(o.x, o.y, field)) reserve(o.x, o.y, `object ${o.id}`);
          if (o.type === "sign") {
            if (!Array.isArray(o.lines) || o.lines.length === 0 || o.lines.some((l) => !isStr(l))) {
              add("areas", id, `${field}.lines`, "sign requires non-empty lines array");
            }
          }
          if (o.type === "chest") {
            if (o.lootTable === undefined) add("areas", id, `${field}.lootTable`, "chest requires lootTable");
            else ref("areas", o.lootTable, "lootTables", `${field}.lootTable`, id);
          }
        });
      }
    }

    // transitions
    const transitionIds = new Set();
    const transitionTiles = new Set();
    if (area.transitions !== undefined) {
      if (!Array.isArray(area.transitions)) add("areas", id, "transitions", "must be an array");
      else {
        area.transitions.forEach((t, i) => {
          const field = `transitions[${i}]`;
          if (!isObj(t)) {
            add("areas", id, field, "transition must be an object");
            return;
          }
          if (typeof t.id !== "string" || !ID_RE.test(t.id)) add("areas", id, `${field}.id`, "must be snake_case id");
          else if (transitionIds.has(t.id)) add("areas", id, `${field}.id`, `duplicate transition id "${t.id}"`);
          else transitionIds.add(t.id);
          if (!isStr(t.label)) add("areas", id, `${field}.label`, "must be a non-empty string");
          if (checkPos(t.x, t.y, field)) {
            reserve(t.x, t.y, `transition ${t.id}`);
            transitionTiles.add(`${t.x},${t.y}`);
          }
          if (t.requiresFlag !== undefined && (typeof t.requiresFlag !== "string" || !FLAG_RE.test(t.requiresFlag))) {
            add("areas", id, `${field}.requiresFlag`, "must be a valid flag name");
          }
          if (t.blocked === true && !isStr(t.blockedText)) add("areas", id, `${field}.blockedText`, "required when blocked is true");
          if (t.blocked !== undefined && typeof t.blocked !== "boolean") add("areas", id, `${field}.blocked`, "must be boolean");
          if (!isObj(t.target)) {
            add("areas", id, `${field}.target`, "must be {area,x,y}");
            return;
          }
          if (!indexes.get("areas")?.has(t.target.area)) {
            add("areas", id, `${field}.target.area`, `unresolved area "${t.target.area}"`);
          }
          // validate target coordinates after target area is validated (second pass)
        });
      }
    }

    // buildings
    if (area.buildings !== undefined) {
      if (!Array.isArray(area.buildings)) add("areas", id, "buildings", "must be an array");
      else {
        const buildingIds = new Set();
        const buildingCells = new Map();
        area.buildings.forEach((b, bi) => {
          const field = `buildings[${bi}]`;
          if (!isObj(b)) {
            add("areas", id, field, "building must be an object");
            return;
          }
          if (typeof b.id !== "string" || !ID_RE.test(b.id)) add("areas", id, `${field}.id`, "must be snake_case id");
          else if (buildingIds.has(b.id)) add("areas", id, `${field}.id`, `duplicate building id "${b.id}"`);
          else buildingIds.add(b.id);
          if (!isStr(b.name)) add("areas", id, `${field}.name`, "must be a non-empty string");
          if (!BUILDING_STYLES.includes(b.style)) add("areas", id, `${field}.style`, `must be one of ${BUILDING_STYLES.join(", ")}`);
          if (!isInt(b.x) || !isInt(b.y) || !isInt(b.w) || !isInt(b.h) || b.w < 2 || b.h < 2) {
            add("areas", id, field, "requires integer x/y/w/h with w,h >= 2");
            return;
          }
          if (b.x < 0 || b.y < 0 || b.x + b.w > width || b.y + b.h > height) {
            add("areas", id, field, "footprint is out of bounds");
            return;
          }
          const hasDoor = isObj(b.door) && isInt(b.door.x) && isInt(b.door.y);
          if (!hasDoor || b.door.x < b.x || b.door.x >= b.x + b.w || b.door.y < b.y || b.door.y >= b.y + b.h) {
            add("areas", id, `${field}.door`, "must be {x,y} inside the footprint");
          }
          let footprintWalkError = false;
          for (let yy = b.y; yy < b.y + b.h; yy++) {
            for (let xx = b.x; xx < b.x + b.w; xx++) {
              const key = `${xx},${yy}`;
              if (buildingCells.has(key)) {
                add("areas", id, `${field}.footprint`, `overlaps building "${buildingCells.get(key)}" at (${xx},${yy})`);
              } else {
                buildingCells.set(key, b.id);
              }
              const isDoor = hasDoor && b.door.x === xx && b.door.y === yy;
              if (isDoor) {
                const trans = (Array.isArray(area.transitions) ? area.transitions : []).find(
                  (t) => isObj(t) && t.x === xx && t.y === yy
                );
                if (walk[yy][xx] && !trans) add("areas", id, `${field}.door`, `walkable door tile (${xx},${yy}) requires a transition at the same tile`);
                if (trans && trans.blocked === true) add("areas", id, `${field}.door`, `door transition "${trans.id}" must not be blocked`);
                const reservedAt = reserved.get(key);
                if (reservedAt && trans && reservedAt !== `transition ${trans.id}`) {
                  add("areas", id, `${field}.door`, `door tile is also used by ${reservedAt}`);
                }
              } else if (walk[yy][xx] && !footprintWalkError) {
                footprintWalkError = true;
                add("areas", id, `${field}.footprint`, `non-door footprint tile (${xx},${yy}) must be non-walkable`);
              }
            }
          }
        });
      }
    }

    // decorative / furniture props
    if (area.props !== undefined) {
      if (!Array.isArray(area.props)) add("areas", id, "props", "must be an array");
      else {
        const propIds = new Set();
        area.props.forEach((pr, pi) => {
          const field = `props[${pi}]`;
          if (!isObj(pr)) {
            add("areas", id, field, "prop must be an object");
            return;
          }
          if (typeof pr.id !== "string" || !ID_RE.test(pr.id)) add("areas", id, `${field}.id`, "must be snake_case id");
          else if (propIds.has(pr.id)) add("areas", id, `${field}.id`, `duplicate prop id "${pr.id}"`);
          else propIds.add(pr.id);
          if (!PROP_TYPES.includes(pr.type)) add("areas", id, `${field}.type`, `must be one of ${PROP_TYPES.join(", ")}`);
          if (!inBounds(pr.x, pr.y)) {
            add("areas", id, field, `position (${pr.x},${pr.y}) is out of bounds`);
          } else if (walk[pr.y][pr.x]) {
            add("areas", id, `${field}.position`, `prop at (${pr.x},${pr.y}) must sit on a non-walkable tile (use prop_slot)`);
          }
          if (pr.name !== undefined && !isStr(pr.name)) add("areas", id, `${field}.name`, "must be a string");
        });
      }
    }

    // spawns
    if (area.safe === true && Array.isArray(area.spawns) && area.spawns.length > 0) {
      for (const sp of area.spawns) {
        if (!isObj(sp)) continue;
        const cdef = indexes.get("creatures")?.get(sp.creature);
        if (cdef && cdef.disposition === "hostile") {
          add("areas", id, `spawns[${sp.id}].creature`, `safe area cannot spawn hostile creature "${sp.creature}"`);
        }
      }
    }
    if (area.spawns !== undefined) {
      if (!Array.isArray(area.spawns)) add("areas", id, "spawns", "must be an array");
      else {
        const spawnIds = new Set();
        area.spawns.forEach((sp, i) => {
          const field = `spawns[${i}]`;
          if (!isObj(sp)) {
            add("areas", id, field, "spawn must be an object");
            return;
          }
          if (typeof sp.id !== "string" || !ID_RE.test(sp.id)) add("areas", id, `${field}.id`, "must be snake_case id");
          else if (spawnIds.has(sp.id)) add("areas", id, `${field}.id`, `duplicate spawn id "${sp.id}"`);
          else spawnIds.add(sp.id);
          if (!isStr(sp.zone) || !zones[sp.zone]) add("areas", id, `${field}.zone`, `unresolved zone "${sp.zone}"`);
          ref("areas", sp.creature, "creatures", `${field}.creature`, id);
          if (!isInt(sp.count) || sp.count < 1) add("areas", id, `${field}.count`, "must be a positive integer");
          if (sp.respawnTicks !== undefined && (!isInt(sp.respawnTicks) || sp.respawnTicks < 1)) {
            add("areas", id, `${field}.respawnTicks`, "must be a positive integer");
          }
          if (sp.unique !== undefined && typeof sp.unique !== "boolean") add("areas", id, `${field}.unique`, "must be boolean");
          if (sp.unique === true && sp.count !== 1) add("areas", id, `${field}.count`, "unique spawns must have count 1");
          const zone = zones[sp.zone];
          if (isObj(zone) && isInt(sp.count) && sp.count > 0) {
            let cells = 0;
            for (let y = zone.y; y < zone.y + zone.h; y++) {
              for (let x = zone.x; x < zone.x + zone.w; x++) {
                if (isWalkable(x, y) && !reserved.has(`${x},${y}`)) cells++;
              }
            }
            if (cells < sp.count) {
              add("areas", id, `${field}.zone`, `zone "${sp.zone}" has only ${cells} free walkable tile(s) for ${sp.count} spawn(s)`);
            }
          }
        });
      }
    }
  }
  // Transition target coordinates second pass
  for (const area of areaDefs) {
    if (!Array.isArray(area.transitions)) continue;
    area.transitions.forEach((t, i) => {
      if (!isObj(t) || !isObj(t.target)) return;
      const target = areaDefs.find((a) => a.id === t.target.area);
      if (!target || !Array.isArray(target.map) || target.map.length === 0) return;
      const rows = target.map;
      const h = rows.length;
      const w = rows[0].length;
      const { x, y } = t.target;
      if (!isInt(x) || !isInt(y) || x < 0 || y < 0 || x >= w || y >= h) {
        add("areas", area.id, `transitions[${i}].target`, `target (${x},${y}) out of bounds for area "${target.id}"`);
        return;
      }
      const ch = rows[y][x];
      const tile = tileDef(target.legend?.[ch]);
      if (!tile || !tile.walkable) {
        add("areas", area.id, `transitions[${i}].target`, `target (${x},${y}) in "${target.id}" is on non-walkable tile "${ch}"`);
      }
    });
  }

  // Quest world reachability post-pass: references must exist on the map too.
  {
    const placedNpcIds = new Set();
    const spawnedCreatureIds = new Set();
    for (const area of areaDefs) {
      if (Array.isArray(area.npcs)) {
        for (const p of area.npcs) if (isObj(p) && typeof p.npcId === "string") placedNpcIds.add(p.npcId);
      }
      if (Array.isArray(area.spawns)) {
        for (const sp of area.spawns) if (isObj(sp) && typeof sp.creature === "string") spawnedCreatureIds.add(sp.creature);
      }
    }
    for (const q of questDefs) {
      if (isStr(q.giverNpcId) && indexes.get("npcs")?.has(q.giverNpcId) && !placedNpcIds.has(q.giverNpcId)) {
        add("quests", q.id, "giverNpcId", `NPC "${q.giverNpcId}" is not placed in any area`);
      }
      if (isStr(q.turnInNpcId) && indexes.get("npcs")?.has(q.turnInNpcId) && !placedNpcIds.has(q.turnInNpcId)) {
        add("quests", q.id, "turnInNpcId", `NPC "${q.turnInNpcId}" is not placed in any area`);
      }
      if (!Array.isArray(q.objectives)) continue;
      q.objectives.forEach((o, i) => {
        if (!isObj(o)) return;
        const field = `objectives[${i}]`;
        if (o.type === "talk" && isStr(o.targetId) && indexes.get("npcs")?.has(o.targetId) && !placedNpcIds.has(o.targetId)) {
          add("quests", q.id, `${field}.targetId`, `NPC "${o.targetId}" is not placed in any area`);
        }
        if (o.type === "kill" && isStr(o.targetId) && indexes.get("creatures")?.has(o.targetId) && !spawnedCreatureIds.has(o.targetId)) {
          add("quests", q.id, `${field}.targetId`, `creature "${o.targetId}" has no spawn in any area`);
        }
        if (o.type === "reach") {
          const info = areaMapInfo.get(o.areaId);
          if (info && isInt(o.x) && isInt(o.y) && o.x >= 0 && o.y >= 0 && o.x < info.width && o.y < info.height) {
            if (!info.walk[o.y][o.x]) {
              add("quests", q.id, `${field}.x/y`, `reach position (${o.x},${o.y}) is not walkable in area "${o.areaId}"`);
            }
          }
        }
      });
    }
  }

  // ---- progression ----
  if (isObj(progression)) {
    if (!isInt(progression.maxLevel) || progression.maxLevel < 2) {
      add("progression", null, "maxLevel", "must be an integer >= 2");
    } else {
      if (!Array.isArray(progression.xpToNext) || progression.xpToNext.length !== progression.maxLevel - 1) {
        add("progression", null, "xpToNext", `must have length maxLevel - 1 (${progression.maxLevel - 1})`);
      } else if (progression.xpToNext.some((x) => !isInt(x) || x < 1)) {
        add("progression", null, "xpToNext", "every threshold must be a positive integer");
      }
    }
    if (typeof progression.levelUpFullRestore !== "boolean") {
      add("progression", null, "levelUpFullRestore", "must be boolean");
    }
    if (!isInt(progression.backpackSlots) || progression.backpackSlots < 4) {
      add("progression", null, "backpackSlots", "must be an integer >= 4");
    }
    if (!isInt(progression.moveIntervalTicks) || progression.moveIntervalTicks < 1) {
      add("progression", null, "moveIntervalTicks", "must be a positive integer");
    }
    ref("progression", progression.deathRespawnArea, "areas", "deathRespawnArea", null);
  }

  return errors;
}
