// The match: two fighters, a clock, and the round flow — intro, fight, round end, next round
// or match end. This file owns the phases and the timer, turns each fighter's live hitbox
// into landed blows (blocked blows chip and spark blue; clean ones stun, knock back and feed
// both meters), and flies MAGMA's projectile until it lands or leaves the ring.
import { FIGHTERS, GROUND_Y, MOVES, ROUND_TIME, ROUNDS_TO_WIN, WALL_LEFT, WALL_RIGHT } from './config.js';
import {
  attackHitbox, BODY_HALF, BODY_HEIGHT, createFighter, gainMeter, resetFighter,
  STATE_BLOCK, STATE_HIT, STATE_KO, STATE_SPECIAL, STATE_WIN, updateFighter,
} from './fighters.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const INTRO_ROUND_FRAMES = 62;
const INTRO_FIGHT_FRAMES = 38;
const ROUND_END_FRAMES = 128;

export function createMatch(fx) {
  const fighters = [createFighter(0, 400, 1), createFighter(1, 880, -1)];
  return {
    fx,
    fighters,
    projectiles: [],
    round: 1,
    phase: PHASE_INTRO,
    phaseT: 0,
    timerFrames: ROUND_TIME * 60,
    winner: null, // fighter index of the round (then match) winner; -1 for a drawn round
    banner: '',
    events: [],
  };
}

export function startMatch(match) {
  match.round = 1;
  match.fighters[0].wins = 0;
  match.fighters[1].wins = 0;
  match.fighters[0].meter = 25;
  match.fighters[1].meter = 25;
  startRound(match);
}

function startRound(match) {
  resetFighter(match.fighters[0], 400, 1);
  resetFighter(match.fighters[1], 880, -1);
  match.projectiles.length = 0;
  match.timerFrames = ROUND_TIME * 60;
  match.winner = null;
  match.phase = PHASE_INTRO;
  match.phaseT = 0;
  match.banner = `ROUND ${match.round}`;
}

/** The clock as the HUD shows it: whole seconds, never below zero. */
export function clockSeconds(match) {
  return Math.max(0, Math.ceil(match.timerFrames / 60));
}

function emptyPad() {
  return { left: false, right: false, jump: false, block: false, light: false, heavy: false, special: false };
}

/**
 * Advance the whole match one fixed step. `pads` are the two players' inputs; during the
 * intro and the round-end pause the fighters stand (or lie) still and the pads are ignored.
 * Returns the events raised this step (swings, hits, the bell, a KO) for sound and status.
 */
export function stepMatch(match, pads) {
  const fx = match.fx;
  const events = match.events;
  events.length = 0;
  match.phaseT += 1;
  const frozen = fx.step();

  if (match.phase === PHASE_INTRO) {
    if (match.phaseT === INTRO_ROUND_FRAMES) {
      match.banner = 'FIGHT!';
      events.push({ type: 'count' });
    }
    if (match.phaseT >= INTRO_ROUND_FRAMES + INTRO_FIGHT_FRAMES) {
      match.phase = PHASE_FIGHT;
      match.phaseT = 0;
      match.banner = '';
    }
    return events;
  }

  if (match.phase === PHASE_ROUND_END) {
    for (const fighter of match.fighters) updateFighter(fighter, emptyPad(), fx, events);
    if (match.phaseT === 1) events.push({ type: 'bell' });
    if (match.phaseT >= ROUND_END_FRAMES) {
      const champion = match.fighters.find((f) => f.wins >= ROUNDS_TO_WIN);
      if (champion) {
        match.phase = PHASE_MATCH_END;
        match.phaseT = 0;
      } else {
        match.round += 1;
        startRound(match);
      }
    }
    return events;
  }

  if (match.phase === PHASE_MATCH_END) {
    for (const fighter of match.fighters) updateFighter(fighter, emptyPad(), fx, events);
    return events;
  }

  // PHASE_FIGHT.
  if (!frozen) {
    match.timerFrames -= 1;
    faceEachOther(match);
    updateFighter(match.fighters[0], pads[0], fx, events);
    updateFighter(match.fighters[1], pads[1], fx, events);
    spawnProjectiles(match, events);
    resolveHit(match, match.fighters[0], match.fighters[1], events);
    resolveHit(match, match.fighters[1], match.fighters[0], events);
    stepProjectiles(match, events);
    separateBodies(match);
  }
  if (match.timerFrames <= 0 && match.phase === PHASE_FIGHT) endRoundByTime(match, events);
  return events;
}

/** Fighters turn to face each other whenever both are free to act. */
function faceEachOther(match) {
  const [a, b] = match.fighters;
  for (const [fighter, foe] of [[a, b], [b, a]]) {
    if (fighter.state === 'idle' && fighter.y >= GROUND_Y) {
      fighter.facing = foe.x >= fighter.x ? 1 : -1;
    }
  }
}

/** Two bodies cannot share the same patch of ring. */
function separateBodies(match) {
  const [a, b] = match.fighters;
  if (a.state === STATE_KO || b.state === STATE_KO) return;
  const overlap = BODY_HALF * 2 - Math.abs(a.x - b.x);
  if (overlap > 0 && Math.abs(a.y - b.y) < 40) {
    const push = overlap / 2 * (a.x <= b.x ? -1 : 1);
    a.x -= push;
    b.x += push;
    a.x = Math.min(WALL_RIGHT, Math.max(WALL_LEFT, a.x));
    b.x = Math.min(WALL_RIGHT, Math.max(WALL_LEFT, b.x));
  }
}

