import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readContentFromDisk } from "../tools/content-loader.mjs";
import { validateContent, formatErrors, formatError } from "../src/content/validator.js";
import { loadContentFromUrl } from "../src/content/loader.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const content = readContentFromDisk(root);
const clone = (v) => JSON.parse(JSON.stringify(v));

test("shipped content pack validates cleanly", () => {
  assert.deepEqual(content.errors, []);
  const { sections, registry } = content;
  assert.equal(registry.all("vocations").length, 4);
  assert.equal(registry.all("areas").length, 31);
  assert.equal(registry.all("npcs").length, 55);
  assert.ok(registry.get("areas", "silverbrook_farmhouse"));
  assert.equal(registry.get("creatures", "farm_sheep").tactic, undefined);
  assert.equal(registry.get("creatures", "wild_boar").tactic, "charge");
  assert.equal(registry.get("creatures", "alpha_wolf").tactic, "boss");
  assert.ok(registry.get("areas", "havenreach_temple"));
  assert.ok(registry.get("areas", "havenreach_trade"));
  assert.ok(registry.get("areas", "havenreach_forge"));
  assert.ok(registry.get("areas", "havenreach_inn"));
  assert.ok(registry.get("areas", "havenreach_guild"));
  assert.ok(registry.get("areas", "havenreach_bank"));
  assert.equal(registry.all("quests").length, 16);
  assert.ok(registry.get("areas", "havenreach"));
  assert.ok(registry.get("areas", "moonfang_ridge"));
  assert.ok(registry.get("creatures", "alpha_wolf"));
  // Eastern coast pack.
  for (const id of ["saltwind_shore", "tidewash_marsh", "coral_harbor", "sunken_causeway", "tidebound_hollow", "coral_harbor_shrine"]) {
    assert.ok(registry.get("areas", id), `missing eastern area ${id}`);
  }
  assert.equal(registry.get("areas", "saltwind_shore").spawn.x, 3);
  assert.equal(registry.get("creatures", "tide_otter").disposition, "friendly");
  assert.equal(registry.get("creatures", "tidebound_hierophant").tactic, "boss");
  assert.ok(registry.get("shops", "saltwind_market").stock.includes("greater_health_potion"));
  assert.ok(registry.get("shops", "coral_harbor_smith").stock.includes("tideforged_blade"));
  // Southern machine-workshop pack.
  for (const id of ["cinderworks", "cinderworks_clinic", "slagfall_quarry", "foundry_yard", "boiler_deeps", "titan_assembly"]) {
    assert.ok(registry.get("areas", id), `missing southern area ${id}`);
  }
  assert.equal(registry.get("areas", "cinderworks").safe, true);
  assert.equal(registry.get("creatures", "ticker").disposition, "friendly");
  assert.equal(registry.get("creatures", "iron_regent").tactic, "boss");
  assert.ok(registry.get("shops", "cinderworks_forge").stock.includes("cindersteel_blade"));
  assert.ok(registry.get("areas", "boiler_deeps").props.some((pr) => pr.type === "boiler"));
  assert.ok(registry.get("areas", "titan_assembly").props.some((pr) => pr.type === "crane"));
  assert.equal(registry.get("quests", "south_regent").rewards.some((r) => r.itemId === "heart_of_the_forge"), true);
  // Western fairy-woods pack.
  for (const id of ["silverglen", "moonwell_grove", "gloamwood", "moonmere", "dreamspire"]) {
    assert.ok(registry.get("areas", id), `missing western area ${id}`);
  }
  assert.equal(registry.get("areas", "silverglen").safe, true);
  assert.equal(registry.get("creatures", "moonhare").disposition, "friendly");
  assert.equal(registry.get("creatures", "gloam_sovereign").tactic, "boss");
  assert.equal(registry.get("appearances", "gloam_sovereign").shape, "fae");
  assert.equal(registry.get("appearances", "mire_treant").shape, "treant");
  assert.ok(registry.get("shops", "silverglen_market").stock.includes("moonlit_health_potion"));
  assert.ok(registry.get("shops", "silverglen_forge").stock.includes("gloamsteel_blade"));
  assert.equal(registry.get("quests", "west_sovereign").rewards.some((r) => r.itemId === "crown_of_the_gloam"), true);
  assert.ok(registry.get("areas", "silverbrook_barn"));
});

