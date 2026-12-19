// Tiny WebAudio synth: engine hum tied to throttle, ring chime, landing thud.
// Everything is generated, so the game ships no sound files.

export class EngineAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  start() {
    if (this.ctx || !this.enabled) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = 0.16;
      this.master.connect(ctx.destination);
      // Two detuned saws through a lowpass make a passable radial-engine putter.
      this.filter = ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 420;
      this.filter.connect(this.master);
      this.oscA = ctx.createOscillator();
      this.oscB = ctx.createOscillator();
      this.oscA.type = 'sawtooth';
      this.oscB.type = 'square';
      this.oscGain = ctx.createGain();
      this.oscGain.gain.value = 0.5;
      this.oscA.connect(this.oscGain);
      this.oscB.connect(this.oscGain);
      this.oscGain.connect(this.filter);
      this.oscA.start();
      this.oscB.start();
      // Wind: filtered noise that grows with airspeed.
      const len = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.wind = ctx.createBufferSource();
      this.wind.buffer = buffer;
      this.wind.loop = true;
      this.windFilter = ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 900;
      this.windGain = ctx.createGain();
      this.windGain.gain.value = 0;
      this.wind.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.master);
      this.wind.start();
    } catch {
      this.enabled = false;
    }
  }

  update(throttle, speed, running) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = running ? 46 + throttle * 74 : 0;
    this.oscA.frequency.setTargetAtTime(rpm, t, 0.08);
    this.oscB.frequency.setTargetAtTime(rpm * 0.5 + 2, t, 0.08);
    this.filter.frequency.setTargetAtTime(300 + throttle * 700, t, 0.1);
    this.oscGain.gain.setTargetAtTime(running ? 0.34 + throttle * 0.3 : 0, t, 0.1);
    this.windGain.gain.setTargetAtTime(Math.min(0.22, speed / 900), t, 0.15);
  }

  blip(freq, dur = 0.18, type = 'sine', gain = 0.5) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  ring() { this.blip(880, 0.22); setTimeout(() => this.blip(1318, 0.3), 90); }
  warn() { this.blip(220, 0.16, 'square', 0.25); }
  thud() { this.blip(64, 0.4, 'sine', 0.9); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, 0.4), i * 130)); }
}