/** MAGMA's special fires its wave on the cast frame, once per cast. */
function spawnProjectiles(match, events) {
  for (const fighter of match.fighters) {
    if (fighter.state === STATE_SPECIAL && fighter.def.specialKind === 'projectile' && fighter.stateT === 12 && fighter.move && !fighter.move.hasHit) {
      fighter.move.hasHit = true;
      match.projectiles.push({
        owner: fighter.index,
        x: fighter.x + fighter.facing * (BODY_HALF + 18),
        y: fighter.y - 76,
        vx: fighter.facing * MOVES.projectile.speed,
        facing: fighter.facing,
        life: 190,
      });
      events.push({ type: 'projectile', fighter });
    }
  }
}

function stepProjectiles(match, events) {
  const fx = match.fx;
  for (let i = match.projectiles.length - 1; i >= 0; i -= 1) {
    const wave = match.projectiles[i];
    wave.x += wave.vx;
    wave.life -= 1;
    if (wave.life <= 0 || wave.x < WALL_LEFT - 30 || wave.x > WALL_RIGHT + 30) {
      match.projectiles.splice(i, 1);
      continue;
    }
    const target = match.fighters[1 - wave.owner];
    if (target.state !== STATE_KO && Math.abs(wave.x - target.x) < MOVES.projectile.radius + BODY_HALF - 6 && Math.abs(wave.y - (target.y - 62)) < 74) {
      applyBlow(match, match.fighters[wave.owner], target, 'projectile', MOVES.projectile, wave.x, wave.y, events);
      match.projectiles.splice(i, 1);
    }
  }
  void fx;
}

/** Test one attacker's live hitbox against the defender and apply it if it connects. */
function resolveHit(match, attacker, defender, events) {
  if (defender.state === STATE_KO) return;
  const box = attackHitbox(attacker);
  if (!box) return;
  const dx = Math.abs(box.x - defender.x);
  const dy = Math.abs(box.y - (defender.y - BODY_HEIGHT / 2));
  if (dx < box.halfW + BODY_HALF && dy < box.halfH + BODY_HEIGHT / 2) {
    attacker.move.hasHit = true;
    applyBlow(match, attacker, defender, box.kind, box.data, box.x, box.y, events);
  }
}

/**
 * One landed blow: blocking turns it into chip damage and a short blockstun; a clean hit
 * deals full damage, stuns, knocks back, and feeds both meters (the defender's faster, so a
 * losing fighter earns their comeback special). A blow that empties the health bar ends it.
 */
function applyBlow(match, attacker, defender, kind, data, atX, atY, events) {
  const fx = match.fx;
  const blocking = defender.blocking && defender.state === 'idle' && defender.y >= GROUND_Y;
  if (blocking) {
    defender.health = Math.max(1, defender.health - data.chip);
    defender.state = STATE_BLOCK;
    defender.stun = data.blockstun;
    defender.stateT = 0;
    defender.vx = attacker.facing * data.knockback * 0.45;
    fx.blockSpark(atX, atY);
    fx.damageText(defender.x, defender.y - BODY_HEIGHT - 26, data.chip, true);
    events.push({ type: 'block', fighter: defender });
  } else {
    defender.health = Math.max(0, defender.health - data.damage);
    defender.state = STATE_HIT;
    defender.stun = data.hitstun;
    defender.stateT = 0;
    defender.move = null;
    defender.vx = attacker.facing * data.knockback;
    if (defender.y < GROUND_Y) defender.vy = Math.min(defender.vy, -2.2);
    fx.hitSpark(atX, atY, attacker.def.light, kind === 'light' ? 0.55 : 1);
    fx.damageText(defender.x, defender.y - BODY_HEIGHT - 26, data.damage, false);
    events.push({ type: 'hit', heavy: kind !== 'light', fighter: defender });
  }
  gainMeter(attacker, MOVES[kind]?.meterGain ?? 8);
  gainMeter(defender, 7);
  if (defender.health <= 0) endRoundByKO(match, defender, events);
}

function endRoundByKO(match, loser, events) {
  loser.state = STATE_KO;
  loser.stateT = 0;
  loser.vy = -5.5;
  const winner = match.fighters[1 - loser.index];
  winner.wins += 1;
  winner.state = STATE_WIN;
  winner.stateT = 0;
  match.winner = winner.index;
  match.banner = 'K.O.!';
  match.phase = PHASE_ROUND_END;
  match.phaseT = 0;
  match.fx.hitSpark(loser.x, loser.y - 70, '#ffffff', 1.6);
  events.push({ type: 'ko', fighter: loser });
}

function endRoundByTime(match, events) {
  const [a, b] = match.fighters;
  match.banner = 'TIME UP';
  if (a.health === b.health) {
    match.winner = -1;
  } else {
    const winner = a.health > b.health ? a : b;
    winner.wins += 1;
    winner.state = STATE_WIN;
    winner.stateT = 0;
    match.winner = winner.index;
  }
  match.phase = PHASE_ROUND_END;
  match.phaseT = 0;
  events.push({ type: 'timeup' });
}
