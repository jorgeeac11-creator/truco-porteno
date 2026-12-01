class TrucoSoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientNodes: {
    source: AudioBufferSourceNode;
    lfo: OscillatorNode;
    masterGain: GainNode;
    clinkTimer: ReturnType<typeof setInterval>;
  } | null = null;

  public enabled = true;
  public ambientEnabled = false;

  private getContext(allowEvenIfSfxOff = false): AudioContext | null {
    if ((!this.enabled && !allowEvenIfSfxOff) || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.35);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  /**
   * Subtle paper brush when lifting or hovering a card in hand.
   */
  public playCardLift() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.045);
    filter.Q.value = 2.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.035, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.055);
  }

  /**
   * Realistic synthesized Spanish playing card sliding through air and slapping onto felt/wood.
   */
  public playCardSlideAndSlap() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Layer 1: Cardstock slide / air whoosh
    const slideSrc = ctx.createBufferSource();
    slideSrc.buffer = this.getNoiseBuffer(ctx);

    const slideFilter = ctx.createBiquadFilter();
    slideFilter.type = 'bandpass';
    slideFilter.frequency.setValueAtTime(2100, now);
    slideFilter.frequency.exponentialRampToValueAtTime(750, now + 0.095);
    slideFilter.Q.value = 1.4;

    const slideGain = ctx.createGain();
    slideGain.gain.setValueAtTime(0.001, now);
    slideGain.gain.linearRampToValueAtTime(0.11, now + 0.025);
    slideGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    slideSrc.connect(slideFilter);
    slideFilter.connect(slideGain);
    slideGain.connect(ctx.destination);
    slideSrc.start(now);
    slideSrc.stop(now + 0.12);

    // Layer 2: Soft felt & wooden table thump
    const landTime = now + 0.055;
    const thumpOsc = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thumpOsc.type = 'triangle';
    thumpOsc.frequency.setValueAtTime(165, landTime);
    thumpOsc.frequency.exponentialRampToValueAtTime(52, landTime + 0.085);

    thumpGain.gain.setValueAtTime(0.001, landTime);
    thumpGain.gain.linearRampToValueAtTime(0.22, landTime + 0.008);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, landTime + 0.095);

    thumpOsc.connect(thumpGain);
    thumpGain.connect(ctx.destination);
    thumpOsc.start(landTime);
    thumpOsc.stop(landTime + 0.1);

    // Layer 3: Crisp paper slap transient
    const slapSrc = ctx.createBufferSource();
    slapSrc.buffer = this.getNoiseBuffer(ctx);

    const slapFilter = ctx.createBiquadFilter();
    slapFilter.type = 'highpass';
    slapFilter.frequency.setValueAtTime(1600, landTime);

    const slapGain = ctx.createGain();
    slapGain.gain.setValueAtTime(0.001, landTime);
    slapGain.gain.linearRampToValueAtTime(0.085, landTime + 0.004);
    slapGain.gain.exponentialRampToValueAtTime(0.001, landTime + 0.028);

    slapSrc.connect(slapFilter);
    slapFilter.connect(slapGain);
    slapGain.connect(ctx.destination);
    slapSrc.start(landTime);
    slapSrc.stop(landTime + 0.035);
  }

  /**
   * Subtle wooden chip / matchstick / coin click when scoring points or unlocking items.
   */
  public playChipTick() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [1380, 2060].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.045);
      gain.gain.setValueAtTime(0.001, now + i * 0.045);
      gain.gain.linearRampToValueAtTime(0.065, now + i * 0.045 + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.1);
    });
  }

  public playCardSnap() {
    this.playCardSlideAndSlap();
  }

  public playCallChime() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.11, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.24);
    });
  }

  public playVictoryFanfare() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.14, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.36);
    });
  }

  /**
   * Optional very low-volume synthesized Buenos Aires café / bodegón ambient soundscape
   * (warm muffled room murmur + occasional soft porcelain cup/spoon clinks).
   */
  public setAmbientEnabled(enable: boolean) {
    this.ambientEnabled = enable;
    if (!enable) {
      this.stopAmbient();
      return;
    }
    this.startAmbient();
  }

  private playSoftCupClink(ctx: AudioContext) {
    if (!this.ambientEnabled) return;
    const now = ctx.currentTime;
    const freqs = [2450 + Math.random() * 450, 3550 + Math.random() * 500];
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      gain.gain.setValueAtTime(0.0001, now + i * 0.06);
      gain.gain.linearRampToValueAtTime(0.0085, now + i * 0.06 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.06 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.16);
    });
  }

  private startAmbient() {
    if (this.ambientNodes) return;
    const ctx = this.getContext(true);
    if (!ctx) return;

    // 4-second looping warm pink/brown noise bed simulating soft distant café room murmur
    const seconds = 4;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.025 * white) / 1.025;
      data[i] = lastOut * 2.4;
    }

    const source = ctx.createBufferSource();
    source.buffer = buf;
    source.loop = true;

    const bandFilter = ctx.createBiquadFilter();
    bandFilter.type = 'bandpass';
    bandFilter.frequency.value = 390;
    bandFilter.Q.value = 0.7;

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.18;
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain);
    lfoGain.connect(bandFilter.frequency);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0005, ctx.currentTime);
    masterGain.gain.linearRampToValueAtTime(0.026, ctx.currentTime + 0.9);

    source.connect(bandFilter);
    bandFilter.connect(masterGain);
    masterGain.connect(ctx.destination);

    source.start();
    lfo.start();

    const clinkTimer = setInterval(() => {
      if (this.ctx && this.ambientEnabled && Math.random() < 0.55) {
        this.playSoftCupClink(this.ctx);
      }
    }, 5200);

    this.ambientNodes = { source, lfo, masterGain, clinkTimer };
  }

  public stopAmbient() {
    if (!this.ambientNodes) return;
    const { source, lfo, masterGain, clinkTimer } = this.ambientNodes;
    clearInterval(clinkTimer);
    try {
      if (this.ctx) {
        const now = this.ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(masterGain.gain.value, now);
        masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.25);
        setTimeout(() => {
          try {
            source.stop();
            lfo.stop();
          } catch {
            // ignore already stopped
          }
        }, 280);
      } else {
        source.stop();
        lfo.stop();
      }
    } catch {
      // ignore
    }
    this.ambientNodes = null;
  }
}

export const soundFx = new TrucoSoundEngine();
