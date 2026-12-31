(function (root) {
  'use strict';

  const XX = (root.XiuxianGame = root.XiuxianGame || {});

  // Pentatonic D-Gong scale frequencies (D4, E4, F#4, A4, B4, D5, E5, F#5, A5)
  const PENTATONIC = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0];
  const BASS_NOTES = [146.83, 164.81, 185.0, 220.0];

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.bgmTimer = null;
      this.bgmMode = 'peaceful'; // peaceful | combat | tribulation
      this.step = 0;
      this.master = null;
    }

    unlock() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.34;
        this.master.connect(this.ctx.destination);
        this.startBgmLoop();
      } catch (_) {
        this.ctx = null;
      }
    }

    setMuted(flag) {
      this.muted = Boolean(flag);
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.34, this.ctx.currentTime, 0.04);
      }
    }

    setMode(mode) {
      if (this.bgmMode === mode) return;
      this.bgmMode = mode;
      this.step = 0;
    }

    startBgmLoop() {
      if (this.bgmTimer) return;
      const tick = () => {
        if (this.ctx && !this.muted && this.ctx.state === 'running') {
          this._playBgmStep();
        }
        const interval = this.bgmMode === 'tribulation' ? 280 : this.bgmMode === 'combat' ? 360 : 540;
        this.bgmTimer = setTimeout(tick, interval);
      };
      tick();
    }

    _pluckGuzheng(freq, vol, dur) {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const harm = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      harm.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      harm.frequency.setValueAtTime(freq * 2, t);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(freq * 4.2, t);
      filter.frequency.exponentialRampToValueAtTime(freq * 1.4, t + dur);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      osc.connect(filter);
      harm.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      harm.start(t);
      osc.stop(t + dur + 0.04);
      harm.stop(t + dur + 0.04);
    }

    _fluteNote(freq, vol, dur) {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.linearRampToValueAtTime(freq * 1.004, t + dur * 0.5);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    }

    _drum(freq, vol, dur) {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.36, t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.04);
    }

    _noise(vol, dur, cutoff) {
      const t = this.ctx.currentTime;
      const len = Math.max(128, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = cutoff || 1400;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(t);
    }

    _playBgmStep() {
      const s = this.step++;
      if (this.bgmMode === 'peaceful') {
        const pat = [0, 3, 2, 4, 5, 3, 1, 2];
        if (s % 2 === 0 || Math.random() < 0.45) {
          this._pluckGuzheng(PENTATONIC[pat[s % pat.length]], 0.11, 1.3);
        }
        if (s % 8 === 0) {
          this._fluteNote(PENTATONIC[3 + ((s / 8) | 0) % 4], 0.08, 1.8);
        }
      } else if (this.bgmMode === 'combat') {
        const pat = [0, 2, 3, 5, 4, 3, 2, 1];
        this._pluckGuzheng(PENTATONIC[pat[s % pat.length]], 0.13, 0.7);
        if (s % 4 === 0) this._drum(110, 0.24, 0.28);
        if (s % 4 === 2) this._drum(146, 0.14, 0.18);
      } else {
        // Tribulation thunder drums + tense minor pentatonic ostinato
        const pat = [0, 3, 5, 3, 1, 4, 6, 4];
        this._pluckGuzheng(BASS_NOTES[s % BASS_NOTES.length] * 2, 0.11, 0.55);
        this._pluckGuzheng(PENTATONIC[pat[s % pat.length]], 0.12, 0.48);
        if (s % 2 === 0) this._drum(s % 4 === 0 ? 92 : 128, s % 4 === 0 ? 0.34 : 0.22, 0.32);
      }
    }

    play(sfx) {
      if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime;
      switch (sfx) {
        case 'slash':
          this._noise(0.18, 0.12, 2200);
          this._pluckGuzheng(659.25, 0.09, 0.18);
          break;
        case 'slashCrit':
          this._noise(0.28, 0.16, 3200);
          this._pluckGuzheng(880, 0.22, 0.32);
          break;
        case 'hit':
          this._drum(165, 0.24, 0.11);
          this._noise(0.14, 0.06, 900);
          break;
        case 'qiWave':
          this._noise(0.22, 0.22, 2600);
          this._fluteNote(587.33, 0.18, 0.34);
          this._pluckGuzheng(739.99, 0.16, 0.42);
          break;
        case 'dash':
          this._noise(0.16, 0.14, 1500);
          break;
        case 'shieldOn':
          this._fluteNote(493.88, 0.2, 0.5);
          this._pluckGuzheng(880, 0.2, 0.65);
          break;
        case 'shieldDeflect':
          this._pluckGuzheng(880, 0.32, 0.7);
          this._pluckGuzheng(1174.66, 0.24, 0.8);
          this._drum(190, 0.32, 0.26);
          break;
        case 'lotusStart':
          PENTATONIC.slice(0, 5).forEach((f, idx) => {
            setTimeout(() => { if (this.ctx && !this.muted) this._pluckGuzheng(f, 0.18, 0.8); }, idx * 55);
          });
          break;
        case 'lotusBurst':
          this._drum(82, 0.44, 0.55);
          this._noise(0.32, 0.42, 1800);
          this._pluckGuzheng(587.33, 0.26, 0.9);
          this._pluckGuzheng(880, 0.24, 1.0);
          break;
        case 'thunderWarn':
          this._fluteNote(220, 0.12, 0.45);
          break;
        case 'thunderStrike':
          this._drum(64, 0.55, 0.6);
          this._noise(0.45, 0.48, 800);
          this._noise(0.28, 0.22, 3400);
          break;
        case 'thunderFail':
          this._drum(70, 0.42, 0.75);
          this._pluckGuzheng(220, 0.2, 0.9);
          break;
        case 'breakthroughMinor':
          this._pluckGuzheng(440, 0.22, 0.6);
          setTimeout(() => { if (this.ctx && !this.muted) this._pluckGuzheng(587.33, 0.22, 0.8); }, 85);
          break;
        case 'breakthroughMajor':
          [293.66, 440, 587.33, 880].forEach((f, i) => {
            setTimeout(() => { if (this.ctx && !this.muted) this._pluckGuzheng(f, 0.24, 1.4); }, i * 110);
          });
          this._drum(98, 0.35, 0.6);
          break;
        case 'pillDrink':
          this._fluteNote(659.25, 0.18, 0.42);
          break;
        case 'craftSuccess':
          this._pluckGuzheng(587.33, 0.22, 0.7);
          setTimeout(() => { if (this.ctx && !this.muted) this._pluckGuzheng(880, 0.24, 0.9); }, 95);
          break;
        case 'herbPick':
          this._pluckGuzheng(739.99, 0.16, 0.4);
          break;
        case 'equipSwap':
          this._pluckGuzheng(587.33, 0.16, 0.3);
          this._noise(0.1, 0.08, 3000);
          break;
        case 'npcTalk':
          this._pluckGuzheng(369.99, 0.14, 0.35);
          break;
        case 'portalWarp':
          this._fluteNote(440, 0.2, 0.6);
          setTimeout(() => { if (this.ctx && !this.muted) this._fluteNote(880, 0.22, 0.75); }, 120);
          break;
        case 'bossRoar':
          this._drum(56, 0.48, 0.65);
          this._noise(0.26, 0.42, 420);
          break;
        case 'enemyDie':
          this._noise(0.18, 0.22, 1600);
          this._pluckGuzheng(493.88, 0.12, 0.35);
          break;
        case 'ascendEnd':
          [293.66, 369.99, 440, 587.33, 739.99, 880].forEach((f, i) => {
            setTimeout(() => { if (this.ctx && !this.muted) this._pluckGuzheng(f, 0.22, 1.8); }, i * 130);
          });
          break;
        default:
          if (t >= 0) this._pluckGuzheng(440, 0.1, 0.2);
      }
    }
  }

  XX.SoundEngine = SoundEngine;
})(typeof window !== 'undefined' ? window : globalThis);
