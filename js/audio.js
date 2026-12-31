(function (root) {
  'use strict';

  const MG = (root.MarioGame = root.MarioGame || {});

  const STORAGE_KEY = 'super_pixel_bros_muted';

  // Note frequencies (equal temperament)
  const NOTE = {
    R: 0,
    C3: 130.81, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, Gb3: 185.0, G3: 196.0, Ab3: 207.65, A3: 220.0, Bb3: 233.08, B3: 246.94,
    C4: 261.63, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Gb4: 369.99, G4: 392.0, Ab4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
    C5: 523.25, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Gb5: 739.99, G5: 783.99, Ab5: 830.61, A5: 880.0, Bb5: 932.33, B5: 987.77,
    C6: 1046.5, D6: 1174.66, E6: 1318.51, G6: 1567.98,
  };

  // Original upbeat 8-bit chiptune themes (step = 1/16 note or 1/8 note)
  const BGM_TRACKS = {
    overworld: {
      bpm: 148,
      stepDiv: 2, // 8th notes
      melody: [
        'E5', 'G5', 'A5', 'G5', 'E5', 'C5', 'D5', 'R',
        'F5', 'A5', 'G5', 'F5', 'E5', 'D5', 'C5', 'R',
        'E5', 'G5', 'C6', 'B5', 'A5', 'G5', 'E5', 'G5',
        'F5', 'D5', 'E5', 'C5', 'D5', 'R', 'G4', 'R',
        'A4', 'C5', 'E5', 'C5', 'G4', 'C5', 'E5', 'R',
        'F4', 'A4', 'C5', 'A4', 'G4', 'B4', 'D5', 'R',
        'E5', 'D5', 'C5', 'A4', 'C5', 'E5', 'G5', 'R',
        'F5', 'E5', 'D5', 'B4', 'C5', 'R', 'R', 'R',
      ],
      bass: [
        'C3', 'R', 'G3', 'R', 'C3', 'R', 'G3', 'R',
        'F3', 'R', 'C3', 'R', 'G3', 'R', 'D3', 'R',
        'C3', 'R', 'G3', 'R', 'A3', 'R', 'E3', 'R',
        'F3', 'R', 'G3', 'R', 'C3', 'G3', 'C3', 'R',
        'A3', 'R', 'E3', 'R', 'G3', 'R', 'C3', 'R',
        'F3', 'R', 'C3', 'R', 'G3', 'R', 'B3', 'R',
        'C3', 'R', 'E3', 'R', 'A3', 'R', 'E3', 'R',
        'F3', 'R', 'G3', 'R', 'C3', 'G3', 'C3', 'R',
      ],
      drums: [
        'K', 'H', 'S', 'H', 'K', 'H', 'S', 'H',
        'K', 'H', 'S', 'H', 'K', 'H', 'S', 'K',
        'K', 'H', 'S', 'H', 'K', 'H', 'S', 'H',
        'K', 'H', 'S', 'H', 'K', 'S', 'S', 'H',
        'K', 'H', 'S', 'H', 'K', 'H', 'S', 'H',
        'K', 'H', 'S', 'H', 'K', 'H', 'S', 'H',
        'K', 'H', 'S', 'H', 'K', 'H', 'S', 'H',
        'K', 'H', 'S', 'K', 'K', 'H', 'S', 'R',
      ],
      melodyVol: 0.065,
      bassVol: 0.095,
      melodyType: 'square',
    },
    underground: {
      bpm: 122,
      stepDiv: 2,
      melody: [
        'C4', 'R', 'Eb4', 'G4', 'F4', 'R', 'Eb4', 'R',
        'D4', 'R', 'F4', 'Ab4', 'G4', 'R', 'R', 'R',
        'C4', 'Eb4', 'G4', 'C5', 'Bb4', 'R', 'G4', 'R',
        'Ab4', 'G4', 'F4', 'Eb4', 'D4', 'R', 'G3', 'R',
      ],
      bass: [
        'C3', 'C3', 'R', 'G3', 'C3', 'R', 'Eb3', 'R',
        'Bb3', 'R', 'F3', 'R', 'G3', 'R', 'D3', 'R',
        'C3', 'R', 'G3', 'R', 'Eb3', 'R', 'Bb3', 'R',
        'Ab3', 'R', 'F3', 'R', 'G3', 'G3', 'R', 'R',
      ],
      drums: [
        'K', 'R', 'H', 'R', 'K', 'R', 'H', 'R',
        'K', 'R', 'S', 'R', 'K', 'R', 'H', 'H',
        'K', 'R', 'H', 'R', 'K', 'R', 'H', 'R',
        'K', 'R', 'S', 'R', 'K', 'S', 'R', 'R',
      ],
      melodyVol: 0.055,
      bassVol: 0.1,
      melodyType: 'triangle',
    },
    star: {
      bpm: 196,
      stepDiv: 2,
      melody: [
        'C5', 'E5', 'G5', 'C6', 'G5', 'E5', 'D5', 'F5',
        'A5', 'D6', 'A5', 'F5', 'E5', 'G5', 'B5', 'E6',
        'C5', 'E5', 'G5', 'C6', 'G5', 'E5', 'F5', 'A5',
        'G5', 'B5', 'D6', 'G6', 'E6', 'C6', 'G5', 'R',
      ],
      bass: [
        'C3', 'G3', 'C3', 'G3', 'C3', 'G3', 'D3', 'A3',
        'D3', 'A3', 'D3', 'A3', 'E3', 'B3', 'E3', 'B3',
        'C3', 'G3', 'C3', 'G3', 'C3', 'G3', 'F3', 'C3',
        'G3', 'D3', 'G3', 'D3', 'C3', 'G3', 'C3', 'R',
      ],
      drums: [
        'K', 'H', 'S', 'H', 'K', 'H', 'S', 'H',
        'K', 'H', 'S', 'H', 'K', 'H', 'S', 'K',
        'K', 'H', 'S', 'H', 'K', 'H', 'S', 'H',
        'K', 'H', 'S', 'H', 'K', 'S', 'K', 'S',
      ],
      melodyVol: 0.07,
      bassVol: 0.09,
      melodyType: 'square',
    },
  };

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
      this.muted = this._loadMuted();
      this.currentTrack = null;
      this.hurry = false;
      this.bgmPlaying = false;
      this._stepIndex = 0;
      this._nextNoteTime = 0;
      this._timer = null;
    }

    _loadMuted() {
      try {
        return typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY) === '1';
      } catch (_) {
        return false;
      }
    }

    _saveMuted() {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, this.muted ? '1' : '0');
        }
      } catch (_) {
        // ignore storage errors
      }
    }

    unlock() {
      if (typeof window === 'undefined') return false;
      try {
        if (!this.ctx) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtx) return false;
          this.ctx = new AudioCtx();
          this.master = this.ctx.createGain();
          this.master.gain.value = this.muted ? 0 : 0.8;
          this.master.connect(this.ctx.destination);
          this._buildNoiseBuffer();
        }
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return true;
      } catch (_) {
        return false;
      }
    }

    _buildNoiseBuffer() {
      if (!this.ctx) return;
      try {
        const len = Math.floor(this.ctx.sampleRate * 0.25);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      } catch (_) {
        this.noiseBuffer = null;
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      this._saveMuted();
      if (this.master && this.ctx) {
        try {
          this.master.gain.setValueAtTime(this.muted ? 0 : 0.8, this.ctx.currentTime);
        } catch (_) {
          // ignore
        }
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    _tone(type, freqStart, freqEnd, duration, volume, delay, slideType) {
      if (this.muted || !this.ctx || !this.master) return;
      try {
        const t0 = this.ctx.currentTime + (delay || 0);
        const t1 = t0 + duration;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type || 'square';
        osc.frequency.setValueAtTime(Math.max(30, freqStart), t0);
        if (freqEnd && freqEnd !== freqStart) {
          if (slideType === 'exp') {
            osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t1);
          } else {
            osc.frequency.linearRampToValueAtTime(Math.max(30, freqEnd), t1);
          }
        }
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(volume || 0.12, t0 + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, Math.max(t0 + 0.02, t1));
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(t0);
        osc.stop(t1 + 0.015);
      } catch (_) {
        // ignore audio errors
      }
    }

    _noise(duration, volume, delay, filterFreq) {
      if (this.muted || !this.ctx || !this.master || !this.noiseBuffer) return;
      try {
        const t0 = this.ctx.currentTime + (delay || 0);
        const t1 = t0 + duration;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = filterFreq && filterFreq > 1500 ? 'highpass' : 'lowpass';
        filter.frequency.setValueAtTime(filterFreq || 1200, t0);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(volume || 0.1, t0);
        gain.gain.exponentialRampToValueAtTime(0.0001, t1);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.master);
        src.start(t0);
        src.stop(t1 + 0.01);
      } catch (_) {
        // ignore
      }
    }

    playSfx(name) {
      if (this.muted || !this.ctx || this.ctx.state === 'suspended') return;
      switch (name) {
        case 'jumpSmall':
          this._tone('square', 330, 680, 0.14, 0.11, 0, 'exp');
          break;
        case 'jumpBig':
          this._tone('square', 210, 480, 0.16, 0.12, 0, 'exp');
          break;
        case 'coin':
          this._tone('square', NOTE.B5, NOTE.B5, 0.075, 0.11, 0);
          this._tone('square', NOTE.E6, NOTE.E6, 0.24, 0.11, 0.075);
          break;
        case 'bump':
          this._tone('triangle', 175, 82, 0.09, 0.16, 0, 'exp');
          break;
        case 'brickBreak':
          this._noise(0.16, 0.16, 0, 900);
          this._tone('square', 220, 75, 0.12, 0.1, 0, 'exp');
          this._tone('square', 165, 55, 0.14, 0.08, 0.03, 'exp');
          break;
        case 'powerupAppear':
          this._tone('triangle', 320, 640, 0.28, 0.11, 0, 'exp');
          this._tone('square', 480, 960, 0.22, 0.06, 0.08, 'exp');
          break;
        case 'powerupCollect': {
          const notes = [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6, NOTE.E6];
          notes.forEach((f, i) => this._tone('square', f, f, 0.065, 0.11, i * 0.055));
          break;
        }
        case 'powerDown':
          this._tone('square', 440, 140, 0.34, 0.12, 0, 'exp');
          this._tone('triangle', 300, 95, 0.36, 0.12, 0.04, 'exp');
          break;
        case 'pipe':
          for (let i = 0; i < 3; i++) {
            this._tone('square', 300 - i * 45, 95 - i * 15, 0.13, 0.09, i * 0.11, 'exp');
          }
          break;
        case 'stomp':
          this._tone('triangle', 360, 110, 0.1, 0.16, 0, 'exp');
          this._noise(0.05, 0.08, 0, 600);
          break;
        case 'kick':
          this._tone('square', 190, 520, 0.1, 0.11, 0, 'exp');
          break;
        case 'fireball':
          this._tone('square', 680, 260, 0.07, 0.09, 0, 'exp');
          break;
        case 'oneUp': {
          const notes = [NOTE.E5, NOTE.G5, NOTE.E6, NOTE.C6, NOTE.D6, NOTE.G6];
          notes.forEach((f, i) => this._tone('square', f, f, 0.08, 0.11, i * 0.075));
          break;
        }
        case 'checkpoint': {
          const notes = [NOTE.G5, NOTE.B5, NOTE.D6, NOTE.G6];
          notes.forEach((f, i) => this._tone('square', f, f, 0.09, 0.11, i * 0.07));
          break;
        }
        case 'flagpole':
          this._tone('square', 784, 330, 0.52, 0.1, 0, 'exp');
          this._tone('triangle', 392, 165, 0.55, 0.12, 0.02, 'exp');
          break;
        case 'stageClear': {
          const seq = [
            [NOTE.G4, 0, 0.1],
            [NOTE.C5, 0.1, 0.1],
            [NOTE.E5, 0.2, 0.1],
            [NOTE.G5, 0.3, 0.1],
            [NOTE.C6, 0.4, 0.1],
            [NOTE.E6, 0.5, 0.12],
            [NOTE.D6, 0.65, 0.12],
            [NOTE.C6, 0.8, 0.36],
          ];
          seq.forEach(([f, d, len]) => {
            this._tone('square', f, f, len, 0.12, d);
            this._tone('triangle', f * 0.5, f * 0.5, len, 0.1, d);
          });
          break;
        }
        case 'die': {
          const seq = [
            [NOTE.B4, 0, 0.09],
            [NOTE.F5, 0.12, 0.1],
            [NOTE.F5, 0.28, 0.1],
            [NOTE.E5, 0.4, 0.1],
            [NOTE.D5, 0.52, 0.1],
            [NOTE.C5, 0.64, 0.12],
            [NOTE.G4, 0.78, 0.26],
          ];
          seq.forEach(([f, d, len]) => this._tone('square', f, f * 0.96, len, 0.12, d));
          break;
        }
        case 'hurryUp': {
          const seq = [
            [NOTE.G5, 0, 0.08],
            [NOTE.C6, 0.09, 0.08],
            [NOTE.G5, 0.18, 0.08],
            [NOTE.D6, 0.27, 0.14],
          ];
          seq.forEach(([f, d, len]) => this._tone('square', f, f, len, 0.12, d));
          break;
        }
        case 'firework':
          this._noise(0.18, 0.15, 0, 1400);
          this._tone('triangle', 260, 75, 0.16, 0.12, 0, 'exp');
          break;
        case 'timeTick':
          this._tone('square', 980, 980, 0.028, 0.055, 0);
          break;
        default:
          break;
      }
    }

    startMusic(trackName, hurry) {
      this.hurry = Boolean(hurry);
      if (this.currentTrack === trackName && this.bgmPlaying) {
        return;
      }
      this.stopMusic();
      if (!BGM_TRACKS[trackName]) return;
      this.currentTrack = trackName;
      this.bgmPlaying = true;
      this._stepIndex = 0;
      if (!this.ctx) return;
      this._nextNoteTime = this.ctx.currentTime + 0.05;
      this._timer = setInterval(() => this._scheduleMusic(), 40);
    }

    setHurry(hurry) {
      this.hurry = Boolean(hurry);
    }

    resumeMusicIfNeeded() {
      if (this.bgmPlaying && this.currentTrack && !this._timer && this.ctx) {
        this._nextNoteTime = this.ctx.currentTime + 0.05;
        this._timer = setInterval(() => this._scheduleMusic(), 40);
      }
    }

    stopMusic() {
      this.bgmPlaying = false;
      this.currentTrack = null;
      if (this._timer) {
        clearInterval(this._timer);
        this._timer = null;
      }
    }

    pauseMusic() {
      if (this._timer) {
        clearInterval(this._timer);
        this._timer = null;
      }
    }

    _scheduleMusic() {
      if (!this.bgmPlaying || !this.currentTrack || !this.ctx || !this.master) return;
      if (this.ctx.state === 'suspended') return;
      const track = BGM_TRACKS[this.currentTrack];
      if (!track) return;

      const bpm = track.bpm * (this.hurry ? 1.25 : 1);
      const stepDur = 60 / bpm / track.stepDiv;
      const horizon = this.ctx.currentTime + 0.14;

      if (this._nextNoteTime < this.ctx.currentTime - 0.1) {
        this._nextNoteTime = this.ctx.currentTime + 0.02;
      }

      while (this._nextNoteTime < horizon) {
        this._playMusicStep(track, this._stepIndex, this._nextNoteTime, stepDur);
        this._stepIndex = (this._stepIndex + 1) % track.melody.length;
        this._nextNoteTime += stepDur;
      }
    }

    _playMusicStep(track, idx, t0, stepDur) {
      if (this.muted) return;
      const mName = track.melody[idx];
      const bName = track.bass[idx];
      const dCode = track.drums[idx];

      if (mName && mName !== 'R' && NOTE[mName]) {
        this._scheduleOsc(track.melodyType, NOTE[mName], t0, stepDur * 0.78, track.melodyVol);
      }
      if (bName && bName !== 'R' && NOTE[bName]) {
        this._scheduleOsc('triangle', NOTE[bName], t0, stepDur * 0.88, track.bassVol);
      }
      if (dCode && dCode !== 'R' && this.noiseBuffer) {
        if (dCode === 'K') {
          this._scheduleKick(t0);
        } else if (dCode === 'S') {
          this._scheduleNoise(t0, 0.055, 0.045, 1100);
        } else if (dCode === 'H') {
          this._scheduleNoise(t0, 0.025, 0.022, 4200);
        }
      }
    }

    _scheduleOsc(type, freq, t0, dur, vol) {
      try {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(vol, t0 + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(t0);
        osc.stop(t0 + dur + 0.015);
      } catch (_) {
        // ignore
      }
    }

    _scheduleKick(t0) {
      try {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(140, t0);
        osc.frequency.exponentialRampToValueAtTime(48, t0 + 0.075);
        gain.gain.setValueAtTime(0.09, t0);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.085);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(t0);
        osc.stop(t0 + 0.095);
      } catch (_) {
        // ignore
      }
    }

    _scheduleNoise(t0, dur, vol, filterFreq) {
      try {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = filterFreq > 2000 ? 'highpass' : 'bandpass';
        filter.frequency.setValueAtTime(filterFreq, t0);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol, t0);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.master);
        src.start(t0);
        src.stop(t0 + dur + 0.01);
      } catch (_) {
        // ignore
      }
    }

    destroy() {
      this.stopMusic();
      if (this.ctx && this.ctx.close) {
        try {
          this.ctx.close();
        } catch (_) {
          // ignore
        }
      }
    }
  }

  MG.AudioEngine = AudioEngine;
})(typeof window !== 'undefined' ? window : globalThis);
