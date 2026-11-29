// Boot and the one loop: input is read every frame, the match advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// game moves between the title, the match (intro, fight, round end, match end) and a pause.
//
// ?shot=title|clash|special|ko (with &seed=N) stages that scene instead of running the loop,
// paints it twice and sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createAudio } from './audio.js';
import { createEffects } from './effects.js';
import { createInput } from './input.js';
import { createMatch, PHASE_MATCH_END, startMatch, stepMatch } from './match.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

function runShot(name) {
  const view = stageShot(name, seed);
  let painted = 0;
  function paint() {
    renderer.draw({ ...view, tick: 40 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  const audio = createAudio();
  const fx = createEffects(seed);
  const match = createMatch(fx);
  let mode = 'title';
  let paused = false;
  let tick = 0;
  let accumulator = 0;
  let last = performance.now();
  let lastBanner = '';

  function announce(message) {
    status.textContent = message;
  }

  function playEvents(events) {
    for (const event of events) {
      if (event.type === 'swing') audio.swing(event.heavy);
      else if (event.type === 'hit') audio.hit(event.heavy);
      else if (event.type === 'block') audio.block();
      else if (event.type === 'jump') audio.jump();
      else if (event.type === 'special' || event.type === 'projectile') audio.special();
      else if (event.type === 'ko') audio.ko();
      else if (event.type === 'bell') audio.bell();
      else if (event.type === 'count') audio.count();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    tick += 1;

    if (input.pressed('Enter')) audio.unlock();
    if (mode === 'title' && input.pressed('Enter')) {
      startMatch(match);
      mode = 'match';
      paused = false;
      announce('Match started. Round 1.');
    } else if (mode === 'match' && match.phase === PHASE_MATCH_END && input.pressed('Enter')) {
      startMatch(match);
      paused = false;
      announce('Rematch. Round 1.');
    } else if (mode === 'match' && match.phase === PHASE_MATCH_END && input.pressed('KeyT')) {
      mode = 'title';
      announce('Ring Rivals. Press Enter to fight.');
    } else if (mode === 'match' && input.pressed('Escape')) {
      paused = !paused;
      match.banner = paused ? 'PAUSED' : '';
      announce(paused ? 'Paused.' : 'Playing.');
    }

    if (mode === 'match' && !paused) {
      while (accumulator >= STEP) {
        const events = stepMatch(match, [input.pad(0), input.pad(1)]);
        playEvents(events);
        accumulator -= STEP;
        if (match.banner !== lastBanner) {
          lastBanner = match.banner;
          if (match.banner) announce(match.banner);
          if (match.phase === PHASE_MATCH_END && match.winner !== null && match.winner >= 0) {
            announce(`${match.fighters[match.winner].def.name} wins the match.`);
          }
        }
      }
    } else {
      accumulator = 0;
    }
    input.endStep();
    renderer.draw({ mode, match, fx, tick });
  }

  announce('Ring Rivals. Two players, one keyboard. Press Enter to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
