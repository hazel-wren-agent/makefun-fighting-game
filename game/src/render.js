// Everything the player sees: the dusk rooftop arena, the two capsule fighters posed by their
// state (guard, punch, wind-up, block shield, reeling, down, celebrating), the health bars
// with their trailing damage ghosts, the clock, the meters, and the title / round / winner
// banners. Pure canvas, no images: the stage can never fight the sprites for contrast.
import { FIGHTERS, GROUND_Y, KEY_LABELS, METER_MAX, METER_SPECIAL_COST, PADS, ROUNDS_TO_WIN, VIEW } from './config.js';
import { BODY_HEIGHT, STATE_ATTACK, STATE_BLOCK, STATE_HIT, STATE_KO, STATE_SPECIAL, STATE_WIN } from './fighters.js';
import { clockSeconds, PHASE_FIGHT, PHASE_MATCH_END } from './match.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const ghost = [100, 100]; // displayed "recent damage" health, drains toward the real value

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || VIEW.width;
    const h = canvas.clientHeight || VIEW.height;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    ctx.setTransform(scale, 0, 0, scale, (canvas.width - VIEW.width * scale) / 2, (canvas.height - VIEW.height * scale) / 2);
  }

  function draw(view) {
    fit();
    const { match, fx, tick } = view;
    ctx.fillStyle = '#17102b';
    ctx.fillRect(-80, -80, VIEW.width + 160, VIEW.height + 160);
    const shake = fx.shakeOffset();
    ctx.save();
    ctx.translate(shake.x, shake.y);
    drawStage(tick);
    for (const wave of match.projectiles) drawWave(wave, tick);
    // The fighter further from the camera... both stand on one line; draw P2 first so P1's
    // punches read on top when they cross.
    drawFighter(match.fighters[1], tick);
    drawFighter(match.fighters[0], tick);
    drawParticles(fx);
    ctx.restore();
    if (view.mode === 'title') drawTitle(tick);
    else {
      drawHUD(match, tick);
      drawBanner(match, tick);
      if (match.phase === PHASE_MATCH_END) drawMatchEnd(match, tick);
    }
    drawTexts(fx);
  }

  // ---- the stage -----------------------------------------------------------

  function drawStage(tick) {
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, '#2a1a5e');
    sky.addColorStop(0.55, '#7a3b8f');
    sky.addColorStop(1, '#ff8c5a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW.width, GROUND_Y);
    // The low sun and its glow.
    const sunX = 640, sunY = 468, sunR = 92;
    const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 300);
    glow.addColorStop(0, 'rgba(255,190,90,0.55)');
    glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, VIEW.width, GROUND_Y);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,140,90,0.5)';
    for (let i = 0; i < 4; i += 1) ctx.fillRect(sunX - sunR, sunY + 18 + i * 20, sunR * 2, 6);
    // Skyline silhouettes.
    ctx.fillStyle = '#241243';
    const towers = [[0, 330, 120], [104, 268, 88], [178, 356, 132], [296, 292, 76], [820, 306, 96], [902, 244, 82], [972, 344, 118], [1076, 282, 90], [1152, 330, 128]];
    for (const [x, top, w] of towers) ctx.fillRect(x, top, w, GROUND_Y - top);
    ctx.fillStyle = 'rgba(255,214,120,0.75)';
    for (let i = 0; i < towers.length; i += 1) {
      const [x, top, w] = towers[i];
      for (let wy = top + 18; wy < GROUND_Y - 26; wy += 26) {
        for (let wx = x + 10; wx < x + w - 12; wx += 22) {
          if ((wx * 7 + wy * 13 + i * 31) % 5 < 2) ctx.fillRect(wx, wy, 9, 12);
        }
      }
    }
    // Rooftop floor with a glowing ring edge and perspective seams.
    ctx.fillStyle = '#2c2350';
    ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
    ctx.fillStyle = '#3a2d6b';
    ctx.fillRect(0, GROUND_Y, VIEW.width, 10);
    ctx.fillStyle = '#19e3ff';
    ctx.fillRect(0, GROUND_Y + 10, VIEW.width, 3);
    ctx.strokeStyle = 'rgba(140,120,255,0.35)';
    ctx.lineWidth = 2;
    for (let i = -6; i <= 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(640 + i * 46, GROUND_Y + 14);
      ctx.lineTo(640 + i * 128, VIEW.height);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(25,227,255,0.16)';
    ctx.beginPath(); ctx.ellipse(640, GROUND_Y + 58, 430, 34, 0, 0, Math.PI * 2); ctx.stroke();
    // Corner posts with pennants, so the ring reads at a glance.
    for (const x of [64, 1216]) {
      ctx.fillStyle = '#17102b';
      ctx.fillRect(x - 7, GROUND_Y - 132, 14, 132);
      ctx.fillStyle = x < 640 ? '#14c8b4' : '#e83a4e';
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y - 132);
      ctx.lineTo(x + (x < 640 ? 34 : -34), GROUND_Y - 120);
      ctx.lineTo(x, GROUND_Y - 108);
      ctx.closePath(); ctx.fill();
    }
    void tick;
  }

  // ---- fighters ------------------------------------------------------------

  function limb(x1, y1, x2, y2, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }

  function glove(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.38, 0, Math.PI * 2); ctx.fill();
  }

  function drawFighter(f, tick) {
    const c = f.def.colors;
    const dir = f.facing;
    const x = f.x;
    const feetY = f.y;
    ctx.fillStyle = 'rgba(10,6,24,0.4)';
    ctx.beginPath(); ctx.ellipse(x, GROUND_Y + 16, 44, 9, 0, 0, Math.PI * 2); ctx.fill();

    if (f.state === STATE_KO) {
      // Down and out: body flat on the boards, gloves up, stars circling.
      const lieY = GROUND_Y - 12;
      limb(x - 34, lieY, x + 30, lieY - 4, 26, c.dark);
      limb(x + 28, lieY - 4, x + 52, lieY - 16, 15, c.main);
      glove(x + 56, lieY - 18, 11, c.glove);
      ctx.fillStyle = c.skin;
      ctx.beginPath(); ctx.arc(x - 46, lieY - 8, 14, 0, Math.PI * 2); ctx.fill();
      drawHeadGear(f, x - 46, lieY - 8, dir);
      ctx.fillStyle = '#ffe14d';
      for (let i = 0; i < 3; i += 1) {
        const a = tick * 0.09 + (i * Math.PI * 2) / 3;
        star(x - 46 + Math.cos(a) * 22, lieY - 30 + Math.sin(a) * 6, 5);
      }
      return;
    }

    const bob = f.state === 'idle' ? Math.sin(tick * 0.11 + f.index * 2.1) * 2.4 : 0;
    const airborne = feetY < GROUND_Y - 2;
    const hipY = feetY - 52 + bob * 0.4;
    let lean = 0;
    if (f.state === STATE_HIT) lean = -dir * 9;
    if (f.state === STATE_SPECIAL && f.def.specialKind === 'dash') lean = dir * 12;
    if (f.state === STATE_ATTACK && f.move?.kind === 'heavy' && f.stateT > f.move.data.startup) lean = dir * 7;
    const shoulderX = x + lean + dir * 2;
    const shoulderY = feetY - 96 + bob;

    // Legs.
    const stepA = Math.sin(f.walkCycle) * 13;
    const stepB = Math.sin(f.walkCycle + Math.PI) * 13;
    let frontFoot = { x: x + dir * 21 + stepA, y: feetY };
    let backFoot = { x: x - dir * 19 + stepB, y: feetY };
    if (airborne) {
      frontFoot = { x: x + dir * 16, y: feetY - 15 };
      backFoot = { x: x - dir * 13, y: feetY - 24 };
    }
    if (f.blocking) {
      frontFoot = { x: x + dir * 15, y: feetY };
      backFoot = { x: x - dir * 22, y: feetY };
    }
    limb(x - 4, hipY, backFoot.x, backFoot.y - 4, 13, c.dark);
    limb(x + 4, hipY, frontFoot.x, frontFoot.y - 4, 13, c.dark);
    ctx.fillStyle = c.accent;
    ctx.beginPath(); ctx.ellipse(backFoot.x + dir * 3, backFoot.y - 2, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(frontFoot.x + dir * 3, frontFoot.y - 2, 11, 5, 0, 0, Math.PI * 2); ctx.fill();

    // Torso.
    limb(x, hipY + 4, shoulderX, shoulderY, 30, c.main);
    limb(x, hipY - 2, shoulderX, shoulderY + 12, 30, c.dark);
    ctx.fillStyle = c.accent;
    ctx.fillRect(Math.min(x, shoulderX) - 3, hipY - 4, Math.abs(shoulderX - x) + 6, 6);

    // Arms: positions per state.
    const hands = handPositions(f, shoulderX, shoulderY, tick);
    limb(shoulderX, shoulderY + 4, hands.back.x, hands.back.y, 11, c.dark);
    glove(hands.back.x, hands.back.y, 10.5, c.glove);
    limb(shoulderX, shoulderY + 2, hands.front.x, hands.front.y, 12, c.main);
    glove(hands.front.x, hands.front.y, hands.frontR, c.glove);

    if (f.blocking) {
      ctx.strokeStyle = 'rgba(140,205,255,0.85)';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(x + dir * 34, feetY - 66, 47, -1.15, 1.15, dir < 0); ctx.stroke();
      ctx.strokeStyle = 'rgba(140,205,255,0.3)';
      ctx.lineWidth = 11;
      ctx.beginPath(); ctx.arc(x + dir * 34, feetY - 66, 47, -1.15, 1.15, dir < 0); ctx.stroke();
    }

    // Head.
    const headX = shoulderX + dir * 3 + (f.state === STATE_HIT ? -dir * 4 : 0);
    const headY = shoulderY - 17;
    ctx.fillStyle = c.skin;
    ctx.beginPath(); ctx.arc(headX, headY, 14.5, 0, Math.PI * 2); ctx.fill();
    drawHeadGear(f, headX, headY, dir);
    // Eye: a single determined dot on the facing side.
    ctx.fillStyle = '#22162e';
    ctx.beginPath(); ctx.arc(headX + dir * 6, headY + 1, 2.2, 0, Math.PI * 2); ctx.fill();
  }

  /** VOLT's tall fin and scarf; MAGMA's horned headband — the silhouettes that tell them apart. */
  function drawHeadGear(f, headX, headY, dir) {
    const c = f.def.colors;
    if (f.index === 0) {
      ctx.fillStyle = c.main;
      ctx.beginPath();
      ctx.moveTo(headX - 4, headY - 11);
      ctx.lineTo(headX - dir * 3, headY - 34);
      ctx.lineTo(headX + dir * 9, headY - 12);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(headX - dir * 10, headY + 8);
      ctx.quadraticCurveTo(headX - dir * 24, headY + 12, headX - dir * 30, headY + 4 + Math.sin(headX * 0.1) * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = c.accent;
      ctx.fillRect(headX - 14, headY - 12, 28, 7);
      ctx.fillStyle = '#f5f0e6';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(headX + side * 12, headY - 10);
        ctx.lineTo(headX + side * 21, headY - 22);
        ctx.lineTo(headX + side * 15, headY - 6);
        ctx.closePath(); ctx.fill();
      }
    }
  }

  /** Where the gloves are this frame, from the fighter's state and move phase. */
  function handPositions(f, sx, sy, tick) {
    const dir = f.facing;
    const guard = { front: { x: sx + dir * 25, y: sy + 8 }, back: { x: sx + dir * 7, y: sy + 15 }, frontR: 11.5 };
    if (f.state === STATE_WIN) {
      return { front: { x: sx + dir * 9, y: sy - 42 - Math.abs(Math.sin(tick * 0.14)) * 5 }, back: { x: sx - dir * 12, y: sy + 20 }, frontR: 12 };
    }
    if (f.state === STATE_HIT) {
      return { front: { x: sx - dir * 4, y: sy - 20 }, back: { x: sx - dir * 18, y: sy - 6 }, frontR: 11 };
    }
    if (f.blocking) {
      return { front: { x: sx + dir * 24, y: sy + 4 }, back: { x: sx + dir * 19, y: sy + 19 }, frontR: 11.5 };
    }
    if (f.state === STATE_SPECIAL) {
      if (f.def.specialKind === 'dash') {
        return { front: { x: sx + dir * 30, y: sy + 10 }, back: { x: sx - dir * 22, y: sy + 6 }, frontR: 12.5 };
      }
      const push = f.stateT <= 12 ? f.stateT / 12 : Math.max(0, 1 - (f.stateT - 12) / 16);
      return { front: { x: sx + dir * (16 + push * 22), y: sy + 6 }, back: { x: sx + dir * (10 + push * 18), y: sy + 18 }, frontR: 11.5 };
    }
    if (f.state === STATE_ATTACK && f.move) {
      const { data, kind } = f.move;
      const reach = kind === 'light' ? 100 : 126;
      let ext;
      if (f.stateT <= data.startup) ext = kind === 'heavy' ? -0.35 * (f.stateT / data.startup) : 0.25 * (f.stateT / data.startup);
      else if (f.stateT <= data.startup + data.active) ext = 1;
      else ext = Math.max(0, 1 - (f.stateT - data.startup - data.active) / data.recovery);
      return {
        front: { x: sx + dir * (14 + ext * reach), y: sy + 6 - (kind === 'heavy' ? ext * 4 : 0) },
        back: { x: sx + dir * 5, y: sy + 16 },
        frontR: kind === 'heavy' ? 13.5 : 11.5,
      };
    }
    void tick;
    return guard;
  }

  function drawWave(wave, tick) {
    const pulse = 1 + Math.sin(tick * 0.5) * 0.12;
    const glow = ctx.createRadialGradient(wave.x, wave.y, 2, wave.x, wave.y, 40 * pulse);
    glow.addColorStop(0, 'rgba(255,220,120,0.95)');
    glow.addColorStop(0.45, 'rgba(255,110,60,0.8)');
    glow.addColorStop(1, 'rgba(255,60,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(wave.x, wave.y, 40 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(wave.x, wave.y, 11 * pulse, 0, Math.PI * 2); ctx.fill();
  }

  function star(x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const rad = i % 2 === 0 ? r : r * 0.45;
      const a = (i / 8) * Math.PI * 2;
      if (i === 0) ctx.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
      else ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    ctx.closePath(); ctx.fill();
  }

  function drawParticles(fx) {
    for (const p of fx.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = p.shape === 'puff' ? alpha * 0.8 : alpha;
      ctx.fillStyle = p.color;
      if (p.shape === 'spark') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.fillRect(-p.size * 1.7, -p.size * 0.36, p.size * 3.4, p.size * 0.72);
        ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - alpha * 0.6), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawTexts(fx) {
    ctx.textAlign = 'center';
    for (const t of fx.texts) {
      const alpha = Math.max(0, t.life / t.maxLife);
      ctx.globalAlpha = alpha;
      ctx.font = '900 25px "Arial Black", Arial, sans-serif';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(20,8,32,0.85)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  // ---- HUD and screens -----------------------------------------------------

  function drawHUD(match, tick) {
    for (const f of match.fighters) {
      if (ghost[f.index] > f.health) ghost[f.index] = Math.max(f.health, ghost[f.index] - 0.35);
      else ghost[f.index] = f.health;
    }
    bar(match.fighters[0], 46, false, tick);
    bar(match.fighters[1], 688, true, tick);
    // Clock.
    const seconds = clockSeconds(match);
    ctx.fillStyle = 'rgba(16,8,34,0.88)';
    roundRect(592, 30, 96, 74, 12); ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    roundRect(592, 30, 96, 74, 12); ctx.stroke();
    ctx.fillStyle = seconds <= 10 && match.phase === PHASE_FIGHT ? '#ff5a5a' : '#ffffff';
    ctx.font = '900 44px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(seconds), 640, 84);
    ctx.font = '700 12px Arial, sans-serif';
    ctx.fillStyle = '#cdbcf5';
    ctx.fillText(`ROUND ${match.round}`, 640, 100);
    // Controls hint, small and low, so a new pair of players can sit down and play.
    ctx.font = '600 15px Arial, sans-serif';
    ctx.fillStyle = 'rgba(230,222,255,0.55)';
    ctx.textAlign = 'center';
    ctx.fillText('P1  A D move · W jump · S block · F light · G heavy · H special        P2  ◀ ▶ move · ▲ jump · ▼ block · K light · L heavy · P special', 640, 706);
  }

  function bar(f, x, flip, tick) {
    const w = 546;
    const y = 38;
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.font = '900 24px "Arial Black", Arial, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(20,8,32,0.9)';
    const nameX = flip ? x + w : x;
    ctx.strokeText(f.def.name, nameX, y - 10);
    ctx.fillStyle = f.def.colors.light;
    ctx.fillText(f.def.name, nameX, y - 10);
    // Round pips beside the name, clear of its glyphs.
    const nameW = ctx.measureText(f.def.name).width;
    for (let i = 0; i < ROUNDS_TO_WIN; i += 1) {
      const px = flip ? x + w - nameW - 30 - i * 20 : x + nameW + 30 + i * 20;
      ctx.beginPath(); ctx.arc(px, y - 18, 7, 0, Math.PI * 2);
      ctx.fillStyle = i < f.wins ? '#ffd23e' : 'rgba(255,255,255,0.25)';
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(12,6,26,0.85)';
    roundRect(x - 4, y - 4, w + 8, 30, 8); ctx.fill();
    const gx = flip ? x + w - (ghost[f.index] / 100) * w : x;
    ctx.fillStyle = '#ff8f6b';
    ctx.fillRect(flip ? gx : x, y, (ghost[f.index] / 100) * w, 22);
    const hx = flip ? x + w - (f.health / 100) * w : x;
    const grad = ctx.createLinearGradient(x, y, x, y + 22);
    grad.addColorStop(0, '#ffe14d');
    grad.addColorStop(1, '#ff9a2e');
    ctx.fillStyle = grad;
    ctx.fillRect(hx, y, (f.health / 100) * w, 22);
    // Meter under the health bar; it pulses once the special is affordable.
    const my = y + 30;
    ctx.fillStyle = 'rgba(12,6,26,0.85)';
    roundRect(x - 4, my - 3, w + 8, 15, 7); ctx.fill();
    const ready = f.meter >= METER_SPECIAL_COST;
    ctx.fillStyle = ready ? (Math.sin(tick * 0.25) > 0 ? '#35f0ff' : '#19b8cc') : '#2e7f9e';
    const mw = (f.meter / METER_MAX) * w;
    ctx.fillRect(flip ? x + w - mw : x, my, mw, 9);
    ctx.font = '700 11px Arial, sans-serif';
    ctx.fillStyle = 'rgba(230,222,255,0.8)';
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillText(ready ? `${f.def.specialName} READY — ${KEY_LABELS[PADS[f.index].special]}` : f.def.specialName, flip ? x + w : x, my + 24);
  }

  function drawBanner(match, tick) {
    if (!match.banner) return;
    const pop = Math.min(1, match.phaseT / 7);
    const scale = 0.7 + 0.3 * pop;
    ctx.save();
    ctx.translate(640, 268);
    ctx.scale(scale, scale);
    ctx.font = '900 92px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(20,8,32,0.92)';
    ctx.strokeText(match.banner, 0, 0);
    ctx.fillStyle = match.banner === 'K.O.!' ? '#ff4757' : '#ffd23e';
    ctx.fillText(match.banner, 0, 0);
    ctx.restore();
    void tick;
  }

  function drawTitle(tick) {
    ctx.fillStyle = 'rgba(14,7,30,0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.font = '900 108px "Arial Black", Arial, sans-serif';
    ctx.lineWidth = 18;
    ctx.strokeStyle = 'rgba(20,8,32,0.95)';
    const logoX = 640 - ctx.measureText('RING RIVALS').width / 2;
    ctx.textAlign = 'left';
    ctx.strokeText('RING', logoX, 168);
    ctx.fillStyle = '#ffd23e';
    ctx.fillText('RING', logoX, 168);
    const rivalsX = logoX + ctx.measureText('RING ').width;
    ctx.strokeText('RIVALS', rivalsX, 168);
    ctx.fillStyle = '#35f0ff';
    ctx.fillText('RIVALS', rivalsX, 168);
    ctx.textAlign = 'center';
    ctx.font = '700 25px Arial, sans-serif';
    ctx.fillStyle = '#efe9ff';
    ctx.fillText('Two fighters. One keyboard. First to take 2 rounds.', 640, 214);
    controlPanel(0, 120, 236);
    controlPanel(1, 830, 236);
    if (Math.sin(tick * 0.07) > -0.25) {
      ctx.textAlign = 'center';
      ctx.font = '900 34px "Arial Black", Arial, sans-serif';
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(20,8,32,0.9)';
      ctx.strokeText('PRESS ENTER TO FIGHT', 640, 660);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('PRESS ENTER TO FIGHT', 640, 660);
    }
  }

  function controlPanel(index, x, y) {
    const def = FIGHTERS[index];
    const pad = PADS[index];
    ctx.fillStyle = 'rgba(16,9,36,0.88)';
    roundRect(x, y, 330, 208, 16); ctx.fill();
    ctx.strokeStyle = def.colors.main;
    ctx.lineWidth = 3;
    roundRect(x, y, 330, 208, 16); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = '900 27px "Arial Black", Arial, sans-serif';
    ctx.fillStyle = def.colors.light;
    ctx.fillText(`P${index + 1} · ${def.name}`, x + 22, y + 42);
    ctx.font = '600 16px Arial, sans-serif';
    ctx.fillStyle = '#cdbcf5';
    ctx.fillText(def.epithet, x + 22, y + 66);
    const rows = [
      ['Move', `${KEY_LABELS[pad.left]} ${KEY_LABELS[pad.right]}`],
      ['Jump', KEY_LABELS[pad.jump]],
      ['Block', KEY_LABELS[pad.block]],
      ['Light · Heavy', `${KEY_LABELS[pad.light]} · ${KEY_LABELS[pad.heavy]}`],
      ['Special', `${KEY_LABELS[pad.special]} — ${def.specialName}`],
    ];
    ctx.font = '600 17px Arial, sans-serif';
    rows.forEach(([label, keys], i) => {
      const ry = y + 100 + i * 24;
      ctx.fillStyle = '#efe9ff';
      ctx.fillText(label, x + 22, ry);
      ctx.fillStyle = '#ffd23e';
      ctx.textAlign = 'right';
      ctx.fillText(keys, x + 308, ry);
      ctx.textAlign = 'left';
    });
  }

  function drawMatchEnd(match, tick) {
    const winner = match.fighters[match.winner] ?? match.fighters[0];
    ctx.fillStyle = 'rgba(14,7,30,0.5)';
    ctx.fillRect(0, 120, VIEW.width, 210);
    ctx.textAlign = 'center';
    ctx.font = '900 84px "Arial Black", Arial, sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(20,8,32,0.95)';
    const text = `${winner.def.name} WINS!`;
    ctx.strokeText(text, 640, 232);
    ctx.fillStyle = winner.def.colors.light;
    ctx.fillText(text, 640, 232);
    ctx.font = '700 24px Arial, sans-serif';
    ctx.fillStyle = '#efe9ff';
    ctx.fillText(`${winner.def.name}, ${winner.def.epithet}, takes the match ${winner.wins}–${match.fighters[1 - winner.index].wins}`, 640, 276);
    if (Math.sin(tick * 0.07) > -0.25) {
      ctx.font = '900 26px "Arial Black", Arial, sans-serif';
      ctx.fillText('ENTER — REMATCH        T — TITLE', 640, 318);
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  return { draw };
}
