// Juice: hit sparks, dust, floating damage numbers, screen shake and hitstop (the freeze
// frames that make a landed blow read). One small particle pool the renderer draws and the
// match steps; a seeded generator keeps staged screenshots identical frame for frame.

/** A tiny deterministic generator (mulberry32) so screenshot scenes never vary. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createEffects(seed) {
  const random = createRandom(seed);
  const particles = [];
  const texts = [];
  let shake = 0;
  let hitstop = 0;

  function spawn(x, y, options) {
    if (particles.length > 420) particles.shift();
    particles.push({
      x, y,
      vx: options.vx ?? 0, vy: options.vy ?? 0,
      gravity: options.gravity ?? 0,
      life: options.life ?? 18, maxLife: options.life ?? 18,
      size: options.size ?? 4,
      color: options.color ?? '#ffffff',
      shape: options.shape ?? 'spark',
    });
  }

  return {
    particles,
    texts,

    /** A starburst where a blow landed; `power` scales count, speed and shake. */
    hitSpark(x, y, color, power) {
      const count = Math.round(10 + power * 8);
      for (let i = 0; i < count; i += 1) {
        const angle = random() * Math.PI * 2;
        const speed = 2 + random() * (3 + power * 3.4);
        spawn(x, y, {
          vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.6,
          gravity: 0.16, life: 12 + random() * 12, size: 2.5 + random() * (2.5 + power * 1.6),
          color: random() < 0.45 ? '#ffffff' : color, shape: 'spark',
        });
      }
      for (let i = 0; i < 5; i += 1) {
        spawn(x, y, { vx: (random() - 0.5) * 2.4, vy: -random() * 1.6, gravity: 0.05, life: 20 + random() * 10, size: 7 + random() * 7, color: 'rgba(255,255,255,0.35)', shape: 'puff' });
      }
      shake = Math.min(13, shake + 2.5 + power * 3.4);
      hitstop = Math.max(hitstop, Math.round(2 + power * 2.4));
    },

    /** A pale ring where a blow was blocked: reads as a guard, not a wound. */
    blockSpark(x, y) {
      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * Math.PI * 2;
        spawn(x, y, { vx: Math.cos(angle) * 2.6, vy: Math.sin(angle) * 2.6, life: 10, size: 3, color: '#9fd8ff', shape: 'spark' });
      }
      shake = Math.min(6, shake + 1.4);
      hitstop = Math.max(hitstop, 2);
    },

    /** Dust kicked up by landings, dashes and falls. */
    dust(x, y, count) {
      for (let i = 0; i < count; i += 1) {
        spawn(x + (random() - 0.5) * 34, y - random() * 4, {
          vx: (random() - 0.5) * 2.2, vy: -0.4 - random() * 1.1, gravity: -0.012,
          life: 16 + random() * 14, size: 5 + random() * 6, color: 'rgba(216,196,255,0.4)', shape: 'puff',
        });
      }
    },

    /** A damage number that floats up and fades. */
    damageText(x, y, amount, blocked) {
      texts.push({ x, y, vy: -1.15, life: 42, maxLife: 42, text: blocked ? `${amount} CHIP` : `${amount}`, color: blocked ? '#9fd8ff' : '#ffe14d' });
    },

    /** Advance particles and texts one step; returns true while hitstop freezes the fighters. */
    step() {
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.life -= 1;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        p.vy += p.gravity;
        p.x += p.vx;
        p.y += p.vy;
      }
      for (let i = texts.length - 1; i >= 0; i -= 1) {
        const t = texts[i];
        t.life -= 1;
        t.y += t.vy;
        if (t.life <= 0) texts.splice(i, 1);
      }
      if (shake > 0) shake = Math.max(0, shake - 0.9);
      if (hitstop > 0) { hitstop -= 1; return true; }
      return false;
    },

    /** The renderer's current screen offset from shake. */
    shakeOffset() {
      if (shake <= 0) return { x: 0, y: 0 };
      return { x: (random() - 0.5) * shake * 2, y: (random() - 0.5) * shake * 1.4 };
    },
  };
}
