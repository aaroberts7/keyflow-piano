/**
 * KeyFlow Piano - 60fps Falling-Notes Highway & Gameplay Engine
 * Implements Synthesia Wait Mode ("Learn"), Yousician/Arcade Performance Mode ("Play"),
 * Auto-Demo Mode ("Listen"), Hand Isolation with live backing track, A-B Section Looping,
 * Timing Windows, Combo/Fever Multipliers, and Rousseau-style Particle Bursts.
 */
(function (global) {
  'use strict';

  const { midiToNoteName, midiToSolfege, midiToPitchClass } = global.KeyFlow.Theory;

  class HighwayEngine {
    constructor(canvas, deps) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.audio = deps.audio;
      this.keyboard = deps.keyboard;
      this.staff = deps.staff;
      this.callbacks = deps.callbacks || {};

      this.song = null;
      this.mode = 'learn';     // 'learn' (Wait Mode) | 'play' (Arcade) | 'demo' (Listen)
      this.handMode = 'both';  // 'both' | 'right' | 'left'
      this.speed = 1.0;        // 0.40 .. 1.30
      this.metronome = false;
      this.showFingers = true;
      this.noteLabels = 'names';
      this.latencySec = 0;
      this.realPianoMode = false;
      this.micMuteBacking = true;

      // Playback state
      this.running = false;
      this.paused = true;
      this.finished = false;
      this.currentBeat = -4;
      this.lookaheadBeats = 6.5; // Visible beats above strike line
      this.lastFrameTs = 0;
      this.lastMetronomeBeat = -999;
      this.rafId = null;

      // A-B Loop markers (in beats, null when disabled)
      this.loopA = null;
      this.loopB = null;

      // Wait Mode state
      this.waitingForNotes = [];
      this.waitBannerText = '';

      // Active auto-played notes (for Demo or Accompaniment hand)
      this.autoReleaseTimers = new Map();

      // Scoring & Stats
      this.stats = this._createFreshStats();
      this.userHeldMidis = new Set();

      // Visual FX pools
      this.particles = [];
      this.popups = [];
      this.shockwaves = [];
      this.laneGlow = new Map(); // midi -> { alpha, color }

      this.resize();
      this._loop = this._loop.bind(this);
    }

    _createFreshStats() {
      return {
        score: 0,
        combo: 0,
        maxCombo: 0,
        multiplier: 1,
        perfect: 0,
        great: 0,
        good: 0,
        miss: 0,
        wrongPresses: 0,
        totalPlayable: 0,
        hitPlayable: 0
      };
    }

    resize() {
      if (!this.canvas) return;
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      const rect = this.canvas.getBoundingClientRect();
      const w = Math.max(320, Math.floor(rect.width || 900));
      const h = Math.max(180, Math.floor(rect.height || 340));
      if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
        this.canvas.width = Math.floor(w * dpr);
        this.canvas.height = Math.floor(h * dpr);
      }
      this.width = w;
      this.height = h;
      this.dpr = dpr;
      this.strikeY = h - 18;
    }

    loadSong(song, options = {}) {
      this.stop(false);
      this.song = song;
      if (options.mode) this.mode = options.mode;
      if (options.handMode) {
        this.handMode = options.handMode;
      } else if (song && song.defaultHand) {
        this.handMode = song.defaultHand;
      }
      if (options.speed) this.speed = options.speed;

      // Ensure handMode is valid for single-hand lessons
      if (this.song) {
        if (this.handMode === 'left' && !this.song.hasLeft) this.handMode = 'right';
        if (this.handMode === 'right' && !this.song.hasRight) this.handMode = 'left';
        if (this.handMode === 'both' && (!this.song.hasLeft || !this.song.hasRight)) {
          this.handMode = this.song.hasRight ? 'right' : 'left';
        }
      }

      this.loopA = null;
      this.loopB = null;
      this._resetNotesState();
      this.currentBeat = -3.2; // Smooth lead-in so notes descend naturally before beat 0
      this.lastMetronomeBeat = -4;
      this.finished = false;
      this.paused = true;
      this.running = true;
      this.particles = [];
      this.popups = [];
      this.shockwaves = [];
      this.laneGlow.clear();

      this._updateKeyboardGuides();
      this._notifyHud();
      this._render();
    }

    _resetNotesState(fromBeat = -999) {
      if (!this.song) return;
      this.stats = this._createFreshStats();
      let playable = 0;
      for (const n of this.song.notes) {
        if (n.startBeat >= fromBeat) {
          n._hit = false;
          n._missed = false;
          n._autoPlayed = false;
          n._hitTime = 0;
        }
        if (this._isNotePlayable(n)) playable++;
      }
      this.stats.totalPlayable = playable;
      this.waitingForNotes = [];
    }

    _isNotePlayable(note) {
      if (this.mode === 'demo') return false;
      if (this.handMode === 'both') return true;
      if (this.handMode === 'right') return note.hand === 'R';
      if (this.handMode === 'left') return note.hand === 'L';
      return true;
    }

    setMode(mode) {
      this.mode = mode;
      if (this.song) {
        this.restart(false);
      }
    }

    setHandMode(handMode) {
      this.handMode = handMode;
      if (this.song) {
        this.restart(false);
      }
    }

    setSpeed(speed) {
      this.speed = Math.max(0.4, Math.min(1.3, speed));
    }

    setOptions(opts = {}) {
      if (opts.metronome !== undefined) this.metronome = !!opts.metronome;
      if (opts.showFingers !== undefined) this.showFingers = !!opts.showFingers;
      if (opts.noteLabels !== undefined) this.noteLabels = opts.noteLabels;
      if (opts.latencyMs !== undefined) this.latencySec = (opts.latencyMs || 0) / 1000;
      if (opts.realPianoMode !== undefined) this.realPianoMode = !!opts.realPianoMode;
      if (opts.micMuteBacking !== undefined) this.micMuteBacking = !!opts.micMuteBacking;
    }

    setLoopA() {
      if (!this.song) return;
      this.loopA = Math.max(0, Math.floor(Math.max(0, this.currentBeat)));
      if (this.loopB !== null && this.loopB <= this.loopA + 1) {
        this.loopB = null;
      }
      this._notifyHud();
    }

    setLoopB() {
      if (!this.song) return;
      const b = Math.max(1, Math.ceil(Math.max(1, this.currentBeat)));
      if (this.loopA === null) this.loopA = 0;
      this.loopB = Math.max(this.loopA + 2, Math.min(this.song.totalBeats, b));
      this._notifyHud();
    }

    clearLoop() {
      this.loopA = null;
      this.loopB = null;
      this._notifyHud();
    }

    seekToBeat(beat) {
      if (!this.song) return;
      this._clearAutoTimers();
      this.audio.stopAll();
      this.currentBeat = Math.max(-3.2, Math.min(this.song.totalBeats, beat));
      this.lastMetronomeBeat = Math.floor(this.currentBeat);
      this.finished = false;
      for (const n of this.song.notes) {
        if (n.startBeat >= this.currentBeat - 0.15) {
          n._hit = false;
          n._missed = false;
          n._autoPlayed = false;
        } else {
          n._autoPlayed = true;
        }
      }
      this.waitingForNotes = [];
      this._updateKeyboardGuides();
      this._notifyHud();
      this._render();
    }

    play() {
      if (!this.song) return;
      this.audio.ensureContext();
      if (this.finished) {
        this.restart(true);
        return;
      }
      this.paused = false;
      this.running = true;
      this.lastFrameTs = performance.now();
      if (!this.rafId) {
        this.rafId = requestAnimationFrame(this._loop);
      }
      this._notifyHud();
    }

    pause() {
      this.paused = true;
      this._clearAutoTimers();
      this.audio.stopAll();
      if (this.keyboard) {
        // Keep guides visible while paused
        this._updateKeyboardGuides();
      }
      this._notifyHud();
    }

    togglePlayPause() {
      if (this.paused) this.play();
      else this.pause();
    }

    restart(autoPlay = true) {
      if (!this.song) return;
      this._clearAutoTimers();
      this.audio.stopAll();
      this.keyboard.clearAllStates();
      this._resetNotesState();
      this.currentBeat = -3.2;
      this.lastMetronomeBeat = -4;
      this.finished = false;
      this.particles = [];
      this.popups = [];
      this.shockwaves = [];
      if (autoPlay) {
        this.play();
      } else {
        this.paused = true;
        this._notifyHud();
        this._render();
      }
    }

    stop(clearCanvas = true) {
      this.running = false;
      this.paused = true;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this._clearAutoTimers();
      this.waitingForNotes = [];
      if (this.keyboard) this.keyboard.setTargetGuides([]);
      if (clearCanvas && this.ctx) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      }
    }

    _clearAutoTimers() {
      for (const timer of this.autoReleaseTimers.values()) {
        clearTimeout(timer);
      }
      this.autoReleaseTimers.clear();
    }

    _beatsPerSecond() {
      if (!this.song) return 1.5;
      return (this.song.bpm / 60) * this.speed;
    }

    /**
     * Handle a live note press from the user (MIDI, QWERTY, Mouse, or Touch).
     */
    handleUserNoteOn(midi, velocity = 0.85, source = 'pointer') {
      this.userHeldMidis.add(midi);
      if (!this.song || this.finished) return;

      // Auto-start song if user hits the very first key while paused at the start in Learn Mode!
      if (this.paused && this.mode === 'learn' && this.currentBeat <= 0.1) {
        this.play();
      }

      const bps = this._beatsPerSecond();
      const judgedBeat = this.currentBeat - this.latencySec * bps;

      if (this.mode === 'learn') {
        // Check against currently waiting notes OR imminent notes (within 0.45 beats ahead)
        const earlyWin = source === 'mic' ? 0.55 : 0.45;
        const target = this._findBestNoteMatch(midi, judgedBeat, earlyWin, 0.55);
        if (target) {
          this._markNoteHit(target, 'PERFECT', 0);
          // Re-check if all waiting notes at this chord are cleared
          this.waitingForNotes = this.waitingForNotes.filter(n => !n._hit);
        } else if (!this.paused && this.waitingForNotes.length > 0) {
          // Wrong note pressed while waiting!
          this.stats.wrongPresses++;
          this.stats.combo = 0;
          this.stats.multiplier = 1;
          this.keyboard.flashKeyFeedback(midi, 'wrong');
          if (!this.realPianoMode && source !== 'mic') {
            this.audio.playFeedbackSFX('wrong');
          }
          const heardName = midiToNoteName(midi, this.song && this.song.preferFlats);
          this._spawnPopup(midi, source === 'mic' ? `HEARD ${heardName}` : 'TRY AGAIN', '#f87171');
          this._notifyHud();
        }
      } else if (this.mode === 'play' && !this.paused) {
        // Real-time arcade timing windows (slightly wider for acoustic microphone latency)
        const maxWinSec = source === 'mic' ? 0.27 : 0.225;
        const maxWinBeats = maxWinSec * bps;
        const target = this._findBestNoteMatch(midi, judgedBeat, maxWinBeats, maxWinBeats);
        if (target) {
          const errSec = Math.abs(target.startBeat - judgedBeat) / bps;
          let grade = 'GOOD';
          if (errSec <= (source === 'mic' ? 0.095 : 0.072)) grade = 'PERFECT';
          else if (errSec <= (source === 'mic' ? 0.175 : 0.145)) grade = 'GREAT';
          this._markNoteHit(target, grade, errSec);
        } else {
          // Stray key press during Play mode
          this.stats.wrongPresses++;
          this.keyboard.flashKeyFeedback(midi, 'wrong');
        }
      }
    }

    handleUserNoteOff(midi) {
      this.userHeldMidis.delete(midi);
    }

    _findBestNoteMatch(midi, beat, earlyBeats, lateBeats) {
      let best = null;
      let bestDist = Infinity;
      for (const n of this.song.notes) {
        if (n._hit || n._missed) continue;
        if (!this._isNotePlayable(n)) continue;
        if (n.midi !== midi) continue;
        const diff = n.startBeat - beat; // positive = early, negative = late
        if (diff <= earlyBeats && diff >= -lateBeats) {
          const dist = Math.abs(diff);
          if (dist < bestDist) {
            bestDist = dist;
            best = n;
          }
        }
      }
      return best;
    }

    _markNoteHit(note, grade) {
      note._hit = true;
      note._hitTime = performance.now();
      this.stats.hitPlayable++;
      this.stats.combo++;
      if (this.stats.combo > this.stats.maxCombo) this.stats.maxCombo = this.stats.combo;

      // Combo multiplier (1x, 2x, 4x, 8x Fever!)
      if (this.stats.combo >= 50) this.stats.multiplier = 8;
      else if (this.stats.combo >= 25) this.stats.multiplier = 4;
      else if (this.stats.combo >= 10) this.stats.multiplier = 2;
      else this.stats.multiplier = 1;

      let basePts = 100;
      let popupColor = '#38bdf8';
      if (grade === 'PERFECT') {
        this.stats.perfect++;
        basePts = 300;
        popupColor = '#fbbf24';
      } else if (grade === 'GREAT') {
        this.stats.great++;
        basePts = 200;
        popupColor = '#34d399';
      } else {
        this.stats.good++;
        basePts = 100;
        popupColor = '#60a5fa';
      }

      this.stats.score += basePts * this.stats.multiplier;
      this.keyboard.flashKeyFeedback(note.midi, 'hit');
      this._spawnHitFX(note.midi, note.hand, grade, popupColor);
      this._notifyHud();
    }

    _spawnHitFX(midi, hand, label, popupColor) {
      const geo = this.keyboard.getGeometry();
      const key = geo.byMidi[midi];
      if (!key) return;
      const x = key.centerNorm * this.width;
      const y = this.strikeY;
      const baseColor = hand === 'R' ? '#38bdf8' : '#f472b6';

      // Expanding ring shockwave
      this.shockwaves.push({ x, y, radius: 6, maxRadius: 44, alpha: 0.9, color: popupColor });

      // Lane vertical glow
      this.laneGlow.set(midi, { alpha: 0.7, color: baseColor });

      // Neon particle sparks!
      const count = this.stats.multiplier >= 4 ? 18 : 12;
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI * Math.random(); // Upward fountain
        const speed = 70 + Math.random() * 190;
        this.particles.push({
          x: x + (Math.random() - 0.5) * (key.wNorm * this.width * 0.7),
          y: y - 2,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 30,
          size: 2 + Math.random() * 3.5,
          life: 0.42 + Math.random() * 0.35,
          maxLife: 0.75,
          color: i % 3 === 0 ? popupColor : baseColor
        });
      }

      if (this.mode === 'play') {
        this._spawnPopup(midi, label, popupColor);
      }
    }

    _spawnPopup(midi, text, color) {
      const geo = this.keyboard.getGeometry();
      const key = geo.byMidi[midi];
      const x = key ? key.centerNorm * this.width : this.width / 2;
      this.popups.push({
        x: Math.max(60, Math.min(this.width - 60, x)),
        y: this.strikeY - 26,
        text,
        color,
        life: 0.72,
        maxLife: 0.72
      });
    }

    _loop(ts) {
      if (!this.running) {
        this.rafId = null;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (ts - (this.lastFrameTs || ts)) / 1000));
      this.lastFrameTs = ts;

      if (!this.paused && !this.finished && this.song) {
        this._updateSimulation(dt);
      }
      this._updateFX(dt);
      this._render();

      this.rafId = requestAnimationFrame(this._loop);
    }

    _updateSimulation(dt) {
      const bps = this._beatsPerSecond();
      const nextBeat = this.currentBeat + dt * bps;

      // Check Wait Mode pause condition before advancing past an unhit chord cluster!
      if (this.mode === 'learn') {
        const pendingDue = this.song.notes.filter(
          n => !n._hit && this._isNotePlayable(n) && n.startBeat <= nextBeat + 0.02
        );
        if (pendingDue.length > 0) {
          const earliestBeat = pendingDue[0].startBeat;
          // Gather all simultaneous notes within 0.08 beats of earliest unhit note
          this.waitingForNotes = pendingDue.filter(n => Math.abs(n.startBeat - earliestBeat) <= 0.08);
          // Clamp currentBeat smoothly right on the strike line
          this.currentBeat = Math.min(nextBeat, earliestBeat);
          this._triggerAutoNotesUpTo(this.currentBeat);
          this._updateKeyboardGuides();
          this._notifyHud();
          return;
        } else {
          this.waitingForNotes = [];
        }
      }

      this.currentBeat = nextBeat;

      // Metronome click on integer beat crossings
      if (this.metronome) {
        const beatInt = Math.floor(this.currentBeat);
        if (beatInt > this.lastMetronomeBeat) {
          this.lastMetronomeBeat = beatInt;
          const beatsPerBar = (this.song.timeSig && this.song.timeSig[0]) || 4;
          const isAccent = ((beatInt % beatsPerBar) + beatsPerBar) % beatsPerBar === 0;
          this.audio.playMetronomeClick(isAccent);
        }
      }

      // Auto-play Demo notes OR non-selected backing accompaniment hand!
      this._triggerAutoNotesUpTo(this.currentBeat);

      // In Arcade Play Mode, mark notes past the late window as MISS
      if (this.mode === 'play') {
        const missThreshold = this.currentBeat - 0.225 * bps;
        let missedAny = false;
        for (const n of this.song.notes) {
          if (!n._hit && !n._missed && this._isNotePlayable(n) && n.startBeat < missThreshold) {
            n._missed = true;
            this.stats.miss++;
            this.stats.combo = 0;
            this.stats.multiplier = 1;
            this._spawnPopup(n.midi, 'MISS', '#f87171');
            missedAny = true;
          }
        }
        if (missedAny) this._notifyHud();
      }

      // Check A-B Loop wrap-around
      if (this.loopA !== null && this.loopB !== null && this.currentBeat >= this.loopB) {
        this.seekToBeat(this.loopA);
        return;
      }

      // Check end of song
      if (this.currentBeat >= this.song.totalBeats + 1.2) {
        this._finishSong();
        return;
      }

      this._updateKeyboardGuides();
      this._notifyHud();
    }

    _triggerAutoNotesUpTo(beat) {
      const bps = this._beatsPerSecond();
      for (const n of this.song.notes) {
        if (n._autoPlayed) continue;
        if (this._isNotePlayable(n)) continue;
        if (n.startBeat <= beat) {
          n._autoPlayed = true;
          const durSec = Math.max(0.1, n.durationBeats / bps);
          const muteForMic = this.realPianoMode && this.mode !== 'demo' && this.micMuteBacking;
          if (!muteForMic) {
            const vol = this.mode === 'demo' ? n.velocity : n.velocity * 0.62;
            this.audio.noteOn(n.midi, vol, { duration: durSec });
            if (this.mode === 'demo' && this.callbacks.onSpeakerPlayback) {
              this.callbacks.onSpeakerPlayback(durSec * 1000 + 250);
            }
          }
          this.keyboard.setKeyActive(n.midi, true, this.mode === 'demo' ? n.hand : 'demo');
          if (this.mode === 'demo') {
            this._spawnHitFX(n.midi, n.hand, '', n.hand === 'R' ? '#38bdf8' : '#f472b6');
          }
          const prevT = this.autoReleaseTimers.get(n.midi);
          if (prevT) clearTimeout(prevT);
          const t = setTimeout(() => {
            if (!this.userHeldMidis.has(n.midi)) {
              this.keyboard.setKeyActive(n.midi, false);
            }
            this.autoReleaseTimers.delete(n.midi);
          }, durSec * 1000);
          this.autoReleaseTimers.set(n.midi, t);
        }
      }
    }

    _updateKeyboardGuides() {
      if (!this.song || !this.keyboard) return;
      const guides = [];
      if (this.waitingForNotes.length > 0) {
        for (const n of this.waitingForNotes) {
          guides.push({ midi: n.midi, hand: n.hand, finger: n.finger, waiting: true });
        }
      } else if (this.paused && this.currentBeat < 0) {
        // Preview starting hand position on the piano before pressing Play!
        const firstPlayable = this.song.notes.find(n => !n._hit && this._isNotePlayable(n));
        if (firstPlayable) {
          for (const n of this.song.notes) {
            if (!n._hit && this._isNotePlayable(n) && Math.abs(n.startBeat - firstPlayable.startBeat) <= 0.08) {
              guides.push({ midi: n.midi, hand: n.hand, finger: n.finger, waiting: true });
            }
          }
        }
      } else {
        // Highlight imminent playable notes arriving within next 1.15 beats
        for (const n of this.song.notes) {
          if (n._hit || n._missed || !this._isNotePlayable(n)) continue;
          const dtBeats = n.startBeat - this.currentBeat;
          if (dtBeats >= -0.15 && dtBeats <= 1.15) {
            guides.push({ midi: n.midi, hand: n.hand, finger: n.finger, waiting: dtBeats <= 0.15 });
          }
        }
      }
      this.keyboard.setTargetGuides(guides);
    }

    _finishSong() {
      this.finished = true;
      this.paused = true;
      this._clearAutoTimers();
      this.keyboard.setTargetGuides([]);

      const total = Math.max(1, this.stats.totalPlayable);
      let accuracy = 100;
      if (this.mode === 'play') {
        const weightedHits = this.stats.perfect * 1.0 + this.stats.great * 0.85 + this.stats.good * 0.6;
        accuracy = Math.round(Math.max(0, Math.min(100, (weightedHits / total) * 100)));
      } else if (this.mode === 'learn') {
        const attempts = total + this.stats.wrongPresses;
        accuracy = Math.round(Math.max(0, Math.min(100, (total / Math.max(1, attempts)) * 100)));
      }

      let stars = 1;
      if (accuracy >= 92) stars = 3;
      else if (accuracy >= 76) stars = 2;
      else if (accuracy < 45 && this.mode === 'play') stars = 0;

      const summary = {
        song: this.song,
        mode: this.mode,
        handMode: this.handMode,
        score: this.stats.score,
        accuracy,
        stars,
        maxCombo: this.stats.maxCombo,
        perfect: this.stats.perfect,
        great: this.stats.great,
        good: this.stats.good,
        miss: this.stats.miss,
        wrongPresses: this.stats.wrongPresses
      };

      if (this.mode !== 'demo') {
        if (this.callbacks.onSpeakerPlayback) {
          this.callbacks.onSpeakerPlayback(1200);
        }
        this.audio.playFeedbackSFX('fanfare');
      }
      if (this.callbacks.onSongComplete) {
        this.callbacks.onSongComplete(summary);
      }
      this._notifyHud();
    }

    _updateFX(dt) {
      // Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 320 * dt; // subtle gravity arc
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      // Shockwaves
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.radius += 160 * dt;
        sw.alpha -= 2.4 * dt;
        if (sw.alpha <= 0) this.shockwaves.splice(i, 1);
      }
      // Popups
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pop = this.popups[i];
        pop.y -= 42 * dt;
        pop.life -= dt;
        if (pop.life <= 0) this.popups.splice(i, 1);
      }
      // Lane glows
      for (const [midi, g] of this.laneGlow.entries()) {
        g.alpha -= 1.9 * dt;
        if (g.alpha <= 0) this.laneGlow.delete(midi);
      }
    }

    _notifyHud() {
      if (!this.callbacks.onHudUpdate) return;
      const total = Math.max(1, this.stats.totalPlayable);
      const progressed = Math.max(0, this.stats.hitPlayable + this.stats.miss);
      const liveAcc = progressed > 0
        ? Math.round(((this.stats.perfect + this.stats.great * 0.85 + this.stats.good * 0.6) / (progressed + (this.mode === 'learn' ? this.stats.wrongPresses : 0))) * 100)
        : 100;

      this.callbacks.onHudUpdate({
        paused: this.paused,
        finished: this.finished,
        currentBeat: this.currentBeat,
        totalBeats: this.song ? this.song.totalBeats : 1,
        score: this.stats.score,
        combo: this.stats.combo,
        maxCombo: this.stats.maxCombo,
        multiplier: this.stats.multiplier,
        accuracy: Math.max(0, Math.min(100, liveAcc)),
        waiting: this.waitingForNotes.length > 0,
        waitingNotes: this.waitingForNotes.map(n => midiToNoteName(n.midi, this.song && this.song.preferFlats)),
        loopA: this.loopA,
        loopB: this.loopB
      });
    }

    _render() {
      this.resize();
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const strikeY = this.strikeY;
      const geo = this.keyboard.getGeometry();
      const isLight = document.documentElement.getAttribute('data-theme') === 'ivory';

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // Rich studio backdrop gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      if (isLight) {
        bgGrad.addColorStop(0, '#f1ede4');
        bgGrad.addColorStop(1, '#e7e0d2');
      } else {
        bgGrad.addColorStop(0, '#090e1c');
        bgGrad.addColorStop(0.75, '#0f172a');
        bgGrad.addColorStop(1, '#131d36');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Subtle Fever Mode ambient edge glow when combo >= 25
      if (this.stats.multiplier >= 4) {
        const feverGrad = ctx.createLinearGradient(0, 0, w, 0);
        const pulse = 0.14 + Math.sin(performance.now() / 180) * 0.05;
        feverGrad.addColorStop(0, `rgba(251, 191, 36, ${pulse})`);
        feverGrad.addColorStop(0.18, 'rgba(251, 191, 36, 0)');
        feverGrad.addColorStop(0.82, 'rgba(56, 189, 248, 0)');
        feverGrad.addColorStop(1, `rgba(56, 189, 248, ${pulse})`);
        ctx.fillStyle = feverGrad;
        ctx.fillRect(0, 0, w, h);
      }

      // Draw vertical lane columns aligned with the piano keyboard!
      for (const k of geo.keys) {
        const kx = k.xNorm * w;
        const kw = k.wNorm * w;
        if (k.isBlack) {
          ctx.fillStyle = isLight ? 'rgba(15, 23, 42, 0.055)' : 'rgba(2, 6, 23, 0.34)';
          ctx.fillRect(kx, 0, kw, strikeY);
        } else {
          // Subtle octave divider on C keys
          ctx.strokeStyle = k.pc === 0
            ? (isLight ? 'rgba(30, 41, 59, 0.18)' : 'rgba(148, 163, 184, 0.18)')
            : (isLight ? 'rgba(30, 41, 59, 0.05)' : 'rgba(148, 163, 184, 0.05)');
          ctx.lineWidth = k.pc === 0 ? 1.5 : 1;
          ctx.beginPath();
          ctx.moveTo(kx, 0);
          ctx.lineTo(kx, strikeY);
          ctx.stroke();
        }
      }

      // Active user key light beams rising from the strike line!
      for (const midi of this.userHeldMidis) {
        const key = geo.byMidi[midi];
        if (!key) continue;
        const kx = key.xNorm * w;
        const kw = key.wNorm * w;
        const beam = ctx.createLinearGradient(0, strikeY, 0, strikeY - 140);
        beam.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
        beam.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = beam;
        ctx.fillRect(kx, strikeY - 140, kw, 140);
      }

      // Hit lane flashes
      for (const [midi, lg] of this.laneGlow.entries()) {
        const key = geo.byMidi[midi];
        if (!key) continue;
        const kx = key.xNorm * w;
        const kw = key.wNorm * w;
        const beam = ctx.createLinearGradient(0, strikeY, 0, strikeY - 180);
        beam.addColorStop(0, this._hexAlpha(lg.color, lg.alpha * 0.5));
        beam.addColorStop(1, this._hexAlpha(lg.color, 0));
        ctx.fillStyle = beam;
        ctx.fillRect(kx, strikeY - 180, kw, 180);
      }

      const pxPerBeat = strikeY / this.lookaheadBeats;

      if (this.song) {
        const beatsPerBar = (this.song.timeSig && this.song.timeSig[0]) || 4;
        const firstBeat = Math.max(0, Math.floor(this.currentBeat));
        const lastBeat = Math.ceil(this.currentBeat + this.lookaheadBeats + 1);

        // Draw A-B loop region shading if active
        if (this.loopA !== null && this.loopB !== null) {
          const yA = strikeY - (this.loopA - this.currentBeat) * pxPerBeat;
          const yB = strikeY - (this.loopB - this.currentBeat) * pxPerBeat;
          const topClamped = Math.max(0, yB);
          const botClamped = Math.min(strikeY, yA);
          if (botClamped > topClamped) {
            ctx.fillStyle = 'rgba(251, 191, 36, 0.06)';
            ctx.fillRect(0, topClamped, w, botClamped - topClamped);
          }
        }

        // Measure & beat horizontal grid lines
        for (let b = firstBeat; b <= lastBeat; b++) {
          const y = strikeY - (b - this.currentBeat) * pxPerBeat;
          if (y < 0 || y > strikeY) continue;
          const isBar = b % beatsPerBar === 0;
          ctx.strokeStyle = isBar
            ? (isLight ? 'rgba(30, 41, 59, 0.16)' : 'rgba(148, 163, 184, 0.18)')
            : (isLight ? 'rgba(30, 41, 59, 0.05)' : 'rgba(148, 163, 184, 0.055)');
          ctx.lineWidth = isBar ? 1.2 : 1;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();

          if (isBar) {
            ctx.fillStyle = isLight ? 'rgba(30, 41, 59, 0.42)' : 'rgba(148, 163, 184, 0.42)';
            ctx.font = '600 10px system-ui, sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText(String(Math.floor(b / beatsPerBar) + 1), 8, y - 4);
          }
        }

        // Render Falling Note Capsules!
        for (const n of this.song.notes) {
          const noteEndBeat = n.startBeat + n.durationBeats;
          if (noteEndBeat < this.currentBeat - 0.5) continue;
          if (n.startBeat > this.currentBeat + this.lookaheadBeats + 0.5) continue;

          const key = geo.byMidi[n.midi];
          if (!key) continue;

          const playable = this._isNotePlayable(n);
          const pad = key.isBlack ? 1.5 : 2.5;
          const nx = key.xNorm * w + pad;
          const nw = Math.max(8, key.wNorm * w - pad * 2);

          const bottomY = strikeY - (n.startBeat - this.currentBeat) * pxPerBeat;
          const rawHeight = Math.max(18, n.durationBeats * pxPerBeat - 3);
          const topY = bottomY - rawHeight;

          // Clip gently at strike line
          const drawBot = Math.min(strikeY + 2, bottomY);
          const drawTop = Math.max(-10, topY);
          const drawH = drawBot - drawTop;
          if (drawH <= 2) continue;

          const isWaitingNote = this.waitingForNotes.includes(n);
          const isRH = n.hand === 'R';

          ctx.save();
          if (!playable && this.mode !== 'demo') {
            ctx.globalAlpha = 0.28;
          } else if (n._missed) {
            ctx.globalAlpha = 0.25;
          } else if (n._hit) {
            ctx.globalAlpha = 0.88;
          }

          // Vibrant glossy gradient per hand & black/white distinction
          const grad = ctx.createLinearGradient(nx, drawTop, nx + nw, drawBot);
          if (isRH) {
            if (key.isBlack) {
              grad.addColorStop(0, '#0284c7');
              grad.addColorStop(1, '#38bdf8');
            } else {
              grad.addColorStop(0, '#0ea5e9');
              grad.addColorStop(1, '#67e8f9');
            }
          } else {
            if (key.isBlack) {
              grad.addColorStop(0, '#be185d');
              grad.addColorStop(1, '#f472b6');
            } else {
              grad.addColorStop(0, '#db2777');
              grad.addColorStop(1, '#fb7185');
            }
          }

          if (isWaitingNote || n._hit) {
            ctx.shadowColor = isWaitingNote ? '#fbbf24' : (isRH ? '#38bdf8' : '#f472b6');
            ctx.shadowBlur = isWaitingNote ? 18 : 12;
          }

          const radius = Math.min(8, nw / 2, drawH / 2);
          this._roundRect(ctx, nx, drawTop, nw, drawH, radius);
          ctx.fillStyle = grad;
          ctx.fill();

          // Glossy top specular edge + border
          ctx.strokeStyle = isWaitingNote
            ? '#fef08a'
            : 'rgba(255, 255, 255, 0.42)';
          ctx.lineWidth = isWaitingNote ? 2.2 : 1;
          ctx.stroke();

          // Subtle inner vertical highlight sheen
          ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
          this._roundRect(ctx, nx + 2, drawTop + 2, Math.max(2, nw * 0.28), Math.max(2, drawH - 4), 4);
          ctx.fill();

          // Finger number and/or note label inside the capsule
          if (drawH >= 20 && nw >= 14 && (playable || this.mode === 'demo')) {
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#07101f';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            const labelY = drawBot - Math.min(13, drawH / 2);
            if (this.showFingers && n.finger) {
              // Crisp finger badge circle
              const badgeR = Math.min(9.5, nw * 0.36);
              ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
              ctx.beginPath();
              ctx.arc(nx + nw / 2, labelY, badgeR, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#0f172a';
              ctx.font = `800 ${Math.round(badgeR * 1.25)}px system-ui, sans-serif`;
              ctx.fillText(String(n.finger), nx + nw / 2, labelY + 0.5);

              // Also draw note name above finger badge if capsule is tall enough
              if (drawH >= 46 && this.noteLabels !== 'off') {
                ctx.fillStyle = 'rgba(7, 16, 31, 0.85)';
                ctx.font = '700 10px system-ui, sans-serif';
                const nText = this.noteLabels === 'solfege'
                  ? midiToSolfege(n.midi)
                  : midiToPitchClass(n.midi, this.song.preferFlats);
                ctx.fillText(nText, nx + nw / 2, drawBot - 31);
              }
            } else if (this.noteLabels !== 'off') {
              ctx.fillStyle = 'rgba(7, 16, 31, 0.9)';
              ctx.font = `700 ${Math.min(11, Math.floor(nw * 0.48))}px system-ui, sans-serif`;
              const nText = this.noteLabels === 'solfege'
                ? midiToSolfege(n.midi)
                : midiToPitchClass(n.midi, this.song.preferFlats);
              ctx.fillText(nText, nx + nw / 2, labelY);
            }
          }

          ctx.restore();
        }

        // Lead-in countdown overlay ("3 - 2 - 1 - PLAY!")
        if (!this.paused && this.currentBeat < 0) {
          const countNum = Math.ceil(-this.currentBeat);
          if (countNum >= 1 && countNum <= 3) {
            ctx.save();
            ctx.fillStyle = isLight ? 'rgba(15, 23, 42, 0.78)' : 'rgba(248, 250, 252, 0.88)';
            ctx.font = '800 54px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.shadowColor = '#38bdf8';
            ctx.shadowBlur = 22;
            ctx.fillText(String(countNum), w / 2, strikeY * 0.45);
            ctx.restore();
          }
        }
      }

      // Luminous Strike Line right above the piano keyboard
      const strikeGrad = ctx.createLinearGradient(0, strikeY - 4, 0, strikeY + 4);
      strikeGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      strikeGrad.addColorStop(0.5, this.waitingForNotes.length > 0 ? 'rgba(251, 191, 36, 0.95)' : 'rgba(56, 189, 248, 0.85)');
      strikeGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = strikeGrad;
      ctx.fillRect(0, strikeY - 4, w, 8);

      ctx.strokeStyle = this.waitingForNotes.length > 0 ? '#fde047' : '#bae6fd';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, strikeY);
      ctx.lineTo(w, strikeY);
      ctx.stroke();

      // Draw Shockwaves
      for (const sw of this.shockwaves) {
        ctx.save();
        ctx.strokeStyle = this._hexAlpha(sw.color, Math.max(0, sw.alpha));
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, Math.PI, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Draw Spark Particles
      for (const p of this.particles) {
        const a = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.fillStyle = this._hexAlpha(p.color, a);
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a + 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw Floating Judgment Popups
      for (const pop of this.popups) {
        const a = Math.max(0, Math.min(1, pop.life / pop.maxLife * 1.4));
        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = '800 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = pop.color;
        ctx.shadowColor = 'rgba(0,0,0,0.65)';
        ctx.shadowBlur = 6;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      // Wait Mode floating hint pill right above the strike line
      if (this.waitingForNotes.length > 0 && !this.paused) {
        const names = this.waitingForNotes
          .map(n => midiToNoteName(n.midi, this.song && this.song.preferFlats))
          .join(' + ');
        const msg = this.realPianoMode
          ? `🎤 Listening — Play ${names} on your piano`
          : `Press ${names} to continue`;
        ctx.save();
        ctx.font = '700 13px system-ui, sans-serif';
        const tw = ctx.measureText(msg).width + 28;
        const bx = w / 2 - tw / 2;
        const by = 14;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
        ctx.lineWidth = 1.5;
        this._roundRect(ctx, bx, by, tw, 30, 15);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(msg, w / 2, by + 15);
        ctx.restore();
      }

      ctx.restore();

      // Keep the synced live Grand Staff updated every frame!
      if (this.staff && this.song) {
        this.staff.renderScrolling(this.song, this.currentBeat, this.handMode, this.userHeldMidis);
      }
    }

    _roundRect(ctx, x, y, w, h, r) {
      const rr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
    }

    _hexAlpha(hex, alpha) {
      if (!hex || hex[0] !== '#') return `rgba(56, 189, 248, ${alpha})`;
      const c = hex.length === 4
        ? '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3]
        : hex;
      const r = parseInt(c.slice(1, 3), 16);
      const g = parseInt(c.slice(3, 5), 16);
      const b = parseInt(c.slice(5, 7), 16);
      return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
    }
  }

  global.KeyFlow = global.KeyFlow || {};
  global.KeyFlow.Highway = { HighwayEngine };
})(typeof window !== 'undefined' ? window : globalThis);
