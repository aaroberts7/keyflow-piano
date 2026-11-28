/**
 * KeyFlow Piano - Interactive Skill Arcade Mini-Games
 * 1. Sight-Reading Sprint (Grand Staff note recognition under time or Zen mode)
 * 2. Chord Dojo (Play target chords across inversions with optional key hints)
 * 3. Ear Echo (Musical Simon / relative-pitch melody memory trainer)
 */
(function (global) {
  'use strict';

  const {
    NOTE_NAMES_SHARP,
    CHORD_PATTERNS,
    isBlackKey,
    midiToNoteName
  } = global.KeyFlow.Theory;

  class TrainersController {
    constructor(deps) {
      this.audio = deps.audio;
      this.keyboard = deps.keyboard;
      this.storage = deps.storage;
      this.sightStaff = deps.sightStaff;
      this.onUpdateUI = deps.onUpdateUI || (() => {});
      this.onSpeakerPlayback = deps.onSpeakerPlayback || (() => {});
      this.realPianoMode = false;

      this.activeGame = 'sight'; // 'sight' | 'chord' | 'ear'
      this.isActiveView = false;

      // ---- Sight-Reading State ----
      this.sight = {
        clef: 'treble',       // 'treble' | 'bass' | 'grand'
        includeAccidentals: false,
        timed: true,
        running: false,
        timeLeft: 60,
        score: 0,
        streak: 0,
        bestStreak: 0,
        correct: 0,
        wrong: 0,
        targetMidi: 60,
        feedback: 'Press Start or play the note shown on the staff!',
        feedbackType: 'neutral',
        timerId: null
      };

      // ---- Chord Dojo State ----
      this.chord = {
        tier: 1, // 1 = Major/Minor, 2 = +7th/Sus/Dim, 3 = All
        showHint: true,
        score: 0,
        streak: 0,
        cleared: 0,
        target: null,         // { name, symbol, rootPc, intervals, requiredPcs, exampleMidis, hint }
        heldMidis: new Set(),
        feedback: 'Play all notes of the chord together!',
        feedbackType: 'neutral',
        advancing: false
      };

      // ---- Ear Echo State ----
      this.ear = {
        mode: 'c5',           // 'c5' (C4-G4) | 'octave' (C4-C5) | 'chromatic'
        round: 1,
        bestRound: this.storage.state.trainerStats.earBestRound || 0,
        sequence: [],
        userIndex: 0,
        phase: 'idle',        // 'idle' | 'playing' | 'listening' | 'success' | 'fail'
        feedback: 'Click Start Round, listen closely, then echo the melody back!',
        feedbackType: 'neutral',
        playTimers: []
      };

      this._pickNextSightTarget(false);
      this._pickNextChord(false);
    }

    enterView(gameId) {
      this.isActiveView = true;
      if (gameId) this.activeGame = gameId;
      this.keyboard.clearAllStates();
      this._refreshGuides();
      this._renderSightStaff();
      this.onUpdateUI(this.getSnapshot());
    }

    leaveView() {
      this.isActiveView = false;
      this._stopSightTimer();
      this._clearEarTimers();
      this.keyboard.setTargetGuides([]);
    }

    syncFromStorage() {
      this._stopSightTimer();
      this._clearEarTimers();
      this.sight.running = false;
      this.sight.score = 0;
      this.sight.streak = 0;
      this.sight.bestStreak = 0;
      this.sight.correct = 0;
      this.sight.wrong = 0;
      this.sight.timeLeft = 60;
      this.chord.score = 0;
      this.chord.streak = 0;
      this.chord.cleared = 0;
      this.ear.round = 1;
      this.ear.phase = 'idle';
      this.ear.sequence = [];
      this.ear.userIndex = 0;
      this.ear.bestRound = (this.storage.state.trainerStats && this.storage.state.trainerStats.earBestRound) || 0;
      this.onUpdateUI(this.getSnapshot());
    }

    selectGame(gameId) {
      this._stopSightTimer();
      this._clearEarTimers();
      this.sight.running = false;
      this.ear.phase = 'idle';
      this.activeGame = gameId;
      this.keyboard.clearAllStates();
      this._refreshGuides();
      this._renderSightStaff();
      this.onUpdateUI(this.getSnapshot());
    }

    // =========================================================================
    // 1. SIGHT-READING SPRINT
    // =========================================================================
    configureSight(opts = {}) {
      if (opts.clef) this.sight.clef = opts.clef;
      if (opts.includeAccidentals !== undefined) this.sight.includeAccidentals = !!opts.includeAccidentals;
      if (opts.timed !== undefined) this.sight.timed = !!opts.timed;
      this._pickNextSightTarget(true);
    }

    startSightSprint() {
      this._stopSightTimer();
      this.sight.score = 0;
      this.sight.streak = 0;
      this.sight.bestStreak = 0;
      this.sight.correct = 0;
      this.sight.wrong = 0;
      this.sight.timeLeft = 60;
      this.sight.running = true;
      this.sight.feedback = 'Go! Play the note on the staff!';
      this.sight.feedbackType = 'neutral';
      this._pickNextSightTarget(false);

      if (this.sight.timed) {
        this.sight.timerId = setInterval(() => {
          this.sight.timeLeft--;
          if (this.sight.timeLeft <= 0) {
            this.sight.timeLeft = 0;
            this._finishSightSprint();
          }
          this.onUpdateUI(this.getSnapshot());
        }, 1000);
      }
      this._renderSightStaff();
      this.onUpdateUI(this.getSnapshot());
    }

    _finishSightSprint() {
      this._stopSightTimer();
      this.sight.running = false;
      const stats = this.storage.state.trainerStats;
      if (this.sight.score > (stats.sightBest || 0)) stats.sightBest = this.sight.score;
      if (this.sight.bestStreak > (stats.sightStreak || 0)) stats.sightStreak = this.sight.bestStreak;
      const xp = Math.min(200, this.sight.correct * 8 + this.sight.bestStreak * 3);
      if (xp > 0) this.storage.addXP(xp);
      this.sight.feedback = `Time's up! Score ${this.sight.score} (${this.sight.correct} notes, +${xp} XP)!`;
      this.sight.feedbackType = 'success';
      this.audio.playFeedbackSFX('fanfare');
      this.onUpdateUI(this.getSnapshot());
    }

    _stopSightTimer() {
      if (this.sight.timerId) {
        clearInterval(this.sight.timerId);
        this.sight.timerId = null;
      }
    }

    showSightHint() {
      if (!this.sight.targetMidi) return;
      this.keyboard.setTargetGuides([{
        midi: this.sight.targetMidi,
        hand: this.sight.targetMidi >= 60 ? 'R' : 'L',
        waiting: true
      }]);
      this.sight.feedback = `Hint: That note is ${midiToNoteName(this.sight.targetMidi)}!`;
      this.sight.feedbackType = 'neutral';
      this.onUpdateUI(this.getSnapshot());
    }

    _pickNextSightTarget(emit = true) {
      let minM = 60, maxM = 79; // Treble: C4..G5
      if (this.sight.clef === 'bass') {
        minM = 48; maxM = 62; // Bass: C3..D4
      } else if (this.sight.clef === 'grand') {
        minM = 48; maxM = 79; // C3..G5
      }
      const candidates = [];
      for (let m = minM; m <= maxM; m++) {
        if (!this.sight.includeAccidentals && isBlackKey(m)) continue;
        if (m !== this.sight.targetMidi) candidates.push(m);
      }
      this.sight.targetMidi = candidates[Math.floor(Math.random() * candidates.length)] || 60;
      if (this.isActiveView && this.activeGame === 'sight') {
        this.keyboard.setTargetGuides([]);
        this._renderSightStaff();
      }
      if (emit) this.onUpdateUI(this.getSnapshot());
    }

    _renderSightStaff() {
      if (!this.sightStaff || this.activeGame !== 'sight') return;
      const col = this.sight.feedbackType === 'success'
        ? '#34d399'
        : (this.sight.feedbackType === 'error' ? '#f87171' : '#38bdf8');
      this.sightStaff.renderStatic([this.sight.targetMidi], {
        clef: this.sight.clef,
        color: col,
        glow: true
      });
    }

    // =========================================================================
    // 2. CHORD DOJO
    // =========================================================================
    configureChord(opts = {}) {
      if (opts.tier !== undefined) this.chord.tier = opts.tier;
      if (opts.showHint !== undefined) this.chord.showHint = !!opts.showHint;
      if (opts.tier !== undefined) {
        this._pickNextChord(false);
      }
      this._refreshGuides();
      this.onUpdateUI(this.getSnapshot());
    }

    skipChord() {
      this.chord.streak = 0;
      this.chord.feedback = `Skipped! Next chord ready.`;
      this.chord.feedbackType = 'neutral';
      this._pickNextChord(true);
    }

    previewTargetChord() {
      if (!this.chord.target) return;
      this.onSpeakerPlayback(1350);
      this.chord.target.exampleMidis.forEach((m, idx) => {
        setTimeout(() => {
          this.audio.noteOn(m, 0.78, { duration: 0.9 });
          this.keyboard.flashKeyFeedback(m, 'hit');
        }, idx * 70);
      });
    }

    _pickNextChord(emit = true) {
      const allowedRoots = this.chord.tier === 1
        ? [0, 2, 4, 5, 7, 9] // C, D, E, F, G, A (friendly keys first!)
        : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
      const allowedPatterns = CHORD_PATTERNS.filter(
        p => p.tier <= this.chord.tier && p.intervals.length >= 3
      );

      let rootPc, pat, symbol;
      let guard = 0;
      do {
        rootPc = allowedRoots[Math.floor(Math.random() * allowedRoots.length)];
        pat = allowedPatterns[Math.floor(Math.random() * allowedPatterns.length)];
        symbol = NOTE_NAMES_SHARP[rootPc] + pat.short;
        guard++;
      } while (this.chord.target && symbol === this.chord.target.symbol && guard < 12);

      const baseMidi = 60 + rootPc - (rootPc >= 8 ? 12 : 0); // Keep comfortable around C4
      const exampleMidis = pat.intervals.map(iv => baseMidi + iv);
      const requiredPcs = pat.intervals.map(iv => (rootPc + iv) % 12);

      this.chord.target = {
        name: NOTE_NAMES_SHARP[rootPc] + ' ' + pat.suffix,
        symbol,
        rootPc,
        hint: pat.hint,
        requiredPcs,
        noteLabels: requiredPcs.map(pc => NOTE_NAMES_SHARP[pc]),
        exampleMidis
      };
      this.chord.advancing = false;
      this._refreshGuides();
      if (emit) this.onUpdateUI(this.getSnapshot());
    }

    // =========================================================================
    // 3. EAR ECHO (Musical Simon)
    // =========================================================================
    configureEar(opts = {}) {
      if (opts.mode) {
        this.ear.mode = opts.mode;
        this.ear.round = 1;
        this.ear.phase = 'idle';
        this.ear.sequence = [];
        this.ear.feedback = 'Range updated! Click Start Round to listen.';
        this.ear.feedbackType = 'neutral';
        this.onUpdateUI(this.getSnapshot());
      }
    }

    startEarRound(resetToOne = false) {
      this._clearEarTimers();
      if (resetToOne || this.ear.phase === 'fail') {
        this.ear.round = 1;
      }
      const pool = this._getEarPool();
      const length = Math.min(10, this.ear.round + 1); // Round 1 = 2 notes, Round 2 = 3 notes...
      const seq = [];
      for (let i = 0; i < length; i++) {
        // Keep melodic leaps pleasant & musical!
        if (i === 0) {
          seq.push(pool[0]); // Anchor often near tonic or random
          if (Math.random() > 0.45) {
            seq[0] = pool[Math.floor(Math.random() * pool.length)];
          }
        } else {
          const prevIdx = pool.indexOf(seq[i - 1]);
          const minIdx = Math.max(0, prevIdx - 3);
          const maxIdx = Math.min(pool.length - 1, prevIdx + 3);
          const nextIdx = minIdx + Math.floor(Math.random() * (maxIdx - minIdx + 1));
          seq.push(pool[nextIdx]);
        }
      }

      this.ear.sequence = seq;
      this.ear.userIndex = 0;
      this.replayEarSequence(false);
    }

    replayEarSequence(peekKeys = false) {
      if (!this.ear.sequence.length) {
        this.startEarRound(true);
        return;
      }
      this._clearEarTimers();
      this.ear.phase = 'playing';
      this.ear.userIndex = 0;
      this.ear.feedback = `Listen carefully (${this.ear.sequence.length} notes)...`;
      this.ear.feedbackType = 'neutral';
      this.onUpdateUI(this.getSnapshot());

      const stepMs = 560;
      const totalPlaybackMs = 380 + this.ear.sequence.length * stepMs + 280;
      this.onSpeakerPlayback(totalPlaybackMs);
      this.ear.sequence.forEach((midi, idx) => {
        const t = setTimeout(() => {
          this.audio.noteOn(midi, 0.85, { duration: 0.45 });
          if (peekKeys) {
            this.keyboard.flashKeyFeedback(midi, 'hit');
          }
        }, 320 + idx * stepMs);
        this.ear.playTimers.push(t);
      });

      const endT = setTimeout(() => {
        this.ear.phase = 'listening';
        this.ear.feedback = 'Your turn! Play back the melody by ear.';
        this.ear.feedbackType = 'neutral';
        this.onUpdateUI(this.getSnapshot());
      }, 380 + this.ear.sequence.length * stepMs);
      this.ear.playTimers.push(endT);
    }

    _getEarPool() {
      if (this.ear.mode === 'c5') return [60, 62, 64, 65, 67]; // C4..G4
      if (this.ear.mode === 'octave') return [60, 62, 64, 65, 67, 69, 71, 72]; // C4..C5 major
      return [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72]; // Chromatic
    }

    _clearEarTimers() {
      this.ear.playTimers.forEach(t => clearTimeout(t));
      this.ear.playTimers = [];
    }

    // =========================================================================
    // SHARED INPUT ROUTING
    // =========================================================================
    handleNoteOn(midi) {
      if (!this.isActiveView) return;

      if (this.activeGame === 'sight') {
        this._handleSightInput(midi);
      } else if (this.activeGame === 'chord') {
        this.chord.heldMidis.add(midi);
        this._handleChordInput();
      } else if (this.activeGame === 'ear') {
        this._handleEarInput(midi);
      }
    }

    handleNoteOff(midi) {
      this.chord.heldMidis.delete(midi);
    }

    _handleSightInput(midi) {
      if (!this.sight.running && this.sight.timed) {
        // Auto-start sprint on first note!
        this.startSightSprint();
      }

      if (midi === this.sight.targetMidi) {
        this.sight.correct++;
        this.sight.streak++;
        if (this.sight.streak > this.sight.bestStreak) this.sight.bestStreak = this.sight.streak;
        const pts = 100 + Math.min(200, this.sight.streak * 15);
        this.sight.score += pts;
        this.sight.feedback = `Spot on! ${midiToNoteName(midi)} (+${pts})`;
        this.sight.feedbackType = 'success';
        this.keyboard.flashKeyFeedback(midi, 'hit');
        if (this.sight.streak >= 10) {
          this.storage.unlockAchievement('sight_10');
        }
        if (!this.sight.timed) {
          this.storage.addXP(8);
        }
        this._renderSightStaff();
        this.onUpdateUI(this.getSnapshot());
        setTimeout(() => {
          if (this.isActiveView && this.activeGame === 'sight') {
            this.sight.feedbackType = 'neutral';
            this._pickNextSightTarget(true);
          }
        }, 210);
      } else {
        this.sight.wrong++;
        this.sight.streak = 0;
        const dir = midi < this.sight.targetMidi ? 'higher' : 'lower';
        this.sight.feedback = `You played ${midiToNoteName(midi)} — try ${dir}!`;
        this.sight.feedbackType = 'error';
        this.keyboard.flashKeyFeedback(midi, 'wrong');
        if (!this.realPianoMode) this.audio.playFeedbackSFX('wrong');
        this._renderSightStaff();
        this.onUpdateUI(this.getSnapshot());
      }
    }

    _handleChordInput() {
      if (!this.chord.target || this.chord.advancing) return;
      const heldPcs = new Set(Array.from(this.chord.heldMidis).map(m => ((m % 12) + 12) % 12));
      const req = this.chord.target.requiredPcs;

      const allReqPresent = req.every(pc => heldPcs.has(pc));
      const noExtraWrong = Array.from(heldPcs).every(pc => req.includes(pc));

      if (allReqPresent && noExtraWrong) {
        this.chord.advancing = true;
        this.chord.cleared++;
        this.chord.streak++;
        const pts = 150 + this.chord.tier * 50 + Math.min(150, this.chord.streak * 20);
        this.chord.score += pts;
        this.chord.feedback = `Nailed ${this.chord.target.name}! (+${pts})`;
        this.chord.feedbackType = 'success';
        this.chord.heldMidis.forEach(m => this.keyboard.flashKeyFeedback(m, 'hit'));
        if (!this.realPianoMode) {
          this.audio.playFeedbackSFX('success');
        } else {
          this.onSpeakerPlayback(650);
        }

        const ts = this.storage.state.trainerStats;
        ts.chordTotal = (ts.chordTotal || 0) + 1;
        if (this.chord.score > (ts.chordBest || 0)) ts.chordBest = this.chord.score;
        this.storage.addXP(15 + this.chord.tier * 5);
        if (this.chord.cleared >= 10 || ts.chordTotal >= 10) {
          this.storage.unlockAchievement('chord_10');
        }

        this.onUpdateUI(this.getSnapshot());
        setTimeout(() => {
          if (this.isActiveView && this.activeGame === 'chord') {
            this.chord.feedback = 'Play all notes of the chord together!';
            this.chord.feedbackType = 'neutral';
            this._pickNextChord(true);
          }
        }, 680);
      } else {
        this.onUpdateUI(this.getSnapshot());
      }
    }

    _handleEarInput(midi) {
      if (this.ear.phase !== 'listening') return;
      const expected = this.ear.sequence[this.ear.userIndex];
      if (midi === expected) {
        this.keyboard.flashKeyFeedback(midi, 'hit');
        this.ear.userIndex++;
        if (this.ear.userIndex >= this.ear.sequence.length) {
          // Round conquered!
          this.ear.phase = 'success';
          const completedRound = this.ear.round;
          if (completedRound > this.ear.bestRound) {
            this.ear.bestRound = completedRound;
            this.storage.state.trainerStats.earBestRound = completedRound;
          }
          const xp = 20 + completedRound * 10;
          this.storage.addXP(xp);
          if (completedRound >= 5) {
            this.storage.unlockAchievement('ear_5');
          }
          this.ear.feedback = `Round ${completedRound} Cleared! (+${xp} XP) Get ready for Round ${completedRound + 1}...`;
          this.ear.feedbackType = 'success';
          this.onSpeakerPlayback(700);
          this.audio.playFeedbackSFX('success');
          this.ear.round++;
          this.onUpdateUI(this.getSnapshot());

          const nextT = setTimeout(() => {
            if (this.isActiveView && this.activeGame === 'ear') {
              this.startEarRound(false);
            }
          }, 1250);
          this.ear.playTimers.push(nextT);
        } else {
          this.ear.feedback = `Nice! ${this.ear.userIndex} / ${this.ear.sequence.length} notes matched...`;
          this.ear.feedbackType = 'success';
          this.onUpdateUI(this.getSnapshot());
        }
      } else {
        this.ear.phase = 'fail';
        this.keyboard.flashKeyFeedback(midi, 'wrong');
        if (!this.realPianoMode) this.audio.playFeedbackSFX('wrong');
        this.ear.feedback = `Oops! Expected ${midiToNoteName(expected)} (you played ${midiToNoteName(midi)}). Click Replay or Start Over!`;
        this.ear.feedbackType = 'error';
        this.onUpdateUI(this.getSnapshot());
      }
    }

    _refreshGuides() {
      if (!this.isActiveView) return;
      if (this.activeGame === 'chord' && this.chord.showHint && this.chord.target) {
        const guides = this.chord.target.exampleMidis.map(m => ({
          midi: m,
          hand: 'R',
          waiting: true
        }));
        this.keyboard.setTargetGuides(guides);
      } else {
        this.keyboard.setTargetGuides([]);
      }
    }

    getSnapshot() {
      const heldPcs = new Set(Array.from(this.chord.heldMidis).map(m => ((m % 12) + 12) % 12));
      return {
        activeGame: this.activeGame,
        sight: {
          clef: this.sight.clef,
          includeAccidentals: this.sight.includeAccidentals,
          timed: this.sight.timed,
          running: this.sight.running,
          timeLeft: this.sight.timeLeft,
          score: this.sight.score,
          streak: this.sight.streak,
          bestStreak: this.sight.bestStreak,
          correct: this.sight.correct,
          feedback: this.sight.feedback,
          feedbackType: this.sight.feedbackType
        },
        chord: {
          tier: this.chord.tier,
          showHint: this.chord.showHint,
          score: this.chord.score,
          streak: this.chord.streak,
          cleared: this.chord.cleared,
          target: this.chord.target,
          matchedPcs: heldPcs,
          feedback: this.chord.feedback,
          feedbackType: this.chord.feedbackType
        },
        ear: {
          mode: this.ear.mode,
          round: this.ear.round,
          bestRound: this.ear.bestRound,
          length: this.ear.sequence.length,
          userIndex: this.ear.userIndex,
          phase: this.ear.phase,
          feedback: this.ear.feedback,
          feedbackType: this.ear.feedbackType
        }
      };
    }
  }

  global.KeyFlow = global.KeyFlow || {};
  global.KeyFlow.Trainers = { TrainersController };
})(typeof window !== 'undefined' ? window : globalThis);
