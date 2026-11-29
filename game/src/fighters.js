// A fighter: position, velocity, health, meter and a small state machine — idle, attacking,
// stunned (hit or block), dashing through a special, down (KO) or celebrating. This file moves
// one fighter and starts its moves; match.js decides when a move connects with the other one.
import { FIGHTERS, GRAVITY, GROUND_Y, METER_MAX, METER_SPECIAL_COST, MOVES, WALL_LEFT, WALL_RIGHT } from './config.js';

export const STATE_IDLE = 'idle';
export const STATE_ATTACK = 'attack';
export const STATE_HIT = 'hit';
export const STATE_BLOCK = 'block';
export const STATE_SPECIAL = 'special';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

/** Body box half-width and height: what the other fighter's blows are tested against. */
export const BODY_HALF = 30;
export const BODY_HEIGHT = 118;

export function createFighter(index, x, facing) {
  const def = FIGHTERS[index];
  return {
    index,
    def,
    x,
    y: GROUND_Y,
    vy: 0,
    facing,
    health: 100,
    meter: 25,
    state: STATE_IDLE,
    stateT: 0,
    move: null, // { kind, data, hasHit } while attacking
    stun: 0,
    vx: 0, // knockback / dash velocity, applied then decayed
    walkCycle: 0,
    blocking: false,
    wins: 0,
  };
}

/** Back to a corner for a new round, health and state restored, round wins kept. */
export function resetFighter(fighter, x, facing) {
  fighter.x = x;
  fighter.y = GROUND_Y;
  fighter.vy = 0;
  fighter.facing = facing;
  fighter.health = 100;
  fighter.meter = Math.max(25, fighter.meter - 25);
  fighter.state = STATE_IDLE;
  fighter.stateT = 0;
  fighter.move = null;
  fighter.stun = 0;
  fighter.vx = 0;
  fighter.blocking = false;
}

const BUSY = new Set([STATE_ATTACK, STATE_HIT, STATE_BLOCK, STATE_SPECIAL, STATE_KO, STATE_WIN]);

/** Begin a move if the fighter is free to act; returns the kind started, or null. */
function tryStartMove(fighter, kind) {
  if (BUSY.has(fighter.state)) return null;
  if (kind === 'special') {
    if (fighter.meter < METER_SPECIAL_COST) return null;
    fighter.meter -= METER_SPECIAL_COST;
    fighter.state = STATE_SPECIAL;
    fighter.stateT = 0;
    fighter.move = { kind, hasHit: false };
    return kind;
  }
  fighter.state = STATE_ATTACK;
  fighter.stateT = 0;
  fighter.move = { kind, data: MOVES[kind], hasHit: false };
  return kind;
}

/**
 * Advance one fighter one fixed step under its pad. `events` collects what happened for the
 * caller to sonify: swing, jump, land, special. Facing is the caller's job (it needs both
 * fighters); everything else about moving and acting is here.
 */
