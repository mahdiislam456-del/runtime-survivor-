// =============================================================================
// Runtime Survivor: Sandboxed Algorithmic Gladiator Arena
// Authors: Mahdi Islam Chowdhury (241-115-150) and Syed Arfat Mahi (241-115-140)
// Metropolitan University, Department of Computer Science and Engineering
// File: src/utils/sound.ts
// =============================================================================
// Web Audio API synthesizer for wave ambience and procedural sound effects
type WaveMusicStyle = {
  chords: number[][];
  drone: number;
  intervalMs: number;
  chordDuration: number;
  oscillatorType: OscillatorType;
};

const WAVE_MUSIC_STYLES: Record<number, WaveMusicStyle> = {
  1: {
    chords: [[174.61, 220, 261.63], [146.83, 196, 233.08], [130.81, 174.61, 220]],
    drone: 87.31,
    intervalMs: 4400,
    chordDuration: 6.4,
    oscillatorType: 'sine'
  },
  2: {
    chords: [[110, 164.81, 220], [82.41, 123.47, 164.81], [98, 146.83, 196]],
    drone: 55,
    intervalMs: 5200,
    chordDuration: 7.4,
    oscillatorType: 'sine'
  },
  3: {
    chords: [[196, 246.94, 293.66], [220, 261.63, 329.63], [164.81, 220, 293.66]],
    drone: 98,
    intervalMs: 3600,
    chordDuration: 5.5,
    oscillatorType: 'triangle'
  },
  4: {
    chords: [[146.83, 185, 220], [164.81, 207.65, 246.94], [130.81, 174.61, 220]],
    drone: 73.42,
    intervalMs: 4300,
    chordDuration: 6.2,
    oscillatorType: 'sine'
  },
  5: {
    chords: [[130.81, 164.81, 196], [110, 146.83, 174.61], [98, 130.81, 164.81]],
    drone: 65.41,
    intervalMs: 4700,
    chordDuration: 6.8,
    oscillatorType: 'triangle'
  },
  6: {
    chords: [[55, 82.41, 110], [65.41, 98, 130.81], [49, 73.42, 98]],
    drone: 36.71,
    intervalMs: 5600,
    chordDuration: 8,
    oscillatorType: 'sine'
  }
};

class SoundController {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;
  private isBackgroundMusicEnabled = false;
  private backgroundMusicWave = 1;
  private backgroundMusicBus: GainNode | null = null;
  private backgroundMusicInterval: number | null = null;
  private backgroundMusicStep = 0;
  private backgroundDroneNodes: Array<{ oscillator: OscillatorNode; gain: GainNode }> = [];
  private lastEnemyApproachAt = Number.NEGATIVE_INFINITY;

  private initCtx() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    return this.isMuted;
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public setBackgroundMusicEnabled(enabled: boolean, wave = this.backgroundMusicWave): boolean {
    this.backgroundMusicWave = Math.min(6, Math.max(1, Math.floor(wave)));
    if (enabled === this.isBackgroundMusicEnabled) {
      if (enabled) this.setBackgroundMusicWave(this.backgroundMusicWave);
      return this.isBackgroundMusicEnabled;
    }

    this.isBackgroundMusicEnabled = enabled;
    if (!enabled) {
      if (this.backgroundMusicInterval !== null) {
        window.clearInterval(this.backgroundMusicInterval);
        this.backgroundMusicInterval = null;
      }
      if (this.ctx && this.backgroundMusicBus) {
        const now = this.ctx.currentTime;
        this.backgroundMusicBus.gain.cancelScheduledValues(now);
        this.backgroundMusicBus.gain.setTargetAtTime(0, now, 0.06);
        this.backgroundDroneNodes.forEach(({ oscillator, gain }) => {
          oscillator.onended = () => {
            oscillator.disconnect();
            gain.disconnect();
          };
          oscillator.stop(now + 0.25);
        });
      }
      this.backgroundDroneNodes = [];
      return false;
    }

    try {
      this.initCtx();
      if (!this.ctx) {
        this.isBackgroundMusicEnabled = false;
        return false;
      }

      const now = this.ctx.currentTime;
      if (!this.backgroundMusicBus) {
        this.backgroundMusicBus = this.ctx.createGain();
        this.backgroundMusicBus.gain.value = 0;
        this.backgroundMusicBus.connect(this.ctx.destination);
      }
      this.backgroundMusicBus.gain.cancelScheduledValues(now);
      this.backgroundMusicBus.gain.setTargetAtTime(0.22, now, 0.35);

      const style = WAVE_MUSIC_STYLES[this.backgroundMusicWave];
      [1, 1.5].forEach((multiplier, index) => {
        const oscillator = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        oscillator.type = style.oscillatorType;
        oscillator.frequency.value = style.drone * multiplier;
        gain.gain.value = index === 0 ? 0.065 : 0.035;
        oscillator.connect(gain);
        gain.connect(this.backgroundMusicBus!);
        oscillator.start();
        this.backgroundDroneNodes.push({ oscillator, gain });
      });

      this.backgroundMusicStep = 0;
      this.playBackgroundMusicNote();
      this.backgroundMusicInterval = window.setInterval(
        () => this.playBackgroundMusicNote(),
        style.intervalMs
      );
      return true;
    } catch {
      this.isBackgroundMusicEnabled = false;
      return false;
    }
  }

