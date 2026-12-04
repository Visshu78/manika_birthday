// ============================================================================
// 🎵 HAPPY BIRTHDAY SONGS & MYSTICAL SOUND ENGINE
// Includes:
// 1. "Golden Music Box & Felt Piano" Happy Birthday arrangement (with chords!)
// 2. "Cozy Late-Night Lo-Fi" Happy Birthday arrangement (jazzy warm Rhodes!)
// 3. "Mystic Sanctum Harp" ambient melody
// + Built-in support for custom MP3 files if added in config.js!
// ============================================================================

const NOTE_FREQ = {
  G2: 98.0, A2: 110.0, B2: 123.47, C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, "F#3": 185.0,
  G3: 196.0, A3: 220.0, B3: 246.94, C4: 261.63, D4: 293.66, "D#4": 311.13, E4: 329.63, F4: 349.23,
  "F#4": 369.99, G4: 392.0, A4: 440.0, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, "F#5": 739.99, G5: 783.99
};

// Full "Happy Birthday to You" melody + rich accompaniment chords in G Major (3/4 Waltz)
// Each event: { beat, dur, melody, chord, accent }
const HAPPY_BIRTHDAY_SCORE = [
  // Pickup: "Hap-py"
  { beat: 0.0, dur: 0.68, melody: "D4" },
  { beat: 0.72, dur: 0.28, melody: "D4" },

  // Bar 1: "Birth-day to" (G major)
  { beat: 1.0, dur: 1.0, melody: "E4", chord: ["G3", "B3", "D4"] },
  { beat: 2.0, dur: 1.0, melody: "D4" },
  { beat: 3.0, dur: 1.0, melody: "G4", chord: ["B2", "G3", "B3"] },

  // Bar 2: "you, Hap-py" (D7)
  { beat: 4.0, dur: 1.9, melody: "F#4", chord: ["D3", "A3", "C4"] },
  { beat: 6.0, dur: 0.68, melody: "D4" },
  { beat: 6.72, dur: 0.28, melody: "D4" },

  // Bar 3: "Birth-day to" (D7)
  { beat: 7.0, dur: 1.0, melody: "E4", chord: ["D3", "F#3", "C4"] },
  { beat: 8.0, dur: 1.0, melody: "D4" },
  { beat: 9.0, dur: 1.0, melody: "A4", chord: ["F#3", "A3", "C4"] },

  // Bar 4: "you, Hap-py" (G -> G7)
  { beat: 10.0, dur: 1.9, melody: "G4", chord: ["G2", "G3", "B3"] },
  { beat: 12.0, dur: 0.68, melody: "D4", chord: ["G3", "B3", "F4"] },
  { beat: 12.72, dur: 0.28, melody: "D4" },

  // Bar 5: "Birth-day dear" (C major)
  { beat: 13.0, dur: 1.0, melody: "D5", chord: ["C3", "G3", "E4"], accent: true },
  { beat: 14.0, dur: 1.0, melody: "B4" },
  { beat: 15.0, dur: 1.0, melody: "G4", chord: ["E3", "G3", "C4"] },

  // Bar 6: "Friend... Hap-py" (Cm6 emotional warm chord! + slight fermata feel)
  { beat: 16.0, dur: 1.15, melody: "F#4", chord: ["C3", "D#4", "A3"] },
  { beat: 17.15, dur: 1.15, melody: "E4", chord: ["C3", "G3", "C4"] },
  { beat: 18.4, dur: 0.68, melody: "C5" },
  { beat: 19.12, dur: 0.28, melody: "C5" },

  // Bar 7: "Birth-day to" (G/D -> D7)
  { beat: 19.4, dur: 1.0, melody: "B4", chord: ["D3", "G3", "B3"] },
  { beat: 20.4, dur: 1.0, melody: "G4" },
  { beat: 21.4, dur: 1.0, melody: "A4", chord: ["D3", "F#3", "C4"] },

  // Bar 8: "you!" (G major warm resolution + sparkle arpeggio)
  { beat: 22.4, dur: 2.6, melody: "G4", chord: ["G2", "D3", "B3", "G4"], accent: true },
  { beat: 23.6, dur: 1.2, melody: "B4" },
  { beat: 24.4, dur: 1.6, melody: "D5" },
  { beat: 25.2, dur: 2.2, melody: "G5" }
];

