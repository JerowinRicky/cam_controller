import { useGameStore } from '../stores/useGameStore';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private started = false;

  public start(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      // Engine synthesizer
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;

      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.value = 27.5;

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 220;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOsc.connect(this.engineFilter);
      this.engineSubOsc.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);

      this.engineOsc.start();
      this.engineSubOsc.start();

      // Environmental rain/wind noise buffer
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      const whiteNoise = this.ctx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;
      whiteNoise.loop = true;

      this.rainFilter = this.ctx.createBiquadFilter();
      this.rainFilter.type = 'bandpass';
      this.rainFilter.frequency.value = 950;
      this.rainFilter.Q.value = 0.7;

      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;

      whiteNoise.connect(this.rainFilter);
      this.rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.ctx.destination);
      whiteNoise.start();

      this.started = true;
    } catch {
      // AudioContext blocked until user gesture
    }
  }

  public update(rpm: number, speedKmh: number, isDriving: boolean): void {
    if (!this.started || !this.ctx || !this.engineOsc || !this.engineSubOsc || !this.engineGain || !this.engineFilter || !this.rainGain) {
      return;
    }

    const { audio, weather, screen } = useGameStore.getState();
    const active = screen === 'gameplay' && !audio.muted;
    const now = this.ctx.currentTime;

    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.rainGain.gain.setTargetAtTime(0, now, 0.1);
      return;
    }

    if (isDriving) {
      const baseFreq = 38 + (rpm / 7000) * 140;
      this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
      this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);
      this.engineFilter.frequency.setTargetAtTime(160 + (rpm / 7000) * 750, now, 0.06);
      const vol = audio.masterVolume * audio.engineVolume * (0.04 + (rpm / 7000) * 0.07);
      this.engineGain.gain.setTargetAtTime(vol, now, 0.06);
    } else {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
    }

    const envVol =
      audio.masterVolume *
      audio.environmentVolume *
      (weather === 'rain' ? 0.08 : 0.012 + Math.min(0.03, (speedKmh / 200) * 0.03));
    this.rainGain.gain.setTargetAtTime(envVol, now, 0.2);
  }

  public playCollision(intensity: number): void {
    if (!this.started || !this.ctx) return;
    const { audio } = useGameStore.getState();
    if (audio.muted) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.22);

    const peak = Math.min(0.35, intensity * 0.3) * audio.masterVolume;
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }
}

export const soundEngine = new SoundEngine();
