/**
 * KeyFlow Piano - Guided Academy Curriculum (6 Lessons) & Curated Song Library (12 Songs)
 * All notes carefully voiced within C3 (48) - C6 (84) for effortless playability on 37-key+ layouts,
 * with authentic harmonies, fingerings (1-5), Right/Left hand separation, and key signatures.
 */
(function (global) {
  'use strict';

  const { noteNameToMidi } = global.KeyFlow.Theory;

  /**
   * Build sequential timed notes from compact musical phrases.
   * Each item: [pitchOrArrayOrNull, durationBeats, fingerOrArray?, velocity?, gate?]
   */
  function seq(hand, startBeat, items) {
    const out = [];
    let cursor = startBeat;
    for (const item of items) {
      const [pitch, dur, finger = null, vel = (hand === 'R' ? 0.85 : 0.68), gate = 0.92] = item;
      if (pitch !== null && pitch !== undefined) {
        if (Array.isArray(pitch)) {
          pitch.forEach((p, idx) => {
            const f = Array.isArray(finger) ? finger[idx] : finger;
            out.push({
              midi: noteNameToMidi(p),
              startBeat: cursor,
              durationBeats: Math.max(0.12, dur * gate),
              hand,
              finger: f || null,
              velocity: vel
            });
          });
        } else {
          out.push({
            midi: noteNameToMidi(pitch),
            startBeat: cursor,
            durationBeats: Math.max(0.12, dur * gate),
            hand,
            finger: finger || null,
            velocity: vel
          });
        }
      }
      cursor += dur;
    }
    return out;
  }

  function finalizeSong(def) {
    const notes = def.notes
      .map((n, idx) => ({ ...n, id: idx }))
      .sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

    const totalBeats = notes.reduce(
      (max, n) => Math.max(max, n.startBeat + n.durationBeats),
      0
    );
    const hasLeft = notes.some(n => n.hand === 'L');
    const hasRight = notes.some(n => n.hand === 'R');
    const durationSec = (totalBeats / def.bpm) * 60;

    return {
      ...def,
      notes,
      totalBeats: Math.ceil(totalBeats / (def.timeSig ? def.timeSig[0] : 4)) * (def.timeSig ? def.timeSig[0] : 4),
      durationSec,
      hasLeft,
      hasRight
    };
  }

  // ============================================================================
  // GUIDED ACADEMY LESSONS (24 Progressive Lessons: 8 Beginner, 8 Intermediate, 8 Mastery)
  // ============================================================================
  const LESSONS = [
    // ---- TIER 1: BEGINNER TRACK (8 Lessons) ----
    finalizeSong({
      id: 'lesson-1',
      isLesson: true,
      lessonNum: 1,
      levelTrack: 'beginner',
      skills: ['Middle C', 'C-Position', 'Right Hand'],
      title: 'Middle C & Five-Finger Position',
      artist: 'KeyFlow Beginner Track',
      category: 'Beginner Foundations',
      difficulty: 1,
      bpm: 80,
      timeSig: [4, 4],
      keySignature: 'C Major',
      preferFlats: false,
      defaultHand: 'right',
      tip: 'Place your Right Thumb (1) on Middle C (C4), then rest fingers 2-3-4-5 naturally on D-E-F-G.',
      notes: [
        ...seq('R', 0, [
          ['C4', 1, 1], ['D4', 1, 2], ['E4', 1, 3], ['F4', 1, 4],
          ['G4', 2, 5], ['G4', 2, 5],
          ['F4', 1, 4], ['E4', 1, 3], ['D4', 1, 2], ['C4', 1, 1],
          ['C4', 2, 1], ['E4', 2, 3],
          ['C4', 1, 1], ['E4', 1, 3], ['G4', 1, 5], ['E4', 1, 3],
          ['D4', 1, 2], ['F4', 1, 4], ['E4', 1, 3], ['D4', 1, 2],
          ['C4', 1, 1], ['D4', 1, 2], ['E4', 1, 3], ['G4', 1, 5],
          ['E4', 2, 3], ['C4', 2, 1]
        ])
      ]
    }),

    finalizeSong({
      id: 'lesson-2',
      isLesson: true,
      lessonNum: 2,
      levelTrack: 'beginner',
      skills: ['Quarter & Half Notes', 'Rhythm Feel'],
      title: 'Rhythm & Singing Melodies',
      artist: 'KeyFlow Beginner Track',
      category: 'Beginner Foundations',
      difficulty: 1,
      bpm: 94,
      timeSig: [4, 4],
      keySignature: 'C Major',
      preferFlats: false,
      defaultHand: 'right',
      tip: 'Notice long sustained bars (half notes = 2 beats) vs crisp quarter notes (1 beat). Hold long notes smoothly!',
      notes: [
        ...seq('R', 0, [
          ['E4', 1, 3], ['E4', 1, 3], ['E4', 2, 3],
          ['E4', 1, 3], ['E4', 1, 3], ['E4', 2, 3],
          ['E4', 1, 3], ['G4', 1, 5], ['C4', 1.5, 1], ['D4', 0.5, 2],
          ['E4', 4, 3],
          ['F4', 1, 4], ['F4', 1, 4], ['F4', 1.5, 4], ['F4', 0.5, 4],
          ['F4', 1, 4], ['E4', 1, 3], ['E4', 1, 3], ['E4', 1, 3],
          ['E4', 1, 3], ['D4', 1, 2], ['D4', 1, 2], ['E4', 1, 3],
          ['D4', 2, 2], ['G4', 2, 5]
        ])
      ]
    }),

    finalizeSong({
      id: 'lesson-3',
      isLesson: true,
      lessonNum: 3,
      levelTrack: 'beginner',
      skills: ['Left Hand', 'Bass Clef', 'C3–G3'],
      title: 'Meet the Left Hand Bass',
      artist: 'KeyFlow Beginner Track',
      category: 'Beginner Foundations',
      difficulty: 1,
      bpm: 84,
      timeSig: [4, 4],
      keySignature: 'C Major',
      preferFlats: false,
      defaultHand: 'left',
      tip: 'Place your Left Pinky (5) on C3 and Thumb (1) on G3. Keep your wrist relaxed and steady.',
      notes: [
        ...seq('L', 0, [
          ['C3', 2, 5], ['E3', 2, 3],
          ['G3', 2, 1], ['E3', 2, 3],
          ['F3', 1, 2], ['E3', 1, 3], ['D3', 1, 4], ['C3', 1, 5],
          ['G3', 2, 1], ['C3', 2, 5],
          ['C3', 1, 5], ['G3', 1, 1], ['E3', 1, 3], ['G3', 1, 1],
          ['F3', 1, 2], ['G3', 1, 1], ['E3', 1, 3], ['G3', 1, 1],
          ['D3', 1, 4], ['F3', 1, 2], ['G3', 1, 1], ['D3', 1, 4],
          ['C3', 4, 5]
        ])
      ]
    }),

    finalizeSong({
      id: 'lesson-b4',
      isLesson: true,
      lessonNum: 4,
      levelTrack: 'beginner',
      skills: ['Steps & Skips', '3rds & 5ths', 'Harmonic Intervals'],
      title: 'Skips, Steps & Musical Intervals',
      artist: 'KeyFlow Beginner Track',
      category: 'Beginner Foundations',
      difficulty: 1,
      bpm: 86,
      timeSig: [4, 4],
      keySignature: 'C Major',
      preferFlats: false,
      defaultHand: 'right',
      tip: 'A STEP moves to the very next white key (C→D). A SKIP jumps over one key (C→E = 3rd). Feel the big open leap of a 5th (C→G)!',
      notes: [
        ...seq('R', 0, [
          // Steps (2nds) then Skips (3rds)
          ['C4', 1, 1], ['D4', 1, 2], ['E4', 1, 3], ['C4', 1, 1],
          ['C4', 1, 1], ['E4', 1, 3], ['G4', 2, 5],
          ['G4', 1, 5], ['E4', 1, 3], ['C4', 1, 1], ['E4', 1, 3],
          ['D4', 1, 2], ['F4', 1, 4], ['G4', 2, 5],
          // Open 5ths & joyful skipping tune
          ['C4', 1, 1], ['G4', 1, 5], ['E4', 1, 3], ['G4', 1, 5],
          ['D4', 1, 2], ['F4', 1, 4], ['E4', 1, 3], ['C4', 1, 1],
          [['C4','E4'], 2, [1,3]], [['D4','F4'], 2, [2,4]],
          [['C4','G4'], 4, [1,5]]
        ]),
        ...seq('L', 0, [
          ['C3', 4, 5], ['C3', 4, 5], ['E3', 4, 3], ['G3', 4, 1],
          ['C3', 4, 5], ['G3', 2, 1], ['C3', 2, 5],
          ['C3', 2, 5], ['G3', 2, 1], ['C3', 4, 5]
        ])
      ]
    }),

    finalizeSong({
      id: 'lesson-b5',
      isLesson: true,
      lessonNum: 5,
      levelTrack: 'beginner',
      skills: ['Two-Hand Bridge', 'Call & Response'],
      title: 'First Two-Hand Echo (Call & Response)',
      artist: 'KeyFlow Beginner Track',
      category: 'Beginner Coordination',
      difficulty: 1,
      bpm: 84,
      timeSig: [4, 4],
      keySignature: 'C Major',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Your Right Hand sings a short phrase and your Left Hand answers back—then both hands unite cleanly on the last two bars!',
      notes: [
        ...seq('R', 0, [
          // Bar 1: RH Call
          ['C4', 1, 1], ['D4', 1, 2], ['E4', 2, 3],
          // Bar 2: LH answers
          [null, 4],
          // Bar 3: RH Call 2
          ['E4', 1, 3], ['F4', 1, 4], ['G4', 2, 5],
          // Bar 4: LH answers
          [null, 4],
          // Bar 5-6: Shorter 2-beat conversation!
          ['G4', 1, 5], ['E4', 1, 3], [null, 2],
          ['F4', 1, 4], ['D4', 1, 2], [null, 2],
          // Bar 7-8: Both Hands play together!
          ['C4', 1, 1], ['E4', 1, 3], ['G4', 1, 5], ['E4', 1, 3],
          ['C4', 4, 1]
        ]),
        ...seq('L', 0, [
          [null, 4],
          ['C3', 1, 5], ['D3', 1, 4], ['E3', 2, 3],
          [null, 4],
          ['E3', 1, 3], ['F3', 1, 2], ['G3', 2, 1],
          [null, 2], ['G3', 1, 1], ['E3', 1, 3],
          [null, 2], ['F3', 1, 2], ['D3', 1, 4],
          ['C3', 2, 5], ['G3', 2, 1],
          [['C3','G3'], 4, [5,1]]
        ])
      ]
    }),

    finalizeSong({
      id: 'lesson-b6',
      isLesson: true,
      lessonNum: 6,
      levelTrack: 'beginner',
      skills: ['3/4 Waltz Time', 'Smooth Legato'],
      title: '3/4 Waltz Time & Smooth Legato',
      artist: 'KeyFlow Beginner Track',
      category: 'Beginner Rhythm',
      difficulty: 1,
      bpm: 94,
      timeSig: [3, 4],
      keySignature: 'C Major',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Count gently "ONE-two-three, ONE-two-three". Connect each right-hand note smoothly without gaps (legato)!',
      notes: [
        ...seq('R', 0, [
          ['E4', 2, 3], ['G4', 1, 5],
          ['F4', 2, 4], ['D4', 1, 2],
          ['E4', 1, 3], ['D4', 1, 2], ['C4', 1, 1],
          ['D4', 3, 2],
          ['E4', 2, 3], ['G4', 1, 5],
          ['A4', 2, 5], ['G4', 1, 4],
          ['F4', 1, 3], ['E4', 1, 2], ['D4', 1, 2],
          ['C4', 3, 1]
        ]),
        ...seq('L', 0, [
          ['C3', 1, 5], ['G3', 2, 1],
          ['G3', 1, 1], ['D3', 2, 4],
          ['C3', 1, 5], ['E3', 2, 3],
          ['G3', 3, 1],
          ['C3', 1, 5], ['G3', 2, 1],
          ['F3', 1, 2], ['C3', 2, 5],
          ['G3', 1, 1], ['D3', 2, 4],
          [['C3','E3','G3'], 3, [5,3,1]]
        ])
      ]
    }),

    finalizeSong({
      id: 'lesson-b7',
      isLesson: true,
      lessonNum: 7,
      levelTrack: 'beginner',
      skills: ['Eighth Notes', 'Dotted Quarters'],
      title: 'Eighth Notes & Bouncy Folk Rhythm',
      artist: 'KeyFlow Beginner Track',
      category: 'Beginner Rhythm',
      difficulty: 1,
      bpm: 90,
      timeSig: [4, 4],
      keySignature: 'C Major',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Eighth notes move twice as fast as quarter notes ("1-and 2-and"). Keep your Left Hand steady like a heartbeat!',
      notes: [
        ...seq('R', 0, [
          ['C4', 1, 1], ['D4', 0.5, 2], ['E4', 0.5, 3], ['F4', 1, 4], ['G4', 1, 5],
          ['G4', 1.5, 5], ['F4', 0.5, 4], ['E4', 2, 3],
          ['D4', 0.5, 2], ['E4', 0.5, 3], ['F4', 0.5, 4], ['D4', 0.5, 2], ['E4', 1, 3], ['C4', 1, 1],
          ['D4', 4, 2],
          ['E4', 0.5, 3], ['F4', 0.5, 4], ['G4', 1, 5], ['E4', 0.5, 3], ['F4', 0.5, 4], ['G4', 1, 5],
          ['A4', 1.5, 5], ['G4', 0.5, 4], ['F4', 1, 3], ['E4', 1, 2],
          ['D4', 0.5, 2], ['E4', 0.5, 3], ['F4', 0.5, 4], ['E4', 0.5, 3], ['D4', 1, 2], ['G4', 1, 5],
          ['C4', 4, 1]
        ]),
        ...seq('L', 0, [
          ['C3', 2, 5], ['F3', 2, 2], ['C3', 2, 5], ['E3', 2, 3],
          ['G3', 2, 1], ['C3', 2, 5], ['G3', 2, 1], ['D3', 2, 4],
          ['C3', 2, 5], ['E3', 2, 3], ['F3', 2, 2], ['C3', 2, 5],
          ['G3', 2, 1], ['G3', 2, 1], [['C3','G3'], 4, [5,1]]
        ])
      ]
    }),

    finalizeSong({
      id: 'lesson-b8',
      isLesson: true,
      lessonNum: 8,
      levelTrack: 'beginner',
      skills: ['G Position', 'First Sharp (F♯)', 'Key Signature'],
      title: 'G Position & Your First Sharp (F♯)',
      artist: 'KeyFlow Beginner Track',
      category: 'Beginner Graduation',
      difficulty: 1,
      bpm: 88,
      timeSig: [4, 4],
      keySignature: 'G Major (1♯: F♯)',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Move Right Thumb (1) to G4 (G-A-B-C-D) and Left Pinky (5) to G3! Whenever you dip down to F, play the black key F♯!',
      notes: [
        ...seq('R', 0, [
          ['G4', 1, 1], ['A4', 1, 2], ['B4', 1, 3], ['D5', 1, 5],
          ['C5', 1, 4], ['B4', 1, 3], ['A4', 2, 2],
          ['B4', 1, 3], ['A4', 1, 2], ['G4', 1, 1], ['F#4', 1, 2],
          ['G4', 4, 1],
          ['D5', 1, 5], ['C5', 1, 4], ['B4', 1, 3], ['A4', 1, 2],
          ['B4', 1, 3], ['C5', 1, 4], ['D5', 2, 5],
          ['B4', 1, 3], ['A4', 0.5, 2], ['G4', 0.5, 1], ['F#4', 1, 2], ['A4', 1, 3],
          ['G4', 4, 1]
        ]),
        ...seq('L', 0, [
          ['G3', 4, 5], ['D3', 4, 5], ['G3', 2, 2], ['D3', 2, 5], ['G3', 4, 2],
          ['G3', 2, 2], ['D3', 2, 5], ['G3', 4, 2],
          ['C3', 2, 5], ['D3', 2, 4], [['G3','B3','D4'], 4, [5,3,1]]
        ])
      ]
    }),

    // ---- TIER 2: INTERMEDIATE TRACK (8 Lessons) ----
    finalizeSong({
      id: 'lesson-4',
      isLesson: true,
      lessonNum: 9,
      levelTrack: 'intermediate',
      skills: ['Pop Chords', 'I–V–vi–IV', 'Triads'],
      title: 'Four Pop Chords (C – G – Am – F)',
      artist: 'KeyFlow Intermediate Track',
      category: 'Intermediate Chords',
      difficulty: 2,
      bpm: 86,
      timeSig: [4, 4],
      keySignature: 'C Major',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'The legendary progression behind hundreds of hit songs! Play triads with fingers 1-3-5 while Left Hand anchors the root.',
      notes: [
        ...seq('R', 0, [
          [['C4','E4','G4'], 2, [1,3,5]], [['C4','E4','G4'], 2, [1,3,5]],
          [['B3','D4','G4'], 2, [1,2,5]], [['B3','D4','G4'], 2, [1,2,5]],
          [['C4','E4','A4'], 2, [1,3,5]], [['C4','E4','A4'], 2, [1,3,5]],
          [['C4','F4','A4'], 2, [1,3,5]], [['C4','F4','A4'], 2, [1,3,5]],
          ['C4', 1, 1], ['E4', 1, 3], ['G4', 1, 5], ['E4', 1, 3],
          ['B3', 1, 1], ['D4', 1, 2], ['G4', 1, 5], ['D4', 1, 2],
          ['C4', 1, 1], ['E4', 1, 3], ['A4', 1, 5], ['E4', 1, 3],
          [['C4','F4','A4'], 2, [1,3,5]], [['C4','E4','G4'], 2, [1,3,5]]
        ]),
        ...seq('L', 0, [
          ['C3', 4, 5], ['G3', 4, 1], ['A3', 4, 1], ['F3', 4, 2],
          ['C3', 4, 5], ['G3', 4, 1], ['A3', 4, 1], ['F3', 2, 2], ['C3', 2, 5]
        ])
      ]
    }),

    finalizeSong({
      id: 'lesson-5',
      isLesson: true,
      lessonNum: 10,
      levelTrack: 'intermediate',
      skills: ['Accidentals', 'Blues Scale', 'Black Keys'],
      title: 'Black Keys — Sharps & Flats Groove',
      artist: 'KeyFlow Intermediate Track',
      category: 'Intermediate Technique',
      difficulty: 2,
      bpm: 88,
      timeSig: [4, 4],
      keySignature: 'G Major / Blues',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Use longer fingers (2, 3, 4) for raised black keys like F#, C#, and Eb for smooth wrist movement.',
      notes: [
        ...seq('R', 0, [
          ['G4', 1, 1], ['A4', 1, 2], ['B4', 1, 3], ['A4', 1, 2],
          ['G4', 1, 1], ['F#4', 1, 2], ['G4', 2, 1],
          ['C4', 1, 1], ['D#4', 1, 2], ['F4', 1, 3], ['F#4', 1, 4],
          ['G4', 2, 5], ['F4', 1, 3], ['D#4', 1, 2],
          ['C4', 1, 1], ['D#4', 1, 2], ['F4', 1, 3], ['G4', 1, 5],
          ['A#4', 1, 4], ['G4', 1, 3], ['F#4', 0.5, 2], ['F4', 0.5, 2], ['D#4', 1, 2],
          ['C4', 4, 1]
        ]),
        ...seq('L', 0, [
          ['G3', 4, 5], ['D3', 2, 5], ['G3', 2, 2],
          ['C3', 4, 5], ['C3', 2, 5], ['G3', 2, 1],
          ['F3', 4, 3], ['G3', 4, 2],
          ['C3', 4, 5]
        ])
      ]
    }),

    finalizeSong({
      id: 'lesson-6',
      isLesson: true,
      lessonNum: 11,
      levelTrack: 'intermediate',
      skills: ['Two-Hand Melody', 'Octave Reach'],
      title: 'Two Hands Together (Singing Etude)',
      artist: 'KeyFlow Intermediate Track',
      category: 'Intermediate Coordination',
      difficulty: 2,
      bpm: 92,
      timeSig: [4, 4],
      keySignature: 'C Major',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Try Right Hand alone first, then Left Hand, then unite Both Hands in Wait Mode before switching to Play Mode!',
      notes: [
        ...seq('R', 0, [
          ['E4', 1, 3], ['G4', 1, 5], ['C5', 2, 5],
          ['B4', 1, 4], ['A4', 1, 3], ['G4', 2, 2],
          ['F4', 1, 2], ['A4', 1, 4], ['G4', 1, 3], ['E4', 1, 1],
          ['D4', 4, 2],
          ['E4', 1, 3], ['G4', 1, 5], ['C5', 1.5, 5], ['D5', 0.5, 5],
          ['E5', 2, 5], ['C5', 2, 3],
          ['A4', 1, 2], ['C5', 1, 4], ['B4', 1, 3], ['D5', 1, 5],
          ['C5', 4, 4]
        ]),
        ...seq('L', 0, [
          ['C3', 2, 5], ['G3', 2, 1],
          ['G3', 2, 1], ['D3', 2, 4],
          ['F3', 2, 2], ['C3', 2, 5],
          ['G3', 2, 1], ['G3', 2, 1],
          ['C3', 2, 5], ['G3', 2, 1],
          ['A3', 2, 1], ['E3', 2, 3],
          ['F3', 2, 2], ['G3', 2, 1],
          [['C3','E3','G3'], 4, [5,3,1]]
        ])
      ]
    }),

    finalizeSong({
      id: 'lesson-i4',
      isLesson: true,
      lessonNum: 12,
      levelTrack: 'intermediate',
      skills: ['F Major (B♭)', 'Warm Ballad Chords'],
      title: 'F Major, B-Flat & Warm Piano Ballad',
      artist: 'KeyFlow Intermediate Track',
      category: 'Intermediate Harmony',
      difficulty: 2,
      bpm: 84,
      timeSig: [4, 4],
      keySignature: 'F Major (1♭: B♭)',
      preferFlats: true,
      defaultHand: 'both',
      tip: 'In F Major, every B becomes B♭ (black key)! Notice finger 4 resting naturally on B♭ in the F-Dm-B♭-C ballad progression.',
      notes: [
        ...seq('R', 0, [
          ['A4', 1, 3], ['C5', 1, 5], ['Bb4', 1, 4], ['A4', 1, 3],
          ['G4', 1, 2], ['A4', 1, 3], ['F4', 2, 1],
          ['Bb4', 1, 4], ['D5', 1, 5], ['C5', 1, 4], ['Bb4', 1, 3],
          ['A4', 2, 2], ['G4', 2, 1],
          [['F4','A4','C5'], 1.5, [1,3,5]], ['Bb4', 0.5, 4], ['A4', 1, 3], ['F4', 1, 1],
          [['F4','A4','D5'], 1.5, [1,2,5]], ['C5', 0.5, 4], ['A4', 2, 2],
          [['F4','Bb4','D5'], 2, [1,3,5]], [['E4','G4','C5'], 2, [1,2,5]],
          [['F4','A4','C5'], 4, [1,3,5]]
        ]),
        ...seq('L', 0, [
          ['F3', 2, 5], ['C4', 2, 1],
          ['D3', 2, 5], ['A3', 2, 1],
          ['Bb3', 2, 2], ['F3', 2, 5],
          ['C3', 2, 5], ['G3', 2, 1],
          ['F3', 1, 5], ['C4', 1, 1], ['A3', 2, 3],
          ['D3', 1, 5], ['A3', 1, 1], ['F3', 2, 3],
          ['Bb3', 2, 2], ['C3', 2, 5],
          [['F3','C4'], 4, [5,1]]
        ])
      ]
    }),

    finalizeSong({
      id: 'lesson-i5',
      isLesson: true,
      lessonNum: 13,
      levelTrack: 'intermediate',
      skills: ['Alberti Bass', 'Classical Balance'],
      title: 'Classic Alberti Bass & Mozart Melody',
      artist: 'KeyFlow Intermediate Track',
      category: 'Intermediate Classical',
      difficulty: 2,
      bpm: 96,
      timeSig: [4, 4],
      keySignature: 'C Major',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Alberti bass rolls smoothly Low–High–Mid–High (C3–G3–E3–G3). Keep your Left Hand whisper-soft so the melody shines!',
      notes: [
        ...seq('R', 0, [
          ['C5', 2, 5], ['E5', 1, 5], ['G4', 1, 1],
          ['B4', 1.5, 3], ['C5', 0.5, 4], ['D5', 1, 5], ['C5', 1, 4],
          ['A4', 2, 2], ['C5', 1, 4], ['B4', 1, 3],
          ['G4', 4, 1],
          ['E5', 1, 5], ['D5', 1, 4], ['C5', 1, 3], ['B4', 1, 2],
          ['A4', 1, 1], ['C5', 1, 3], ['F5', 1, 5], ['D5', 1, 3],
          ['C5', 1, 3], ['E5', 1, 5], ['D5', 1, 4], ['B4', 1, 2],
          ['C5', 4, 3]
        ]),
        ...seq('L', 0, [
          ['C3', 0.5, 5], ['G3', 0.5, 1], ['E3', 0.5, 3], ['G3', 0.5, 1],
          ['C3', 0.5, 5], ['G3', 0.5, 1], ['E3', 0.5, 3], ['G3', 0.5, 1],
          ['D3', 0.5, 5], ['G3', 0.5, 1], ['F3', 0.5, 2], ['G3', 0.5, 1],
          ['C3', 0.5, 5], ['G3', 0.5, 1], ['E3', 0.5, 3], ['G3', 0.5, 1],
          ['F3', 0.5, 5], ['C4', 0.5, 1], ['A3', 0.5, 3], ['C4', 0.5, 1],
          ['G3', 0.5, 5], ['D4', 0.5, 1], ['B3', 0.5, 3], ['D4', 0.5, 1],
          ['C3', 0.5, 5], ['G3', 0.5, 1], ['E3', 0.5, 3], ['G3', 0.5, 1],
          ['G3', 2, 1],

          ['C3', 0.5, 5], ['G3', 0.5, 1], ['E3', 0.5, 3], ['G3', 0.5, 1],
          ['E3', 0.5, 5], ['B3', 0.5, 1], ['G3', 0.5, 3], ['B3', 0.5, 1],
          ['F3', 0.5, 5], ['C4', 0.5, 1], ['A3', 0.5, 3], ['C4', 0.5, 1],
          ['D3', 0.5, 5], ['A3', 0.5, 1], ['F3', 0.5, 3], ['A3', 0.5, 1],
          ['C3', 0.5, 5], ['G3', 0.5, 1], ['E3', 0.5, 3], ['G3', 0.5, 1],
          ['G3', 0.5, 5], ['D4', 0.5, 1], ['B3', 0.5, 3], ['D4', 0.5, 1],
          [['C3','E3','G3'], 4, [5,3,1]]
        ])
      ]
    }),

    finalizeSong({
      id: 'lesson-i6',
      isLesson: true,
      lessonNum: 14,
      levelTrack: 'intermediate',
      skills: ['Syncopation', 'Pop Groove', 'Off-Beat Hooks'],
      title: 'Syncopation & Modern Pop Piano Groove',
      artist: 'KeyFlow Intermediate Track',
      category: 'Intermediate Pop',
      difficulty: 2,
      bpm: 98,
      timeSig: [4, 4],
      keySignature: 'A Minor / C Major',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Feel the pop bounce! Notice chords landing early on the "AND" of beat 2—count "1, 2-AND, (3), 4" for instant modern groove!',
      notes: [
        ...seq('R', 0, [
          [['A4','C5','E5'], 1.5, [1,3,5]], [['A4','C5','E5'], 1.5, [1,3,5]], [['A4','C5','E5'], 1, [1,3,5]],
          [['F4','A4','C5'], 1.5, [1,3,5]], [['F4','A4','C5'], 1.5, [1,3,5]], ['D5', 1, 5],
          [['G4','C5','E5'], 1.5, [1,3,5]], [['G4','C5','E5'], 1.5, [1,3,5]], ['D5', 1, 4],
          [['G4','B4','D5'], 1.5, [1,3,5]], ['C5', 0.5, 4], ['B4', 1, 3], ['G4', 1, 1],

          // Syncopated melodic hook!
          ['E5', 0.5, 5], ['C5', 1, 3], ['E5', 1, 5], ['D5', 0.5, 4], ['C5', 1, 3],
          ['A4', 0.5, 1], ['C5', 1, 3], ['F5', 1, 5], ['E5', 0.5, 4], ['C5', 1, 3],
          ['G5', 1.5, 5], ['E5', 1, 3], ['C5', 0.5, 1], ['D5', 1, 2],
          [['B4','D5','G5'], 2, [1,2,5]], [['A4','C5','E5'], 2, [1,3,5]]
        ]),
        ...seq('L', 0, [
          ['A3', 1, 5], ['E4', 1, 1], ['A3', 1, 5], ['E4', 1, 1],
          ['F3', 1, 5], ['C4', 1, 1], ['F3', 1, 5], ['C4', 1, 1],
          ['C3', 1, 5], ['G3', 1, 1], ['C3', 1, 5], ['G3', 1, 1],
          ['G3', 1, 5], ['D4', 1, 1], ['G3', 2, 5],

          ['A3', 1.5, 5], ['E4', 1.5, 1], ['A3', 1, 5],
          ['F3', 1.5, 5], ['C4', 1.5, 1], ['F3', 1, 5],
          ['C3', 1.5, 5], ['G3', 1.5, 1], ['C3', 1, 5],
          ['G3', 2, 5], [['A3','E4'], 2, [5,1]]
        ])
      ]
    }),

    finalizeSong({
      id: 'lesson-i7',
      isLesson: true,
      lessonNum: 15,
      levelTrack: 'intermediate',
      skills: ['D Minor', 'Harmonic Minor (C♯)', 'Expressive Waltz'],
      title: 'D Minor & Expressive Minor-Key Storytelling',
      artist: 'KeyFlow Intermediate Track',
      category: 'Intermediate Expression',
      difficulty: 2,
      bpm: 84,
      timeSig: [3, 4],
      keySignature: 'D Minor (1♭: B♭)',
      preferFlats: true,
      defaultHand: 'both',
      tip: 'Feel the haunting beauty of D harmonic minor—B♭ gives warm melancholy while raised C♯ pulls dramatically back home to D!',
      notes: [
        ...seq('R', 0, [
          ['A4', 2, 5], ['F4', 1, 3],
          ['G4', 1.5, 4], ['F4', 0.5, 3], ['E4', 1, 2],
          ['D4', 2, 1], ['F4', 1, 3],
          ['E4', 3, 2],
          ['A4', 1, 3], ['Bb4', 1, 4], ['D5', 1, 5],
          ['C#5', 2, 4], ['A4', 1, 2],
          ['Bb4', 1, 3], ['A4', 1, 2], ['G4', 1, 1],
          ['A4', 3, 2],

          ['F5', 2, 5], ['D5', 1, 3],
          ['E5', 1.5, 4], ['D5', 0.5, 3], ['C#5', 1, 2],
          ['D5', 2, 3], ['A4', 1, 1],
          ['Bb4', 2, 2], ['G4', 1, 1],
          ['A4', 1, 2], ['C#5', 1, 4], ['E5', 1, 5],
          ['D5', 3, 4]
        ]),
        ...seq('L', 0, [
          ['D3', 1, 5], [['A3','D4'], 2, [2,1]],
          ['G3', 1, 5], [['Bb3','D4'], 2, [3,1]],
          ['D3', 1, 5], [['F3','A3'], 2, [3,1]],
          ['A3', 1, 5], [['C#4','E4'], 2, [3,1]],
          ['D3', 1, 5], [['F3','A3'], 2, [3,1]],
          ['A3', 1, 5], [['E4','G4'], 2, [2,1]],
          ['G3', 1, 5], [['Bb3','D4'], 2, [3,1]],
          ['A3', 3, 5],

          ['D3', 1, 5], [['F3','A3'], 2, [3,1]],
          ['A3', 1, 5], [['C#4','E4'], 2, [3,1]],
          ['D3', 1, 5], [['F3','A3'], 2, [3,1]],
          ['G3', 1, 5], [['Bb3','D4'], 2, [3,1]],
          ['A3', 1, 5], [['C#4','G4'], 2, [3,1]],
          [['D3','A3','D4'], 3, [5,2,1]]
        ])
      ]
    }),

    finalizeSong({
      id: 'lesson-i8',
      isLesson: true,
      lessonNum: 16,
      levelTrack: 'intermediate',
      skills: ['Boogie-Woogie Bass', '12-Bar Blues', 'Blues Riff'],
      title: 'Boogie-Woogie & 12-Bar Blues Jam',
      artist: 'KeyFlow Intermediate Track',
      category: 'Intermediate Graduation',
      difficulty: 2,
      bpm: 104,
      timeSig: [4, 4],
      keySignature: 'C Blues',
      preferFlats: true,
      defaultHand: 'both',
      tip: 'Lock in that rolling Left-Hand boogie-woogie bassline first! Once it runs on autopilot, add the sassy Right-Hand blues licks on top!',
      notes: [
        ...seq('R', 0, [
          // Bars 1-4: C7 Blues riff
          [null, 1], ['Eb4', 0.5, 2], ['E4', 0.5, 3], ['G4', 1, 5], ['E4', 1, 3],
          ['C4', 2, 1], [null, 2],
          ['G4', 0.5, 4], ['Bb4', 0.5, 5], ['G4', 0.5, 4], ['F4', 0.5, 3], ['Eb4', 1, 2], ['C4', 1, 1],
          [['E4','G4','Bb4'], 2, [1,3,5]], [null, 2],
          // Bars 5-6: F7 lift!
          ['A4', 1, 4], ['C5', 1, 5], ['A4', 0.5, 4], ['G4', 0.5, 3], ['F4', 1, 2],
          [['Eb4','F4','A4'], 2, [1,2,4]], [null, 2],
          // Bars 7-8: Return to C7
          ['G4', 0.5, 4], ['Gb4', 0.5, 3], ['F4', 0.5, 2], ['Eb4', 0.5, 2], ['C4', 2, 1],
          [['E4','G4','Bb4'], 2, [1,3,5]], [null, 2],
          // Bars 9-12: Classic G7 -> F7 -> C7 Turnaround!
          ['B4', 1, 5], ['G4', 1, 3], ['F4', 1, 2], ['D4', 1, 1],
          ['A4', 1, 5], ['F4', 1, 3], ['Eb4', 1, 2], ['C4', 1, 1],
          ['G4', 0.5, 4], ['Gb4', 0.5, 3], ['F4', 0.5, 2], ['Eb4', 0.5, 2], ['E4', 1, 3], ['G4', 1, 5],
          [['E4','G4','Bb4','C5'], 4, [1,2,4,5]]
        ]),
        ...seq('L', 0, [
          // Classic rolling Boogie-Woogie 8th-note bass across 12-bar blues!
          ['C3', 0.5, 5], ['E3', 0.5, 3], ['G3', 0.5, 2], ['A3', 0.5, 1], ['Bb3', 0.5, 1], ['A3', 0.5, 2], ['G3', 0.5, 3], ['E3', 0.5, 4],
          ['C3', 0.5, 5], ['E3', 0.5, 3], ['G3', 0.5, 2], ['A3', 0.5, 1], ['Bb3', 0.5, 1], ['A3', 0.5, 2], ['G3', 0.5, 3], ['E3', 0.5, 4],
          ['C3', 0.5, 5], ['E3', 0.5, 3], ['G3', 0.5, 2], ['A3', 0.5, 1], ['Bb3', 0.5, 1], ['A3', 0.5, 2], ['G3', 0.5, 3], ['E3', 0.5, 4],
          ['C3', 0.5, 5], ['E3', 0.5, 3], ['G3', 0.5, 2], ['A3', 0.5, 1], ['C3', 2, 5],

          ['F3', 0.5, 5], ['A3', 0.5, 3], ['C4', 0.5, 2], ['D4', 0.5, 1], ['Eb4', 0.5, 1], ['D4', 0.5, 2], ['C4', 0.5, 3], ['A3', 0.5, 4],
          ['F3', 0.5, 5], ['A3', 0.5, 3], ['C4', 0.5, 2], ['D4', 0.5, 1], ['F3', 2, 5],

          ['C3', 0.5, 5], ['E3', 0.5, 3], ['G3', 0.5, 2], ['A3', 0.5, 1], ['Bb3', 0.5, 1], ['A3', 0.5, 2], ['G3', 0.5, 3], ['E3', 0.5, 4],
          ['C3', 0.5, 5], ['E3', 0.5, 3], ['G3', 0.5, 2], ['A3', 0.5, 1], ['C3', 2, 5],

          ['G3', 0.5, 5], ['B3', 0.5, 3], ['D4', 0.5, 2], ['F4', 0.5, 1], ['D4', 0.5, 2], ['B3', 0.5, 3], ['G3', 1, 5],
          ['F3', 0.5, 5], ['A3', 0.5, 3], ['C4', 0.5, 2], ['Eb4', 0.5, 1], ['C4', 0.5, 2], ['A3', 0.5, 3], ['F3', 1, 5],
          ['C3', 1, 5], ['G3', 1, 2], ['G3', 1, 2], ['G3', 1, 2],
          [['C3','G3'], 4, [5,1]]
        ])
      ]
    }),

    // ==========================================================================
    // TIER 3: ADVANCED & MASTERY CONSERVATORY TRACK (8 Lessons)
    // ==========================================================================
    finalizeSong({
      id: 'lesson-7',
      isLesson: true,
      lessonNum: 7,
      levelTrack: 'advanced',
      skills: ['Thumb-Under', '2-Octave Scales', 'Contrary Motion'],
      title: 'Thumb-Under Scales & Two-Octave Velocity',
      artist: 'KeyFlow Mastery Track',
      category: 'Advanced Technique',
      difficulty: 3,
      bpm: 108,
      timeSig: [4, 4],
      keySignature: 'C Major → G Major',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Prepare your thumb EARLY under finger 3 (E→F) and finger 4 (B→C) without twisting your elbow—let your wrist glide smoothly!',
      notes: [
        ...seq('R', 0, [
          // Bars 1-2: RH 1-octave C Major scale up & down (exact 1-2-3-1-2-3-4-5 fingering)
          ['C4', 0.5, 1], ['D4', 0.5, 2], ['E4', 0.5, 3], ['F4', 0.5, 1],
          ['G4', 0.5, 2], ['A4', 0.5, 3], ['B4', 0.5, 4], ['C5', 0.5, 5],
          ['B4', 0.5, 4], ['A4', 0.5, 3], ['G4', 0.5, 2], ['F4', 0.5, 1],
          ['E4', 0.5, 3], ['D4', 0.5, 2], ['C4', 1, 1],
          // Bars 3-4: Sustained RH chords while LH executes full scale crossing
          [['C4','E4','G4'], 2, [1,3,5]], [['C4','F4','A4'], 2, [1,3,5]],
          [['B3','D4','G4'], 2, [1,2,5]], [['C4','E4','G4'], 2, [1,3,5]],
          // Bars 5-6: Sparkling Two-Octave C4 -> C6 -> C4 passage!
          ['C4', 0.5, 1], ['D4', 0.5, 2], ['E4', 0.5, 3], ['F4', 0.5, 1],
          ['G4', 0.5, 2], ['A4', 0.5, 3], ['B4', 0.5, 4], ['C5', 0.5, 1],
          ['D5', 0.5, 2], ['E5', 0.5, 3], ['F5', 0.5, 1], ['G5', 0.5, 2],
          ['A5', 0.5, 3], ['B5', 0.5, 4], ['C6', 1, 5],
          // Bars 7-8: Descending cascade + G Major F# flourish to tonic
          ['B5', 0.5, 4], ['A5', 0.5, 3], ['G5', 0.5, 2], ['F#5', 0.5, 3],
          ['G5', 0.5, 4], ['D5', 0.5, 2], ['B4', 0.5, 1], ['D5', 0.5, 2],
          ['G5', 0.5, 5], ['F5', 0.5, 4], ['E5', 0.5, 3], ['D5', 0.5, 2],
          [['C5','E5','G5'], 2, [1,3,5]]
        ]),
        ...seq('L', 0, [
          // Bars 1-2: Anchored bass while RH scales
          ['C3', 2, 5], ['F3', 2, 2], ['G3', 2, 1], ['C3', 2, 5],
          // Bars 3-4: LH C Major scale crossing (5-4-3-2-1-3-2-1)
          ['C3', 0.5, 5], ['D3', 0.5, 4], ['E3', 0.5, 3], ['F3', 0.5, 2],
          ['G3', 0.5, 1], ['A3', 0.5, 3], ['B3', 0.5, 2], ['C4', 0.5, 1],
          ['B3', 0.5, 2], ['A3', 0.5, 3], ['G3', 0.5, 1], ['F3', 0.5, 2],
          ['E3', 0.5, 3], ['D3', 0.5, 4], ['C3', 1, 5],
          // Bars 5-6: Parallel motion LH ascending C3 -> C4 then stately cadence
          ['C3', 0.5, 5], ['D3', 0.5, 4], ['E3', 0.5, 3], ['F3', 0.5, 2],
          ['G3', 0.5, 1], ['A3', 0.5, 3], ['B3', 0.5, 2], ['C4', 0.5, 1],
          ['F3', 1, 4], ['A3', 1, 2], ['G3', 1, 3], ['C3', 1, 5],
          // Bars 7-8: Contrary-motion bass supporting G Major flourish
          ['G3', 1, 1], ['F#3', 1, 2], ['G3', 1, 1], ['D3', 1, 4],
          ['G3', 1, 2], ['G3', 1, 1], [['C3','G3'], 2, [5,1]]
        ])
      ]
    }),

    finalizeSong({
      id: 'lesson-8',
      isLesson: true,
      lessonNum: 8,
      levelTrack: 'advanced',
      skills: ['2-Octave Arpeggios', 'Hand Handoff', 'Legato Pedaling'],
      title: 'Grand Arpeggios & Flowing Broken Chords',
      artist: 'KeyFlow Mastery Track',
      category: 'Advanced Technique',
      difficulty: 3,
      bpm: 94,
      timeSig: [4, 4],
      keySignature: 'A Minor',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Let the Left Hand hand off seamlessly into the Right Hand like one giant harp! Hold Sustain (Space) gently per measure.',
      notes: (function () {
        // Lush cinematic 2-octave waterfall arpeggios across Am - F - C - G - Dm - E7 - Am!
        const patterns = [
          // [LH1, LH2, LH3, RH1, RH2, RH3, RH4, RH5] (8 eighth-notes up & cresting back)
          ['A3', 'C4', 'E4', 'A4', 'C5', 'E5', 'A5', 'E5'], // Am
          ['F3', 'A3', 'C4', 'F4', 'A4', 'C5', 'F5', 'C5'], // F
          ['C3', 'G3', 'C4', 'E4', 'G4', 'C5', 'E5', 'C5'], // C
          ['G3', 'B3', 'D4', 'G4', 'B4', 'D5', 'G5', 'D5'], // G
          ['D3', 'A3', 'D4', 'F4', 'A4', 'D5', 'F5', 'D5'], // Dm
          ['E3', 'B3', 'D4', 'G#4','B4', 'D5', 'E5', 'B4'], // E7
          ['A3', 'E4', 'A4', 'C5', 'E5', 'A5', 'E5', 'C5'], // Am climb
          ['F3', 'C4', 'F4', 'A4', 'C5', 'F5', 'C5', 'A4'], // F crest
          ['G3', 'D4', 'G4', 'B4', 'D5', 'G5', 'D5', 'B4']  // G build
        ];
        const out = [];
        let beat = 0;
        for (const p of patterns) {
          const lhFing = [5, 3, 1];
          const rhFing = [1, 2, 3, 5, 3];
          for (let i = 0; i < 3; i++) {
            out.push({ midi: noteNameToMidi(p[i]), startBeat: beat + i * 0.5, durationBeats: 0.72, hand: 'L', finger: lhFing[i], velocity: 0.72 });
          }
          for (let i = 3; i < 8; i++) {
            out.push({ midi: noteNameToMidi(p[i]), startBeat: beat + i * 0.5, durationBeats: 0.65, hand: 'R', finger: rhFing[i - 3], velocity: i === 6 ? 0.88 : 0.80 });
          }
          beat += 4;
        }
        // Final sweeping resolution
        out.push(...seq('L', beat, [['A3', 0.5, 5], ['E4', 0.5, 2], [['A3','E4'], 3, [5,1], 0.75]]));
        out.push(...seq('R', beat, [[null, 1], [['A4','C5','E5','A5'], 3, [1,2,3,5], 0.88]]));
        return out;
      })()
    }),

    finalizeSong({
      id: 'lesson-9',
      isLesson: true,
      lessonNum: 9,
      levelTrack: 'advanced',
      skills: ['Inversions', 'Voice Leading', 'Stepwise Bass'],
      title: 'Chord Inversions & Smooth Voice Leading',
      artist: 'KeyFlow Mastery Track',
      category: 'Harmony & Voicing',
      difficulty: 3,
      bpm: 86,
      timeSig: [4, 4],
      keySignature: 'C Major',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Watch how your Right Hand barely moves at all! Keep common notes anchored while other fingers glide by just one or two keys.',
      notes: [
        ...seq('R', 0, [
          // Section A: Pure smooth inversion voice-leading chain (zero big jumps!)
          [['C4','E4','G4'], 2, [1,3,5]], [['B3','D4','G4'], 2, [1,2,5]], // C -> G/B
          [['C4','E4','A4'], 2, [1,2,5]], [['B3','E4','G4'], 2, [1,3,5]], // Am (1st) -> Em/G
          [['C4','F4','A4'], 2, [1,3,5]], [['C4','E4','G4'], 2, [1,3,5]], // F (2nd) -> C/E
          [['C4','D4','F4','A4'], 2, [1,2,3,5]], [['B3','D4','F4','G4'], 2, [1,2,4,5]], // Dm7 -> G7
          [['C4','E4','G4','B4'], 4, [1,2,3,5]], // Cmaj7 bloom!

          // Section B: Expressive pop-ballad pulse using exact smooth inversions + top melody
          [['C4','E4','G4'], 1.5, [1,3,5]], ['A4', 0.5, 5], [['B3','D4','G4'], 2, [1,2,5]],
          [['C4','E4','A4'], 1.5, [1,2,5]], ['G4', 0.5, 4], [['B3','E4','G4'], 2, [1,3,5]],
          [['C4','F4','A4'], 1, [1,3,5]], ['G4', 0.5, 4], ['F4', 0.5, 3], [['C4','E4','G4'], 2, [1,3,5]],
          [['C4','D4','F4','A4'], 2, [1,2,3,5]], [['B3','D4','F4','G4'], 2, [1,2,4,5]],
          [['C4','E4','G4','C5'], 4, [1,2,3,5]]
        ]),
        ...seq('L', 0, [
          // Iconic descending stepwise bassline (C - B - A - G - F - E - D - G - C)
          ['C3', 2, 5], ['B3', 2, 1],
          ['A3', 2, 2], ['G3', 2, 3],
          ['F3', 2, 4], ['E3', 2, 5],
          ['D3', 2, 5], ['G3', 2, 2],
          ['C3', 4, 5],

          ['C3', 1, 5], ['G3', 1, 1], ['B3', 1, 1], ['G3', 1, 2],
          ['A3', 1, 2], ['E3', 1, 5], ['G3', 1, 3], ['D3', 1, 5],
          ['F3', 1, 4], ['C4', 1, 1], ['E3', 1, 5], ['C4', 1, 1],
          ['D3', 1, 5], ['A3', 1, 1], ['G3', 1, 2], ['D3', 1, 5],
          [['C3','G3'], 4, [5,1]]
        ])
      ]
    }),

    finalizeSong({
      id: 'lesson-10',
      isLesson: true,
      lessonNum: 10,
      levelTrack: 'advanced',
      skills: ['Counterpoint', 'Hand Independence', 'Baroque Canon'],
      title: 'Hand Independence & Bach-Style Counterpoint',
      artist: 'KeyFlow Mastery Track',
      category: 'Polyphony & Independence',
      difficulty: 3,
      bpm: 100,
      timeSig: [4, 4],
      keySignature: 'C Major',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Both hands are equal soloists! Notice the Left Hand echoing the Right Hand melody one measure later—practice each hand separately first.',
      notes: [
        ...seq('R', 0, [
          // Bar 1: RH introduces the Baroque subject
          [null, 0.5], ['C4', 0.5, 1], ['D4', 0.5, 2], ['E4', 0.5, 3], ['F4', 0.5, 4], ['D4', 0.5, 2], ['E4', 0.5, 3], ['C4', 0.5, 1],
          // Bar 2: RH sings high countersubject while LH echoes Bar 1!
          ['G4', 1, 2], ['C5', 1, 5], ['B4', 1, 4], ['C5', 1, 5],
          // Bar 3: RH leaps to G-major sequence
          ['D5', 0.5, 4], ['G4', 0.5, 1], ['A4', 0.5, 2], ['B4', 0.5, 3], ['C5', 0.5, 4], ['A4', 0.5, 2], ['B4', 0.5, 3], ['G4', 0.5, 1],
          // Bar 4: Descending Baroque sequence
          ['D5', 0.5, 5], ['C5', 0.5, 4], ['B4', 0.5, 3], ['A4', 0.5, 2], ['G4', 0.5, 1], ['F#4', 0.5, 2], ['G4', 1, 1],
          // Bar 5: A minor imitation
          [null, 0.5], ['A4', 0.5, 1], ['B4', 0.5, 2], ['C5', 0.5, 3], ['D5', 0.5, 4], ['B4', 0.5, 2], ['C5', 0.5, 3], ['A4', 0.5, 1],
          // Bar 6: Interlocking contrary motion
          ['E5', 0.5, 5], ['D5', 0.5, 4], ['C5', 0.5, 3], ['B4', 0.5, 2], ['A4', 0.5, 1], ['G4', 0.5, 2], ['F4', 0.5, 1], ['E4', 0.5, 2],
          // Bar 7: Cadential build
          ['D4', 0.5, 1], ['F4', 0.5, 2], ['A4', 0.5, 4], ['G4', 0.5, 3], ['F4', 0.5, 2], ['E4', 0.5, 1], ['D4', 0.5, 2], ['B4', 0.5, 5],
          // Bar 8: Crisp Baroque tonic resolution
          ['C5', 4, 5]
        ]),
        ...seq('L', 0, [
          // Bar 1: Quiet entry wait
          [null, 4],
          // Bar 2: LH echoes the EXACT subject an octave below!
          [null, 0.5], ['C3', 0.5, 5], ['D3', 0.5, 4], ['E3', 0.5, 3], ['F3', 0.5, 2], ['D3', 0.5, 4], ['E3', 0.5, 3], ['C3', 0.5, 5],
          // Bar 3: LH crisp detached bass counterpoint
          ['G3', 1, 1], ['E3', 1, 3], ['D3', 1, 4], ['G3', 1, 1],
          // Bar 4: LH echoes G-major motif
          ['B3', 0.5, 2], ['A3', 0.5, 3], ['G3', 0.5, 4], ['F#3', 0.5, 5], ['G3', 0.5, 4], ['D3', 0.5, 5], ['G3', 1, 2],
          // Bar 5: Steady Baroque walking bass
          ['A3', 1, 1], ['G3', 1, 2], ['F3', 1, 3], ['E3', 1, 4],
          // Bar 6: LH ascends in contrary motion against RH descent!
          ['C3', 0.5, 5], ['D3', 0.5, 4], ['E3', 0.5, 3], ['F3', 0.5, 2], ['G3', 0.5, 1], ['A3', 0.5, 3], ['B3', 0.5, 2], ['C4', 0.5, 1],
          // Bar 7: Dominant preparation
          ['F3', 1, 3], ['D3', 1, 5], ['G3', 1, 2], ['G3', 1, 1],
          // Bar 8: Final chord
          [['C3','G3'], 4, [5,1]]
        ])
      ]
    }),

    finalizeSong({
      id: 'lesson-11',
      isLesson: true,
      lessonNum: 11,
      levelTrack: 'advanced',
      skills: ['3-Against-2 Polyrhythm', 'Triplets vs Eighths', 'Romantic Phrasing'],
      title: 'Polyrhythms: 3-Against-2 Hemiola Mastery',
      artist: 'KeyFlow Mastery Track',
      category: 'Rhythm Mastery',
      difficulty: 4,
      bpm: 78,
      timeSig: [4, 4],
      keySignature: 'D Minor (1♭: B♭)',
      preferFlats: true,
      defaultHand: 'both',
      tip: 'Feel the classic "TOGETHER – right – left – right" rhythm on every beat (say "Not dif-fi-cult")! Start at 65% speed until it clicks.',
      notes: (function () {
        const t = 1 / 3;
        const out = [];
        // Bars 1-2: Warm-up RH triplets over whole-note bass (Dm -> A7)
        const warmup = [
          { bass: 'D3', trips: [['D4','F4','A4'], ['D5','A4','F4'], ['D4','F4','A4'], ['D5','A4','F4']] },
          { bass: 'A3', trips: [['C#4','E4','A4'], ['C#5','A4','E4'], ['C#4','E4','A4'], ['G4','E4','C#4']] }
        ];
        let beat = 0;
        for (const bar of warmup) {
          out.push({ midi: noteNameToMidi(bar.bass), startBeat: beat, durationBeats: 3.85, hand: 'L', finger: 5, velocity: 0.68 });
          bar.trips.forEach((tri, b) => {
            tri.forEach((p, k) => {
              out.push({ midi: noteNameToMidi(p), startBeat: beat + b + k * t, durationBeats: t * 0.92, hand: 'R', finger: k === 0 ? 1 : k === 1 ? 3 : 5, velocity: k === 0 ? 0.84 : 0.72 });
            });
          });
          beat += 4;
        }

        // Bars 3-6: True 3-against-2! RH plays flowing triplets while LH plays steady 8th-note duplets (0.5 beat)!
        const polyBars = [
          {
            lh: ['D3','A3','F3','A3','D3','A3','F3','A3'],
            rh: [['F4','A4','D5'], ['F5','D5','A4'], ['E5','D5','A4'], ['F5','D5','A4']]
          },
          {
            lh: ['Bb3','F3','D3','F3','Bb3','F3','D3','F3'],
            rh: [['D5','Bb4','F4'], ['D5','F5','D5'], ['C5','Bb4','F4'], ['D5','Bb4','F4']]
          },
          {
            lh: ['C3','G3','E3','G3','C3','G3','E3','G3'],
            rh: [['E5','C5','G4'], ['E5','G5','E5'], ['D5','C5','G4'], ['E5','C5','G4']]
          },
          {
            lh: ['A3','E3','C#3','E3','A3','G3','E3','C#3'],
            rh: [['E5','C#5','A4'], ['G5','E5','C#5'], ['F5','E5','C#5'], ['E5','C#5','A4']]
          }
        ];
        for (const bar of polyBars) {
          bar.lh.forEach((p, idx) => {
            out.push({ midi: noteNameToMidi(p), startBeat: beat + idx * 0.5, durationBeats: 0.45, hand: 'L', finger: idx % 2 === 0 ? 5 : 1, velocity: idx % 2 === 0 ? 0.72 : 0.60 });
          });
          bar.rh.forEach((tri, b) => {
            tri.forEach((p, k) => {
              out.push({ midi: noteNameToMidi(p), startBeat: beat + b + k * t, durationBeats: t * 0.92, hand: 'R', finger: k === 0 ? 5 : k === 1 ? 3 : 1, velocity: k === 0 ? 0.86 : 0.74 });
            });
          });
          beat += 4;
        }

        // Bar 7: Final 3-against-2 flourish resolving to radiant D Major Picardy cadence!
        out.push(...seq('L', beat, [
          ['D3', 0.5, 5], ['A3', 0.5, 2], ['D4', 0.5, 1], ['A3', 0.5, 2],
          [['D3','A3'], 4, [5,1], 0.76]
        ]));
        const finTrips = [['D5','A4','F4'], ['F5','D5','A4']];
        finTrips.forEach((tri, b) => {
          tri.forEach((p, k) => {
            out.push({ midi: noteNameToMidi(p), startBeat: beat + b + k * t, durationBeats: t * 0.92, hand: 'R', finger: k === 0 ? 5 : k === 1 ? 3 : 1, velocity: 0.84 });
          });
        });
        out.push(...seq('R', beat + 2, [[['D4','F#4','A4','D5'], 4, [1,2,3,5], 0.88]]));
        return out;
      })()
    }),

    finalizeSong({
      id: 'lesson-12',
      isLesson: true,
      lessonNum: 12,
      levelTrack: 'advanced',
      skills: ['Jazz ii–V–I', 'Walking Bass', '9th & 13th Voicings'],
      title: 'Jazz Voicings: ii–V–I & Walking Bass',
      artist: 'KeyFlow Mastery Track',
      category: 'Jazz & Improvisation',
      difficulty: 4,
      bpm: 104,
      timeSig: [4, 4],
      keySignature: 'C Major (Jazz)',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Keep the Left-Hand walking bass steady like an upright bassist while the Right Hand comps lush rootless 9th chords with light bounce!',
      notes: [
        ...seq('R', 0, [
          // Bar 1: Dm9 (F-A-C-E) syncopated comping
          [['F4','A4','C5','E5'], 1.5, [1,2,3,5]], [['F4','A4','C5','E5'], 1, [1,2,3,5]], [null, 1.5],
          // Bar 2: G13 (F-A-B-E) — notice only C moves down 1 half-step to B!
          [['F4','A4','B4','E5'], 1.5, [1,2,3,5]], [['F4','A4','B4','D5'], 1.5, [1,2,3,4]], [null, 1],
          // Bar 3: Cmaj9 (E-G-B-D)
          [['E4','G4','B4','D5'], 2, [1,2,3,5]], [null, 0.5], [['E4','G4','B4','D5'], 1.5, [1,2,3,5]],
          // Bar 4: A7b9 / A7 turnaround lick
          [['G4','C#5','E5'], 1, [1,3,5]], ['G5', 0.5, 5], ['F5', 0.5, 4], ['E5', 0.5, 3], ['D5', 0.5, 2], ['C#5', 0.5, 2], ['A4', 0.5, 1],

          // Bar 5: Dm9 jazz melody phrase
          ['F5', 1, 5], ['E5', 0.5, 4], ['D5', 0.5, 3], ['C5', 1, 2], [['F4','A4','C5'], 1, [1,2,4]],
          // Bar 6: G7 altered tension into C
          ['B4', 0.5, 1], ['D5', 0.5, 2], ['F5', 0.5, 4], ['G#5', 0.5, 5], ['G5', 1, 4], [['F4','B4','D5'], 1, [1,3,5]],
          // Bar 7: Em7 -> A7 quick ii-V jazz cadence
          [['G4','B4','D5'], 2, [1,3,5]], [['G4','C#5','E5'], 2, [1,3,5]],
          // Bar 8: Dm9 -> G13 -> lush C6/9 finale!
          [['F4','A4','C5','E5'], 1, [1,2,3,5]], [['F4','A4','B4','E5'], 1, [1,2,3,5]], [['E4','G4','A4','D5'], 2, [1,2,3,5]]
        ]),
        ...seq('L', 0, [
          // Authentic walking jazz bassline (quarter notes with chromatic approaches!)
          ['D3', 1, 5], ['F3', 1, 3], ['A3', 1, 1], ['G#3', 1, 2],
          ['G3', 1, 3], ['B3', 1, 1], ['D3', 1, 5], ['C#3', 1, 5],
          ['C3', 1, 5], ['E3', 1, 3], ['G3', 1, 1], ['G#3', 1, 2],
          ['A3', 1, 1], ['G3', 1, 2], ['F3', 1, 3], ['E3', 1, 4],

          ['D3', 1, 5], ['E3', 1, 4], ['F3', 1, 3], ['F#3', 1, 2],
          ['G3', 1, 2], ['A3', 1, 1], ['B3', 1, 1], ['G3', 1, 3],
          ['E3', 1, 5], ['G3', 1, 3], ['A3', 1, 2], ['G3', 1, 3],
          ['D3', 1, 5], ['G3', 1, 2], [['C3','G3'], 2, [5,1]]
        ])
      ]
    }),

    finalizeSong({
      id: 'lesson-13',
      isLesson: true,
      lessonNum: 13,
      levelTrack: 'advanced',
      skills: ['16th-Note Agility', 'Alberti Bass', '4th & 5th Finger Control'],
      title: 'Virtuoso Finger Agility & Alberti Etude',
      artist: 'KeyFlow Mastery Track',
      category: 'Virtuoso Speed',
      difficulty: 4,
      bpm: 112,
      timeSig: [4, 4],
      keySignature: 'A Minor',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Stay feather-light on the keys! Keep your knuckles arched and avoid pressing down harder as speed increases—evenness beats force.',
      notes: [
        ...seq('R', 0, [
          // Bar 1: Hanon-inspired 16th-note finger independence wave in Am
          ['A4', 0.25, 1], ['C5', 0.25, 2], ['D5', 0.25, 3], ['E5', 0.25, 4],
          ['F5', 0.25, 5], ['E5', 0.25, 4], ['D5', 0.25, 3], ['C5', 0.25, 2],
          ['B4', 0.25, 1], ['D5', 0.25, 2], ['E5', 0.25, 3], ['F5', 0.25, 4],
          ['G5', 0.25, 5], ['F5', 0.25, 4], ['E5', 0.25, 3], ['D5', 0.25, 2],
          // Bar 2: Climbing brilliance into C5..A5
          ['C5', 0.25, 1], ['E5', 0.25, 2], ['F5', 0.25, 3], ['G5', 0.25, 4],
          ['A5', 0.25, 5], ['G5', 0.25, 4], ['F5', 0.25, 3], ['E5', 0.25, 2],
          ['D5', 0.5, 2], ['C5', 0.5, 1], ['B4', 0.5, 2], ['A4', 0.5, 1],
          // Bar 3: Mozart/Czerny rapid chromatic turns & 4-5 finger trill prep
          ['E5', 0.25, 3], ['D#5', 0.25, 2], ['E5', 0.25, 3], ['F5', 0.25, 4],
          ['E5', 0.25, 3], ['D5', 0.25, 2], ['C5', 0.25, 1], ['B4', 0.25, 2],
          ['A4', 0.25, 1], ['B4', 0.25, 2], ['C5', 0.25, 3], ['D5', 0.25, 1],
          ['E5', 0.25, 2], ['F5', 0.25, 3], ['G#5', 0.25, 4], ['A5', 0.25, 5],
          // Bar 4: Descending firework scale to bold tonic
          ['A5', 0.25, 5], ['G#5', 0.25, 4], ['A5', 0.25, 5], ['E5', 0.25, 3],
          ['F5', 0.25, 4], ['E5', 0.25, 3], ['D5', 0.25, 2], ['C5', 0.25, 1],
          ['B4', 0.25, 3], ['A4', 0.25, 2], ['G#4', 0.25, 1], ['B4', 0.25, 3],
          ['A4', 1, 2]
        ]),
        ...seq('L', 0, [
          // Brisk Classical Alberti Bass (low-high-mid-high!)
          ['A3', 0.5, 5], ['E4', 0.5, 1], ['C4', 0.5, 3], ['E4', 0.5, 1],
          ['G3', 0.5, 5], ['D4', 0.5, 1], ['B3', 0.5, 3], ['D4', 0.5, 1],

          ['C3', 0.5, 5], ['G3', 0.5, 1], ['E3', 0.5, 3], ['G3', 0.5, 1],
          ['F3', 0.5, 5], ['C4', 0.5, 1], ['E3', 0.5, 5], ['B3', 0.5, 1],

          ['A3', 0.5, 5], ['E4', 0.5, 1], ['C4', 0.5, 3], ['E4', 0.5, 1],
          ['D3', 0.5, 5], ['A3', 0.5, 1], ['E3', 0.5, 5], ['G#3', 0.5, 2],

          ['A3', 0.5, 5], ['E4', 0.5, 1], ['D3', 0.5, 5], ['F3', 0.5, 3],
          ['E3', 0.5, 5], ['B3', 0.5, 1], [['A3','C4','E4'], 1, [5,3,1]]
        ])
      ]
    }),

    finalizeSong({
      id: 'lesson-14',
      isLesson: true,
      lessonNum: 14,
      levelTrack: 'advanced',
      skills: ['Ringing Octaves', 'Syncopation', 'Concert Capstone'],
      title: 'Octave Melodies, Syncopation & Concert Finale',
      artist: 'KeyFlow Mastery Track',
      category: 'Concert Mastery',
      difficulty: 4,
      bpm: 112,
      timeSig: [4, 4],
      keySignature: 'E Minor (1♯: F♯)',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Concert Capstone! Keep your hand shaped in a relaxed octave span (1–5), drop gently from the wrist, and drive the dramatic syncopated rhythms!',
      notes: [
        ...seq('R', 0, [
          // Bars 1-2: Dramatic syncopated octave theme in E Minor!
          [['E4','E5'], 1.5, [1,5]], [['G4','G5'], 0.5, [1,5]], [['F#4','F#5'], 1, [1,5]], [['E4','E5'], 1, [1,5]],
          [['B4','B5'], 1.5, [1,5]], [['A4','A5'], 0.5, [1,5]], [['G4','G5'], 2, [1,5]],
          // Bars 3-4: Soaring harmonic sixths & syncopated peak
          [['C5','A5'], 1, [1,5]], [['B4','G5'], 1, [1,5]], [['A4','F#5'], 1, [1,5]], [['G4','E5'], 1, [1,5]],
          [['F#4','D#5'], 1.5, [1,5]], [['B4','B5'], 0.5, [1,5]], [['B4','B5'], 2, [1,5]],

          // Bars 5-6: Climactic octave ascent hitting C6!
          [['E4','E5'], 0.5, [1,5]], [['F#4','F#5'], 0.5, [1,5]], [['G4','G5'], 1, [1,5]],
          [['A4','A5'], 1, [1,5]], [['B4','B5'], 1, [1,5]],
          [['C5','C6'], 1.5, [1,5]], [['B4','B5'], 0.5, [1,5]], [['A4','A5'], 1, [1,5]], [['G4','G5'], 1, [1,5]],
          // Bars 7-8: Virtuoso dramatic B7 -> thunderous E Minor concert finale!
          [['F#4','D#5','F#5'], 1, [1,3,5]], [['G4','E5','G5'], 1, [1,3,5]],
          [['A4','F#5','A5'], 1, [1,3,5]], [['B4','D#5','F#5','B5'], 1, [1,2,3,5]],
          [['E4','G4','B4','E5'], 4, [1,2,3,5]]
        ]),
        ...seq('L', 0, [
          // Driving Romantic concert accompaniment (Em - C - G - D - Am - B7 - Em)
          ['E3', 0.5, 5], ['B3', 0.5, 2], ['E4', 0.5, 1], ['B3', 0.5, 2],
          ['E3', 0.5, 5], ['B3', 0.5, 2], ['G3', 0.5, 3], ['B3', 0.5, 2],

          ['C3', 0.5, 5], ['G3', 0.5, 2], ['C4', 0.5, 1], ['G3', 0.5, 2],
          ['G3', 0.5, 5], ['D4', 0.5, 1], ['B3', 0.5, 2], ['D4', 0.5, 1],

          ['A3', 0.5, 5], ['E4', 0.5, 1], ['C4', 0.5, 2], ['E4', 0.5, 1],
          ['D3', 0.5, 5], ['A3', 0.5, 2], ['F#3', 0.5, 3], ['A3', 0.5, 2],

          ['B3', 0.5, 5], ['F#3', 0.5, 5], ['B3', 0.5, 2], ['D#4', 0.5, 1],
          ['B3', 0.5, 2], ['F#3', 0.5, 4], ['B3', 1, 2],

          ['E3', 0.5, 5], ['B3', 0.5, 2], ['E4', 0.5, 1], ['B3', 0.5, 2],
          ['G3', 0.5, 5], ['D4', 0.5, 1], ['B3', 0.5, 2], ['D4', 0.5, 1],

          ['C3', 0.5, 5], ['G3', 0.5, 2], ['C4', 0.5, 1], ['G3', 0.5, 2],
          ['A3', 0.5, 5], ['E4', 0.5, 1], ['C4', 0.5, 2], ['E4', 0.5, 1],

          ['B3', 1, 5], ['B3', 1, 4], ['F#3', 1, 5], [['B3','D#4','F#4'], 1, [5,3,1]],
          [['E3','B3','E4'], 4, [5,2,1]]
        ])
      ]
    })
  ];

  // Auto-number lessons sequentially (1..24) in curriculum order
  LESSONS.forEach((l, idx) => {
    l.lessonNum = idx + 1;
  });

  // ============================================================================
  // CURATED SONG LIBRARY (12 Beloved Pieces Across All Skill Levels)
  // ============================================================================
  const SONGS = [
    // 1. Twinkle Twinkle Little Star
    finalizeSong({
      id: 'twinkle',
      title: 'Twinkle, Twinkle, Little Star',
      artist: 'Traditional / Mozart Var.',
      category: 'Beginner Classics',
      difficulty: 1,
      bpm: 100,
      timeSig: [4, 4],
      keySignature: 'C Major',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'A timeless first song! Keep the right-hand melody bright and singing above the gentle left-hand accompaniment.',
      notes: [
        ...seq('R', 0, [
          ['C4', 1, 1], ['C4', 1, 1], ['G4', 1, 5], ['G4', 1, 5],
          ['A4', 1, 5], ['A4', 1, 5], ['G4', 2, 4],
          ['F4', 1, 3], ['F4', 1, 3], ['E4', 1, 2], ['E4', 1, 2],
          ['D4', 1, 2], ['D4', 1, 2], ['C4', 2, 1],

          ['G4', 1, 5], ['G4', 1, 5], ['F4', 1, 4], ['F4', 1, 4],
          ['E4', 1, 3], ['E4', 1, 3], ['D4', 2, 2],
          ['G4', 1, 5], ['G4', 1, 5], ['F4', 1, 4], ['F4', 1, 4],
          ['E4', 1, 3], ['E4', 1, 3], ['D4', 2, 2],

          ['C4', 1, 1], ['C4', 1, 1], ['G4', 1, 5], ['G4', 1, 5],
          ['A4', 1, 5], ['A4', 1, 5], ['G4', 2, 4],
          ['F4', 1, 3], ['F4', 1, 3], ['E4', 1, 2], ['E4', 1, 2],
          ['D4', 1, 2], ['D4', 1, 2], ['C4', 2, 1]
        ]),
        ...seq('L', 0, [
          ['C3', 2, 5], ['E3', 2, 3], ['F3', 2, 2], ['E3', 2, 3],
          ['D3', 2, 4], ['C3', 2, 5], ['G3', 2, 1], ['C3', 2, 5],

          ['E3', 2, 3], ['D3', 2, 4], ['C3', 2, 5], ['G3', 2, 1],
          ['E3', 2, 3], ['D3', 2, 4], ['C3', 2, 5], ['G3', 2, 1],

          ['C3', 2, 5], ['E3', 2, 3], ['F3', 2, 2], ['E3', 2, 3],
          ['D3', 2, 4], ['C3', 2, 5], ['G3', 2, 1], [['C3','G3'], 2, [5,1]]
        ])
      ]
    }),

    // 2. Ode to Joy - Beethoven
    finalizeSong({
      id: 'ode-to-joy',
      title: 'Ode to Joy',
      artist: 'Ludwig van Beethoven',
      category: 'Classical',
      difficulty: 1,
      bpm: 112,
      timeSig: [4, 4],
      keySignature: 'C Major',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Almost the entire right hand sits right in C position (C4–G4), with just one quick dip to G3 in the bridge!',
      notes: [
        ...seq('R', 0, [
          ['E4', 1, 3], ['E4', 1, 3], ['F4', 1, 4], ['G4', 1, 5],
          ['G4', 1, 5], ['F4', 1, 4], ['E4', 1, 3], ['D4', 1, 2],
          ['C4', 1, 1], ['C4', 1, 1], ['D4', 1, 2], ['E4', 1, 3],
          ['E4', 1.5, 3], ['D4', 0.5, 2], ['D4', 2, 2],

          ['E4', 1, 3], ['E4', 1, 3], ['F4', 1, 4], ['G4', 1, 5],
          ['G4', 1, 5], ['F4', 1, 4], ['E4', 1, 3], ['D4', 1, 2],
          ['C4', 1, 1], ['C4', 1, 1], ['D4', 1, 2], ['E4', 1, 3],
          ['D4', 1.5, 2], ['C4', 0.5, 1], ['C4', 2, 1],

          // B section
          ['D4', 1, 2], ['D4', 1, 2], ['E4', 1, 3], ['C4', 1, 1],
          ['D4', 1, 2], ['E4', 0.5, 3], ['F4', 0.5, 4], ['E4', 1, 3], ['C4', 1, 1],
          ['D4', 1, 2], ['E4', 0.5, 3], ['F4', 0.5, 4], ['E4', 1, 3], ['D4', 1, 2],
          ['C4', 1, 1], ['D4', 1, 2], ['G3', 2, 1],

          // Final triumphant A'
          ['E4', 1, 3], ['E4', 1, 3], ['F4', 1, 4], ['G4', 1, 5],
          ['G4', 1, 5], ['F4', 1, 4], ['E4', 1, 3], ['D4', 1, 2],
          ['C4', 1, 1], ['C4', 1, 1], ['D4', 1, 2], ['E4', 1, 3],
          ['D4', 1.5, 2], ['C4', 0.5, 1], ['C4', 2, 1]
        ]),
        ...seq('L', 0, [
          ['C3', 4, 5], ['G3', 4, 1], ['C3', 2, 5], ['F3', 2, 2], ['G3', 4, 1],
          ['C3', 4, 5], ['G3', 4, 1], ['C3', 2, 5], ['F3', 2, 2], ['G3', 2, 1], ['C3', 2, 5],
          ['G3', 2, 1], ['C3', 2, 5], ['G3', 2, 1], ['C3', 2, 5],
          ['G3', 2, 1], ['C3', 2, 5], ['F3', 2, 2], ['G3', 2, 1],
          ['C3', 4, 5], ['G3', 4, 1], ['C3', 2, 5], ['F3', 2, 2], ['G3', 2, 1], [['C3','E3','G3'], 2, [5,3,1]]
        ])
      ]
    }),

    // 3. Heart & Soul Duet Jam
    finalizeSong({
      id: 'heart-and-soul',
      title: 'Heart & Soul Jam',
      artist: 'Classic Duet Standard',
      category: 'Pop & Groove',
      difficulty: 1,
      bpm: 112,
      timeSig: [4, 4],
      keySignature: 'C Major',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Feel the bouncy swing! Left hand plays the famous root-chord pattern while right hand plays the joyful melody.',
      notes: [
        ...seq('R', 0, [
          ['C5', 1, 3], ['C5', 1, 3], ['C5', 2, 3],
          ['C5', 1, 3], ['B4', 0.5, 2], ['A4', 0.5, 1], ['B4', 1, 2], ['C5', 0.5, 3], ['D5', 0.5, 4],
          ['E5', 1, 5], ['E5', 1, 5], ['E5', 2, 5],
          ['E5', 1, 5], ['D5', 0.5, 4], ['C5', 0.5, 3], ['D5', 1, 4], ['E5', 0.5, 5], ['F5', 0.5, 5],

          ['G5', 2, 5], ['C5', 2, 1],
          ['A5', 1, 5], ['G5', 0.5, 4], ['F5', 0.5, 3], ['E5', 1, 2], ['D5', 1, 1],
          ['C5', 2, 3], ['B4', 1, 2], ['A4', 1, 1],
          ['G4', 1, 1], ['A4', 1, 2], ['B4', 1, 3], ['D5', 1, 5],
          ['C5', 4, 3]
        ]),
        ...seq('L', 0, [
          // C - Am - F - G bouncy groove
          ['C3', 1, 5], [['E3','G3'], 1, [3,1]], ['A3', 1, 1], [['C4','E4'], 1, [2,1]],
          ['F3', 1, 5], [['A3','C4'], 1, [3,1]], ['G3', 1, 4], [['B3','D4'], 1, [2,1]],

          ['C3', 1, 5], [['E3','G3'], 1, [3,1]], ['A3', 1, 1], [['C4','E4'], 1, [2,1]],
          ['F3', 1, 5], [['A3','C4'], 1, [3,1]], ['G3', 1, 4], [['B3','D4'], 1, [2,1]],

          ['C3', 1, 5], [['E3','G3'], 1, [3,1]], ['A3', 1, 1], [['C4','E4'], 1, [2,1]],
          ['F3', 1, 5], [['A3','C4'], 1, [3,1]], ['G3', 1, 4], [['B3','D4'], 1, [2,1]],

          ['C3', 1, 5], [['E3','G3'], 1, [3,1]], ['A3', 1, 1], [['C4','E4'], 1, [2,1]],
          ['F3', 1, 5], [['A3','C4'], 1, [3,1]], ['G3', 1, 4], [['B3','D4'], 1, [2,1]],
          [['C3','E3','G3'], 4, [5,3,1]]
        ])
      ]
    }),

    // 4. Minuet in G Major (BWV Anh. 114)
    finalizeSong({
      id: 'minuet-in-g',
      title: 'Minuet in G Major',
      artist: 'Christian Petzold (J.S. Bach)',
      category: 'Classical',
      difficulty: 2,
      bpm: 118,
      timeSig: [3, 4],
      keySignature: 'G Major (1♯: F♯)',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'In 3/4 waltz time ("ONE-two-three"). Watch for F# on the black key!',
      notes: [
        ...seq('R', 0, [
          ['D5', 1, 5], ['G4', 0.5, 1], ['A4', 0.5, 2], ['B4', 0.5, 3], ['C5', 0.5, 4],
          ['D5', 1, 5], ['G4', 1, 1], ['G4', 1, 1],
          ['E5', 1, 5], ['C5', 0.5, 3], ['D5', 0.5, 4], ['E5', 0.5, 5], ['F#5', 0.5, 5],
          ['G5', 1, 5], ['G4', 1, 1], ['G4', 1, 1],

          ['C5', 1, 4], ['D5', 0.5, 5], ['C5', 0.5, 4], ['B4', 0.5, 3], ['A4', 0.5, 2],
          ['B4', 1, 3], ['C5', 0.5, 4], ['B4', 0.5, 3], ['A4', 0.5, 2], ['G4', 0.5, 1],
          ['F#4', 1, 2], ['G4', 0.5, 1], ['A4', 0.5, 2], ['B4', 0.5, 3], ['G4', 0.5, 1],
          ['A4', 3, 2],

          // Second phrase resolving to G
          ['D5', 1, 5], ['G4', 0.5, 1], ['A4', 0.5, 2], ['B4', 0.5, 3], ['C5', 0.5, 4],
          ['D5', 1, 5], ['G4', 1, 1], ['G4', 1, 1],
          ['E5', 1, 5], ['C5', 0.5, 3], ['D5', 0.5, 4], ['E5', 0.5, 5], ['F#5', 0.5, 5],
          ['G5', 1, 5], ['G4', 1, 1], ['G4', 1, 1],

          ['C5', 1, 4], ['D5', 0.5, 5], ['C5', 0.5, 4], ['B4', 0.5, 3], ['A4', 0.5, 2],
          ['B4', 1, 3], ['C5', 0.5, 4], ['B4', 0.5, 3], ['A4', 0.5, 2], ['G4', 0.5, 1],
          ['A4', 1, 2], ['B4', 0.5, 3], ['A4', 0.5, 2], ['G4', 0.5, 1], ['F#4', 0.5, 2],
          ['G4', 3, 1]
        ]),
        ...seq('L', 0, [
          [['G3','B3'], 2, [5,3]], ['A3', 1, 4],
          ['B3', 3, 3],
          ['C4', 3, 2],
          ['B3', 3, 3],

          ['A3', 3, 4],
          ['G3', 3, 5],
          ['D3', 2, 5], ['B3', 1, 1],
          ['D3', 1, 5], ['F#3', 1, 3], ['A3', 1, 1],

          [['G3','B3'], 2, [5,3]], ['A3', 1, 4],
          ['B3', 3, 3],
          ['C4', 3, 2],
          ['B3', 3, 3],

          ['A3', 3, 4],
          ['G3', 3, 5],
          ['D3', 2, 5], ['F#3', 1, 3],
          [['G3','B3'], 3, [5,3]]
        ])
      ]
    }),

    // 5. Greensleeves
    finalizeSong({
      id: 'greensleeves',
      title: 'Greensleeves',
      artist: 'Traditional English Ballad',
      category: 'Folk & Ballads',
      difficulty: 2,
      bpm: 108,
      timeSig: [3, 4],
      keySignature: 'A Minor',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Lush Renaissance ballad in 3/4 time. Notice the dramatic F# and G# leading back to A minor.',
      notes: [
        ...seq('R', 0, [
          [null, 2], ['A4', 1, 1],
          ['C5', 2, 2], ['D5', 1, 3],
          ['E5', 1.5, 4], ['F5', 0.5, 5], ['E5', 1, 4],
          ['D5', 2, 3], ['B4', 1, 2],
          ['G4', 1.5, 1], ['A4', 0.5, 2], ['B4', 1, 3],

          ['C5', 2, 3], ['A4', 1, 1],
          ['A4', 1.5, 1], ['G#4', 0.5, 2], ['A4', 1, 1],
          ['B4', 2, 3], ['G#4', 1, 2],
          ['E4', 2, 1], ['A4', 1, 1],

          ['C5', 2, 2], ['D5', 1, 3],
          ['E5', 1.5, 4], ['F5', 0.5, 5], ['E5', 1, 4],
          ['D5', 2, 3], ['B4', 1, 2],
          ['G4', 1.5, 1], ['A4', 0.5, 2], ['B4', 1, 3],

          ['C5', 1.5, 4], ['B4', 0.5, 3], ['A4', 1, 2],
          ['G#4', 1.5, 2], ['F#4', 0.5, 1], ['G#4', 1, 2],
          ['A4', 3, 3],
          ['A4', 3, 3]
        ]),
        ...seq('L', 0, [
          [null, 3],
          ['A3', 1, 5], ['E4', 1, 2], ['A3', 1, 5],
          ['A3', 1, 5], ['E4', 1, 2], ['A3', 1, 5],
          ['G3', 1, 5], ['D4', 1, 2], ['G3', 1, 5],
          ['G3', 1, 5], ['D4', 1, 2], ['G3', 1, 5],

          ['F3', 1, 5], ['C4', 1, 2], ['F3', 1, 5],
          ['F3', 1, 5], ['C4', 1, 2], ['F3', 1, 5],
          ['E3', 1, 5], ['B3', 1, 2], ['E3', 1, 5],
          ['E3', 3, 5],

          ['A3', 1, 5], ['E4', 1, 2], ['A3', 1, 5],
          ['A3', 1, 5], ['E4', 1, 2], ['A3', 1, 5],
          ['G3', 1, 5], ['D4', 1, 2], ['G3', 1, 5],
          ['G3', 1, 5], ['D4', 1, 2], ['G3', 1, 5],

          ['F3', 1, 5], ['C4', 1, 2], ['F3', 1, 5],
          ['E3', 1, 5], ['B3', 1, 2], ['E3', 1, 5],
          ['A3', 1, 5], ['E4', 2, 2],
          [['A3','C4','E4'], 3, [5,3,1]]
        ])
      ]
    }),

    // 6. Gymnopédie No. 1 - Erik Satie
    finalizeSong({
      id: 'gymnopedie-1',
      title: 'Gymnopédie No. 1',
      artist: 'Erik Satie',
      category: 'Ambient & Impressionist',
      difficulty: 2,
      bpm: 78,
      timeSig: [3, 4],
      keySignature: 'D Major (2♯: F♯, C♯)',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Play tenderly and unhurried. Hold the Spacebar (Sustain Pedal) gently on each measure for dreamy resonance!',
      notes: [
        ...seq('R', 0, [
          [null, 3], [null, 3], [null, 3], [null, 3],
          // Iconic floating melody enters on bar 5
          [null, 1], ['F#5', 1, 4], ['A5', 1, 5],
          ['G5', 1, 4], ['F#5', 1, 3], ['C#5', 1, 2],
          ['B4', 1, 1], ['C#5', 1, 2], ['D5', 1, 3],
          ['A4', 3, 1],

          ['F#4', 3, 2],
          ['F#4', 3, 2],
          ['F#4', 3, 2],
          ['F#4', 3, 2],

          [null, 1], ['F#5', 1, 4], ['A5', 1, 5],
          ['G5', 1, 4], ['F#5', 1, 3], ['C#5', 1, 2],
          ['B4', 1, 1], ['C#5', 1, 2], ['D5', 1, 3],
          ['A4', 3, 1],
          ['C#5', 3, 2],
          ['F#5', 3, 4],
          ['E4', 3, 1]
        ]),
        ...seq('L', 0, [
          // Alternating Gmaj7 - Dmaj7 dreamy waltz accompaniment
          ['G3', 1, 5], [['B3','D4','F#4'], 2, [3,2,1]],
          ['D3', 1, 5], [['A3','C#4','F#4'], 2, [3,2,1]],
          ['G3', 1, 5], [['B3','D4','F#4'], 2, [3,2,1]],
          ['D3', 1, 5], [['A3','C#4','F#4'], 2, [3,2,1]],

          ['G3', 1, 5], [['B3','D4','F#4'], 2, [3,2,1]],
          ['D3', 1, 5], [['A3','C#4','F#4'], 2, [3,2,1]],
          ['G3', 1, 5], [['B3','D4','F#4'], 2, [3,2,1]],
          ['D3', 1, 5], [['A3','C#4','F#4'], 2, [3,2,1]],

          ['F#3', 1, 5], [['A3','C#4'], 2, [3,1]],
          ['B3', 1, 5], [['D4','F#4'], 2, [3,1]],
          ['E3', 1, 5], [['B3','D4'], 2, [2,1]],
          ['E3', 1, 5], [['G3','B3','D4'], 2, [3,2,1]],

          ['G3', 1, 5], [['B3','D4','F#4'], 2, [3,2,1]],
          ['D3', 1, 5], [['A3','C#4','F#4'], 2, [3,2,1]],
          ['G3', 1, 5], [['B3','D4','F#4'], 2, [3,2,1]],
          ['D3', 1, 5], [['A3','C#4','F#4'], 2, [3,2,1]],
          ['F#3', 1, 5], [['A3','C#4'], 2, [3,1]],
          ['B3', 1, 5], [['D4','F#4'], 2, [3,1]],
          ['D3', 1, 5], [['A3','D4','F#4'], 2, [3,2,1]]
        ])
      ]
    }),

    // 7. Prelude in C Major (BWV 846) - J.S. Bach
    finalizeSong({
      id: 'prelude-c',
      title: 'Prelude in C Major (BWV 846)',
      artist: 'Johann Sebastian Bach',
      category: 'Classical',
      difficulty: 2,
      bpm: 80,
      timeSig: [4, 4],
      keySignature: 'C Major',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Every bar is a gorgeous broken chord passed smoothly from Left Hand (2 notes) to Right Hand (3 notes), twice per bar!',
      notes: (function () {
        // Authentic first 11 bars + cadence of Bach's BWV 846!
        const chords = [
          // [LH1, LH2, RH1, RH2, RH3]
          ['C4', 'E4', 'G4', 'C5', 'E5'], // Bar 1: C
          ['C4', 'D4', 'A4', 'D5', 'F5'], // Bar 2: Dm7/C
          ['B3', 'D4', 'G4', 'D5', 'F5'], // Bar 3: G7/B
          ['C4', 'E4', 'G4', 'C5', 'E5'], // Bar 4: C
          ['C4', 'E4', 'A4', 'E5', 'A5'], // Bar 5: Am/C
          ['C4', 'D4', 'F#4','A4', 'D5'], // Bar 6: D7/C
          ['B3', 'D4', 'G4', 'D5', 'G5'], // Bar 7: G/B
          ['B3', 'C4', 'E4', 'G4', 'C5'], // Bar 8: Cmaj7/B
          ['A3', 'C4', 'E4', 'G4', 'C5'], // Bar 9: Am7
          ['D3', 'A3', 'D4', 'F#4','C5'], // Bar 10: D7
          ['G3', 'B3', 'D4', 'G4', 'B4'], // Bar 11: G
          ['G3', 'B3', 'F4', 'G4', 'D5']  // Bar 12: G7
        ];
        const all = [];
        let beat = 0;
        for (const [l1, l2, r1, r2, r3] of chords) {
          for (let half = 0; half < 2; half++) {
            const b = beat + half * 2;
            // Left hand sustains bass foundation while right hand shimmers upward
            all.push({ midi: noteNameToMidi(l1), startBeat: b,        durationBeats: 1.9, hand: 'L', finger: 5, velocity: 0.65 });
            all.push({ midi: noteNameToMidi(l2), startBeat: b + 0.25, durationBeats: 1.65, hand: 'L', finger: 1, velocity: 0.62 });
            all.push({ midi: noteNameToMidi(r1), startBeat: b + 0.50, durationBeats: 0.45, hand: 'R', finger: 1, velocity: 0.78 });
            all.push({ midi: noteNameToMidi(r2), startBeat: b + 0.75, durationBeats: 0.45, hand: 'R', finger: 3, velocity: 0.80 });
            all.push({ midi: noteNameToMidi(r3), startBeat: b + 1.00, durationBeats: 0.45, hand: 'R', finger: 5, velocity: 0.84 });
            all.push({ midi: noteNameToMidi(r1), startBeat: b + 1.25, durationBeats: 0.45, hand: 'R', finger: 1, velocity: 0.76 });
            all.push({ midi: noteNameToMidi(r2), startBeat: b + 1.50, durationBeats: 0.45, hand: 'R', finger: 3, velocity: 0.78 });
            all.push({ midi: noteNameToMidi(r3), startBeat: b + 1.75, durationBeats: 0.45, hand: 'R', finger: 5, velocity: 0.82 });
          }
          beat += 4;
        }
        // Final glowing C major resolution chord
        all.push(...seq('L', beat, [[['C3', 'C4'], 4, [5, 1], 0.72]]));
        all.push(...seq('R', beat, [[['E4', 'G4', 'C5'], 4, [1, 2, 5], 0.85]]));
        return all;
      })()
    }),

    // 8. Canon in D (C Major Concert Arrangement) - Pachelbel
    finalizeSong({
      id: 'canon-in-c',
      title: 'Canon in C (Pachelbel)',
      artist: 'Johann Pachelbel',
      category: 'Classical',
      difficulty: 2,
      bpm: 86,
      timeSig: [4, 4],
      keySignature: 'C Major',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Notice the famous 8-note descending bass cycle (C–G–Am–Em–F–C–F–G) repeating while the melody blooms above it!',
      notes: [
        ...seq('R', 0, [
          // Cycle 1: Serene half-note melody
          ['E5', 2, 5], ['D5', 2, 4],
          ['C5', 2, 3], ['B4', 2, 2],
          ['A4', 2, 1], ['G4', 2, 1],
          ['A4', 2, 2], ['B4', 2, 3],

          // Cycle 2: Flowing quarter-note canon
          ['E5', 1, 5], ['C5', 1, 3], ['D5', 1, 4], ['B4', 1, 2],
          ['C5', 1, 3], ['A4', 1, 1], ['B4', 1, 2], ['G4', 1, 1],
          ['A4', 1, 2], ['C5', 1, 4], ['G4', 1, 1], ['C5', 1, 4],
          ['A4', 1, 2], ['C5', 1, 4], ['B4', 1, 3], ['D5', 1, 5],

          // Cycle 3: Iconic sparkling 8th-note variation
          ['E5', 0.5, 5], ['D5', 0.5, 4], ['E5', 0.5, 5], ['C5', 0.5, 3],
          ['D5', 0.5, 4], ['B4', 0.5, 2], ['G4', 0.5, 1], ['B4', 0.5, 2],
          ['C5', 0.5, 3], ['B4', 0.5, 2], ['C5', 0.5, 3], ['A4', 0.5, 1],
          ['B4', 0.5, 2], ['G4', 0.5, 1], ['E4', 0.5, 1], ['G4', 0.5, 2],

          ['A4', 0.5, 2], ['F4', 0.5, 1], ['A4', 0.5, 2], ['C5', 0.5, 4],
          ['G4', 0.5, 1], ['E4', 0.5, 1], ['G4', 0.5, 2], ['C5', 0.5, 5],
          ['A4', 0.5, 2], ['C5', 0.5, 4], ['F5', 0.5, 5], ['D5', 0.5, 3],
          ['B4', 0.5, 2], ['D5', 0.5, 4], ['G5', 1, 5],

          [['C5', 'E5'], 4, [3, 5]]
        ]),
        ...seq('L', 0, [
          // Cycle 1
          ['C3', 2, 5], ['G3', 2, 1], ['A3', 2, 2], ['E3', 2, 4],
          ['F3', 2, 3], ['C3', 2, 5], ['F3', 2, 3], ['G3', 2, 2],
          // Cycle 2 (broken octaves/fifths)
          ['C3', 1, 5], ['G3', 1, 1], ['G3', 1, 2], ['D4', 1, 1],
          ['A3', 1, 3], ['E4', 1, 1], ['E3', 1, 5], ['B3', 1, 1],
          ['F3', 1, 5], ['C4', 1, 1], ['C3', 1, 5], ['G3', 1, 1],
          ['F3', 1, 5], ['C4', 1, 1], ['G3', 1, 4], ['D4', 1, 1],
          // Cycle 3
          ['C3', 1, 5], ['G3', 1, 1], ['G3', 1, 2], ['D4', 1, 1],
          ['A3', 1, 3], ['E4', 1, 1], ['E3', 1, 5], ['B3', 1, 1],
          ['F3', 1, 5], ['C4', 1, 1], ['C3', 1, 5], ['G3', 1, 1],
          ['F3', 1, 5], ['C4', 1, 1], ['G3', 1, 4], ['D4', 1, 1],
          [['C3','G3'], 4, [5,1]]
        ])
      ]
    }),

    // 9. Für Elise - Beethoven
    finalizeSong({
      id: 'fur-elise',
      title: 'Für Elise',
      artist: 'Ludwig van Beethoven',
      category: 'Classical Masterpieces',
      difficulty: 3,
      bpm: 120,
      timeSig: [3, 4],
      keySignature: 'A Minor',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Let the famous E–D#–E–D#–E motif roll effortlessly between fingers 5 and 4, then seamlessly hand off to the sweeping Left Hand!',
      notes: [
        ...seq('R', 0, [
          // Pickup + Phrase 1 (each 8th = 0.5 beat in 3/4 feel)
          [null, 2], ['E5', 0.5, 5], ['D#5', 0.5, 4],
          ['E5', 0.5, 5], ['D#5', 0.5, 4], ['E5', 0.5, 5], ['B4', 0.5, 2], ['D5', 0.5, 4], ['C5', 0.5, 3],
          ['A4', 1, 1], [null, 0.5], ['C4', 0.5, 1], ['E4', 0.5, 2], ['A4', 0.5, 4],
          ['B4', 1, 5], [null, 0.5], ['E4', 0.5, 1], ['G#4', 0.5, 2], ['B4', 0.5, 4],
          ['C5', 1, 5], [null, 0.5], ['E4', 0.5, 1], ['E5', 0.5, 5], ['D#5', 0.5, 4],

          ['E5', 0.5, 5], ['D#5', 0.5, 4], ['E5', 0.5, 5], ['B4', 0.5, 2], ['D5', 0.5, 4], ['C5', 0.5, 3],
          ['A4', 1, 1], [null, 0.5], ['C4', 0.5, 1], ['E4', 0.5, 2], ['A4', 0.5, 4],
          ['B4', 1, 5], [null, 0.5], ['E4', 0.5, 1], ['C5', 0.5, 4], ['B4', 0.5, 3],
          ['A4', 1.5, 2], [null, 0.5], ['B4', 0.5, 2], ['C5', 0.5, 3], ['D5', 0.5, 4],

          // B Section (C Major brightness!)
          ['E5', 1.5, 5], ['G4', 0.5, 1], ['F5', 0.5, 5], ['E5', 0.5, 4],
          ['D5', 1.5, 3], ['F4', 0.5, 1], ['E5', 0.5, 5], ['D5', 0.5, 4],
          ['C5', 1.5, 3], ['E4', 0.5, 1], ['D5', 0.5, 4], ['C5', 0.5, 3],
          ['B4', 1, 2], [null, 1], ['E5', 0.5, 5], ['D#5', 0.5, 4],

          // Return of main motif
          ['E5', 0.5, 5], ['D#5', 0.5, 4], ['E5', 0.5, 5], ['B4', 0.5, 2], ['D5', 0.5, 4], ['C5', 0.5, 3],
          ['A4', 1, 1], [null, 0.5], ['C4', 0.5, 1], ['E4', 0.5, 2], ['A4', 0.5, 4],
          ['B4', 1, 5], [null, 0.5], ['E4', 0.5, 1], ['C5', 0.5, 4], ['B4', 0.5, 3],
          ['A4', 2, 2]
        ]),
        ...seq('L', 0, [
          [null, 3],
          [null, 3],
          ['A3', 0.5, 5], ['E4', 0.5, 2], ['A4', 0.5, 1], [null, 1.5],
          ['E3', 0.5, 5], ['E4', 0.5, 2], ['G#4', 0.5, 1], [null, 1.5],
          ['A3', 0.5, 5], ['E4', 0.5, 2], ['A4', 0.5, 1], [null, 1.5],

          [null, 3],
          ['A3', 0.5, 5], ['E4', 0.5, 2], ['A4', 0.5, 1], [null, 1.5],
          ['E3', 0.5, 5], ['E4', 0.5, 2], ['G#4', 0.5, 1], [null, 1.5],
          ['A3', 0.5, 5], ['E4', 0.5, 2], ['A4', 0.5, 1], [null, 1.5],

          // B section arpeggios
          ['C3', 0.5, 5], ['G3', 0.5, 2], ['C4', 0.5, 1], [null, 1.5],
          ['G3', 0.5, 5], ['B3', 0.5, 3], ['D4', 0.5, 1], [null, 1.5],
          ['A3', 0.5, 5], ['E4', 0.5, 2], ['A4', 0.5, 1], [null, 1.5],
          ['E3', 0.5, 5], ['E4', 0.5, 1], [null, 2],

          [null, 3],
          ['A3', 0.5, 5], ['E4', 0.5, 2], ['A4', 0.5, 1], [null, 1.5],
          ['E3', 0.5, 5], ['E4', 0.5, 2], ['G#4', 0.5, 1], [null, 1.5],
          [['A3','E4'], 2, [5,1]]
        ])
      ]
    }),

    // 10. Moonlight Sonata (1st Mvt Opening) - Beethoven
    finalizeSong({
      id: 'moonlight-1',
      title: 'Moonlight Sonata (Op. 27 No. 2)',
      artist: 'Ludwig van Beethoven',
      category: 'Classical Masterpieces',
      difficulty: 3,
      bpm: 64,
      timeSig: [4, 4],
      keySignature: 'C♯ Minor (4♯)',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Keep the rolling triplets whisper-soft and even, letting the singing pinky melody float clearly above them!',
      notes: (function () {
        const t = 1 / 3;
        const bars = [
          // [bass, trip1, trip2, trip3, topMelody: [[beatOffset, note, dur], ...]]
          { bass: 'C#3', trip: ['G#3', 'C#4', 'E4'], mel: [] },
          { bass: 'C#3', trip: ['G#3', 'C#4', 'E4'], mel: [] },
          { bass: 'A3',  trip: ['A3',  'C#4', 'E4'], mel: [], secondHalf: { bass: 'F#3', trip: ['A3', 'D4', 'F#4'] } },
          { bass: 'G#3', trip: ['G#3', 'C4',  'F#4'], mel: [], secondHalf: { bass: 'G#3', trip: ['G#3', 'C#4', 'E4'] } },
          { bass: 'C#3', trip: ['G#3', 'C#4', 'E4'], mel: [[3, 'G#4', 0.65], [3.66, 'G#4', 0.34]] },
          { bass: 'C#3', trip: ['G#3', 'C#4', 'E4'], mel: [[0, 'G#4', 3.0], [3, 'G#4', 0.65], [3.66, 'G#4', 0.34]] },
          { bass: 'D#3', trip: ['G#3', 'D#4', 'F#4'], mel: [[0, 'G#4', 2.0], [2, 'A4', 2.0]] },
          { bass: 'E3',  trip: ['G#3', 'B3',  'E4'], mel: [[0, 'G#4', 2.0], [2, 'F#4', 1.0], [3, 'E4', 1.0]] },
          { bass: 'C#3', trip: ['G#3', 'C#4', 'E4'], mel: [[0, 'E4', 4.0]] }
        ];

        const all = [];
        bars.forEach((bar, bIdx) => {
          const bStart = bIdx * 4;
          if (bar.secondHalf) {
            all.push({ midi: noteNameToMidi(bar.bass), startBeat: bStart, durationBeats: 1.92, hand: 'L', finger: 5, velocity: 0.62 });
            all.push({ midi: noteNameToMidi(bar.secondHalf.bass), startBeat: bStart + 2, durationBeats: 1.92, hand: 'L', finger: 5, velocity: 0.62 });
          } else {
            all.push({ midi: noteNameToMidi(bar.bass), startBeat: bStart, durationBeats: 3.85, hand: 'L', finger: 5, velocity: 0.62 });
          }
          for (let beat = 0; beat < 4; beat++) {
            const tri = (beat >= 2 && bar.secondHalf) ? bar.secondHalf.trip : bar.trip;
            for (let k = 0; k < 3; k++) {
              all.push({
                midi: noteNameToMidi(tri[k]),
                startBeat: bStart + beat + k * t,
                durationBeats: t * 0.92,
                hand: 'R',
                finger: k === 0 ? 1 : k === 1 ? 2 : 3,
                velocity: 0.62
              });
            }
          }
          for (const [off, note, dur] of bar.mel) {
            all.push({
              midi: noteNameToMidi(note),
              startBeat: bStart + off,
              durationBeats: dur * 0.94,
              hand: 'R',
              finger: 5,
              velocity: 0.90
            });
          }
        });
        return all;
      })()
    }),

    // 11. Neon Nocturne (Modern Cinematic Pop Ballad — River Flows / Yiruma inspired!)
    finalizeSong({
      id: 'neon-nocturne',
      title: 'Neon Nocturne',
      artist: 'KeyFlow Originals',
      category: 'Modern & Cinematic',
      difficulty: 3,
      bpm: 92,
      timeSig: [4, 4],
      keySignature: 'A Minor',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Cinematic pop-piano feel! Flowing Am–F–C–G broken fifths in the Left Hand create a rich orchestral bed.',
      notes: [
        ...seq('R', 0, [
          // Verse A
          ['E5', 0.5, 4], ['D5', 0.5, 3], ['E5', 0.5, 4], ['C5', 0.5, 2], ['A4', 2, 1],
          ['C5', 0.5, 2], ['D5', 0.5, 3], ['E5', 0.5, 4], ['G5', 0.5, 5], ['F5', 1, 4], ['E5', 1, 3],
          ['G5', 0.5, 5], ['E5', 0.5, 3], ['C5', 0.5, 2], ['D5', 0.5, 3], ['E5', 2, 4],
          ['D5', 0.5, 3], ['C5', 0.5, 2], ['B4', 1, 1], ['D5', 1, 3], ['G4', 1, 1],

          // Chorus Lift (emotional octave leaps & shimmer)
          ['A5', 0.5, 5], ['G5', 0.5, 4], ['E5', 0.5, 3], ['C5', 0.5, 1], ['E5', 1, 3], ['A5', 1, 5],
          ['F5', 0.5, 4], ['E5', 0.5, 3], ['C5', 0.5, 1], ['A4', 0.5, 1], ['C5', 1, 2], ['F5', 1, 4],
          ['G5', 0.5, 5], ['E5', 0.5, 3], ['C5', 0.5, 1], ['E5', 0.5, 3], ['G5', 1, 5], ['C6', 1, 5],
          ['B5', 0.5, 5], ['G5', 0.5, 3], ['D5', 0.5, 2], ['B4', 0.5, 1], ['D5', 2, 2],

          // Tender Resolution
          ['E5', 0.5, 4], ['D5', 0.5, 3], ['C5', 0.5, 2], ['B4', 0.5, 1], ['A4', 2, 1],
          ['C5', 1, 2], ['E5', 1, 4], ['D5', 1, 3], ['B4', 1, 2],
          [['A4', 'C5', 'E5'], 4, [1, 3, 5]]
        ]),
        ...seq('L', 0, [
          // Am - F - C - G cinematic arpeggios
          ['A3', 0.5, 5], ['E4', 0.5, 2], ['A4', 1, 1], ['E4', 1, 2], ['A3', 1, 5],
          ['F3', 0.5, 5], ['C4', 0.5, 2], ['F4', 1, 1], ['C4', 1, 2], ['F3', 1, 5],
          ['C3', 0.5, 5], ['G3', 0.5, 2], ['C4', 1, 1], ['G3', 1, 2], ['C3', 1, 5],
          ['G3', 0.5, 5], ['D4', 0.5, 2], ['G4', 1, 1], ['D4', 1, 2], ['G3', 1, 5],

          ['A3', 0.5, 5], ['E4', 0.5, 2], ['A4', 1, 1], ['E4', 1, 2], ['A3', 1, 5],
          ['F3', 0.5, 5], ['C4', 0.5, 2], ['F4', 1, 1], ['C4', 1, 2], ['F3', 1, 5],
          ['C3', 0.5, 5], ['G3', 0.5, 2], ['C4', 1, 1], ['G3', 1, 2], ['C3', 1, 5],
          ['G3', 0.5, 5], ['D4', 0.5, 2], ['G4', 1, 1], ['D4', 1, 2], ['G3', 1, 5],

          ['F3', 1, 5], ['C4', 1, 2], ['A3', 2, 3],
          ['F3', 2, 5], ['G3', 2, 4],
          [['A3', 'E4'], 4, [5, 1]]
        ])
      ]
    }),

    // 12. Turkish March (Rondo Alla Turca) - Mozart
    finalizeSong({
      id: 'turkish-march',
      title: 'Turkish March (Rondo Alla Turca)',
      artist: 'Wolfgang Amadeus Mozart',
      category: 'Virtuoso Challenge',
      difficulty: 4,
      bpm: 124,
      timeSig: [4, 4],
      keySignature: 'A Minor',
      preferFlats: false,
      defaultHand: 'both',
      tip: 'Crisp, lively finger articulation! Start at 65% speed in Practice Mode to lock in the signature Mozart turns.',
      notes: [
        ...seq('R', 0, [
          [null, 3], ['B4', 0.25, 3], ['A4', 0.25, 2], ['G#4', 0.25, 1], ['A4', 0.25, 2],
          ['C5', 1, 4], [null, 1], ['D5', 0.25, 4], ['C5', 0.25, 3], ['B4', 0.25, 2], ['C5', 0.25, 3], ['E5', 1, 5],
          [null, 1], ['F5', 0.25, 4], ['E5', 0.25, 3], ['D#5', 0.25, 2], ['E5', 0.25, 3],
          ['B5', 0.25, 5], ['A5', 0.25, 4], ['G#5', 0.25, 3], ['A5', 0.25, 4], ['B5', 0.25, 5], ['A5', 0.25, 4], ['G#5', 0.25, 3], ['A5', 0.25, 4],
          ['C6', 1, 5], ['A5', 0.5, 3], ['C6', 0.5, 5], ['B5', 0.5, 4], ['A5', 0.5, 3], ['G5', 0.5, 2], ['A5', 0.5, 3],

          ['B5', 0.5, 4], ['A5', 0.5, 3], ['G5', 0.5, 2], ['A5', 0.5, 3],
          ['B5', 0.5, 4], ['A5', 0.5, 3], ['G5', 0.5, 2], ['F#5', 0.5, 2], ['E5', 1, 1],

          // Repeat energy phrase into triumphant A minor cadence
          [null, 1], ['B4', 0.25, 3], ['A4', 0.25, 2], ['G#4', 0.25, 1], ['A4', 0.25, 2],
          ['C5', 1, 4], [null, 1], ['D5', 0.25, 4], ['C5', 0.25, 3], ['B4', 0.25, 2], ['C5', 0.25, 3], ['E5', 1, 5],
          [null, 1], ['F5', 0.25, 4], ['E5', 0.25, 3], ['D#5', 0.25, 2], ['E5', 0.25, 3],
          ['B5', 0.25, 5], ['A5', 0.25, 4], ['G#5', 0.25, 3], ['A5', 0.25, 4], ['C6', 1, 5],
          ['B5', 0.5, 4], ['A5', 0.5, 3], ['G#5', 0.5, 2], ['B5', 0.5, 4], ['A5', 2, 3]
        ]),
        ...seq('L', 0, [
          [null, 4],
          ['A3', 0.5, 5], [['C4','E4'], 0.5, [3,1]], [['C4','E4'], 0.5, [3,1]], [['C4','E4'], 0.5, [3,1]],
          ['A3', 0.5, 5], [['C4','E4'], 0.5, [3,1]], [['C4','E4'], 0.5, [3,1]], [['C4','E4'], 0.5, [3,1]],
          ['A3', 0.5, 5], [['C4','E4'], 0.5, [3,1]], ['E3', 0.5, 5], [['G#3','B3'], 0.5, [3,1]],
          ['A3', 0.5, 5], [['C4','E4'], 0.5, [3,1]], [['C4','E4'], 0.5, [3,1]], [['C4','E4'], 0.5, [3,1]],
          ['A3', 0.5, 5], [['C4','E4'], 0.5, [3,1]], ['E3', 0.5, 5], [['B3','E4'], 0.5, [2,1]],
          ['B3', 0.5, 5], [['E4','G4'], 0.5, [2,1]], ['B3', 0.5, 5], [['D#4','F#4'], 0.5, [2,1]],
          ['E3', 1, 5], [null, 1],

          ['A3', 0.5, 5], [['C4','E4'], 0.5, [3,1]], [['C4','E4'], 0.5, [3,1]], [['C4','E4'], 0.5, [3,1]],
          ['A3', 0.5, 5], [['C4','E4'], 0.5, [3,1]], [['C4','E4'], 0.5, [3,1]], [['C4','E4'], 0.5, [3,1]],
          ['A3', 0.5, 5], [['C4','E4'], 0.5, [3,1]], ['E3', 0.5, 5], [['G#3','B3'], 0.5, [3,1]],
          ['A3', 0.5, 5], [['C4','E4'], 0.5, [3,1]], ['F3', 0.5, 5], [['A3','C4'], 0.5, [3,1]],
          ['E3', 1, 5], [['G#3','B3','E4'], 1, [4,2,1]], [['A3','C4','E4'], 2, [5,3,1]]
        ])
      ]
    })
  ];

  const ALL_ITEMS = [...LESSONS, ...SONGS];

  function getById(id) {
    return ALL_ITEMS.find(item => item.id === id) || null;
  }

  global.KeyFlow = global.KeyFlow || {};
  global.KeyFlow.Songs = {
    LESSONS,
    SONGS,
    ALL_ITEMS,
    getById
  };
})(typeof window !== 'undefined' ? window : globalThis);
