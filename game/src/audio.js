// Synthesised sound: granite clicks, broom swishes and the low rumble of a
// stone on pebbled ice. No audio files — everything is WebAudio oscillators
// and filtered noise, created lazily on the first user gesture.

export class RinkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.slideGain = null;
  }

  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    this.ctx = new AudioContext();
    // Looping filtered noise = the stone's rumble; gain follows its speed.
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    this.slideGain = this.ctx.createGain();
    this.slideGain.gain.value = 0;
    source.connect(filter).connect(this.slideGain).connect(this.ctx.destination);
    source.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) this.setSlideLevel(0);
  }

  /** Rumble loudness from the fastest moving stone (0..1). */
  setSlideLevel(level) {
    if (!this.ctx || !this.slideGain) return;
    const target = this.muted ? 0 : Math.min(0.16, level * 0.16);
    this.slideGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  /** Granite on granite: a short bright click, louder for harder hits. */
  click(strength) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(2100 + Math.min(900, strength * 2), t);
    osc.frequency.exponentialRampToValueAtTime(900, t + 0.07);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.5, 0.08 + strength / 700), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  /** One broom stroke: a band of noise swept up in pitch. */
  swish() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(2400, t + 0.16);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.12, t + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    source.connect(filter).connect(gain).connect(this.ctx.destination);
    source.start(t);
    source.stop(t + 0.22);
  }

  /** Two soft notes when an end is scored; a low one for a blank. */
  chime(points) {
    if (!this.ctx || this.muted) return;
    const notes = points > 0 ? [523.25, 659.25, 783.99] : [329.63];
    notes.forEach((freq, i) => {
      const t = this.ctx.currentTime + i * 0.13;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.75);
    });
  }
}
