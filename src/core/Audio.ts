/**
 * All sound in ODDSPHERE is synthesised live with the Web Audio API.
 * No audio files, no network requests.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private padFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private started = false;
  private _muted = false;
  private _volume = 0.85;
  /** 0..1, how close the player is to the awakened portal. */
  private portalProximity = 0;
  /** 0..1, how strongly an updraft is carrying the player. */
  private liftAmount = 0;

  get muted(): boolean {
    return this._muted;
  }

  get isStarted(): boolean {
    return this.started;
  }

  /** Must be called from a user gesture (the "Enter" button). */
  async start(): Promise<void> {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') await this.ctx.resume().catch(() => undefined);
      return;
    }
    try {
      const Ctor: typeof AudioContext | undefined =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this._muted ? 0 : this._volume;
      this.master.connect(ctx.destination);
      this.ambientGain = ctx.createGain();
      this.ambientGain.gain.value = 0.0001;
      this.ambientGain.connect(this.master);
      this.noiseBuffer = this.createNoise(ctx, 4);
      this.buildAmbient(ctx);
      this.started = true;
      if (ctx.state === 'suspended') await ctx.resume().catch(() => undefined);
      // Fade the ambient bed in gently.
      this.ambientGain.gain.setTargetAtTime(0.9, ctx.currentTime, 1.6);
    } catch {
      this.started = false;
    }
  }

  setMuted(muted: boolean): void {
    this._muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : this._volume, this.ctx.currentTime, 0.08);
    }
  }

  setVolume(value: number): void {
    this._volume = Math.max(0, Math.min(1, value));
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this._muted ? 0 : this._volume, this.ctx.currentTime, 0.08);
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this._muted);
    return this._muted;
  }

  private createNoise(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }
    return buffer;
  }

  private buildAmbient(ctx: AudioContext): void {
    const ambient = this.ambientGain;
    if (!ambient) return;

    // Low pad: detuned partials through a slow low-pass filter.
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 420;
    padFilter.Q.value = 0.8;
    padFilter.connect(ambient);
    this.padFilter = padFilter;

    const padGain = ctx.createGain();
    padGain.gain.value = 0.22;
    padGain.connect(padFilter);

    const partials: Array<[number, OscillatorType, number]> = [
      [55.0, 'sine', 0.9],
      [82.41, 'triangle', 0.45],
      [110.0, 'sine', 0.35],
      [164.81, 'sine', 0.14],
      [220.3, 'triangle', 0.06],
    ];
    for (const [freq, type, gain] of partials) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      osc.detune.value = (Math.random() - 0.5) * 8;
      const g = ctx.createGain();
      g.gain.value = gain;
      osc.connect(g).connect(padGain);
      osc.start();

      // Slow breathing LFO per partial.
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.04 + Math.random() * 0.07;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = gain * 0.35;
      lfo.connect(lfoGain).connect(g.gain);
      lfo.start();
    }

    // Wind: looped brown noise through a resonant band-pass.
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      noise.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 480;
      filter.Q.value = 0.6;
      const wg = ctx.createGain();
      wg.gain.value = 0.16;
      noise.connect(filter).connect(wg).connect(ambient);
      noise.start();
      this.windFilter = filter;

      const windLfo = ctx.createOscillator();
      windLfo.frequency.value = 0.09;
      const windLfoGain = ctx.createGain();
      windLfoGain.gain.value = 180;
      windLfo.connect(windLfoGain).connect(filter.frequency);
      windLfo.start();

      const gustLfo = ctx.createOscillator();
      gustLfo.frequency.value = 0.13;
      const gustGain = ctx.createGain();
      gustGain.gain.value = 0.06;
      gustLfo.connect(gustGain).connect(wg.gain);
      gustLfo.start();
    }
  }

  /** Modulates the ambient bed with gameplay state (gravity, portal, updraft). */
  update(dt: number, inverted: boolean, nearPortal: number, lift = 0): void {
    if (!this.ctx || !this.started) return;
    this.portalProximity += (nearPortal - this.portalProximity) * Math.min(1, dt * 2);
    this.liftAmount += (lift - this.liftAmount) * Math.min(1, dt * 4);
    const t = this.ctx.currentTime;
    if (this.padFilter) {
      const target = (inverted ? 620 : 420) + this.portalProximity * 300 + this.liftAmount * 260;
      this.padFilter.frequency.setTargetAtTime(target, t, 0.4);
    }
    if (this.windFilter) {
      this.windFilter.frequency.setTargetAtTime((inverted ? 760 : 480) + this.liftAmount * 900, t, 0.25);
    }
  }

  private envelope(gain: GainNode, when: number, attack: number, peak: number, decay: number): void {
    gain.gain.cancelScheduledValues(when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), when + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + attack + decay);
  }

  private tone(opts: {
    freq: number;
    to?: number;
    type?: OscillatorType;
    dur?: number;
    gain?: number;
    attack?: number;
    delay?: number;
    pan?: number;
  }): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || !this.started) return;
    const when = ctx.currentTime + (opts.delay ?? 0);
    const dur = opts.dur ?? 0.4;
    const osc = ctx.createOscillator();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(opts.freq, when);
    if (opts.to !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), when + dur);
    }
    const gain = ctx.createGain();
    this.envelope(gain, when, opts.attack ?? 0.012, opts.gain ?? 0.12, dur);
    let out: AudioNode = gain;
    if (opts.pan !== undefined && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = opts.pan;
      gain.connect(panner);
      out = panner;
    }
    osc.connect(gain);
    out.connect(master);
    osc.start(when);
    osc.stop(when + (opts.attack ?? 0.012) + dur + 0.05);
  }

  private noiseBurst(opts: { dur: number; gain: number; freq: number; q?: number; type?: BiquadFilterType; delay?: number }): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || !this.noiseBuffer || !this.started) return;
    const when = ctx.currentTime + (opts.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = opts.type ?? 'bandpass';
    filter.frequency.value = opts.freq;
    filter.Q.value = opts.q ?? 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(opts.gain, when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + opts.dur);
    src.connect(filter).connect(gain).connect(master);
    src.start(when, Math.random() * 2, opts.dur + 0.1);
  }

  // ---------------------------------------------------------------- SFX ----

  collect(index: number): void {
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const base = scale[index % scale.length];
    this.tone({ freq: base, dur: 0.5, gain: 0.14 });
    this.tone({ freq: base * 1.5, dur: 0.42, gain: 0.075, delay: 0.06 });
    this.tone({ freq: base * 2, dur: 0.6, gain: 0.05, delay: 0.12, type: 'triangle' });
    this.tone({ freq: base * 3, dur: 0.25, gain: 0.025, delay: 0.16 });
    this.noiseBurst({ dur: 0.25, gain: 0.05, freq: 5200, q: 0.7 });
  }

  jump(): void {
    this.tone({ freq: 280, to: 520, dur: 0.16, gain: 0.06, type: 'triangle' });
    this.noiseBurst({ dur: 0.14, gain: 0.035, freq: 1600 });
  }

  footstep(speed: number, inverted: boolean): void {
    if (!this.ctx || !this.started || this._muted) return;
    const ctx = this.ctx;
    const when = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(inverted ? 150 : 110, when);
    osc.frequency.exponentialRampToValueAtTime(inverted ? 90 : 60, when + 0.09);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(0.05 + speed * 0.012, when + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.12);
    osc.connect(gain).connect(this.master!);
    osc.start(when);
    osc.stop(when + 0.14);
    this.noiseBurst({ dur: 0.08, gain: 0.025, freq: inverted ? 900 : 600, q: 0.6 });
  }

  land(impact: number): void {
    const strength = Math.min(1, Math.max(0.15, impact / 18));
    this.tone({ freq: 110, to: 58, dur: 0.16, gain: 0.16 * strength, type: 'sine' });
    this.noiseBurst({ dur: 0.12, gain: 0.05 * strength, freq: 520, q: 0.5 });
  }

  flip(upward: boolean): void {
    if (upward) {
      this.tone({ freq: 196, to: 784, dur: 0.5, gain: 0.1, type: 'sine' });
      this.tone({ freq: 293.66, to: 1174.66, dur: 0.55, gain: 0.05, type: 'triangle', delay: 0.04 });
    } else {
      this.tone({ freq: 784, to: 196, dur: 0.5, gain: 0.1, type: 'sine' });
      this.tone({ freq: 1174.66, to: 293.66, dur: 0.55, gain: 0.05, type: 'triangle', delay: 0.04 });
    }
    this.noiseBurst({ dur: 0.4, gain: 0.05, freq: upward ? 2400 : 900, q: 1.2 });
  }

  lore(): void {
    this.tone({ freq: 392, dur: 1.1, gain: 0.08, type: 'sine' });
    this.tone({ freq: 587.33, dur: 1.3, gain: 0.05, type: 'sine', delay: 0.12 });
    this.tone({ freq: 783.99, dur: 1.5, gain: 0.03, type: 'sine', delay: 0.24 });
  }

  resonance(): void {
    this.tone({ freq: 880, dur: 1.4, gain: 0.035, type: 'sine' });
    this.tone({ freq: 1318.5, dur: 1.1, gain: 0.02, type: 'sine', delay: 0.08 });
  }

  /** A short, bright air-cut for Resonance Dash. */
  dash(): void {
    this.tone({ freq: 740, to: 320, dur: 0.2, gain: 0.075, type: 'triangle' });
    this.tone({ freq: 1480, to: 640, dur: 0.14, gain: 0.035, type: 'sine', delay: 0.015 });
    this.noiseBurst({ dur: 0.22, gain: 0.075, freq: 2400, q: 0.7, type: 'bandpass' });
  }

  /** Warm, low chime for the hidden discovery in the Threshold vault. */
  discovery(): void {
    const chord = [196.0, 293.66, 392.0, 587.33];
    chord.forEach((f, i) => {
      this.tone({ freq: f, dur: 2.6, gain: 0.075, attack: 0.08, delay: i * 0.11, type: i % 2 ? 'triangle' : 'sine' });
    });
    this.tone({ freq: 1174.66, dur: 1.8, gain: 0.03, attack: 0.05, delay: 0.5, type: 'sine' });
    this.noiseBurst({ dur: 1.4, gain: 0.035, freq: 1500, q: 0.5 });
  }

  portalAwaken(): void {
    const chord = [130.81, 196.0, 261.63, 329.63, 392.0, 523.25];
    chord.forEach((f, i) => {
      this.tone({ freq: f, dur: 3.4, gain: 0.075, attack: 0.9, delay: i * 0.09, type: i % 2 ? 'triangle' : 'sine' });
    });
    for (let i = 0; i < 6; i++) {
      this.tone({ freq: 1046.5 * Math.pow(2, i / 12), dur: 0.9, gain: 0.03, delay: 1.2 + i * 0.14 });
    }
    this.noiseBurst({ dur: 2.2, gain: 0.06, freq: 1200, q: 0.4 });
  }

  complete(): void {
    const chord = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, i) => {
      this.tone({ freq: f, dur: 4.2, gain: 0.07, attack: 0.5, delay: 0.1 + i * 0.07, type: 'sine' });
    });
    this.noiseBurst({ dur: 2.8, gain: 0.07, freq: 900, q: 0.4 });
  }

  respawn(): void {
    this.tone({ freq: 165, to: 82, dur: 0.5, gain: 0.12, type: 'sine' });
    this.noiseBurst({ dur: 0.35, gain: 0.04, freq: 600, q: 0.6 });
  }

  checkpoint(): void {
    this.tone({ freq: 659.25, dur: 0.5, gain: 0.09, type: 'sine' });
    this.tone({ freq: 987.77, dur: 0.7, gain: 0.07, type: 'sine', delay: 0.09 });
    this.tone({ freq: 1318.51, dur: 0.9, gain: 0.04, type: 'triangle', delay: 0.18 });
  }

  /** A deep inharmonic bell with long shimmering partials. */
  bell(): void {
    const base = 174.61;
    const partials: Array<[number, number, number, OscillatorType]> = [
      [1, 0.16, 4.2, 'sine'],
      [2.0, 0.08, 3.2, 'sine'],
      [2.76, 0.06, 2.4, 'sine'],
      [4.07, 0.035, 1.8, 'sine'],
      [5.4, 0.02, 1.2, 'triangle'],
    ];
    for (const [mult, gain, dur, type] of partials) {
      this.tone({ freq: base * mult, dur, gain, attack: 0.008, type });
      this.tone({ freq: base * mult * 1.003, dur: dur * 0.9, gain: gain * 0.5, attack: 0.008, type, delay: 0.012 });
    }
    this.tone({ freq: 70, to: 44, dur: 0.6, gain: 0.2, type: 'sine' });
    this.noiseBurst({ dur: 0.5, gain: 0.05, freq: 2200, q: 0.9 });
  }

  /** Low rumble and grinding as the bridge stones rise. */
  bridgeRumble(): void {
    for (let i = 0; i < 5; i++) {
      const delay = 0.1 + i * 0.22;
      this.tone({ freq: 58 + i * 3, to: 40, dur: 1.5, gain: 0.14, attack: 0.12, type: 'sine', delay });
      this.tone({ freq: 92 + i * 5, to: 66, dur: 1.1, gain: 0.05, attack: 0.08, type: 'triangle', delay });
      this.noiseBurst({ dur: 0.9, gain: 0.06, freq: 240 + i * 30, q: 0.5, type: 'lowpass', delay });
    }
  }

  /** A soft high chime when an echo mote speaks. */
  whisper(): void {
    this.tone({ freq: 987.77, dur: 1.4, gain: 0.05, attack: 0.05, type: 'sine' });
    this.tone({ freq: 1318.51, dur: 1.7, gain: 0.03, attack: 0.06, type: 'sine', delay: 0.13 });
    this.tone({ freq: 1975.53, dur: 1.1, gain: 0.014, attack: 0.08, type: 'sine', delay: 0.26 });
  }

  uiClick(): void {
    this.tone({ freq: 660, dur: 0.08, gain: 0.05, type: 'sine' });
    this.tone({ freq: 990, dur: 0.1, gain: 0.03, type: 'sine', delay: 0.03 });
  }
}
