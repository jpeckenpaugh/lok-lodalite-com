// Shop economy: prices, buying and selling. Pure module.
import { addItem, removeItem, countItem } from "./character.js";

export function buyPrice(item) {
  return item.value;
}

export function sellPrice(item, shop) {
  if (!item || item.value <= 0) return 0;
  const rate = shop.buyRate ?? 0.5;
  return Math.max(1, Math.floor(item.value * rate));
}

export function buyItem(registry, character, shop, itemId, quantity = 1) {
  const item = registry.get("items", itemId);
  if (!item) return { ok: false, error: "unknown_item", message: "Unknown item." };
  if (!Array.isArray(shop.stock) || !shop.stock.includes(itemId)) {
    return { ok: false, error: "not_in_stock", message: `${shop.name} does not stock that item.` };
  }
  if (!Number.isInteger(quantity) || quantity < 1) {
    return { ok: false, error: "invalid_quantity", message: "Quantity must be a positive integer." };
  }
  const unitPrice = buyPrice(item);
  const total = unitPrice * quantity;
  if (character.gold < total) {
    return { ok: false, error: "not_enough_gold", message: `You need ${total} gold for that.` };
  }
  const added = addItem(registry, character, itemId, quantity);
  if (!added.ok) return added;
  character.gold -= total;
  return { ok: true, itemId, item, quantity, unitPrice, total, goldAfter: character.gold };
}

export function sellItem(registry, character, shop, itemId, quantity = 1) {
  const item = registry.get("items", itemId);
  if (!item) return { ok: false, error: "unknown_item", message: "Unknown item." };
  if (!Number.isInteger(quantity) || quantity < 1) {
    return { ok: false, error: "invalid_quantity", message: "Quantity must be a positive integer." };
  }
  if (countItem(character, itemId) < quantity) {
    return { ok: false, error: "not_in_backpack", message: "You do not have that many to sell." };
  }
  const unitPrice = sellPrice(item, shop);
  const total = unitPrice * quantity;
  removeItem(character, itemId, quantity);
  character.gold += total;
  return { ok: true, itemId, item, quantity, unitPrice, total, goldAfter: character.gold };
}
