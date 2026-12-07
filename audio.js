// Tiny WebAudio sound effects, synthesised at run time — no audio files.
// Everything is guarded: if the browser has no audio (or no gesture yet),
// the game plays silently and never throws.

export function createSfx() {
  const sfx = {
    ctx: null,
    enabled: true,
    /** Create the AudioContext on the first user gesture. */
    unlock() {
      if (sfx.ctx) {
        if (sfx.ctx.state === 'suspended') sfx.ctx.resume().catch(() => {});
        return;
      }
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        sfx.ctx = new AC();
      } catch {
        sfx.ctx = null;
      }
    },
    /** One short tone: frequency slide from `from` to `to` over `seconds`. */
    tone(from, to, seconds, type, gainValue) {
      if (!sfx.ctx || !sfx.enabled) return;
      try {
        const now = sfx.ctx.currentTime;
        const osc = sfx.ctx.createOscillator();
        const gain = sfx.ctx.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(from, now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + seconds);
        gain.gain.setValueAtTime(gainValue || 0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
        osc.connect(gain);
        gain.connect(sfx.ctx.destination);
        osc.start(now);
        osc.stop(now + seconds + 0.02);
      } catch {
        // Silence is fine; the game must never fail on sound.
      }
    },
    kick() {
      sfx.tone(160, 70, 0.09, 'triangle', 0.16);
    },
    shoot() {
      sfx.tone(220, 60, 0.16, 'sawtooth', 0.12);
    },
    tackle() {
      sfx.tone(120, 90, 0.08, 'square', 0.08);
    },
    goal() {
      sfx.tone(523, 784, 0.35, 'sine', 0.16);
      setTimeout(() => sfx.tone(659, 988, 0.4, 'sine', 0.14), 140);
    },
    whistle() {
      sfx.tone(2100, 1900, 0.28, 'square', 0.05);
      setTimeout(() => sfx.tone(2100, 1900, 0.28, 'square', 0.05), 320);
    },
  };
  return sfx;
}
