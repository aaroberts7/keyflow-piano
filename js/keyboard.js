/**
 * KeyFlow Piano - Interactive Visual Piano Keyboard Component
 * Multi-touch pointer + mouse glissando + QWERTY + MIDI synchronized visual keyboard.
 * Shares exact geometry coordinates with the Falling-Notes Highway canvas.
 */
(function (global) {
  'use strict';

  const {
    computeKeyboardGeometry,
    midiToNoteName,
    midiToSolfege,
    midiToPitchClass
  } = global.KeyFlow.Theory;

  class PianoKeyboard {
    constructor(container, callbacks = {}) {
      this.container = container;
      this.onNoteOn = callbacks.onNoteOn || (() => {});
      this.onNoteOff = callbacks.onNoteOff || (() => {});

      this.startMidi = 48; // C3
      this.endMidi = 84;   // C6
      this.geometry = computeKeyboardGeometry(this.startMidi, this.endMidi);

      this.labelMode = 'names'; // 'names' | 'solfege' | 'keys' | 'off'
      this.showKeyHints = true;
      this.showFingers = true;
      this.midiToKeyLabel = {};
      this.scalePitchClasses = new Set();
      this.scaleRootPc = -1;

      // Visual state maps
      this.keyEls = new Map(); // midi -> DOM element
      this.pointerToMidi = new Map(); // pointerId -> midi (for multi-touch & glissando!)
      this.activeNotes = new Map();   // midi -> { source, hand }
      this.targetGuides = new Map();  // midi -> { hand, finger, waiting }

      this._build();
      this._bindPointerEvents();
    }

    setRange(startMidi, endMidi) {
      if (this.startMidi === startMidi && this.endMidi === endMidi) return;
      this.startMidi = startMidi;
      this.endMidi = endMidi;
      this.geometry = computeKeyboardGeometry(startMidi, endMidi);
      this._build();
    }

    getGeometry() {
      return this.geometry;
    }

    setDisplayOptions(opts = {}) {
      if (opts.labelMode !== undefined) this.labelMode = opts.labelMode;
      if (opts.showKeyHints !== undefined) this.showKeyHints = opts.showKeyHints;
      if (opts.showFingers !== undefined) this.showFingers = opts.showFingers;
      if (opts.midiToKeyLabel !== undefined) this.midiToKeyLabel = opts.midiToKeyLabel;
      this._refreshLabels();
    }

    setScaleHighlight(pitchClassSet, rootPc = -1) {
      this.scalePitchClasses = pitchClassSet || new Set();
      this.scaleRootPc = rootPc;
      for (const [midi, el] of this.keyEls.entries()) {
        const pc = ((midi % 12) + 12) % 12;
        el.classList.toggle('in-scale', this.scalePitchClasses.has(pc));
        el.classList.toggle('scale-root', this.scalePitchClasses.size > 0 && pc === this.scaleRootPc);
      }
    }

    _build() {
      this.container.innerHTML = '';
      this.keyEls.clear();

      const inner = document.createElement('div');
      inner.className = 'piano-keys-stage';

      // Create white keys first, then black keys on top for clean layering
      const whites = this.geometry.keys.filter(k => !k.isBlack);
      const blacks = this.geometry.keys.filter(k => k.isBlack);

      const createKeyEl = (k) => {
        const el = document.createElement('div');
        el.className = 'piano-key ' + (k.isBlack ? 'black-key' : 'white-key');
        if (k.midi === 60) el.classList.add('middle-c');
        el.dataset.midi = String(k.midi);
        el.style.left = (k.xNorm * 100).toFixed(4) + '%';
        el.style.width = (k.wNorm * 100).toFixed(4) + '%';

        // Top LED glow bar (like Yamaha Clavinova / LUMI / Synthesia guide lights!)
        const led = document.createElement('div');
        led.className = 'key-led';
        el.appendChild(led);

        // Target finger pill (appears during Wait/Play mode)
        const fingerPill = document.createElement('div');
        fingerPill.className = 'key-finger-badge';
        el.appendChild(fingerPill);

        // Scale highlight dot
        const scaleDot = document.createElement('div');
        scaleDot.className = 'key-scale-dot';
        el.appendChild(scaleDot);

        // Labels container
        const labels = document.createElement('div');
        labels.className = 'key-labels';
        const mainLbl = document.createElement('span');
        mainLbl.className = 'key-note-label';
        const hintLbl = document.createElement('span');
        hintLbl.className = 'key-shortcut-label';
        labels.appendChild(hintLbl);
        labels.appendChild(mainLbl);
        el.appendChild(labels);

        this.keyEls.set(k.midi, el);
        inner.appendChild(el);
      };

      whites.forEach(createKeyEl);
      blacks.forEach(createKeyEl);
      this.container.appendChild(inner);
      this._refreshLabels();
      this.setScaleHighlight(this.scalePitchClasses, this.scaleRootPc);
    }

    _refreshLabels() {
      for (const [midi, el] of this.keyEls.entries()) {
        const mainLbl = el.querySelector('.key-note-label');
        const hintLbl = el.querySelector('.key-shortcut-label');
        const isBlack = el.classList.contains('black-key');
        const keyShortcut = this.midiToKeyLabel[midi] || '';

        let text = '';
        if (this.labelMode === 'names') {
          text = isBlack ? midiToPitchClass(midi) : (midi % 12 === 0 ? midiToNoteName(midi) : midiToPitchClass(midi));
        } else if (this.labelMode === 'solfege') {
          text = midiToSolfege(midi);
        } else if (this.labelMode === 'keys') {
          text = keyShortcut;
        }
        mainLbl.textContent = text;
        hintLbl.textContent = (this.showKeyHints && this.labelMode !== 'keys') ? keyShortcut : '';
      }
    }

    _getMidiFromPoint(clientX, clientY) {
      const target = document.elementFromPoint(clientX, clientY);
      if (!target) return null;
      const keyEl = target.closest('.piano-key');
      if (!keyEl || !this.container.contains(keyEl)) return null;
      return parseInt(keyEl.dataset.midi, 10);
    }

    _bindPointerEvents() {
      this.container.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        const midi = this._getMidiFromPoint(e.clientX, e.clientY);
        if (midi === null) return;
        e.preventDefault();
        try { this.container.setPointerCapture(e.pointerId); } catch (_) {}
        this.pointerToMidi.set(e.pointerId, midi);
        this.onNoteOn(midi, 0.85, 'pointer');
      });

      this.container.addEventListener('pointermove', (e) => {
        if (!this.pointerToMidi.has(e.pointerId)) return;
        const prevMidi = this.pointerToMidi.get(e.pointerId);
        const nextMidi = this._getMidiFromPoint(e.clientX, e.clientY);
        if (nextMidi !== prevMidi) {
          if (prevMidi !== null && prevMidi !== undefined) {
            this.onNoteOff(prevMidi, 'pointer');
          }
          if (nextMidi !== null) {
            this.pointerToMidi.set(e.pointerId, nextMidi);
            this.onNoteOn(nextMidi, 0.82, 'pointer');
          } else {
            this.pointerToMidi.set(e.pointerId, null);
          }
        }
      });

      const endPointer = (e) => {
        if (!this.pointerToMidi.has(e.pointerId)) return;
        const midi = this.pointerToMidi.get(e.pointerId);
        this.pointerToMidi.delete(e.pointerId);
        if (midi !== null && midi !== undefined) {
          this.onNoteOff(midi, 'pointer');
        }
      };

      this.container.addEventListener('pointerup', endPointer);
      this.container.addEventListener('pointercancel', endPointer);
    }

    setKeyActive(midi, active, hand = 'R') {
      const el = this.keyEls.get(midi);
      if (!el) return;
      if (active) {
        this.activeNotes.set(midi, hand);
        el.classList.add('active');
        el.classList.toggle('active-rh', hand === 'R');
        el.classList.toggle('active-lh', hand === 'L');
        el.classList.toggle('active-demo', hand === 'demo');
      } else {
        this.activeNotes.delete(midi);
        el.classList.remove('active', 'active-rh', 'active-lh', 'active-demo');
      }
    }

    flashKeyFeedback(midi, type) {
      const el = this.keyEls.get(midi);
      if (!el) return;
      const cls = type === 'wrong' ? 'flash-wrong' : 'flash-hit';
      el.classList.remove('flash-wrong', 'flash-hit');
      // Force tiny reflow to restart animation smoothly
      void el.offsetWidth;
      el.classList.add(cls);
      clearTimeout(el._flashTimer);
      el._flashTimer = setTimeout(() => el.classList.remove(cls), 340);
    }

    /**
     * Update upcoming / waiting guide highlights on the piano keys.
     * guides: Array of { midi, hand, finger, waiting }
     */
    setTargetGuides(guides = []) {
      const nextMap = new Map();
      for (const g of guides) {
        nextMap.set(g.midi, g);
      }

      // Remove old guides
      for (const [midi] of this.targetGuides.entries()) {
        if (!nextMap.has(midi)) {
          const el = this.keyEls.get(midi);
          if (el) {
            el.classList.remove('guide-rh', 'guide-lh', 'guide-waiting');
            const fp = el.querySelector('.key-finger-badge');
            if (fp) fp.textContent = '';
          }
        }
      }

      // Apply new guides
      for (const [midi, g] of nextMap.entries()) {
        const el = this.keyEls.get(midi);
        if (!el) continue;
        el.classList.toggle('guide-rh', g.hand === 'R');
        el.classList.toggle('guide-lh', g.hand === 'L');
        el.classList.toggle('guide-waiting', !!g.waiting);
        const fp = el.querySelector('.key-finger-badge');
        if (fp) {
          fp.textContent = (this.showFingers && g.finger) ? String(g.finger) : '';
        }
      }

      this.targetGuides = nextMap;
    }

    clearAllStates() {
      for (const el of this.keyEls.values()) {
        el.classList.remove('active', 'active-rh', 'active-lh', 'active-demo', 'guide-rh', 'guide-lh', 'guide-waiting', 'flash-wrong', 'flash-hit');
        const fp = el.querySelector('.key-finger-badge');
        if (fp) fp.textContent = '';
      }
      this.activeNotes.clear();
      this.targetGuides.clear();
    }
  }

  global.KeyFlow = global.KeyFlow || {};
  global.KeyFlow.Keyboard = { PianoKeyboard };
})(typeof window !== 'undefined' ? window : globalThis);
