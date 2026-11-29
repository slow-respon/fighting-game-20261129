// Keyboard input for two players on one keyboard, plus the UI keys. Attacks are edge
// triggered: a press is consumed by exactly one simulation step, so holding a key never
// queues a flurry of attacks.

export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  jab: 'KeyF', kick: 'KeyG', special: 'KeyH',
};
export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  jab: 'KeyK', kick: 'KeyL', special: 'Semicolon',
};
const UI_CONFIRM = new Set(['Enter', 'Space']);
const UI_PAUSE = new Set(['KeyP', 'Escape']);
/** Keys the page must not scroll on (arrows and space). */
const SWALLOW = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let confirmPressed = false;
  let pausePressed = false;

  function onKeyDown(event) {
    if (SWALLOW.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    pressed.add(event.code);
    if (UI_CONFIRM.has(event.code)) confirmPressed = true;
    if (UI_PAUSE.has(event.code)) pausePressed = true;
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  function onPointerDown() {
    confirmPressed = true;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);

  function moveState(keys) {
    return {
      left: held.has(keys.left),
      right: held.has(keys.right),
      jump: held.has(keys.jump),
      block: held.has(keys.block),
    };
  }
  function attackEdges(keys) {
    const out = {
      jump: pressed.has(keys.jump),
      jab: pressed.has(keys.jab),
      kick: pressed.has(keys.kick),
      special: pressed.has(keys.special),
    };
    pressed.delete(keys.jump);
    pressed.delete(keys.jab);
    pressed.delete(keys.kick);
    pressed.delete(keys.special);
    return out;
  }

  return {
    /** Held movement keys for a player (their key map). */
    move(keys) {
      return moveState(keys);
    },
    /** Edge-triggered action keys for a player; each press is returned once. */
    actions(keys) {
      return attackEdges(keys);
    },
    /** UI edges, each returned once. */
    ui() {
      const out = { confirm: confirmPressed, pause: pausePressed };
      confirmPressed = false;
      pausePressed = false;
      return out;
    },
  };
}

/** An empty input frame: no keys held, no edges. Used by the screenshot autopilot. */
export function emptyInput() {
  return { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false };
}
