/* Puke Spewcum - all sound is synthesized with the Web Audio API.
   Mixed for small phone speakers: little sub bass, strong mids, even levels. */

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

const BASS_PATTERN = [0, null, 0, 7, null, 0, 0, 7, 0, null, 0, 7, null, 0, 12, 7];
const ROOTS = [48, 45, 41, 43];
const LEAD = [
  [72, null, 76, null, 79, null, 76, 74, 72, null, 69, null, 72, 74, 76, null],
  [69, null, 72, null, 76, null, 74, 72, 69, null, 72, null, 76, 79, 76, null],
  [65, null, 69, null, 72, null, 69, 67, 65, null, 69, null, 72, 74, 72, null],
  [67, null, 71, null, 74, null, 76, 74, 71, null, 67, null, 71, 74, 79, null],
];

export class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.comp = null;
    this.noiseBuf = null;
    this.muted = false;
    this._timer = null;
    this._step = 0;
    this._next = 0;
    this._stream = null;
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();

    // master -> rumble filter -> limiter -> out
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 1;

    const rumbleCut = this.ctx.createBiquadFilter();
    rumbleCut.type = "highpass";
    rumbleCut.frequency.value = 70;
    rumbleCut.Q.value = 0.6;

    // soft clip only: levels stay honest, peaks never distort
    this.comp = this.ctx.createWaveShaper();
    const n = 4096;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      const a = Math.abs(x);
      const y = a <= 0.6 ? a : 0.6 + 0.4 * Math.tanh((a - 0.6) / 0.4);
      curve[i] = Math.sign(x) * y;
    }
    this.comp.curve = curve;
    this.comp.oversample = "2x";

    this.master.connect(rumbleCut);
    rumbleCut.connect(this.comp);
    this.comp.connect(this.ctx.destination);

    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = 0.95;
    this.sfxBus.connect(this.master);

    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = 0.42;
    this.musicBus.connect(this.master);

    const len = Math.floor(this.ctx.sampleRate * 1.5);
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  unlock() {
    this.init();
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  }

  setMuted(v) {
    this.muted = v;
    if (this.master) {
      this.master.gain.setTargetAtTime(v ? 0 : 1, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  _tone({ type = "sine", freq = 440, freqEnd = null, dur = 0.2, gain = 0.2, when = 0, dest = null, attack = 0.006 }) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(dest || this.sfxBus);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  _noise({ dur = 0.2, gain = 0.2, type = "bandpass", freq = 900, freqEnd = null, q = 1.1, when = 0, dest = null, attack = 0.008 }) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(Math.max(60, freqEnd), t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(dest || this.sfxBus);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  jump() {
    this._tone({ type: "triangle", freq: 320, freqEnd: 760, dur: 0.18, gain: 0.48 });
    this._tone({ type: "square", freq: 900, freqEnd: 1280, dur: 0.07, gain: 0.08 });
    this._noise({ dur: 0.09, gain: 0.13, freq: 1900, freqEnd: 900 });
  }

  land() {
    this._tone({ type: "sine", freq: 210, freqEnd: 115, dur: 0.12, gain: 0.6 });
    this._noise({ dur: 0.1, gain: 0.55, type: "bandpass", freq: 900, freqEnd: 420, q: 0.9 });
  }

  bellyBounce(power = 1) {
    this._tone({ type: "sine", freq: 200 * power, freqEnd: 78, dur: 0.32, gain: 0.6 });
    this._tone({ type: "triangle", freq: 270, freqEnd: 120, dur: 0.19, gain: 0.8, when: 0.004 });
    this._tone({ type: "square", freq: 420, freqEnd: 170, dur: 0.1, gain: 0.22 });
    this._noise({ dur: 0.24, gain: 1.0, type: "bandpass", freq: 1200, freqEnd: 320, q: 0.9 });
  }

  bellyJump() {
    this._tone({ type: "sine", freq: 220, freqEnd: 430, dur: 0.22, gain: 0.6 });
    this._tone({ type: "triangle", freq: 540, freqEnd: 920, dur: 0.16, gain: 0.5, when: 0.01 });
    this._noise({ dur: 0.18, gain: 0.7, type: "bandpass", freq: 1500, freqEnd: 520, q: 1 });
  }

  vomit() {
    this._noise({ dur: 0.26, gain: 0.8, type: "bandpass", freq: 430, freqEnd: 2100, q: 1.2 });
    this._tone({ type: "sawtooth", freq: 270, freqEnd: 95, dur: 0.22, gain: 0.45 });
    this._tone({ type: "sine", freq: 125, freqEnd: 58, dur: 0.18, gain: 0.36 });
    this._tone({ type: "square", freq: 720, freqEnd: 430, dur: 0.12, gain: 0.1, when: 0.02 });
  }

  splat() {
    this._noise({ dur: 0.12, gain: 0.42, type: "bandpass", freq: 1200, freqEnd: 420, q: 1.6 });
    this._tone({ type: "triangle", freq: 520, freqEnd: 220, dur: 0.1, gain: 0.18 });
  }

  eat() {
    this._noise({ dur: 0.09, gain: 0.42, type: "bandpass", freq: 1400, freqEnd: 480, q: 2 });
    this._tone({ type: "square", freq: 340, freqEnd: 640, dur: 0.09, gain: 0.22 });
    this._tone({ type: "sine", freq: 700, freqEnd: 1050, dur: 0.1, gain: 0.13, when: 0.05 });
  }

  hurt() {
    this._tone({ type: "square", freq: 300, freqEnd: 85, dur: 0.3, gain: 0.35 });
    this._noise({ dur: 0.2, gain: 0.3, freq: 950, freqEnd: 260 });
  }

  enemyHit() {
    this._noise({ dur: 0.1, gain: 0.42, type: "bandpass", freq: 1000, freqEnd: 320, q: 1.3 });
    this._tone({ type: "triangle", freq: 520, freqEnd: 220, dur: 0.1, gain: 0.26 });
  }

  enemyDown() {
    this._tone({ type: "sawtooth", freq: 360, freqEnd: 70, dur: 0.34, gain: 0.27 });
    this._noise({ dur: 0.25, gain: 0.48, type: "bandpass", freq: 1200, freqEnd: 260, q: 0.8 });
  }

  pickup() {
    const notes = [72, 76, 79, 84];
    notes.forEach((n, i) => {
      this._tone({ type: "triangle", freq: mtof(n), dur: 0.16, gain: 0.11, when: i * 0.06 });
    });
  }

  upgradeGet() {
    const notes = [67, 72, 76, 79, 84, 88];
    notes.forEach((n, i) => {
      this._tone({ type: "square", freq: mtof(n), dur: 0.2, gain: 0.05, when: i * 0.07 });
      this._tone({ type: "triangle", freq: mtof(n + 12), dur: 0.18, gain: 0.027, when: i * 0.07 });
    });
    this._noise({ dur: 0.5, gain: 0.036, type: "highpass", freq: 3000 });
  }

  win() {
    const notes = [60, 64, 67, 72, 76, 79, 84];
    notes.forEach((n, i) => {
      this._tone({ type: "triangle", freq: mtof(n), dur: 0.3, gain: 0.15, when: i * 0.11 });
      this._tone({ type: "square", freq: mtof(n + 12), dur: 0.2, gain: 0.04, when: i * 0.11 });
    });
  }

  lose() {
    const notes = [60, 57, 53, 48];
    notes.forEach((n, i) => {
      this._tone({ type: "sawtooth", freq: mtof(n), dur: 0.4, gain: 0.18, when: i * 0.16 });
    });
    this._noise({ dur: 0.7, gain: 0.15, type: "lowpass", freq: 700, freqEnd: 120 });
  }

  startStream() {
    if (this._stream || !this.ctx) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;

    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 780;
    f.Q.value = 0.9;

    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 320;

    const lfo = ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 12;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 300;
    lfo.connect(lfoGain);
    lfoGain.connect(f.frequency);

    const g = ctx.createGain();
    g.gain.value = 0.0001;
    g.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + 0.06);

    src.connect(f);
    f.connect(hp);
    hp.connect(g);
    g.connect(this.sfxBus);
    src.start();
    lfo.start();
    this._stream = { src, lfo, g };
  }

  stopStream() {
    if (!this._stream || !this.ctx) return;
    const { src, lfo, g } = this._stream;
    const t = this.ctx.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    try {
      src.stop(t + 0.1);
      lfo.stop(t + 0.1);
    } catch (err) {
      /* already stopped */
    }
    this._stream = null;
  }

  startMusic() {
    this.init();
    if (!this.ctx || this._timer) return;
    this._step = 0;
    this._next = this.ctx.currentTime + 0.12;
    this._timer = setInterval(() => this._schedule(), 25);
  }

  stopMusic() {
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
  }

  _schedule() {
    if (!this.ctx) return;
    const stepDur = 60 / 142 / 4;
    while (this._next < this.ctx.currentTime + 0.18) {
      this._playStep(this._step, this._next);
      this._step = (this._step + 1) % 64;
      this._next += stepDur;
    }
  }

  _playStep(step, when) {
    const bar = Math.floor(step / 16) % 4;
    const s = step % 16;
    const bus = this.musicBus;
    const root = ROOTS[bar];
    const offset = when - this.ctx.currentTime;

    // bass sits an octave up so phone speakers can actually play it
    const bass = BASS_PATTERN[s];
    if (bass !== null) {
      this._tone({
        type: "square",
        freq: mtof(root + bass),
        dur: 0.16,
        gain: 0.1,
        when: offset,
        dest: bus,
      });
      this._tone({
        type: "triangle",
        freq: mtof(root + bass + 12),
        dur: 0.12,
        gain: 0.05,
        when: offset,
        dest: bus,
      });
    }

    const lead = LEAD[bar][s];
    if (lead !== null) {
      this._tone({
        type: "square",
        freq: mtof(lead),
        dur: 0.14,
        gain: 0.05,
        when: offset,
        dest: bus,
      });
      this._tone({
        type: "triangle",
        freq: mtof(lead + 12),
        dur: 0.1,
        gain: 0.025,
        when: offset,
        dest: bus,
      });
    }

    if (s === 0 || s === 3 || s === 8 || s === 11) {
      this._tone({
        type: "sine",
        freq: 160,
        freqEnd: 62,
        dur: 0.13,
        gain: 0.2,
        when: offset,
        dest: bus,
      });
      this._tone({
        type: "triangle",
        freq: 320,
        freqEnd: 140,
        dur: 0.09,
        gain: 0.06,
        when: offset,
        dest: bus,
      });
    }
    if (s === 4 || s === 12) {
      this._noise({
        dur: 0.11,
        gain: 0.08,
        type: "bandpass",
        freq: 1900,
        q: 0.8,
        when: offset,
        dest: bus,
      });
    }
    if (s % 2 === 0) {
      this._noise({
        dur: 0.035,
        gain: 0.03,
        type: "highpass",
        freq: 6500,
        when: offset,
        dest: bus,
      });
    }
  }
}
