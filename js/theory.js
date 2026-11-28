/**
 * KeyFlow Piano - Music Theory, Note Math, Chords, Scales & Keyboard Mapping
 */
(function (global) {
  'use strict';

  const NOTE_NAMES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const NOTE_NAMES_FLAT  = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const SOLFEGE_NAMES    = ['Do', 'Di', 'Re', 'Ri', 'Mi', 'Fa', 'Fi', 'Sol', 'Si', 'La', 'Li', 'Ti'];
  const BLACK_PITCH_CLASSES = new Set([1, 3, 6, 8, 10]);

  // Diatonic step index within an octave (C=0, D=1, E=2, F=3, G=4, A=5, B=6)
  const PC_TO_DIATONIC = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];

  function isBlackKey(midi) {
    return BLACK_PITCH_CLASSES.has(((midi % 12) + 12) % 12);
  }

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function midiToNoteName(midi, preferFlats = false) {
    const pc = ((midi % 12) + 12) % 12;
    const octave = Math.floor(midi / 12) - 1;
    const names = preferFlats ? NOTE_NAMES_FLAT : NOTE_NAMES_SHARP;
    return names[pc] + octave;
  }

  function midiToPitchClass(midi, preferFlats = false) {
    const pc = ((midi % 12) + 12) % 12;
    return (preferFlats ? NOTE_NAMES_FLAT : NOTE_NAMES_SHARP)[pc];
  }

  function midiToSolfege(midi) {
    const pc = ((midi % 12) + 12) % 12;
    return SOLFEGE_NAMES[pc];
  }

  function noteNameToMidi(name) {
    if (typeof name === 'number') return name;
    const match = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(String(name).trim());
    if (!match) throw new Error('Invalid note name: ' + name);
    const letter = match[1].toUpperCase();
    const accidental = match[2];
    const octave = parseInt(match[3], 10);
    const baseMap = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    let pc = baseMap[letter];
    if (accidental === '#') pc += 1;
    if (accidental === 'b') pc -= 1;
    return (octave + 1) * 12 + pc;
  }

  /**
   * Returns diatonic staff step relative to C4 (Middle C = 0, D4 = 1, E4 = 2, B3 = -1, etc.)
   * Also returns accidental ('#' | 'b' | '')
   */
  function midiToStaffPosition(midi, preferFlats = false) {
    const pc = ((midi % 12) + 12) % 12;
    const octave = Math.floor(midi / 12) - 1;
    const isBlack = BLACK_PITCH_CLASSES.has(pc);
    let diatonicInOctave = PC_TO_DIATONIC[pc];
    let accidental = '';
    if (isBlack) {
      if (preferFlats) {
        diatonicInOctave = (PC_TO_DIATONIC[pc] + 1) % 7;
        accidental = 'b';
      } else {
        accidental = '#';
      }
    }
    const stepFromC4 = (octave - 4) * 7 + diatonicInOctave;
    return { stepFromC4, accidental, isBlack };
  }

  // Scales (intervals in semitones from root)
  const SCALES = {
    none:       { name: 'Off', intervals: [] },
    major:      { name: 'Major', intervals: [0, 2, 4, 5, 7, 9, 11] },
    minor:      { name: 'Natural Minor', intervals: [0, 2, 3, 5, 7, 8, 10] },
    pentatonic: { name: 'Major Pentatonic', intervals: [0, 2, 4, 7, 9] },
    minPent:    { name: 'Minor Pentatonic', intervals: [0, 3, 5, 7, 10] },
    blues:      { name: 'Blues', intervals: [0, 3, 5, 6, 7, 10] },
    dorian:     { name: 'Dorian', intervals: [0, 2, 3, 5, 7, 9, 10] },
    harmonicMin:{ name: 'Harmonic Minor', intervals: [0, 2, 3, 5, 7, 8, 11] }
  };

  function getScalePitchClasses(rootPc, scaleId) {
    const scale = SCALES[scaleId];
    if (!scale || !scale.intervals.length) return new Set();
    return new Set(scale.intervals.map(i => (rootPc + i) % 12));
  }

  // Chord dictionary for chord detection, Chord Dojo, and Chord Library
  const CHORD_PATTERNS = [
    { suffix: 'Major',      short: '',        intervals: [0, 4, 7],        tier: 1, hint: 'Bright & happy triad (Root + M3 + P5)' },
    { suffix: 'Minor',      short: 'm',       intervals: [0, 3, 7],        tier: 1, hint: 'Warm & emotional triad (Root + m3 + P5)' },
    { suffix: 'Power (5)',  short: '5',       intervals: [0, 7],           tier: 1, hint: 'Open fifth (Root + P5)' },
    { suffix: 'Sus4',       short: 'sus4',    intervals: [0, 5, 7],        tier: 2, hint: 'Suspended 4th (Root + P4 + P5)' },
    { suffix: 'Sus2',       short: 'sus2',    intervals: [0, 2, 7],        tier: 2, hint: 'Airy suspended 2nd (Root + M2 + P5)' },
    { suffix: 'Dim',        short: 'dim',     intervals: [0, 3, 6],        tier: 2, hint: 'Tense diminished triad (Root + m3 + d5)' },
    { suffix: 'Aug',        short: 'aug',     intervals: [0, 4, 8],        tier: 2, hint: 'Dreamy augmented triad (Root + M3 + A5)' },
    { suffix: 'Maj7',       short: 'maj7',    intervals: [0, 4, 7, 11],    tier: 3, hint: 'Lush jazz major 7th (1-3-5-7)' },
    { suffix: 'Dom7',       short: '7',       intervals: [0, 4, 7, 10],    tier: 2, hint: 'Bluesy dominant 7th (1-3-5-b7)' },
    { suffix: 'Min7',       short: 'm7',      intervals: [0, 3, 7, 10],    tier: 2, hint: 'Smooth minor 7th (1-b3-5-b7)' },
    { suffix: 'Half-Dim 7', short: 'm7b5',    intervals: [0, 3, 6, 10],    tier: 3, hint: 'Jazz minor 7 flat 5 (1-b3-b5-b7)' },
    { suffix: 'Min(Maj7)',  short: 'm(maj7)', intervals: [0, 3, 7, 11],    tier: 3, hint: 'Cinematic spy/noir minor-major 7th' },
    { suffix: 'Add9',       short: 'add9',    intervals: [0, 2, 4, 7],     tier: 3, hint: 'Shimmering pop triad + 9th' },
    { suffix: 'Min6',       short: 'm6',      intervals: [0, 3, 7, 9],     tier: 3, hint: 'Noir minor 6th chord' },
    { suffix: 'Maj6',       short: '6',       intervals: [0, 4, 7, 9],     tier: 3, hint: 'Sweet vintage major 6th' },
    { suffix: 'Dim7',       short: 'dim7',    intervals: [0, 3, 6, 9],     tier: 3, hint: 'Dramatic symmetrical diminished 7th' },
    { suffix: 'Maj9',       short: 'maj9',    intervals: [0, 2, 4, 7, 11], tier: 3, hint: 'Rich neo-soul major 9th (1-3-5-7-9)' },
    { suffix: 'Dom9',       short: '9',       intervals: [0, 2, 4, 7, 10], tier: 3, hint: 'Funky jazz dominant 9th (1-3-5-b7-9)' },
    { suffix: 'Min9',       short: 'm9',      intervals: [0, 2, 3, 7, 10], tier: 3, hint: 'Velvety lo-fi minor 9th (1-b3-5-b7-9)' }
  ];

  /**
   * Detect chord from an array/Set of active MIDI note numbers.
   * Returns { name, symbol, rootPc, inversion, notes } or null.
   */
  function detectChord(midiNotes) {
    const arr = Array.from(new Set(midiNotes)).sort((a, b) => a - b);
    if (arr.length < 2) return null;

    const pcs = Array.from(new Set(arr.map(n => ((n % 12) + 12) % 12)));
    const bassPc = ((arr[0] % 12) + 12) % 12;

    if (pcs.length < 2) {
      return {
        name: NOTE_NAMES_SHARP[bassPc] + ' Octave',
        symbol: NOTE_NAMES_SHARP[bassPc],
        rootPc: bassPc,
        inversion: ''
      };
    }

    let bestMatch = null;
    for (const rootPc of pcs) {
      const rel = pcs.map(p => (p - rootPc + 12) % 12).sort((a, b) => a - b);
      for (const pat of CHORD_PATTERNS) {
        if (pat.intervals.length !== rel.length) continue;
        let matches = true;
        for (let i = 0; i < rel.length; i++) {
          if (rel[i] !== pat.intervals[i]) {
            matches = false;
            break;
          }
        }
        if (matches) {
          const isRootPosition = rootPc === bassPc;
          const score = (isRootPosition ? 10 : 0) + (pat.tier === 1 ? 5 : pat.tier === 2 ? 3 : 1);
          if (!bestMatch || score > bestMatch.score) {
            const rootName = NOTE_NAMES_SHARP[rootPc];
            const bassName = NOTE_NAMES_SHARP[bassPc];
            const slash = isRootPosition ? '' : '/' + bassName;
            let inversion = isRootPosition ? 'Root Pos.' : 'Inversion';
            if (!isRootPosition && pat.intervals.length >= 3) {
              const bassInterval = (bassPc - rootPc + 12) % 12;
              if (bassInterval === pat.intervals[1]) inversion = '1st Inv.';
              else if (bassInterval === pat.intervals[2]) inversion = '2nd Inv.';
              else if (pat.intervals[3] && bassInterval === pat.intervals[3]) inversion = '3rd Inv.';
            }
            bestMatch = {
              score,
              rootPc,
              name: rootName + ' ' + pat.suffix,
              symbol: rootName + pat.short + slash,
              inversion
            };
          }
        }
      }
    }

    return bestMatch;
  }

  /**
   * QWERTY Keyboard-to-MIDI Layouts
   * Uses KeyboardEvent.code for physical layout reliability across keyboard locales.
   */
  const KEY_LAYOUTS = {
    dual: {
      name: 'Dual-Octave Studio (Z–M + Q–])',
      // Maps KeyboardEvent.code -> offset from baseC (default C3 = 48)
      map: {
        // Lower octave: C3 (0) to B3 (11)
        KeyZ: 0,  KeyS: 1,  KeyX: 2,  KeyD: 3,  KeyC: 4,
        KeyV: 5,  KeyG: 6,  KeyB: 7,  KeyH: 8,  KeyN: 9,  KeyJ: 10, KeyM: 11,
        // Upper octave: C4 (12) to G5 (31)
        KeyQ: 12, Digit2: 13, KeyW: 14, Digit3: 15, KeyE: 16,
        KeyR: 17, Digit5: 18, KeyT: 19, Digit6: 20, KeyY: 21, Digit7: 22, KeyU: 23,
        KeyI: 24, Digit9: 25, KeyO: 26, Digit0: 27, KeyP: 28,
        BracketLeft: 29, Equal: 30, BracketRight: 31
      },
      labels: {
        KeyZ: 'Z', KeyS: 'S', KeyX: 'X', KeyD: 'D', KeyC: 'C',
        KeyV: 'V', KeyG: 'G', KeyB: 'B', KeyH: 'H', KeyN: 'N', KeyJ: 'J', KeyM: 'M',
        KeyQ: 'Q', Digit2: '2', KeyW: 'W', Digit3: '3', KeyE: 'E',
        KeyR: 'R', Digit5: '5', KeyT: 'T', Digit6: '6', KeyY: 'Y', Digit7: '7', KeyU: 'U',
        KeyI: 'I', Digit9: '9', KeyO: 'O', Digit0: '0', KeyP: 'P',
        BracketLeft: '[', Equal: '=', BracketRight: ']'
      },
      defaultBaseC: 48 // C3
    },
    compact: {
      name: 'Classic Home Row (A–\')',
      map: {
        KeyA: 12, KeyW: 13, KeyS: 14, KeyE: 15, KeyD: 16,
        KeyF: 17, KeyT: 18, KeyG: 19, KeyY: 20, KeyH: 21, KeyU: 22, KeyJ: 23,
        KeyK: 24, KeyO: 25, KeyL: 26, KeyP: 27, Semicolon: 28, Quote: 29
      },
      labels: {
        KeyA: 'A', KeyW: 'W', KeyS: 'S', KeyE: 'E', KeyD: 'D',
        KeyF: 'F', KeyT: 'T', KeyG: 'G', KeyY: 'Y', KeyH: 'H', KeyU: 'U', KeyJ: 'J',
        KeyK: 'K', KeyO: 'O', KeyL: 'L', KeyP: 'P', Semicolon: ';', Quote: "'"
      },
      defaultBaseC: 48 // Maps A to C4 (60)
    }
  };

  function getKeyMapForSettings(layoutId, octaveShift) {
    const layout = KEY_LAYOUTS[layoutId] || KEY_LAYOUTS.dual;
    const base = layout.defaultBaseC + (octaveShift || 0) * 12;
    const codeToMidi = {};
    const midiToLabel = {};
    for (const code of Object.keys(layout.map)) {
      const midi = base + layout.map[code];
      if (midi >= 21 && midi <= 108) {
        codeToMidi[code] = midi;
        midiToLabel[midi] = layout.labels[code];
      }
    }
    return { codeToMidi, midiToLabel };
  }

  /**
   * Compute normalized horizontal key geometry for any MIDI range [startMidi..endMidi].
   * Ensures both the interactive keyboard and falling-notes highway align pixel-for-pixel!
   */
  function computeKeyboardGeometry(startMidi, endMidi) {
    const keys = [];
    let whiteCount = 0;

    // First pass: count white keys & assign white indices
    for (let m = startMidi; m <= endMidi; m++) {
      if (!isBlackKey(m)) {
        whiteCount++;
      }
    }

    const whiteWidth = 1 / whiteCount;
    let whiteIdx = 0;

    // Slight realistic black-key offsets matching acoustic piano layout
    const blackOffsets = {
      1: -0.05, // C# slightly left
      3:  0.05, // D# slightly right
      6: -0.07, // F# slightly left
      8:  0.00, // G# centered
      10: 0.07  // A# slightly right
    };

    const byMidi = {};
    for (let m = startMidi; m <= endMidi; m++) {
      const black = isBlackKey(m);
      const pc = ((m % 12) + 12) % 12;
      let xNorm, wNorm;

      if (!black) {
        xNorm = whiteIdx * whiteWidth;
        wNorm = whiteWidth;
        whiteIdx++;
      } else {
        wNorm = whiteWidth * 0.62;
        const seamX = whiteIdx * whiteWidth; // seam between previous white and next white
        const fine = (blackOffsets[pc] || 0) * whiteWidth;
        xNorm = seamX - wNorm / 2 + fine;
      }

      const keyObj = {
        midi: m,
        isBlack: black,
        pc,
        name: midiToNoteName(m),
        octave: Math.floor(m / 12) - 1,
        xNorm,
        wNorm,
        centerNorm: xNorm + wNorm / 2
      };
      keys.push(keyObj);
      byMidi[m] = keyObj;
    }

    return {
      startMidi,
      endMidi,
      whiteCount,
      whiteWidth,
      keys,
      byMidi
    };
  }

  global.KeyFlow = global.KeyFlow || {};
  global.KeyFlow.Theory = {
    NOTE_NAMES_SHARP,
    NOTE_NAMES_FLAT,
    SOLFEGE_NAMES,
    SCALES,
    CHORD_PATTERNS,
    KEY_LAYOUTS,
    isBlackKey,
    midiToFreq,
    midiToNoteName,
    midiToPitchClass,
    midiToSolfege,
    noteNameToMidi,
    midiToStaffPosition,
    getScalePitchClasses,
    detectChord,
    getKeyMapForSettings,
    computeKeyboardGeometry
  };
})(typeof window !== 'undefined' ? window : globalThis);
