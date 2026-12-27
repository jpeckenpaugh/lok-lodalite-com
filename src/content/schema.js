// Shared content schema constants and registry builder.
// Pure module: safe in browser and Node.

export const ID_RE = /^[a-z][a-z0-9_]*$/;
export const FLAG_RE = /^[a-z0-9_:-]+$/;

export const COLLECTION_SECTIONS = [
  "tiles",
  "appearances",
  "effects",
  "abilities",
  "items",
  "vocations",
  "lootTables",
  "creatures",
  "npcs",
  "shops",
  "dialogues",
  "quests",
  "areas",
];

export const OBJECT_SECTIONS = ["progression"];
export const REQUIRED_SECTIONS = [...COLLECTION_SECTIONS, ...OBJECT_SECTIONS];

export const APPEARANCE_SHAPES = [
  "humanoid",
  "quadruped",
  "wolf",
  "small",
  "bird",
  "spirit",
  "construct",
  "rat",
  "rabbit",
  "deer",
  "boar",
  "tortoise",
  "crawler",
  "imp",
  "sheep",
  "crab",
  "serpent",
  "titan",
  "treant",
  "fae",
];

export const ITEM_TYPES = [
  "weapon",
  "shield",
  "armor",
  "relic",
  "consumable",
  "ammo",
  "treasure",
  "material",
];

export const EQUIP_TYPES = ["weapon", "shield", "armor", "relic"];
export const EQUIP_SLOTS = ["main_hand", "off_hand", "armor", "relic"];
export const SLOT_ITEM_TYPE = {
  main_hand: "weapon",
  off_hand: "shield",
  armor: "armor",
  relic: "relic",
};

export const EFFECT_KINDS = [
  "damage",
  "heal",
  "restore_mp",
  "grant_item",
  "add_gold",
  "set_flag",
];

export const ABILITY_TARGETS = ["enemy", "self"];
export const DISPOSITIONS = ["hostile", "neutral", "friendly"];
export const BEHAVIORS = ["territorial", "skittish", "wanderer"];
export const NPC_ROLES = ["quest_giver", "merchant", "smith", "temple", "guard", "flavor"];
export const OBJECT_TYPES = ["sign", "chest"];
export const BUILDING_STYLES = ["temple", "trade", "forge", "inn", "guild", "bank", "house"];
export const PROP_TYPES = [
  "altar",
  "pew",
  "candle_stand",
  "statue",
  "counter",
  "shelf",
  "barrel",
  "crate",
  "table",
  "bench",
  "hearth",
  "anvil",
  "forge",
  "weapon_rack",
  "trough",
  "strongbox",
  "map_table",
  "banner",
  "plant",
  "planter",
  "well",
  "cart",
  "bookcase",
  "bed",
  "stool",
  "hay_bale",
  "windmill",
  "scarecrow",
  "tent",
  "campfire",
  "log",
  "stump",
  "mushroom",
  "bedroll",
  "boat",
  "boiler",
  "gear_pile",
  "steam_vent",
  "crane",
];
export const CREATURE_TACTICS = ["swarm", "charge", "pack", "dart", "ambush", "ranged", "boss"];
export const AREA_THEMES = [
  "town",
  "farm",
  "meadow",
  "woods",
  "cave",
  "ridge",
  "coast",
  "marsh",
  "harbor",
  "causeway",
  "abyss",
  "foundry",
  "quarry",
  "factory",
  "boiler",
  "engine",
  "feywood",
  "gloam",
  "moonmere",
  "dream",
  "interior_fey",
  "interior_wood",
  "interior_temple",
  "interior_forge",
];
export const NPC_MOTIONS = ["idle", "working", "seated", "pacing", "praying", "reading", "playing"];
export const OBJECTIVE_TYPES = ["kill", "talk", "fetch", "reach", "interact"];
export const REWARD_TYPES = ["xp", "gold", "item"];
export const CREATURE_SIZES = ["small", "normal", "large"];

/**
 * Build an immutable-ish registry over loaded sections.
 * @param {Record<string, any>} sections
 */
export function buildRegistry(sections) {
  const indexes = new Map();
  for (const [name, value] of Object.entries(sections)) {
    if (Array.isArray(value)) {
      const map = new Map();
      for (const def of value) {
        if (def && typeof def === "object" && typeof def.id === "string") {
          map.set(def.id, def);
        }
      }
      indexes.set(name, map);
    }
  }

  const registry = {
    sections,
    get(section, id) {
      const map = indexes.get(section);
      return map ? map.get(id) : undefined;
    },
    has(section, id) {
      const map = indexes.get(section);
      return map ? map.has(id) : false;
    },
    all(section) {
      const sectionVal = sections[section];
      return Array.isArray(sectionVal) ? sectionVal : [];
    },
    ids(section) {
      const map = indexes.get(section);
      return map ? [...map.keys()] : [];
    },
    progression() {
      return sections.progression || {};
    },
    getManifest() {
      return sections.manifest || null;
    },
  };
  return registry;
}
