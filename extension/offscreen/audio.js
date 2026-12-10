// Canvas Flow: ambient sound for the focus timer, played from an offscreen
// document so it keeps going while you move between Canvas pages and tabs.
// The service worker opens this page on demand and forwards play / pause /
// volume / chime messages to it.
'use strict';

// Per-sound trims so every sound plays at about the same loudness at the same
// volume setting (measured offline; see canvas-flow-tests/loud.js).
const TRIM = { rain: 1, storm: 0.95, ocean: 0.9, stream: 1.2, forest: 1.3, fire: 1, cafe: 1.0, lofi: 1.0, night: 2, fan: 0.95, white: 1.3, pink: 0.85, brown: 0.9 };

class AmbientAudioEngine {
  constructor() {
    this.ctx = null; this.gain = null; this.trackGain = null;
    this.nodes = []; this.fading = []; this.timers = [];
    this.pauseTimer = null; this.playGen = 0;
    this.isPlaying = false; this.kind = null; this.trim = 1;
  }

  init(ctx) {
    this.ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    this.gain = this.ctx.createGain();
    this.gain.gain.value = 1;
    this.gain.connect(this.ctx.destination);
  }

  noise(color, seconds = 4) {
    const len = this.ctx.sampleRate * seconds;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0, b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (color === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      else if (color === 'pink') {
        b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11;
      } else d[i] = w * 0.5;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    return src;
  }

  chain(...nodes) {
    const dest = this.trackGain || this.gain;
    const mapped = nodes.map((n) => (n === this.gain ? dest : n));
    for (let i = 0; i < mapped.length - 1; i++) mapped[i].connect(mapped[i + 1]);
    this.nodes.push(...mapped.filter((n) => n !== this.gain && n !== this.trackGain));
    return mapped[0];
  }

  filter(type, freq, q = 0.7) {
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    return f;
  }

  // A looping buffer drawn by a function: (data, sampleRate) => void.
  drawn(seconds, draw) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    draw(buf.getChannelData(0), this.ctx.sampleRate);
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    return src;
  }

  level(v) { const g = this.ctx.createGain(); g.gain.value = v; return g; }

  // A slow wobble on an AudioParam (frequency or gain).
  wobble(param, rate, depth) {
    const lfo = this.ctx.createOscillator();
    const d = this.ctx.createGain();
    lfo.frequency.value = rate; d.gain.value = depth;
    lfo.connect(d).connect(param);
    lfo.start();
    this.nodes.push(lfo, d);
  }

  rain(amount = 1) {
    this.chain(this.noise('brown'), this.filter('lowpass', 800), this.level(0.8 * amount), this.gain);
    this.chain(this.noise('pink'), this.filter('highpass', 1200), this.filter('lowpass', 6000), this.level(0.35 * amount), this.gain);
  }

  // Thunder: a low rumble every 15 to 35 seconds.
  thunder() {
    const gen = this.playGen;
    const roll = () => {
      if (!this.isPlaying || this.kind !== 'storm' || gen !== this.playGen || !this.trackGain) return;
      const t = this.ctx.currentTime;
      const src = this.noise('brown', 7); src.loop = false;
      const lp = this.filter('lowpass', 160);
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(0.9 + Math.random() * 0.6, t + 0.25 + Math.random() * 0.5);
      env.gain.exponentialRampToValueAtTime(0.001, t + 5 + Math.random() * 2);
      src.connect(lp).connect(env).connect(this.trackGain);
      this.nodes.push(src, lp, env);
      src.onended = () => {
        try { src.disconnect(); lp.disconnect(); env.disconnect(); } catch {}
        this.nodes = this.nodes.filter((n) => n !== src && n !== lp && n !== env);
      };
      src.start(t); src.stop(t + 7);
      this.later(roll, 15000 + Math.random() * 20000);
    };
    this.later(roll, 4000 + Math.random() * 6000);
  }

  later(fn, ms) { this.timers.push(setTimeout(fn, ms)); }

