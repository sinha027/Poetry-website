/* Pure Web Audio API synthesizer for the WelcomeSplash lovebird entrance.
 * Ported verbatim from `src/lib/welcomeAudio.ts` — zero external audio files.
 */
(function (global) {
  'use strict';

  function getAudioContextCtor() {
    return window.AudioContext || window.webkitAudioContext || null;
  }

  function scheduleWingFlutter(ctx, dest, startAt, duration) {
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      const t = i / ctx.sampleRate;
      const flap = 0.45 + 0.55 * Math.sin(t * Math.PI * 14);
      data[i] = (Math.random() * 2 - 1) * flap * 0.25;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, startAt);
    filter.frequency.exponentialRampToValueAtTime(1400, startAt + duration * 0.55);
    filter.frequency.exponentialRampToValueAtTime(680, startAt + duration);
    filter.Q.setValueAtTime(1.1, startAt);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.linearRampToValueAtTime(0.22, startAt + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    noise.start(startAt);
    noise.stop(startAt + duration + 0.05);
  }

  function scheduleBirdChirp(ctx, dest, startAt, fromFreq, peakFreq, endFreq, duration, peakGain) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(fromFreq, startAt);
    osc.frequency.exponentialRampToValueAtTime(peakFreq, startAt + duration * 0.42);
    osc.frequency.exponentialRampToValueAtTime(endFreq, startAt + duration);

    const harmonic = ctx.createOscillator();
    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(fromFreq * 2, startAt);
    harmonic.frequency.exponentialRampToValueAtTime(peakFreq * 2, startAt + duration * 0.42);
    harmonic.frequency.exponentialRampToValueAtTime(endFreq * 2, startAt + duration);

    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.14, startAt);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startAt);
    env.gain.linearRampToValueAtTime(peakGain, startAt + duration * 0.2);
    env.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

    osc.connect(env);
    harmonic.connect(harmGain);
    harmGain.connect(env);
    env.connect(dest);

    osc.start(startAt);
    harmonic.start(startAt);
    osc.stop(startAt + duration + 0.04);
    harmonic.stop(startAt + duration + 0.04);
  }

  function scheduleCelestaNote(ctx, dest, startAt, freq, duration, peakGain) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startAt);

    const overtone = ctx.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, startAt);

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.18, startAt);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startAt);
    env.gain.linearRampToValueAtTime(peakGain, startAt + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

    osc.connect(env);
    overtone.connect(overGain);
    overGain.connect(env);
    env.connect(dest);

    osc.start(startAt);
    overtone.start(startAt);
    osc.stop(startAt + duration + 0.05);
    overtone.stop(startAt + duration + 0.05);
  }

  global.createWelcomeAudio = function createWelcomeAudio() {
    let ctx = null;
    let master = null;
    let active = false;

    function ensureContext() {
      try {
        if (ctx && ctx.state !== 'closed') return ctx;
        const Ctor = getAudioContextCtor();
        if (!Ctor) return null;
        ctx = new Ctor();
        master = ctx.createGain();
        master.gain.setValueAtTime(0.55, ctx.currentTime);
        master.connect(ctx.destination);
        return ctx;
      } catch (_err) {
        ctx = null;
        master = null;
        return null;
      }
    }

    async function play() {
      const audioCtx = ensureContext();
      if (!audioCtx || !master) return false;
      try {
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume();
        }
      } catch (_err) {
        return false;
      }
      if (audioCtx.state !== 'running') return false;
      try {
        const now = audioCtx.currentTime + 0.02;
        active = true;
        scheduleWingFlutter(audioCtx, master, now, 0.95);
        [523.25, 659.25, 783.99, 987.77, 1174.66].forEach((freq, idx) => {
          scheduleCelestaNote(audioCtx, master, now + 0.14 + idx * 0.14, freq, 2.2, 0.11);
        });
        scheduleBirdChirp(audioCtx, master, now + 0.92, 1320, 2080, 1680, 0.14, 0.22);
        scheduleBirdChirp(audioCtx, master, now + 1.12, 1520, 2380, 1920, 0.15, 0.24);
        scheduleBirdChirp(audioCtx, master, now + 1.36, 1720, 2720, 2180, 0.24, 0.22);
        scheduleBirdChirp(audioCtx, master, now + 2.25, 1650, 2480, 2040, 0.18, 0.15);
        return true;
      } catch (_err) {
        active = false;
        return false;
      }
    }

    function stop() {
      active = false;
      if (ctx && ctx.state !== 'closed') {
        ctx.close().catch(function () {});
      }
      ctx = null;
      master = null;
    }

    return { play: play, stop: stop, isPlaying: function () { return active; } };
  };
})(window);
