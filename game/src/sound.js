// Synthesized WebAudio sound effects: no audio files, everything is an oscillator or a short
// burst of filtered noise, so the game stays a handful of static files with no network request.
export function createSound() {
  let context = null;

  function ac() {
    if (context) return context;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, seconds, type, gain, slideTo) {
    const ctx = ac();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ctx.currentTime + seconds);
      amp.gain.setValueAtTime(gain, ctx.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
      osc.connect(amp).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + seconds);
    } catch { /* audio is decoration: never break the game */ }
  }

  function noise(seconds, gain, cutoff) {
    const ctx = ac();
    if (!ctx) return;
    try {
      const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      const amp = ctx.createGain();
      amp.gain.value = gain;
      src.connect(filter).connect(amp).connect(ctx.destination);
      src.start();
    } catch { /* audio is decoration */ }
  }

  return {
    /** Resume the context after a user gesture (browsers start it suspended). */
    unlock() {
      const ctx = ac();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    chop() { noise(0.09, 0.5, 900); tone(140, 0.08, 'triangle', 0.25, 70); },
    pickup() { tone(660, 0.09, 'sine', 0.22, 990); },
    eat() { tone(320, 0.12, 'sine', 0.25, 180); tone(520, 0.1, 'sine', 0.18, 700); },
    build() { noise(0.18, 0.4, 600); tone(180, 0.16, 'triangle', 0.3, 90); tone(360, 0.12, 'triangle', 0.2, 540); },
    swing() { noise(0.12, 0.25, 2400); },
    hit() { noise(0.08, 0.5, 1400); tone(220, 0.1, 'square', 0.18, 110); },
    hurt() { tone(200, 0.25, 'sawtooth', 0.3, 80); },
    growl() { tone(90, 0.5, 'sawtooth', 0.28, 55); tone(65, 0.5, 'square', 0.14, 45); },
    wolfDie() { tone(300, 0.4, 'sawtooth', 0.22, 60); },
    dawn() { tone(523, 0.18, 'sine', 0.2); setTimeout(() => tone(659, 0.18, 'sine', 0.2), 160); setTimeout(() => tone(784, 0.3, 'sine', 0.22), 320); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.25), i * 170)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.22), i * 200)); },
  };
}
