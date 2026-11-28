/**
 * KeyFlow Piano - Real-Time Acoustic Piano Pitch & Polyphonic Chord Listener
 * Uses Web Audio AnalyserNode (8192-point FFT) + Iterative Harmonic Comb Subtraction
 * + Fundamental Presence Gating + Per-Note Onset Re-Triggering (for repeated notes!)
 * + Ambient Noise Floor Calibration.
 *
 * Pure DSP analysis is exposed on KeyFlow.Mic.analyzeSpectrumFrame for deterministic testing.
 */
(function (global) {
  'use strict';

  const MIN_MIDI = 36; // C2 (65.4 Hz)
  const MAX_MIDI = 84; // C6 (1046.5 Hz)

  function midiToFreqTuned(midi, a4Hz = 440) {
    return a4Hz * Math.pow(2, (midi - 69) / 12);
  }

  /**
   * Sample interpolated linear magnitude around a target frequency from FFT linear magnitudes.
   * Searches a narrow +/- tolerance window (for piano stretch tuning & slight detuning)
   * and returns the peak magnitude + refined parabolic frequency estimate.
   */
  function samplePeakAroundFreq(magnitudes, sampleRate, fftSize, targetFreq, centsTolerance = 42) {
    const binHz = sampleRate / fftSize;
    const ratio = Math.pow(2, centsTolerance / 1200);
    const lowBin = Math.max(1, Math.floor((targetFreq / ratio) / binHz));
    const highBin = Math.min(magnitudes.length - 2, Math.ceil((targetFreq * ratio) / binHz));

    let bestBin = lowBin;
    let bestVal = 0;
    for (let b = lowBin; b <= highBin; b++) {
      const v = magnitudes[b];
      if (v > bestVal) {
        bestVal = v;
        bestBin = b;
      }
    }

    // Parabolic interpolation around bestBin for sub-bin cent accuracy
    const y0 = magnitudes[bestBin - 1] || 0;
    const y1 = magnitudes[bestBin] || 0;
    const y2 = magnitudes[bestBin + 1] || 0;
    const denom = (y0 - 2 * y1 + y2);
    let delta = 0;
    if (Math.abs(denom) > 1e-12) {
      delta = Math.max(-0.5, Math.min(0.5, 0.5 * (y0 - y2) / denom));
    }
    const peakFreq = (bestBin + delta) * binHz;
    return { mag: bestVal, bin: bestBin, freq: peakFreq };
  }

  /**
   * Subtract a detected note's fundamental & overtones from a residual linear magnitude buffer
   * so its 2nd/3rd/4th harmonics (e.g., C5 & G5 when playing C4) don't false-trigger as extra notes!
   */
  function subtractNoteHarmonics(residual, sampleRate, fftSize, baseFreq, fundamentalMag, numHarmonics = 6) {
    const binHz = sampleRate / fftSize;
    // Piano strings have slight upward inharmonicity B on upper partials; allow slightly wider mask on high harmonics
    for (let h = 1; h <= numHarmonics; h++) {
      const hFreq = baseFreq * h;
      if (hFreq >= sampleRate * 0.45) break;
      const centerBin = Math.round(hFreq / binHz);
      const halfSpan = Math.max(2, Math.ceil((hFreq * 0.022) / binHz));
      const bStart = Math.max(1, centerBin - halfSpan);
      const bEnd = Math.min(residual.length - 1, centerBin + halfSpan);
      // Attenuate harmonic energy proportionally (leave residual if another real note genuinely shares that frequency)
      const expectedAtten = h === 1 ? 1.0 : Math.min(0.92, 0.88 / Math.pow(h, 0.25));
      for (let b = bStart; b <= bEnd; b++) {
        const dist = Math.abs(b - centerBin) / (halfSpan + 0.5);
        const shape = Math.max(0, 1 - dist * dist);
        const subtractAmt = Math.min(residual[b], Math.max(residual[b] * expectedAtten, fundamentalMag * (0.95 / h))) * shape;
        residual[b] = Math.max(0, residual[b] - subtractAmt);
      }
    }
  }

  /**
   * Pure polyphonic acoustic piano pitch analyzer for a single linear magnitude spectrum frame.
   * Returns { notes: [{ midi, strength, cents, freq }], rmsHint, noiseFloor }
   */
  function analyzeSpectrumFrame(magnitudes, sampleRate, fftSize, options = {}) {
    const a4Hz = options.a4Hz || 440;
    const minMidi = options.minMidi || MIN_MIDI;
    const maxMidi = options.maxMidi || MAX_MIDI;
    const maxPolyphony = options.maxPolyphony || 4;
    const threshold = options.threshold !== undefined ? options.threshold : 0.018;
    const noiseProfile = options.noiseProfile || null; // optional Float32Array per bin

    // Create residual magnitude copy, subtracting learned ambient room noise floor if calibrated
    const residual = new Float32Array(magnitudes.length);
    for (let i = 0; i < magnitudes.length; i++) {
      const floor = noiseProfile ? noiseProfile[i] * 1.45 : 0;
      const clean = magnitudes[i] - floor;
      residual[i] = clean > 0 ? clean : 0;
    }

    // Harmonic weights calibrated for acoustic & digital piano string spectra
    const harmonicWeights = [1.0, 0.62, 0.36, 0.22, 0.12];
    const detected = [];
    const chosenMidis = new Set();

    for (let iter = 0; iter < maxPolyphony; iter++) {
      let bestMidi = -1;
      let bestScore = 0;
      let bestFund = null;

      for (let m = minMidi; m <= maxMidi; m++) {
        if (chosenMidis.has(m)) continue;
        const f0 = midiToFreqTuned(m, a4Hz);
        const h1 = samplePeakAroundFreq(residual, sampleRate, fftSize, f0, 44);

        // Fundamental gate: on a real piano, bass notes (C2-B2) have weaker fundamentals relative to 2nd harmonic,
        // while mid/treble notes (C3-C6) always have clear fundamental energy.
        const minFundRatio = m < 48 ? 0.30 : 0.52;
        if (h1.mag < threshold * minFundRatio) continue;

        let score = h1.mag * harmonicWeights[0];
        let harmonicSupport = 0;

        for (let h = 2; h <= harmonicWeights.length; h++) {
          const fh = f0 * h;
          if (fh >= sampleRate * 0.45) break;
          const hk = samplePeakAroundFreq(residual, sampleRate, fftSize, fh, 48);
          score += hk.mag * harmonicWeights[h - 1];
          if (hk.mag > threshold * 0.22) harmonicSupport++;
        }

        // Prevent sub-octave ghosts (e.g., picking C3 when user actually played C4):
        // If 2nd harmonic is vastly stronger than 1st harmonic on mid/high notes (m >= 48), penalize heavily!
        const h2 = samplePeakAroundFreq(residual, sampleRate, fftSize, f0 * 2, 44);
        if (m >= 48 && h2.mag > h1.mag * 3.2 && h1.mag < threshold * 1.25) {
          score *= 0.28;
        }

        // Slight bonus for rich multi-harmonic piano tone vs pure whistle/hum
        if (harmonicSupport >= 1) {
          score *= 1.08;
        }

        if (score > bestScore) {
          bestScore = score;
          bestMidi = m;
          bestFund = h1;
        }
      }

      // First note uses base threshold; additional chord notes require clear energy relative to strongest note
      const requiredScore = iter === 0
        ? threshold * 1.35
        : Math.max(threshold * 1.35, detected[0].strength * 0.24);

      if (bestMidi === -1 || bestScore < requiredScore) {
        break;
      }

      const targetF0 = midiToFreqTuned(bestMidi, a4Hz);
      const cents = Math.round(1200 * Math.log2(Math.max(1, bestFund.freq) / targetF0));
      detected.push({
        midi: bestMidi,
        strength: bestScore,
        fundMag: bestFund.mag,
        freq: bestFund.freq,
        cents: Math.max(-50, Math.min(50, cents))
      });
      chosenMidis.add(bestMidi);

      // Subtract harmonics of this detected note before looking for additional simultaneous chord notes!
      subtractNoteHarmonics(residual, sampleRate, fftSize, bestFund.freq || targetF0, bestFund.mag, 6);
    }

    return { notes: detected };
  }

  /**
   * Live Microphone Acoustic Piano Listener
   */
  class AcousticPianoListener {
    constructor(callbacks = {}) {
      this.onNoteOn = callbacks.onNoteOn || (() => {});
      this.onNoteOff = callbacks.onNoteOff || (() => {});
      this.onMeter = callbacks.onMeter || (() => {});
      this.onStatusChange = callbacks.onStatusChange || (() => {});

      this.active = false;
      this.stream = null;
      this.ctx = null;
      this.source = null;
      this.analyser = null;
      this.rafId = null;

      this.fftSize = 8192;
      this.freqDbBuf = null;
      this.freqLinBuf = null;
      this.timeBuf = null;

      // User-configurable parameters
      this.sensitivity = 62; // 1..100 (higher = more sensitive / lower threshold)
      this.a4Hz = 440;
      this.noiseProfile = null;
      this.calibrating = false;
      this.calibrationFrames = [];
      this.calibrationEndTs = 0;

      // Speaker echo guard (suspends mic triggers during Demo / Ear Echo playback)
      this.suspendedUntilTs = 0;

      // Per-note temporal tracker (stability gating + onset re-strike detection!)
      this.noteTrackers = new Map(); // midi -> { active, hitFrames, missFrames, smoothedMag, lastOnsetTs, peakMag }
    }

    getThreshold() {
      // Map sensitivity 1..100 -> linear magnitude threshold ~0.075 (low sens) down to ~0.0055 (high sens)
      const norm = Math.max(0, Math.min(1, (100 - this.sensitivity) / 99));
      return 0.0055 + Math.pow(norm, 1.75) * 0.072;
    }

    setSensitivity(val) {
      this.sensitivity = Math.max(1, Math.min(100, Number(val) || 62));
    }

    setA4Hz(hz) {
      this.a4Hz = Math.max(430, Math.min(450, Number(hz) || 440));
    }

    /**
     * Temporarily ignore mic triggers while app speakers play a Demo or Ear Echo prompt.
     */
    suspendFor(durationMs) {
      this.suspendedUntilTs = Math.max(this.suspendedUntilTs, performance.now() + durationMs);
      this._releaseAllActiveNotes();
    }

    async start() {
      if (this.active) return { ok: true };

      if (!global.navigator || !global.navigator.mediaDevices || !global.navigator.mediaDevices.getUserMedia) {
        const isFile = global.location && global.location.protocol === 'file:';
        const reason = isFile
          ? 'Microphone access requires running on localhost (run Start-KeyFlow.bat or "node server.js" and open http://localhost:3000).'
          : 'Your browser does not support Web Audio microphone capture.';
        this.onStatusChange({ status: 'error', reason });
        return { ok: false, reason };
      }

      try {
        // CRITICAL: Disable voice processing (AEC/NS/AGC) so sustained piano notes aren't mangled!
        this.stream = await global.navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
            channelCount: 1
          },
          video: false
        });

        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        this.ctx = new AudioCtx();
        if (this.ctx.state === 'suspended') {
          await this.ctx.resume();
        }

        this.source = this.ctx.createMediaStreamSource(this.stream);
        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = this.fftSize;
        this.analyser.smoothingTimeConstant = 0.25; // Low smoothing for crisp piano hammer onsets!
        this.analyser.minDecibels = -95;
        this.analyser.maxDecibels = -10;

        this.source.connect(this.analyser);

        const binCount = this.analyser.frequencyBinCount;
        this.freqDbBuf = new Float32Array(binCount);
        this.freqLinBuf = new Float32Array(binCount);
        this.timeBuf = new Float32Array(this.fftSize);
        this.noteTrackers.clear();

        this.active = true;
        this.onStatusChange({ status: 'listening', sampleRate: this.ctx.sampleRate });

        // Quick 700ms initial room noise baseline capture automatically on start
        this.calibrateNoiseFloor(750);

        this._tick = this._tick.bind(this);
        this.rafId = requestAnimationFrame(this._tick);
        return { ok: true };
      } catch (err) {
        const msg = (err && err.name === 'NotAllowedError')
          ? 'Microphone permission was denied. Please allow microphone access in your browser.'
          : (err && err.message) || 'Could not access microphone.';
        this.onStatusChange({ status: 'error', reason: msg });
        return { ok: false, reason: msg };
      }
    }

    stop() {
      this.active = false;
      this.calibrating = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this._releaseAllActiveNotes();
      if (this.source) {
        try { this.source.disconnect(); } catch (_) {}
        this.source = null;
      }
      if (this.stream) {
        this.stream.getTracks().forEach(t => t.stop());
        this.stream = null;
      }
      if (this.ctx) {
        try { this.ctx.close(); } catch (_) {}
        this.ctx = null;
      }
      this.onStatusChange({ status: 'off' });
    }

    /**
     * Sample ambient room sound (AC, fan, hum) for durationMs to create a per-bin noise gate.
     */
    calibrateNoiseFloor(durationMs = 1400) {
      if (!this.active) return;
      this.calibrating = true;
      this.calibrationFrames = [];
      this.calibrationEndTs = performance.now() + durationMs;
      this._releaseAllActiveNotes();
      this.onStatusChange({ status: 'calibrating' });
    }

    _releaseAllActiveNotes() {
      for (const [midi, tr] of this.noteTrackers.entries()) {
        if (tr.active) {
          tr.active = false;
          this.onNoteOff(midi);
        }
      }
      this.noteTrackers.clear();
    }

    _tick() {
      if (!this.active || !this.analyser || !this.ctx) return;

      const now = performance.now();
      this.analyser.getFloatTimeDomainData(this.timeBuf);
      this.analyser.getFloatFrequencyData(this.freqDbBuf);

      // Compute RMS level (0..1) for visual VU meter & silence fast-path
      let sumSq = 0;
      for (let i = 0; i < this.timeBuf.length; i += 4) {
        const v = this.timeBuf[i];
        sumSq += v * v;
      }
      const rms = Math.sqrt(sumSq / (this.timeBuf.length / 4));
      const meterLevel = Math.min(1, Math.pow(rms * 5.2, 0.65));

      // Convert dB spectrum to normalized linear amplitude [0..1]
      const len = this.freqDbBuf.length;
      for (let i = 0; i < len; i++) {
        const db = this.freqDbBuf[i];
        this.freqLinBuf[i] = db <= -94 ? 0 : Math.pow(10, db / 20);
      }

      // Handle Room Noise Floor Calibration
      if (this.calibrating) {
        this.calibrationFrames.push(new Float32Array(this.freqLinBuf));
        if (now >= this.calibrationEndTs) {
          this.calibrating = false;
          const profile = new Float32Array(len);
          const n = Math.max(1, this.calibrationFrames.length);
          for (const frame of this.calibrationFrames) {
            for (let i = 0; i < len; i++) {
              // Take peak-leaning average so intermittent hum doesn't sneak through
              profile[i] = Math.max(profile[i], frame[i] * 0.85);
            }
          }
          this.noiseProfile = profile;
          this.calibrationFrames = [];
          this.onStatusChange({ status: 'listening', calibrated: true });
        }
        this.onMeter({ level: meterLevel, thresholdNorm: 1 - this.sensitivity / 100, detected: [], calibrating: true });
        this.rafId = requestAnimationFrame(this._tick);
        return;
      }

      // Respect temporary suspension while app speakers are playing
      if (now < this.suspendedUntilTs) {
        this.onMeter({ level: meterLevel, thresholdNorm: 1 - this.sensitivity / 100, detected: [], suspended: true });
        this.rafId = requestAnimationFrame(this._tick);
        return;
      }

      const threshold = this.getThreshold();
      let detectedList = [];

      // Only run full harmonic comb when audio exceeds minimal silence floor
      if (rms > threshold * 0.14) {
        const res = analyzeSpectrumFrame(this.freqLinBuf, this.ctx.sampleRate, this.fftSize, {
          a4Hz: this.a4Hz,
          threshold,
          noiseProfile: this.noiseProfile,
          maxPolyphony: 4
        });
        detectedList = res.notes;
      }

      this._updateNoteTrackers(detectedList, now, threshold);

      const activeDetected = detectedList.filter(d => {
        const tr = this.noteTrackers.get(d.midi);
        return tr && tr.active;
      });

      this.onMeter({
        level: meterLevel,
        thresholdNorm: 1 - this.sensitivity / 100,
        detected: activeDetected
      });

      this.rafId = requestAnimationFrame(this._tick);
    }

    _updateNoteTrackers(detectedList, now, threshold) {
      const seenMap = new Map();
      for (const item of detectedList) {
        seenMap.set(item.midi, item);
      }

      // Update trackers for detected notes
      for (const [midi, item] of seenMap.entries()) {
        let tr = this.noteTrackers.get(midi);
        if (!tr) {
          tr = {
            active: false,
            hitFrames: 0,
            missFrames: 0,
            smoothedMag: item.strength,
            peakMag: item.strength,
            lastOnsetTs: 0
          };
          this.noteTrackers.set(midi, tr);
        }

        const prevSmoothed = tr.smoothedMag;
        tr.missFrames = 0;
        tr.hitFrames++;

        if (!tr.active) {
          // Require 2 consecutive frames (~33ms) OR a strong sharp hammer attack to trigger immediately!
          const strongAttack = item.strength > threshold * 3.1;
          if (tr.hitFrames >= 2 || strongAttack) {
            tr.active = true;
            tr.lastOnsetTs = now;
            tr.peakMag = item.strength;
            tr.smoothedMag = item.strength;
            const velocity = Math.max(0.35, Math.min(1.0, item.strength / (threshold * 7)));
            this.onNoteOn(midi, velocity, item);
          }
        } else {
          // REPEATED-NOTE RE-TRIGGER DETECTION!
          // If the same key is struck again while still decaying (e.g., Ode to Joy E4 -> E4),
          // its spectral energy spikes sharply upward relative to its decaying tail!
          const cooldownPassed = (now - tr.lastOnsetTs) > 155;
          const sharpEnergyJump = item.strength > prevSmoothed * 1.68 && item.strength > threshold * 2.0;
          if (cooldownPassed && sharpEnergyJump) {
            tr.lastOnsetTs = now;
            tr.peakMag = item.strength;
            const velocity = Math.max(0.4, Math.min(1.0, item.strength / (threshold * 7)));
            this.onNoteOff(midi);
            this.onNoteOn(midi, velocity, item);
          }
          // Exponential decay smoothing so repeated attacks stand out cleanly
          tr.smoothedMag = tr.smoothedMag * 0.72 + item.strength * 0.28;
        }
      }

      // Decay/release trackers for notes no longer detected
      for (const [midi, tr] of this.noteTrackers.entries()) {
        if (seenMap.has(midi)) continue;
        tr.missFrames++;
        tr.hitFrames = 0;
        tr.smoothedMag *= 0.65;

        if (tr.active && tr.missFrames >= 4) {
          tr.active = false;
          this.onNoteOff(midi);
        }
        if (!tr.active && tr.missFrames >= 12) {
          this.noteTrackers.delete(midi);
        }
      }
    }
  }

  global.KeyFlow = global.KeyFlow || {};
  global.KeyFlow.Mic = {
    AcousticPianoListener,
    analyzeSpectrumFrame,
    midiToFreqTuned
  };
})(typeof window !== 'undefined' ? window : globalThis);
