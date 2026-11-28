/**
 * KeyFlow Piano - Web MIDI API Controller
 * Supports hot-plug USB/Bluetooth MIDI keyboards, velocity sensitivity, and sustain pedal (CC 64).
 */
(function (global) {
  'use strict';

  class MidiController {
    constructor(callbacks = {}) {
      this.onNoteOn = callbacks.onNoteOn || (() => {});
      this.onNoteOff = callbacks.onNoteOff || (() => {});
      this.onSustain = callbacks.onSustain || (() => {});
      this.onStatusChange = callbacks.onStatusChange || (() => {});

      this.midiAccess = null;
      this.connectedDevices = [];
      this.supported = !!(global.navigator && typeof global.navigator.requestMIDIAccess === 'function');
    }

    async init() {
      if (!this.supported) {
        this.onStatusChange({ status: 'unsupported', devices: [] });
        return false;
      }
      try {
        this.midiAccess = await global.navigator.requestMIDIAccess({ sysex: false });
        this._bindInputs();
        this.midiAccess.onstatechange = () => this._bindInputs();
        return true;
      } catch (err) {
        this.onStatusChange({
          status: 'unavailable',
          devices: [],
          reason: err && err.message ? err.message : 'Permission denied'
        });
        return false;
      }
    }

    _bindInputs() {
      if (!this.midiAccess) return;
      const devices = [];
      for (const input of this.midiAccess.inputs.values()) {
        if (input.state === 'connected') {
          devices.push(input.name || 'MIDI Keyboard');
          input.onmidimessage = (e) => this._handleMessage(e);
        }
      }
      this.connectedDevices = devices;
      this.onStatusChange({
        status: devices.length > 0 ? 'connected' : 'ready',
        devices
      });
    }

    _handleMessage(event) {
      const data = event.data;
      if (!data || data.length < 2) return;
      const status = data[0] & 0xf0;
      const d1 = data[1];
      const d2 = data.length > 2 ? data[2] : 0;

      if (status === 0x90 && d2 > 0) {
        // Note On
        const velocity = Math.max(0.1, d2 / 127);
        this.onNoteOn(d1, velocity, 'midi');
      } else if (status === 0x80 || (status === 0x90 && d2 === 0)) {
        // Note Off
        this.onNoteOff(d1, 'midi');
      } else if (status === 0xb0 && d1 === 64) {
        // Sustain pedal (CC 64)
        this.onSustain(d2 >= 64);
      }
    }
  }

  global.KeyFlow = global.KeyFlow || {};
  global.KeyFlow.Midi = { MidiController };
})(typeof window !== 'undefined' ? window : globalThis);
