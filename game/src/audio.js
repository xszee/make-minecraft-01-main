// Every sound in the game is made here, from two oscillators and a volume envelope: no audio file, no
// request. Breaking is a short thud, placing a clack, a crystal a rising chime whose pitch climbs with
// the count, the gravity flip a long sweep, the void a falling tone, and a win a little arpeggio.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (!context) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return null;
      context = new Audio();
    }
    if (context.state === 'suspended') context.resume();
    return context;
  }

  function blip({ from, to = from, type = 'square', length = 0.1, volume = 0.05, slide = 0 }) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const now = ctx.currentTime + slide;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, to), now + length);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + length + 0.02);
  }

  return {
    unlock() {
      ensure();
    },
    dig() {
      blip({ from: 180, to: 90, type: 'triangle', length: 0.09, volume: 0.07 });
    },
    place() {
      blip({ from: 240, to: 190, type: 'square', length: 0.06, volume: 0.04 });
    },
    deny() {
      blip({ from: 110, to: 80, type: 'sawtooth', length: 0.08, volume: 0.03 });
    },
    collect(count) {
      const base = 520 + count * 55;
      blip({ from: base, to: base * 1.6, type: 'sine', length: 0.22, volume: 0.07 });
      blip({ from: base * 2, to: base * 2.6, type: 'sine', length: 0.16, volume: 0.03, slide: 0.06 });
    },
    flip() {
      blip({ from: 120, to: 620, type: 'sine', length: 0.42, volume: 0.06 });
    },
    land() {
      blip({ from: 90, to: 60, type: 'triangle', length: 0.08, volume: 0.04 });
    },
    voidFall() {
      blip({ from: 420, to: 70, type: 'sawtooth', length: 0.6, volume: 0.06 });
    },
    win() {
      [523, 659, 784, 1046].forEach((note, i) => blip({ from: note, to: note, type: 'triangle', length: 0.18, volume: 0.06, slide: i * 0.11 }));
    },
    gameOver() {
      [392, 330, 262, 196].forEach((note, i) => blip({ from: note, to: note * 0.98, type: 'square', length: 0.24, volume: 0.05, slide: i * 0.14 }));
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
  };
}
