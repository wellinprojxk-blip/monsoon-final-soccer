// audio.js — every sound in the match is synthesised with WebAudio. No files, no samples.

export class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  /** Browsers only allow audio after a gesture; call this from the first key press or click. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  get ready() {
    return !!this.ctx && !this.muted;
  }

  _noise(duration) {
    const ctx = this.ctx;
    const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = 0.86 * last + 0.14 * white;
      data[i] = last * 1.6;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    return src;
  }

  _tone(freq, type, start, duration, gain = 0.2, slideTo = null) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  whistle() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._tone(2350, 'sine', t, 0.5, 0.16);
    this._tone(2360, 'square', t, 0.5, 0.03);
  }

  whistleShort() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._tone(2200, 'sine', t, 0.18, 0.13);
  }

  longWhistle() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._tone(2300, 'sine', t, 0.42, 0.16);
    this._tone(2300, 'sine', t + 0.5, 0.42, 0.16);
    this._tone(2300, 'sine', t + 1.0, 0.6, 0.16);
  }

  kick() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const src = this._noise(0.12);
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    g.gain.setValueAtTime(0.45, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t);
    this._tone(120, 'sine', t, 0.1, 0.25, 60);
  }

  touch() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._tone(210, 'triangle', t, 0.06, 0.08, 140);
  }

  catchBall() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const src = this._noise(0.1);
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1500;
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  tackle() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const src = this._noise(0.18);
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1200, t);
    f.frequency.exponentialRampToValueAtTime(300, t + 0.18);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  slide() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const src = this._noise(0.4);
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(700, t);
    f.frequency.exponentialRampToValueAtTime(1800, t + 0.4);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  post() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this._tone(880, 'triangle', t, 0.28, 0.16, 420);
    this._tone(1320, 'sine', t, 0.22, 0.08, 700);
  }

  /** A rising wall of crowd noise, with a few scattered "oohs". */
  cheer() {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = this._noise(2.6);
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(700, t);
    f.frequency.linearRampToValueAtTime(1200, t + 1.0);
    f.Q.value = 0.6;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.5, t + 0.25);
    g.gain.linearRampToValueAtTime(0.3, t + 1.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.5);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t);
    // Horns from the stands.
    this._tone(392, 'sawtooth', t + 0.1, 0.5, 0.05);
    this._tone(523, 'sawtooth', t + 0.35, 0.6, 0.05);
    this._tone(659, 'sawtooth', t + 0.7, 0.7, 0.04);
  }

  goal() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    // Rising shout from the crowd.
    const src = this._noise(1.6);
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(400, t);
    f.frequency.linearRampToValueAtTime(1600, t + 0.4);
    f.Q.value = 0.9;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.55, t + 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t);
    this._tone(196, 'sawtooth', t + 0.05, 1.2, 0.06, 294);
  }
}
