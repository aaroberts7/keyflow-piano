/**
 * KeyFlow Piano - Zero-Dependency Standard MIDI File (.mid / .midi) Parser
 * Supports Format 0 & Format 1 SMF files, Running Status, Multi-Tempo Maps,
 * Time & Key Signatures, Sustain Pedal (CC 64), Drum Channel (Ch 10) filtering,
 * Smart Right/Left Hand assignment, and Leading-Silence trimming.
 */
(function (global) {
  'use strict';

  const KEY_NAMES_MAJOR_SHARP = ['C Major', 'G Major (1♯)', 'D Major (2♯)', 'A Major (3♯)', 'E Major (4♯)', 'B Major (5♯)', 'F♯ Major (6♯)', 'C♯ Major (7♯)'];
  const KEY_NAMES_MAJOR_FLAT  = ['C Major', 'F Major (1♭)', 'B♭ Major (2♭)', 'E♭ Major (3♭)', 'A♭ Major (4♭)', 'D♭ Major (5♭)', 'G♭ Major (6♭)', 'C♭ Major (7♭)'];
  const KEY_NAMES_MINOR_SHARP = ['A Minor', 'E Minor (1♯)', 'B Minor (2♯)', 'F♯ Minor (3♯)', 'C♯ Minor (4♯)', 'G♯ Minor (5♯)', 'D♯ Minor (6♯)', 'A♯ Minor (7♯)'];
  const KEY_NAMES_MINOR_FLAT  = ['A Minor', 'D Minor (1♭)', 'G Minor (2♭)', 'C Minor (3♭)', 'F Minor (4♭)', 'B♭ Minor (5♭)', 'E♭ Minor (6♭)', 'A♭ Minor (7♭)'];

  function formatKeySignature(sf, mi) {
    // sf is signed int8 (-7..+7), mi is 0 (major) or 1 (minor)
    const count = Math.min(7, Math.abs(sf));
    if (mi === 1) {
      return sf >= 0 ? KEY_NAMES_MINOR_SHARP[count] : KEY_NAMES_MINOR_FLAT[count];
    }
    return sf >= 0 ? KEY_NAMES_MAJOR_SHARP[count] : KEY_NAMES_MAJOR_FLAT[count];
  }

  class ByteReader {
    constructor(arrayBuffer) {
      this.view = new DataView(arrayBuffer);
      this.bytes = new Uint8Array(arrayBuffer);
      this.pos = 0;
      this.length = arrayBuffer.byteLength;
    }

    remaining() {
      return this.length - this.pos;
    }

    readUint8() {
      if (this.pos >= this.length) throw new Error('Unexpected end of MIDI file');
      return this.bytes[this.pos++];
    }

    readInt8() {
      if (this.pos >= this.length) throw new Error('Unexpected end of MIDI file');
      const v = this.view.getInt8(this.pos);
      this.pos += 1;
      return v;
    }

    readUint16() {
      if (this.pos + 2 > this.length) throw new Error('Unexpected end of MIDI file');
      const v = this.view.getUint16(this.pos, false);
      this.pos += 2;
      return v;
    }

    readUint32() {
      if (this.pos + 4 > this.length) throw new Error('Unexpected end of MIDI file');
      const v = this.view.getUint32(this.pos, false);
      this.pos += 4;
      return v;
    }

    readStr(len) {
      const end = Math.min(this.length, this.pos + len);
      let s = '';
      for (let i = this.pos; i < end; i++) {
        const ch = this.bytes[i];
        if (ch >= 32 && ch <= 126) s += String.fromCharCode(ch);
      }
      this.pos = end;
      return s;
    }

    readVLQ() {
      let value = 0;
      for (let i = 0; i < 4; i++) {
        if (this.pos >= this.length) break;
        const b = this.bytes[this.pos++];
        value = (value << 7) | (b & 0x7f);
        if ((b & 0x80) === 0) break;
      }
      return value;
    }

    skip(len) {
      this.pos = Math.min(this.length, this.pos + len);
    }
  }

  /**
   * Convert tick -> wall-clock seconds using a sorted tempo map [{ tick, usPerQuarter }]
   */
  function buildTickToSeconds(tempoEvents, ppq) {
    const map = [{ tick: 0, usPerQuarter: 500000, secAtTick: 0 }]; // Default 120 BPM
    const sorted = [...tempoEvents].sort((a, b) => a.tick - b.tick);

    for (const ev of sorted) {
      const prev = map[map.length - 1];
      if (ev.tick === prev.tick) {
        prev.usPerQuarter = ev.usPerQuarter;
      } else {
        const dtTicks = ev.tick - prev.tick;
        const sec = prev.secAtTick + (dtTicks / ppq) * (prev.usPerQuarter / 1e6);
        map.push({ tick: ev.tick, usPerQuarter: ev.usPerQuarter, secAtTick: sec });
      }
    }

    return {
      map,
      toSec(tick) {
        let seg = map[0];
        for (let i = 1; i < map.length; i++) {
          if (map[i].tick <= tick) seg = map[i];
          else break;
        }
        return seg.secAtTick + ((tick - seg.tick) / ppq) * (seg.usPerQuarter / 1e6);
      }
    };
  }

  /**
   * Parse an ArrayBuffer / Uint8Array containing a Standard MIDI File (.mid / .midi)
   * into a full KeyFlow Song object ready for HighwayEngine, GrandStaff, and Storage!
   */
  function parseMidiBuffer(inputBuffer, fileName = 'Imported MIDI') {
    const arrayBuffer = inputBuffer instanceof ArrayBuffer
      ? inputBuffer
      : inputBuffer.buffer.slice(inputBuffer.byteOffset, inputBuffer.byteOffset + inputBuffer.byteLength);

    const reader = new ByteReader(arrayBuffer);

    // 1. Validate Header Chunk ("MThd")
    if (reader.length < 14) {
      throw new Error('File is too small to be a valid MIDI file.');
    }
    const headerId = reader.readStr(4);
    if (headerId !== 'MThd') {
      throw new Error('Not a valid Standard MIDI file (missing MThd header).');
    }
    const headerLen = reader.readUint32();
    const format = reader.readUint16();
    const numTracks = reader.readUint16();
    const division = reader.readUint16();
    if (headerLen > 6) reader.skip(headerLen - 6);

    if (division & 0x8000) {
      throw new Error('SMPTE timecode MIDI files are not supported; please use a standard tempo-based MIDI file.');
    }
    const ppq = Math.max(24, division);

    const tempoEvents = [];
    let timeSig = [4, 4];
    let keySignature = 'C Major';
    let preferFlats = false;
    let detectedTitle = '';
    const parsedTracks = [];

    // 2. Parse Track Chunks ("MTrk")
    for (let tIdx = 0; tIdx < numTracks && reader.remaining() >= 8; tIdx++) {
      const chunkId = reader.readStr(4);
      const chunkLen = reader.readUint32();
      const trackEnd = Math.min(reader.length, reader.pos + chunkLen);

      if (chunkId !== 'MTrk') {
        reader.pos = trackEnd;
        continue;
      }

      let tick = 0;
      let runningStatus = 0;
      let trackName = '';
      const activeNotes = new Map(); // `${ch}:${midi}` -> { midi, ch, startTick, velocity, releasedWhileSustain }
      const sustainByCh = new Map(); // ch -> boolean
      const trackNotes = [];

      const closeNote = (key, endTick) => {
        const open = activeNotes.get(key);
        if (!open) return;
        activeNotes.delete(key);
        const durTicks = Math.max(1, endTick - open.startTick);
        trackNotes.push({
          midi: open.midi,
          channel: open.ch,
          startTick: open.startTick,
          endTick: open.startTick + durTicks,
          velocity: open.velocity
        });
      };

      while (reader.pos < trackEnd) {
        const delta = reader.readVLQ();
        tick += delta;
        if (reader.pos >= trackEnd) break;

        let status = reader.bytes[reader.pos];
        if (status & 0x80) {
          reader.pos++;
          if (status < 0xf0) runningStatus = status;
        } else {
          if (!runningStatus) break;
          status = runningStatus;
        }

        if (status === 0xff) {
          // Meta Event
          if (reader.pos >= trackEnd) break;
          const metaType = reader.readUint8();
          const metaLen = reader.readVLQ();
          const metaEnd = Math.min(trackEnd, reader.pos + metaLen);

          if (metaType === 0x03) {
            const name = reader.readStr(metaEnd - reader.pos).trim();
            if (name) {
              trackName = name;
              if (!detectedTitle && tIdx === 0) detectedTitle = name;
            }
          } else if (metaType === 0x51 && metaLen >= 3) {
            const b1 = reader.readUint8();
            const b2 = reader.readUint8();
            const b3 = reader.readUint8();
            const usPerQuarter = (b1 << 16) | (b2 << 8) | b3;
            if (usPerQuarter > 0) tempoEvents.push({ tick, usPerQuarter });
          } else if (metaType === 0x58 && metaLen >= 2) {
            const nn = reader.readUint8();
            const dd = reader.readUint8();
            if (nn >= 1 && nn <= 16 && dd <= 5) {
              timeSig = [nn, Math.pow(2, dd)];
            }
          } else if (metaType === 0x59 && metaLen >= 2) {
            const sf = reader.readInt8();
            const mi = reader.readUint8();
            keySignature = formatKeySignature(sf, mi);
            preferFlats = sf < 0;
          } else if (metaType === 0x2f) {
            reader.pos = trackEnd;
            break;
          }
          reader.pos = metaEnd;
        } else if (status === 0xf0 || status === 0xf7) {
          // SysEx
          const sysLen = reader.readVLQ();
          reader.skip(sysLen);
        } else {
          // Channel Voice Message
          const type = status & 0xf0;
          const ch = status & 0x0f;

          if (type === 0x90) {
            const midi = reader.readUint8();
            const vel = reader.readUint8();
            if (ch !== 9 && midi >= 21 && midi <= 108) {
              const key = `${ch}:${midi}`;
              if (vel > 0) {
                if (activeNotes.has(key)) closeNote(key, tick);
                activeNotes.set(key, {
                  midi,
                  ch,
                  startTick: tick,
                  velocity: Math.max(0.25, Math.min(1.0, vel / 127)),
                  releasedWhileSustain: false
                });
              } else {
                // Note On with velocity 0 === Note Off
                if (sustainByCh.get(ch)) {
                  const open = activeNotes.get(key);
                  if (open) open.releasedWhileSustain = true;
                } else {
                  closeNote(key, tick);
                }
              }
            }
          } else if (type === 0x80) {
            const midi = reader.readUint8();
            reader.readUint8(); // release velocity
            if (ch !== 9) {
              const key = `${ch}:${midi}`;
              if (sustainByCh.get(ch)) {
                const open = activeNotes.get(key);
                if (open) open.releasedWhileSustain = true;
              } else {
                closeNote(key, tick);
              }
            }
          } else if (type === 0xb0) {
            const cc = reader.readUint8();
            const val = reader.readUint8();
            if (cc === 64 && ch !== 9) {
              const pedOn = val >= 64;
              const wasOn = !!sustainByCh.get(ch);
              sustainByCh.set(ch, pedOn);
              if (wasOn && !pedOn) {
                // Release any notes held solely by sustain pedal
                for (const [k, open] of Array.from(activeNotes.entries())) {
                  if (open.ch === ch && open.releasedWhileSustain) {
                    closeNote(k, tick);
                  }
                }
              }
            }
          } else if (type === 0xa0 || type === 0xe0) {
            reader.skip(2);
          } else if (type === 0xc0 || type === 0xd0) {
            reader.skip(1);
          } else {
            break;
          }
        }
      }

      // Close any unclosed notes cleanly at track end
      for (const k of Array.from(activeNotes.keys())) {
        closeNote(k, tick + Math.round(ppq * 0.5));
      }

      if (trackNotes.length > 0) {
        const avgMidi = trackNotes.reduce((s, n) => s + n.midi, 0) / trackNotes.length;
        parsedTracks.push({ trackIndex: tIdx, name: trackName, avgMidi, notes: trackNotes });
      }
      reader.pos = trackEnd;
    }

    if (parsedTracks.length === 0) {
      throw new Error('No playable melodic piano notes were found in this MIDI file.');
    }

    // 3. Determine Primary BPM & Build Accurate Time Mapping
    const tickClock = buildTickToSeconds(tempoEvents, ppq);
    const firstTempoUs = tempoEvents.length > 0 ? tempoEvents[0].usPerQuarter : 500000;
    const primaryBpm = Math.max(40, Math.min(220, Math.round(60000000 / firstTempoUs)));

    // 4. Smart Right / Left Hand Assignment
    let trackHands = new Map();
    if (parsedTracks.length === 2) {
      const n0 = parsedTracks[0].name.toLowerCase();
      const n1 = parsedTracks[1].name.toLowerCase();
      const t0IsLeft = /\b(left|lh|bass)\b/.test(n0);
      const t1IsLeft = /\b(left|lh|bass)\b/.test(n1);
      const t0IsRight = /\b(right|rh|treble|melody)\b/.test(n0);
      const t1IsRight = /\b(right|rh|treble|melody)\b/.test(n1);

      if ((t0IsRight && !t1IsRight) || (t1IsLeft && !t0IsLeft)) {
        trackHands.set(0, 'R');
        trackHands.set(1, 'L');
      } else if ((t1IsRight && !t0IsRight) || (t0IsLeft && !t1IsLeft)) {
        trackHands.set(0, 'L');
        trackHands.set(1, 'R');
      } else if (parsedTracks[0].avgMidi >= parsedTracks[1].avgMidi) {
        trackHands.set(0, 'R');
        trackHands.set(1, 'L');
      } else {
        trackHands.set(0, 'L');
        trackHands.set(1, 'R');
      }
    }

    // Flatten notes into normalized beat units (respecting any mid-song tempo changes!)
    const rawNotes = [];
    parsedTracks.forEach((tr, idx) => {
      const forcedHand = trackHands.get(idx) || null;
      for (const n of tr.notes) {
        const startSec = tickClock.toSec(n.startTick);
        const endSec = tickClock.toSec(n.endTick);
        const startBeat = (startSec * primaryBpm) / 60;
        // Cap excessively sustained single notes at 8 beats for clean falling-bar visuals
        const durationBeats = Math.max(0.12, Math.min(8, ((endSec - startSec) * primaryBpm) / 60));
        const hand = forcedHand || (n.midi >= 60 ? 'R' : 'L');
        rawNotes.push({
          midi: n.midi,
          startBeat,
          durationBeats,
          hand,
          finger: null,
          velocity: n.velocity
        });
      }
    });

    rawNotes.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

    // 5. Trim Leading Silence & Deduplicate Simultaneous Identical Pitches
    const firstBeat = rawNotes[0].startBeat;
    const deduped = [];
    let minMidi = 127;
    let maxMidi = 0;

    for (const n of rawNotes) {
      const shiftedStart = Math.max(0, Number((n.startBeat - firstBeat).toFixed(3)));
      const cleanDur = Number(n.durationBeats.toFixed(3));
      // Avoid exact duplicate overlapping pitch from merged tracks
      const prev = deduped[deduped.length - 1];
      if (prev && prev.midi === n.midi && Math.abs(prev.startBeat - shiftedStart) < 0.04) {
        continue;
      }
      if (n.midi < minMidi) minMidi = n.midi;
      if (n.midi > maxMidi) maxMidi = n.midi;
      deduped.push({
        id: deduped.length,
        midi: n.midi,
        startBeat: shiftedStart,
        durationBeats: cleanDur,
        hand: n.hand,
        finger: null,
        velocity: Number(n.velocity.toFixed(2))
      });
    }

    const rawEndBeat = deduped.reduce((m, n) => Math.max(m, n.startBeat + n.durationBeats), 4);
    const beatsPerBar = timeSig[0] || 4;
    const totalBeats = Math.ceil(rawEndBeat / beatsPerBar) * beatsPerBar;
    const durationSec = (totalBeats / primaryBpm) * 60;

    // 6. Auto Difficulty Estimation (1..4) from notes-per-second
    const nps = deduped.length / Math.max(1, durationSec);
    let difficulty = 2;
    if (nps < 2.2) difficulty = 1;
    else if (nps < 4.5) difficulty = 2;
    else if (nps < 7.5) difficulty = 3;
    else difficulty = 4;

    const cleanFileTitle = String(fileName)
      .replace(/\.(mid|midi)$/i, '')
      .replace(/[_-]+/g, ' ')
      .trim() || 'Imported MIDI';

    const title = cleanFileTitle.length >= 2 ? cleanFileTitle : (detectedTitle || 'Imported MIDI');
    const hasLeft = deduped.some(n => n.hand === 'L');
    const hasRight = deduped.some(n => n.hand === 'R');

    return {
      id: 'midi-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      isCustomMidi: true,
      isLesson: false,
      title,
      artist: 'Custom MIDI Import',
      category: 'My MIDI Uploads',
      difficulty,
      bpm: primaryBpm,
      timeSig,
      keySignature,
      preferFlats,
      defaultHand: hasLeft && hasRight ? 'both' : (hasRight ? 'right' : 'left'),
      tip: `Imported MIDI (${deduped.length} notes · ${parsedTracks.length} track${parsedTracks.length === 1 ? '' : 's'}). Use Speed & A-B Loop to master tricky sections!`,
      minMidi,
      maxMidi,
      notes: deduped,
      totalBeats,
      durationSec,
      hasLeft,
      hasRight
    };
  }

  /**
   * Compact serialization for localStorage persistence of uploaded MIDI songs.
   */
  function serializeCustomSong(song) {
    return {
      id: song.id,
      title: song.title,
      artist: song.artist,
      difficulty: song.difficulty,
      bpm: song.bpm,
      timeSig: song.timeSig,
      keySignature: song.keySignature,
      preferFlats: song.preferFlats,
      defaultHand: song.defaultHand,
      tip: song.tip,
      minMidi: song.minMidi,
      maxMidi: song.maxMidi,
      totalBeats: song.totalBeats,
      durationSec: song.durationSec,
      hasLeft: song.hasLeft,
      hasRight: song.hasRight,
      // Store compact tuples: [midi, startBeat, durationBeats, handCode(1=R,0=L), velocity]
      n: song.notes.map(x => [x.midi, x.startBeat, x.durationBeats, x.hand === 'R' ? 1 : 0, x.velocity])
    };
  }

  function deserializeCustomSong(raw) {
    if (!raw || !Array.isArray(raw.n)) return null;
    return {
      ...raw,
      isCustomMidi: true,
      isLesson: false,
      category: 'My MIDI Uploads',
      notes: raw.n.map((t, idx) => ({
        id: idx,
        midi: t[0],
        startBeat: t[1],
        durationBeats: t[2],
        hand: t[3] === 1 ? 'R' : 'L',
        finger: null,
        velocity: t[4] || 0.8
      }))
    };
  }

  global.KeyFlow = global.KeyFlow || {};
  global.KeyFlow.MidiParser = {
    parseMidiBuffer,
    serializeCustomSong,
    deserializeCustomSong,
    formatKeySignature
  };
})(typeof window !== 'undefined' ? window : globalThis);
