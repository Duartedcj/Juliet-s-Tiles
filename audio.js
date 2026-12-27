(function (global) {
  'use strict';

  const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const NOTE_FREQS = {};
  for (let octave = 1; octave <= 7; octave++) {
    for (let i = 0; i < 12; i++) {
      const midi = (octave + 1) * 12 + i;
      NOTE_FREQS[NOTE_NAMES[i] + octave] = 440 * Math.pow(2, (midi - 69) / 12);
    }
  }

  class PianoSynth {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.muted = false;
    }

    ensureContext() {
      try {
        if (!this.ctx) {
          const AudioCtx = global.AudioContext || global.webkitAudioContext;
          if (!AudioCtx) return;
          this.ctx = new AudioCtx();
          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.value = this.muted ? 0 : 0.45;

          const lowpass = this.ctx.createBiquadFilter();
          lowpass.type = 'lowpass';
          lowpass.frequency.value = 3600;
          lowpass.Q.value = 0.7;

          this.masterGain.connect(lowpass);
          lowpass.connect(this.ctx.destination);
        }
        if (this.ctx && this.ctx.state === 'suspended') {
          const p = this.ctx.resume();
          if (p && typeof p.catch === 'function') p.catch(function () {});
        }
      } catch (e) {}
    }

    setMuted(m) {
      this.muted = Boolean(m);
      try {
        if (this.masterGain && this.ctx) {
          this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.45, this.ctx.currentTime, 0.02);
        }
      } catch (e) {}
    }

    playNote(noteName, durationSec) {
      if (this.muted) return;
      try {
        this.ensureContext();
        if (!this.ctx || !this.masterGain) return;
        const freq = NOTE_FREQS[noteName] || NOTE_FREQS['C4'];
        const now = this.ctx.currentTime + 0.004;
        const dur = Math.max(0.28, (durationSec || 0.4) + 0.35);

        const noteGain = this.ctx.createGain();
        noteGain.gain.setValueAtTime(0.0001, now);
        noteGain.gain.linearRampToValueAtTime(0.32, now + 0.012);
        noteGain.gain.exponentialRampToValueAtTime(0.14, now + 0.14);
        noteGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        const osc1 = this.ctx.createOscillator();
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(freq, now);

        const osc2 = this.ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * 2, now);
        const g2 = this.ctx.createGain();
        g2.gain.value = 0.22;

        osc1.connect(noteGain);
        osc2.connect(g2);
        g2.connect(noteGain);
        noteGain.connect(this.masterGain);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + dur + 0.05);
        osc2.stop(now + dur + 0.05);
      } catch (e) {}
    }

    playMiss() {
      if (this.muted) return;
      try {
        this.ensureContext();
        if (!this.ctx || !this.masterGain) return;
        const now = this.ctx.currentTime + 0.004;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(145, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.22);
        g.gain.setValueAtTime(0.2, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.25);
      } catch (e) {}
    }
  }

  global.PianoSynth = PianoSynth;
})(window);
