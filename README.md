# KeyFlow Studio — Interactive Piano Learning Game

**KeyFlow Studio** combines the most beloved mechanics from top-rated piano learning apps (**Synthesia**, **Simply Piano**, **Flowkey**, and **Yousician**) into a sleek, zero-dependency interactive desktop/web piano game with real-time polyphonic audio synthesis, live Grand Staff notation, and Web MIDI support.

## Native Desktop App (Windows, macOS & Linux)

KeyFlow Studio ships as a standalone cross-platform native desktop application (built with Electron) with **zero browser setup**, full **Real Piano Microphone Mode**, **USB/Bluetooth MIDI**, native OS menus (`Ctrl/Cmd+O` to open `.mid` files), and `.mid`/`.midi` file association!

### Run Right Away (Windows — Intel/AMD `x64` & `ARM64`)
- **Universal Windows Installer (Recommended — auto-selects native `x64` or `arm64`, adds Desktop/Start Menu shortcuts & `.mid` file association):** Run `dist/KeyFlow-Studio-Setup-1.0.0.exe`.
- **Standalone Portable Apps (runs on ANY Windows PC with zero install — copy to a USB drive or folder!):**
  - Intel / AMD PCs: `dist/KeyFlow-Studio-Portable-x64.exe`
  - Snapdragon / ARM64 PCs: `dist/KeyFlow-Studio-Portable-arm64.exe`
- **Developer Launch:** Run `npm start` inside `keyflow-piano/`.

### Build for Any Operating System
- **Windows (`.exe` Portable + Installer):** `npm run build:win`
- **macOS (Universal Apple Silicon + Intel `.dmg`):** `npm run build:mac` (run on macOS, or via `.github/workflows/build.yml`)
- **Linux (`.AppImage` & `.deb`):** `npm run build:linux` (run on Linux, or via `.github/workflows/build.yml`)

### Smartphone & Tablet App (iPhone, iPad & Android — Installable Offline PWA)
KeyFlow Studio is a full **Progressive Web App (PWA)** with `manifest.json`, an offline Service Worker (`sw.js`), touch-friendly **25-key Phone** & **37-key Tablet** keyboard ranges, on-rail **Sustain** & **Octave ◀/▶** buttons, landscape optimization, and safe-area notch support:
1. **Free HTTPS Hosting (Recommended — unlocks full offline install + Real Piano Mic Mode on mobile):**
   - Upload the `keyflow-piano` folder (excluding `node_modules/` and `dist/`) to **GitHub Pages**, **Cloudflare Pages**, **Netlify Drop** (`app.netlify.com/drop`), or **Firebase Hosting**.
2. **Install on iPhone / iPad:** Open your HTTPS link in **Safari** → tap **Share (⎋) → Add to Home Screen**.
3. **Install on Android:** Open your HTTPS link in **Chrome** → tap the **📲 Install App** button in the top bar (or Chrome menu → *Install app*). Android Chrome also supports USB-C / Bluetooth MIDI keyboards!
4. **Quick Local Wi-Fi Preview:** Run `HOST=0.0.0.0 node server.js` (PowerShell: `$env:HOST='0.0.0.0'; node server.js`) to preview over your home Wi-Fi *(note: browsers require HTTPS for Microphone/PWA install over non-localhost Wi-Fi IPs)*.

### Optional Browser Mode
- You can also still run `Start-KeyFlow.bat` (or `npm run start:web`) to play in any browser at `http://localhost:3000`.

## Real Piano (Acoustic Microphone) Mode

1. Start KeyFlow via `Start-KeyFlow.bat` (`http://localhost:3000`) and place your laptop/device near your acoustic or digital piano.
2. Click **🎤 Real Piano** in the top bar and allow microphone access.
3. KeyFlow automatically mutes its built-in piano synth (preventing echo/feedback), measures your room's quiet noise floor, and listens in real time for **single notes, repeated notes, and multi-note chords**!
4. Play in **Wait Mode** (notes wait until your real piano plays them), **Play Arcade**, **Sight-Reading Sprint**, **Chord Dojo**, **Ear Echo**, or **Free Play** (live chord & staff visualization of your acoustic playing).
5. Fine-tune **Sensitivity**, click **Calibrate Room** in noisy spaces, adjust **A4 Tuning (432–448 Hz)** in Settings for older pianos, or enable **Headphones Backing** if wearing headphones.

## Highlights & Features

