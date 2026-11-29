// The screenshot scenes behind ?shot=title|clash|special|ko. Each one drives the real match
// with scripted pads — the same stepMatch a live game runs — so every frame is a moment the
// game itself can produce, and the seeded effects make it identical on every visit.
import { createEffects } from './effects.js';
import { createMatch, PHASE_FIGHT, startMatch, stepMatch } from './match.js';

function pad(overrides = {}) {
  return { left: false, right: false, jump: false, block: false, light: false, heavy: false, special: false, ...overrides };
}

const IDLE = [pad(), pad()];

/** Run `frames` steps of the match under a pad script: script(step) returns [pad1, pad2]. */
function run(match, frames, script) {
  for (let i = 0; i < frames; i += 1) stepMatch(match, script ? script(i) : IDLE);
}

/** A match already past its intro, mid-round-1, with the clock and health set for the scene. */
function liveMatch(seed, secondsLeft) {
  const fx = createEffects(seed);
  const match = createMatch(fx);
  startMatch(match);
  match.phase = PHASE_FIGHT;
  match.phaseT = 0;
  match.banner = '';
  match.timerFrames = secondsLeft * 60;
  return match;
}

/**
 * Stage the named scene and return the view the renderer draws: { mode, match, fx }.
 * Any other name is the title.
 */
export function stageShot(name, seed) {
  if (name === 'clash') {
    const match = liveMatch(seed, 71);
    const [volt, magma] = match.fighters;
    volt.health = 85;
    magma.health = 62;
    volt.meter = 80;
    magma.meter = 40;
    volt.x = 470;
    magma.x = 700;
    run(match, 14, (i) => [pad({ right: true }), pad({ left: i < 6 })]);
    run(match, 1, () => [pad({ heavy: true }), pad()]);
    // Step until the heavy lands, then a few frames more while hitstop holds the fighters
    // and the spark bursts — the frame the screenshot takes.
    for (let i = 0; i < 40 && magma.state !== 'hit'; i += 1) stepMatch(match, IDLE);
    run(match, 3);
    return { mode: 'match', match, fx: match.fx };
  }

  if (name === 'special') {
    const match = liveMatch(seed, 83);
    const [volt, magma] = match.fighters;
    volt.x = 800;
    magma.x = 320;
    volt.health = 74;
    magma.health = 91;
    magma.meter = 100;
    run(match, 1, () => [pad({ block: true }), pad({ special: true })]);
    // The wave leaves on the cast's 12th frame; let it cross half the ring toward VOLT,
    // who is braced behind his guard.
    run(match, 34, () => [pad({ block: true }), pad()]);
    return { mode: 'match', match, fx: match.fx };
  }

  if (name === 'ko') {
    const match = liveMatch(seed, 58);
    const [volt, magma] = match.fighters;
    match.round = 2;
    volt.wins = 1;
    volt.health = 47;
    magma.health = 9;
    volt.meter = 65;
    volt.x = 480;
    magma.x = 672;
    run(match, 12, () => [pad({ right: true }), pad()]);
    run(match, 1, () => [pad({ heavy: true }), pad()]);
    for (let i = 0; i < 60 && match.phase !== 'roundEnd'; i += 1) stepMatch(match, IDLE);
    run(match, 26); // the loser settles, the winner's arm goes up, K.O. hangs over the ring
    return { mode: 'match', match, fx: match.fx };
  }

  const fx = createEffects(seed);
  const match = createMatch(fx);
  return { mode: 'title', match, fx };
}
