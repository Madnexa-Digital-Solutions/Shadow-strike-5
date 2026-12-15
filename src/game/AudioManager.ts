import { AudioSettings } from './settings';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private settings: AudioSettings = {
    masterVolume: 0.78,
    musicVolume: 0.36,
    sfxVolume: 0.88,
    muted: false,
  };

  private musicTimer: number | null = null;
  private musicStep = 0;
  private lastPlayedAt = new Map<string, number>();

  public applySettings(settings: AudioSettings): void {
    this.settings = { ...settings };
    this.syncGains();
  }

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public isMuted(): boolean {
    return this.settings.muted;
  }

  public setMuted(muted: boolean): void {
    this.settings.muted = muted;
    this.syncGains();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.settings.muted);
    return this.settings.muted;
  }

  private syncGains(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const masterTarget = this.settings.muted ? 0 : this.settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(masterTarget, now, 0.025);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume, now, 0.025);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume * 0.32, now, 0.04);
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.syncGains();
      this.startAmbientMusicLoop();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private canPlay(key: string, minIntervalMs: number): boolean {
    if (this.settings.muted || this.settings.masterVolume <= 0.005 || this.settings.sfxVolume <= 0.005) {
      return false;
    }
    const now = performance.now();
    const prev = this.lastPlayedAt.get(key) ?? -1000;
    if (now - prev < minIntervalMs) return false;
    this.lastPlayedAt.set(key, now);
    return true;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 1.2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /**
   * Subtle procedural Japanese Hirajoshi pentatonic koto & moonlit temple pulse.
   */
  private startAmbientMusicLoop(): void {
    if (this.musicTimer !== null) return;
    const scale = [146.83, 164.81, 220.0, 233.08, 293.66, 329.63, 440.0]; // D Hirajoshi
    const pattern = [0, 2, 4, 2, 3, 2, 1, 0, 4, 5, 6, 4, 2, 3, 2, 0];

    const scheduleNote = () => {
      if (!this.ctx || !this.musicGain) return;
      if (!this.settings.muted && this.settings.musicVolume > 0.01 && this.ctx.state === 'running') {
        const now = this.ctx.currentTime;
        const idx = pattern[this.musicStep % pattern.length];
        const freq = scale[idx];

        // Plucked koto-like triangle + filtered harmonic overtone
        const osc = this.ctx.createOscillator();
        const over = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        over.type = 'sine';
        over.frequency.setValueAtTime(freq * 2, now);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1600, now);
        filter.frequency.exponentialRampToValueAtTime(340, now + 1.35);

        gain.gain.setValueAtTime(0.0008, now);
        gain.gain.linearRampToValueAtTime(0.24, now + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.65);

        const overGain = this.ctx.createGain();
        overGain.gain.value = 0.22;

        osc.connect(filter);
        over.connect(overGain);
        overGain.connect(filter);
        filter.connect(gain);
        gain.connect(this.musicGain);

        osc.start(now);
        over.start(now);
        osc.stop(now + 1.7);
        over.stop(now + 1.7);

        // Deep distant temple bass resonance every 4 notes
        if (this.musicStep % 4 === 0) {
          const bass = this.ctx.createOscillator();
          const bGain = this.ctx.createGain();
          bass.type = 'sine';
          bass.frequency.setValueAtTime(73.42, now);
          bGain.gain.setValueAtTime(0.001, now);
          bGain.gain.linearRampToValueAtTime(0.18, now + 0.12);
          bGain.gain.exponentialRampToValueAtTime(0.001, now + 2.4);
          bass.connect(bGain);
          bGain.connect(this.musicGain);
          bass.start(now);
          bass.stop(now + 2.5);
        }

        this.musicStep++;
      }

      const nextDelay = this.musicStep % 4 === 0 ? 1550 : 980;
      this.musicTimer = window.setTimeout(scheduleNote, nextDelay);
    };

    this.musicTimer = window.setTimeout(scheduleNote, 900);
  }

  public playSlash(heavy = false): void {
    if (!this.canPlay('slash', 85)) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = heavy ? 2.2 : 3.1;
    filter.frequency.setValueAtTime(heavy ? 1550 : 2050, now);
    filter.frequency.exponentialRampToValueAtTime(heavy ? 240 : 410, now + (heavy ? 0.24 : 0.15));

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(heavy ? 0.44 : 0.28, now + 0.028);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.26 : 0.17));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.3);

    if (heavy) {
      const osc = this.ctx.createOscillator();
      const oGain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(790, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.24);
      oGain.gain.setValueAtTime(0.15, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(oGain);
      oGain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.27);
    }
  }

  public playHit(heavy = false): void {
    if (!this.canPlay('hit', 75)) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(heavy ? 182 : 148, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + (heavy ? 0.23 : 0.14));

    const oGain = this.ctx.createGain();
    oGain.gain.setValueAtTime(heavy ? 0.68 : 0.46, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.25 : 0.16));

    osc.connect(oGain);
    oGain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.27);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = heavy ? 860 : 1200;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(heavy ? 0.4 : 0.26, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    noise.connect(hp);
    hp.connect(nGain);
    nGain.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + 0.11);
  }

  public playComboChime(comboCount: number): void {
    if (!this.canPlay('combo', 110)) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const freq = comboCount >= 3 ? 880 : 659.25;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.16);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playFinisherImpact(): void {
    if (!this.canPlay('finisher', 180)) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;

    this.playHit(true);
    const now = this.ctx.currentTime;
    const freqs = [587.33, 880, 1174.66];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.025);
      gain.gain.setValueAtTime(0.14, now + idx * 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + idx * 0.025);
      osc.stop(now + 0.48);
    });
  }

  public playBlockClang(): void {
    if (!this.canPlay('block', 85)) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const partials = [980, 1480, 2310, 3420];
    partials.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(freq + (Math.random() - 0.5) * 40, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.94, now + 0.24);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.14 / (i + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22 - i * 0.03);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.25);
    });
  }

  public playDodge(): void {
    if (!this.canPlay('dodge', 140)) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(520, now);
    lp.frequency.exponentialRampToValueAtTime(1240, now + 0.14);
    lp.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    src.connect(lp);
    lp.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.22);
  }

  public playTaikoGong(isKO = false): void {
    if (!this.canPlay('taiko', 220)) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const baseFreq = isKO ? 72 : 96;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * 1.45, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.78, now + 0.9);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.62, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isKO ? 1.15 : 0.72));

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 1.2);

    const rim = this.ctx.createOscillator();
    rim.type = 'triangle';
    rim.frequency.setValueAtTime(isKO ? 260 : 340, now);
    rim.frequency.exponentialRampToValueAtTime(isKO ? 190 : 280, now + 0.65);
    const rGain = this.ctx.createGain();
    rGain.gain.setValueAtTime(0.15, now);
    rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    rim.connect(rGain);
    rGain.connect(this.sfxGain);
    rim.start(now);
    rim.stop(now + 0.7);
  }

  public playMatchResult(victory: boolean): void {
    if (!this.canPlay('result', 350)) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    const notes = victory ? [293.66, 329.63, 440, 587.33] : [329.63, 293.66, 220, 146.83];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + i * 0.14;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.78);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.8);
    });
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.sfxGain = null;
      this.musicGain = null;
    }
  }
}
