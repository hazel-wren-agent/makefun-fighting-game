// Tiny synthesized sounds — no audio files, just oscillators shaped per event: a swing's
// whoosh, a hit's thump, a block's clang, the round bell. Created lazily on the first key
// press (browsers require a gesture) and silent forever if WebAudio is unavailable.

export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (context !== null) return context;
    try {
      context = new (window.AudioContext || window.webkitAudioContext)();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context;
  }

  function tone({ from, to = from, duration = 0.1, type = 'square', volume = 1, delay = 0 }) {
    const ctx = ensure();
    if (ctx === null) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, to), start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  return {
    unlock() { ensure(); },
    swing(heavy) { tone({ from: heavy ? 620 : 840, to: 180, duration: heavy ? 0.13 : 0.08, type: 'sawtooth', volume: 0.35 }); },
    hit(heavy) {
      tone({ from: heavy ? 210 : 260, to: 55, duration: heavy ? 0.2 : 0.13, type: 'sine', volume: 1 });
      tone({ from: 1200, to: 300, duration: 0.05, type: 'square', volume: 0.3 });
    },
    block() { tone({ from: 1180, to: 940, duration: 0.07, type: 'square', volume: 0.4 }); },
    jump() { tone({ from: 300, to: 560, duration: 0.09, type: 'triangle', volume: 0.3 }); },
    special() { tone({ from: 200, to: 1400, duration: 0.22, type: 'sawtooth', volume: 0.45 }); },
    ko() {
      tone({ from: 400, to: 40, duration: 0.7, type: 'sawtooth', volume: 0.7 });
      tone({ from: 160, to: 30, duration: 0.9, type: 'sine', volume: 1, delay: 0.05 });
    },
    bell() {
      tone({ from: 1244, duration: 0.5, type: 'triangle', volume: 0.7 });
      tone({ from: 1244, duration: 0.6, type: 'triangle', volume: 0.7, delay: 0.55 });
    },
    count() { tone({ from: 880, duration: 0.09, type: 'triangle', volume: 0.5 }); },
  };
}
