(function (root) {
  'use strict';

  const XX = (root.XiuxianGame = root.XiuxianGame || {});

  // Pentatonic D-Gong scale (D3..D6 range indices for richer melodies & harmonies)
  const SCALE = {
    D3: 146.83,
    E3: 164.81,
    Fs3: 185.0,
    G3: 196.0,
    A3: 220.0,
    B3: 246.94,
    C4: 261.63,
    D4: 293.66,
    E4: 329.63,
    Fs4: 369.99,
    G4: 392.0,
    A4: 440.0,
    B4: 493.88,
    D5: 587.33,
    E5: 659.25,
    Fs5: 739.99,
    A5: 880.0,
    B5: 987.77,
    D6: 1174.66,
  };

  const PENTATONIC = [
    SCALE.D4, SCALE.E4, SCALE.Fs4, SCALE.A4, SCALE.B4,
    SCALE.D5, SCALE.E5, SCALE.Fs5, SCALE.A5, SCALE.B5,
  ];
  const BASS_ROOTS = [SCALE.D3, SCALE.E3, SCALE.Fs3, SCALE.A3];

  // 4-bar (32-step) structured melodies; null = rest
  const PEACEFUL_GUZHENG = [
    0, null, 3, 2, 4, null, 3, null,
    5, null, 4, 3, 2, null, 1, 2,
    0, null, 2, 3, 5, null, 6, null,
    5, 4, 3, null, 2, 1, 0, null,
  ];
  const PEACEFUL_ARP = [
    0, 3, 5, null, 2, 4, 6, null,
    1, 3, 5, null, 0, 2, 4, null,
    0, 3, 5, null, 3, 5, 7, null,
    2, 4, 6, null, 0, 2, 3, null,
  ];
  const PEACEFUL_FLUTE = [
    { step: 0, note: 5, dur: 2.3 },
    { step: 4, note: 6, dur: 1.9 },
    { step: 8, note: 7, dur: 2.5 },
    { step: 14, note: 5, dur: 1.6 },
    { step: 16, note: 4, dur: 2.2 },
    { step: 20, note: 5, dur: 2.1 },
    { step: 24, note: 6, dur: 1.8 },
    { step: 28, note: 3, dur: 2.4 },
  ];

  const COMBAT_GUZHENG = [
    0, 0, 3, 2, 4, 3, 5, 3,
    5, 4, 3, 5, 6, 5, 4, 2,
    0, 3, 2, 4, 5, 7, 6, 5,
    4, 3, 2, 3, 1, 2, 0, null,
  ];
  const COMBAT_FLUTE = [
    { step: 0, note: 7, dur: 1.15 },
    { step: 4, note: 5, dur: 0.95 },
    { step: 8, note: 8, dur: 1.35 },
    { step: 12, note: 6, dur: 1.0 },
    { step: 16, note: 7, dur: 1.2 },
    { step: 20, note: 9, dur: 1.1 },
    { step: 24, note: 7, dur: 1.0 },
    { step: 28, note: 5, dur: 1.25 },
  ];

  const TRIB_OSTINATO = [
    0, 3, 0, 4, 0, 5, 1, 4,
    2, 5, 1, 4, 0, 3, 5, 6,
    0, 4, 2, 5, 3, 6, 2, 5,
    1, 4, 3, 5, 4, 2, 1, 0,
  ];
  const TRIB_FLUTE = [
    { step: 0, note: 5, dur: 1.5 },
    { step: 6, note: 8, dur: 1.2 },
    { step: 12, note: 6, dur: 1.4 },
    { step: 16, note: 9, dur: 1.5 },
    { step: 22, note: 7, dur: 1.2 },
    { step: 28, note: 5, dur: 1.4 },
  ];

  // Mode drone harmonic chords (warm low-passed sustained pad)
  const DRONE_CHORDS = {
    peaceful: [SCALE.D3, SCALE.A3, SCALE.D4],
    combat: [SCALE.D3, SCALE.A3, SCALE.E4],
    tribulation: [130.81, SCALE.G3, SCALE.D4], // Tense C3-G3-D4 fifth/ninth suspension
  };

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.bgmTimer = null;
      this.bgmMode = 'peaceful'; // peaceful | combat | tribulation
      this.step = 0;
      this.master = null;
      this.drone = null;
    }

    unlock() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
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
        this._initDrone();
        this.startBgmLoop();
      } catch (_) {
        this.ctx = null;
      }
    }

    _initDrone() {
      if (!this.ctx || !this.master || this.drone) return;
      try {
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 380;
        filter.Q.value = 0.8;

        const gain = this.ctx.createGain();
        gain.gain.value = 0.036;

        const freqs = DRONE_CHORDS[this.bgmMode] || DRONE_CHORDS.peaceful;
        const oscs = freqs.map((f, idx) => {
          const osc = this.ctx.createOscillator();
          osc.type = idx === 0 ? 'sine' : 'triangle';
          osc.frequency.value = f;
          const voiceGain = this.ctx.createGain();
          voiceGain.gain.value = idx === 0 ? 0.52 : idx === 1 ? 0.28 : 0.16;
          osc.connect(voiceGain);
          voiceGain.connect(filter);
          osc.start();
          return osc;
        });

        // Subtle breathing LFO modulating filter cutoff
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        lfo.type = 'sine';
        lfo.frequency.value = 0.11;
        lfoGain.gain.value = 65;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        lfo.start();

        filter.connect(gain);
        gain.connect(this.master);
        this.drone = { oscs, filter, gain, lfo };
      } catch (_) {
        this.drone = null;
      }
    }

    _updateDroneForMode() {
      if (!this.ctx || !this.drone) return;
      const t = this.ctx.currentTime;
      const freqs = DRONE_CHORDS[this.bgmMode] || DRONE_CHORDS.peaceful;
      for (let i = 0; i < this.drone.oscs.length; i++) {
        this.drone.oscs[i].frequency.setTargetAtTime(freqs[i] || freqs[0], t, 0.35);
      }
      const cutoff = this.bgmMode === 'tribulation' ? 490 : this.bgmMode === 'combat' ? 420 : 340;
      const vol = this.bgmMode === 'tribulation' ? 0.052 : this.bgmMode === 'combat' ? 0.04 : 0.032;
      this.drone.filter.frequency.setTargetAtTime(cutoff, t, 0.4);
      this.drone.gain.gain.setTargetAtTime(vol, t, 0.4);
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
      this._updateDroneForMode();
    }

    startBgmLoop() {
      if (this.bgmTimer) return;
      const tick = () => {
        if (this.ctx && !this.muted && this.ctx.state === 'running') {
          this._playBgmStep();
        }
        const interval = this.bgmMode === 'tribulation' ? 240 : this.bgmMode === 'combat' ? 305 : 490;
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
      filter.frequency.setValueAtTime(freq * 4.4, t);
      filter.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 1.35), t + dur);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.011);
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
      const breath = this.ctx.createOscillator();
      const vib = this.ctx.createOscillator();
      const vibGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      breath.type = 'triangle';
      osc.frequency.setValueAtTime(freq * 0.992, t);
      osc.frequency.linearRampToValueAtTime(freq, t + Math.min(0.12, dur * 0.25));
      breath.frequency.setValueAtTime(freq * 2, t);

      // Gentle bamboo-flute vibrato
      vib.type = 'sine';
      vib.frequency.value = 5.4;
      vibGain.gain.setValueAtTime(0.2, t);
      vibGain.gain.linearRampToValueAtTime(Math.max(1.5, freq * 0.006), t + Math.min(0.35, dur * 0.5));
      vib.connect(vibGain);
      vibGain.connect(osc.frequency);

      filter.type = 'lowpass';
      filter.frequency.value = Math.min(2800, freq * 3.1);

      const breathGain = this.ctx.createGain();
      breathGain.gain.value = 0.08;

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.13);
      gain.gain.setValueAtTime(vol * 0.88, t + Math.max(0.14, dur * 0.65));
      gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);

      osc.connect(filter);
      breath.connect(breathGain);
      breathGain.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);

      vib.start(t);
      osc.start(t);
      breath.start(t);
      vib.stop(t + dur + 0.05);
      osc.stop(t + dur + 0.05);
      breath.stop(t + dur + 0.05);
    }

    _chime(freq, vol, dur) {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      overtone.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      overtone.frequency.setValueAtTime(freq * 2.756, t);
      const ovGain = this.ctx.createGain();
      ovGain.gain.value = 0.24;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0007, t + dur);
      osc.connect(gain);
      overtone.connect(ovGain);
      ovGain.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      overtone.start(t);
      osc.stop(t + dur + 0.04);
      overtone.stop(t + dur + 0.04);
    }

    _drum(freq, vol, dur) {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(28, freq * 0.34), t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.04);
    }

    _woodblock(freq, vol) {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.65, t + 0.06);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.07);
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
      const idx = s % 32;
      const bar = Math.floor(idx / 8);

      if (this.bgmMode === 'peaceful') {
        const gNote = PEACEFUL_GUZHENG[idx];
        if (gNote !== null) {
          this._pluckGuzheng(PENTATONIC[gNote], idx % 8 === 0 ? 0.12 : 0.09, 1.55);
        }
        const arpNote = PEACEFUL_ARP[idx];
        if (arpNote !== null && idx % 2 === 1) {
          this._pluckGuzheng(PENTATONIC[arpNote] * 0.5, 0.055, 1.8);
        }
        if (idx % 8 === 0) {
          this._pluckGuzheng(BASS_ROOTS[bar % BASS_ROOTS.length], 0.085, 2.4);
        }
        for (let i = 0; i < PEACEFUL_FLUTE.length; i++) {
          const fn = PEACEFUL_FLUTE[i];
          if (fn.step === idx) {
            this._fluteNote(PENTATONIC[fn.note], 0.068, fn.dur);
            break;
          }
        }
      } else if (this.bgmMode === 'combat') {
        const gNote = COMBAT_GUZHENG[idx];
        if (gNote !== null) {
          const accent = idx % 4 === 0 ? 0.135 : 0.095;
          this._pluckGuzheng(PENTATONIC[gNote], accent, 0.62);
        }
        // Tighter taiko + rim + shaker combat groove (8 steps per bar)
        const beat = idx % 8;
        if (beat === 0) this._drum(98, 0.28, 0.30);
        else if (beat === 3) this._drum(122, 0.19, 0.18);
        else if (beat === 4) this._drum(106, 0.24, 0.26);
        else if (beat === 6) this._drum(142, 0.17, 0.16);
        if (beat === 2 || beat === 6) this._woodblock(beat === 2 ? 780 : 940, 0.065);
        if (beat % 2 === 1) this._noise(0.032, 0.055, 3600);
        if (beat === 0) {
          this._pluckGuzheng(BASS_ROOTS[bar % BASS_ROOTS.length], 0.12, 0.95);
        }
        for (let i = 0; i < COMBAT_FLUTE.length; i++) {
          const fn = COMBAT_FLUTE[i];
          if (fn.step === idx) {
            this._fluteNote(PENTATONIC[fn.note], 0.062, fn.dur);
            break;
          }
        }
      } else {
        // Tribulation thunder drums + urgent pentatonic ostinato
        const ost = TRIB_OSTINATO[idx];
        this._pluckGuzheng(PENTATONIC[ost], idx % 2 === 0 ? 0.125 : 0.088, 0.44);
        const beat = idx % 8;
        if (beat === 0 || beat === 4) {
          this._pluckGuzheng(BASS_ROOTS[(bar + (beat === 4 ? 1 : 0)) % BASS_ROOTS.length], 0.14, 0.72);
          this._drum(beat === 0 ? 82 : 96, beat === 0 ? 0.36 : 0.28, 0.32);
        } else if (beat === 2 || beat === 6 || beat === 7) {
          this._drum(beat === 7 ? 156 : 132, beat === 7 ? 0.18 : 0.22, 0.18);
        }
        if (beat % 2 === 1) this._noise(0.04, 0.05, 4200);
        for (let i = 0; i < TRIB_FLUTE.length; i++) {
          const fn = TRIB_FLUTE[i];
          if (fn.step === idx) {
            this._fluteNote(PENTATONIC[fn.note], 0.072, fn.dur);
            break;
          }
        }
      }
    }

    _schedule(fn, delayMs) {
      setTimeout(() => {
        if (this.ctx && !this.muted && this.ctx.state === 'running') fn();
      }, delayMs);
    }

    play(sfx) {
      if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime;
      switch (sfx) {
        case 'slash':
          this._noise(0.18, 0.12, 2300);
          this._pluckGuzheng(659.25, 0.095, 0.18);
          this._woodblock(1120, 0.03);
          break;
        case 'slashCrit':
          this._noise(0.28, 0.16, 3300);
          this._pluckGuzheng(880, 0.22, 0.32);
          this._chime(1174.66, 0.12, 0.28);
          this._drum(145, 0.22, 0.14);
          break;
        case 'hit':
          this._drum(165, 0.26, 0.12);
          this._noise(0.15, 0.065, 920);
          this._woodblock(420, 0.05);
          break;
        case 'swordDart':
          this._noise(0.14, 0.11, 3600);
          this._chime(1046.5, 0.08, 0.16);
          this._pluckGuzheng(739.99, 0.12, 0.22);
          break;
        case 'qiWave':
          this._noise(0.24, 0.24, 2700);
          this._fluteNote(587.33, 0.18, 0.36);
          this._pluckGuzheng(739.99, 0.17, 0.44);
          this._chime(1174.66, 0.1, 0.34);
          break;
        case 'enemyCast':
          this._noise(0.15, 0.2, 680);
          this._fluteNote(233.08, 0.11, 0.3);
          this._pluckGuzheng(311.13, 0.1, 0.32);
          break;
        case 'comboMilestone':
          this._drum(130, 0.22, 0.18);
          this._chime(587.33, 0.14, 0.42);
          this._schedule(() => this._chime(880, 0.15, 0.5), 65);
          this._schedule(() => this._chime(1174.66, 0.16, 0.65), 130);
          break;
        case 'lootDrop':
          this._chime(987.77, 0.13, 0.34);
          this._schedule(() => this._chime(1318.5, 0.1, 0.38), 55);
          break;
        case 'lootPick':
          this._chime(739.99, 0.12, 0.28);
          this._schedule(() => this._chime(880, 0.14, 0.34), 48);
          this._schedule(() => this._chime(1174.66, 0.16, 0.46), 96);
          break;
        case 'dash':
          this._noise(0.18, 0.15, 1650);
          this._fluteNote(392.0, 0.06, 0.14);
          break;
        case 'shieldOn':
          this._fluteNote(493.88, 0.19, 0.52);
          this._pluckGuzheng(880, 0.2, 0.66);
          this._chime(1174.66, 0.12, 0.58);
          break;
        case 'shieldDeflect':
          this._chime(1174.66, 0.2, 0.65);
          this._pluckGuzheng(880, 0.32, 0.72);
          this._pluckGuzheng(1174.66, 0.24, 0.82);
          this._drum(190, 0.34, 0.26);
          break;
        case 'lotusStart':
          PENTATONIC.slice(0, 5).forEach((f, idx) => {
            this._schedule(() => this._pluckGuzheng(f, 0.18, 0.8), idx * 55);
          });
          this._chime(880, 0.14, 0.8);
          break;
        case 'lotusBurst':
          this._drum(82, 0.46, 0.58);
          this._noise(0.34, 0.44, 1850);
          this._pluckGuzheng(587.33, 0.26, 0.9);
          this._pluckGuzheng(880, 0.24, 1.0);
          this._chime(1174.66, 0.16, 1.1);
          break;
        case 'thunderWarn':
          this._fluteNote(220, 0.12, 0.45);
          this._drum(110, 0.14, 0.26);
          break;
        case 'thunderStrike':
          this._drum(64, 0.56, 0.62);
          this._noise(0.46, 0.5, 780);
          this._noise(0.3, 0.24, 3400);
          break;
        case 'thunderFail':
          this._drum(70, 0.42, 0.75);
          this._pluckGuzheng(220, 0.2, 0.9);
          this._fluteNote(164.81, 0.14, 0.85);
          break;
        case 'breakthroughMinor':
          this._pluckGuzheng(440, 0.22, 0.62);
          this._schedule(() => {
            this._pluckGuzheng(587.33, 0.22, 0.82);
            this._chime(880, 0.12, 0.72);
          }, 85);
          break;
        case 'breakthroughMajor':
          [293.66, 440, 587.33, 880].forEach((f, i) => {
            this._schedule(() => {
              this._pluckGuzheng(f, 0.24, 1.45);
              if (i >= 2) this._chime(f * 2, 0.1, 1.1);
            }, i * 110);
          });
          this._drum(98, 0.36, 0.62);
          break;
        case 'pillDrink':
          this._fluteNote(659.25, 0.16, 0.4);
          this._chime(987.77, 0.12, 0.35);
          break;
        case 'craftSuccess':
          this._pluckGuzheng(587.33, 0.22, 0.72);
          this._schedule(() => {
            this._pluckGuzheng(880, 0.24, 0.92);
            this._chime(1174.66, 0.16, 0.9);
          }, 95);
          break;
        case 'herbPick':
          this._pluckGuzheng(739.99, 0.16, 0.4);
          this._chime(1108.73, 0.08, 0.3);
          break;
        case 'equipSwap':
          this._pluckGuzheng(587.33, 0.16, 0.3);
          this._noise(0.1, 0.08, 3000);
          this._chime(880, 0.09, 0.25);
          break;
        case 'npcTalk':
          this._pluckGuzheng(369.99, 0.14, 0.35);
          this._fluteNote(587.33, 0.07, 0.28);
          break;
        case 'portalWarp':
          this._fluteNote(440, 0.2, 0.62);
          this._noise(0.14, 0.4, 2400);
          this._schedule(() => {
            this._fluteNote(880, 0.22, 0.76);
            this._chime(1174.66, 0.12, 0.7);
          }, 120);
          break;
        case 'bossRoar':
          this._drum(54, 0.5, 0.7);
          this._drum(78, 0.34, 0.52);
          this._noise(0.28, 0.45, 390);
          break;
        case 'enemyDie':
          this._noise(0.18, 0.22, 1600);
          this._pluckGuzheng(493.88, 0.12, 0.35);
          this._drum(128, 0.16, 0.16);
          break;
        case 'ascendEnd':
          [293.66, 369.99, 440, 587.33, 739.99, 880].forEach((f, i) => {
            this._schedule(() => {
              this._pluckGuzheng(f, 0.22, 1.8);
              this._chime(f * 2, 0.1, 1.4);
            }, i * 130);
          });
          this._drum(82, 0.38, 0.85);
          break;
        default:
          if (t >= 0) this._pluckGuzheng(440, 0.1, 0.2);
      }
    }
  }

  XX.SoundEngine = SoundEngine;
})(typeof window !== 'undefined' ? window : globalThis);
