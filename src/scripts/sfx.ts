const MASTER_GAIN = 0.32;
const THROTTLE_MS = 70;
const MAX_VOICES = 6;
const MUTE_STORAGE_KEY = 'lazyfx-sfx-muted';

type SfxRecipe = (ctx: AudioContext, master: GainNode, t: number) => void;

function env(
  gain: GainNode,
  t: number,
  attack: number,
  decay: number,
  peak: number,
): void {
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function tone(
  ctx: AudioContext,
  master: GainNode,
  type: OscillatorType,
  freq: number,
  t: number,
  attack: number,
  decay: number,
  peak: number,
  freqEnd?: number,
  dest?: AudioNode,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (freqEnd) {
    osc.frequency.exponentialRampToValueAtTime(freqEnd, t + attack + decay);
  }
  env(gain, t, attack, decay, peak);
  osc.connect(gain).connect(dest ?? master);
  osc.start(t);
  osc.stop(t + attack + decay + 0.02);
}

let noiseBuffer: AudioBuffer | null = null;

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (!noiseBuffer) {
    const length = Math.max(1, Math.floor(ctx.sampleRate * 0.5));
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
  }
  return noiseBuffer;
}

function noise(
  ctx: AudioContext,
  master: GainNode,
  t: number,
  dur: number,
  filterType: BiquadFilterType,
  freq: number,
  q: number,
  peak: number,
  freqEnd?: number,
): void {
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  src.buffer = getNoiseBuffer(ctx);
  filter.type = filterType;
  filter.frequency.setValueAtTime(freq, t);
  if (freqEnd) {
    filter.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  }
  filter.Q.value = q;
  env(gain, t, 0.003, dur, peak);
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
  src.stop(t + dur + 0.05);
}

const SFX = {
  cta: (ctx, master, t) => {
    tone(ctx, master, 'sine', 660, t, 0.004, 0.08, 0.6);
    tone(ctx, master, 'sine', 990, t + 0.07, 0.004, 0.12, 0.6);
    tone(ctx, master, 'triangle', 1980, t + 0.07, 0.002, 0.05, 0.12);
  },
  tickOpen: (ctx, master, t) => {
    tone(ctx, master, 'sine', 1250, t, 0.002, 0.035, 0.45);
    noise(ctx, master, t, 0.02, 'highpass', 3500, 0.7, 0.25);
  },
  tickClose: (ctx, master, t) => {
    tone(ctx, master, 'sine', 820, t, 0.002, 0.04, 0.45);
    noise(ctx, master, t, 0.02, 'highpass', 2500, 0.7, 0.2);
  },
  menu: (ctx, master, t) => {
    tone(ctx, master, 'sine', 520, t, 0.003, 0.05, 0.4);
    tone(ctx, master, 'sine', 780, t + 0.045, 0.003, 0.06, 0.35);
  },
  menuClose: (ctx, master, t) => {
    tone(ctx, master, 'sine', 780, t, 0.003, 0.05, 0.35);
    tone(ctx, master, 'sine', 520, t + 0.045, 0.003, 0.06, 0.4);
  },
  tab: (ctx, master, t) => {
    tone(ctx, master, 'square', 1800, t, 0.001, 0.018, 0.12);
    noise(ctx, master, t, 0.012, 'bandpass', 4000, 2, 0.2);
  },
  snapDrop: (ctx, master, t) => {
    noise(ctx, master, t, 0.03, 'bandpass', 2200, 3, 0.7);
    tone(ctx, master, 'sine', 420, t, 0.002, 0.07, 0.5, 110);
  },
  grid: (ctx, master, t) => {
    noise(ctx, master, t, 0.035, 'bandpass', 1500, 6, 0.9);
    noise(ctx, master, t + 0.07, 0.035, 'bandpass', 1150, 6, 0.8);
  },
  echo: (ctx, master, t) => {
    for (let i = 0; i < 4; i += 1) {
      tone(ctx, master, 'sine', 880, t + i * 0.1, 0.003, 0.07, 0.5 * 0.5 ** i);
    }
  },
  snap: (ctx, master, t) => {
    noise(ctx, master, t, 0.025, 'highpass', 2600, 0.8, 0.9);
    tone(ctx, master, 'sine', 2100, t, 0.001, 0.03, 0.25);
  },
  ease: (ctx, master, t) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueCurveAtTime(
      new Float32Array([300, 320, 380, 480, 570, 600]),
      t,
      0.22,
    );
    env(gain, t, 0.02, 0.24, 0.45);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + 0.3);
  },
  stagger: (ctx, master, t) => {
    [523, 659, 784, 1047].forEach((freq, i) => {
      tone(ctx, master, 'triangle', freq, t + i * 0.045, 0.003, 0.07, 0.35);
    });
  },
  mask: (ctx, master, t) => {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, t);
    filter.frequency.exponentialRampToValueAtTime(180, t + 0.18);
    filter.connect(master);
    tone(ctx, master, 'triangle', 220, t, 0.004, 0.18, 0.7, 140, filter);
  },
  whooshIn: (ctx, master, t) => {
    noise(ctx, master, t, 0.2, 'bandpass', 300, 1.2, 0.35, 2200);
  },
  whooshOut: (ctx, master, t) => {
    noise(ctx, master, t, 0.2, 'bandpass', 2200, 1.2, 0.3, 300);
  },
  unmute: (ctx, master, t) => {
    tone(ctx, master, 'sine', 700, t, 0.003, 0.05, 0.4);
    tone(ctx, master, 'sine', 1050, t + 0.05, 0.003, 0.07, 0.4);
  },
} satisfies Record<string, SfxRecipe>;

