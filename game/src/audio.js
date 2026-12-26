// Tiny synthesized soundscape: wind, birdsong by day, crickets at dusk, and
// soft chimes for shrines, discoveries and fireflies. No audio files at all.

export function createAudio() {
  let ctx = null, master = null, started = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return false;
    }
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, when, length, type = 'sine', gain = 0.12, glideTo = null) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, when + length);
    env.gain.setValueAtTime(0, when);
    env.gain.linearRampToValueAtTime(gain, when + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, when + length);
    osc.connect(env).connect(master);
    osc.start(when);
    osc.stop(when + length + 0.05);
  }

  return {
    /** Browsers want a gesture first; main calls this on the first input. */
    unlock() {
      if (started || !ensure()) return;
      started = true;
      // Looping filtered noise as valley wind.
      const length = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i++) {
        last = last * 0.97 + (Math.random() * 2 - 1) * 0.03;
        data[i] = last * 2.4;
      }
      const wind = ctx.createBufferSource();
      wind.buffer = buffer;
      wind.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const windGain = ctx.createGain();
      windGain.gain.value = 0.16;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.07;
      lfo.connect(lfoGain).connect(windGain.gain);
      wind.connect(filter).connect(windGain).connect(master);
      wind.start();
      lfo.start();
    },
    birdsong() {
      if (!ctx) return;
      const t = ctx.currentTime;
      const base = 2400 + Math.random() * 900;
      tone(base, t, 0.14, 'sine', 0.035, base * 1.3);
      tone(base * 1.18, t + 0.17, 0.11, 'sine', 0.03, base * 0.92);
    },
    crickets() {
      if (!ctx) return;
      const t = ctx.currentTime;
      for (let i = 0; i < 4; i++) tone(4300, t + i * 0.09, 0.05, 'triangle', 0.016);
    },
    chime() {
      if (!ctx) return;
      const t = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, t + i * 0.13, 1.5, 'sine', 0.11));
    },
    discover() {
      if (!ctx) return;
      const t = ctx.currentTime;
      tone(392, t, 0.7, 'triangle', 0.09);
      tone(587.33, t + 0.16, 0.9, 'triangle', 0.09);
    },
    sparkle() {
      if (!ctx) return;
      tone(1560 + Math.random() * 700, ctx.currentTime, 0.35, 'sine', 0.045);
    },
  };
}