test("validator reports file, id and field for duplicate ids", () => {
  const sections = clone(content.sections);
  sections.creatures.push(clone(sections.creatures[0]));
  const errors = validateContent(sections);
  const hit = errors.find((e) => e.section === "creatures" && e.field === "id" && e.message.includes("duplicate"));
  assert.ok(hit, "expected duplicate id error");
  assert.equal(hit.file, "data/creatures.json");
  const text = formatError(hit);
  assert.match(text, /data\/creatures\.json/);
  assert.match(text, /\[field_rat\]/);
  assert.match(text, /id/);
});

test("validator catches unresolved references", () => {
  const sections = clone(content.sections);
  sections.creatures.find((c) => c.id === "grey_wolf").lootTable = "missing_table";
  const errors = validateContent(sections);
  const hit = errors.find((e) => e.section === "creatures" && e.id === "grey_wolf" && e.field === "lootTable");
  assert.ok(hit);
  assert.match(hit.message, /unresolved reference "missing_table"/);
  assert.equal(hit.file, "data/creatures.json");
});

test("validator catches invalid spawn positions and broken destinations", () => {
  const sections = clone(content.sections);
  const farms = sections.areas.find((a) => a.id === "farms");
  farms.spawn = { x: 0, y: 0 }; // border tree tile
  const errors = validateContent(sections);
  assert.ok(errors.some((e) => e.section === "areas" && e.id === "farms" && e.field === "spawn" && e.message.includes("non-walkable")));

  const sections2 = clone(content.sections);
  const town = sections2.areas.find((a) => a.id === "havenreach");
  town.transitions.find((t) => t.id === "north_gate").target.area = "nowhere";
  const errors2 = validateContent(sections2);
  assert.ok(errors2.some((e) => e.section === "areas" && e.id === "havenreach" && e.message.includes("unresolved area \"nowhere\"")));

  const sections3 = clone(content.sections);
  const town3 = sections3.areas.find((a) => a.id === "havenreach");
  town3.transitions.find((t) => t.id === "north_gate").target = { area: "farms", x: 0, y: 0 };
  const errors3 = validateContent(sections3);
  assert.ok(errors3.some((e) => e.section === "areas" && e.id === "havenreach" && e.message.includes("non-walkable")));
});

test("validator catches spawn zone capacity and safe-area hostile spawns", () => {
  const sections = clone(content.sections);
  const farms = sections.areas.find((a) => a.id === "farms");
  farms.spawns.find((s) => s.id === "east_rats").count = 999;
  const errors = validateContent(sections);
  assert.ok(errors.some((e) => e.section === "areas" && e.id === "farms" && e.message.includes("free walkable tile")));

  const sections2 = clone(content.sections);
  const town = sections2.areas.find((a) => a.id === "havenreach");
  town.zones = { test_zone: { x: 2, y: 10, w: 4, h: 2 } };
  town.spawns = [{ id: "bad_spawn", zone: "test_zone", creature: "field_rat", count: 1 }];
  const errors2 = validateContent(sections2);
  assert.ok(errors2.some((e) => e.section === "areas" && e.id === "havenreach" && e.message.includes("safe area cannot spawn hostile")));
});

test("validator catches broken quest references and prerequisite cycles", () => {
  const sections = clone(content.sections);
  sections.quests[0].objectives[0].targetId = "missing_npc";
  let errors = validateContent(sections);
  assert.ok(errors.some((e) => e.section === "quests" && e.id === "q1_north_road" && e.field?.includes("targetId")));

  const sections2 = clone(content.sections);
  sections2.quests[0].prerequisites = ["q2_whispering_wolves"];
  sections2.quests[1].prerequisites = ["q1_north_road"];
  errors = validateContent(sections2);
  assert.ok(errors.some((e) => e.section === "quests" && e.message.includes("prerequisite cycle")));
});