  public setBackgroundMusicWave(wave: number): void {
    this.backgroundMusicWave = Math.min(6, Math.max(1, Math.floor(wave)));
    if (!this.isBackgroundMusicEnabled || !this.ctx || !this.backgroundMusicBus) return;

    const style = WAVE_MUSIC_STYLES[this.backgroundMusicWave];
    const now = this.ctx.currentTime;
    this.backgroundDroneNodes.forEach(({ oscillator }, index) => {
      oscillator.type = style.oscillatorType;
      oscillator.frequency.setTargetAtTime(style.drone * (index === 0 ? 1 : 1.5), now, 0.3);
    });
    if (this.backgroundMusicInterval !== null) {
      window.clearInterval(this.backgroundMusicInterval);
    }
    this.backgroundMusicStep = 0;
    this.playBackgroundMusicNote();
    this.backgroundMusicInterval = window.setInterval(
      () => this.playBackgroundMusicNote(),
      style.intervalMs
    );
  }

  private playBackgroundMusicNote(): void {
    if (!this.isBackgroundMusicEnabled || !this.ctx || !this.backgroundMusicBus) return;
    const style = WAVE_MUSIC_STYLES[this.backgroundMusicWave];
    const now = this.ctx.currentTime;
    const chord = style.chords[this.backgroundMusicStep % style.chords.length];
    this.backgroundMusicStep += 1;

    chord.forEach((frequency, index) => {
      const oscillator = this.ctx!.createOscillator();
      const envelope = this.ctx!.createGain();
      oscillator.type = style.oscillatorType;
      oscillator.frequency.value = frequency;
      envelope.gain.setValueAtTime(0.001, now);
      envelope.gain.linearRampToValueAtTime(index === 0 ? 0.075 : 0.05, now + 1.2);
      envelope.gain.exponentialRampToValueAtTime(0.001, now + style.chordDuration);
      oscillator.connect(envelope);
      envelope.connect(this.backgroundMusicBus!);
      oscillator.onended = () => {
        oscillator.disconnect();
        envelope.disconnect();
      };
      oscillator.start(now);
      oscillator.stop(now + style.chordDuration);
    });
  }

  public playEnemyApproach(wave: number): void {
    if (this.isMuted) return;
    try {
      this.initCtx();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      if (now - this.lastEnemyApproachAt < 1.4) return;
      this.lastEnemyApproachAt = now;
      const approachTones = [392, 349.23, 440, 369.99, 329.63, 261.63];
      const frequency = approachTones[Math.min(6, Math.max(1, Math.floor(wave))) - 1];
      [frequency, frequency * 1.5].forEach((tone, index) => {
        const oscillator = this.ctx!.createOscillator();
        const envelope = this.ctx!.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(tone * 0.88, now);
        oscillator.frequency.exponentialRampToValueAtTime(tone, now + 0.55);
        envelope.gain.setValueAtTime(0.001, now);
        envelope.gain.exponentialRampToValueAtTime(index === 0 ? 0.045 : 0.018, now + 0.16);
        envelope.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
        oscillator.connect(envelope);
        envelope.connect(this.ctx!.destination);
        oscillator.onended = () => {
          oscillator.disconnect();
          envelope.disconnect();
        };
        oscillator.start(now);
        oscillator.stop(now + 0.9);
      });
    } catch {
      // Audio might fail if user hasn't interacted
    }
  }

  public playLaser() {
    if (this.isMuted) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(110, this.ctx.currentTime + 0.25);

      gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.25);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.25);
    } catch {
      // Audio might fail if user hasn't interacted
    }
  }

  public playEmpExplosion() {
    if (this.isMuted) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(30, this.ctx.currentTime + 0.5);

      gain.gain.setValueAtTime(0.35, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.5);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.5);
    } catch {
      // ignore
    }
  }

  public playSuccessChime() {
    if (this.isMuted) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.12, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.25);
        osc.connect(gain);
        gain.connect(this.ctx!.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.25);
      });
    } catch {
      // ignore
    }
  }

  public playVictoryFanfare() {
    if (this.isMuted) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51].forEach((freq, idx) => {
        const start = now + idx * 0.13;
        const duration = idx < 4 ? 0.22 : 0.38;
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.14, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        osc.connect(gain);
        gain.connect(this.ctx!.destination);
        osc.start(start);
        osc.stop(start + duration);
      });
    } catch {
      // ignore
    }
  }

  public playErrorBuzzer() {
    if (this.isMuted) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(130, this.ctx.currentTime);
      osc.frequency.setValueAtTime(110, this.ctx.currentTime + 0.1);

      gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.3);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.3);
    } catch {
      // ignore
    }
  }

  public playAlarmPulse() {
    if (this.isMuted) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(293.66, this.ctx.currentTime);
      osc.frequency.setValueAtTime(261.63, this.ctx.currentTime + 0.12);

      gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.045, this.ctx.currentTime + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.45);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.45);
    } catch {
      // ignore
    }
  }
}

export const sound = new SoundController();
