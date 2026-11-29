// Keyboard input for two players on one keyboard: which codes are held right now, and which
// were pressed since the last step (the edge an attack or a menu confirm fires on). Reads
// KeyboardEvent.code so the pads work on any layout, and swallows the game keys' defaults
// (arrow keys scrolling, and so on).
import { PADS } from './config.js';

const GAME_CODES = new Set(['Enter', 'Escape', 'Space']);
for (const pad of PADS) for (const code of Object.values(pad)) GAME_CODES.add(code);

export function createInput() {
  const held = new Set();
  let pressed = new Set();

  window.addEventListener('keydown', (event) => {
    if (GAME_CODES.has(event.code)) event.preventDefault();
    if (!event.repeat) {
      if (!held.has(event.code)) pressed.add(event.code);
      held.add(event.code);
    }
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
    pressed.clear();
  });

  return {
    /** One player's pad for this step: held directions/block, and edge-triggered buttons. */
    pad(index) {
      const keys = PADS[index];
      return {
        left: held.has(keys.left),
        right: held.has(keys.right),
        jump: pressed.has(keys.jump),
        block: held.has(keys.block),
        light: pressed.has(keys.light),
        heavy: pressed.has(keys.heavy),
        special: pressed.has(keys.special),
      };
    },
    /** Was this code pressed since the last step? (menus, pause, rematch) */
    pressed(code) {
      return pressed.has(code);
    },
    /** Call once per step, after every reader has had its edges. */
    endStep() {
      pressed = new Set();
    },
  };
}
