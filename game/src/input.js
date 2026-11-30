// input.js - keyboard + mouse. One job: turn device events into a
// plain input state the game reads each tick. Edge-triggered actions
// (gather, craft, eat...) are queued as one-shot flags the loop consumes.

export function createInput() {
  return {
    left: false, right: false, up: false, down: false,
    mouseX: 0, mouseY: 0, mouseDown: false,
    // One-shot actions, consumed by main.js each tick:
    gather: false, craftToggle: false, eat: false, cook: false,
    spear: false, pause: false, mute: false, restart: false, start: false,
    craftKey: null, // '1'..'5' when pressed
  };
}

const KEYMAP = {
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
};

export function attachInput(canvas, input, onFirstGesture) {
  let gestured = false;
  const gesture = () => {
    if (!gestured) { gestured = true; onFirstGesture && onFirstGesture(); }
  };

  window.addEventListener('keydown', (e) => {
    gesture();
    const dir = KEYMAP[e.code];
    if (dir) { input[dir] = true; e.preventDefault(); }
    if (e.repeat) return;
    switch (e.code) {
      case 'KeyE': input.gather = true; break;
      case 'KeyQ': input.craftToggle = true; break;
      case 'KeyF': input.eat = true; break;
      case 'KeyC': input.cook = true; break;
      case 'Space': input.spear = true; e.preventDefault(); break;
      case 'KeyP': input.pause = true; break;
      case 'KeyM': input.mute = true; break;
      case 'KeyR': input.restart = true; break;
      case 'Enter': input.start = true; break;
      case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4': case 'Digit5':
        input.craftKey = e.code.slice(-1); break;
    }
  });
  window.addEventListener('keyup', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) input[dir] = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    gesture();
    input.mouseDown = true;
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
    // Click gathers when close to a node, otherwise it is a spear thrust
    // direction cue; main.js decides.
    input.gather = true;
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function consumeActions(input) {
  const a = {
    gather: input.gather, craftToggle: input.craftToggle, eat: input.eat,
    cook: input.cook, spear: input.spear, pause: input.pause,
    mute: input.mute, restart: input.restart, start: input.start,
    craftKey: input.craftKey,
  };
  input.gather = false; input.craftToggle = false; input.eat = false;
  input.cook = false; input.spear = false; input.pause = false;
  input.mute = false; input.restart = false; input.start = false;
  input.craftKey = null;
  return a;
}