  play(kind, volume) {
    if (!this.ctx) this.init();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const targetKind = TRIM[kind] ? kind : 'rain';
    // Already playing this exact track: only adjust volume, never double-start.
    if (this.isPlaying && this.kind === targetKind && this.trackGain && this.nodes.length) {
      this.setVolume(volume);
      return;
    }
    this.stopSources();
    const now = this.ctx.currentTime;
    this.kind = targetKind;
    this.isPlaying = true;
    this.trackGain = this.ctx.createGain();
    this.trackGain.gain.setValueAtTime(0, now);
    this.trackGain.connect(this.gain);
    switch (targetKind) {
      case 'white':
        this.chain(this.noise('white'), this.filter('lowpass', 9000), this.level(0.3), this.gain); break;
      case 'pink':
        this.chain(this.noise('pink'), this.level(1.1), this.gain); break;
      case 'brown':
        this.chain(this.noise('brown'), this.filter('lowpass', 500), this.gain); break;
      case 'fan': {
        this.chain(this.noise('brown'), this.filter('lowpass', 700), this.level(0.9), this.gain);
        this.chain(this.noise('pink'), this.filter('bandpass', 260, 1.2), this.level(0.5), this.gain);
        break;
      }
      case 'forest': {
        // Wind: pink noise through a slowly sweeping band-pass.
        const bp = this.filter('bandpass', 500, 0.9);
        this.wobble(bp.frequency, 0.07, 300);
        this.chain(this.noise('pink'), bp, this.level(1.4), this.gain);
        break;
      }
      case 'ocean': {
        // Waves: brown noise that swells and recedes about every 9 seconds.
        const lp = this.filter('lowpass', 500);
        const swell = this.level(0.55);
        this.wobble(lp.frequency, 0.11, 320);
        this.wobble(swell.gain, 0.11, 0.45);
        this.chain(this.noise('brown', 6), lp, swell, this.gain);
        this.chain(this.noise('pink'), this.filter('highpass', 2500), this.level(0.04), this.gain);
        break;
      }
      case 'stream': {
        // Running water: two bands of pink noise that flicker slightly.
        const a = this.filter('bandpass', 1400, 0.7);
        const b = this.filter('bandpass', 3200, 1.1);
        this.wobble(a.frequency, 0.35, 260);
        this.wobble(b.frequency, 0.9, 500);
        this.chain(this.noise('pink'), a, this.level(1.2), this.gain);
        this.chain(this.noise('pink'), b, this.level(0.55), this.gain);
        this.chain(this.noise('brown'), this.filter('lowpass', 300), this.level(0.25), this.gain);
        break;
      }
      case 'fire': {
        // Fireplace: a low roar plus random crackles and pops.
        this.chain(this.noise('brown'), this.filter('lowpass', 260), this.level(0.7), this.gain);
        const pops = this.drawn(7, (d, sr) => {
          for (let i = 0; i < 7 * 9; i++) {
            const at = Math.floor(Math.random() * (d.length - sr * 0.03));
            const len = Math.floor(sr * (0.002 + Math.random() * (Math.random() < 0.15 ? 0.025 : 0.008)));
            const amp = 0.3 + Math.random() * 0.7;
            for (let j = 0; j < len; j++) d[at + j] += (Math.random() * 2 - 1) * amp * Math.exp(-6 * j / len);
          }
        });
        this.chain(pops, this.filter('highpass', 700), this.level(0.5), this.gain);
        break;
      }
      case 'cafe': {
        // Coffee shop: warm low room murmur, softly shifting chatter bands,
        // and occasional distant ceramic cup clinks.
        this.chain(this.noise('brown', 6), this.filter('lowpass', 320), this.level(0.55), this.gain);
        const m1 = this.filter('bandpass', 420, 1.3);
        const m2 = this.filter('bandpass', 950, 1.6);
        this.wobble(m1.frequency, 0.14, 90);
        this.wobble(m2.frequency, 0.21, 180);
        this.chain(this.noise('pink', 6), m1, this.level(0.85), this.gain);
        this.chain(this.noise('pink', 6), m2, this.level(0.5), this.gain);
        const clinks = this.drawn(8, (d, sr) => {
          for (const t0 of [1.1, 2.9, 4.7, 6.2, 7.1]) {
            const start = Math.floor(t0 * sr);
            const len = Math.floor(0.14 * sr);
            const f1 = 2400 + Math.random() * 800;
            const f2 = f1 * 1.47;
            const amp = 0.08 + Math.random() * 0.05;
            for (let j = 0; j < len && start + j < d.length; j++) {
              const t = j / sr;
              const env = Math.min(1, t / 0.003) * Math.exp(-26 * t);
              d[start + j] += (Math.sin(2 * Math.PI * f1 * t) + 0.5 * Math.sin(2 * Math.PI * f2 * t)) * env * amp;
            }
          }
        });
        this.chain(clinks, this.filter('bandpass', 2400, 0.9), this.level(0.45), this.gain);
        break;
      }
      case 'lofi': {
        // Lo-fi study: warm mellow electric-piano chords over subtle vinyl crackle.
        this.chain(this.noise('brown', 6), this.filter('lowpass', 240), this.level(0.42), this.gain);
        const vinyl = this.drawn(6, (d, sr) => {
          for (let i = 0; i < 6 * 14; i++) {
            const at = Math.floor(Math.random() * (d.length - sr * 0.008));
            const len = Math.floor(sr * (0.001 + Math.random() * 0.004));
            const amp = 0.08 + Math.random() * 0.14;
            for (let j = 0; j < len; j++) d[at + j] += (Math.random() * 2 - 1) * amp * Math.exp(-8 * j / len);
          }
        });
        this.chain(vinyl, this.filter('highpass', 1600), this.level(0.32), this.gain);
        const chords = [
          [174.61, 220.00, 261.63, 329.63], // Fmaj7
          [164.81, 196.00, 246.94, 293.66], // Em7
          [146.83, 174.61, 220.00, 261.63], // Dm7
          [130.81, 196.00, 246.94, 329.63], // Cmaj7
        ];
        const pad = this.drawn(16, (d, sr) => {
          const bar = 4;
          for (let c = 0; c < chords.length; c++) {
            const start = Math.floor(c * bar * sr);
            const len = Math.floor(bar * sr);
            const notes = chords[c];
            for (let j = 0; j < len && start + j < d.length; j++) {
              const t = j / sr;
              const env = Math.min(1, t / 0.25) * Math.min(1, (bar - t) / 0.35) * (0.45 + 0.55 * Math.exp(-0.55 * t));
              let v = 0;
              for (const f of notes) {
                const ph = 2 * Math.PI * f * t + 0.08 * Math.sin(2 * Math.PI * 0.35 * t);
                v += Math.sin(ph) + 0.18 * Math.sin(2 * ph);
              }
              d[start + j] += (v / notes.length) * env * 0.24;
            }
          }
        });
        this.chain(pad, this.filter('lowpass', 1200, 0.7), this.level(1.45), this.gain);
        break;
      }
      case 'night': {
        // Night: soft crickets over a quiet hush.
        this.chain(this.noise('pink'), this.filter('lowpass', 1500), this.level(0.12), this.gain);
        const crickets = this.drawn(5, (d, sr) => {
          for (const [freq, every, vol] of [[4400, 0.9, 0.18], [4750, 1.3, 0.12], [4100, 1.7, 0.08]]) {
            for (let t0 = Math.random() * every; t0 < 4.8; t0 += every * (0.8 + Math.random() * 0.4)) {
              for (let k = 0; k < 3; k++) {
                const start = Math.floor((t0 + k * 0.06) * sr), len = Math.floor(0.035 * sr);
                for (let j = 0; j < len && start + j < d.length; j++) {
                  const env = Math.sin(Math.PI * j / len);
                  d[start + j] += Math.sin(2 * Math.PI * freq * j / sr) * env * vol;
                }
              }
            }
          }
        });
        this.chain(crickets, this.level(0.6), this.gain);
        break;
      }
      case 'storm':
        this.rain(1.1);
        this.thunder();
        break;
      default:
        this.kind = 'rain';
        this.rain();
    }
    for (const n of this.nodes) if (n instanceof AudioBufferSourceNode) n.start();
    this.trim = TRIM[this.kind] || 1;
    this.trackGain.gain.cancelScheduledValues(now);
    this.trackGain.gain.setTargetAtTime(volume * this.trim, now, 0.25);
  }

