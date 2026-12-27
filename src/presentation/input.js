// Keyboard + pointer input mapping. Presentation infrastructure.
const DIR_KEYS = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

const ACTION_KEYS = {
  Space: "attack",
  Digit1: "ability",
  Numpad1: "ability",
  Digit2: "ability2",
  Numpad2: "ability2",
  Digit3: "health_potion",
  Numpad3: "health_potion",
  Digit4: "mana_potion",
  Numpad4: "mana_potion",
  KeyE: "interact",
  Tab: "cycle_target",
};

function isTypingTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return Boolean(target.isContentEditable);
}

export function createInput({ canvas, actions, canControl }) {
  const held = [];

  function sendMove() {
    if (!canControl()) return;
    if (held.length === 0) {
      actions.onMove?.(0, 0);
      return;
    }
    const dir = DIR_KEYS[held[held.length - 1]];
    if (dir) actions.onMove?.(dir[0], dir[1]);
  }

  function onKeyDown(event) {
    if (isTypingTarget(event.target)) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === "Escape") {
      event.preventDefault();
      actions.onEscape?.();
      return;
    }
    if (DIR_KEYS[event.code]) {
      event.preventDefault();
      if (!canControl()) return;
      if (!held.includes(event.code)) held.push(event.code);
      sendMove();
      return;
    }
    const action = ACTION_KEYS[event.code];
    if (!action) return;
    if (event.repeat) {
      event.preventDefault();
      return;
    }
    if (action === "cycle_target" || action === "attack") event.preventDefault();
    if (!canControl()) return;
    actions.onAction?.(action);
  }

  function onKeyUp(event) {
    if (DIR_KEYS[event.code]) {
      const index = held.indexOf(event.code);
      if (index >= 0) held.splice(index, 1);
      if (canControl()) sendMove();
    }
  }

  function onBlur() {
    held.length = 0;
    actions.onCancelHeld?.();
  }

  function onVisibility() {
    if (document.hidden) onBlur();
  }

  function onCanvasClick(event) {
    actions.onCanvasClick?.(event);
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
  document.addEventListener("visibilitychange", onVisibility);
  canvas.addEventListener("click", onCanvasClick);

  return {
    clearHeld() {
      held.length = 0;
    },
    destroy() {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("click", onCanvasClick);
    },
  };
}
