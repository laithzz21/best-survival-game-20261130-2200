// Keyboard and pointer input. Held keys give a steering direction; one-shot presses (gather,
// eat, build, swing, jump, pause) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. The loop reads one plain input object
// per step, which is also what the screenshot autopilot feeds the world directly.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_GATHER = 4;
export const ACTION_EAT = 8;
export const ACTION_BUILD_FIRE = 16;
export const ACTION_BUILD_SHELTER = 32;
export const ACTION_SWING = 64;
export const ACTION_JUMP = 128;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const GATHER = new Set(['KeyE']);
const EAT = new Set(['KeyQ']);
const BUILD_FIRE = new Set(['Digit1']);
const BUILD_SHELTER = new Set(['Digit2']);
const SWING = new Set(['Space']);
const JUMP = new Set(['KeyW', 'ArrowUp']);

export function createInput(target) {
  let left = false;
  let right = false;
  let actions = 0;
  let mouse = { x: 640, y: 360, down: false, clicked: false };

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (GATHER.has(event.code)) { if (!event.repeat) actions |= ACTION_GATHER; }
    else if (EAT.has(event.code)) { if (!event.repeat) actions |= ACTION_EAT; }
    else if (BUILD_FIRE.has(event.code)) { if (!event.repeat) actions |= ACTION_BUILD_FIRE; }
    else if (BUILD_SHELTER.has(event.code)) { if (!event.repeat) actions |= ACTION_BUILD_SHELTER; }
    else if (SWING.has(event.code)) { if (!event.repeat) actions |= ACTION_SWING; }
    else if (JUMP.has(event.code)) { if (!event.repeat) actions |= ACTION_JUMP; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    mouse = {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
      down: true,
      clicked: true,
    };
  });
  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 1280;
    mouse.y = ((event.clientY - rect.top) / rect.height) * 720;
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });

  return {
    /** -1 for left, 1 for right, 0 for neither or both. */
    direction() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The pointer's logical position and whether it was just clicked. */
    takeClick() {
      const clicked = mouse.clicked;
      mouse.clicked = false;
      return clicked ? { x: mouse.x, y: mouse.y } : null;
    },
    mousePos() {
      return { x: mouse.x, y: mouse.y };
    },
  };
}

/** A blank step input: what the world gets when nothing is pressed. */
export function blankInput() {
  return {
    move: 0,
    jump: false,
    gather: false,
    eat: false,
    build: null,
    swing: false,
    swingAt: null,
    confirm: false,
    pause: false,
  };
}
