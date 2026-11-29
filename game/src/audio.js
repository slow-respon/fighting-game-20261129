// All sound is synthesised with WebAudio: no audio files, no network. The context is
// created lazily on the first user gesture, so autoplay rules never block the game.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  /** A minor-key bass riff, one note per step, scheduled ahead of time. */
  const BASS = [55, 0, 55, 65.41, 0, 55, 49, 58.27, 55, 0, 55, 65.41, 73.42, 65.41, 49, 49];

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted || !ensure()) return;
    try {
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Sound is garnish: a failure never breaks the game.
    }
  }

  function noise(dur, vol, filterFreq) {
    if (muted || !ensure()) return;
    try {
      const t0 = ctx.currentTime;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t0);
    } catch {
      // Sound is garnish.
    }
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
    punch() { tone(180, 0.09, 'square', 0.5, 60); noise(0.07, 0.35, 900); },
    kick() { tone(120, 0.14, 'square', 0.6, 45); noise(0.12, 0.45, 700); },
    block() { tone(520, 0.07, 'triangle', 0.35, 380); tone(780, 0.05, 'sine', 0.2); },
    jump() { tone(300, 0.12, 'sine', 0.25, 620); },
    fireball() { tone(220, 0.3, 'sawtooth', 0.3, 880); noise(0.25, 0.2, 2400); },
    dash() { noise(0.18, 0.3, 3000); },
    ko() { tone(90, 0.5, 'sawtooth', 0.7, 30); noise(0.5, 0.6, 500); },
    bell() { tone(880, 0.5, 'sine', 0.4); tone(1318, 0.4, 'sine', 0.25); },
    select() { tone(660, 0.07, 'square', 0.25); tone(990, 0.09, 'square', 0.25, 990); },
    startMusic() {
      if (musicTimer || !ensure()) return;
      musicTimer = window.setInterval(() => {
        if (muted) return;
        const freq = BASS[musicStep % BASS.length];
        musicStep += 1;
        if (freq > 0) tone(freq, 0.22, 'triangle', 0.22);
      }, 190);
    },
    stopMusic() {
      if (musicTimer) {
        window.clearInterval(musicTimer);
        musicTimer = null;
      }
    },
  };
}
