#!/usr/bin/env node
// Optional browser smoke test (not part of `npm test`).
// Usage:
//   python3 -m http.server 8080
//   NODE_PATH=../lodalite-com/tests/node_modules node tests/browser-smoke.mjs
// Env: LOKARTA_URL (default http://127.0.0.1:8080/), CHROME_PATH.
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
const executablePath = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(`console: ${msg.text()}`);
});
page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));

async function state() {
  return page.evaluate(() => window.__LOKARTA_TEST__?.getState());
}

try {
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  assert.match(await page.locator(".modal h2").textContent(), /Lokarta/);
  // Fresh save in a clean context.
  await page.getByRole("button", { name: "New Game" }).click();
  assert.match(await page.locator(".modal h2").textContent(), /Choose Your Vocation/);
  await page.getByRole("button", { name: /Play as Fighter/ }).click();
  await page.waitForTimeout(400);
  let s = await state();
  assert.equal(s.areaId, "havenreach");
  assert.equal(s.player.vocation, "fighter");
  assert.equal(s.player.level, 1);
  assert.equal(await page.locator(".loadout-slot").count(), 8);
  assert.equal(await page.locator(".backpack-slot").count(), 36);

  // Move with keyboard; grid position changes. Remember the spawn row.
  const startPos = { ...s.playerPos };
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(600);
  await page.keyboard.up("ArrowUp");
  await page.waitForTimeout(150);
  s = await state();
  assert.ok(s.playerPos.y < startPos.y, "player should have moved north");

  // Return to spawn row then read the notice board with E.
  await page.keyboard.down("ArrowDown");
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(50);
    s = await state();
    if (s.playerPos.y >= startPos.y) break;
  }
  await page.keyboard.up("ArrowDown");
  await page.waitForTimeout(150);
  await page.keyboard.press("KeyE");
  await page.waitForTimeout(250);
  assert.equal(await page.evaluate(() => window.__LOKARTA_TEST__.getOverlayType()), "notice");
  assert.match(await page.locator(".modal h2").textContent(), /Havenreach Notice Board/);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  assert.equal(await page.evaluate(() => window.__LOKARTA_TEST__.isOverlayOpen()), false);

  // Help modal opens and closes.
  await page.getByRole("button", { name: "Help" }).click();
  assert.match(await page.locator(".modal h2").textContent(), /How to Play/);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);

  // Save exists; reload shows Continue and restores position.
  await page.getByRole("button", { name: "Title" }).click();
  await page.waitForTimeout(150);
  await page.getByRole("button", { name: /Continue Journey/ }).click();
  await page.waitForTimeout(300);
  s = await state();
  assert.equal(s.areaId, "havenreach");
  assert.deepEqual(errors, [], `browser errors: ${errors.join(" | ")}`);
  console.log("Browser smoke OK:", {
    url,
    vocation: s.player.vocation,
    area: s.areaId,
    pos: s.playerPos,
  });
} finally {
  await browser.close();
}
