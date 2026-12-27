#!/usr/bin/env node
// Optional browser check for the eastern coast expansion (not part of `npm test`).
// Uses the QA hook to set up an end-of-north character, then drives the real UI
// through the East Gate, Maris' shop, crab combat, Tidewash Marsh, Coral Harbor,
// the Tide shrine and Calder's Reef Forge.
// Usage:
//   python3 -m http.server 8080
//   NODE_PATH=../lodalite-com/tests/node_modules node tests/browser-eastern.mjs
import { createRequire } from "node:module";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright-core"));
} catch {
  try {
    ({ chromium } = createRequire("/home/jarad/git/lodalite-com/tests/package.json")("playwright-core"));
  } catch {
    console.error("playwright-core is required. Set NODE_PATH or install it in tests/.");
    process.exit(2);
  }
}

const url = process.env.LOKARTA_URL || "http://127.0.0.1:8080/";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.setDefaultTimeout(6000);
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text()}`); });
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));

async function summary() {
  return page.evaluate(async () => {
    const s = window.__LOKARTA_TEST__.getState();
    if (!s) return null;
    const reg = window.__LOKARTA_TEST__.getRegistry();
    const mod = await import("/src/player/character.js");
    const stats = mod.getDerivedStats(reg, s.player);
    return {
      area: s.areaId, pos: { ...s.playerPos }, hp: s.player.hp, maxHp: stats.maxHp,
      mp: s.player.mp, maxMp: stats.maxMp, level: s.player.level, gold: s.player.gold,
      dead: s.dead, overlay: window.__LOKARTA_TEST__.getOverlayType(),
      overlayOpen: window.__LOKARTA_TEST__.isOverlayOpen(),
      quests: JSON.parse(JSON.stringify(s.quests)),
      inventory: JSON.parse(JSON.stringify(s.player.inventory)),
    };
  });
}
async function setPos(x, y) {
  await page.evaluate(({ x, y }) => {
    const s = window.__LOKARTA_TEST__.getState();
    s.playerPos.x = x; s.playerPos.y = y;
    s.moveIntent = null;
  }, { x, y });
  await page.waitForTimeout(180);
}
async function hold(key, ms = 430) {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
  await page.waitForTimeout(220);
}
async function passThrough(x, y, dir = "ArrowUp") {
  await setPos(x, y);
  await hold(dir, 430);
  await page.waitForTimeout(260);
}
async function talkViaE(x, y) {
  await setPos(x, y);
  await page.keyboard.press("KeyE");
  await page.waitForTimeout(220);
}
async function clickButton(text) {
  await page.getByRole("button", { name: text }).click();
  await page.waitForTimeout(220);
}
async function closeModalIfOpen() {
  const st = await summary();
  if (st.overlayOpen) {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(160);
  }
}
async function teleportAdjacent(defId) {
  return page.evaluate(async (defId) => {
    const mod = await import("/src/world/areas.js");
    const reg = window.__LOKARTA_TEST__.getRegistry();
    const s = window.__LOKARTA_TEST__.getState();
    const alive = s.entities.filter((e) => e.alive && e.defId === defId);
    if (alive.length === 0) return null;
    const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    alive.sort((a, b) => dist(a, s.playerPos) - dist(b, s.playerPos));
    for (const tgt of alive) {
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const x = tgt.x + dx;
        const y = tgt.y + dy;
        if (!mod.isWalkableTile(reg, s.areaId, x, y)) continue;
        if (mod.isBlockedByPlacement(reg, s.areaId, x, y)) continue;
        if (s.entities.some((e) => e.alive && e.x === x && e.y === y)) continue;
        s.playerPos.x = x; s.playerPos.y = y;
        s.moveIntent = null;
        return { x, y, targetId: tgt.id };
      }
    }
    return null;
  }, defId);
}
async function adjacentEnemyExists(defId) {
  return page.evaluate((defId) => {
    const s = window.__LOKARTA_TEST__.getState();
    return s.entities.some((e) => e.alive && e.defId === defId && Math.abs(e.x - s.playerPos.x) + Math.abs(e.y - s.playerPos.y) <= 1);
  }, defId);
}
async function fightUntil(defId, predicate, label) {
  let attacks = 0;
  for (let guard = 0; guard < 260; guard++) {
    let st = await summary();
    if (predicate(st)) return st;
    if (st.overlay === "defeat" || st.dead) throw new Error(`defeated during ${label} at hp=${st.hp}`);
    if (!(await adjacentEnemyExists(defId))) {
      const spot = await teleportAdjacent(defId);
      if (!spot) {
        await page.waitForTimeout(250);
        continue;
      }
      await page.waitForTimeout(160);
    }
    st = await summary();
    if (st.hp < st.maxHp * 0.55) {
      await page.keyboard.press("Digit3");
      await page.waitForTimeout(120);
    }
    await page.keyboard.press("Space");
    attacks++;
    await page.waitForTimeout(130);
    await page.keyboard.press("Digit1");
    await page.waitForTimeout(130);
    if (st.level >= 3) {
      await page.keyboard.press("Digit2");
      await page.waitForTimeout(120);
    }
    await page.waitForTimeout(190);
  }
  throw new Error(`timed out during ${label} after ${attacks} attacks`);
}

try {
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  await clickButton("New Game");
  await page.getByRole("button", { name: /Play as Fighter/ }).click();
  await page.waitForTimeout(500);

  // Set up a character fresh off the northern campaign (full journey covered by browser-journey.mjs).
  await page.evaluate(async () => {
    const s = window.__LOKARTA_TEST__.getState();
    const reg = window.__LOKARTA_TEST__.getRegistry();
    const mod = await import("/src/player/character.js");
    s.quests.q4_moonfang_alpha = { status: "turned_in", progress: {} };
    s.player.level = 8;
    s.player.xp = 88;
    s.player.gold = 350;
    // Extra supplies so the UI combat loop has healing available.
    mod.addItem(reg, s.player, "health_potion", 6);
    const stats = mod.getDerivedStats(reg, s.player);
    s.player.hp = stats.maxHp;
    s.player.mp = stats.maxMp;
  });

  // 1. Walk through the real East Gate transition.
  await passThrough(41, 16, "ArrowRight");
  let st = await summary();
  assert.equal(st.area, "saltwind_shore");
  assert.deepEqual(st.pos, { x: 3, y: 12 });

  // 2. Talk to Harborwarden Lysa, accept the first eastern quest.
  await talkViaE(10, 11);
  assert.match(await page.locator(".modal h2").textContent(), /Harborwarden Lysa/);
  await clickButton(/Accept: Salt on the Wind/);
  st = await summary();
  assert.equal(st.quests.east_strand.status, "active");
  await closeModalIfOpen();

  // 3. Visit Merchant Maris and buy a greater health potion through the shop UI.
  await talkViaE(14, 12);
  assert.match(await page.locator(".modal h2").textContent(), /Merchant Maris/);
  await clickButton(/Browse Maris/);
  assert.match(await page.locator(".modal h2").textContent(), /Maris' Tidegoods/);
  const goldBefore = (await summary()).gold;
  await page.locator('button[data-shop-command="buy"][data-item-id="greater_health_potion"]').first().click();
  await page.waitForTimeout(220);
  st = await summary();
  assert.equal(st.gold, goldBefore - 22);
  assert.equal(st.inventory.some((e) => e.itemId === "greater_health_potion" && e.quantity >= 1), true);
  await closeModalIfOpen();

  // 4. Fight four saltfang crabs with real keyboard combat.
  await fightUntil("saltfang_crab", (s) => (s.quests.east_strand?.progress?.clear_crabs || 0) >= 4, "saltfang crabs");

  // 5. Travel through Tidewash Marsh to Coral Harbor via the real transitions.
  await passThrough(19, 1, "ArrowUp");
  st = await summary();
  assert.equal(st.area, "tidewash_marsh");
  await passThrough(30, 1, "ArrowUp");
  st = await summary();
  assert.equal(st.area, "coral_harbor");

  // 6. Turn in the shore quest with Tide-Speaker Nerissa.
  await talkViaE(20, 17);
  assert.match(await page.locator(".modal h2").textContent(), /Tide-Speaker Nerissa/);
  await clickButton(/Turn in: Salt on the Wind/);
  st = await summary();
  assert.equal(st.quests.east_strand.status, "turned_in");
  await closeModalIfOpen();

  // 7. Enter the Shrine of the Tides and heal with Tide-Sister Mira.
  await page.evaluate(() => { const s = window.__LOKARTA_TEST__.getState(); s.player.hp = 10; s.player.mp = 0; });
  await passThrough(16, 8, "ArrowUp");
  st = await summary();
  assert.equal(st.area, "coral_harbor_shrine");
  await talkViaE(15, 6);
  assert.match(await page.locator(".modal h2").textContent(), /Tide-Sister Mira/);
  await clickButton(/Rest at the Tide shrine/);
  st = await summary();
  assert.equal(st.hp, st.maxHp);
  assert.equal(st.mp, st.maxMp);
  await closeModalIfOpen();
  await passThrough(15, 16, "ArrowDown");
  st = await summary();
  assert.equal(st.area, "coral_harbor");

  // 8. Open Calder's Reef Forge shop and buy tideforged gear through the UI.
  await talkViaE(25, 10);
  assert.match(await page.locator(".modal h2").textContent(), /Reef Smith Calder/);
  await clickButton(/Browse Calder/);
  assert.match(await page.locator(".modal h2").textContent(), /Calder's Reef Forge/);
  const smithGold = (await summary()).gold;
  await page.locator('button[data-shop-command="buy"][data-item-id="tideglass_charm"]').first().click();
  await page.waitForTimeout(220);
  st = await summary();
  assert.equal(st.gold, smithGold - 110);
  assert.equal(st.inventory.some((e) => e.itemId === "tideglass_charm" && e.quantity >= 1), true);
  await closeModalIfOpen();

  assert.deepEqual(errors, [], `browser errors: ${errors.join(" | ")}`);
  console.log("Browser eastern OK:", { area: st.area, level: st.level, gold: st.gold, quests: Object.fromEntries(Object.entries(st.quests).map(([k, v]) => [k, v.status])) });
} finally {
  await browser.close();
}