export function updateFighter(fighter, pad, fx, events) {
  fighter.stateT += 1;
  const grounded = fighter.y >= GROUND_Y;

  if (fighter.state === STATE_KO || fighter.state === STATE_WIN) {
    applyPhysics(fighter, fx);
    return;
  }

  if (fighter.state === STATE_HIT || fighter.state === STATE_BLOCK) {
    fighter.stun -= 1;
    if (fighter.stun <= 0) fighter.state = STATE_IDLE;
    applyPhysics(fighter, fx);
    return;
  }

  if (fighter.state === STATE_SPECIAL) {
    updateSpecial(fighter, fx);
    applyPhysics(fighter, fx);
    return;
  }

  if (fighter.state === STATE_ATTACK) {
    const move = fighter.move;
    const total = move.data.startup + move.data.active + move.data.recovery;
    if (fighter.stateT === move.data.startup) events.push({ type: 'swing', heavy: move.kind === 'heavy', fighter });
    if (fighter.stateT > total) {
      fighter.state = STATE_IDLE;
      fighter.move = null;
    }
    applyPhysics(fighter, fx);
    return;
  }

  // Idle: the only state that reads the pad.
  fighter.blocking = pad.block && grounded;
  if (pad.light && tryStartMove(fighter, 'light')) return;
  if (pad.heavy && tryStartMove(fighter, 'heavy')) return;
  if (pad.special && tryStartMove(fighter, 'special')) { events.push({ type: 'special', fighter }); return; }
  if (fighter.blocking) {
    applyPhysics(fighter, fx);
    return;
  }

  let direction = 0;
  if (pad.left) direction -= 1;
  if (pad.right) direction += 1;
  if (direction !== 0) {
    fighter.x += direction * fighter.def.walkSpeed;
    fighter.walkCycle += 0.22;
  }
  if (pad.jump && grounded) {
    fighter.vy = -fighter.def.jumpVelocity;
    fighter.y += fighter.vy;
    events.push({ type: 'jump', fighter });
  }
  applyPhysics(fighter, fx);
}

/** VOLT's dash special: a fast rush with an active hitbox; MAGMA's cast: a brief, rooted pose. */
function updateSpecial(fighter, fx) {
  if (fighter.def.specialKind === 'dash') {
    const dashFrames = 15;
    if (fighter.stateT <= dashFrames) {
      fighter.vx = fighter.facing * 11.5;
      if (fighter.stateT % 3 === 0) fx.dust(fighter.x - fighter.facing * 22, GROUND_Y, 1);
    } else if (fighter.stateT > dashFrames + 14) {
      fighter.state = STATE_IDLE;
      fighter.move = null;
    }
  } else {
    if (fighter.stateT > 12 + 16) {
      fighter.state = STATE_IDLE;
      fighter.move = null;
    }
  }
}

/** Gravity, knockback and dash velocity, the floor and the walls. */
function applyPhysics(fighter, fx) {
  if (Math.abs(fighter.vx) > 0.05) {
    fighter.x += fighter.vx;
    fighter.vx *= fighter.y < GROUND_Y ? 0.92 : 0.78;
  } else {
    fighter.vx = 0;
  }
  if (fighter.y < GROUND_Y || fighter.vy < 0) {
    fighter.vy += GRAVITY;
    fighter.y += fighter.vy;
    if (fighter.y >= GROUND_Y) {
      fighter.y = GROUND_Y;
      fighter.vy = 0;
      fx.dust(fighter.x, GROUND_Y, 3);
    }
  }
  fighter.x = Math.min(WALL_RIGHT, Math.max(WALL_LEFT, fighter.x));
}

/**
 * The live hitbox of a fighter's current blow, or null: a light/heavy attack during its
 * active frames, VOLT anywhere along the dash, MAGMA's wave handled as a projectile instead.
 */
export function attackHitbox(fighter) {
  if (fighter.state === STATE_ATTACK && fighter.move && !fighter.move.hasHit) {
    const { data } = fighter.move;
    if (fighter.stateT > data.startup && fighter.stateT <= data.startup + data.active) {
      return {
        kind: fighter.move.kind,
        data,
        x: fighter.x + fighter.facing * (BODY_HALF + data.reach / 2),
        y: fighter.y - 74,
        halfW: data.reach / 2,
        halfH: data.height / 2,
      };
    }
  }
  if (fighter.state === STATE_SPECIAL && fighter.move && !fighter.move.hasHit && fighter.def.specialKind === 'dash' && fighter.stateT <= 15) {
    return {
      kind: 'special',
      data: MOVES.specialHit,
      x: fighter.x + fighter.facing * (BODY_HALF + 14),
      y: fighter.y - 62,
      halfW: 34,
      halfH: 52,
    };
  }
  return null;
}

/** Meter bookkeeping shared by both sides of a landed blow. */
export function gainMeter(fighter, amount) {
  fighter.meter = Math.min(METER_MAX, fighter.meter + amount);
}