class BirthdayMusicPlayer {
  constructor(customTracks = []) {
    this.ctx = null;
    this.masterGain = null;
    this.reverbBus = null;
    this.isPlaying = false;
    this.muted = false;
    this.currentTrackIndex = 0;
    this.loopTimer = null;
    this.scheduledNodes = [];
    this.audioEl = null;

    // Combine any user MP3 tracks with our 3 built-in rich arrangements
    this.tracks = [
      ...customTracks.map((t, idx) => ({
        id: `mp3-${idx}`,
        title: t.title || "Birthday Song",
        type: "mp3",
        src: t.src
      })),
      {
        id: "musicbox",
        title: "🎹 Happy Birthday (Music Box & Piano)",
        type: "synth-musicbox"
      },
      {
        id: "lofi",
        title: "🌙 Happy Birthday (Cozy Warm Lo-Fi)",
        type: "synth-lofi"
      },
      {
        id: "sanctum",
        title: "✨ Portal Starlight Harp",
        type: "synth-harp"
      }
    ];

    this.onTrackChange = () => {};
  }

  _ensureAudio() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;

      // Warm lowpass filter so synth tones sound mellow & acoustic, never harsh
      const warmthFilter = this.ctx.createBiquadFilter();
      warmthFilter.type = "lowpass";
      warmthFilter.frequency.value = 3100;

      // Lush stereo-like dual feedback delay ("room reverb")
      const delayA = this.ctx.createDelay();
      delayA.delayTime.value = 0.27;
      const fbA = this.ctx.createGain();
      fbA.gain.value = 0.28;
      const wetGain = this.ctx.createGain();
      wetGain.gain.value = 0.32;

      delayA.connect(fbA);
      fbA.connect(delayA);
      delayA.connect(wetGain);

