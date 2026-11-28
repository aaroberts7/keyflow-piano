/**
 * KeyFlow Piano - Polyphonic Web Audio Synthesizer Engine
 * Physically-inspired additive piano synthesis, hammer transient, stereo panning,
 * algorithmic concert hall reverb, sustain pedal, and metronome.
 */
(function (global) {
  'use strict';

  class PianoAudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.dryGain = null;
      this.wetGain = null;
      this.reverbNode = null;
      this.compressor = null;

      this.instrument = 'grand';
      this.volume = 0.82;
      this.reverbMix = 0.30;
      this.sustainPedal = false;

      // Active voices keyed by voiceId (allowing note re-triggers cleanly)
      this.activeVoices = new Map(); // midi -> voice object
      this.sustainedNotes = new Set(); // midi notes held by sustain pedal
      this.noiseBuffer = null;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();

        // Dynamics compressor prevents clipping when playing lush big chords
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 6;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.16;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.volume;

        this.dryGain = this.ctx.createGain();
        this.wetGain = this.ctx.createGain();
        this.reverbNode = this.ctx.createConvolver();
        this.reverbNode.buffer = this._createReverbImpulse(2.1, 2.8);

        this._updateMix();

        this.dryGain.connect(this.compressor);
        this.wetGain.connect(this.reverbNode);
        this.reverbNode.connect(this.compressor);
        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.noiseBuffer = this._createNoiseBuffer(0.08);
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    getCurrentTime() {
      return this.ctx ? this.ctx.currentTime : performance.now() / 1000;
    }

    _createNoiseBuffer(duration) {
      const length = Math.floor(this.ctx.sampleRate * duration);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.25));
      }
      return buffer;
    }

    _createReverbImpulse(duration, decay) {
      const rate = this.ctx.sampleRate;
      const length = Math.floor(rate * duration);
      const impulse = this.ctx.createBuffer(2, length, rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < length; i++) {
          const t = i / length;
          const env = Math.pow(1 - t, decay);
          // Warm low-passed concert hall tail
          const white = Math.random() * 2 - 1;
          lp = lp * 0.55 + white * 0.45;
          data[i] = lp * env * 0.65;
        }
      }
      return impulse;
    }

    _updateMix() {
      if (!this.dryGain || !this.wetGain) return;
      const wet = Math.max(0, Math.min(1, this.reverbMix));
      this.dryGain.gain.value = 1 - wet * 0.35;
      this.wetGain.gain.value = wet * 0.55;
    }

    setVolume(val) {
      this.volume = Math.max(0, Math.min(1, val));
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
      }
    }

    setReverb(val) {
      this.reverbMix = Math.max(0, Math.min(1, val));
      this._updateMix();
    }

    setInstrument(preset) {
      this.instrument = preset || 'grand';
    }

    setSustain(pressed) {
      const wasPressed = this.sustainPedal;
      this.sustainPedal = !!pressed;
      if (wasPressed && !this.sustainPedal) {
        // Release all notes that were kept alive solely by the sustain pedal
        const toRelease = Array.from(this.sustainedNotes);
        this.sustainedNotes.clear();
        for (const midi of toRelease) {
          this._fadeVoice(midi, 0.22);
        }
      }
    }

    noteOn(midi, velocity = 0.82, options = {}) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const vel = Math.max(0.08, Math.min(1.0, velocity));
      const freq = global.KeyFlow.Theory.midiToFreq(midi);

      // Cleanly damp previous voice on same key (re-strike)
      if (this.activeVoices.has(midi)) {
        this._fadeVoice(midi, 0.035);
      }
      this.sustainedNotes.delete(midi);

      // Stereo spread like sitting in front of a real piano (-0.42 bass to +0.42 treble)
      const panVal = Math.max(-0.48, Math.min(0.48, (midi - 60) / 36 * 0.42));
      const voiceGain = ctx.createGain();
      let destNode = voiceGain;

      if (ctx.createStereoPanner) {
        const panner = ctx.createStereoPanner();
        panner.pan.value = panVal;
        voiceGain.connect(panner);
        panner.connect(this.dryGain);
        panner.connect(this.wetGain);
      } else {
        voiceGain.connect(this.dryGain);
        voiceGain.connect(this.wetGain);
      }

      // Pitch-dependent natural string decay (low strings ring longer, high strings shorter)
      const pitchFactor = Math.max(0.32, Math.min(1.65, Math.pow(2, (60 - midi) / 28)));
      const preset = options.instrument || this.instrument;
      const nodes = [];
      let releaseTime = 0.25;

      if (preset === 'grand' || preset === 'felt') {
        const isFelt = preset === 'felt';
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        const cutoffBase = isFelt ? 1200 + vel * 1500 : 1800 + vel * 4800;
        const startCutoff = Math.min(14000, cutoffBase * Math.pow(freq / 261.63, 0.35));
        const endCutoff = Math.max(380, freq * (isFelt ? 2.2 : 3.6));
        filter.frequency.setValueAtTime(startCutoff, now);
        filter.frequency.exponentialRampToValueAtTime(endCutoff, now + 0.55 * pitchFactor);
        filter.Q.value = isFelt ? 0.6 : 0.9;
        filter.connect(voiceGain);

        // Multi-partial acoustic piano string synthesis with subtle stretch tuning
        const partials = isFelt
          ? [
              { mult: 1.0,    type: 'triangle', gain: 0.72, decay: 2.2 * pitchFactor, detune: 0 },
              { mult: 2.0006, type: 'sine',     gain: 0.22, decay: 1.3 * pitchFactor, detune: 1.8 },
              { mult: 3.002,  type: 'sine',     gain: 0.06, decay: 0.7 * pitchFactor, detune: -1.5 }
            ]
          : [
              { mult: 1.0,    type: 'triangle', gain: 0.56, decay: 2.8 * pitchFactor, detune: -1.2 },
              { mult: 1.0,    type: 'sine',     gain: 0.26, decay: 3.1 * pitchFactor, detune: 1.4 },
              { mult: 2.0008, type: 'sine',     gain: 0.28, decay: 1.8 * pitchFactor, detune: 0.8 },
              { mult: 3.0024, type: 'sine',     gain: 0.13, decay: 1.15 * pitchFactor, detune: -1.0 },
              { mult: 4.006,  type: 'sine',     gain: 0.065,decay: 0.68 * pitchFactor, detune: 1.5 },
              { mult: 5.012,  type: 'sine',     gain: 0.025,decay: 0.40 * pitchFactor, detune: 0 }
            ];

        for (const p of partials) {
          if (freq * p.mult > 15500) continue;
          const osc = ctx.createOscillator();
          const pGain = ctx.createGain();
          osc.type = p.type;
          osc.frequency.setValueAtTime(freq * p.mult, now);
          osc.detune.setValueAtTime(p.detune, now);

          const peak = p.gain * vel * 0.42;
          pGain.gain.setValueAtTime(0.0001, now);
          pGain.gain.linearRampToValueAtTime(peak, now + (isFelt ? 0.012 : 0.0045));
          pGain.gain.exponentialRampToValueAtTime(peak * 0.32, now + p.decay * 0.35);
          pGain.gain.exponentialRampToValueAtTime(0.0004, now + p.decay + 0.35);

          osc.connect(pGain);
          pGain.connect(filter);
          osc.start(now);
          osc.stop(now + p.decay + 0.6);
          nodes.push(osc);
        }

        // Subtle hammer felt transient on strike
        if (this.noiseBuffer) {
          const noise = ctx.createBufferSource();
          noise.buffer = this.noiseBuffer;
          const nFilter = ctx.createBiquadFilter();
          nFilter.type = 'bandpass';
          nFilter.frequency.value = isFelt ? 750 : Math.min(4500, 1200 + freq * 1.4);
          nFilter.Q.value = 1.4;
          const nGain = ctx.createGain();
          nGain.gain.setValueAtTime((isFelt ? 0.035 : 0.075) * vel, now);
          nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
          noise.connect(nFilter);
          nFilter.connect(nGain);
          nGain.connect(voiceGain);
          noise.start(now);
          nodes.push(noise);
        }

        releaseTime = isFelt ? 0.36 : 0.24;
      } else if (preset === 'epiano') {
        // Classic Rhodes electric piano (warm sine tine + subtle bell FM)
        const carrier = ctx.createOscillator();
        const mod = ctx.createOscillator();
        const modGain = ctx.createGain();
        const bodyGain = ctx.createGain();

        carrier.type = 'sine';
        carrier.frequency.setValueAtTime(freq, now);
        mod.type = 'sine';
        mod.frequency.setValueAtTime(freq * 7, now); // tine bell harmonic

        modGain.gain.setValueAtTime(freq * 0.45 * vel, now);
        modGain.gain.exponentialRampToValueAtTime(0.5, now + 0.22);

        bodyGain.gain.setValueAtTime(0.0001, now);
        bodyGain.gain.linearRampToValueAtTime(0.36 * vel, now + 0.006);
        bodyGain.gain.exponentialRampToValueAtTime(0.14 * vel, now + 0.65 * pitchFactor);
        bodyGain.gain.exponentialRampToValueAtTime(0.0004, now + 2.8 * pitchFactor);

        // Warm 2nd harmonic warmth
        const sub = ctx.createOscillator();
        const subGain = ctx.createGain();
        sub.type = 'triangle';
        sub.frequency.setValueAtTime(freq * 2, now);
        subGain.gain.setValueAtTime(0.09 * vel, now);
        subGain.gain.exponentialRampToValueAtTime(0.0004, now + 0.7 * pitchFactor);

        mod.connect(modGain);
        modGain.connect(carrier.frequency);
        carrier.connect(bodyGain);
        bodyGain.connect(voiceGain);
        sub.connect(subGain);
        subGain.connect(voiceGain);

        carrier.start(now);
        mod.start(now);
        sub.start(now);
        const stopAt = now + 3.0 * pitchFactor;
        carrier.stop(stopAt);
        mod.stop(stopAt);
        sub.stop(stopAt);
        nodes.push(carrier, mod, sub);
        releaseTime = 0.30;
      } else {
        // Neon Synth Keys (warm detuned saw + lowpass sweep)
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(Math.min(10000, freq * 8), now);
        filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 2.2), now + 0.45);
        filter.Q.value = 2.4;
        filter.connect(voiceGain);

        [-6, 6].forEach(detune => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, now);
          osc.detune.setValueAtTime(detune, now);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(0.14 * vel, now + 0.012);
          g.gain.exponentialRampToValueAtTime(0.07 * vel, now + 0.35);
          g.gain.exponentialRampToValueAtTime(0.0004, now + 2.4 * pitchFactor);
          osc.connect(g);
          g.connect(filter);
          osc.start(now);
          osc.stop(now + 2.6 * pitchFactor);
          nodes.push(osc);
        });
        releaseTime = 0.32;
      }

      voiceGain.gain.setValueAtTime(1.0, now);
      this.activeVoices.set(midi, {
        gain: voiceGain,
        nodes,
        releaseTime,
        startedAt: now
      });

      // Auto-release if caller specified a fixed duration (for demo/accompaniment)
      if (options.duration && options.duration > 0) {
        const releaseAt = now + options.duration;
        voiceGain.gain.setValueAtTime(1.0, releaseAt);
        voiceGain.gain.exponentialRampToValueAtTime(0.0001, releaseAt + releaseTime);
      }
    }

    noteOff(midi) {
      if (this.sustainPedal) {
        if (this.activeVoices.has(midi)) {
          this.sustainedNotes.add(midi);
        }
        return;
      }
      const voice = this.activeVoices.get(midi);
      if (voice) {
        this._fadeVoice(midi, voice.releaseTime);
      }
    }

    _fadeVoice(midi, fadeSec) {
      const voice = this.activeVoices.get(midi);
      if (!voice || !this.ctx) return;
      this.activeVoices.delete(midi);
      const now = this.ctx.currentTime;
      try {
        voice.gain.gain.cancelScheduledValues(now);
        voice.gain.gain.setValueAtTime(Math.max(0.0001, voice.gain.gain.value), now);
        voice.gain.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);
        voice.nodes.forEach(n => {
          try { n.stop(now + fadeSec + 0.03); } catch (_) {}
        });
      } catch (_) {}
    }

    stopAll() {
      this.sustainedNotes.clear();
      for (const midi of Array.from(this.activeVoices.keys())) {
        this._fadeVoice(midi, 0.05);
      }
    }

    playMetronomeClick(isAccent = false) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isAccent ? 1280 : 880, now);
      osc.frequency.exponentialRampToValueAtTime(isAccent ? 620 : 440, now + 0.035);
      gain.gain.setValueAtTime(isAccent ? 0.16 : 0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.05);
    }

    playFeedbackSFX(type) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      if (type === 'wrong') {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(145, now);
        osc.frequency.linearRampToValueAtTime(110, now + 0.12);
        g.gain.setValueAtTime(0.09, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.15);
      } else if (type === 'success' || type === 'fanfare') {
        const chord = type === 'fanfare' ? [60, 64, 67, 72] : [64, 67, 72];
        chord.forEach((m, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(global.KeyFlow.Theory.midiToFreq(m), now + idx * 0.055);
          g.gain.setValueAtTime(0.0001, now + idx * 0.055);
          g.gain.linearRampToValueAtTime(0.11, now + idx * 0.055 + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.055 + 0.45);
          osc.connect(g);
          g.connect(this.dryGain);
          g.connect(this.wetGain);
          osc.start(now + idx * 0.055);
          osc.stop(now + idx * 0.055 + 0.5);
        });
      }
    }
  }

  global.KeyFlow = global.KeyFlow || {};
  global.KeyFlow.Audio = { PianoAudioEngine };
})(typeof window !== 'undefined' ? window : globalThis);
