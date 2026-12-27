#!/usr/bin/env node
// Optional full browser journey (not part of `npm test`).
// Drives the real UI for dialogue/shop/temple/forge/reload/death/respawn and
// uses keyboard combat + test-hook positioning to reach encounters without
// spending minutes walking. Usage:
//   python3 -m http.server 8080
//   NODE_PATH=../lodalite-com/tests/node_modules node tests/browser-journey.mjs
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
async function hold(key, ms = 280) {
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
      const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];
      for (const [dx, dy] of dirs) {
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
  for (let guard = 0; guard < 220; guard++) {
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
    if (st.hp < st.maxHp * 0.45) {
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
    await page.waitForTimeout(200);
  }
  throw new Error(`timed out during ${label} after ${attacks} attacks`);
}

try {
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  await clickButton("New Game");
  await page.getByRole("button", { name: /Play as Fighter/ }).click();
  await page.waitForTimeout(500);
  let st = await summary();
  assert.equal(st.area, "havenreach");
  assert.equal(st.level, 1);

  // 1. Notice board via E, close with Escape.
  await page.keyboard.press("KeyE");
  await page.waitForTimeout(220);
  assert.equal((await summary()).overlay, "notice");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(180);
  assert.equal((await summary()).overlayOpen, false);

  // 2. Captain Orla: accept q1 via UI.
  await talkViaE(22, 3);
  assert.match(await page.locator(".modal h2").textContent(), /Captain Orla/);
  await clickButton(/Accept: Rats on the North Road/);
  st = await summary();
  assert.equal(st.quests.q1_north_road.status, "active");

  // 3. North gate -> farms -> farmhouse -> Farmer Holt.
  await passThrough(22, 2, "ArrowUp");
  st = await summary();
  assert.equal(st.area, "farms");
  await passThrough(7, 9, "ArrowUp");
  st = await summary();
  assert.equal(st.area, "silverbrook_farmhouse");
  await talkViaE(15, 9);
  assert.match(await page.locator(".modal h2").textContent(), /Farmer Holt/);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  await passThrough(15, 16, "ArrowDown");
  st = await summary();
  assert.equal(st.area, "farms");

  // 4. Shepherd Ilse counts the talk objective; then kill four field rats.
  await talkViaE(13, 12);
  assert.match(await page.locator(".modal h2").textContent(), /Shepherd Ilse/);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  await fightUntil("field_rat", (s) => {
    const p = s.quests.q1_north_road?.progress || {};
    return (p.clear_rats || 0) >= 4 && (p.talk_ilse || 0) >= 1;
  }, "field rats");

  // 5. Return to town, turn in q1.
  await passThrough(16, 22, "ArrowDown");
  st = await summary();
  assert.equal(st.area, "havenreach");
  await talkViaE(22, 3);
  await clickButton(/Turn in: Rats on the North Road/);
  st = await summary();
  assert.equal(st.quests.q1_north_road.status, "turned_in");
  assert.ok(st.level >= 2);

  // 6. Trading Post: sell tails, buy potion via shop UI.
  await passThrough(28, 8, "ArrowUp");
  assert.equal((await summary()).area, "havenreach_trade");
  await talkViaE(15, 6);
  assert.match(await page.locator(".modal h2").textContent(), /Merchant Tobin/);
  await clickButton(/Browse Tobin/);
  assert.match(await page.locator(".modal h2").textContent(), /Tobin's Trade Goods/);
  const sellAllTail = page.locator('button[data-shop-command="sell"][data-item-id="rat_tail"]').last();
  if ((await sellAllTail.count()) > 0) {
    await sellAllTail.click();
    await page.waitForTimeout(220);
  }
  const goldBefore = (await summary()).gold;
  await page.locator('button[data-shop-command="buy"][data-item-id="health_potion"]').first().click();
  await page.waitForTimeout(220);
  st = await summary();
  assert.equal(st.gold, goldBefore - 12);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(180);
  await passThrough(15, 16, "ArrowDown");
  assert.equal((await summary()).area, "havenreach");

  // 7. Temple: hurt, enter, heal via dialogue.
  await page.evaluate(() => { const s = window.__LOKARTA_TEST__.getState(); s.player.hp = 10; s.player.mp = 0; });
  await passThrough(9, 8, "ArrowUp");
  assert.equal((await summary()).area, "havenreach_temple");
  await talkViaE(15, 6);
  assert.match(await page.locator(".modal h2").textContent(), /Sister Elowen/);
  await clickButton(/Rest at the Dawn altar/);
  st = await summary();
  assert.equal(st.hp, st.maxHp);
  assert.equal(st.mp, st.maxMp);
  await passThrough(15, 16, "ArrowDown");
  assert.equal((await summary()).area, "havenreach");

  // 8. Forge: talk Hagar, open shop, leave.
  await passThrough(34, 15, "ArrowUp");
  assert.equal((await summary()).area, "havenreach_forge");
  await talkViaE(15, 7);
  assert.match(await page.locator(".modal h2").textContent(), /Smith Hagar/);
  await clickButton(/Browse Hagar/);
  assert.match(await page.locator(".modal h2").textContent(), /Hagar's Forge/);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(180);
  await passThrough(15, 16, "ArrowDown");
  assert.equal((await summary()).area, "havenreach");

  // 9. Mid-run reload + Continue.
  const beforeReload = await summary();
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  await clickButton(/Continue Journey/);
  await page.waitForTimeout(350);
  st = await summary();
  assert.equal(st.area, beforeReload.area);
  assert.equal(st.gold, beforeReload.gold);
  assert.equal(st.quests.q1_north_road.status, "turned_in");
  assert.deepEqual(st.inventory, beforeReload.inventory);

  // 10. Death -> temple respawn via defeat overlay.
  await page.evaluate(async () => {
    const combat = await import("/src/sim/combat.js");
    const s = window.__LOKARTA_TEST__.getState();
    const reg = window.__LOKARTA_TEST__.getRegistry();
    combat.applyDamage(s, reg, { raw: 99999, sourceId: "test", sourceName: "Trap", abilityName: "Test", targetPlayer: true });
  });
  await page.waitForTimeout(350);
  assert.equal((await summary()).overlay, "defeat");
  await clickButton(/Wake at the Temple/);
  await page.waitForTimeout(350);
  st = await summary();
  assert.equal(st.dead, false);
  assert.equal(st.area, "havenreach");
  assert.deepEqual(st.pos, { x: 9, y: 8 });
  assert.equal(st.hp, st.maxHp);

  // 11. Travel north to woods via real transitions.
  await passThrough(22, 2, "ArrowUp");
  assert.equal((await summary()).area, "farms");
  await passThrough(16, 1, "ArrowUp");
  assert.equal((await summary()).area, "meadows");
  await passThrough(18, 1, "ArrowUp");
  assert.equal((await summary()).area, "whispering_woods");

  // 12. Ranger Tamsin -> q2; kill four wolves; turn in.
  await talkViaE(19, 22);
  assert.match(await page.locator(".modal h2").textContent(), /Ranger Tamsin/);
  await clickButton(/Accept: Teeth in the Whisper/);
  await fightUntil("grey_wolf", (s) => (s.quests.q2_whispering_wolves?.progress.drive_wolves || 0) >= 4, "grey wolves");
  await talkViaE(19, 22);
  await clickButton(/Turn in: Teeth in the Whisper/);
  st = await summary();
  assert.equal(st.quests.q2_whispering_wolves.status, "turned_in");

  // 13. Cave mouth -> Blackroot Caves; Miner Bram -> q3; kill crawlers + gather glowcaps; turn in.
  await passThrough(33, 5, "ArrowUp");
  assert.equal((await summary()).area, "blackroot_caves");
  await talkViaE(15, 21);
  assert.match(await page.locator(".modal h2").textContent(), /Miner Bram/);
  await clickButton(/Accept: The Miner's Lantern/);
  await fightUntil("cave_crawler", (s) => {
    const p = s.quests.q3_blackroot_miner?.progress || {};
    return (p.clear_crawlers || 0) >= 4 && (p.gather_glowcaps || 0) >= 2;
  }, "cave crawlers");
  await talkViaE(15, 21);
  await clickButton(/Turn in: The Miner's Lantern/);
  st = await summary();
  assert.equal(st.quests.q3_blackroot_miner.status, "turned_in");

  // 14. North tunnel -> Moonfang Ridge; Warden Corwin -> q4; defeat Alpha Wolf; turn in.
  await passThrough(16, 2, "ArrowUp");
  assert.equal((await summary()).area, "moonfang_ridge");
  await talkViaE(14, 20);
  assert.match(await page.locator(".modal h2").textContent(), /Warden Corwin/);
  await clickButton(/Accept: The Alpha of Moonfang/);
  await fightUntil("alpha_wolf", (s) => (s.quests.q4_moonfang_alpha?.progress.slay_alpha || 0) >= 1, "Alpha Wolf");
  await talkViaE(14, 20);
  await clickButton(/Turn in: The Alpha of Moonfang/);
  st = await summary();
  assert.equal(st.quests.q4_moonfang_alpha.status, "turned_in");
  assert.ok(st.level >= 8, `expected level 8+, got ${st.level}`);
  assert.deepEqual(errors, [], `browser errors: ${errors.join(" | ")}`);
  console.log("Browser journey OK:", {
    level: st.level, gold: st.gold, area: st.area,
    quests: Object.fromEntries(Object.entries(st.quests).map(([k, v]) => [k, v.status])),
  });
} finally {
  await browser.close();
}
