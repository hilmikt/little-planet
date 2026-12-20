import type {
  AudioService,
  Mood,
  PlayOptions,
  SoundName,
} from "../../core/services/audio-service.js";

/** Major pentatonic: any notes played together sound right. */
const SCALE = [0, 2, 4, 7, 9] as const;
const ROOT = 261.63;

/** Frequency of the nth step up the scale from middle C. */
function note(step: number): number {
  const index = Math.round(step);
  const octave = Math.floor(index / SCALE.length);
  const degree = SCALE[index - octave * SCALE.length] ?? 0;
  return ROOT * 2 ** (octave + degree / 12);
}

interface Stage {
  readonly context: AudioContext;
  /** Everything goes through here; muting turns it down. */
  readonly master: GainNode;
  /** Send for sounds that should ring out a little. */
  readonly air: GainNode;
  readonly noise: AudioBuffer;
}

type Voice = (stage: Stage, at: number, options: PlayOptions) => void;

const LOUDEST = 0.75;
/** The same sound is not repeated more often than this, in seconds. */
const MIN_GAP = 0.045;

/**
 * All sound is synthesised with Web Audio: nothing to download and nothing to
 * license. Nothing sounds until the player has touched something, as browsers
 * require.
 */
export class SynthAudioService implements AudioService {
  private stage: Stage | null = null;
  private isMuted = false;
  private volume = 0.75;
  private isSuspended = false;
  private isUnlocked = false;
  private mood: Mood = "day";
  private ambience: ReturnType<typeof setTimeout> | null = null;
  private readonly lastPlayed = new Map<SoundName, number>();

  public get muted(): boolean {
    return this.isMuted;
  }

  public prepare(): void {
    this.stage ??= createStage(this.level);
  }

  private get level(): number {
    return this.isMuted ? 0 : this.volume * LOUDEST;
  }

  public unlock(): void {
    this.prepare();
    if (!this.isUnlocked) {
      this.isUnlocked = true;
      this.scheduleAmbience();
    }
    if (this.stage?.context.state === "suspended" && !this.isSuspended) {
      void this.stage.context.resume();
    }
  }

  public play(sound: SoundName, options: PlayOptions = {}): void {
    const { stage } = this;
    if (stage === null || !this.isUnlocked) return;
    if (this.isMuted || this.isSuspended) return;
    const at = stage.context.currentTime + 0.005 + (options.delay ?? 0);
    const last = this.lastPlayed.get(sound) ?? -1;
    if (Math.abs(at - last) < MIN_GAP) return;
    this.lastPlayed.set(sound, at);
    VOICES[sound](stage, at, options);
  }

  public setMood(mood: Mood): void {
    this.mood = mood;
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    this.applyLevel();
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.applyLevel();
  }

  private applyLevel(): void {
    if (this.stage === null) return;
    const { context, master } = this.stage;
    master.gain.cancelScheduledValues(context.currentTime);
    master.gain.setTargetAtTime(this.level, context.currentTime, 0.06);
  }

  public suspend(): void {
    this.isSuspended = true;
    if (this.stage !== null) void this.stage.context.suspend();
  }

  public resume(): void {
    this.isSuspended = false;
    if (this.isUnlocked) void this.stage?.context.resume();
  }

  /** A sparse, never-repeating music box, with crickets after dark. */
  private scheduleAmbience(): void {
    const night = this.mood === "night";
    const wait = (night ? 3600 : 2800) + Math.random() * 4200;
    this.ambience = setTimeout(() => {
      this.scheduleAmbience();
      const { stage } = this;
      if (stage === null || this.isMuted || this.isSuspended) return;
      playAmbience(stage, stage.context.currentTime + 0.05, this.mood);
    }, wait);
  }

  public dispose(): void {
    if (this.ambience !== null) clearTimeout(this.ambience);
    void this.stage?.context.close();
    this.stage = null;
  }
}

function createStage(volume: number): Stage | null {
  if (typeof AudioContext === "undefined") return null;
  const context = new AudioContext({ latencyHint: "interactive" });
  const master = context.createGain();
  master.gain.value = volume;
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.ratio.value = 6;
  master.connect(limiter).connect(context.destination);

  // Two soft echoes are enough to suggest open air.
  const air = context.createGain();
  air.gain.value = 0.32;
  const delay = context.createDelay(1);
  delay.delayTime.value = 0.27;
  const feedback = context.createGain();
  feedback.gain.value = 0.34;
  const dull = context.createBiquadFilter();
  dull.type = "lowpass";
  dull.frequency.value = 2200;
  air.connect(delay).connect(dull).connect(master);
  dull.connect(feedback).connect(delay);

  const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i += 1) {
    samples[i] = Math.random() * 2 - 1;
  }
  return { context, master, air, noise };
}

