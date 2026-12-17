// Procedural Web Audio API soundscape & combat SFX for Ashen Hollow (zero external assets).
const MUTE_KEY = 'ashen-hollow-muted-v1';

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
    this.rainGain = null;
    this.fireGain = null;
    this.muted = this._loadMuted();
    this.crackleAcc = 0;
  }

  _loadMuted() {
    try {
      return localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      return false;
    }
  }

  isMuted() {
    return this.muted;
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {}
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.72;
      this.master.connect(this.ctx.destination);

      // Shared 2-second filtered pink-ish noise buffer
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        data[i] = (b0 + b1 + b2 + w * 0.18) * 1.4;
      }
      this.noiseBuf = buf;

      // Continuous rain / misty wind bed
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = buf;
      rainSrc.loop = true;
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1150;
      rainFilter.Q.value = 0.45;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0.0001;
      rainSrc.connect(rainFilter).connect(this.rainGain).connect(this.master);
      rainSrc.start();

      // Continuous warm campfire rumble
      const fireSrc = this.ctx.createBufferSource();
      fireSrc.buffer = buf;
      fireSrc.loop = true;
      const fireFilter = this.ctx.createBiquadFilter();
      fireFilter.type = 'lowpass';
      fireFilter.frequency.value = 260;
      this.fireGain = this.ctx.createGain();
      this.fireGain.gain.value = 0.0001;
      fireSrc.connect(fireFilter).connect(this.fireGain).connect(this.master);
      fireSrc.start();

      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch {
      this.ctx = null;
    }
  }

  updateAmbience(dt, rainLevel, fireProximity) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const targetRain = Math.max(0.0001, 0.012 + rainLevel * 0.055);
    const targetFire = Math.max(0.0001, fireProximity * 0.075);
    this.rainGain.gain.setTargetAtTime(targetRain, now, 0.25);
    this.fireGain.gain.setTargetAtTime(targetFire, now, 0.2);

    if (fireProximity > 0.15 && !this.muted) {
      this.crackleAcc -= dt;
      if (this.crackleAcc <= 0) {
        this.crackleAcc = 0.14 + Math.random() * 0.45;
        this._noiseBurst(0.025 + Math.random() * 0.025, 2200 + Math.random() * 2400, 3.2, 0.022 * fireProximity);
      }
    }
  }

  _osc(type, fStart, fEnd, dur, vol, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, fStart), t);
    if (fEnd !== fStart) o.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.014, dur * 0.22));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  _noiseBurst(dur, freq, q, vol, freqEnd = freq, delay = 0) {
    if (!this.ctx || !this.noiseBuf || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(freq, t);
    if (freqEnd !== freq) flt.frequency.exponentialRampToValueAtTime(Math.max(60, freqEnd), t + dur);
    flt.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.015, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt).connect(g).connect(this.master);
    src.start(t, Math.random() * 1.1, dur + 0.03);
  }

  swing(heavy = false, combo = 0) {
    if (heavy) {
      this._noiseBurst(0.28, 520, 1.0, 0.22, 160);
      this._osc('triangle', 150, 62, 0.24, 0.08);
    } else {
      const pitch = 780 + combo * 110;
      this._noiseBurst(0.15, pitch, 1.3, 0.14, 240);
      this._osc('triangle', 220 + combo * 28, 95, 0.12, 0.045);
    }
  }

  hit(heavy = false, armored = false) {
    this._noiseBurst(heavy ? 0.20 : 0.12, armored ? 1750 : 620, armored ? 2.6 : 0.9, heavy ? 0.24 : 0.16, 180);
    this._osc('sawtooth', heavy ? 125 : 165, 42, heavy ? 0.22 : 0.13, heavy ? 0.11 : 0.075);
    if (armored) {
      this._osc('triangle', 1420, 980, 0.14, 0.045);
    }
  }

  block() {
    this._noiseBurst(0.11, 1400, 2.2, 0.18, 420);
    this._osc('triangle', 420, 190, 0.15, 0.085);
    this._osc('square', 890, 620, 0.09, 0.025);
  }

  parry() {
    // Crisp resonant steel clang
    this._noiseBurst(0.14, 2600, 3.0, 0.20, 900);
    this._osc('sine', 1046, 988, 0.42, 0.11);
    this._osc('triangle', 1568, 1490, 0.34, 0.085, 0.01);
    this._osc('sine', 2349, 2120, 0.28, 0.055, 0.015);
    this._osc('triangle', 180, 75, 0.22, 0.10);
  }

  hurt() {
    this._noiseBurst(0.16, 380, 0.8, 0.22, 110);
    this._osc('sawtooth', 145, 52, 0.22, 0.12);
  }

  roll(stone = false, wet = false) {
    // 1. Crisp cloth & air whoosh on takeoff
    this._noiseBurst(0.22, 620, 0.85, 0.14, 210, 0);
    this._osc('sine', 135, 62, 0.16, 0.045, 0);
    // 2. Subtle armored plate & leather rustle mid-roll
    this._osc('triangle', 1180, 920, 0.075, 0.018, 0.10);
    this._osc('sine', 1640, 1380, 0.065, 0.014, 0.26);
    // 3. Muffled shoulder-ground scuff / wet splash delayed into roll contact
    this._noiseBurst(0.18, wet ? 1150 : stone ? 720 : 320, wet ? 0.7 : 1.15, wet ? 0.12 : 0.11, wet ? 460 : 140, 0.13);
    this._osc('sine', 105, 44, 0.15, 0.055, 0.13);
  }

  step(stone = false) {
    this._noiseBurst(0.055, stone ? 950 : 380, stone ? 2.4 : 1.0, stone ? 0.04 : 0.032, stone ? 420 : 180);
  }

  spellCast() {
    this._osc('sine', 330, 660, 0.28, 0.08);
    this._osc('triangle', 495, 990, 0.24, 0.055, 0.03);
    this._noiseBurst(0.22, 1800, 2.2, 0.10, 3200);
  }

  spellBurst() {
    this._osc('sine', 520, 120, 0.34, 0.11);
    this._osc('triangle', 780, 220, 0.28, 0.07);
    this._noiseBurst(0.28, 1200, 1.1, 0.20, 240);
  }

  heal() {
    this._osc('sine', 392, 523, 0.32, 0.075);
    this._osc('sine', 523, 659, 0.38, 0.065, 0.08);
    this._osc('triangle', 784, 1046, 0.34, 0.04, 0.15);
  }

  howl() {
    this._osc('sawtooth', 165, 290, 0.45, 0.07);
    this._osc('sawtooth', 290, 130, 0.72, 0.075, 0.42);
    this._osc('triangle', 85, 58, 0.95, 0.09, 0.05);
    this._noiseBurst(0.85, 420, 1.6, 0.12, 220, 0.1);
  }

  slam() {
    this._osc('sine', 110, 34, 0.42, 0.16);
    this._noiseBurst(0.36, 260, 0.7, 0.26, 75);
  }

  telegraph() {
    this._osc('triangle', 260, 195, 0.18, 0.04);
  }

  relic() {
    const notes = [392, 494, 587, 784];
    notes.forEach((n, i) => this._osc('sine', n, n * 1.005, 0.45, 0.065, i * 0.08));
  }

  levelUp() {
    const notes = [293.66, 369.99, 440, 587.33];
    notes.forEach((n, i) => this._osc('triangle', n, n, 0.55, 0.07, i * 0.09));
  }

  bell(grand = false) {
    // Deep somber valley bell ("The Silent Bell")
    const base = grand ? 146.83 : 196;
    const partials = [1, 2.0, 2.4, 3.0, 4.18];
    const dur = grand ? 2.8 : 1.7;
    partials.forEach((p, i) => {
      this._osc('sine', base * p, base * p * 0.996, dur / (1 + i * 0.32), (grand ? 0.09 : 0.065) / (i + 1), i * 0.008);
    });
    if (grand) {
      this._osc('sine', base * 0.5, base * 0.498, 3.2, 0.08);
    }
  }

  death() {
    this._osc('sawtooth', 110, 55, 1.5, 0.085);
    this._osc('sine', 82.4, 41.2, 1.9, 0.11, 0.1);
    this.bell(false);
  }

  ui() {
    this._osc('triangle', 520, 420, 0.06, 0.035);
  }
}
