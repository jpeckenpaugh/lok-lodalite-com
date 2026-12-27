// Modal overlays: title/vocation creation, NPC dialogue, shop, notices, defeat, help.
import { sellPrice } from "../player/economy.js";
import { itemStatsText } from "./hud.js";

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function createOverlays({ root, registry, getState }) {
  const overlayRoot = root.getElementById("overlay-root");
  let current = null;

  function hide() {
    overlayRoot.hidden = true;
    overlayRoot.innerHTML = "";
    overlayRoot.classList.remove("title-mode");
    current = null;
  }

  function open(modalClass, html) {
    overlayRoot.hidden = false;
    overlayRoot.classList.toggle("title-mode", current?.type === "start");
    overlayRoot.innerHTML = `<div class="modal ${modalClass}" role="dialog" aria-modal="true">${html}</div>`;
    const focusTarget = overlayRoot.querySelector("[data-autofocus]") || overlayRoot.querySelector("button");
    if (focusTarget) focusTarget.focus();
  }

  function close() {
    hide();
  }

  function isOpen() {
    return Boolean(current);
  }

  function getType() {
    return current?.type || null;
  }

  // ---- Start / Title ----
  function showStart({ hasSave, saveInfo, onContinue, onNewGame }) {
    current = { type: "start" };
    const saveBlock = hasSave
      ? `<p class="modal-subtitle">${esc(saveInfo || "A saved journey was found in this browser.")}</p>`
      : `<p class="modal-subtitle">No saved journey yet.</p>`;
    open(
      "narrow",
      `<div class="title-kicker">A NORTHERN EXPEDITION</div>
       <h2 class="title-logo">Lokarta</h2>
       <p class="title-tagline">Come into the light.</p>
       <p>Beyond the walls of Havenreach, the north road winds through sleeping farms, whispering pines, and caves that remember older names. Choose a path. Survive the wilds. Bring back what you find.</p>
       ${saveBlock}
       <div class="start-buttons">
         ${hasSave ? `<button type="button" class="btn primary" data-role="continue" data-autofocus>Continue Journey</button>` : ""}
         <button type="button" class="btn ${hasSave ? "" : "primary"}" data-role="new" ${hasSave ? "" : "data-autofocus"}>New Game</button>
       </div>`
    );
    overlayRoot.querySelector('[data-role="continue"]')?.addEventListener("click", () => onContinue?.());
    overlayRoot.querySelector('[data-role="new"]')?.addEventListener("click", () => onNewGame?.());
  }

  // ---- Vocation select ----
  function showVocationSelect({ onChoose, onCancel }) {
    current = { type: "vocation" };
    overlayRoot.classList.remove("title-mode");
    const cards = registry
      .all("vocations")
      .map((v) => {
        const gear = Object.entries(v.startingEquipment || {})
          .map(([slot, itemId]) => {
            const item = registry.get("items", itemId);
            return `<div>${slot.replace("_", " ")}: ${esc(item?.name || itemId)}</div>`;
          })
          .join("");
        const packs = (v.startingItems || [])
          .map((s) => registry.get("items", s.itemId)?.name || s.itemId)
          .join(", ");
        const ability = registry.get("abilities", v.abilities?.[0]);
        return `<div class="vocation-card" style="border-top: 3px solid ${esc(v.color)}">
          <div class="voc-tag">${esc(v.tagline)}</div>
          <h3 style="color:${esc(v.color)}">${esc(v.name)}</h3>
          <p>${esc(v.description)}</p>
          <div class="voc-gear">
            ${gear}
            <div>pack: ${esc(packs)}</div>
            <div>ability: ${esc(ability?.name || "—")} — ${esc(ability?.description || "")}</div>
            <div>gold: ${v.startingGold}</div>
          </div>
          <button type="button" class="btn primary" data-vocation="${esc(v.id)}">Play as ${esc(v.name)}</button>
        </div>`;
      })
      .join("");
    open(
      "wide",
      `<h2>Choose Your Vocation</h2>
       <p class="modal-subtitle">You begin in Havenreach at level 1 with working gear and supplies. No opening draft, no tutorial overlay.</p>
       <div class="vocation-grid">${cards}</div>
       ${onCancel ? `<div class="modal-actions"><button type="button" class="btn ghost" data-role="cancel">Back to Title</button></div>` : ""}`
    );
    overlayRoot.querySelectorAll("[data-vocation]").forEach((btn) => {
      btn.addEventListener("click", () => onChoose?.(btn.dataset.vocation));
    });
    overlayRoot.querySelector('[data-role="cancel"]')?.addEventListener("click", () => onCancel?.());
  }

  // ---- Dialogue ----
  function showDialogue(interaction, opts = {}) {
    current = { type: "dialogue", interaction, opts };
    const lines = (interaction.lines || []).map((line) => `<p>${esc(line)}</p>`).join("");
    const actionButtons = (interaction.actions || [])
      .map(
        (action, i) =>
          `<button type="button" class="btn primary" data-dialogue-action="${i}">${esc(action.label)}</button>`
      )
      .join("");
    const subtitle = interaction.kind === "npc" ? "Conversation" : "Friendly creature";
    open(
      "narrow",
      `<h2>${esc(interaction.name)}</h2>
       <p class="modal-subtitle">${esc(subtitle)}</p>
       <div class="dialogue-lines">${lines || "<p>…</p>"}</div>
       <div class="modal-actions">
         ${actionButtons}
         <button type="button" class="btn ghost" data-role="leave" ${actionButtons ? "" : "data-autofocus"}>Close</button>
       </div>`
    );
    overlayRoot.querySelectorAll("[data-dialogue-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const action = interaction.actions[Number(btn.dataset.dialogueAction)];
        if (action) opts.onAction?.(action, interaction);
      });
    });
    overlayRoot.querySelector('[data-role="leave"]')?.addEventListener("click", () => {
      opts.onClose?.();
    });
  }

  // ---- Shop ----
  function renderShop() {
    const { shopId, opts } = current;
    const shop = registry.get("shops", shopId);
    const state = getState();
    if (!shop || !state) {
      hide();
      return;
    }
    const gold = state.player.gold;
    const buyRows = (shop.stock || [])
      .map((itemId) => {
        const item = registry.get("items", itemId);
        if (!item) return "";
        const stats = itemStatsText(item);
        const buy10 = item.type === "ammo";
        const total10 = item.value * 10;
        return `<div class="shop-row">
          <div>
            <div class="shop-item-name">${esc(item.name)}</div>
            <div class="shop-item-desc">${esc(stats || item.description)}</div>
          </div>
          <div class="shop-item-actions">
            <span class="shop-price">${item.value} g</span>
            <button type="button" class="btn small" data-shop-command="buy" data-item-id="${esc(itemId)}" data-quantity="1" ${
              gold < item.value ? "disabled" : ""
            }>Buy 1</button>
            ${
              buy10
                ? `<button type="button" class="btn small" data-shop-command="buy" data-item-id="${esc(itemId)}" data-quantity="10" ${
                    gold < total10 ? "disabled" : ""
                  }>Buy 10</button>`
                : ""
            }
          </div>
        </div>`;
      })
      .join("");
    const sellRows = state.player.inventory
      .map((entry) => {
        const item = registry.get("items", entry.itemId);
        if (!item) return "";
        const unit = sellPrice(item, shop);
        return `<div class="shop-row">
          <div>
            <div class="shop-item-name">${esc(item.name)}${entry.quantity > 1 ? ` ×${entry.quantity}` : ""}</div>
            <div class="shop-item-desc">${esc(itemStatsText(item) || item.type)}</div>
          </div>
          <div class="shop-item-actions">
            <span class="shop-price">${unit} g</span>
            <button type="button" class="btn small" data-shop-command="sell" data-item-id="${esc(entry.itemId)}" data-quantity="1">Sell 1</button>
            ${
              entry.quantity > 1
                ? `<button type="button" class="btn small" data-shop-command="sell" data-item-id="${esc(entry.itemId)}" data-quantity="${entry.quantity}">Sell All</button>`
                : ""
            }
          </div>
        </div>`;
      })
      .join("");
    open(
      "wide",
      `<h2>${esc(shop.name)}</h2>
       <p class="modal-subtitle">${esc(shop.greeting)}</p>
       <p>Your gold: <span class="shop-gold">${gold} g</span></p>
       <div class="shop-layout">
         <div class="shop-column">
           <h3>Buy</h3>
           ${buyRows || `<div class="shop-empty">Nothing in stock.</div>`}
         </div>
         <div class="shop-column">
           <h3>Sell from Backpack</h3>
           ${sellRows || `<div class="shop-empty">Nothing to sell.</div>`}
         </div>
       </div>
       <div class="modal-actions">
         <button type="button" class="btn ghost" data-role="leave">Leave Shop</button>
       </div>`
    );
    overlayRoot.querySelectorAll("[data-shop-command]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const quantity = Number(btn.dataset.quantity);
        const itemId = btn.dataset.itemId;
        if (btn.dataset.shopCommand === "buy") {
          opts.onCommand?.({ type: "shop_buy", shopId, itemId, quantity });
        } else {
          opts.onCommand?.({ type: "shop_sell", shopId, itemId, quantity });
        }
      });
    });
    overlayRoot.querySelector('[data-role="leave"]')?.addEventListener("click", () => {
      opts.onClose?.();
    });
  }

  function showShop(shopId, opts = {}) {
    current = { type: "shop", shopId, opts };
    renderShop();
  }

  // ---- Notice (signs, etc.) ----
  function showNotice({ title, subtitle, lines, footer }, opts = {}) {
    current = { type: "notice", opts };
    const paragraphs = (lines || []).map((line) => `<p>${esc(line)}</p>`).join("");
    open(
      "narrow",
      `<h2>${esc(title)}</h2>
       ${subtitle ? `<p class="modal-subtitle">${esc(subtitle)}</p>` : ""}
       ${paragraphs}
       ${footer ? `<p class="modal-subtitle">${esc(footer)}</p>` : ""}
       <div class="modal-actions">
         <button type="button" class="btn primary" data-role="close" data-autofocus>Close</button>
       </div>`
    );
    overlayRoot.querySelector('[data-role="close"]')?.addEventListener("click", () => opts.onClose?.());
  }

  // ---- Defeat ----
  function showDefeat({ areaName }, opts = {}) {
    current = { type: "defeat", opts };
    open(
      "narrow defeat-modal",
      `<h2>You Have Fallen</h2>
       <p>${esc(areaName || "The wilds")} has claimed you for now. The Dawn does not let its travelers stay lost.</p>
       <p>You will wake at the Temple of Havenreach with your gear, pack, and quests intact.</p>
       <div class="modal-actions">
         <button type="button" class="btn primary" data-role="respawn" data-autofocus>Wake at the Temple</button>
       </div>`
    );
    overlayRoot.querySelector('[data-role="respawn"]')?.addEventListener("click", () => opts.onRespawn?.());
  }

  // ---- Help ----
  function showHelp(opts = {}) {
    current = { type: "help", opts };
    open(
      "wide",
      `<h2>How to Play</h2>
       <p class="modal-subtitle">Lokarta is a real-time grid RPG. The world keeps ticking while you act.</p>
       <div class="help-grid">
         <div>
           <h3>Controls</h3>
           <ul class="key-list">
             <li><kbd>WASD</kbd><span>or Arrow keys — move one tile (hold to walk)</span></li>
             <li><kbd>Space</kbd><span>Basic attack with your equipped weapon</span></li>
             <li><kbd>1</kbd><span>First vocation ability</span></li>
             <li><kbd>2</kbd><span>Second vocation ability (unlocks at level 3)</span></li>
             <li><kbd>3</kbd><span>Drink a Health Potion (auto-selects carried tier)</span></li>
             <li><kbd>4</kbd><span>Drink a Mana Potion (auto-selects carried tier)</span></li>
             <li><kbd>E</kbd><span>Talk, read signs, open chests, rest</span></li>
             <li><kbd>Tab</kbd><span>Cycle attack targets; click an enemy to target</span></li>
             <li><kbd>Esc</kbd><span>Close dialogs and shops</span></li>
           </ul>
         </div>
         <div>
           <h3>Expedition Tips</h3>
           <ul class="key-list">
             <li><kbd>i</kbd><span>Click a backpack item to use or equip it; click worn gear to take it off.</span></li>
             <li><kbd>i</kbd><span>Merchants and the smith buy loot and sell supplies. The temple heals for free.</span></li>
             <li><kbd>i</kbd><span>Rats and boars guard their ground; wolves bite hard; harmless wildlife flees.</span></li>
             <li><kbd>i</kbd><span>Gold, loot, quests, and position save automatically in this browser.</span></li>
             <li><kbd>i</kbd><span>If you fall, you wake at the Havenreach temple with everything intact.</span></li>
           </ul>
         </div>
       </div>
       <div class="modal-actions">
         <button type="button" class="btn primary" data-role="close" data-autofocus>Back to the World</button>
       </div>`
    );
    overlayRoot.querySelector('[data-role="close"]')?.addEventListener("click", () => {
      opts?.onClose?.();
    });
  }

  function refresh() {
    if (current?.type === "shop") renderShop();
  }

  return {
    showStart,
    showVocationSelect,
    showDialogue,
    showShop,
    showNotice,
    showDefeat,
    showHelp,
    refresh,
    close,
    isOpen,
    getType,
  };
}