test("validator catches quests whose NPCs, spawns or reach tiles are missing on maps", () => {
  // Remove a quest giver placement.
  const s1 = clone(content.sections);
  const town1 = s1.areas.find((a) => a.id === "havenreach");
  town1.npcs = town1.npcs.filter((p) => p.npcId !== "captain_orla");
  let errors = validateContent(s1);
  assert.ok(errors.some((e) => e.section === "quests" && e.id === "q1_north_road" && e.field === "giverNpcId" && e.message.includes("not placed")));
  assert.ok(errors.some((e) => e.section === "quests" && e.id === "q1_north_road" && e.field === "turnInNpcId" && e.message.includes("not placed")));

  // Remove a quest kill target from all spawns.
  const s2 = clone(content.sections);
  const ridge2 = s2.areas.find((a) => a.id === "moonfang_ridge");
  ridge2.spawns = ridge2.spawns.filter((sp) => sp.creature !== "alpha_wolf");
  errors = validateContent(s2);
  assert.ok(errors.some((e) => e.section === "quests" && e.id === "q4_moonfang_alpha" && e.field?.includes("targetId") && e.message.includes("no spawn")));

  // Remove a talk-target NPC placement (Shepherd Ilse).
  const s3 = clone(content.sections);
  const farms3 = s3.areas.find((a) => a.id === "farms");
  farms3.npcs = farms3.npcs.filter((p) => p.npcId !== "shepherd_ilse");
  errors = validateContent(s3);
  assert.ok(errors.some((e) => e.section === "quests" && e.id === "q1_north_road" && e.field?.includes("targetId") && e.message.includes("not placed")));

  // Reach objective on a non-walkable rock tile.
  const s4 = clone(content.sections);
  s4.quests[0].objectives.push({
    id: "reach_rock",
    type: "reach",
    areaId: "moonfang_ridge",
    x: 0,
    y: 0,
    radius: 1,
    count: 1,
    label: "Reach an impossible tile",
  });
  errors = validateContent(s4);
  assert.ok(errors.some((e) => e.section === "quests" && e.id === "q1_north_road" && e.field?.includes("x/y") && e.message.includes("not walkable")));
});

test("validator enumerates area themes and validates quest completion effects", () => {
  const badTheme = clone(content.sections);
  badTheme.areas.find((a) => a.id === "saltwind_shore").theme = "not_a_theme";
  let errors = validateContent(badTheme);
  assert.ok(errors.some((e) => e.section === "areas" && e.id === "saltwind_shore" && e.field === "theme" && e.message.includes("one of")));

  const badEffects = clone(content.sections);
  const quest = badEffects.quests.find((q) => q.id === "east_strand");
  quest.completionEffects = ["missing_effect"];
  errors = validateContent(badEffects);
  assert.ok(errors.some((e) => e.section === "quests" && e.id === "east_strand" && e.field === "completionEffects[0]"));

  const damageEffect = clone(content.sections);
  damageEffect.quests.find((q) => q.id === "east_strand").completionEffects = ["heavy_strike_damage"];
  errors = validateContent(damageEffect);
  assert.ok(errors.some((e) => e.section === "quests" && e.id === "east_strand" && e.field === "completionEffects[0]" && e.message.includes("self/player")));
});

test("browser loader accepts an injected fetch implementation", async () => {
  const base = "mem://data/";
  const fetchImpl = async (url) => {
    const name = url.startsWith(base) ? url.slice(base.length).replace(/\.json$/, "") : "";
    if (name === "manifest") return { ok: true, json: async () => content.sections.manifest };
    if (content.sections[name] !== undefined) return { ok: true, json: async () => content.sections[name] };
    return { ok: false, status: 404, json: async () => ({}) };
  };
  const loaded = await loadContentFromUrl(base, { fetchImpl });
  assert.deepEqual(loaded.errors, []);
  assert.ok(loaded.registry.get("areas", "havenreach"));
  assert.equal(loaded.registry.all("vocations").length, 4);

  // Missing section produces a targeted error instead of throwing.
  const partialFetch = async (url) => {
    if (url.endsWith("manifest.json")) {
      return {
        ok: true,
        json: async () => ({ ...content.sections.manifest, files: [...content.sections.manifest.files, "unusedSection"] }),
      };
    }
    const name = url.slice(base.length).replace(/\.json$/, "");
    if (!content.sections[name]) return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, json: async () => content.sections[name] };
  };
  const broken = await loadContentFromUrl(base, { fetchImpl: partialFetch });
  assert.ok(broken.errors.some((e) => e.section === "unusedSection" && e.message.includes("unable to load section")));

  // No fetch available is reported cleanly.
  const noFetch = await loadContentFromUrl(base, { fetchImpl: null });
  assert.ok(noFetch.errors.length > 0);
});

test("formatErrors produces one diagnostic per line", () => {
  const errors = [
    { file: "data/items.json", section: "items", id: "sword", field: "value", message: "must be a number" },
    { file: "data/areas.json", section: "areas", id: "farms", field: "spawn", message: "bad" },
  ];
  const text = formatErrors(errors);
  assert.equal(text.split("\n").length, 2);
  assert.match(text, /data\/items\.json: items\[sword\]\.value/);
});
