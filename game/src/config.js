// Ring Rivals — every tunable number and name lives here: the arena, the clock, the two
// fighters' stats, the move data (startup, active frames, recovery, reach, damage) and the
// keyboard bindings for both players. The other files are rules and drawing; this file is taste.

export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;

/** The floor the fighters stand on, and the walls that keep them in the ring. */
export const GROUND_Y = 600;
export const WALL_LEFT = 64;
export const WALL_RIGHT = 1216;
export const GRAVITY = 0.9;

/** A round lasts this many seconds; a match is the first fighter to take this many rounds. */
export const ROUND_TIME = 99;
export const ROUNDS_TO_WIN = 2;
export const MAX_HEALTH = 100;

/** Special moves are paid for from the meter, which fills as a fighter gives and takes hits. */
export const METER_MAX = 100;
export const METER_SPECIAL_COST = 50;

/**
 * Move data, in 60 fps frames. Light is quick and short; heavy reaches further, hits harder
 * and leaves the attacker open longer; the special is each fighter's signature (see FIGHTERS).
 */
export const MOVES = {
  light: { startup: 6, active: 4, recovery: 10, reach: 86, height: 64, damage: 5, chip: 1, hitstun: 12, blockstun: 7, knockback: 3.4, hitstop: 3, meterGain: 6 },
  heavy: { startup: 13, active: 5, recovery: 21, reach: 108, height: 70, damage: 11, chip: 2, hitstun: 21, blockstun: 12, knockback: 6.8, hitstop: 6, meterGain: 10 },
  specialHit: { damage: 14, chip: 3, hitstun: 24, blockstun: 13, knockback: 8.5, hitstop: 7 },
  projectile: { damage: 12, chip: 2, hitstun: 20, blockstun: 11, knockback: 5.5, hitstop: 5, speed: 7.5, radius: 26 },
};

/** The two fighters: distinct silhouettes, colours, speed and signature specials. */
export const FIGHTERS = [
  {
    name: 'VOLT',
    epithet: 'the Teal Tempest',
    walkSpeed: 4.7,
    jumpVelocity: 16.8,
    specialName: 'VOLT RUSH',
    specialKind: 'dash',
    colors: { main: '#14c8b4', dark: '#0a7d71', light: '#8ff5e6', accent: '#ffb62e', skin: '#f2c094', glove: '#ffffff' },
  },
  {
    name: 'MAGMA',
    epithet: 'the Crimson Wall',
    walkSpeed: 4.0,
    jumpVelocity: 15.6,
    specialName: 'MAGMA WAVE',
    specialKind: 'projectile',
    colors: { main: '#e83a4e', dark: '#8f1f30', light: '#ff9aa6', accent: '#2b2b3a', skin: '#c97e56', glove: '#ffd23e' },
  },
];

/** Keyboard bindings by KeyboardEvent.code, one pad per player. */
export const PADS = [
  { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', light: 'KeyF', heavy: 'KeyG', special: 'KeyH' },
  { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', light: 'KeyK', heavy: 'KeyL', special: 'KeyP' },
];

/** Human-readable key names for the on-screen control panels. */
export const KEY_LABELS = {
  KeyA: 'A', KeyD: 'D', KeyW: 'W', KeyS: 'S', KeyF: 'F', KeyG: 'G', KeyH: 'H',
  ArrowLeft: '◀', ArrowRight: '▶', ArrowUp: '▲', ArrowDown: '▼',
  KeyK: 'K', KeyL: 'L', KeyP: 'P',
};
