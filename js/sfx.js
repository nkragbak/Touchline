'use strict';
/* ---------- sound: synthesised with Web Audio, no files ----------
   A crowd bed that swells as the ball nears goal, a thud for every kick, a swish when the net bulges, the referee's
   whistle, and a roar (or a groan) for goals. Sound only starts after the player's first tap, as browsers require. */
const SFX = {
  ctx: null, master: null, crowd: null, crowdGain: null, noise: null, level: 0,
  get on() { return Store.getJSON('tl.sound') !== false; },
  set(v) { Store.setJSON('tl.sound', !!v); if (this.master) this.master.gain.value = v ? 0.9 : 0; if (!v) this.crowdStop(); },
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    try {
      const c = this.ctx = new AC();
      this.master = c.createGain(); this.master.gain.value = this.on ? 0.9 : 0; this.master.connect(c.destination);
      // two seconds of pink-ish noise, reused by the crowd, the net and the roar
      const n = c.sampleRate * 2, buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.95 * b2 + w * 0.048; d[i] = (b0 + b1 + b2 + w * 0.05) * 0.9; }
      this.noise = buf;
    } catch (e) { this.ctx = null; return false; }
    return true;
  },
  ready() { return !!(this.ctx && this.on && this.ctx.state === 'running'); },
  src(loop) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = !!loop; return s; },
  /* the crowd: band-passed noise with a slow murmur; level 0..1 */
  crowdStart() {
    if (!this.ready() || this.crowd) return;
    const c = this.ctx, s = this.src(true), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.6; g.gain.value = 0;
    s.connect(f); f.connect(g); g.connect(this.master); s.start();
    this.crowd = s; this.crowdGain = g; this.crowdF = f; this.level = 0; this.crowdTo(0.25);
  },
  crowdTo(v) {
    if (!this.crowdGain) return;
    v = Math.max(0, Math.min(1, v)); if (Math.abs(v - this.level) < 0.02) return; this.level = v;
    const t = this.ctx.currentTime; this.crowdGain.gain.cancelScheduledValues(t); this.crowdGain.gain.setTargetAtTime(0.05 + v * 0.22, t, 0.35);
    this.crowdF.frequency.setTargetAtTime(600 + v * 500, t, 0.4);
  },
  crowdStop() {
    if (!this.crowd) return;
    const t = this.ctx.currentTime, s = this.crowd; this.crowdGain.gain.setTargetAtTime(0, t, 0.25); setTimeout(() => { try { s.stop(); } catch (e) { /* stopped */ } }, 900);
    this.crowd = null; this.crowdGain = null;
  },
  /* a boot on the ball: a falling sine for the thump plus a click of noise; power 0..1 */
  kick(power = 0.6) {
    if (!this.ready()) return;
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(150 + power * 60, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    g.gain.setValueAtTime(0.5 + power * 0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.18);
    const s = this.src(), f = c.createBiquadFilter(), ng = c.createGain();
    f.type = 'highpass'; f.frequency.value = 1800; ng.gain.setValueAtTime(0.25 * (0.5 + power), t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    s.connect(f); f.connect(ng); ng.connect(this.master); s.start(t, Math.random()); s.stop(t + 0.05);
  },
  /* the ball rippling the net */
  net() {
    if (!this.ready()) return;
    const c = this.ctx, t = c.currentTime, s = this.src(), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'bandpass'; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(900, t + 0.35); f.Q.value = 1.2;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.03); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + 0.5);
  },
  /* a pea whistle: a warbling high tone; n blasts (3 for full-time) */
  whistle(n = 1, long = false) {
    if (!this.ready()) return;
    const c = this.ctx;
    for (let i = 0; i < n; i++) {
      const t = c.currentTime + i * 0.42, len = long || i === n - 1 && n > 1 ? 0.6 : 0.28;
      const o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), g = c.createGain();
      o.type = 'square'; o.frequency.value = 2650; lfo.frequency.value = 32; lg.gain.value = 140; lfo.connect(lg); lg.connect(o.frequency);
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 4200;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.13, t + 0.02); g.gain.setValueAtTime(0.13, t + len - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(f); f.connect(g); g.connect(this.master); o.start(t); lfo.start(t); o.stop(t + len + 0.02); lfo.stop(t + len + 0.02);
    }
  },
  /* the crowd erupts (ours) or groans (theirs) */
  roar(happy = true) {
    if (!this.ready()) return;
    const c = this.ctx, t = c.currentTime, s = this.src(true), f = c.createBiquadFilter(), g = c.createGain(), len = happy ? 3.2 : 1.8;
    f.type = 'bandpass'; f.Q.value = 0.7;
    f.frequency.setValueAtTime(happy ? 900 : 500, t); f.frequency.linearRampToValueAtTime(happy ? 1300 : 330, t + 0.5);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(happy ? 0.75 : 0.32, t + (happy ? 0.25 : 0.4)); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + len + 0.1);
  },
  /* the keeper's gloves / a body on the ball */
  thud() {
    if (!this.ready()) return;
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.1);
    g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.16);
  }
};
document.addEventListener('pointerdown', () => SFX.init(), { capture: true });
document.addEventListener('keydown', () => SFX.init(), { capture: true });
