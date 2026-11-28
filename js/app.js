/**
 * KeyFlow Piano Studio — Main Application Controller
 * Orchestrates Views, Highway Engine, Interactive Keyboard, Grand Staff,
 * Skill Arcade Trainers, Free Play Studio, Web MIDI, QWERTY Input, and Gamification.
 */
(function (global) {
  'use strict';

  const KF = global.KeyFlow;
  const {
    Theory,
    MidiParser,
    Storage,
    Audio,
    Midi,
    Mic,
    Songs,
    Staff,
    Keyboard,
    Highway,
    Chords,
    Trainers
  } = KF;

  class KeyFlowApp {
    constructor() {
      this.storage = new Storage.StorageManager();
      this.audio = new Audio.PianoAudioEngine();
      this.activeView = 'play';
      this.currentSong = null;
      this.libraryFilterDiff = 'all';
      this.academyTrackFilter = 'all'; // 'all' | 'foundation' | 'advanced'
      this.librarySearch = '';
      this.realPianoMode = false;
      this.customMidis = this.storage.loadCustomMidis();
      this.autoRangeOverride = null; // { startMidi, endMidi } when playing wide custom MIDI files
      this.pendingResetScope = null;
      this.editingUserId = null;
      this.selectedFormAvatar = Storage.AVATARS[0];
      this.selectedFormColor = Storage.PROFILE_COLORS[0];
      this.pendingDeleteUserId = null;

      // Live active inputs tracking (prevents stuck keys across MIDI/QWERTY/pointer)
      this.heldKeysBySource = new Map(); // midi -> Set of sources
      this.heldQwertyCodes = new Map();  // e.code -> midi
      this.keyMap = { codeToMidi: {}, midiToLabel: {} };

      // Free Play recording state
      this.fpRecording = false;
      this.fpRecStart = 0;
      this.fpRecEvents = [];
      this.fpPlayTimers = [];

      // DOM elements cache
      this.$ = (id) => document.getElementById(id);

      this._initComponents();
      this._applyAllSettings();
      this._bindGlobalEvents();
      this._bindPlayControls();
      this._bindLibraryControls();
      this._bindMidiUploadControls();
      this._bindChordsControls();
      this._bindTrainerControls();
      this._bindFreePlayControls();
      this._bindModalsAndSettings();
      this._initMidi();
      this._initMic();
      this._initDesktopBridge();
      this._initPWA();

      // Render initial library & profile UI
      this._renderHeaderProfile();
      this._renderLibrary();

      // Load an iconic starter piece so user can start playing immediately!
      const starter = Songs.getById('ode-to-joy') || Songs.SONGS[0];
      this.openSongInPlayer(starter, { mode: 'learn', handMode: 'right', autoPlay: false });

      // Optional deep-link view parameter (e.g., ?view=chords or ?view=library)
      try {
        const vParam = new URLSearchParams(global.location.search).get('view');
        if (vParam && ['play', 'library', 'chords', 'trainers', 'freeplay'].includes(vParam)) {
          this.switchView(vParam);
        }
      } catch (_) {}

      // Periodic practice time counter
      setInterval(() => {
        if (this.activeView === 'play' && this.highway && !this.highway.paused) {
          this.storage.addPracticeSeconds(5);
        }
      }, 5000);
    }

    _initComponents() {
      // Docked Interactive Keyboard
      this.keyboard = new Keyboard.PianoKeyboard(this.$('piano-keyboard'), {
        onNoteOn: (midi, vel, src) => this.handleNoteOn(midi, vel, src),
        onNoteOff: (midi, src) => this.handleNoteOff(midi, src)
      });

      // Live Grand Staff renderers
      this.playStaff = new Staff.GrandStaffRenderer(this.$('play-staff-canvas'), { mode: 'scrolling' });
      this.chordStaff = new Staff.GrandStaffRenderer(this.$('chord-staff-canvas'), { mode: 'static' });
      this.sightStaff = new Staff.GrandStaffRenderer(this.$('sight-staff-canvas'), { mode: 'static' });
      this.freePlayStaff = new Staff.GrandStaffRenderer(this.$('freeplay-staff-canvas'), { mode: 'static' });

      // Learn All Chords Encyclopedia Controller
      this.chordExplorer = new Chords.ChordExplorerController({
        audio: this.audio,
        keyboard: this.keyboard,
        storage: this.storage,
        staff: this.chordStaff,
        onUpdateUI: (snap) => this._renderChordsUI(snap),
        onSpeakerPlayback: (ms) => {
          if (this.mic && this.realPianoMode) this.mic.suspendFor(ms);
        }
      });

      // Falling-Notes Highway Engine
      this.highway = new Highway.HighwayEngine(this.$('highway-canvas'), {
        audio: this.audio,
        keyboard: this.keyboard,
        staff: this.playStaff,
        callbacks: {
          onHudUpdate: (hud) => this._updatePlayHud(hud),
          onSongComplete: (summary) => this._handleSongComplete(summary),
          onSpeakerPlayback: (ms) => {
            if (this.mic && this.realPianoMode) this.mic.suspendFor(ms);
          }
        }
      });

      // Skill Arcade Mini-Games
      this.trainers = new Trainers.TrainersController({
        audio: this.audio,
        keyboard: this.keyboard,
        storage: this.storage,
        sightStaff: this.sightStaff,
        onUpdateUI: (snap) => this._renderTrainerUI(snap),
        onSpeakerPlayback: (ms) => {
          if (this.mic && this.realPianoMode) this.mic.suspendFor(ms);
        }
      });

      // Listen to storage events (achievements, rank ups, user switches, resets)
      this.storage.onChange((state, ev) => {
        this._renderHeaderProfile();
        if (ev && ev.type === 'achievement') {
          this.showToast(ev.achievement.icon, 'Achievement Unlocked!', `${ev.achievement.title} (+${ev.achievement.xp} XP)`);
        } else if (ev && ev.type === 'levelup') {
          this.showToast(ev.rank.badge, 'Rank Up!', `You are now a ${ev.rank.title}!`);
        } else if (ev && (ev.type === 'user-switched' || ev.type === 'stats-reset')) {
          this._refreshAfterUserOrReset();
        }
      });
    }

    _initMidi() {
      this.midi = new Midi.MidiController({
        onNoteOn: (midi, vel) => this.handleNoteOn(midi, vel, 'midi'),
        onNoteOff: (midi) => this.handleNoteOff(midi, 'midi'),
        onSustain: (on) => this._setSustain(on),
        onStatusChange: (info) => {
          const btn = this.$('midi-status-btn');
          const txt = this.$('midi-status-text');
          if (info.status === 'connected') {
            btn.classList.add('connected');
            txt.textContent = info.devices[0].slice(0, 18);
            this.showToast('🎹', 'MIDI Connected', info.devices.join(', '));
          } else if (info.status === 'ready') {
            btn.classList.remove('connected');
            txt.textContent = 'MIDI Ready';
          } else {
            btn.classList.remove('connected');
            txt.textContent = 'QWERTY / Touch';
          }
        }
      });
      this.midi.init();
    }

    _initMic() {
      this.mic = new Mic.AcousticPianoListener({
        onNoteOn: (midi, vel) => this.handleNoteOn(midi, vel, 'mic'),
        onNoteOff: (midi) => this.handleNoteOff(midi, 'mic'),
        onMeter: (m) => this._updateMicMeter(m),
        onStatusChange: (info) => this._handleMicStatus(info)
      });

      const s = this.storage.getSettings();
      this.mic.setSensitivity(s.micSensitivity);
      this.mic.setA4Hz(s.micA4Hz);

      this.$('mic-mode-btn').addEventListener('click', () => this.toggleRealPianoMode());
      this.$('btn-mic-stop').addEventListener('click', () => this.setRealPianoMode(false));
      this.$('btn-mic-calibrate').addEventListener('click', () => {
        if (this.mic && this.realPianoMode) {
          this.mic.calibrateNoiseFloor(1400);
          this.showToast('🎚️', 'Calibrating Room', 'Stay quiet for 1.4 seconds while KeyFlow measures background noise...');
        }
      });

      const sensSlider = this.$('mic-sens-slider');
      sensSlider.addEventListener('input', () => {
        const val = parseInt(sensSlider.value, 10);
        this.storage.updateSetting('micSensitivity', val);
        this._applyAllSettings();
      });

      this.$('btn-mic-backing').addEventListener('click', () => {
        const nextMute = !this.storage.getSettings().micMuteBacking;
        this.storage.updateSetting('micMuteBacking', nextMute);
        this._applyAllSettings();
        this.showToast(
          nextMute ? '🔇' : '🎧',
          nextMute ? 'Backing Muted' : 'Headphones Backing ON',
          nextMute ? 'Speakers stay silent to prevent mic echo.' : 'Use headphones so backing audio does not leak into your mic!'
        );
      });
    }

    async toggleRealPianoMode() {
      await this.setRealPianoMode(!this.realPianoMode);
    }

    async setRealPianoMode(enable) {
      if (enable) {
        if (global.KeyFlowDesktop && typeof global.KeyFlowDesktop.requestMicPermission === 'function') {
          const granted = await global.KeyFlowDesktop.requestMicPermission();
          if (!granted) {
            this.showToast('🎤', 'Microphone Permission Needed', 'Please grant microphone access in System Settings to use Real Piano Mode.');
            return;
          }
        }
        const res = await this.mic.start();
        if (!res.ok) {
          this.showToast('🎤', 'Microphone Unavailable', res.reason);
          return;
        }
        this.realPianoMode = true;
        this.audio.stopAll();
        // If in Listen (Demo) mode, switch directly into Wait Mode so real piano notes drive progression!
        if (this.activeView === 'play' && this.highway.mode === 'demo') {
          this.highway.setMode('learn');
          this._syncPlayToolbarButtons();
        }
        this.showToast('🎤', 'Real Piano Mode Active', 'Play your real piano! Game synth is muted so only your piano sounds.');
      } else {
        this.realPianoMode = false;
        this.mic.stop();
      }

      this.$('mic-mode-btn').classList.toggle('active', this.realPianoMode);
      this.$('mic-mode-label').textContent = this.realPianoMode ? '🎤 Real Piano ON' : '🎤 Real Piano';
      this.$('mic-monitor-bar').classList.toggle('open', this.realPianoMode);
      this.trainers.realPianoMode = this.realPianoMode;
      if (this.chordExplorer) this.chordExplorer.realPianoMode = this.realPianoMode;
      this._applyAllSettings();
    }

    _handleMicStatus(info) {
      const badge = this.$('mic-live-badge');
      if (!badge) return;
      if (info.status === 'calibrating') {
        badge.textContent = '● CALIBRATING...';
        badge.classList.add('calibrating');
      } else if (info.status === 'listening') {
        badge.textContent = '● LISTENING';
        badge.classList.remove('calibrating');
      }
    }

    _updateMicMeter(m) {
      const fill = this.$('mic-vu-fill');
      const pill = this.$('mic-detected-pill');
      const thresh = this.$('mic-thresh-mark');
      if (fill) fill.style.width = Math.round(Math.min(1, m.level) * 100) + '%';
      if (thresh) thresh.style.left = Math.round(Math.max(5, Math.min(92, m.thresholdNorm * 75))) + '%';
      if (!pill) return;

      if (m.calibrating) {
        pill.textContent = 'Measuring quiet room noise...';
        pill.classList.remove('hearing');
      } else if (m.suspended) {
        pill.textContent = 'Paused during playback...';
        pill.classList.remove('hearing');
      } else if (m.detected && m.detected.length > 0) {
        const txt = m.detected.map(d => {
          const name = Theory.midiToNoteName(d.midi);
          if (m.detected.length === 1) {
            const sign = d.cents > 0 ? '+' : '';
            return `${name} (${sign}${d.cents}¢)`;
          }
          return name;
        }).join(' + ');
        pill.textContent = `Heard: ${txt}`;
        pill.classList.add('hearing');
      } else {
        pill.textContent = 'Listening for piano notes...';
        pill.classList.remove('hearing');
      }
    }

    // =========================================================================
    // CENTRALIZED NOTE INPUT PIPELINE (MIDI + QWERTY + MOUSE + MULTI-TOUCH)
    // =========================================================================
    handleNoteOn(midi, velocity = 0.85, source = 'pointer') {
      if (midi < 21 || midi > 108) return;
      this.audio.ensureContext();

      if (!this.heldKeysBySource.has(midi)) {
        this.heldKeysBySource.set(midi, new Set());
      }
      const sources = this.heldKeysBySource.get(midi);
      const alreadyHeldBySame = sources.has(source);
      sources.add(source);
      if (alreadyHeldBySame && source === 'qwerty') return;

      // Determine visual hand color
      const hand = midi >= 60 ? 'R' : 'L';

      // In Real Piano (Mic) Mode, do NOT double-play synthesized audio for mic-detected notes
      // (your real piano makes the sound, preventing echo/feedback loops!).
      // If user clicks a key on screen as a reference while mic is on, briefly pause mic echo.
      if (source !== 'mic') {
        if (this.realPianoMode && this.mic) {
          this.mic.suspendFor(450);
        }
        this.audio.noteOn(midi, velocity);
      }

      this.keyboard.setKeyActive(midi, true, hand);
      this.storage.recordNotePlayed();

      if (this.activeView === 'play') {
        this.highway.handleUserNoteOn(midi, velocity, source);
        if (!this.highway.rafId) this.highway._render();
      } else if (this.activeView === 'chords') {
        this.chordExplorer.handleNoteOn(midi);
      } else if (this.activeView === 'trainers') {
        this.trainers.handleNoteOn(midi);
      } else if (this.activeView === 'freeplay') {
        this._updateFreePlayVisuals();
        if (this.fpRecording) {
          this.fpRecEvents.push({ type: 'on', midi, velocity, t: performance.now() - this.fpRecStart });
        }
      }
    }

    handleNoteOff(midi, source = 'pointer') {
      const sources = this.heldKeysBySource.get(midi);
      if (sources) {
        sources.delete(source);
        if (sources.size > 0) return; // Still held by another input source
        this.heldKeysBySource.delete(midi);
      }

      if (source !== 'mic') {
        this.audio.noteOff(midi);
      }
      this.keyboard.setKeyActive(midi, false);

      if (this.activeView === 'play') {
        this.highway.handleUserNoteOff(midi);
        if (!this.highway.rafId) this.highway._render();
      } else if (this.activeView === 'chords') {
        this.chordExplorer.handleNoteOff(midi);
      } else if (this.activeView === 'trainers') {
        this.trainers.handleNoteOff(midi);
      } else if (this.activeView === 'freeplay') {
        this._updateFreePlayVisuals();
        if (this.fpRecording) {
          this.fpRecEvents.push({ type: 'off', midi, t: performance.now() - this.fpRecStart });
        }
      }
    }

    _setSustain(on) {
      this.audio.setSustain(on);
      const ind = this.$('sustain-indicator');
      if (ind) {
        ind.classList.toggle('on', on);
        ind.textContent = on ? 'SUSTAIN ON' : 'SUSTAIN OFF';
      }
    }

    // =========================================================================
    // NAVIGATION & VIEW SWITCHING
    // =========================================================================
    switchView(viewId) {
      if (this.activeView === viewId) return;

      // Cleanly pause/leave outgoing view
      if (this.activeView === 'play') {
        this.highway.pause();
      } else if (this.activeView === 'chords') {
        this.chordExplorer.leaveView();
      } else if (this.activeView === 'trainers') {
        this.trainers.leaveView();
      } else if (this.activeView === 'freeplay') {
        this.keyboard.setScaleHighlight(new Set(), -1);
      }

      this.activeView = viewId;

      // Restore user's normal keyboard range when leaving Play view (in case a wide MIDI expanded it)
      if (viewId !== 'play' && this.autoRangeOverride) {
        this.autoRangeOverride = null;
        this._applyAllSettings();
      }

      document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.view === viewId);
      });
      document.querySelectorAll('.view-panel').forEach(p => {
        p.classList.toggle('active', p.id === 'view-' + viewId);
      });

      // Show docked piano on Play, Chords, Trainers, and Free Play; hide on Library for generous browsing!
      const dock = this.$('piano-dock');
      dock.classList.toggle('collapsed', viewId === 'library');

      if (viewId === 'library') {
        this._renderLibrary();
      } else if (viewId === 'play') {
        requestAnimationFrame(() => {
          this.highway.resize();
          this.playStaff.resize();
          this.highway._render();
        });
      } else if (viewId === 'chords') {
        requestAnimationFrame(() => {
          this.chordStaff.resize();
          this.chordExplorer.enterView();
        });
      } else if (viewId === 'trainers') {
        requestAnimationFrame(() => {
          this.sightStaff.resize();
          this.trainers.enterView();
        });
      } else if (viewId === 'freeplay') {
        requestAnimationFrame(() => {
          this.freePlayStaff.resize();
          this._applyFreePlayScale();
          this._updateFreePlayVisuals();
        });
      }
    }

    // =========================================================================
    // PLAY & LEARN VIEW
    // =========================================================================
    openSongInPlayer(song, opts = {}) {
      if (!song) return;
      this.currentSong = song;

      // Auto-expand visible piano range cleanly if an uploaded MIDI spans beyond current range!
      const prefRange = this._getPreferredRange();
      if (song.isCustomMidi && (song.minMidi < prefRange.start || song.maxMidi > prefRange.end)) {
        const startC = Math.max(21, Math.min(prefRange.start, Math.floor(song.minMidi / 12) * 12));
        const endC = Math.min(108, Math.max(prefRange.end, Math.ceil(song.maxMidi / 12) * 12));
        this.autoRangeOverride = { start: startC, end: endC };
      } else {
        this.autoRangeOverride = null;
      }

      this.switchView('play');
      this._applyKeyboardRange();

      const mode = opts.mode || 'learn';
      const handMode = opts.handMode || song.defaultHand || 'both';
      this.highway.loadSong(song, { mode, handMode });

      // Update toolbar metadata
      this.$('current-song-title').textContent = song.isLesson
        ? `Lesson ${song.lessonNum}: ${song.title}`
        : song.title;
      this.$('current-song-meta').textContent =
        `${song.artist} · ${song.keySignature} · ${song.bpm} BPM ▾`;
      this.$('staff-key-badge').textContent = `${song.keySignature} · ${song.timeSig[0]}/${song.timeSig[1]}`;
      this.$('song-tip-text').textContent = song.tip || 'Hit Play or strike the first glowing key to begin!';
      this.$('song-tip-banner').classList.remove('hidden');

      this._syncPlayToolbarButtons();

      if (opts.autoPlay) {
        this.highway.play();
      }
    }

    _syncPlayToolbarButtons() {
      document.querySelectorAll('[data-mode]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === this.highway.mode);
      });
      document.querySelectorAll('[data-hand]').forEach(btn => {
        const hand = btn.dataset.hand;
        btn.classList.toggle('active', hand === this.highway.handMode);
        if (this.currentSong) {
          const disabled =
            (hand === 'left' && !this.currentSong.hasLeft) ||
            (hand === 'right' && !this.currentSong.hasRight) ||
            (hand === 'both' && (!this.currentSong.hasLeft || !this.currentSong.hasRight));
          btn.disabled = disabled;
          btn.style.opacity = disabled ? '0.38' : '1';
        }
      });
    }

    _updatePlayHud(hud) {
      const btn = this.$('btn-play-pause');
      btn.textContent = hud.paused ? '▶ Play' : '⏸ Pause';

      // Hide tip banner once song progresses past beat 1
      if (!hud.paused && hud.currentBeat > 0.5) {
        this.$('song-tip-banner').classList.add('hidden');
      }

      this.$('hud-score').textContent = hud.score.toLocaleString();
      this.$('hud-combo').textContent = String(hud.combo);
      this.$('hud-mult').textContent = `${hud.multiplier}×`;
      this.$('hud-acc').textContent = `${hud.accuracy}%`;

      const pct = Math.max(0, Math.min(100, (Math.max(0, hud.currentBeat) / Math.max(1, hud.totalBeats)) * 100));
      this.$('scrubber-fill').style.width = pct.toFixed(1) + '%';
      this.$('beat-progress-label').textContent = Math.round(pct) + '%';

      // Update A-B loop indicator
      this.$('btn-loop-a').classList.toggle('active', hud.loopA !== null);
      this.$('btn-loop-b').classList.toggle('active', hud.loopB !== null);
      const band = this.$('scrubber-loop-band');
      if (hud.loopA !== null && hud.loopB !== null) {
        const leftPct = (hud.loopA / Math.max(1, hud.totalBeats)) * 100;
        const widthPct = ((hud.loopB - hud.loopA) / Math.max(1, hud.totalBeats)) * 100;
        band.style.display = 'block';
        band.style.left = leftPct + '%';
        band.style.width = widthPct + '%';
      } else {
        band.style.display = 'none';
      }
    }

    _handleSongComplete(summary) {
      const trackIds = {
        beginner: Songs.LESSONS.filter(l => l.levelTrack === 'beginner').map(l => l.id),
        intermediate: Songs.LESSONS.filter(l => l.levelTrack === 'intermediate').map(l => l.id),
        advanced: Songs.LESSONS.filter(l => l.levelTrack === 'advanced').map(l => l.id)
      };
      let xpInfo = { xpEarned: 0, isNewBest: false };
      if (summary.mode !== 'demo') {
        xpInfo = this.storage.recordSongResult(summary.song.id, summary, trackIds);
      }

      // Populate celebration summary modal
      this.$('sum-mode-badge').textContent =
        summary.mode === 'demo' ? 'Demo Listening Finished'
          : (summary.mode === 'learn' ? 'Wait Mode Mastered' : 'Performance Complete');
      this.$('sum-song-title').textContent = summary.song.title;

      const starsHtml = [1, 2, 3]
        .map(i => `<span class="${i <= summary.stars ? 'star-on' : 'star-off'}">★</span>`)
        .join('');
      this.$('sum-stars').innerHTML = summary.mode === 'demo' ? '🎵 ✨ 🎵' : starsHtml;
      this.$('sum-xp-pill').textContent = summary.mode === 'demo'
        ? 'Ready to try playing it in Wait Mode?'
        : `+${xpInfo.xpEarned} XP Earned${xpInfo.isNewBest ? ' · NEW HIGH SCORE!' : ''}`;

      this.$('sum-score').textContent = summary.score.toLocaleString();
      this.$('sum-acc').textContent = summary.accuracy + '%';
      this.$('sum-combo').textContent = String(summary.maxCombo);
      this.$('sum-perf').textContent = String(summary.perfect);
      this.$('sum-great').textContent = String(summary.great);
      this.$('sum-good').textContent = String(summary.good);
      this.$('sum-miss').textContent = String(summary.miss);
      this.$('sum-breakdown').style.display = summary.mode === 'play' ? 'flex' : 'none';

      this._openModal('summary-modal');
    }

    _bindPlayControls() {
      this.$('open-library-shortcut').addEventListener('click', () => this.switchView('library'));
      this.$('btn-play-pause').addEventListener('click', () => this.highway.togglePlayPause());
      this.$('btn-restart').addEventListener('click', () => this.highway.restart(true));

      document.querySelectorAll('[data-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
          this.highway.setMode(btn.dataset.mode);
          this._syncPlayToolbarButtons();
        });
      });

      document.querySelectorAll('[data-hand]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (btn.disabled) return;
          this.highway.setHandMode(btn.dataset.hand);
          this._syncPlayToolbarButtons();
        });
      });

      const speedSlider = this.$('speed-slider');
      speedSlider.addEventListener('input', () => {
        const pct = parseInt(speedSlider.value, 10);
        this.$('speed-value').textContent = pct + '%';
        this.highway.setSpeed(pct / 100);
      });

      this.$('btn-toggle-metronome').addEventListener('click', () => {
        const next = !this.storage.getSettings().metronome;
        this.storage.updateSetting('metronome', next);
        this._applyAllSettings();
      });

      this.$('btn-toggle-staff').addEventListener('click', () => {
        const next = !this.storage.getSettings().showStaff;
        this.storage.updateSetting('showStaff', next);
        this._applyAllSettings();
      });

      this.$('btn-loop-a').addEventListener('click', () => this.highway.setLoopA());
      this.$('btn-loop-b').addEventListener('click', () => this.highway.setLoopB());
      this.$('btn-loop-clear').addEventListener('click', () => this.highway.clearLoop());

      // Interactive timeline scrubber
      this.$('scrubber-track').addEventListener('click', (e) => {
        if (!this.currentSong) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        this.highway.seekToBeat(ratio * this.currentSong.totalBeats);
      });

      // Summary modal buttons
      this.$('sum-replay-btn').addEventListener('click', () => {
        this._closeModal('summary-modal');
        this.highway.restart(true);
      });
      this.$('sum-next-btn').addEventListener('click', () => {
        this._closeModal('summary-modal');
        const list = Songs.ALL_ITEMS;
        const idx = list.findIndex(s => s.id === (this.currentSong && this.currentSong.id));
        const nextSong = list[(idx + 1) % list.length];
        this.openSongInPlayer(nextSong, { mode: 'learn', autoPlay: false });
      });
      this.$('sum-close-btn').addEventListener('click', () => this._closeModal('summary-modal'));
    }

    // =========================================================================
    // ACADEMY & SONG LIBRARY VIEW
    // =========================================================================
    _renderLibrary() {
      const statsMap = this.storage.state.songStats || {};
      this.$('lib-total-stars').textContent = String(this.storage.getTotalStars());
      this.$('lib-total-xp').textContent = (this.storage.state.xp || 0).toLocaleString();
      const achUnlocked = Object.keys(this.storage.state.achievements || {}).length;
      this.$('lib-ach-count').textContent = `${achUnlocked}/${Storage.ACHIEVEMENTS.length}`;

      // Render Custom Imported MIDI Songs (if any)
      const customSec = this.$('custom-midi-section');
      const customGrid = this.$('custom-midi-grid');
      if (this.customMidis.length > 0) {
        customSec.style.display = 'block';
        this.$('custom-midi-count').textContent =
          `${this.customMidis.length} song${this.customMidis.length === 1 ? '' : 's'} imported`;
        customGrid.innerHTML = '';
        for (const midiSong of this.customMidis) {
          customGrid.appendChild(this._createSongCard(midiSong, statsMap[midiSong.id]));
        }
      } else {
        customSec.style.display = 'none';
      }

      // Render Guided Academy Lessons (Beginner, Intermediate & Advanced Mastery Tracks)
      const begLessons = Songs.LESSONS.filter(l => l.levelTrack === 'beginner');
      const intLessons = Songs.LESSONS.filter(l => l.levelTrack === 'intermediate');
      const advLessons = Songs.LESSONS.filter(l => l.levelTrack === 'advanced');
      const countDone = (arr) => arr.filter(l => statsMap[l.id] && statsMap[l.id].bestStars >= 1).length;
      this.$('academy-progress-sub').textContent =
        `🌱 Beginner: ${countDone(begLessons)}/${begLessons.length} · 🎵 Intermediate: ${countDone(intLessons)}/${intLessons.length} · 👑 Mastery: ${countDone(advLessons)}/${advLessons.length}`;

      const lessonsGrid = this.$('lessons-grid');
      lessonsGrid.innerHTML = '';
      const visibleLessons = Songs.LESSONS.filter(lesson => {
        if (this.academyTrackFilter === 'all') return true;
        return lesson.levelTrack === this.academyTrackFilter;
      });
      for (const lesson of visibleLessons) {
        lessonsGrid.appendChild(this._createSongCard(lesson, statsMap[lesson.id]));
      }

      // Filter & Render Curated Songs
      const songsGrid = this.$('songs-grid');
      songsGrid.innerHTML = '';
      const q = this.librarySearch.trim().toLowerCase();
      const filtered = Songs.SONGS.filter(song => {
        if (this.libraryFilterDiff !== 'all' && String(song.difficulty) !== this.libraryFilterDiff) {
          return false;
        }
        if (q && !(
          song.title.toLowerCase().includes(q) ||
          song.artist.toLowerCase().includes(q) ||
          song.category.toLowerCase().includes(q)
        )) {
          return false;
        }
        return true;
      });

      if (filtered.length === 0) {
        songsGrid.innerHTML = '<div style="color:var(--text-muted);padding:18px;">No songs matched your filter. Try clearing the search!</div>';
        return;
      }

      for (const song of filtered) {
        songsGrid.appendChild(this._createSongCard(song, statsMap[song.id]));
      }
    }

    _createSongCard(song, stat) {
      const card = document.createElement('div');
      const isMastery = song.levelTrack === 'advanced';
      card.className = 'song-card' + (isMastery ? ' mastery-card' : '');

      const diffNames = { 1: '★ Beginner', 2: '★★ Intermediate', 3: '★★★ Advanced', 4: '★★★★ Virtuoso' };
      const stars = (stat && stat.bestStars) || 0;
      const starsHtml = [1, 2, 3].map(i => `<span class="${i <= stars ? 'star-on' : 'star-off'}">★</span>`).join('');
      const bestMeta = stat && stat.bestAccuracy
        ? `<span class="song-tag">Best ${stat.bestAccuracy}%</span>`
        : '';
      const skillsHtml = Array.isArray(song.skills)
        ? song.skills.map(sk => `<span class="song-tag skill-tag">${this._esc(sk)}</span>`).join('')
        : '';
      const lessonBadge = song.isLesson
        ? (song.levelTrack === 'advanced'
          ? `<span class="lesson-badge mastery">👑 Mastery · Lesson ${song.lessonNum}</span>`
          : (song.levelTrack === 'intermediate'
            ? `<span class="lesson-badge intermediate">🎵 Intermediate · Lesson ${song.lessonNum}</span>`
            : `<span class="lesson-badge beginner">🌱 Beginner · Lesson ${song.lessonNum}</span>`))
        : '';

      card.innerHTML = `
        <div class="song-card-top">
          <div>
            ${lessonBadge}
            ${song.isCustomMidi ? `<span class="custom-badge">Custom MIDI</span>` : ''}
            <h3 class="song-card-title">${this._esc(song.title)}</h3>
            <div class="song-card-artist">${this._esc(song.artist)}</div>
          </div>
          <span class="diff-badge diff-${song.difficulty}">${diffNames[song.difficulty] || '★'}</span>
        </div>
        <div class="song-card-tags">
          <span class="song-tag">${this._esc(song.keySignature)}</span>
          <span class="song-tag">${song.bpm} BPM</span>
          <span class="song-tag">${song.timeSig[0]}/${song.timeSig[1]}</span>
          ${song.isCustomMidi ? `<span class="song-tag">${song.notes.length} notes</span>` : ''}
          ${skillsHtml}
          ${bestMeta}
        </div>
        <div class="song-card-footer">
          <div class="star-row" title="${stars}/3 Stars">${starsHtml}</div>
          <div class="card-actions">
            ${song.isCustomMidi ? `<button class="btn-delete-midi" data-act="delete" title="Remove imported MIDI">🗑</button>` : ''}
            <button class="btn-sm" data-act="learn" title="Practice in Wait Mode">Learn</button>
            <button class="btn-sm primary" data-act="play" title="Play Arcade Mode">▶ Play</button>
          </div>
        </div>
      `;

      const delBtn = card.querySelector('[data-act="delete"]');
      if (delBtn) {
        delBtn.addEventListener('click', () => {
          this.customMidis = this.customMidis.filter(s => s.id !== song.id);
          this.storage.saveCustomMidis(this.customMidis);
          this._renderLibrary();
          this.showToast('🗑️', 'Removed MIDI', `"${song.title}" was removed from your library.`);
        });
      }

      card.querySelector('[data-act="learn"]').addEventListener('click', () => {
        this.openSongInPlayer(song, { mode: 'learn', autoPlay: false });
      });
      card.querySelector('[data-act="play"]').addEventListener('click', () => {
        this.openSongInPlayer(song, { mode: 'play', autoPlay: true });
      });

      return card;
    }

    _bindLibraryControls() {
      this.$('song-search').addEventListener('input', (e) => {
        this.librarySearch = e.target.value;
        this._renderLibrary();
      });

      document.querySelectorAll('.filter-pill[data-academy-track]').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.filter-pill[data-academy-track]').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          this.academyTrackFilter = btn.dataset.academyTrack;
          this._renderLibrary();
        });
      });

      document.querySelectorAll('.filter-pill[data-diff]').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.filter-pill[data-diff]').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          this.libraryFilterDiff = btn.dataset.diff;
          this._renderLibrary();
        });
      });
    }

    // =========================================================================
    // CUSTOM MIDI FILE UPLOAD & DRAG-AND-DROP
    // =========================================================================
    _initDesktopBridge() {
      const desktop = global.KeyFlowDesktop;
      if (!desktop || !desktop.isDesktop) return;

      desktop.onOpenMidiFiles((payloads) => {
        if (Array.isArray(payloads) && payloads.length) {
          this._importMidiPayloads(payloads);
        }
      });

      desktop.onMenuCommand((msg) => {
        if (!msg || !msg.cmd) return;
        if (msg.cmd === 'switch-view' && msg.payload) {
          this.switchView(msg.payload);
        } else if (msg.cmd === 'toggle-mic') {
          this.toggleRealPianoMode();
        } else if (msg.cmd === 'open-settings') {
          this._openModal('settings-modal');
        } else if (msg.cmd === 'open-users') {
          this._openUsersModal();
        }
      });
    }

    _initPWA() {
      const isDesktopElectron = !!(global.KeyFlowDesktop && global.KeyFlowDesktop.isDesktop);
      const isHttp = global.location && (global.location.protocol === 'http:' || global.location.protocol === 'https:');
      const isTouch = Boolean(global.matchMedia && global.matchMedia('(hover: none) and (pointer: coarse)').matches);

      // Register offline Service Worker on HTTP/HTTPS only (never on file:// or Electron app://)
      if (!isDesktopElectron && isHttp && 'serviceWorker' in global.navigator) {
        global.navigator.serviceWorker.register('./sw.js').catch(() => {});
      }

      // Smart first-visit default for narrow smartphones: switch cleanly to 25-key touch layout!
      const shortEdge = Math.min(global.innerWidth || 1000, global.innerHeight || 1000);
      if (isTouch && shortEdge <= 480 && this.storage.state.notesPlayed === 0 && this.storage.getSettings().keyboardRange === 'compact') {
        this.storage.updateSetting('keyboardRange', 'mobile25');
        this._applyAllSettings();
      }

      // Touch-friendly Sustain toggle & Octave shift buttons right on the piano rail!
      const sustainBtn = this.$('sustain-indicator');
      if (sustainBtn) {
        sustainBtn.addEventListener('click', () => this._setSustain(!this.audio.sustainPedal));
      }
      const shiftOct = (delta) => {
        const cur = this.storage.getSettings().octaveShift || 0;
        const next = Math.max(-1, Math.min(1, cur + delta));
        if (next !== cur) {
          this.storage.updateSetting('octaveShift', next);
          this._applyAllSettings();
        }
      };
      this.$('btn-oct-down').addEventListener('click', () => shiftOct(-1));
      this.$('btn-oct-up').addEventListener('click', () => shiftOct(1));

      // Portrait rotation hint dismissal
      this.$('btn-dismiss-rotate').addEventListener('click', () => {
        this.$('rotate-hint-banner').classList.add('dismissed');
      });

      // PWA Install Prompt (Android Chrome / Edge / Desktop Chrome + iOS Safari helper)
      const installBtn = this.$('pwa-install-btn');
      if (isDesktopElectron || !installBtn) return;

      const isStandalone = Boolean(
        (global.matchMedia && global.matchMedia('(display-mode: standalone)').matches) ||
        global.navigator.standalone === true
      );
      if (isStandalone) return;

      let deferredPrompt = null;
      global.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        installBtn.classList.add('visible');
      });

      global.addEventListener('appinstalled', () => {
        deferredPrompt = null;
        installBtn.classList.remove('visible');
        this.showToast('📲', 'KeyFlow Installed!', 'Launch KeyFlow anytime from your home screen — works offline!');
      });

      const isIOS = /iPad|iPhone|iPod/.test(global.navigator.userAgent || '') && !global.MSStream;
      if (isIOS && isHttp) {
        installBtn.classList.add('visible');
      }

      installBtn.addEventListener('click', async () => {
        if (deferredPrompt) {
          deferredPrompt.prompt();
          try { await deferredPrompt.userChoice; } catch (_) {}
          deferredPrompt = null;
          installBtn.classList.remove('visible');
        } else if (isIOS) {
          this.showToast('📲', 'Install on iPhone / iPad', 'Tap Safari\'s Share button (⎋) then choose "Add to Home Screen" for full-screen offline play!');
        }
      });
    }

    _bindMidiUploadControls() {
      const fileInput = this.$('midi-file-input');
      const triggerPicker = async () => {
        if (global.KeyFlowDesktop && typeof global.KeyFlowDesktop.openMidiDialog === 'function') {
          const payloads = await global.KeyFlowDesktop.openMidiDialog();
          if (payloads && payloads.length) {
            this._importMidiPayloads(payloads);
          }
          return;
        }
        fileInput.value = '';
        fileInput.click();
      };

      this.$('btn-upload-midi-bar').addEventListener('click', triggerPicker);
      this.$('btn-upload-midi-lib').addEventListener('click', (e) => {
        e.stopPropagation();
        triggerPicker();
      });

      const dropzone = this.$('midi-dropzone');
      dropzone.addEventListener('click', triggerPicker);

      const handleDragOver = (e) => {
        e.preventDefault();
        dropzone.classList.add('drag-over');
      };
      const handleDragLeave = () => dropzone.classList.remove('drag-over');
      const handleDrop = (e) => {
        e.preventDefault();
        dropzone.classList.remove('drag-over');
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
          this._importMidiFiles(e.dataTransfer.files);
        }
      };

      dropzone.addEventListener('dragover', handleDragOver);
      dropzone.addEventListener('dragleave', handleDragLeave);
      dropzone.addEventListener('drop', handleDrop);

      // Also support dropping a .mid file anywhere onto the window!
      global.addEventListener('dragover', (e) => {
        if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
          e.preventDefault();
        }
      });
      global.addEventListener('drop', (e) => {
        if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
        const files = Array.from(e.dataTransfer.files).filter(f => /\.(mid|midi)$/i.test(f.name));
        if (files.length > 0) {
          e.preventDefault();
          this._importMidiFiles(files);
        }
      });

      fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length) {
          this._importMidiFiles(e.target.files);
        }
      });
    }

    async _importMidiFiles(fileList) {
      const files = Array.from(fileList);
      const payloads = [];
      for (const file of files) {
        try {
          const buf = await file.arrayBuffer();
          payloads.push({ name: file.name, bytes: new Uint8Array(buf) });
        } catch (err) {
          this.showToast('⚠️', 'MIDI Read Failed', `${file.name}: ${err && err.message ? err.message : 'Could not read file'}`);
        }
      }
      if (payloads.length) {
        this._importMidiPayloads(payloads);
      }
    }

    _importMidiPayloads(payloads) {
      let lastImported = null;
      let importedCount = 0;

      for (const item of payloads) {
        try {
          const u8 = item.bytes instanceof Uint8Array ? item.bytes : new Uint8Array(item.bytes);
          const song = MidiParser.parseMidiBuffer(u8, item.name || 'Imported MIDI');
          this.customMidis.unshift(song);
          lastImported = song;
          importedCount++;
        } catch (err) {
          this.showToast('⚠️', 'MIDI Import Failed', `${item.name || 'File'}: ${err && err.message ? err.message : 'Invalid MIDI file'}`);
        }
      }

      if (importedCount > 0 && lastImported) {
        const persisted = this.storage.saveCustomMidis(this.customMidis);
        this.storage.unlockAchievement('midi_import');
        this._renderLibrary();
        this.showToast(
          '📂',
          importedCount === 1 ? 'MIDI Ready to Play!' : `${importedCount} MIDI Files Imported!`,
          `"${lastImported.title}" (${lastImported.notes.length} notes · ${lastImported.bpm} BPM)${persisted ? '' : ' · Loaded for this session'}`
        );
        this.openSongInPlayer(lastImported, { mode: 'learn', autoPlay: false });
      }
    }

    // =========================================================================
    // LEARN ALL CHORDS ENCYCLOPEDIA VIEW
    // =========================================================================
    _bindChordsControls() {
      // Build 12-key chromatic root selector
      const rootBar = this.$('chords-root-bar');
      rootBar.innerHTML = Chords.ROOT_KEYS.map(rk => `
        <button class="root-key-btn ${rk.black ? 'is-black' : ''} ${rk.pc === 0 ? 'active' : ''}" data-root-pc="${rk.pc}" title="Root ${rk.label}${rk.alt ? ' / ' + rk.alt : ''}">
          ${rk.label}
        </button>
      `).join('');

      rootBar.querySelectorAll('.root-key-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          this.chordExplorer.selectRoot(parseInt(btn.dataset.rootPc, 10));
        });
      });

      // Category filter tabs
      document.querySelectorAll('[data-chord-cat]').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('[data-chord-cat]').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          this.chordExplorer.selectCategory(btn.dataset.chordCat);
        });
      });

      this.$('btn-ce-bass').addEventListener('click', () => this.chordExplorer.toggleBassRoot());
      this.$('btn-ce-hear').addEventListener('click', () => this.chordExplorer.playCurrentChord(false));
      this.$('btn-ce-arp').addEventListener('click', () => this.chordExplorer.playCurrentChord(true));
      this.$('btn-ce-next').addEventListener('click', () => this.chordExplorer.jumpToNextUnmastered());
      this.$('btn-ce-dojo').addEventListener('click', () => {
        this.switchView('trainers');
        this.trainers.selectGame('chord');
      });
    }

    _renderChordsUI(snap) {
      if (!snap) return;
      const v = snap.voicing;

      // Update Root Key Bar active highlight
      this.$('chords-root-bar').querySelectorAll('.root-key-btn').forEach(btn => {
        btn.classList.toggle('active', parseInt(btn.dataset.rootPc, 10) === snap.selectedRootPc);
      });

      // Update Mastery Counter
      this.$('chords-mastery-label').textContent = `${snap.totalMastered} / ${snap.totalChordsPossible}`;
      this.$('chords-mastery-fill').style.width =
        Math.round((snap.totalMastered / Math.max(1, snap.totalChordsPossible)) * 100) + '%';

      // Spotlight Card
      this.$('ce-symbol').textContent = v.symbol;
      this.$('ce-fullname').textContent = v.fullName;
      this.$('ce-mood').textContent = v.chordDef.mood;
      this.$('ce-tip').textContent = v.chordDef.tip;

      const badge = this.$('ce-mastery-badge');
      if (snap.newlyMastered) {
        this.showToast('✨', 'Chord Mastered!', `${v.fullName} mastered (+15 XP)!`);
      }
      badge.classList.toggle('mastered', snap.isMastered);
      badge.textContent = snap.isMastered
        ? (snap.justMastered ? '✓ Nailed It!' : '✓ Mastered')
        : '🎹 Play Chord to Master';

      // Interactive Note/Degree Formula Pills (glow green live as you hold matching keys!)
      this.$('ce-note-pills').innerHTML = v.chordDef.intervals.map((iv, idx) => {
        const pc = (v.root.pc + iv) % 12;
        const matched = snap.heldPcs.has(pc);
        const noteLbl = v.noteLabels[idx];
        const degLbl = v.chordDef.degrees[idx];
        const ivName = v.chordDef.intervalNames[idx];
        return `
          <div class="ce-note-pill ${matched ? 'matched' : ''}" title="${this._esc(ivName)}">
            <span class="ce-n-name">${this._esc(noteLbl)}</span>
            <span class="ce-n-deg">${this._esc(degLbl)} · ${this._esc(ivName.split(' ')[0])}</span>
          </div>
        `;
      }).join('');

      // Inversion Switcher
      const invNames = ['Root Pos.', '1st Inv.', '2nd Inv.', '3rd Inv.'];
      const invWrap = this.$('ce-inversions');
      invWrap.innerHTML = '';
      for (let i = 0; i <= v.maxInversion; i++) {
        const btn = document.createElement('button');
        btn.className = 'seg-btn' + (i === v.inversion ? ' active' : '');
        btn.textContent = invNames[i];
        btn.addEventListener('click', () => this.chordExplorer.setInversion(i));
        invWrap.appendChild(btn);
      }
      this.$('btn-ce-bass').classList.toggle('active', snap.addBassRoot);

      // All Chords Catalog Grid in Selected Key
      this.$('ce-grid-heading').textContent =
        `All Chords in ${v.root.label} — Click any chord to see keys, fingering & staff`;
      const grid = this.$('ce-chord-grid');
      grid.innerHTML = '';
      for (const cDef of snap.filteredLibrary) {
        const tile = document.createElement('button');
        const mastered = this.storage.isChordMastered(snap.selectedRootPc, cDef.id);
        tile.className = 'ce-chord-tile'
          + (cDef.id === snap.selectedChordId ? ' active' : '')
          + (mastered ? ' mastered' : '');
        tile.innerHTML = `
          <span class="ce-tile-sym">${this._esc(v.root.label + cDef.short)}</span>
          <span class="ce-tile-name">${this._esc(cDef.name)}</span>
        `;
        tile.addEventListener('click', () => this.chordExplorer.selectChord(cDef.id, 0));
        grid.appendChild(tile);
      }

      // Popular Progressions Transposed to Selected Key
      this.$('ce-prog-heading').textContent =
        `Popular Progressions in ${v.root.label} — Click any chord or hit ▶ Play`;
      const progWrap = this.$('ce-progressions');
      progWrap.innerHTML = '';
      for (const prog of snap.progressionsInKey) {
        const row = document.createElement('div');
        row.className = 'ce-prog-row';
        row.innerHTML = `
          <div class="ce-prog-top">
            <span class="ce-prog-name">${this._esc(prog.name)}</span>
            <button class="mini-btn" data-play-prog="${prog.id}">▶ Play</button>
          </div>
          <div class="ce-prog-steps"></div>
        `;
        row.querySelector('[data-play-prog]').addEventListener('click', () => {
          this.chordExplorer.playProgression(prog.id);
        });
        const stepsEl = row.querySelector('.ce-prog-steps');
        prog.steps.forEach((st, idx) => {
          const sBtn = document.createElement('button');
          const isPlaying = snap.activeProgId === prog.id && snap.activeProgStep === idx;
          sBtn.className = 'ce-prog-step' + (isPlaying ? ' playing' : '');
          sBtn.innerHTML = `${this._esc(st.symbol)}<span class="ce-prog-roman">${this._esc(st.roman)}</span>`;
          sBtn.addEventListener('click', () => {
            this.chordExplorer.selectedRootPc = st.rootPc;
            this.chordExplorer.selectChord(st.chordId, 0);
            this.chordExplorer.playCurrentChord(false);
          });
          stepsEl.appendChild(sBtn);
        });
        progWrap.appendChild(row);
      }
    }

    // =========================================================================
    // SKILL ARCADE MINI-GAMES VIEW
    // =========================================================================
    _bindTrainerControls() {
      document.querySelectorAll('.trainer-tab').forEach(tab => {
        tab.addEventListener('click', () => {
          this.trainers.selectGame(tab.dataset.trainer);
        });
      });

      // Sight-Reading controls
      document.querySelectorAll('[data-sight-clef]').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('[data-sight-clef]').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          this.trainers.configureSight({ clef: btn.dataset.sightClef });
        });
      });
      this.$('btn-sight-start').addEventListener('click', () => {
        this.trainers.configureSight({ timed: true });
        this.$('btn-sight-zen').classList.remove('active');
        this.trainers.startSightSprint();
      });
      this.$('btn-sight-zen').addEventListener('click', () => {
        const nextTimed = !this.trainers.sight.timed;
        this.trainers.configureSight({ timed: nextTimed });
        this.$('btn-sight-zen').classList.toggle('active', !nextTimed);
        if (!nextTimed) this.trainers.startSightSprint();
      });
      this.$('btn-sight-sharps').addEventListener('click', () => {
        const next = !this.trainers.sight.includeAccidentals;
        this.trainers.configureSight({ includeAccidentals: next });
        this.$('btn-sight-sharps').classList.toggle('active', next);
      });
      this.$('btn-sight-hint').addEventListener('click', () => this.trainers.showSightHint());

      // Chord Dojo controls
      document.querySelectorAll('[data-chord-tier]').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('[data-chord-tier]').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          this.trainers.configureChord({ tier: parseInt(btn.dataset.chordTier, 10) });
        });
      });
      this.$('btn-chord-hint').addEventListener('click', () => {
        const next = !this.trainers.chord.showHint;
        this.trainers.configureChord({ showHint: next });
        this.$('btn-chord-hint').classList.toggle('active', next);
      });
      this.$('btn-chord-hear').addEventListener('click', () => this.trainers.previewTargetChord());
      this.$('btn-chord-skip').addEventListener('click', () => this.trainers.skipChord());

      // Ear Echo controls
      document.querySelectorAll('[data-ear-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('[data-ear-mode]').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          this.trainers.configureEar({ mode: btn.dataset.earMode });
        });
      });
      this.$('btn-ear-start').addEventListener('click', () => this.trainers.startEarRound(true));
      this.$('btn-ear-replay').addEventListener('click', () => this.trainers.replayEarSequence(false));
      this.$('btn-ear-peek').addEventListener('click', () => this.trainers.replayEarSequence(true));
    }

    _renderTrainerUI(snap) {
      document.querySelectorAll('.trainer-tab').forEach(t => {
        t.classList.toggle('active', t.dataset.trainer === snap.activeGame);
      });
      document.querySelectorAll('.trainer-pane').forEach(p => {
        p.classList.toggle('active', p.id === 'trainer-' + snap.activeGame);
      });

      // Sight-Reading
      this.$('sight-time').textContent = snap.sight.timed ? (snap.sight.timeLeft + 's') : '∞';
      this.$('sight-score').textContent = String(snap.sight.score);
      this.$('sight-streak').textContent = String(snap.sight.streak);
      const sFb = this.$('sight-feedback');
      sFb.textContent = snap.sight.feedback;
      sFb.className = 'trainer-feedback ' + (snap.sight.feedbackType !== 'neutral' ? snap.sight.feedbackType : '');

      // Chord Dojo
      this.$('chord-cleared').textContent = String(snap.chord.cleared);
      this.$('chord-streak').textContent = String(snap.chord.streak);
      this.$('chord-score').textContent = String(snap.chord.score);
      if (snap.chord.target) {
        this.$('chord-symbol').textContent = snap.chord.target.symbol;
        this.$('chord-full-name').textContent = snap.chord.target.name;
        this.$('chord-hint-text').textContent = snap.chord.target.hint;
        const slots = this.$('chord-slots');
        slots.innerHTML = snap.chord.target.requiredPcs.map((pc, idx) => {
          const matched = snap.chord.matchedPcs.has(pc);
          const lbl = snap.chord.showHint || matched ? snap.chord.target.noteLabels[idx] : '?';
          return `<span class="chord-slot ${matched ? 'matched' : ''}">${this._esc(lbl)}</span>`;
        }).join('');
      }
      const cFb = this.$('chord-feedback');
      cFb.textContent = snap.chord.feedback;
      cFb.className = 'trainer-feedback ' + (snap.chord.feedbackType !== 'neutral' ? snap.chord.feedbackType : '');

      // Ear Echo
      this.$('ear-round').textContent = String(snap.ear.round);
      this.$('ear-best').textContent = String(snap.ear.bestRound);
      const dotsEl = this.$('ear-dots');
      const count = Math.max(2, snap.ear.length || snap.ear.round + 1);
      let dotsHtml = '';
      for (let i = 0; i < count; i++) {
        const cls = i < snap.ear.userIndex ? 'matched' : (i === snap.ear.userIndex && snap.ear.phase === 'listening' ? 'current' : '');
        dotsHtml += `<span class="ear-dot ${cls}"></span>`;
      }
      dotsEl.innerHTML = dotsHtml;
      const eFb = this.$('ear-feedback');
      eFb.textContent = snap.ear.feedback;
      eFb.className = 'trainer-feedback ' + (snap.ear.feedbackType !== 'neutral' ? snap.ear.feedbackType : '');
    }

    // =========================================================================
    // FREE PLAY STUDIO VIEW (Chord Detector + Scale Explorer + Recorder)
    // =========================================================================
    _bindFreePlayControls() {
      const updateScale = () => this._applyFreePlayScale();
      this.$('fp-scale-root').addEventListener('change', updateScale);
      this.$('fp-scale-type').addEventListener('change', updateScale);

      this.$('fp-instrument').addEventListener('change', (e) => {
        this.storage.updateSetting('instrument', e.target.value);
        this._applyAllSettings();
      });

      const recBtn = this.$('btn-fp-rec');
      const playBtn = this.$('btn-fp-play');

      recBtn.addEventListener('click', () => {
        this._stopFreePlayPlayback();
        if (!this.fpRecording) {
          this.fpRecording = true;
          this.fpRecStart = performance.now();
          this.fpRecEvents = [];
          recBtn.classList.add('recording');
          recBtn.textContent = '⏹ Stop Rec';
          playBtn.disabled = true;
        } else {
          this.fpRecording = false;
          recBtn.classList.remove('recording');
          recBtn.textContent = '⏺ Record';
          playBtn.disabled = this.fpRecEvents.length === 0;
          if (this.fpRecEvents.length > 0) {
            this.showToast('🎙️', 'Take Recorded', `${Math.ceil(this.fpRecEvents.length / 2)} notes captured — hit Playback!`);
          }
        }
      });

      playBtn.addEventListener('click', () => {
        if (!this.fpRecEvents.length) return;
        this._stopFreePlayPlayback();
        this.audio.ensureContext();
        const firstT = this.fpRecEvents[0].t;
        for (const ev of this.fpRecEvents) {
          const delay = Math.max(0, ev.t - firstT);
          const id = setTimeout(() => {
            if (ev.type === 'on') {
              this.audio.noteOn(ev.midi, ev.velocity);
              this.keyboard.setKeyActive(ev.midi, true, 'demo');
            } else {
              this.audio.noteOff(ev.midi);
              this.keyboard.setKeyActive(ev.midi, false);
            }
          }, delay);
          this.fpPlayTimers.push(id);
        }
      });
    }

    _stopFreePlayPlayback() {
      this.fpPlayTimers.forEach(t => clearTimeout(t));
      this.fpPlayTimers = [];
    }

    _applyFreePlayScale() {
      const rootPc = parseInt(this.$('fp-scale-root').value, 10) || 0;
      const scaleId = this.$('fp-scale-type').value;
      const pcs = Theory.getScalePitchClasses(rootPc, scaleId);
      this.keyboard.setScaleHighlight(pcs, pcs.size ? rootPc : -1);
    }

    _updateFreePlayVisuals() {
      const activeMidis = Array.from(this.heldKeysBySource.keys()).sort((a, b) => a - b);
      const chordEl = this.$('fp-chord-name');
      const subEl = this.$('fp-chord-sub');
      const chipsEl = this.$('fp-notes-chips');

      if (activeMidis.length === 0) {
        chordEl.textContent = 'Play any keys...';
        subEl.textContent = 'Hold 2+ notes to detect triads, 7ths & inversions in real time';
        chipsEl.innerHTML = '';
      } else if (activeMidis.length === 1) {
        const name = Theory.midiToNoteName(activeMidis[0]);
        chordEl.textContent = name;
        subEl.textContent = `${Theory.midiToSolfege(activeMidis[0])} · ${Math.round(Theory.midiToFreq(activeMidis[0]))} Hz`;
        chipsEl.innerHTML = `<span class="note-chip">${name}</span>`;
      } else {
        const chord = Theory.detectChord(activeMidis);
        if (chord) {
          chordEl.textContent = chord.symbol;
          subEl.textContent = `${chord.name}${chord.inversion ? ' · ' + chord.inversion : ''}`;
        } else {
          chordEl.textContent = activeMidis.map(m => Theory.midiToPitchClass(m)).join(' + ');
          subEl.textContent = 'Custom Voicing / Interval';
        }
        chipsEl.innerHTML = activeMidis
          .map(m => `<span class="note-chip">${Theory.midiToNoteName(m)}</span>`)
          .join('');
      }

      this.freePlayStaff.renderStatic(activeMidis, {
        clef: 'grand',
        showNames: activeMidis.length <= 4,
        emptyText: 'Notes you play appear live on the Grand Staff'
      });
    }

    // =========================================================================
    // SETTINGS, PROFILE, TOASTS & GLOBAL KEYBOARD BINDINGS
    // =========================================================================
    _getPreferredRange() {
      const s = this.storage.getSettings();
      const r = s.keyboardRange;
      if (r === 'mobile25') {
        // 25-key touch-friendly phone layout: shifts between C3-C5 (-1), C4-C6 (0), C4-C6 (+1)
        const base = s.octaveShift < 0 ? 48 : 60;
        return { start: base, end: base + 24 };
      }
      if (r === 'full88') return { start: 21, end: 108 };
      if (r === 'wide61') return { start: 36, end: 96 };
      if (r === 'extended') return { start: 36, end: 84 };
      return { start: 48, end: 84 };
    }

    _applyKeyboardRange() {
      const rng = this.autoRangeOverride || this._getPreferredRange();
      this.keyboard.setRange(rng.start, rng.end);
      this.keyboard.setDisplayOptions({
        labelMode: this.storage.getSettings().noteLabels,
        showKeyHints: this.storage.getSettings().showKeyHints,
        showFingers: this.storage.getSettings().showFingers,
        midiToKeyLabel: this.keyMap.midiToLabel
      });
    }

    _applyAllSettings() {
      const s = this.storage.getSettings();
      const theme = s.theme || 'midnight';
      document.documentElement.setAttribute('data-theme', theme);
      const themeColors = { midnight: '#070b14', ivory: '#f3efe6', sunset: '#120b1e' };
      const metaTheme = this.$('meta-theme-color');
      if (metaTheme) metaTheme.setAttribute('content', themeColors[theme] || '#070b14');

      this.audio.setInstrument(s.instrument);
      this.audio.setVolume(s.volume);
      this.audio.setReverb(s.reverb);

      // Compute QWERTY mapping & apply visible keyboard range
      this.keyMap = Theory.getKeyMapForSettings(s.keyLayout, s.octaveShift);
      this._applyKeyboardRange();

      this.highway.setOptions({
        metronome: s.metronome,
        showFingers: s.showFingers,
        noteLabels: s.noteLabels,
        latencyMs: s.latencyMs,
        realPianoMode: this.realPianoMode,
        micMuteBacking: s.micMuteBacking
      });

      if (this.mic) {
        this.mic.setSensitivity(s.micSensitivity);
        this.mic.setA4Hz(s.micA4Hz);
      }

      // Sync UI widgets
      this.$('btn-toggle-metronome').classList.toggle('active', !!s.metronome);
      this.$('btn-toggle-staff').classList.toggle('active', !!s.showStaff);
      this.$('staff-strip').classList.toggle('hidden', !s.showStaff);
      this.$('fp-instrument').value = s.instrument;
      const rng = this.autoRangeOverride || this._getPreferredRange();
      const rngLabel = `${Theory.midiToNoteName(rng.start)}–${Theory.midiToNoteName(rng.end)}`;
      this.$('octave-shift-label').textContent = s.keyboardRange === 'mobile25'
        ? rngLabel
        : `Oct: ${s.octaveShift > 0 ? '+' + s.octaveShift : s.octaveShift}`;
      this.$('keyboard-help-strip').textContent = this.realPianoMode
        ? '🎤 REAL PIANO MODE ACTIVE — Play your acoustic or digital piano; KeyFlow listens & progresses automatically!'
        : (s.keyLayout === 'compact'
          ? "QWERTY: A–' (White) · W E T Y U O P (Black) · Space = Sustain · Arrows = Shift Octave"
          : 'QWERTY: Z–M (Lower) · Q–] (Upper) · Space = Sustain · Arrows = Shift Octave');

      // Sync Mic monitor widgets
      this.$('mic-sens-slider').value = String(s.micSensitivity || 62);
      this.$('mic-sens-val').textContent = String(s.micSensitivity || 62);
      const backingBtn = this.$('btn-mic-backing');
      backingBtn.textContent = s.micMuteBacking ? '🔇 Backing Muted' : '🎧 Headphones Backing';
      backingBtn.classList.toggle('active', !s.micMuteBacking);

      // Sync Settings Modal inputs
      this.$('set-theme').value = s.theme;
      this.$('set-instrument').value = s.instrument;
      this.$('set-volume').value = Math.round(s.volume * 100);
      this.$('set-reverb').value = Math.round(s.reverb * 100);
      this.$('set-labels').value = s.noteLabels;
      this.$('set-keylayout').value = s.keyLayout;
      this.$('set-range').value = s.keyboardRange;
      this.$('set-fingers').checked = !!s.showFingers;
      this.$('set-keyhints').checked = !!s.showKeyHints;
      this.$('set-latency').value = s.latencyMs || 0;
      this.$('set-latency-val').textContent = String(s.latencyMs || 0);
      this.$('set-a4').value = s.micA4Hz || 440;
      this.$('set-a4-val').textContent = String(s.micA4Hz || 440);
      this.$('set-mic-mute-backing').checked = !!s.micMuteBacking;

      // Trigger crisp re-render after layout adjustments
      requestAnimationFrame(() => {
        if (this.activeView === 'play') {
          this.highway.resize();
          this.playStaff.resize();
          this.highway._render();
        } else if (this.activeView === 'chords') {
          this.chordStaff.resize();
          this.chordExplorer._refreshVisuals();
        } else if (this.activeView === 'freeplay') {
          this._updateFreePlayVisuals();
        } else if (this.activeView === 'trainers') {
          this.trainers._renderSightStaff();
        }
      });
    }

    _refreshAfterUserOrReset() {
      if (this.highway) this.highway.pause();
      this._applyAllSettings();
      this._renderHeaderProfile();
      this._renderLibrary();
      if (this.trainers) this.trainers.syncFromStorage();
      if (this.chordExplorer) {
        this.chordExplorer.justMastered = false;
        if (this.activeView === 'chords') {
          this.chordExplorer._refreshVisuals();
          this._renderChordsUI(this.chordExplorer.getSnapshot());
        }
      }
    }

    _renderHeaderProfile() {
      const user = this.storage.getActiveUser();
      const rank = this.storage.getRankInfo();
      const badgeEl = this.$('rank-badge');
      badgeEl.textContent = user.avatar;
      this.$('rank-title').textContent = user.name;
      this.$('open-profile-btn').style.borderColor = user.color + '66';
      this.$('xp-bar-fill').style.width = Math.round(rank.progress * 100) + '%';
      this.$('streak-count').textContent = String(this.storage.state.streakDays || 1);
    }

    _populateProfileModal() {
      const user = this.storage.getActiveUser();
      const rank = this.storage.getRankInfo();
      const badge = this.$('prof-badge');
      badge.textContent = user.avatar;
      badge.style.borderColor = user.color;
      this.$('prof-user-name').textContent = user.name;
      this.$('prof-rank-title').textContent = `Lv.${rank.current.level} · ${rank.current.title}`;
      this.$('prof-xp-detail').textContent = rank.next
        ? `${rank.xp.toLocaleString()} XP · Next rank "${rank.next.title}" at ${rank.next.xp.toLocaleString()} XP`
        : `${rank.xp.toLocaleString()} XP · Maximum Rank Reached!`;
      this.$('prof-xp-fill').style.width = Math.round(rank.progress * 100) + '%';
      this.$('prof-notes').textContent = (this.storage.state.notesPlayed || 0).toLocaleString();
      this.$('prof-stars').textContent = String(this.storage.getTotalStars());
      this.$('prof-chords').textContent = `${this.storage.getMasteredChordCount()}/216`;
      this.$('prof-streak').textContent = (this.storage.state.streakDays || 1) + 'd';
      this.$('reset-target-caption').textContent = `Applies only to ${user.name} (other players are unaffected)`;

      const achList = this.$('achievements-list');
      const unlocked = this.storage.state.achievements || {};
      achList.innerHTML = Storage.ACHIEVEMENTS.map(a => `
        <div class="ach-item ${unlocked[a.id] ? 'unlocked' : ''}">
          <span class="ach-icon">${a.icon}</span>
          <div>
            <div class="ach-title">${this._esc(a.title)}</div>
            <div class="ach-desc">${this._esc(a.desc)}</div>
          </div>
        </div>
      `).join('');

      this.pendingResetScope = null;
      this.$('reset-confirm-bar').classList.remove('open');
    }

    _openProfileModal() {
      this._populateProfileModal();
      this._openModal('profile-modal');
    }

    _openUsersModal(editUserId = null) {
      this.pendingDeleteUserId = null;
      if (editUserId) {
        const found = this.storage.getUsers().find(u => u.id === editUserId);
        if (found) {
          this.editingUserId = found.id;
          this.selectedFormAvatar = found.avatar;
          this.selectedFormColor = found.color;
          this.$('user-form-title').textContent = `✏️ Edit "${found.name}"`;
          this.$('user-name-input').value = found.name;
          this.$('btn-user-save').textContent = 'Save Changes';
          this.$('btn-user-cancel-edit').style.display = 'inline-block';
        }
      } else {
        this._resetUserForm();
      }
      this._renderUsersModal();
      this._openModal('users-modal');
    }

    _resetUserForm() {
      this.editingUserId = null;
      const usersCount = this.storage.getUsers().length;
      this.selectedFormAvatar = Storage.AVATARS[usersCount % Storage.AVATARS.length];
      this.selectedFormColor = Storage.PROFILE_COLORS[usersCount % Storage.PROFILE_COLORS.length];
      this.$('user-form-title').textContent = '＋ Add New Player';
      this.$('user-name-input').value = '';
      this.$('btn-user-save').textContent = 'Create & Switch';
      this.$('btn-user-cancel-edit').style.display = 'none';
    }

    _renderUsersModal() {
      const users = this.storage.getUsers();
      const grid = this.$('users-grid');
      grid.innerHTML = '';

      for (const u of users) {
        const card = document.createElement('div');
        card.className = 'user-card' + (u.isActive ? ' active' : '');
        const isConfirmingDel = this.pendingDeleteUserId === u.id;
        card.innerHTML = `
          <div class="user-card-avatar" style="border-color:${this._esc(u.color)}">${u.avatar}</div>
          <div class="user-card-info">
            <div class="user-card-name">
              <span>${this._esc(u.name)}</span>
              ${u.isActive ? '<span class="user-active-tag">Active</span>' : ''}
            </div>
            <div class="user-card-meta">Lv.${u.rank.level} ${this._esc(u.rank.title)}</div>
            <div class="user-card-meta">★ ${u.totalStars} · ${u.xp.toLocaleString()} XP · ${u.masteredChords} chords</div>
          </div>
          <div class="user-card-actions">
            <button class="mini-btn" data-edit-user="${u.id}" title="Edit Name & Avatar">✏️</button>
            ${users.length > 1 ? `<button class="mini-btn" data-del-user="${u.id}" title="Delete Player" style="${isConfirmingDel ? 'background:#dc2626;color:#fff;border-color:#dc2626;' : 'color:var(--accent-danger);'}">${isConfirmingDel ? 'Sure?' : '🗑'}</button>` : ''}
          </div>
        `;

        card.addEventListener('click', (e) => {
          if (e.target.closest('button')) return;
          if (!u.isActive) {
            this.storage.switchUser(u.id);
            this._closeModal('users-modal');
            this.showToast(u.avatar, `Switched to ${u.name}`, `Lv.${u.rank.level} ${u.rank.title} · ${u.totalStars} Stars`);
          } else {
            this._closeModal('users-modal');
          }
        });

        card.querySelector('[data-edit-user]').addEventListener('click', (e) => {
          e.stopPropagation();
          this._openUsersModal(u.id);
        });

        const delBtn = card.querySelector('[data-del-user]');
        if (delBtn) {
          delBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (this.pendingDeleteUserId !== u.id) {
              this.pendingDeleteUserId = u.id;
              this._renderUsersModal();
              return;
            }
            const res = this.storage.deleteUser(u.id);
            this.pendingDeleteUserId = null;
            if (res.ok) {
              if (this.editingUserId === u.id) this._resetUserForm();
              this._renderUsersModal();
              this.showToast('🗑️', 'Player Removed', `"${u.name}" profile was deleted.`);
            }
          });
        }

        grid.appendChild(card);
      }

      // Render Avatar & Color pickers
      const avWrap = this.$('user-avatar-picker');
      avWrap.innerHTML = Storage.AVATARS.map(av =>
        `<button type="button" class="avatar-opt ${av === this.selectedFormAvatar ? 'selected' : ''}" data-pick-av="${av}">${av}</button>`
      ).join('');
      avWrap.querySelectorAll('[data-pick-av]').forEach(btn => {
        btn.addEventListener('click', () => {
          this.selectedFormAvatar = btn.dataset.pickAv;
          this._renderUsersModal();
        });
      });

      const colWrap = this.$('user-color-picker');
      colWrap.innerHTML = Storage.PROFILE_COLORS.map(col =>
        `<button type="button" class="color-opt ${col === this.selectedFormColor ? 'selected' : ''}" data-pick-col="${col}" style="background:${col}"></button>`
      ).join('');
      colWrap.querySelectorAll('[data-pick-col]').forEach(btn => {
        btn.addEventListener('click', () => {
          this.selectedFormColor = btn.dataset.pickCol;
          this._renderUsersModal();
        });
      });
    }

    _bindModalsAndSettings() {
      this.$('open-settings-btn').addEventListener('click', () => this._openModal('settings-modal'));
      this.$('open-profile-btn').addEventListener('click', () => this._openProfileModal());
      this.$('open-users-btn').addEventListener('click', () => this._openUsersModal());

      this.$('btn-prof-switch-user').addEventListener('click', () => {
        this._closeModal('profile-modal');
        this._openUsersModal();
      });
      this.$('btn-prof-edit-user').addEventListener('click', () => {
        this._closeModal('profile-modal');
        this._openUsersModal(this.storage.getActiveUser().id);
      });

      // Add / Edit User submission
      const submitUserForm = () => {
        const name = this.$('user-name-input').value.trim();
        if (!name) {
          this.showToast('✏️', 'Name Required', 'Please enter a player name.');
          this.$('user-name-input').focus();
          return;
        }
        if (this.editingUserId) {
          this.storage.updateUserProfile(this.editingUserId, {
            name,
            avatar: this.selectedFormAvatar,
            color: this.selectedFormColor
          });
          this.showToast(this.selectedFormAvatar, 'Profile Updated', `Saved changes for ${name}!`);
          this._resetUserForm();
          this._renderUsersModal();
        } else {
          this.storage.createUser(name, this.selectedFormAvatar, this.selectedFormColor, true);
          this._closeModal('users-modal');
          this.showToast(this.selectedFormAvatar, `Welcome, ${name}!`, 'New player profile created & active.');
        }
      };

      this.$('btn-user-save').addEventListener('click', submitUserForm);
      this.$('user-name-input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') submitUserForm();
      });
      this.$('btn-user-cancel-edit').addEventListener('click', () => {
        this._resetUserForm();
        this._renderUsersModal();
      });

      // Granular Reset Stats buttons with safe 2-step inline confirmation
      const resetLabels = {
        songs:   'all Lesson & Song stars and high scores',
        chords:  'all Mastered Chords (0/216)',
        arcade:  'all Skill Arcade records (Sight-Reading, Chord Dojo & Ear Echo)',
        all:     'ALL stats, XP, stars, chords & badges (keeping settings)',
        factory: 'EVERYTHING — all stats AND personal settings'
      };

      document.querySelectorAll('[data-reset-scope]').forEach(btn => {
        btn.addEventListener('click', () => {
          const scope = btn.dataset.resetScope;
          const user = this.storage.getActiveUser();
          this.pendingResetScope = scope;
          this.$('reset-confirm-msg').textContent =
            `Reset ${resetLabels[scope]} for "${user.name}"? This cannot be undone.`;
          this.$('reset-confirm-bar').classList.add('open');
        });
      });

      this.$('btn-cancel-reset').addEventListener('click', () => {
        this.pendingResetScope = null;
        this.$('reset-confirm-bar').classList.remove('open');
      });

      this.$('btn-confirm-reset').addEventListener('click', () => {
        if (!this.pendingResetScope) return;
        const scope = this.pendingResetScope;
        const user = this.storage.getActiveUser();
        this.storage.resetStats(scope);
        this.pendingResetScope = null;
        this.$('reset-confirm-bar').classList.remove('open');
        this._populateProfileModal();
        this.showToast('↺', 'Stats Reset', `Cleared ${resetLabels[scope]} for ${user.name}.`);
      });

      this.$('midi-status-btn').addEventListener('click', async () => {
        const ok = await this.midi.init();
        if (ok && this.midi.connectedDevices.length === 0) {
          this.showToast('🔌', 'MIDI Ready', 'Plug in any USB or Bluetooth MIDI keyboard — it connects automatically!');
        } else if (!ok) {
          this.showToast('⌨️', 'Play With QWERTY or Touch', 'Web MIDI requires localhost/HTTPS in Chrome or Edge. Computer keyboard & touch work everywhere!');
        }
      });

      document.querySelectorAll('[data-close-modal]').forEach(btn => {
        btn.addEventListener('click', () => this._closeModal(btn.dataset.closeModal));
      });
      document.querySelectorAll('.modal-backdrop').forEach(bd => {
        bd.addEventListener('click', (e) => {
          if (e.target === bd) bd.classList.remove('open');
        });
      });

      const bindSetting = (id, key, transform = v => v) => {
        const el = this.$(id);
        const evName = el.type === 'range' ? 'input' : 'change';
        el.addEventListener(evName, () => {
          const raw = el.type === 'checkbox' ? el.checked : el.value;
          this.storage.updateSetting(key, transform(raw));
          this._applyAllSettings();
        });
      };

      bindSetting('set-theme', 'theme');
      bindSetting('set-instrument', 'instrument');
      bindSetting('set-volume', 'volume', v => parseInt(v, 10) / 100);
      bindSetting('set-reverb', 'reverb', v => parseInt(v, 10) / 100);
      bindSetting('set-labels', 'noteLabels');
      bindSetting('set-keylayout', 'keyLayout');
      bindSetting('set-range', 'keyboardRange');
      bindSetting('set-fingers', 'showFingers', Boolean);
      bindSetting('set-keyhints', 'showKeyHints', Boolean);
      bindSetting('set-latency', 'latencyMs', v => parseInt(v, 10));
      bindSetting('set-a4', 'micA4Hz', v => parseInt(v, 10));
      bindSetting('set-mic-mute-backing', 'micMuteBacking', Boolean);
    }

    _bindGlobalEvents() {
      // Top navigation
      document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => this.switchView(btn.dataset.view));
      });
      this.$('brand-home').addEventListener('click', () => this.switchView('library'));

      // Computer Keyboard -> Piano + Shortcuts
      global.addEventListener('keydown', (e) => {
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

        if (e.code === 'Escape') {
          const openModal = document.querySelector('.modal-backdrop.open');
          if (openModal) {
            openModal.classList.remove('open');
          } else if (this.activeView === 'play') {
            this.highway.togglePlayPause();
          }
          return;
        }

        if (e.code === 'Space') {
          e.preventDefault();
          if (!e.repeat) this._setSustain(true);
          return;
        }

        if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
          e.preventDefault();
          if (!e.repeat) {
            const cur = this.storage.getSettings().octaveShift || 0;
            const next = Math.max(-1, Math.min(1, cur + (e.code === 'ArrowRight' ? 1 : -1)));
            if (next !== cur) {
              this.storage.updateSetting('octaveShift', next);
              this._applyAllSettings();
            }
          }
          return;
        }

        // Don't hijack browser shortcuts (Ctrl+R, Alt+..., Meta+...)
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.repeat) return;

        const midi = this.keyMap.codeToMidi[e.code];
        if (midi !== undefined) {
          e.preventDefault();
          this.heldQwertyCodes.set(e.code, midi);
          this.handleNoteOn(midi, 0.84, 'qwerty');
        }
      });

      global.addEventListener('keyup', (e) => {
        if (e.code === 'Space') {
          this._setSustain(false);
          return;
        }
        if (this.heldQwertyCodes.has(e.code)) {
          const midi = this.heldQwertyCodes.get(e.code);
          this.heldQwertyCodes.delete(e.code);
          this.handleNoteOff(midi, 'qwerty');
        }
      });

      // Release all QWERTY notes if window loses focus
      global.addEventListener('blur', () => {
        this._setSustain(false);
        for (const midi of this.heldQwertyCodes.values()) {
          this.handleNoteOff(midi, 'qwerty');
        }
        this.heldQwertyCodes.clear();
      });

      // Responsive canvas resizing
      global.addEventListener('resize', () => {
        if (this.activeView === 'play') {
          this.highway.resize();
          this.playStaff.resize();
          this.highway._render();
        } else if (this.activeView === 'chords') {
          this.chordStaff.resize();
          this.chordExplorer._refreshVisuals();
        } else if (this.activeView === 'trainers') {
          this.sightStaff.resize();
          this.trainers._renderSightStaff();
        } else if (this.activeView === 'freeplay') {
          this.freePlayStaff.resize();
          this._updateFreePlayVisuals();
        }
      });
    }

    _openModal(id) {
      const el = this.$(id);
      if (el) el.classList.add('open');
    }

    _closeModal(id) {
      const el = this.$(id);
      if (el) el.classList.remove('open');
    }

    showToast(icon, title, message) {
      const stack = this.$('toast-stack');
      if (!stack) return;
      const toast = document.createElement('div');
      toast.className = 'toast';
      toast.innerHTML = `
        <span style="font-size:22px;">${icon}</span>
        <div>
          <div style="font-size:13px;font-weight:800;color:var(--accent-gold);">${this._esc(title)}</div>
          <div style="font-size:12px;color:var(--text-primary);">${this._esc(message)}</div>
        </div>
      `;
      stack.appendChild(toast);
      setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(20px)';
        toast.style.transition = 'all 0.25s ease';
        setTimeout(() => toast.remove(), 260);
      }, 3600);
    }

    _esc(str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    global.KeyFlow.app = new KeyFlowApp();
  });
})(typeof window !== 'undefined' ? window : globalThis);
