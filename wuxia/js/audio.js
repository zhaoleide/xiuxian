(function (root) {
  'use strict';

  const WX = (root.WuxiaGame = root.WuxiaGame || {});
  const MUTE_KEY = 'wuxia_sword_muted';

  // Chinese pentatonic scale (Gong-Shang-Jue-Zhi-Yu, D major pentatonic for heroic jianghu mood)
  const N = {
    R: 0,
    D3: 146.83, E3: 164.81, Fs3: 185.0, A3: 220.0, B3: 246.94,
    D4: 293.66, E4: 329.63, Fs4: 369.99, A4: 440.0, B4: 493.88,
    D5: 587.33, E5: 659.25, Fs5: 739.99, A5: 880.0, B5: 987.77,
    D6: 1174.66,
  };

  // Original guzheng arpeggio + bamboo flute melody (32 eighth-note steps)
  const BGM_FLUTE = [
    'A4', 'R', 'B4', 'D5', 'E5', 'R', 'D5', 'R',
    'B4', 'A4', 'Fs4', 'R', 'A4', 'R', 'R', 'R',
    'E5', 'R', 'Fs5', 'A5', 'Fs5', 'E5', 'D5', 'R',
    'B4', 'R', 'A4', 'Fs4', 'E4', 'R', 'R', 'R',
    'D5', 'R', 'E5', 'Fs5', 'A5', 'R', 'B5', 'R',
    'A5', 'Fs5', 'E5', 'D5', 'E5', 'R', 'R', 'R',
    'Fs5', 'R', 'E5', 'D5', 'B4', 'A4', 'B4', 'R',
    'D5', 'R', 'A4', 'R', 'D5', 'R', 'R', 'R',
  ];

  const BGM_ZITHER = [
    'D3', 'A3', 'D4', 'A3', 'E3', 'B3', 'E4', 'B3',
    'Fs3', 'A3', 'D4', 'A3', 'D3', 'A3', 'Fs3', 'A3',
    'E3', 'B3', 'E4', 'B3', 'D3', 'A3', 'D4', 'A3',
    'B3', 'Fs4', 'B4', 'Fs4', 'E3', 'B3', 'A3', 'E4',
    'D3', 'A3', 'Fs4', 'A3', 'E3', 'B3', 'E4', 'B3',
    'Fs3', 'A3', 'D4', 'Fs4', 'A3', 'E4', 'A4', 'E4',
    'B3', 'D4', 'Fs4', 'D4', 'A3', 'E4', 'A4', 'E4',
    'D3', 'A3', 'D4', 'A3', 'D3', 'Fs3', 'A3', 'D4',
  ];

  class WuxiaAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
      this.muted = this._loadMuted();
      this.bgmPlaying = false;
      this.bossMode = false;
      this._step = 0;
      this._nextTime = 0;
      this._timer = null;
    }

    _loadMuted() {
      try {
        return typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_KEY) === '1';
      } catch (_) {
        return false;
      }
    }

    _saveMuted() {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
        }
      } catch (_) {
        // ignore
      }
    }

    unlock() {
      if (typeof window === 'undefined') return false;
      try {
        if (!this.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return false;
          this.ctx = new AC();
          this.master = this.ctx.createGain();
          this.master.gain.value = this.muted ? 0 : 0.72;
          this.master.connect(this.ctx.destination);
          this._buildNoise();
        }
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return true;
      } catch (_) {
        return false;
      }
    }

    _buildNoise() {
      if (!this.ctx) return;
      try {
        const len = Math.floor(this.ctx.sampleRate * 0.35);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.noiseBuffer = buf;
      } catch (_) {
        this.noiseBuffer = null;
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      this._saveMuted();
      if (this.master && this.ctx) {
        try {
          this.master.gain.setValueAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime);
        } catch (_) {
          // ignore
        }
      }
      return this.muted;
    }

    _tone(type, f0, f1, dur, vol, delay) {
      if (this.muted || !this.ctx || !this.master || this.ctx.state === 'suspended') return;
      try {
        const t0 = this.ctx.currentTime + (delay || 0);
        const t1 = t0 + dur;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = type || 'triangle';
        osc.frequency.setValueAtTime(Math.max(40, f0), t0);
        if (f1 && f1 !== f0) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t1);
        }
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol || 0.1, t0 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, Math.max(t0 + 0.02, t1));
        osc.connect(g);
        g.connect(this.master);
        osc.start(t0);
        osc.stop(t1 + 0.02);
      } catch (_) {
        // ignore
      }
    }

    _whoosh(dur, freqStart, freqEnd, vol, delay) {
      if (this.muted || !this.ctx || !this.master || !this.noiseBuffer || this.ctx.state === 'suspended') return;
      try {
        const t0 = this.ctx.currentTime + (delay || 0);
        const t1 = t0 + dur;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = 1.6;
        filter.frequency.setValueAtTime(freqStart, t0);
        filter.frequency.exponentialRampToValueAtTime(freqEnd, t1);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t1);
        src.connect(filter);
        filter.connect(g);
        g.connect(this.master);
        src.start(t0);
        src.stop(t1 + 0.02);
      } catch (_) {
        // ignore
      }
    }

    playSfx(name) {
      if (this.muted || !this.ctx || this.ctx.state === 'suspended') return;
      switch (name) {
        case 'sword1':
          this._whoosh(0.11, 2400, 620, 0.11, 0);
          this._tone('triangle', 680, 290, 0.07, 0.05, 0);
          break;
        case 'sword2':
          this._whoosh(0.12, 2800, 520, 0.12, 0);
          this._tone('triangle', 820, 320, 0.08, 0.06, 0);
          break;
        case 'sword3':
          this._whoosh(0.18, 3200, 420, 0.16, 0);
          this._tone('sine', 1100, 380, 0.14, 0.08, 0);
          this._tone('triangle', 440, 180, 0.12, 0.09, 0.02);
          break;
        case 'qiWave':
          this._whoosh(0.24, 3400, 900, 0.15, 0);
          this._tone('sine', N.A5, N.E5, 0.22, 0.09, 0);
          this._tone('triangle', N.D5, N.A4, 0.2, 0.07, 0.02);
          break;
        case 'lotusSkill':
          [N.D5, N.Fs5, N.A5, N.D6].forEach((f, i) => {
            this._tone('sine', f, f * 1.02, 0.36, 0.09, i * 0.045);
          });
          this._whoosh(0.32, 1800, 4200, 0.14, 0);
          break;
        case 'dash':
          this._whoosh(0.16, 900, 3200, 0.12, 0);
          this._tone('sine', 420, 760, 0.09, 0.05, 0);
          break;
        case 'hit':
          this._whoosh(0.08, 1200, 260, 0.14, 0);
          this._tone('triangle', 260, 95, 0.09, 0.13, 0);
          break;
        case 'crit':
          this._whoosh(0.14, 3200, 420, 0.17, 0);
          this._tone('sine', 960, 340, 0.12, 0.12, 0);
          this._tone('triangle', 180, 70, 0.15, 0.15, 0);
          break;
        case 'hurt':
          this._tone('sawtooth', 190, 75, 0.18, 0.09, 0);
          this._whoosh(0.1, 700, 180, 0.12, 0);
          break;
        case 'kill':
          this._tone('triangle', 320, 95, 0.2, 0.11, 0);
          this._tone('sine', N.A4, N.D4, 0.25, 0.07, 0.05);
          break;
        case 'loot':
          this._tone('sine', N.A5, N.A5, 0.12, 0.09, 0);
          this._tone('sine', N.D6, N.D6, 0.26, 0.09, 0.06);
          break;
        case 'potion':
          [N.E4, N.A4, N.D5].forEach((f, i) => this._tone('sine', f, f * 1.04, 0.18, 0.08, i * 0.06));
          break;
        case 'levelUp':
          // Warm brass gong + rising pentatonic flourish
          this._tone('triangle', 146, 138, 0.75, 0.14, 0);
          [N.D5, N.E5, N.Fs5, N.A5, N.D6].forEach((f, i) => this._tone('sine', f, f, 0.34, 0.1, 0.08 + i * 0.08));
          break;
        case 'bossWarn':
          this._tone('triangle', 125, 82, 0.55, 0.16, 0);
          this._whoosh(0.35, 380, 180, 0.12, 0.02);
          break;
        case 'talk':
          this._tone('sine', N.D5, N.Fs5, 0.1, 0.06, 0);
          break;
        default:
          break;
      }
    }

    setBossMode(active) {
      this.bossMode = Boolean(active);
    }

    startMusic() {
      if (this.bgmPlaying) {
        this._step = 0;
        this.resumeIfNeeded();
        return;
      }
      this.bgmPlaying = true;
      this._step = 0;
      if (!this.ctx) return;
      this._nextTime = this.ctx.currentTime + 0.08;
      this._timer = setInterval(() => this._schedule(), 48);
    }

    resumeIfNeeded() {
      if (this.bgmPlaying && !this._timer && this.ctx) {
        this._nextTime = this.ctx.currentTime + 0.08;
        this._timer = setInterval(() => this._schedule(), 48);
      }
    }

    pauseMusic() {
      if (this._timer) {
        clearInterval(this._timer);
        this._timer = null;
      }
    }

    stopMusic() {
      this.bgmPlaying = false;
      this.pauseMusic();
    }

    _schedule() {
      if (!this.bgmPlaying || !this.ctx || !this.master || this.ctx.state === 'suspended') return;
      const bpm = this.bossMode ? 128 : 102;
      const stepDur = 60 / bpm / 2;
      const horizon = this.ctx.currentTime + 0.16;

      if (this._nextTime < this.ctx.currentTime - 0.1) {
        this._nextTime = this.ctx.currentTime + 0.03;
      }

      while (this._nextTime < horizon) {
        this._playStep(this._step, this._nextTime, stepDur);
        this._step = (this._step + 1) % BGM_ZITHER.length;
        this._nextTime += stepDur;
      }
    }

    _playStep(idx, t0, dur) {
      if (this.muted) return;
      const fNote = BGM_FLUTE[idx];
      const zNote = BGM_ZITHER[idx];

      if (zNote && N[zNote]) {
        // Plucked guzheng timbre
        try {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(N[zNote], t0);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(0.068, t0 + 0.006);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 1.65);
          osc.connect(g);
          g.connect(this.master);
          osc.start(t0);
          osc.stop(t0 + dur * 1.7);
        } catch (_) {
          // ignore
        }
      }

      if (fNote && fNote !== 'R' && N[fNote]) {
        // Soft bamboo flute
        try {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(N[fNote], t0);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(0.045, t0 + 0.04);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 1.85);
          osc.connect(g);
          g.connect(this.master);
          osc.start(t0);
          osc.stop(t0 + dur * 1.9);
        } catch (_) {
          // ignore
        }
      }

      // Low war drum during Boss battle
      if (this.bossMode && (idx % 4 === 0 || idx % 8 === 6)) {
        try {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(98, t0);
          osc.frequency.exponentialRampToValueAtTime(42, t0 + 0.14);
          g.gain.setValueAtTime(0.11, t0);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
          osc.connect(g);
          g.connect(this.master);
          osc.start(t0);
          osc.stop(t0 + 0.18);
        } catch (_) {
          // ignore
        }
      }
    }
  }

  WX.WuxiaAudio = WuxiaAudio;
})(typeof window !== 'undefined' ? window : globalThis);
