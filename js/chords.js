/**
 * KeyFlow Piano - Interactive "Learn All Chords" Encyclopedia & Mastery Trainer
 * Covers 18 complete chord qualities across all 12 chromatic keys (216 chords),
 * with inversions, two-hand bass voicings, recommended fingerings, live Grand Staff,
 * audio block/arpeggio preview, famous transposed progressions, and Play-to-Master verification!
 */
(function (global) {
  'use strict';

  const { NOTE_NAMES_SHARP, NOTE_NAMES_FLAT, isBlackKey, midiToNoteName } = global.KeyFlow.Theory;

  const ROOT_KEYS = [
    { pc: 0,  label: 'C',     alt: '',   preferFlats: false, black: false },
    { pc: 1,  label: 'C♯',    alt: 'D♭', preferFlats: true,  black: true  },
    { pc: 2,  label: 'D',     alt: '',   preferFlats: false, black: false },
    { pc: 3,  label: 'E♭',    alt: 'D♯', preferFlats: true,  black: true  },
    { pc: 4,  label: 'E',     alt: '',   preferFlats: false, black: false },
    { pc: 5,  label: 'F',     alt: '',   preferFlats: true,  black: false },
    { pc: 6,  label: 'F♯',    alt: 'G♭', preferFlats: false, black: true  },
    { pc: 7,  label: 'G',     alt: '',   preferFlats: false, black: false },
    { pc: 8,  label: 'A♭',    alt: 'G♯', preferFlats: true,  black: true  },
    { pc: 9,  label: 'A',     alt: '',   preferFlats: false, black: false },
    { pc: 10, label: 'B♭',    alt: 'A♯', preferFlats: true,  black: true  },
    { pc: 11, label: 'B',     alt: '',   preferFlats: false, black: false }
  ];

  // 18 Complete Piano Chord Qualities (Triads, Sevenths & Sixths, Pop/Jazz Extended)
  const CHORD_LIBRARY = [
    // ---- TRIADS ----
    {
      id: 'major', name: 'Major', short: '', category: 'triad', difficulty: 1,
      intervals: [0, 4, 7], degrees: ['1', '3', '5'],
      intervalNames: ['Root', 'Major 3rd', 'Perfect 5th'],
      fingers: [[1, 3, 5], [1, 2, 5], [1, 3, 5]],
      mood: 'Bright, stable & joyful',
      tip: 'The foundational building block of Western music — count 4 half-steps up from the root, then 3 more.'
    },
    {
      id: 'minor', name: 'Minor', short: 'm', category: 'triad', difficulty: 1,
      intervals: [0, 3, 7], degrees: ['1', '♭3', '5'],
      intervalNames: ['Root', 'Minor 3rd', 'Perfect 5th'],
      fingers: [[1, 3, 5], [1, 2, 5], [1, 3, 5]],
      mood: 'Warm, emotional & reflective',
      tip: 'Just lower the middle note (3rd) of a Major chord by one single half-step!'
    },
    {
      id: 'sus2', name: 'Suspended 2', short: 'sus2', category: 'triad', difficulty: 1,
      intervals: [0, 2, 7], degrees: ['1', '2', '5'],
      intervalNames: ['Root', 'Major 2nd', 'Perfect 5th'],
      fingers: [[1, 2, 5], [1, 3, 5], [1, 4, 5]],
      mood: 'Airy, modern & open',
      tip: 'Replaces the 3rd with the 2nd — huge in pop ballads and acoustic piano intros.'
    },
    {
      id: 'sus4', name: 'Suspended 4', short: 'sus4', category: 'triad', difficulty: 1,
      intervals: [0, 5, 7], degrees: ['1', '4', '5'],
      intervalNames: ['Root', 'Perfect 4th', 'Perfect 5th'],
      fingers: [[1, 4, 5], [1, 2, 5], [1, 3, 5]],
      mood: 'Anticipatory & uplifting',
      tip: 'Creates gentle tension that loves resolving smoothly down to a Major triad (4 → 3).'
    },
    {
      id: 'dim', name: 'Diminished', short: 'dim', category: 'triad', difficulty: 2,
      intervals: [0, 3, 6], degrees: ['1', '♭3', '♭5'],
      intervalNames: ['Root', 'Minor 3rd', 'Diminished 5th'],
      fingers: [[1, 3, 5], [1, 2, 5], [1, 3, 5]],
      mood: 'Suspenseful & dramatic',
      tip: 'Two stacked minor thirds (3 + 3 half-steps) — ideal as a passing chord leading into a new harmony.'
    },
    {
      id: 'aug', name: 'Augmented', short: 'aug', category: 'triad', difficulty: 2,
      intervals: [0, 4, 8], degrees: ['1', '3', '♯5'],
      intervalNames: ['Root', 'Major 3rd', 'Augmented 5th'],
      fingers: [[1, 3, 5], [1, 3, 5], [1, 3, 5]],
      mood: 'Dreamy, mysterious & floating',
      tip: 'Two symmetrical major thirds (4 + 4 half-steps) — classic in Beatles ballads and film scores.'
    },

    // ---- SEVENTHS & SIXTHS ----
    {
      id: 'dom7', name: 'Dominant 7th', short: '7', category: 'seventh', difficulty: 2,
      intervals: [0, 4, 7, 10], degrees: ['1', '3', '5', '♭7'],
      intervalNames: ['Root', 'Major 3rd', 'Perfect 5th', 'Minor 7th'],
      fingers: [[1, 2, 3, 5], [1, 2, 4, 5], [1, 2, 4, 5], [1, 2, 3, 5]],
      mood: 'Bluesy, soulful & pulls home',
      tip: 'Major triad + flat 7th (2 half-steps below the octave). Drives jazz, blues, and classical cadences!'
    },
    {
      id: 'maj7', name: 'Major 7th', short: 'maj7', category: 'seventh', difficulty: 2,
      intervals: [0, 4, 7, 11], degrees: ['1', '3', '5', '7'],
      intervalNames: ['Root', 'Major 3rd', 'Perfect 5th', 'Major 7th'],
      fingers: [[1, 2, 3, 5], [1, 2, 4, 5], [1, 2, 4, 5], [1, 2, 3, 5]],
      mood: 'Lush, romantic & dreamy',
      tip: 'Major triad + Major 7th (1 half-step below the octave). The signature sound of Satie and lo-fi jazz!'
    },
    {
      id: 'min7', name: 'Minor 7th', short: 'm7', category: 'seventh', difficulty: 2,
      intervals: [0, 3, 7, 10], degrees: ['1', '♭3', '5', '♭7'],
      intervalNames: ['Root', 'Minor 3rd', 'Perfect 5th', 'Minor 7th'],
      fingers: [[1, 2, 3, 5], [1, 2, 4, 5], [1, 2, 4, 5], [1, 2, 3, 5]],
      mood: 'Smooth, groovy & mellow',
      tip: 'Minor triad + flat 7th — notice the top three notes form a Major triad (e.g., Am7 = A + C Major)!'
    },
    {
      id: 'm7b5', name: 'Half-Diminished 7', short: 'm7♭5', category: 'seventh', difficulty: 3,
      intervals: [0, 3, 6, 10], degrees: ['1', '♭3', '♭5', '♭7'],
      intervalNames: ['Root', 'Minor 3rd', 'Diminished 5th', 'Minor 7th'],
      fingers: [[1, 2, 3, 5], [1, 2, 4, 5], [1, 2, 4, 5], [1, 2, 3, 5]],
      mood: 'Bittersweet jazz noir',
      tip: 'Diminished triad + minor 7th — essential ii chord in minor-key jazz progressions.'
    },
    {
      id: 'dim7', name: 'Diminished 7th', short: 'dim7', category: 'seventh', difficulty: 3,
      intervals: [0, 3, 6, 9], degrees: ['1', '♭3', '♭5', '𝄫7'],
      intervalNames: ['Root', 'Minor 3rd', 'Diminished 5th', 'Diminished 7th'],
      fingers: [[1, 2, 3, 5], [1, 2, 3, 5], [1, 2, 3, 5], [1, 2, 3, 5]],
      mood: 'Theatrical & symmetrical',
      tip: 'Every note is spaced exactly 3 half-steps apart — only 3 unique dim7 shapes exist on the whole piano!'
    },
    {
      id: 'mmaj7', name: 'Minor-Major 7th', short: 'm(maj7)', category: 'seventh', difficulty: 3,
      intervals: [0, 3, 7, 11], degrees: ['1', '♭3', '5', '7'],
      intervalNames: ['Root', 'Minor 3rd', 'Perfect 5th', 'Major 7th'],
      fingers: [[1, 2, 3, 5], [1, 2, 4, 5], [1, 2, 4, 5], [1, 2, 3, 5]],
      mood: 'Cinematic spy & thriller',
      tip: 'Minor triad + bright Major 7th — famous as the mysterious James Bond ending chord!'
    },
    {
      id: 'maj6', name: 'Major 6th', short: '6', category: 'seventh', difficulty: 2,
      intervals: [0, 4, 7, 9], degrees: ['1', '3', '5', '6'],
      intervalNames: ['Root', 'Major 3rd', 'Perfect 5th', 'Major 6th'],
      fingers: [[1, 2, 3, 5], [1, 2, 4, 5], [1, 2, 4, 5], [1, 2, 3, 5]],
      mood: 'Warm vintage swing',
      tip: 'Major triad + Major 6th — warm, cheerful jazz & bossa nova tonic alternative to Maj7.'
    },
    {
      id: 'min6', name: 'Minor 6th', short: 'm6', category: 'seventh', difficulty: 2,
      intervals: [0, 3, 7, 9], degrees: ['1', '♭3', '5', '6'],
      intervalNames: ['Root', 'Minor 3rd', 'Perfect 5th', 'Major 6th'],
      fingers: [[1, 2, 3, 5], [1, 2, 4, 5], [1, 2, 4, 5], [1, 2, 3, 5]],
      mood: 'Sophisticated Parisian waltz',
      tip: 'Minor triad + Major 6th — beloved in gypsy jazz, film noir, and French chanson.'
    },

    // ---- POP, JAZZ & EXTENDED ----
    {
      id: 'add9', name: 'Add 9', short: 'add9', category: 'extended', difficulty: 2,
      intervals: [0, 2, 4, 7], degrees: ['1', '2/9', '3', '5'],
      intervalNames: ['Root', 'Major 9th (2nd)', 'Major 3rd', 'Perfect 5th'],
      fingers: [[1, 2, 3, 5], [1, 2, 4, 5], [1, 2, 4, 5]],
      mood: 'Shimmering pop & worship',
      tip: 'Play a Major triad and tuck the 2nd (9th) right inside — instantly elevates simple pop songs!'
    },
    {
      id: 'maj9', name: 'Major 9th', short: 'maj9', category: 'extended', difficulty: 3,
      intervals: [0, 4, 7, 11, 14], degrees: ['1', '3', '5', '7', '9'],
      intervalNames: ['Root', 'Major 3rd', 'Perfect 5th', 'Major 7th', 'Major 9th'],
      fingers: [[1, 2, 3, 4, 5]],
      mood: 'Velvety neo-soul & R&B',
      tip: 'Stack a Minor triad on the 3rd degree over the root — instant studio neo-soul richness!'
    },
    {
      id: 'dom9', name: 'Dominant 9th', short: '9', category: 'extended', difficulty: 3,
      intervals: [0, 4, 7, 10, 14], degrees: ['1', '3', '5', '♭7', '9'],
      intervalNames: ['Root', 'Major 3rd', 'Perfect 5th', 'Minor 7th', 'Major 9th'],
      fingers: [[1, 2, 3, 4, 5]],
      mood: 'Funky, jazzy & upbeat',
      tip: 'Dominant 7th topped with a bright 9th — classic funk, Stevie Wonder & jazz-blues color!'
    },
    {
      id: 'min9', name: 'Minor 9th', short: 'm9', category: 'extended', difficulty: 3,
      intervals: [0, 3, 7, 10, 14], degrees: ['1', '♭3', '5', '♭7', '9'],
      intervalNames: ['Root', 'Minor 3rd', 'Perfect 5th', 'Minor 7th', 'Major 9th'],
      fingers: [[1, 2, 3, 4, 5]],
      mood: 'Chill midnight lo-fi',
      tip: 'Minor 7th + shimmering 9th — the unmistakable late-night chillhop and contemporary jazz chord.'
    }
  ];

  // Iconic Progressions Transposed Dynamically to Any Selected Root Key!
  const PROGRESSIONS = [
    {
      id: 'pop', name: 'Pop Anthem (I–V–vi–IV)',
      steps: [
        { offset: 0, chordId: 'major', roman: 'I' },
        { offset: 7, chordId: 'major', roman: 'V' },
        { offset: 9, chordId: 'minor', roman: 'vi' },
        { offset: 5, chordId: 'major', roman: 'IV' }
      ]
    },
    {
      id: 'fifties', name: '50s Classic (I–vi–IV–V)',
      steps: [
        { offset: 0, chordId: 'major', roman: 'I' },
        { offset: 9, chordId: 'minor', roman: 'vi' },
        { offset: 5, chordId: 'major', roman: 'IV' },
        { offset: 7, chordId: 'major', roman: 'V' }
      ]
    },
    {
      id: 'jazz', name: 'Jazz ii–V–I (ii7–V7–Imaj7–vi7)',
      steps: [
        { offset: 2, chordId: 'min7', roman: 'ii7' },
        { offset: 7, chordId: 'dom7', roman: 'V7' },
        { offset: 0, chordId: 'maj7', roman: 'Imaj7' },
        { offset: 9, chordId: 'min7', roman: 'vi7' }
      ]
    },
    {
      id: 'cinematic', name: 'Cinematic Minor (vi–IV–I–V)',
      steps: [
        { offset: 9, chordId: 'minor', roman: 'vi' },
        { offset: 5, chordId: 'major', roman: 'IV' },
        { offset: 0, chordId: 'major', roman: 'I' },
        { offset: 7, chordId: 'major', roman: 'V' }
      ]
    },
    {
      id: 'blues', name: 'Blues Groove (I7–IV7–V7–I7)',
      steps: [
        { offset: 0, chordId: 'dom7', roman: 'I7' },
        { offset: 5, chordId: 'dom7', roman: 'IV7' },
        { offset: 7, chordId: 'dom7', roman: 'V7' },
        { offset: 0, chordId: 'dom7', roman: 'I7' }
      ]
    },
    {
      id: 'lofi', name: 'Dreamy Lo-Fi (Imaj7–vi7–ii9–V7)',
      steps: [
        { offset: 0, chordId: 'maj7', roman: 'Imaj7' },
        { offset: 9, chordId: 'min7', roman: 'vi7' },
        { offset: 2, chordId: 'min9', roman: 'ii9' },
        { offset: 7, chordId: 'dom7', roman: 'V7' }
      ]
    }
  ];

  function getChordDef(chordId) {
    return CHORD_LIBRARY.find(c => c.id === chordId) || CHORD_LIBRARY[0];
  }

  function getRootMeta(rootPc) {
    return ROOT_KEYS[((rootPc % 12) + 12) % 12];
  }

  /**
   * Build exact playable MIDI voicing, fingerings, slash symbol, and pitch classes for any chord & inversion!
   */
  function buildChordVoicing(rootPc, chordDef, inversion = 0, addBassRoot = false) {
    const root = getRootMeta(rootPc);
    const maxInv = chordDef.intervals.length >= 5 ? 0 : Math.min(3, chordDef.intervals.length - 1);
    const inv = Math.max(0, Math.min(maxInv, inversion));

    // Anchor comfortably near C4 (60) so every voicing sits squarely within C3-C6
    let baseMidi = 60 + root.pc;
    if (root.pc >= 8) baseMidi -= 12; // Ab..B start at Ab3..B3 so inversions stay inside C3-C6

    let midis = chordDef.intervals.map(iv => baseMidi + iv);

    // Apply inversion by raising lowest note(s) by an octave
    for (let i = 0; i < inv; i++) {
      midis[0] += 12;
      midis.sort((a, b) => a - b);
    }

    // Keep right-hand voicing comfortably in [55..82]
    while (midis[midis.length - 1] > 83 && midis[0] >= 60) {
      midis = midis.map(m => m - 12);
    }
    while (midis[0] < 53) {
      midis = midis.map(m => m + 12);
    }

    const rhFingers = (chordDef.fingers[inv] || chordDef.fingers[0] || []);
    const notes = midis.map((midi, idx) => ({
      midi,
      pc: ((midi % 12) + 12) % 12,
      hand: 'R',
      finger: rhFingers[idx] || null,
      name: midiToNoteName(midi, root.preferFlats)
    }));

    // Optional Left-Hand bass root octave anchor (great for learning real 2-hand piano!)
    const bassNotes = [];
    if (addBassRoot) {
      let bassMidi = 48 + root.pc; // C3..B3
      if (bassMidi >= midis[0] - 2) bassMidi -= 12;
      if (bassMidi < 48) bassMidi += 12; // Keep inside default C3-C6 range
      if (bassMidi < midis[0]) {
        bassNotes.push({
          midi: bassMidi,
          pc: root.pc,
          hand: 'L',
          finger: 5,
          name: midiToNoteName(bassMidi, root.preferFlats)
        });
      }
    }

    const bassPc = ((midis[0] % 12) + 12) % 12;
    const names = root.preferFlats ? NOTE_NAMES_FLAT : NOTE_NAMES_SHARP;
    const slash = inv > 0 ? '/' + names[bassPc] : '';
    const symbol = root.label + chordDef.short + slash;
    const requiredPcs = Array.from(new Set(chordDef.intervals.map(iv => (root.pc + iv) % 12)));
    const noteLabels = chordDef.intervals.map(iv => names[(root.pc + iv) % 12]);

    return {
      root,
      chordDef,
      inversion: inv,
      maxInversion: maxInv,
      symbol,
      fullName: `${root.label} ${chordDef.name}`,
      requiredPcs,
      noteLabels,
      rhNotes: notes,
      bassNotes,
      allNotes: [...bassNotes, ...notes]
    };
  }

  class ChordExplorerController {
    constructor(deps) {
      this.audio = deps.audio;
      this.keyboard = deps.keyboard;
      this.storage = deps.storage;
      this.staff = deps.staff;
      this.onUpdateUI = deps.onUpdateUI || (() => {});
      this.onSpeakerPlayback = deps.onSpeakerPlayback || (() => {});

      this.isActiveView = false;
      this.realPianoMode = false;

      this.selectedRootPc = 0;       // C
      this.selectedChordId = 'major';
      this.selectedCategory = 'all'; // 'all' | 'triad' | 'seventh' | 'extended'
      this.inversion = 0;
      this.addBassRoot = false;

      this.heldMidis = new Set();
      this.justMastered = false;
      this.playTimers = [];
      this.activeProgId = null;
      this.activeProgStep = -1;
    }

    enterView() {
      this.isActiveView = true;
      this.heldMidis.clear();
      this.justMastered = false;
      this.keyboard.clearAllStates();
      this._refreshVisuals();
      this.onUpdateUI(this.getSnapshot());
    }

    leaveView() {
      this.isActiveView = false;
      this._stopPlaybackTimers();
      this.heldMidis.clear();
      this.keyboard.setTargetGuides([]);
    }

    selectRoot(pc) {
      this._stopPlaybackTimers();
      this.selectedRootPc = ((pc % 12) + 12) % 12;
      this.justMastered = false;
      this._refreshVisuals();
      this.onUpdateUI(this.getSnapshot());
    }

    selectChord(chordId, inversion = 0) {
      this._stopPlaybackTimers();
      this.selectedChordId = chordId;
      const def = getChordDef(chordId);
      const maxInv = def.intervals.length >= 5 ? 0 : Math.min(3, def.intervals.length - 1);
      this.inversion = Math.max(0, Math.min(maxInv, inversion));
      this.justMastered = false;
      this._refreshVisuals();
      this.onUpdateUI(this.getSnapshot());
    }

    selectCategory(cat) {
      this.selectedCategory = cat;
      this.onUpdateUI(this.getSnapshot());
    }

    setInversion(inv) {
      this._stopPlaybackTimers();
      this.inversion = inv;
      this._refreshVisuals();
      this.onUpdateUI(this.getSnapshot());
    }

    toggleBassRoot() {
      this.addBassRoot = !this.addBassRoot;
      this._refreshVisuals();
      this.onUpdateUI(this.getSnapshot());
    }

    jumpToNextUnmastered() {
      // Scan from current selection forward across all 12 roots x 18 chord types
      const totalChords = CHORD_LIBRARY.length;
      const startChordIdx = CHORD_LIBRARY.findIndex(c => c.id === this.selectedChordId);
      const startLinear = this.selectedRootPc * totalChords + Math.max(0, startChordIdx);
      const total = 12 * totalChords;

      for (let step = 1; step <= total; step++) {
        const idx = (startLinear + step) % total;
        const r = Math.floor(idx / totalChords);
        const c = CHORD_LIBRARY[idx % totalChords];
        if (this.selectedCategory !== 'all' && c.category !== this.selectedCategory) continue;
        if (!this.storage.isChordMastered(r, c.id)) {
          this.selectedRootPc = r;
          this.selectedChordId = c.id;
          this.inversion = 0;
          this.justMastered = false;
          this._refreshVisuals();
          this.onUpdateUI(this.getSnapshot());
          return;
        }
      }
      // If all mastered, simply advance to next chord
      const nextIdx = (Math.max(0, startChordIdx) + 1) % totalChords;
      this.selectChord(CHORD_LIBRARY[nextIdx].id, 0);
    }

    playCurrentChord(arpeggio = false) {
      this._stopPlaybackTimers();
      const voicing = this.getCurrentVoicing();
      const totalMs = arpeggio ? (voicing.allNotes.length * 140 + 1100) : 1200;
      this.onSpeakerPlayback(totalMs);

      voicing.allNotes.forEach((n, idx) => {
        const delay = arpeggio ? idx * 140 : 0;
        const t = setTimeout(() => {
          this.audio.noteOn(n.midi, n.hand === 'L' ? 0.72 : 0.80, { duration: arpeggio ? 1.1 : 1.0 });
          this.keyboard.flashKeyFeedback(n.midi, 'hit');
        }, delay);
        this.playTimers.push(t);
      });
    }

    playProgression(progId) {
      this._stopPlaybackTimers();
      const prog = PROGRESSIONS.find(p => p.id === progId);
      if (!prog) return;

      this.activeProgId = progId;
      const stepMs = 1150;
      this.onSpeakerPlayback(prog.steps.length * stepMs + 450);

      prog.steps.forEach((st, idx) => {
        const t = setTimeout(() => {
          if (!this.isActiveView) return;
          this.activeProgStep = idx;
          const stepRoot = (this.selectedRootPc + st.offset) % 12;
          const def = getChordDef(st.chordId);
          const voicing = buildChordVoicing(stepRoot, def, 0, true);

          // Visually illuminate chord on keyboard & staff
          this.keyboard.setTargetGuides(voicing.allNotes.map(n => ({
            midi: n.midi, hand: n.hand, finger: n.finger, waiting: true
          })));
          if (this.staff) {
            this.staff.renderStatic(voicing.allNotes.map(n => n.midi), {
              clef: 'grand',
              preferFlats: voicing.root.preferFlats,
              showNames: false
            });
          }

          voicing.allNotes.forEach((n, k) => {
            const nt = setTimeout(() => {
              this.audio.noteOn(n.midi, n.hand === 'L' ? 0.72 : 0.80, { duration: 0.95 });
              this.keyboard.flashKeyFeedback(n.midi, 'hit');
            }, k * 35);
            this.playTimers.push(nt);
          });
          this.onUpdateUI(this.getSnapshot());
        }, idx * stepMs);
        this.playTimers.push(t);
      });

      const endT = setTimeout(() => {
        this.activeProgId = null;
        this.activeProgStep = -1;
        this._refreshVisuals();
        this.onUpdateUI(this.getSnapshot());
      }, prog.steps.length * stepMs + 250);
      this.playTimers.push(endT);
    }

    _stopPlaybackTimers() {
      this.playTimers.forEach(t => clearTimeout(t));
      this.playTimers = [];
      this.activeProgId = null;
      this.activeProgStep = -1;
    }

    handleNoteOn(midi) {
      if (!this.isActiveView) return;
      this.heldMidis.add(midi);
      this._checkPracticeMatch();
    }

    handleNoteOff(midi) {
      this.heldMidis.delete(midi);
      if (this.isActiveView) {
        this.onUpdateUI(this.getSnapshot());
      }
    }

    _checkPracticeMatch() {
      const voicing = this.getCurrentVoicing();
      const heldPcs = new Set(Array.from(this.heldMidis).map(m => ((m % 12) + 12) % 12));
      const allReqPresent = voicing.requiredPcs.every(pc => heldPcs.has(pc));
      const noWrongExtra = Array.from(heldPcs).every(pc => voicing.requiredPcs.includes(pc));

      if (allReqPresent && noWrongExtra && !this.justMastered) {
        this.justMastered = true;
        const res = this.storage.markChordMastered(this.selectedRootPc, this.selectedChordId);
        this.heldMidis.forEach(m => this.keyboard.flashKeyFeedback(m, 'hit'));
        if (!this.realPianoMode) {
          this.audio.playFeedbackSFX('success');
        } else {
          this.onSpeakerPlayback(600);
        }
        this.onUpdateUI({ ...this.getSnapshot(), newlyMastered: res.isNew });
      } else {
        this.onUpdateUI(this.getSnapshot());
      }
    }

    getCurrentVoicing() {
      return buildChordVoicing(
        this.selectedRootPc,
        getChordDef(this.selectedChordId),
        this.inversion,
        this.addBassRoot
      );
    }

    _refreshVisuals() {
      if (!this.isActiveView) return;
      const voicing = this.getCurrentVoicing();
      this.keyboard.setTargetGuides(
        voicing.allNotes.map(n => ({
          midi: n.midi,
          hand: n.hand,
          finger: n.finger,
          waiting: true
        }))
      );
      if (this.staff) {
        this.staff.renderStatic(voicing.allNotes.map(n => n.midi), {
          clef: 'grand',
          preferFlats: voicing.root.preferFlats,
          showNames: false
        });
      }
    }

    getSnapshot() {
      const voicing = this.getCurrentVoicing();
      const heldPcs = new Set(Array.from(this.heldMidis).map(m => ((m % 12) + 12) % 12));
      const filteredLibrary = this.selectedCategory === 'all'
        ? CHORD_LIBRARY
        : CHORD_LIBRARY.filter(c => c.category === this.selectedCategory);

      const progressionsInKey = PROGRESSIONS.map(p => ({
        ...p,
        steps: p.steps.map(st => {
          const rPc = (this.selectedRootPc + st.offset) % 12;
          const rMeta = getRootMeta(rPc);
          const def = getChordDef(st.chordId);
          return {
            ...st,
            rootPc: rPc,
            symbol: rMeta.label + def.short
          };
        })
      }));

      return {
        selectedRootPc: this.selectedRootPc,
        selectedChordId: this.selectedChordId,
        selectedCategory: this.selectedCategory,
        inversion: this.inversion,
        addBassRoot: this.addBassRoot,
        voicing,
        heldPcs,
        justMastered: this.justMastered,
        isMastered: this.storage.isChordMastered(this.selectedRootPc, this.selectedChordId),
        totalMastered: this.storage.getMasteredChordCount(),
        totalChordsPossible: ROOT_KEYS.length * CHORD_LIBRARY.length,
        filteredLibrary,
        progressionsInKey,
        activeProgId: this.activeProgId,
        activeProgStep: this.activeProgStep
      };
    }
  }

  global.KeyFlow = global.KeyFlow || {};
  global.KeyFlow.Chords = {
    ROOT_KEYS,
    CHORD_LIBRARY,
    PROGRESSIONS,
    getChordDef,
    buildChordVoicing,
    ChordExplorerController
  };
})(typeof window !== 'undefined' ? window : globalThis);
