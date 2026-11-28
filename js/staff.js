/**
 * KeyFlow Piano - Real-Time Grand Staff (Treble & Bass Clef) Canvas Renderer
 * Renders conservatory-accurate sheet music for:
 *  1. Scrolling song notation synced to the falling-notes highway
 *  2. Live Free-Play chord/note staff visualization
 *  3. Sight-Reading Sprint flashcards (Treble, Bass, or Grand Staff)
 */
(function (global) {
  'use strict';

  const { midiToStaffPosition, midiToNoteName } = global.KeyFlow.Theory;

  class GrandStaffRenderer {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.mode = options.mode || 'scrolling'; // 'scrolling' | 'static'
      this.compact = !!options.compact;
      this.preferFlats = false;
      this.resize();
    }

    resize() {
      if (!this.canvas) return;
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      const rect = this.canvas.getBoundingClientRect();
      const w = Math.max(240, Math.floor(rect.width || this.canvas.width || 600));
      const h = Math.max(92, Math.floor(rect.height || this.canvas.height || 130));
      if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
        this.canvas.width = Math.floor(w * dpr);
        this.canvas.height = Math.floor(h * dpr);
      }
      this.width = w;
      this.height = h;
      this.dpr = dpr;
    }

    _getThemeColors() {
      const style = global.getComputedStyle(document.documentElement);
      const isLight = document.documentElement.getAttribute('data-theme') === 'ivory';
      return {
        bg: isLight ? 'rgba(255, 252, 245, 0.92)' : 'rgba(13, 18, 32, 0.88)',
        line: isLight ? 'rgba(30, 41, 59, 0.28)' : 'rgba(148, 163, 184, 0.28)',
        clef: isLight ? 'rgba(30, 41, 59, 0.85)' : 'rgba(226, 232, 240, 0.88)',
        barline: isLight ? 'rgba(30, 41, 59, 0.16)' : 'rgba(148, 163, 184, 0.18)',
        playhead: style.getPropertyValue('--accent-gold').trim() || '#fbbf24',
        rh: style.getPropertyValue('--rh-color').trim() || '#38bdf8',
        lh: style.getPropertyValue('--lh-color').trim() || '#f472b6',
        active: '#34d399',
        text: isLight ? '#1e293b' : '#e2e8f0'
      };
    }

    _getLayout(showBass = true, showTreble = true) {
      const h = this.height;
      const lineGap = showBass && showTreble
        ? Math.max(6.5, Math.min(10.5, h / 14.5))
        : Math.max(9.5, Math.min(14, h / 10));
      const halfStep = lineGap / 2;

      let trebleBottomY, bassTopY;
      if (showBass && showTreble) {
        const centerY = h / 2;
        const staffGap = lineGap * 2.35;
        trebleBottomY = centerY - staffGap / 2; // E4 line (step = 2)
        bassTopY = centerY + staffGap / 2;      // A3 line (step = -2)
      } else if (showTreble) {
        trebleBottomY = h / 2 + lineGap * 2;
        bassTopY = h + 100;
      } else {
        trebleBottomY = -100;
        bassTopY = h / 2 - lineGap * 2;
      }

      return { lineGap, halfStep, trebleBottomY, bassTopY };
    }

    _stepToY(stepFromC4, clef, layout) {
      if (clef === 'treble') {
        // E4 is step 2 -> trebleBottomY
        return layout.trebleBottomY - (stepFromC4 - 2) * layout.halfStep;
      } else {
        // A3 is step -2 -> bassTopY
        return layout.bassTopY - (stepFromC4 - (-2)) * layout.halfStep;
      }
    }

    _drawStaves(ctx, colors, layout, opts = {}) {
      const showTreble = opts.showTreble !== false;
      const showBass = opts.showBass !== false;
      const leftPad = opts.leftPad || 18;
      const rightPad = this.width - 14;

      ctx.strokeStyle = colors.line;
      ctx.lineWidth = 1;

      if (showTreble) {
        for (let i = 0; i < 5; i++) {
          const y = Math.round(layout.trebleBottomY - i * layout.lineGap) + 0.5;
          ctx.beginPath();
          ctx.moveTo(leftPad, y);
          ctx.lineTo(rightPad, y);
          ctx.stroke();
        }
      }

      if (showBass) {
        for (let i = 0; i < 5; i++) {
          const y = Math.round(layout.bassTopY + i * layout.lineGap) + 0.5;
          ctx.beginPath();
          ctx.moveTo(leftPad, y);
          ctx.lineTo(rightPad, y);
          ctx.stroke();
        }
      }

      // Grand staff vertical brace bar on left
      if (showTreble && showBass) {
        ctx.strokeStyle = colors.clef;
        ctx.lineWidth = 2;
        const topY = layout.trebleBottomY - 4 * layout.lineGap;
        const botY = layout.bassTopY + 4 * layout.lineGap;
        ctx.beginPath();
        ctx.moveTo(leftPad, topY);
        ctx.lineTo(leftPad, botY);
        ctx.stroke();
      }

      // Crisp Clef symbols (drawn stylistically so they look sharp on Windows/Mac/Linux)
      ctx.fillStyle = colors.clef;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      if (showTreble) {
        const gLineY = layout.trebleBottomY - layout.lineGap;
        this._drawTrebleClef(ctx, leftPad + 14, gLineY, layout.lineGap, colors.clef);
      }
      if (showBass) {
        const fLineY = layout.bassTopY + layout.lineGap;
        this._drawBassClef(ctx, leftPad + 12, fLineY, layout.lineGap, colors.clef);
      }
    }

    _drawTrebleClef(ctx, cx, gLineY, lg, color) {
      // Elegant stylized vector G-clef centered on the G4 line
      ctx.save();
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = Math.max(1.4, lg * 0.2);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Spiral around G line
      ctx.beginPath();
      ctx.arc(cx, gLineY, lg * 0.55, 0.2, Math.PI * 1.65);
      ctx.bezierCurveTo(cx - lg * 0.9, gLineY - lg * 1.2, cx + lg * 0.9, gLineY - lg * 2.4, cx + lg * 0.25, gLineY - lg * 3.4);
      ctx.bezierCurveTo(cx - lg * 0.35, gLineY - lg * 3.8, cx - lg * 0.55, gLineY - lg * 2.5, cx - lg * 0.1, gLineY - lg * 0.8);
      ctx.lineTo(cx + lg * 0.05, gLineY + lg * 1.9);
      ctx.arc(cx - lg * 0.28, gLineY + lg * 1.9, lg * 0.32, 0, Math.PI * 1.15);
      ctx.stroke();

      // Tiny finial dot at bottom
      ctx.beginPath();
      ctx.arc(cx - lg * 0.52, gLineY + lg * 2.0, lg * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawBassClef(ctx, cx, fLineY, lg, color) {
      // Clean vector F-clef centered on the F3 line with two dots straddling it
      ctx.save();
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = Math.max(1.6, lg * 0.24);
      ctx.lineCap = 'round';

      ctx.beginPath();
      ctx.arc(cx + lg * 0.1, fLineY, lg * 0.26, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx + lg * 0.05, fLineY);
      ctx.bezierCurveTo(cx - lg * 0.1, fLineY - lg * 1.15, cx + lg * 1.35, fLineY - lg * 1.1, cx + lg * 1.25, fLineY + lg * 0.15);
      ctx.bezierCurveTo(cx + lg * 1.18, fLineY + lg * 1.3, cx + lg * 0.3, fLineY + lg * 2.1, cx - lg * 0.25, fLineY + lg * 2.4);
      ctx.stroke();

      // Two F-line dots
      const dotX = cx + lg * 1.75;
      const dotR = Math.max(1.3, lg * 0.18);
      ctx.beginPath();
      ctx.arc(dotX, fLineY - lg * 0.45, dotR, 0, Math.PI * 2);
      ctx.arc(dotX, fLineY + lg * 0.45, dotR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawNote(ctx, x, midi, clef, layout, color, opts = {}) {
      const pos = midiToStaffPosition(midi, this.preferFlats);
      const y = this._stepToY(pos.stepFromC4, clef, layout);
      const rx = layout.lineGap * 0.62;
      const ry = layout.lineGap * 0.46;
      const isHollow = opts.durationBeats && opts.durationBeats >= 1.75;
      const isWhole = opts.durationBeats && opts.durationBeats >= 3.4;

      ctx.save();
      // Draw ledger lines if outside the 5 staff lines
      const minLineStep = clef === 'treble' ? 2 : -10;
      const maxLineStep = clef === 'treble' ? 10 : -2;
      ctx.strokeStyle = opts.ledgerColor || 'rgba(148, 163, 184, 0.65)';
      ctx.lineWidth = 1.2;

      if (pos.stepFromC4 < minLineStep) {
        for (let s = minLineStep - 2; s >= pos.stepFromC4; s -= 2) {
          const ly = this._stepToY(s, clef, layout);
          ctx.beginPath();
          ctx.moveTo(x - rx * 1.55, ly);
          ctx.lineTo(x + rx * 1.55, ly);
          ctx.stroke();
        }
      } else if (pos.stepFromC4 > maxLineStep) {
        for (let s = maxLineStep + 2; s <= pos.stepFromC4; s += 2) {
          const ly = this._stepToY(s, clef, layout);
          ctx.beginPath();
          ctx.moveTo(x - rx * 1.55, ly);
          ctx.lineTo(x + rx * 1.55, ly);
          ctx.stroke();
        }
      }

      // Glow when active / highlighted
      if (opts.glow) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 12;
      }

      // Accidental (# or b)
      if (pos.accidental) {
        ctx.fillStyle = color;
        ctx.font = `700 ${Math.round(layout.lineGap * 1.55)}px "Segoe UI", system-ui, sans-serif`;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(pos.accidental === '#' ? '♯' : '♭', x - rx - 3, y + 1);
      }

      // Notehead (tilted musical ellipse)
      ctx.translate(x, y);
      ctx.rotate(-0.32);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      if (isHollow) {
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.8, layout.lineGap * 0.22);
        ctx.stroke();
      } else {
        ctx.fillStyle = color;
        ctx.fill();
      }
      ctx.restore();

      // Stem (for notes shorter than a whole note)
      if (!isWhole && opts.showStem !== false) {
        const midStep = clef === 'treble' ? 6 : -6;
        const stemUp = pos.stepFromC4 < midStep;
        const stemLen = layout.lineGap * 2.9;
        const sx = stemUp ? x + rx * 0.85 : x - rx * 0.85;
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.4, layout.lineGap * 0.16);
        ctx.beginPath();
        ctx.moveTo(sx, y);
        ctx.lineTo(sx, stemUp ? y - stemLen : y + stemLen);
        ctx.stroke();

        // Flag for 8th notes
        if (opts.durationBeats && opts.durationBeats <= 0.6) {
          const tipY = stemUp ? y - stemLen : y + stemLen;
          ctx.beginPath();
          ctx.moveTo(sx, tipY);
          if (stemUp) {
            ctx.quadraticCurveTo(sx + rx * 1.4, tipY + layout.lineGap * 0.6, sx + rx * 1.1, tipY + layout.lineGap * 1.5);
          } else {
            ctx.quadraticCurveTo(sx + rx * 1.4, tipY - layout.lineGap * 0.6, sx + rx * 1.1, tipY - layout.lineGap * 1.5);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // Optional tiny note name tag
      if (opts.showName) {
        ctx.save();
        ctx.fillStyle = color;
        ctx.font = `700 ${Math.max(10, Math.round(layout.lineGap * 1.05))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(midiToNoteName(midi, this.preferFlats), x, y - layout.lineGap * 1.6);
        ctx.restore();
      }
    }

    /**
     * Render scrolling Grand Staff synchronized with the falling-notes highway.
     */
    renderScrolling(song, currentBeat, handMode, activeUserMidis) {
      this.resize();
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.clearRect(0, 0, this.width, this.height);

      const colors = this._getThemeColors();
      const layout = this._getLayout(true, true);

      // Background strip
      ctx.fillStyle = colors.bg;
      ctx.fillRect(0, 0, this.width, this.height);

      this.preferFlats = !!(song && song.preferFlats);
      this._drawStaves(ctx, colors, layout, { leftPad: 16 });

      const playheadX = Math.max(82, Math.min(130, this.width * 0.16));
      const pixelsPerBeat = Math.max(44, Math.min(72, (this.width - playheadX - 24) / 9.5));

      // Subtle glowing playhead line
      const topY = layout.trebleBottomY - 4.4 * layout.lineGap;
      const botY = layout.bassTopY + 4.4 * layout.lineGap;
      ctx.strokeStyle = colors.playhead;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(playheadX, topY);
      ctx.lineTo(playheadX, botY);
      ctx.stroke();
      ctx.globalAlpha = 1;

      if (song) {
        const beatsPerBar = (song.timeSig && song.timeSig[0]) || 4;
        const minBeat = currentBeat - (playheadX - 58) / pixelsPerBeat;
        const maxBeat = currentBeat + (this.width - playheadX + 20) / pixelsPerBeat;

        // Measure barlines
        ctx.strokeStyle = colors.barline;
        ctx.lineWidth = 1;
        const firstBar = Math.max(0, Math.floor(minBeat / beatsPerBar));
        const lastBar = Math.ceil(maxBeat / beatsPerBar);
        for (let b = firstBar; b <= lastBar; b++) {
          const bx = playheadX + (b * beatsPerBar - currentBeat) * pixelsPerBeat;
          if (bx < 56 || bx > this.width - 14) continue;
          ctx.beginPath();
          ctx.moveTo(bx, layout.trebleBottomY - 4 * layout.lineGap);
          ctx.lineTo(bx, layout.bassTopY + 4 * layout.lineGap);
          ctx.stroke();
        }

        // Clip note rendering to right of clef
        ctx.save();
        ctx.beginPath();
        ctx.rect(54, 0, this.width - 66, this.height);
        ctx.clip();

        for (const n of song.notes) {
          if (n.startBeat < minBeat - 0.5 || n.startBeat > maxBeat + 0.5) continue;
          const x = playheadX + (n.startBeat - currentBeat) * pixelsPerBeat;
          const clef = n.hand === 'L' ? 'bass' : (n.midi >= 60 ? 'treble' : 'bass');
          const isPlayable = handMode === 'both' || (handMode === 'right' && n.hand === 'R') || (handMode === 'left' && n.hand === 'L');
          const isNearNow = Math.abs(n.startBeat - currentBeat) < 0.25;
          const isHit = n._hit;

          ctx.globalAlpha = isPlayable ? (isHit ? 0.35 : 1.0) : 0.28;
          const col = isNearNow && isPlayable && !isHit
            ? colors.playhead
            : (n.hand === 'R' ? colors.rh : colors.lh);

          this._drawNote(ctx, x, n.midi, clef, layout, col, {
            durationBeats: n.durationBeats,
            glow: isNearNow && isPlayable && !isHit,
            ledgerColor: colors.line
          });
        }
        ctx.restore();
      }

      // Also show live notes user is pressing right at the playhead
      if (activeUserMidis && activeUserMidis.size > 0) {
        activeUserMidis.forEach(midi => {
          const clef = midi >= 60 ? 'treble' : 'bass';
          this._drawNote(ctx, playheadX, midi, clef, layout, colors.active, {
            glow: true,
            showStem: false,
            ledgerColor: colors.line
          });
        });
      }

      ctx.restore();
    }

    /**
     * Render static note(s) on Treble, Bass, or Grand Staff (used in Sight-Reading & Free Play!).
     */
    renderStatic(midis, options = {}) {
      this.resize();
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.clearRect(0, 0, this.width, this.height);

      const colors = this._getThemeColors();
      const clefMode = options.clef || 'grand'; // 'treble' | 'bass' | 'grand'
      const showTreble = clefMode === 'treble' || clefMode === 'grand';
      const showBass = clefMode === 'bass' || clefMode === 'grand';
      const layout = this._getLayout(showBass, showTreble);

      ctx.fillStyle = colors.bg;
      ctx.fillRect(0, 0, this.width, this.height);

      this.preferFlats = !!options.preferFlats;
      this._drawStaves(ctx, colors, layout, { showTreble, showBass, leftPad: 24 });

      const list = Array.from(midis || []).sort((a, b) => a - b);
      const centerX = Math.max(110, this.width * 0.54);

      // Avoid notehead collision on seconds (adjacent diatonic steps offset slightly right)
      let prevStep = null;
      let prevClef = null;
      for (const midi of list) {
        const clef = clefMode === 'grand' ? (midi >= 60 ? 'treble' : 'bass') : clefMode;
        const pos = midiToStaffPosition(midi, this.preferFlats);
        let xOffset = 0;
        if (prevClef === clef && prevStep !== null && Math.abs(pos.stepFromC4 - prevStep) <= 1) {
          xOffset = layout.lineGap * 1.15;
        }
        prevStep = pos.stepFromC4;
        prevClef = clef;

        const color = options.color || (clef === 'treble' ? colors.rh : colors.lh);
        this._drawNote(ctx, centerX + xOffset, midi, clef, layout, color, {
          glow: options.glow !== false,
          showName: !!options.showNames,
          durationBeats: 1,
          ledgerColor: colors.line
        });
      }

      // Optional empty prompt text
      if (list.length === 0 && options.emptyText) {
        ctx.fillStyle = colors.text;
        ctx.globalAlpha = 0.45;
        ctx.font = '500 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(options.emptyText, centerX, this.height / 2);
      }

      ctx.restore();
    }
  }

  global.KeyFlow = global.KeyFlow || {};
  global.KeyFlow.Staff = { GrandStaffRenderer };
})(typeof window !== 'undefined' ? window : globalThis);