  setVolume(v) {
    if (this.trackGain && this.ctx) this.trackGain.gain.setTargetAtTime(v * (this.trim || 1), this.ctx.currentTime, 0.08);
  }

  stopSources() {
    this.playGen++;
    if (this.pauseTimer) { clearTimeout(this.pauseTimer); this.pauseTimer = null; }
    this.timers.forEach(clearTimeout); this.timers = [];
    for (const n of [...this.nodes, ...this.fading]) {
      try { n.stop?.(); } catch {}
      try { n.disconnect(); } catch {}
    }
    this.nodes = [];
    this.fading = [];
    if (this.trackGain) {
      try { this.trackGain.disconnect(); } catch {}
      this.trackGain = null;
    }
  }

  pause() {
    if (!this.ctx || (!this.isPlaying && !this.nodes.length && !this.trackGain)) return;
    this.playGen++;
    this.timers.forEach(clearTimeout); this.timers = [];
    const tg = this.trackGain;
    const nodes = [...this.nodes, ...(tg ? [tg] : [])];
    this.nodes = [];
    this.trackGain = null;
    this.fading.push(...nodes);
    this.isPlaying = false;
    if (tg) {
      const now = this.ctx.currentTime;
      tg.gain.cancelScheduledValues(now);
      tg.gain.setTargetAtTime(0, now, 0.1);
    }
    if (this.pauseTimer) clearTimeout(this.pauseTimer);
    this.pauseTimer = setTimeout(() => {
      this.pauseTimer = null;
      for (const n of this.fading) { try { n.stop?.(); } catch {} try { n.disconnect(); } catch {} }
      this.fading = [];
    }, 450);
  }

  chime() {
    if (!this.ctx) this.init();
    const t = this.ctx.currentTime;
    [660, 880].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t + i * 0.25);
      g.gain.linearRampToValueAtTime(0.18, t + i * 0.25 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.25 + 1.2);
      o.connect(g).connect(this.ctx.destination);
      o.start(t + i * 0.25); o.stop(t + i * 0.25 + 1.3);
    });
  }

  destroy() {
    this.stopSources();
    try { this.ctx?.close(); } catch {}
    this.ctx = null; this.gain = null; this.isPlaying = false;
  }
}


const engine = new AmbientAudioEngine();
if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.target !== 'cf-offscreen') return;
  if (msg.op === 'play') engine.play(msg.kind || 'rain', Number(msg.volume) || 0.35);
  else if (msg.op === 'pause') engine.pause();
  else if (msg.op === 'destroy') engine.destroy();
  else if (msg.op === 'volume') engine.setVolume(Number(msg.volume) || 0);
  else if (msg.op === 'chime') engine.chime();
  reply({ ok: true, playing: engine.isPlaying, kind: engine.kind, nodes: engine.nodes.length });
});
