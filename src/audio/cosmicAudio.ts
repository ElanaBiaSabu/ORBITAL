// Original procedural Web Audio API sound engine for ORBITAL.
// NOTE: Sound does not travel through the vacuum of space. This soundscape is an
// artistic cinematic interpretation synthesized locally in the browser—zero external
// or copyrighted audio files. OFF by default and never autoplays without interaction.

class CosmicAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private isEnabled = false;
  private isMuted = false;
  private volume = 0.42;
  private pulseTimer: number | null = null;
  private activeNodes: AudioNode[] = [];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.85;
      this.ambientGain.connect(this.masterGain);

      this.buildAmbientBed();
    }
    return this.ctx;
  }

  private buildAmbientBed() {
    if (!this.ctx || !this.ambientGain) return;
    const ctx = this.ctx;

    // Warm low-pass filter slowly breathed by an LFO
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 180;
    droneFilter.Q.value = 1.4;
    droneFilter.connect(this.ambientGain);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.045; // ~22s organic breath cycle
    lfoGain.gain.value = 75;
    lfo.connect(lfoGain);
    lfoGain.connect(droneFilter.frequency);
    lfo.start();

    // Deep harmonic chord drone (C2, G2, D3, subtle shimmer A3)
    const freqs = [
      { f: 48.99, type: 'sine' as OscillatorType, g: 0.24 }, // G1 sub
      { f: 65.41, type: 'triangle' as OscillatorType, g: 0.14 }, // C2
      { f: 98.0, type: 'sine' as OscillatorType, g: 0.11 }, // G2
      { f: 146.83, type: 'sine' as OscillatorType, g: 0.045 }, // D3
      { f: 147.2, type: 'sine' as OscillatorType, g: 0.032 }, // gentle detune beat
    ];

    for (const item of freqs) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = item.type;
      osc.frequency.value = item.f;
      gain.gain.value = item.g;
      osc.connect(gain);
      gain.connect(droneFilter);
      osc.start();
      this.activeNodes.push(osc, gain);
    }

    // Soft filtered cosmic wind noise buffer (brown/pink texture)
    const sampleRate = ctx.sampleRate;
    const bufferLen = sampleRate * 4;
    const noiseBuffer = ctx.createBuffer(1, bufferLen, sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferLen; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 3.0;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    noiseSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 0.7;

    const windLfo = ctx.createOscillator();
    const windLfoGain = ctx.createGain();
    windLfo.type = 'sine';
    windLfo.frequency.value = 0.032;
    windLfoGain.gain.value = 180;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windLfo.start();

    const windGain = ctx.createGain();
    windGain.gain.value = 0.095;

    noiseSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.ambientGain);
    noiseSrc.start();

    this.activeNodes.push(droneFilter, lfo, lfoGain, noiseSrc, windFilter, windLfo, windLfoGain, windGain);
  }

  private scheduleCosmicPulses() {
    if (this.pulseTimer !== null) {
      window.clearTimeout(this.pulseTimer);
      this.pulseTimer = null;
    }
    if (!this.isEnabled) return;

    const delayMs = 7500 + Math.random() * 8500;
    this.pulseTimer = window.setTimeout(() => {
      if (this.isEnabled && !this.isMuted) {
        this.playAtmosphericPulse();
      }
      this.scheduleCosmicPulses();
    }, delayMs);
  }

  private playAtmosphericPulse() {
    if (!this.ctx || !this.ambientGain || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes = [196.0, 220.0, 261.63, 293.66, 329.63, 392.0];
    const freq = notes[Math.floor(Math.random() * notes.length)];

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.992, now + 4.8);

    filter.type = 'lowpass';
    filter.frequency.value = 680;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.042, now + 1.4);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 5.2);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 5.4);
  }

  public async setEnabled(enabled: boolean): Promise<boolean> {
    this.isEnabled = enabled;
    if (!enabled) {
      if (this.pulseTimer !== null) {
        window.clearTimeout(this.pulseTimer);
        this.pulseTimer = null;
      }
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.25);
      }
      return false;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    this.applyGain();
    this.playTransitionImpact(0.45);
    this.scheduleCosmicPulses();
    return true;
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    this.applyGain();
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    this.applyGain();
  }

  private applyGain() {
    if (!this.ctx || !this.masterGain) return;
    const target = this.isEnabled && !this.isMuted ? this.volume * 0.65 : 0.0001;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, 0.22);
  }

  // Gentle spacecraft-style muted UI tick on hover
  public playHoverTick() {
    if (!this.isEnabled || this.isMuted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.045);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.025, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  // Soft harmonic chime when selecting a planet or deep-space object
  public playSelectTone() {
    if (!this.isEnabled || this.isMuted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const freqs = [293.66, 440.0];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.055);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.065, now + idx * 0.055 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.055 + 1.1);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 1.2);
    });
  }

  // Deep restrained sub-bass cinematic swell when entering a new environment/section
  public playTransitionImpact(strength = 0.7) {
    if (!this.isEnabled || this.isMuted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(86, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 1.6);

    filter.type = 'lowpass';
    filter.frequency.value = 190;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.18 * strength, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 2.0);
  }

  public dispose() {
    if (this.pulseTimer !== null) {
      window.clearTimeout(this.pulseTimer);
      this.pulseTimer = null;
    }
    this.activeNodes.forEach((n) => {
      try {
        n.disconnect();
      } catch {
        // ignore already disconnected nodes
      }
    });
    this.activeNodes = [];
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const cosmicAudio = new CosmicAudioEngine();
