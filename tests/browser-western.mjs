#!/usr/bin/env node
// Optional browser check for the western fairy-woods expansion (not part of `npm test`).
// Uses the QA hook to set up an end-of-south character, then drives the real UI through
// the West Gate, Silverglen services, Moonwell Grove, Gloamwood, Moonmere and the Dreamspire.
// Usage:
//   python3 -m http.server 8080
//   NODE_PATH=../lodalite-com/tests/node_modules node tests/browser-western.mjs
import { createRequire } from "node:module";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright-core"));
} catch {
  try {
    ({ chromium } = createRequire("/home/jarad/git/lok-lodalite-com/tests/package.json")("playwright-core"));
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
      equipment: JSON.parse(JSON.stringify(s.player.equipment)),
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
  for (let guard = 0; guard < 240; guard++) {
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
    if (st.hp < st.maxHp * 0.6) {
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

  await page.evaluate(async () => {
    const s = window.__LOKARTA_TEST__.getState();
    const reg = window.__LOKARTA_TEST__.getRegistry();
    const mod = await import("/src/player/character.js");
    s.quests.q4_moonfang_alpha = { status: "turned_in", progress: {} };
    s.quests.east_hierophant = { status: "turned_in", progress: {} };
    s.quests.south_regent = { status: "turned_in", progress: {} };
    s.player.level = 24;
    s.player.xp = 1323;
    s.player.gold = 1400;
    s.player.inventory = s.player.inventory.filter((e) => e.itemId.endsWith("_potion") === false);
    mod.addItem(reg, s.player, "moonlit_health_potion", 5);
    const stats = mod.getDerivedStats(reg, s.player);
    s.player.hp = stats.maxHp;
    s.player.mp = stats.maxMp;
  });

  // 1. Real West Gate transition.
  await passThrough(2, 16, "ArrowLeft");
  let st = await summary();
  assert.equal(st.area, "silverglen");
  assert.deepEqual(st.pos, { x: 36, y: 14 });

  // 2. Accept the first western quest from Warden Sylvara.
  await talkViaE(12, 12);
  assert.match(await page.locator(".modal h2").textContent(), /Warden Sylvara/);
  await clickButton(/Accept: Whispers in the Briar/);
  st = await summary();
  assert.equal(st.quests.west_briar.status, "active");
  await closeModalIfOpen();

  // 3. Merchant Aelith sells moonlit supplies.
  await talkViaE(25, 10);
  assert.match(await page.locator(".modal h2").textContent(), /Merchant Aelith/);
  await clickButton(/Browse Aelith/);
  assert.match(await page.locator(".modal h2").textContent(), /Aelith's Moon Market/);
  const goldBefore = (await summary()).gold;
  await page.locator('button[data-shop-command="buy"][data-item-id="moonlit_health_potion"]').first().click();
  await page.waitForTimeout(220);
  st = await summary();
  assert.equal(st.gold, goldBefore - 50);
  await closeModalIfOpen();

  // 4. Feywright Nim sells western gear; buy and equip gloamsteel.
  await talkViaE(33, 14);
  assert.match(await page.locator(".modal h2").textContent(), /Feywright Nim/);
  await clickButton(/Browse Nim/);
  assert.match(await page.locator(".modal h2").textContent(), /Nim's Feywright Forge/);
  await page.locator('button[data-shop-command="buy"][data-item-id="gloamsteel_blade"]').first().click();
  await page.waitForTimeout(220);
  await closeModalIfOpen();
  await page.evaluate(() => window.__LOKARTA_TEST__.dispatch({ type: "equip", itemId: "gloamsteel_blade" }));
  st = await summary();
  assert.equal(st.equipment.main_hand, "gloamsteel_blade");

  // 5. Enter the Moonwell Grove and heal with Springkeeper Niamh.
  await page.evaluate(() => { const s = window.__LOKARTA_TEST__.getState(); s.player.hp = 10; s.player.mp = 0; });
  await passThrough(16, 8, "ArrowUp");
  st = await summary();
  assert.equal(st.area, "moonwell_grove");
  await talkViaE(15, 6);
  assert.match(await page.locator(".modal h2").textContent(), /Springkeeper Niamh/);
  await clickButton(/Rest at the Moonwell/);
  st = await summary();
  assert.equal(st.hp, st.maxHp);
  assert.equal(st.mp, st.maxMp);
  await closeModalIfOpen();
  await passThrough(15, 16, "ArrowDown");
  assert.equal((await summary()).area, "silverglen");

  // 6. Real transition to Gloamwood and a real keyboard fight with a thornling.
  await passThrough(1, 14, "ArrowLeft");
  st = await summary();
  assert.equal(st.area, "gloamwood");
  st = await fightUntil("thornling", (s) => (s.quests.west_briar?.progress?.clear_thornlings || 0) >= 1, "thornling");
  assert.ok(st.hp > 0);

  // 7. Travel through Moonmere to the Dreamspire threshold and speak with Herald Lark.
  await passThrough(1, 14, "ArrowLeft");
  st = await summary();
  assert.equal(st.area, "moonmere");
  await passThrough(19, 1, "ArrowUp");
  st = await summary();
  assert.equal(st.area, "dreamspire");
  const hasBoss = await page.evaluate(() => window.__LOKARTA_TEST__.getState().entities.some((e) => e.defId === "gloam_sovereign"));
  assert.equal(hasBoss, true);
  await talkViaE(19, 22);
  assert.match(await page.locator(".modal h2").textContent(), /Herald Lark/);
  assert.match(await page.locator(".modal").textContent(), /Dreamspire|Gloam Sovereign/i);
  await closeModalIfOpen();

  assert.deepEqual(errors, [], `browser errors: ${errors.join(" | ")}`);
  console.log("Browser western OK:", {
    area: st.area, level: st.level, gold: st.gold,
    quests: Object.fromEntries(Object.entries(st.quests).map(([k, v]) => [k, v.status])),
  });
} finally {
  await browser.close();
}
