/**
 * Pure Web Audio API synthesizer for the WelcomeSplash lovebird entrance.
 * Zero external audio files — works offline and deploys seamlessly everywhere.
 */

export interface WelcomeAudioController {
  play: () => Promise<boolean>;
  stop: () => void;
  isPlaying: () => boolean;
}

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return w.AudioContext || w.webkitAudioContext || null;
}

function scheduleWingFlutter(ctx: AudioContext, dest: AudioNode, startAt: number, duration: number) {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    // Gentle pink-ish noise envelope modulated like rapid tiny wing flaps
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

function scheduleBirdChirp(
  ctx: AudioContext,
  dest: AudioNode,
  startAt: number,
  fromFreq: number,
  peakFreq: number,
  endFreq: number,
  duration: number,
  peakGain: number
) {
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(fromFreq, startAt);
  osc.frequency.exponentialRampToValueAtTime(peakFreq, startAt + duration * 0.42);
  osc.frequency.exponentialRampToValueAtTime(endFreq, startAt + duration);

  // Subtle harmonic shimmer for lifelike songbird sweetness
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

function scheduleCelestaNote(
  ctx: AudioContext,
  dest: AudioNode,
  startAt: number,
  freq: number,
  duration: number,
  peakGain: number
) {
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

export function createWelcomeAudio(): WelcomeAudioController {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let active = false;

  const ensureContext = () => {
    try {
      if (ctx && ctx.state !== 'closed') return ctx;
      const Ctor = getAudioContextCtor();
      if (!Ctor) return null;
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.setValueAtTime(0.55, ctx.currentTime);
      master.connect(ctx.destination);
      return ctx;
    } catch {
      ctx = null;
      master = null;
      return null;
    }
  };

  const play = async (): Promise<boolean> => {
    const audioCtx = ensureContext();
    if (!audioCtx || !master) return false;

    try {
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
    } catch {
      return false;
    }

    if (audioCtx.state !== 'running') {
      return false;
    }

    try {
      const now = audioCtx.currentTime + 0.02;
      active = true;

      // 1. Soft feathered flutter as the bird emerges and swoops across the sentence
      scheduleWingFlutter(audioCtx, master, now, 0.95);

      // 2. Warm romantic celesta arpeggio (C major 9) welcoming the reader
      const chordNotes = [523.25, 659.25, 783.99, 987.77, 1174.66]; // C5 E5 G5 B5 D6
      chordNotes.forEach((freq, idx) => {
        scheduleCelestaNote(audioCtx, master!, now + 0.14 + idx * 0.14, freq, 2.2, 0.11);
      });

      // 3. Cheerful three-note lovebird greeting as it lands on the perch
      scheduleBirdChirp(audioCtx, master, now + 0.92, 1320, 2080, 1680, 0.14, 0.22);
      scheduleBirdChirp(audioCtx, master, now + 1.12, 1520, 2380, 1920, 0.15, 0.24);
      scheduleBirdChirp(audioCtx, master, now + 1.36, 1720, 2720, 2180, 0.24, 0.22);

      // 4. Tiny playful closing chirp while waving
      scheduleBirdChirp(audioCtx, master, now + 2.25, 1650, 2480, 2040, 0.18, 0.15);

      return true;
    } catch {
      active = false;
      return false;
    }
  };

  const stop = () => {
    active = false;
    if (ctx && ctx.state !== 'closed') {
      ctx.close().catch(() => {});
    }
    ctx = null;
    master = null;
  };

  return {
    play,
    stop,
    isPlaying: () => active,
  };
}