// --- Building blocks --------------------------------------------------------

interface Tone {
  readonly from: number;
  readonly to?: number;
  readonly length: number;
  readonly volume: number;
  readonly type?: OscillatorType;
  readonly attack?: number;
  readonly airy?: boolean;
}

function tone(stage: Stage, at: number, spec: Tone): void {
  const { context, master, air } = stage;
  const { from, to = from, length, volume, attack = 0.006 } = spec;
  const oscillator = context.createOscillator();
  oscillator.type = spec.type ?? "sine";
  oscillator.frequency.setValueAtTime(from, at);
  if (to !== from) {
    oscillator.frequency.exponentialRampToValueAtTime(to, at + length);
  }
  const gain = envelope(context, at, attack, length, volume);
  oscillator.connect(gain).connect(master);
  if (spec.airy === true) gain.connect(air);
  oscillator.start(at);
  oscillator.stop(at + length + 0.05);
}

interface Hiss {
  readonly length: number;
  readonly volume: number;
  readonly from: number;
  readonly to?: number;
  readonly q?: number;
  readonly type?: BiquadFilterType;
  readonly attack?: number;
}

function hiss(stage: Stage, at: number, spec: Hiss): void {
  const { context, master, noise } = stage;
  const { length, volume, from, to = from, attack = 0.01 } = spec;
  const source = context.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = spec.type ?? "bandpass";
  filter.Q.value = spec.q ?? 0.8;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + length);
  const gain = envelope(context, at, attack, length, volume);
  source.connect(filter).connect(gain).connect(master);
  source.start(at, Math.random() * 0.9);
  source.stop(at + length + 0.05);
}

function envelope(
  context: AudioContext,
  at: number,
  attack: number,
  length: number,
  volume: number,
): GainNode {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  return gain;
}

/** A soft mallet: a round fundamental with a short bright knock on top. */
function mallet(
  stage: Stage,
  at: number,
  frequency: number,
  volume: number,
  length = 0.9,
): void {
  tone(stage, at, { from: frequency, length, volume, airy: true });
  tone(stage, at, {
    from: frequency * 4,
    length: length * 0.16,
    volume: volume * 0.28,
  });
  tone(stage, at, {
    from: frequency * 2.01,
    length: length * 0.5,
    volume: volume * 0.16,
  });
}

/** A water blip: pitch rises as the bubble closes. */
function bloop(stage: Stage, at: number, frequency: number, volume: number) {
  tone(stage, at, {
    from: frequency,
    to: frequency * 2.1,
    length: 0.11,
    volume,
    airy: true,
  });
}

const spread = (amount: number): number => 1 + (Math.random() - 0.5) * amount;

// --- The sounds -------------------------------------------------------------