export type SfxName = keyof typeof SFX;

const SOUND_DURATION_MS: Record<SfxName, number> = {
  cta: 220,
  tickOpen: 80,
  tickClose: 80,
  menu: 140,
  menuClose: 140,
  tab: 70,
  snapDrop: 100,
  grid: 165,
  echo: 395,
  snap: 85,
  ease: 310,
  stagger: 235,
  mask: 210,
  whooshIn: 260,
  whooshOut: 260,
  unmute: 150,
};

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let muted = readMuted();
let controlsBound = false;
const lastPlayed: Partial<Record<SfxName, number>> = {};
const activeVoiceEnds: number[] = [];

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeMuted(next: boolean): void {
  try {
    localStorage.setItem(MUTE_STORAGE_KEY, String(next));
  } catch {
    /* Keep sound usable if storage is unavailable. */
  }
}

function ensureAudio(): { ctx: AudioContext; master: GainNode } | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtor) return null;

  if (!audioCtx) {
    audioCtx = new AudioCtor();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = MASTER_GAIN;
    masterGain.connect(audioCtx.destination);
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return { ctx: audioCtx, master: masterGain! };
}

function emitDebug(name: SfxName, played: boolean): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('lazyfx:sfx', {
      detail: { name, muted, played },
    }),
  );
}

/** Play a synthesized click sound effect by name, subject to mute, throttle, and voice cap. */
export function playSfx(name: SfxName): void {
  if (typeof document !== 'undefined' && document.hidden) return;
  if (!(name in SFX)) return;

  const now = performance.now();
  const prev = lastPlayed[name];
  if (prev !== undefined && now - prev < THROTTLE_MS) return;
  lastPlayed[name] = now;

  if (muted && name !== 'unmute') {
    emitDebug(name, false);
    return;
  }

  for (let i = activeVoiceEnds.length - 1; i >= 0; i -= 1) {
    if (activeVoiceEnds[i] <= now) {
      activeVoiceEnds.splice(i, 1);
    }
  }
  if (activeVoiceEnds.length >= MAX_VOICES) return;

  let played = false;
  try {
    const audio = ensureAudio();
    if (audio) {
      SFX[name](audio.ctx, audio.master, audio.ctx.currentTime + 0.005);
      activeVoiceEnds.push(now + SOUND_DURATION_MS[name]);
      played = true;
    }
  } catch {
    played = false;
  }
  emitDebug(name, played);
}

export function isMuted(): boolean {
  return muted;
}

/** Sync all mute toggle buttons on the page with the current mute state. */
export function syncMuteControls(): void {
  if (typeof document === 'undefined') return;
  document
    .querySelectorAll<HTMLButtonElement>('#sfx-mute, [data-sfx-mute]')
    .forEach((btn) => {
      btn.setAttribute('aria-pressed', String(muted));
      btn.setAttribute(
        'aria-label',
        muted ? 'Unmute sound effects' : 'Mute sound effects',
      );
      btn.title = muted ? 'Sound off' : 'Sound on';
    });
}

export function setMuted(next: boolean): void {
  const wasMuted = muted;
  muted = next;
  writeMuted(muted);
  syncMuteControls();
  if (wasMuted && !muted) {
    playSfx('unmute');
  }
}

export function toggleMuted(): boolean {
  setMuted(!muted);
  return muted;
}

/** Bind delegated click and dialog close listeners once for click sound effects. */
export function bindSfxControls(): void {
  if (typeof document === 'undefined') return;
  syncMuteControls();
  if (controlsBound) return;
  controlsBound = true;

  document.addEventListener(
    'click',
    (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;

      if (target.closest('#sfx-mute, [data-sfx-mute]')) {
        toggleMuted();
        return;
      }

      const sfxEl = target.closest<HTMLElement>('[data-sfx]');
      const name = sfxEl?.dataset.sfx as SfxName | undefined;
      if (name && name in SFX) {
        playSfx(name);
      }
    },
    true,
  );

  document.addEventListener(
    'close',
    (event) => {
      if (event.target instanceof HTMLDialogElement) {
        playSfx('whooshOut');
      }
    },
    true,
  );
}
