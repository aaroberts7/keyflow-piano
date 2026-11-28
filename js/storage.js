/**
 * KeyFlow Piano - Multi-User Profiles, Persistence, XP/Ranks, Daily Streak,
 * Song Medals, Achievements & Granular Stats Reset
 */
(function (global) {
  'use strict';

  const LEGACY_STORAGE_KEY = 'keyflow_piano_state_v1';
  const USERS_STORAGE_KEY = 'keyflow_piano_users_v2';
  const CUSTOM_MIDIS_KEY = 'keyflow_custom_midis_v1';

  const AVATARS = ['🎹', '🎵', '🦊', '🐱', '🦉', '🦁', '🚀', '🌟', '👑', '🎧', '🎸', '🎻'];
  const PROFILE_COLORS = ['#38bdf8', '#f472b6', '#34d399', '#fbbf24', '#a78bfa', '#fb923c'];

  const RANKS = [
    { level: 1, title: 'Novice Listener',    xp: 0,     badge: '🎵' },
    { level: 2, title: 'Key Explorer',       xp: 250,   badge: '🎹' },
    { level: 3, title: 'Rhythm Apprentice',  xp: 700,   badge: '✨' },
    { level: 4, title: 'Melodist',           xp: 1500,  badge: '🎶' },
    { level: 5, title: 'Chord Weaver',       xp: 2800,  badge: '🔥' },
    { level: 6, title: 'Studio Performer',   xp: 4600,  badge: '🌟' },
    { level: 7, title: 'Concert Pianist',    xp: 7200,  badge: '🏆' },
    { level: 8, title: 'Grand Virtuoso',     xp: 11000, badge: '👑' },
    { level: 9, title: 'Living Maestro',     xp: 16500, badge: '💎' }
  ];

  const ACHIEVEMENTS = [
    { id: 'first_note',       title: 'First Resonance',        desc: 'Play your very first note on the piano.',       icon: '🎹', xp: 25 },
    { id: 'first_song',       title: 'Curtain Call',           desc: 'Complete any lesson or song.',                  icon: '🌟', xp: 100 },
    { id: 'three_stars',      title: 'Standing Ovation',       desc: 'Earn 3 stars on any song or lesson.',           icon: '🏆', xp: 150 },
    { id: 'combo_30',         title: 'In The Zone',            desc: 'Reach a 30-note combo streak.',                 icon: '🔥', xp: 120 },
    { id: 'combo_75',         title: 'Unstoppable Flow',       desc: 'Reach a 75-note combo streak.',                 icon: '⚡', xp: 250 },
    { id: 'both_hands',       title: 'Two-Hand Harmony',       desc: 'Finish a song playing Both Hands.',             icon: '🙌', xp: 180 },
    { id: 'perfect_95',       title: 'Precision Virtuoso',     desc: 'Finish a Play-mode run with 95%+ accuracy.',    icon: '💎', xp: 220 },
    { id: 'sight_10',         title: 'Sharp Eyes',             desc: 'Identify 10 notes in a row in Sight-Reading.',  icon: '👁️', xp: 120 },
    { id: 'chord_10',         title: 'Harmony Sensei',         desc: 'Clear 10 chords in Chord Dojo.',                icon: '🥋', xp: 140 },
    { id: 'ear_5',            title: 'Golden Ear',             desc: 'Reach Round 5 in Ear Echo.',                    icon: '👂', xp: 160 },
    { id: 'curriculum_all',   title: 'Beginner Graduate',      desc: 'Complete all 8 Beginner Academy lessons.',      icon: '🌱', xp: 300 },
    { id: 'intermediate_all', title: 'Intermediate Performer', desc: 'Complete all 8 Intermediate Academy lessons.',  icon: '🎵', xp: 450 },
    { id: 'mastery_all',      title: 'Concert Master',         desc: 'Complete all 8 Advanced & Mastery lessons.',    icon: '👑', xp: 600 },
    { id: 'midi_import',      title: 'Custom Repertoire',      desc: 'Upload your own MIDI song into KeyFlow.',       icon: '📂', xp: 100 },
    { id: 'chord_master12',   title: 'Chord Encyclopedia',     desc: 'Master 12 different chords in the Chord Guide.',icon: '📚', xp: 180 }
  ];

  const DEFAULT_SETTINGS = {
    theme: 'midnight',        // 'midnight' | 'ivory' | 'sunset'
    instrument: 'grand',      // 'grand' | 'epiano' | 'felt' | 'synth'
    noteLabels: 'names',      // 'names' | 'solfege' | 'keys' | 'off'
    showFingers: true,
    showStaff: true,
    showKeyHints: true,
    keyLayout: 'dual',        // 'dual' | 'compact'
    octaveShift: 0,
    keyboardRange: 'compact', // 'compact' | 'extended' | 'wide61' | 'full88'
    volume: 0.82,
    reverb: 0.30,
    metronome: false,
    latencyMs: 0,
    micSensitivity: 62,
    micA4Hz: 440,
    micMuteBacking: true
  };

  function getTodayString() {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  function createDefaultTrainerStats() {
    return {
      sightBest: 0,
      sightStreak: 0,
      chordBest: 0,
      chordTotal: 0,
      earBestRound: 0
    };
  }

  function createDefaultState() {
    return {
      xp: 0,
      notesPlayed: 0,
      practiceSeconds: 0,
      streakDays: 1,
      lastActiveDate: getTodayString(),
      songStats: {},
      trainerStats: createDefaultTrainerStats(),
      achievements: {},
      masteredChords: {},
      settings: Object.assign({}, DEFAULT_SETTINGS)
    };
  }

  function normalizeUserData(raw) {
    const def = createDefaultState();
    if (!raw || typeof raw !== 'object') return def;
    return {
      ...def,
      ...raw,
      trainerStats: { ...def.trainerStats, ...(raw.trainerStats || {}) },
      settings: { ...DEFAULT_SETTINGS, ...(raw.settings || {}) },
      songStats: raw.songStats || {},
      achievements: raw.achievements || {},
      masteredChords: raw.masteredChords || {}
    };
  }

  function computeRankForXP(xp) {
    const val = xp || 0;
    let current = RANKS[0];
    let next = RANKS[1] || null;
    for (let i = 0; i < RANKS.length; i++) {
      if (val >= RANKS[i].xp) {
        current = RANKS[i];
        next = RANKS[i + 1] || null;
      }
    }
    const progress = next
      ? Math.min(1, Math.max(0, (val - current.xp) / (next.xp - current.xp)))
      : 1;
    return { current, next, xp: val, progress };
  }

  class StorageManager {
    constructor() {
      this.listeners = new Set();
      this.store = this._loadMultiUserStore();
      this.state = this.store.users[this.store.activeUserId].data;
      this._updateDailyStreak();
    }

    _loadMultiUserStore() {
      try {
        const rawV2 = global.localStorage && global.localStorage.getItem(USERS_STORAGE_KEY);
        if (rawV2) {
          const parsed = JSON.parse(rawV2);
          if (parsed && parsed.users && Object.keys(parsed.users).length > 0) {
            const cleanUsers = {};
            for (const [id, u] of Object.entries(parsed.users)) {
              cleanUsers[id] = {
                id,
                name: (u && u.name ? String(u.name).trim() : 'Player') || 'Player',
                avatar: (u && u.avatar) || AVATARS[0],
                color: (u && u.color) || PROFILE_COLORS[0],
                createdAt: (u && u.createdAt) || Date.now(),
                data: normalizeUserData(u && u.data)
              };
            }
            const activeId = cleanUsers[parsed.activeUserId]
              ? parsed.activeUserId
              : Object.keys(cleanUsers)[0];
            return { activeUserId: activeId, users: cleanUsers };
          }
        }

        // Seamless migration from legacy single-user key so existing progress is 100% preserved!
        let migratedData = createDefaultState();
        const rawLegacy = global.localStorage && global.localStorage.getItem(LEGACY_STORAGE_KEY);
        if (rawLegacy) {
          migratedData = normalizeUserData(JSON.parse(rawLegacy));
        }

        const defaultId = 'user-default';
        const initial = {
          activeUserId: defaultId,
          users: {
            [defaultId]: {
              id: defaultId,
              name: 'Player 1',
              avatar: '🎹',
              color: PROFILE_COLORS[0],
              createdAt: Date.now(),
              data: migratedData
            }
          }
        };
        if (global.localStorage) {
          global.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(initial));
        }
        return initial;
      } catch (_) {
        const defaultId = 'user-default';
        return {
          activeUserId: defaultId,
          users: {
            [defaultId]: {
              id: defaultId,
              name: 'Player 1',
              avatar: '🎹',
              color: PROFILE_COLORS[0],
              createdAt: Date.now(),
              data: createDefaultState()
            }
          }
        };
      }
    }

    save() {
      try {
        if (this.store && this.store.users[this.store.activeUserId]) {
          this.store.users[this.store.activeUserId].data = this.state;
        }
        if (global.localStorage) {
          global.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(this.store));
        }
      } catch (_) {
        // Ignore storage quota errors
      }
      this._emit();
    }

    onChange(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }

    _emit(event) {
      this.listeners.forEach(fn => {
        try { fn(this.state, event); } catch (_) {}
      });
    }

    // =========================================================================
    // MULTI-USER PROFILE MANAGEMENT
    // =========================================================================
    getActiveUser() {
      const u = this.store.users[this.store.activeUserId];
      return { id: u.id, name: u.name, avatar: u.avatar, color: u.color, createdAt: u.createdAt };
    }

    getUsers() {
      return Object.values(this.store.users)
        .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
        .map(u => {
          const rank = computeRankForXP(u.data.xp);
          const totalStars = Object.values(u.data.songStats || {}).reduce((s, st) => s + (st.bestStars || 0), 0);
          return {
            id: u.id,
            name: u.name,
            avatar: u.avatar,
            color: u.color,
            createdAt: u.createdAt,
            isActive: u.id === this.store.activeUserId,
            xp: u.data.xp || 0,
            rank: rank.current,
            totalStars,
            notesPlayed: u.data.notesPlayed || 0,
            streakDays: u.data.streakDays || 1,
            masteredChords: Object.keys(u.data.masteredChords || {}).length
          };
        });
    }

    createUser(name, avatar = '🎹', color = PROFILE_COLORS[0], switchImmediately = true) {
      const cleanName = String(name || '').trim().slice(0, 24);
      if (!cleanName) throw new Error('Please enter a player name.');
      const id = 'user-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
      // Inherit current audio hardware settings (volume/mic/range) so new family members start comfortable!
      const baseData = createDefaultState();
      if (this.state && this.state.settings) {
        baseData.settings.volume = this.state.settings.volume;
        baseData.settings.micSensitivity = this.state.settings.micSensitivity;
        baseData.settings.micA4Hz = this.state.settings.micA4Hz;
      }

      this.store.users[id] = {
        id,
        name: cleanName,
        avatar: avatar || AVATARS[0],
        color: color || PROFILE_COLORS[0],
        createdAt: Date.now(),
        data: baseData
      };

      if (switchImmediately) {
        this.store.activeUserId = id;
        this.state = this.store.users[id].data;
        this.save();
        this._emit({ type: 'user-switched', user: this.getActiveUser() });
      } else {
        this.save();
        this._emit({ type: 'users-changed' });
      }
      return this.store.users[id];
    }

    switchUser(userId) {
      if (!this.store.users[userId]) return false;
      if (this.store.activeUserId === userId) return true;
      // Persist outgoing user first
      this.store.users[this.store.activeUserId].data = this.state;
      this.store.activeUserId = userId;
      this.state = this.store.users[userId].data;
      this._updateDailyStreak();
      this.save();
      this._emit({ type: 'user-switched', user: this.getActiveUser() });
      return true;
    }

    updateUserProfile(userId, updates = {}) {
      const target = this.store.users[userId];
      if (!target) return false;
      if (updates.name !== undefined) {
        const clean = String(updates.name).trim().slice(0, 24);
        if (!clean) return false;
        target.name = clean;
      }
      if (updates.avatar) target.avatar = updates.avatar;
      if (updates.color) target.color = updates.color;
      this.save();
      this._emit({ type: 'users-changed', user: this.getActiveUser() });
      return true;
    }

    deleteUser(userId) {
      const allIds = Object.keys(this.store.users);
      if (allIds.length <= 1 || !this.store.users[userId]) {
        return { ok: false, reason: 'At least one user profile must exist.' };
      }
      const wasActive = this.store.activeUserId === userId;
      delete this.store.users[userId];
      if (wasActive) {
        const nextId = Object.keys(this.store.users)[0];
        this.store.activeUserId = nextId;
        this.state = this.store.users[nextId].data;
        this._updateDailyStreak();
        this.save();
        this._emit({ type: 'user-switched', user: this.getActiveUser() });
      } else {
        this.save();
        this._emit({ type: 'users-changed' });
      }
      return { ok: true };
    }

    // =========================================================================
    // STATS, STREAKS, ACHIEVEMENTS & GRANULAR RESET
    // =========================================================================
    _updateDailyStreak() {
      const today = getTodayString();
      if (this.state.lastActiveDate === today) return;
      const last = new Date(this.state.lastActiveDate + 'T00:00:00');
      const now = new Date(today + 'T00:00:00');
      const diffDays = Math.round((now - last) / 86400000);
      if (diffDays === 1) {
        this.state.streakDays = (this.state.streakDays || 0) + 1;
      } else if (diffDays > 1) {
        this.state.streakDays = 1;
      }
      this.state.lastActiveDate = today;
      this.save();
    }

    getRankInfo() {
      return computeRankForXP(this.state.xp);
    }

    addXP(amount) {
      if (!amount || amount <= 0) return;
      const prevLevel = this.getRankInfo().current.level;
      this.state.xp = (this.state.xp || 0) + Math.round(amount);
      const newRank = this.getRankInfo().current;
      this.save();
      if (newRank.level > prevLevel) {
        this._emit({ type: 'levelup', rank: newRank });
      }
    }

    recordNotePlayed() {
      this.state.notesPlayed = (this.state.notesPlayed || 0) + 1;
      if (this.state.notesPlayed === 1) {
        this.unlockAchievement('first_note');
      }
    }

    addPracticeSeconds(sec) {
      if (sec > 0) {
        this.state.practiceSeconds = (this.state.practiceSeconds || 0) + sec;
        this.save();
      }
    }

    unlockAchievement(id) {
      if (this.state.achievements[id]) return null;
      const def = ACHIEVEMENTS.find(a => a.id === id);
      if (!def) return null;
      this.state.achievements[id] = Date.now();
      this.state.xp = (this.state.xp || 0) + def.xp;
      this.save();
      this._emit({ type: 'achievement', achievement: def });
      return def;
    }

    recordSongResult(songId, result, trackLessonIds) {
      const prev = this.state.songStats[songId] || {
        bestScore: 0,
        bestAccuracy: 0,
        bestStars: 0,
        maxCombo: 0,
        completedHands: {}
      };
      const updated = {
        bestScore: Math.max(prev.bestScore, result.score || 0),
        bestAccuracy: Math.max(prev.bestAccuracy, result.accuracy || 0),
        bestStars: Math.max(prev.bestStars, result.stars || 0),
        maxCombo: Math.max(prev.maxCombo, result.maxCombo || 0),
        completedHands: { ...(prev.completedHands || {}), [result.handMode || 'both']: true }
      };
      this.state.songStats[songId] = updated;

      const xpEarned = Math.round(
        35 + (result.stars || 1) * 30 + (result.accuracy || 0) * 0.6 + Math.min(120, (result.maxCombo || 0) * 1.5)
      );
      this.addXP(xpEarned);

      this.unlockAchievement('first_song');
      if (result.stars >= 3) this.unlockAchievement('three_stars');
      if (result.maxCombo >= 30) this.unlockAchievement('combo_30');
      if (result.maxCombo >= 75) this.unlockAchievement('combo_75');
      if (result.handMode === 'both') this.unlockAchievement('both_hands');
      if (result.mode === 'play' && result.accuracy >= 95) this.unlockAchievement('perfect_95');

      const checkTrack = (ids, achId) => {
        if (Array.isArray(ids) && ids.length && ids.every(lid => this.state.songStats[lid] && this.state.songStats[lid].bestStars >= 1)) {
          this.unlockAchievement(achId);
        }
      };
      if (trackLessonIds && !Array.isArray(trackLessonIds)) {
        checkTrack(trackLessonIds.beginner, 'curriculum_all');
        checkTrack(trackLessonIds.intermediate, 'intermediate_all');
        checkTrack(trackLessonIds.advanced, 'mastery_all');
      } else if (Array.isArray(trackLessonIds)) {
        checkTrack(trackLessonIds, 'curriculum_all');
      }

      this.save();
      return { xpEarned, isNewBest: result.score > prev.bestScore };
    }

    updateSetting(key, value) {
      this.state.settings[key] = value;
      this.save();
      this._emit({ type: 'setting', key, value });
    }

    getSettings() {
      return this.state.settings;
    }

    getTotalStars() {
      return Object.values(this.state.songStats).reduce((sum, s) => sum + (s.bestStars || 0), 0);
    }

    markChordMastered(rootPc, chordId) {
      const key = `${rootPc}:${chordId}`;
      if (!this.state.masteredChords) this.state.masteredChords = {};
      const isNew = !this.state.masteredChords[key];
      if (isNew) {
        this.state.masteredChords[key] = Date.now();
        this.addXP(15);
        const count = Object.keys(this.state.masteredChords).length;
        if (count >= 12) {
          this.unlockAchievement('chord_master12');
        }
        this.save();
      }
      return { isNew, totalMastered: Object.keys(this.state.masteredChords).length };
    }

    isChordMastered(rootPc, chordId) {
      return !!(this.state.masteredChords && this.state.masteredChords[`${rootPc}:${chordId}`]);
    }

    getMasteredChordCount() {
      return Object.keys(this.state.masteredChords || {}).length;
    }

    loadCustomMidis() {
      try {
        const raw = global.localStorage && global.localStorage.getItem(CUSTOM_MIDIS_KEY);
        if (!raw) return [];
        const arr = JSON.parse(raw);
        if (!Array.isArray(arr) || !global.KeyFlow.MidiParser) return [];
        return arr.map(item => global.KeyFlow.MidiParser.deserializeCustomSong(item)).filter(Boolean);
      } catch (_) {
        return [];
      }
    }

    saveCustomMidis(songs) {
      try {
        if (!global.localStorage || !global.KeyFlow.MidiParser) return false;
        const compact = songs.map(s => global.KeyFlow.MidiParser.serializeCustomSong(s));
        global.localStorage.setItem(CUSTOM_MIDIS_KEY, JSON.stringify(compact));
        return true;
      } catch (_) {
        return false;
      }
    }

    /**
     * Granular or Full Stats Reset for the active user (or specified userId).
     * scope: 'songs' | 'chords' | 'arcade' | 'all' | 'factory'
     */
    resetStats(scope = 'all', userId = null) {
      const targetId = userId || this.store.activeUserId;
      const targetUser = this.store.users[targetId];
      if (!targetUser) return false;
      const data = targetId === this.store.activeUserId ? this.state : targetUser.data;

      if (scope === 'songs') {
        data.songStats = {};
      } else if (scope === 'chords') {
        data.masteredChords = {};
        delete data.achievements.chord_master12;
      } else if (scope === 'arcade') {
        data.trainerStats = createDefaultTrainerStats();
        delete data.achievements.sight_10;
        delete data.achievements.chord_10;
        delete data.achievements.ear_5;
      } else if (scope === 'all') {
        const keptSettings = { ...data.settings };
        const fresh = createDefaultState();
        fresh.settings = keptSettings;
        targetUser.data = fresh;
        if (targetId === this.store.activeUserId) this.state = fresh;
      } else if (scope === 'factory') {
        const fresh = createDefaultState();
        targetUser.data = fresh;
        if (targetId === this.store.activeUserId) this.state = fresh;
      }

      this.save();
      this._emit({ type: 'stats-reset', scope, userId: targetId });
      return true;
    }

    resetProgress() {
      return this.resetStats('all');
    }
  }

  global.KeyFlow = global.KeyFlow || {};
  global.KeyFlow.Storage = {
    AVATARS,
    PROFILE_COLORS,
    RANKS,
    ACHIEVEMENTS,
    DEFAULT_SETTINGS,
    StorageManager
  };
})(typeof window !== 'undefined' ? window : globalThis);