- **Falling-Notes Piano Highway (60fps Canvas):** Color-coded Right Hand (Cyan) & Left Hand (Coral), recommended finger numbers (`1`–`5`), hit spark particles, Fever Mode multipliers (`1×` → `8×`), and pixel-aligned interactive keyboard.
- **Wait Mode ("Learn Mode"):** Falling notes pause right at the strike line until you press the correct key(s) or chord — ideal for stress-free learning!
- **Play Arcade & Listen Modes:** Real-time timing judgments (`PERFECT`, `GREAT`, `GOOD`, `MISS`), 1–3 Star medals, combo streaks, and auto-play demonstration mode.
- **Hand Isolation & A-B Looping:** Isolate Right Hand or Left Hand while the other hand plays automatically as live backing accompaniment, slow tempo down to `40%`, and loop tricky sections (`A` / `B`).
- **Live Synchronized Grand Staff:** Real-time scrolling Treble & Bass clef sheet music right above the highway to naturally build sight-reading skills.
- **Multi-User Profiles & Granular Stats Reset:** Create unlimited player profiles (custom name, avatar & color) via the **👥** button or `Ctrl/Cmd+U` — each person tracks their own XP, ranks, streaks, lesson/song stars, mastered chords, badges, and studio preferences independently, with granular reset controls (*Lesson & Song Stars*, *Mastered Chords*, *Skill Arcade Records*, *All Stats*, or *Full Reset*).
- **Upload Your Own MIDI Files (`.mid` / `.midi`):** Drag & drop or browse any Standard MIDI File (Format 0 or Format 1) from the **Academy & Songs** library or Play toolbar. Automatically parses tempo/time/key signatures, filters drum channels, splits Right & Left hands, auto-fits wide piano ranges (up to 88 keys), saves imported songs locally, and plays in Wait Mode, Play Arcade, Listen, or Real Piano Mode!
- **Learn All Chords Encyclopedia (216 Chords):** Dedicated **🎹 Chords** section covering 18 chord qualities (Major, Minor, Sus2, Sus4, Dim, Aug, 7, Maj7, m7, m7♭5, Dim7, m(maj7), 6, m6, Add9, Maj9, 9, m9) across all 12 chromatic keys — with Root/1st/2nd/3rd inversions, optional Left-Hand bass root, recommended fingerings, live Grand Staff notation, Block & Arpeggio audio playback, Play-to-Master live verification, and 6 popular transposed progressions!
- **24 Guided Academy Lessons (8 Beginner + 8 Intermediate + 8 Advanced Mastery) + 12 Curated Songs:** Progress smoothly from *Middle C*, *Steps & Skips*, *Two-Hand Echo*, *3/4 Waltz*, *Eighth Notes*, and *G Position (F♯)* → *Pop Chords*, *F Major (B♭)*, *Alberti Bass*, *Pop Syncopation*, *D Harmonic Minor*, and *12-Bar Boogie-Woogie Blues* → **Thumb-Under Two-Octave Scales**, **Grand Arpeggios**, **Voice Leading**, **Bach Counterpoint**, **3-Against-2 Polyrhythms**, **Jazz ii–V–I & Walking Bass**, **Virtuoso Agility**, and **Octave Concert Finale**!
- **Skill Arcade Mini-Games:**
  - **Sight-Reading Sprint:** 60-second timed or Zen note-reading trainer on Treble, Bass, or Grand Staff.
  - **Chord Dojo:** Build triads, 7ths, sus, and diminished chords across any inversion.
  - **Ear Echo:** Progressive play-by-ear melody memory challenge.
- **Free Play Studio:** Real-time chord & inversion detector, live Grand Staff, Scale Explorer (Major, Minor, Blues, Pentatonic, Dorian, Harmonic Minor), and take recorder/playback.
- **Expressive Polyphonic Web Audio Engine:** Concert Grand Piano, Rhodes Electric Piano, Intimate Felt Piano, and Neon Synth Keys with algorithmic Concert Hall Reverb, stereo key spread, metronome, and sustain pedal (`Spacebar` or MIDI CC 64).

## Controls

| Input | Action |
|---|---|
| **MIDI Keyboard** | Plug-and-play USB / Bluetooth MIDI with velocity & sustain pedal |
| **Lower Octave (C3–B3)** | `Z X C V B N M` (white keys) · `S D G H J` (black keys) |
| **Upper Octave (C4–G5)** | `Q W E R T Y U I O P [ ]` (white keys) · `2 3 5 6 7 9 0 =` (black keys) |
| **Sustain Pedal** | Hold `Spacebar` |
| **Octave Shift** | `Left Arrow` / `Right Arrow` |
| **Play / Pause / Close Modal** | `Escape` |
| **Mouse / Touchscreen** | Click, drag glissando, or multi-touch chords directly on the keys |
