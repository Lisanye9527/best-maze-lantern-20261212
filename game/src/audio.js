// Lantern Deep — synthesized sound. No audio files: every blip is a
// WebAudio oscillator with a short envelope, created lazily on the
// first user gesture so the browser never blocks it.
'use strict';
var LD = window.LD || (window.LD = {});

LD.audio = {
  ctx: null,
  muted: false,

  wake: function () {
    if (this.ctx || typeof window.AudioContext === 'undefined') return;
    try { this.ctx = new window.AudioContext(); } catch (e) { this.ctx = null; }
  },

  tone: function (freq, dur, type, gain, slideTo) {
    if (this.muted) return;
    this.wake();
    if (!this.ctx) return;
    var t = this.ctx.currentTime;
    var osc = this.ctx.createOscillator();
    var amp = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    amp.gain.setValueAtTime(gain || 0.08, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp);
    amp.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  },

  step: function () { this.tone(150 + Math.random() * 40, 0.05, 'triangle', 0.015); },
  chalk: function () { this.tone(900, 0.07, 'square', 0.02, 500); },
  key: function () { this.tone(880, 0.12, 'sine', 0.07); var s = this; setTimeout(function () { s.tone(1318, 0.18, 'sine', 0.07); }, 90); },
  gem: function () { this.tone(1567, 0.14, 'sine', 0.05, 2093); },
  oil: function () { this.tone(392, 0.2, 'sine', 0.06, 587); },
  pulse: function () { this.tone(523, 0.45, 'sine', 0.05, 1046); },
  hurt: function () { this.tone(220, 0.3, 'sawtooth', 0.07, 110); },
  caught: function () { this.tone(330, 0.5, 'sawtooth', 0.08, 82); },
  unlock: function () { this.tone(659, 0.15, 'triangle', 0.08); var s = this; setTimeout(function () { s.tone(988, 0.3, 'triangle', 0.08); }, 120); },
  clear: function () {
    var notes = [523, 659, 784, 1046], s = this;
    notes.forEach(function (n, i) { setTimeout(function () { s.tone(n, 0.35, 'triangle', 0.08); }, i * 130); });
  },
  dark: function () { this.tone(196, 0.8, 'sine', 0.08, 65); }
};