      this.reverbBus = this.ctx.createGain();
      this.reverbBus.connect(warmthFilter);
      warmthFilter.connect(this.masterGain);
      warmthFilter.connect(delayA);
      wetGain.connect(this.masterGain);

      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    return true;
  }

  getCurrentTrack() {
    return this.tracks[this.currentTrackIndex];
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : 0.72,
        this.ctx.currentTime,
        0.12
      );
    }
    if (this.audioEl) {
      this.audioEl.muted = this.muted;
    }
    return !this.muted;
  }

  setDucking(isDucked) {
    if (this.muted) return;
    const target = isDucked ? 0.16 : 0.75;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
    }
    if (this.audioEl) {
      this.audioEl.volume = target;
    }
  }

  playSong(index = this.currentTrackIndex) {
    this.stopSong();
    this.currentTrackIndex = ((index % this.tracks.length) + this.tracks.length) % this.tracks.length;
    const track = this.tracks[this.currentTrackIndex];
    this.isPlaying = true;
    this.onTrackChange(track, this.isPlaying);

    if (track.type === "mp3") {
      this.audioEl = new Audio(track.src);
      this.audioEl.loop = true;
      this.audioEl.muted = this.muted;
      this.audioEl.volume = 0.75;
      this.audioEl.play().catch(() => {});
      return;
    }

    if (!this._ensureAudio()) return;

    if (track.type === "synth-musicbox") {
      this._scheduleHappyBirthdayLoop("musicbox", 106);
    } else if (track.type === "synth-lofi") {
      this._scheduleHappyBirthdayLoop("lofi", 82);
    } else {
      this._scheduleHarpLoop();
    }
  }

  nextTrack() {
    this.playSong(this.currentTrackIndex + 1);
  }

  togglePlayPause() {
    if (this.isPlaying) {
      this.stopSong();
      this.onTrackChange(this.getCurrentTrack(), false);
    } else {
      this.playSong(this.currentTrackIndex);
    }
    return this.isPlaying;
  }

  stopSong() {
    this.isPlaying = false;
    if (this.loopTimer) {
      clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl = null;
    }
    this.scheduledNodes.forEach((n) => {
      try {
        n.stop();
      } catch (_) {}
    });
    this.scheduledNodes = [];
  }

  _playVoice(freq, startTime, duration, style, velocity = 1.0) {
    if (!this.ctx || !freq) return;

    if (style === "musicbox") {
      // Fundamental warm piano sine + soft 2nd harmonic triangle + tiny 4th celesta chime
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const chimeGain = this.ctx.createGain();

      osc1.type = "sine";
      osc1.frequency.value = freq;

      osc2.type = "triangle";
      osc2.frequency.value = freq * 2;

      const peak = 0.085 * velocity;
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peak, startTime + 0.018);
      gain.gain.exponentialRampToValueAtTime(peak * 0.35, startTime + duration * 0.45);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + 0.55);

      chimeGain.gain.setValueAtTime(0.0001, startTime);
      chimeGain.gain.linearRampToValueAtTime(peak * 0.16, startTime + 0.01);
      chimeGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.28);

      osc1.connect(gain);
      osc2.connect(chimeGain);
      chimeGain.connect(gain);
      gain.connect(this.reverbBus);

      osc1.start(startTime);
      osc2.start(startTime);
      osc1.stop(startTime + duration + 0.6);
      osc2.stop(startTime + duration + 0.6);
      this.scheduledNodes.push(osc1, osc2);
    } else {
      // Cozy Warm Lo-Fi Electric Piano (detuned warm sine + mellow triangle)
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc1.type = "sine";
      osc1.frequency.value = freq;

      osc2.type = "sine";
      osc2.frequency.value = freq * 1.003; // Gentle chorus warmth

      const peak = 0.075 * velocity;
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peak, startTime + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + 0.75);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(this.reverbBus);

      osc1.start(startTime);
      osc2.start(startTime);
      osc1.stop(startTime + duration + 0.8);
      osc2.stop(startTime + duration + 0.8);
      this.scheduledNodes.push(osc1, osc2);
    }
  }

  _scheduleHappyBirthdayLoop(style, bpm) {
    if (!this.isPlaying || !this._ensureAudio()) return;
    const secPerBeat = 60 / bpm;
    const startBase = this.ctx.currentTime + 0.08;

    HAPPY_BIRTHDAY_SCORE.forEach((ev) => {
      const t = startBase + ev.beat * secPerBeat;
      const dur = ev.dur * secPerBeat;

      // Melody note
      if (ev.melody && NOTE_FREQ[ev.melody]) {
        this._playVoice(
          NOTE_FREQ[ev.melody],
          t,
          dur,
          style,
          ev.accent ? 1.18 : 1.0
        );
      }

      // Accompaniment rolled chord (gentle harp-like roll!)
      if (ev.chord) {
        ev.chord.forEach((noteName, cIdx) => {
          const cf = NOTE_FREQ[noteName];
          if (cf) {
            this._playVoice(
              cf,
              t + cIdx * 0.045,
              secPerBeat * 2.5,
              style,
              0.46
            );
          }
        });
      }
    });

    const totalLoopSec = 28.2 * secPerBeat;
    this.loopTimer = setTimeout(() => {
      if (this.isPlaying) {
        this.scheduledNodes = [];
        this._scheduleHappyBirthdayLoop(style, bpm);
      }
    }, totalLoopSec * 1000);
  }

  _scheduleHarpLoop() {
    if (!this.isPlaying || !this._ensureAudio()) return;
    const arp = ["G3", "B3", "D4", "F#4", "A4", "D5", "B4", "F#4", "E4", "G4", "B4", "D5"];
    const base = this.ctx.currentTime + 0.05;
    arp.forEach((n, i) => {
      this._playVoice(NOTE_FREQ[n], base + i * 0.38, 1.4, "musicbox", 0.65);
    });
    this.loopTimer = setTimeout(() => {
      if (this.isPlaying) {
        this.scheduledNodes = [];
        this._scheduleHarpLoop();
      }
    }, arp.length * 380);
  }

  // One-shot sound effects (Portal open & Spark chimes)
  playPortalIgnition() {
    if (this.muted || !this._ensureAudio()) return;
    const now = this.ctx.currentTime;
    const notes = ["D3", "A3", "D4", "F#4", "A4", "D5"];
    notes.forEach((n, i) => {
      this._playVoice(NOTE_FREQ[n], now + i * 0.11, 2.2, "musicbox", 0.72);
    });
  }

  playSparkChime(high = false) {
    if (this.muted || !this._ensureAudio()) return;
    const now = this.ctx.currentTime;
    const notes = high ? ["G4", "B4", "D5", "G5"] : ["D4", "F#4", "A4", "D5"];
    notes.forEach((n, i) => {
      this._playVoice(NOTE_FREQ[n], now + i * 0.055, 0.9, "musicbox", 0.6);
    });
  }
}

window.BirthdayMusicPlayer = BirthdayMusicPlayer;