const VOICES: Record<SoundName, Voice> = {
  chime: (s, at, { pitch = 5 }) => mallet(s, at, note(pitch), 0.2, 1.3),
  grow: (s, at) => {
    tone(s, at, { from: 220, to: 440, length: 0.2, volume: 0.12 });
    mallet(s, at + 0.08, note(6), 0.12, 0.5);
  },
  bloom: (s, at) =>
    [5, 7, 9, 12].forEach((step, i) =>
      mallet(s, at + i * 0.075, note(step), 0.15, 1.1),
    ),
  leaves: (s, at) => {
    for (let i = 0; i < 5; i += 1) {
      hiss(s, at + i * 0.07 * spread(0.6), {
        length: 0.16,
        volume: 0.07 * spread(0.6),
        from: 3200 * spread(0.5),
        to: 2200,
        attack: 0.04,
      });
    }
  },
  pat: (s, at) => {
    tone(s, at, {
      from: 170 * spread(0.2),
      to: 85,
      length: 0.14,
      volume: 0.22,
    });
    hiss(s, at, { length: 0.09, volume: 0.05, from: 1800, to: 900 });
  },
  ripple: (s, at) => {
    bloop(s, at, 420 * spread(0.4), 0.16);
    bloop(s, at + 0.09, 620 * spread(0.4), 0.09);
  },
  splash: (s, at) => {
    hiss(s, at, { length: 0.5, volume: 0.2, from: 2600, to: 500, q: 0.5 });
    for (let i = 0; i < 4; i += 1) {
      bloop(s, at + 0.12 + i * 0.08, 380 * spread(0.8), 0.1);
    }
  },
  rain: (s, at) => {
    hiss(s, at, {
      length: 4.4,
      volume: 0.075,
      from: 5200,
      to: 3800,
      q: 0.35,
      attack: 0.5,
    });
    for (let i = 0; i < 16; i += 1) {
      bloop(s, at + 0.3 + Math.random() * 3.6, 800 * spread(1), 0.035);
    }
  },
  puff: (s, at) =>
    hiss(s, at, { length: 0.3, volume: 0.1, from: 900, to: 350, attack: 0.04 }),
  boing: (s, at) => {
    tone(s, at, { from: 190, to: 520, length: 0.16, volume: 0.2 });
    tone(s, at + 0.13, { from: 480, to: 250, length: 0.28, volume: 0.13 });
  },
  hop: (s, at) => {
    tone(s, at, { from: 420, to: 880, length: 0.13, volume: 0.14 });
    tone(s, at + 0.11, { from: 900, to: 1180, length: 0.1, volume: 0.08 });
  },
  roll: (s, at) => {
    for (let i = 0; i < 9; i += 1) {
      tone(s, at + i * (0.1 + i * 0.012), {
        from: 150 * spread(0.3),
        to: 90,
        length: 0.07,
        volume: 0.13 * (1 - i / 11),
        type: "triangle",
      });
    }
  },
  bonk: (s, at) => {
    tone(s, at, { from: 620, to: 310, length: 0.12, volume: 0.26, airy: true });
    tone(s, at, { from: 210, to: 120, length: 0.2, volume: 0.2 });
  },
  munch: (s, at) => {
    for (let i = 0; i < 4; i += 1) {
      hiss(s, at + i * 0.19, {
        length: 0.08,
        volume: 0.15,
        from: 1500 * spread(0.4),
        to: 800,
        q: 1.6,
      });
    }
  },
  greet: (s, at) =>
    [7, 9, 10, 9].forEach((step, i) =>
      mallet(s, at + i * 0.13, note(step), 0.13, 0.5),
    ),
  whale: (s, at) => {
    hiss(s, at, { length: 0.9, volume: 0.14, from: 700, to: 4200, q: 0.5 });
    tone(s, at + 0.15, {
      from: 150,
      to: 240,
      length: 1.1,
      volume: 0.17,
      attack: 0.2,
      airy: true,
    });
    tone(s, at + 0.9, {
      from: 250,
      to: 170,
      length: 1.2,
      volume: 0.12,
      attack: 0.25,
      airy: true,
    });
  },
  lift: (s, at) =>
    tone(s, at, { from: 330, to: 560, length: 0.12, volume: 0.1 }),
  land: (s, at) =>
    tone(s, at, { from: 240, to: 110, length: 0.15, volume: 0.2 }),
  flutter: (s, at) =>
    [12, 14, 13, 16].forEach((step, i) =>
      mallet(s, at + i * 0.05, note(step), 0.06, 0.4),
    ),
  dusk: (s, at) =>
    [12, 9, 7, 5, 2].forEach((step, i) =>
      mallet(s, at + i * 0.2, note(step), 0.12, 1.8),
    ),
  dawn: (s, at) =>
    [2, 5, 7, 9, 12].forEach((step, i) =>
      mallet(s, at + i * 0.16, note(step), 0.12, 1.5),
    ),
  rainbow: (s, at) => {
    for (let i = 0; i < 12; i += 1) {
      mallet(s, at + i * 0.085, note(4 + i), 0.075, 1.1);
    }
  },
  discover: (s, at) =>
    [10, 12, 14].forEach((step, i) =>
      mallet(s, at + i * 0.1, note(step), 0.09, 1.6),
    ),
  croak: (s, at) => {
    for (const [i, from] of [150, 190].entries()) {
      for (let pulse = 0; pulse < 5; pulse += 1) {
        tone(s, at + i * 0.26 + pulse * 0.032, {
          from: from * spread(0.06),
          to: from * 0.8,
          length: 0.04,
          volume: 0.17,
          type: "triangle",
        });
      }
    }
  },
  yip: (s, at) => {
    tone(s, at, { from: 620, to: 1150, length: 0.1, volume: 0.13 });
    tone(s, at + 0.13, { from: 760, to: 1320, length: 0.09, volume: 0.1 });
  },
  birdsong: (s, at) => {
    for (let i = 0; i < 5; i += 1) {
      const step = 14 + Math.floor(Math.random() * 6);
      tone(s, at + i * 0.17 * spread(0.2), {
        from: note(step),
        to: note(step) * (i % 2 === 0 ? 1.18 : 0.86),
        length: 0.12,
        volume: 0.07,
        airy: true,
      });
    }
  },
  crystal: (s, at) =>
    [10, 14, 17, 19].forEach((step, i) =>
      tone(s, at + i * 0.06, {
        from: note(step),
        length: 1.8,
        volume: 0.055,
        airy: true,
      }),
    ),
  shell: (s, at) => {
    hiss(s, at, {
      length: 2.2,
      volume: 0.06,
      from: 400,
      to: 900,
      attack: 0.8,
    });
    tone(s, at, {
      from: 196,
      to: 262,
      length: 1.5,
      volume: 0.14,
      attack: 0.25,
      type: "triangle",
      airy: true,
    });
  },
  thunder: (s, at) => {
    // Far away and friendly: a low roll without a crack.
    hiss(s, at + 0.15, {
      length: 2.4,
      volume: 0.34,
      from: 240,
      to: 60,
      type: "lowpass",
      attack: 0.12,
    });
    tone(s, at + 0.15, { from: 78, to: 42, length: 1.6, volume: 0.22 });
  },
  snow: (s, at) =>
    [17, 15, 12, 10, 14].forEach((step, i) =>
      mallet(s, at + i * 0.24, note(step), 0.045, 1.6),
    ),
  star: (s, at) => {
    tone(s, at, { from: 2600, to: 520, length: 0.8, volume: 0.06, airy: true });
    [17, 14, 12].forEach((step, i) =>
      mallet(s, at + 0.8 + i * 0.09, note(step), 0.09, 1.3),
    );
  },
  wind: (s, at) =>
    hiss(s, at, {
      length: 3.4,
      volume: 0.13,
      from: 320,
      to: 760,
      q: 1.2,
      attack: 1,
    }),
  switch: (s, at) => {
    tone(s, at, { from: 900, to: 700, length: 0.05, volume: 0.1 });
    mallet(s, at + 0.05, note(9), 0.09, 0.8);
  },
  knock: (s, at) => {
    for (const i of [0, 1]) {
      tone(s, at + i * 0.15, {
        from: 260 * spread(0.1),
        to: 150,
        length: 0.08,
        volume: 0.2,
        type: "triangle",
      });
    }
  },
  moon: (s, at) =>
    [5, 10, 15, 12].forEach((step, i) =>
      tone(s, at + i * 0.14, {
        from: note(step),
        to: note(step) * 1.06,
        length: 0.9,
        volume: 0.08,
        airy: true,
      }),
    ),
  wish: (s, at) =>
    [7, 10, 12, 15].forEach((step, i) =>
      mallet(s, at + i * 0.09, note(step), 0.11, 1.4),
    ),
  gift: (s, at) =>
    [5, 9, 10, 14, 15, 19].forEach((step, i) =>
      mallet(s, at + i * 0.1, note(step), 0.1, 1.6),
    ),
  change: (s, at) => {
    for (const step of [0, 4, 7]) {
      tone(s, at, {
        from: note(step - 5),
        length: 3.6,
        volume: 0.07,
        attack: 0.6,
        airy: true,
      });
    }
    [5, 7, 10, 12, 15, 17].forEach((step, i) =>
      mallet(s, at + 0.25 + i * 0.16, note(step), 0.11, 2),
    );
  },
  click: (s, at) =>
    tone(s, at, { from: 520, to: 640, length: 0.07, volume: 0.12 }),
};

function playAmbience(stage: Stage, at: number, mood: Mood): void {
  const night = mood === "night";
  const start = Math.floor(Math.random() * 5) + (night ? 0 : 3);
  const count = 1 + Math.floor(Math.random() * 3);
  for (let i = 0; i < count; i += 1) {
    const step = start + Math.floor(Math.random() * 4);
    mallet(stage, at + i * 0.42, note(step), 0.04, 2.4);
  }
  tone(stage, at, {
    from: note(start - 5),
    length: 4.5,
    volume: 0.035,
    attack: 1.6,
  });
  if (!night) {
    hiss(stage, at, {
      length: 4,
      volume: 0.018,
      from: 500,
      to: 800,
      attack: 1.8,
    });
    return;
  }
  for (let chirp = 0; chirp < 3; chirp += 1) {
    for (let i = 0; i < 4; i += 1) {
      tone(stage, at + chirp * 0.7 + i * 0.045, {
        from: 4300,
        length: 0.035,
        volume: 0.012,
      });
    }
  }
}
