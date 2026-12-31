(function (root) {
  'use strict';

  const XX = (root.XiuxianGame = root.XiuxianGame || {});
  const CANVAS_W = XX.CANVAS_W || 1280;
  const CANVAS_H = XX.CANVAS_H || 720;
  const LM_W = 320;
  const LM_H = 180;

  class LightingSystem {
    constructor() {
      this.canvas = document.createElement('canvas');
      this.canvas.width = LM_W;
      this.canvas.height = LM_H;
      this.ctx = this.canvas.getContext('2d');

      this.timePreset = 'dusk';
      this.overrideMode = null; // 'storm' during tribulation
      this.elapsed = 0;

      // Camera shake & zoom punch
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
      this.camZoom = 1.0;
      this.camZoomVel = 0;
      this.flashTimer = 0;
      this.flashColor = [0.85, 0.93, 1.0];
      this.flashPeak = 0.0;

      // Ambient drifting elements
      this.motes = [];
      this.mist = [];
      this.embers = [];
      this._initAmbient();
    }

    _initAmbient() {
      this.motes = [];
      for (let i = 0; i < 42; i++) {
        this.motes.push({
          x: Math.random() * CANVAS_W,
          y: Math.random() * CANVAS_H,
          vx: -18 + Math.random() * 36,
          vy: 14 + Math.random() * 24,
          r: 1.8 + Math.random() * 3.0,
          phase: Math.random() * Math.PI * 2,
          kind: Math.random() < 0.55 ? 'petal' : 'firefly',
        });
      }
      this.mist = [
        { x: 0, y: 120, w: 680, h: 190, speed: 12, alpha: 0.085 },
        { x: 520, y: 420, w: 760, h: 220, speed: 9, alpha: 0.075 },
        { x: 900, y: 240, w: 620, h: 170, speed: 15, alpha: 0.065 },
      ];
      this.embers = [];
    }

    getEffectiveMode() {
      return this.overrideMode || this.timePreset;
    }

    getConfig() {
      const m = this.getEffectiveMode();
      return (XX.TIME_CONFIG && XX.TIME_CONFIG[m]) || XX.TIME_CONFIG.dusk;
    }

    addShake(mag) {
      this.shakeMag = Math.max(this.shakeMag, mag);
    }

    punchZoom(target) {
      if (target > this.camZoom) this.camZoom = target;
    }

    triggerFlash(duration, peak, rgb) {
      this.flashTimer = Math.max(this.flashTimer, duration || 0.12);
      this.flashPeak = Math.max(this.flashPeak, peak == null ? 0.5 : peak);
      if (rgb) this.flashColor = rgb;
    }

    getFlashValue() {
      if (this.flashTimer <= 0) return 0;
      return Math.min(1, this.flashTimer / 0.12) * this.flashPeak;
    }

    update(dt, map) {
      this.elapsed += dt;

      // Shake decay (keeps updating during hitstop for crisp punch)
      if (this.shakeMag > 0.1) {
        this.shakeX = (Math.random() - 0.5) * 2 * this.shakeMag;
        this.shakeY = (Math.random() - 0.5) * 2 * this.shakeMag;
        this.shakeMag *= Math.exp(-14 * dt);
      } else {
        this.shakeMag = 0;
        this.shakeX = 0;
        this.shakeY = 0;
      }

      // Spring return for zoom punch
      const k = 150;
      const damp = 18;
      const force = (1.0 - this.camZoom) * k;
      this.camZoomVel += force * dt;
      this.camZoomVel *= Math.exp(-damp * dt);
      this.camZoom += this.camZoomVel * dt;
      if (Math.abs(this.camZoom - 1.0) < 0.0008 && Math.abs(this.camZoomVel) < 0.004) {
        this.camZoom = 1.0;
        this.camZoomVel = 0;
      }

      if (this.flashTimer > 0) {
        this.flashTimer = Math.max(0, this.flashTimer - dt);
        if (this.flashTimer === 0) this.flashPeak = 0;
      }

      // Mist drift
      for (let i = 0; i < this.mist.length; i++) {
        const m = this.mist[i];
        m.x += m.speed * dt;
        if (m.x > CANVAS_W + 260) m.x = -m.w - 140;
      }

      // Motes / petals / fireflies
      const mode = this.getEffectiveMode();
      for (let i = 0; i < this.motes.length; i++) {
        const p = this.motes[i];
        p.phase += dt * 2.1;
        if (mode === 'storm') {
          p.x -= 190 * dt;
          p.y += 420 * dt;
        } else {
          p.x += (p.vx + Math.sin(p.phase) * 14) * dt;
          p.y += (p.vy + Math.cos(p.phase * 0.8) * 6) * dt;
        }
        if (p.y > CANVAS_H + 20) { p.y = -18; p.x = Math.random() * CANVAS_W; }
        if (p.x < -30) p.x = CANVAS_W + 20;
        if (p.x > CANVAS_W + 30) p.x = -20;
      }

      // Rising embers from campfire/furnace
      if (map && map.campfire && this.embers.length < 28 && Math.random() < dt * 14) {
        this.embers.push({
          x: map.campfire.x + (Math.random() - 0.5) * 32,
          y: map.campfire.y - 8 + (Math.random() - 0.5) * 12,
          vx: -14 + Math.random() * 28,
          vy: -(36 + Math.random() * 44),
          life: 1.0 + Math.random() * 1.1,
          maxLife: 2.1,
          size: 2 + Math.random() * 2.2,
          color: Math.random() < 0.5 ? '#ffba52' : '#ff7b2a',
        });
      }
      for (let i = this.embers.length - 1; i >= 0; i--) {
        const e = this.embers[i];
        e.life -= dt;
        e.x += (e.vx + Math.sin(this.elapsed * 5 + i) * 12) * dt;
        e.y += e.vy * dt;
        if (e.life <= 0) this.embers.splice(i, 1);
      }
    }

    drawAmbientBehindOrEmbers(sceneCtx, emissiveCtx, camX, camY, map) {
      // Subtle animated water shimmer bands on creek (2D fallback & extra liveliness)
      if (map && map.waterZones && map.waterZones.length > 0) {
        sceneCtx.save();
        for (let z = 0; z < map.waterZones.length; z++) {
          const wz = map.waterZones[z];
          const sx = wz.x - camX;
          const sy = wz.y - camY;
          if (sx + wz.w < 0 || sy + wz.h < 0 || sx > CANVAS_W || sy > CANVAS_H) continue;
          sceneCtx.fillStyle = 'rgba(130, 245, 240, 0.08)';
          for (let i = 0; i < 6; i++) {
            const py = sy + ((i * wz.h) / 6 + (this.elapsed * 18) % wz.h) % wz.h;
            const px = sx + Math.sin(this.elapsed * 1.6 + i * 1.9) * 18 + 20;
            sceneCtx.fillRect(px, py, Math.min(wz.w - 40, 80 + (i % 3) * 32), 2);
          }
        }
        sceneCtx.restore();
      }

      // Rising campfire/furnace embers (draw small bright dots in emissive too!)
      for (let i = 0; i < this.embers.length; i++) {
        const e = this.embers[i];
        const sx = e.x - camX;
        const sy = e.y - camY;
        const a = Math.max(0, Math.min(1, e.life / e.maxLife));
        sceneCtx.save();
        sceneCtx.globalAlpha = a * 0.9;
        sceneCtx.fillStyle = e.color;
        sceneCtx.beginPath();
        sceneCtx.arc(sx, sy, e.size, 0, Math.PI * 2);
        sceneCtx.fill();
        sceneCtx.restore();

        if (emissiveCtx) {
          emissiveCtx.save();
          emissiveCtx.globalAlpha = a * 0.85;
          emissiveCtx.fillStyle = e.color;
          emissiveCtx.beginPath();
          emissiveCtx.arc(sx, sy, e.size * 0.95, 0, Math.PI * 2);
          emissiveCtx.fill();
          emissiveCtx.restore();
        }
      }
    }

    drawAtmosphere(sceneCtx, map, camX, camY, dynamicLights) {
      const mode = this.getEffectiveMode();
      const cfg = this.getConfig();

      // 1. Soft drifting mountain mist layers
      sceneCtx.save();
      for (let i = 0; i < this.mist.length; i++) {
        const m = this.mist[i];
        const g = sceneCtx.createRadialGradient(
          m.x + m.w * 0.5,
          m.y + m.h * 0.5,
          20,
          m.x + m.w * 0.5,
          m.y + m.h * 0.5,
          m.w * 0.52
        );
        const col = mode === 'storm' ? '155, 130, 210' : mode === 'night' ? '115, 165, 225' : '235, 246, 242';
        g.addColorStop(0, `rgba(${col}, ${m.alpha})`);
        g.addColorStop(1, `rgba(${col}, 0)`);
        sceneCtx.fillStyle = g;
        sceneCtx.fillRect(m.x, m.y, m.w, m.h);
      }
      sceneCtx.restore();

      // 2. Day diagonal god rays
      if (cfg.godRays) {
        sceneCtx.save();
        sceneCtx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 3; i++) {
          const rx = 240 + i * 360 + Math.sin(this.elapsed * 0.35 + i) * 30;
          const g = sceneCtx.createLinearGradient(rx, 0, rx - 180, CANVAS_H);
          g.addColorStop(0, 'rgba(255, 246, 200, 0.08)');
          g.addColorStop(1, 'rgba(255, 246, 200, 0)');
          sceneCtx.fillStyle = g;
          sceneCtx.beginPath();
          sceneCtx.moveTo(rx, 0);
          sceneCtx.lineTo(rx + 120, 0);
          sceneCtx.lineTo(rx - 140, CANVAS_H);
          sceneCtx.lineTo(rx - 280, CANVAS_H);
          sceneCtx.closePath();
          sceneCtx.fill();
        }
        sceneCtx.restore();
      }

      // 3. 320x180 lightmap (cuts warm lantern/spirit pools out of ambient darkness)
      const lctx = this.ctx;
      lctx.clearRect(0, 0, LM_W, LM_H);
      lctx.globalCompositeOperation = 'source-over';
      lctx.fillStyle = cfg.ambient;
      lctx.fillRect(0, 0, LM_W, LM_H);

      const sx = LM_W / CANVAS_W;
      const sy = LM_H / CANVAS_H;
      const lights = dynamicLights || [];

      if (mode !== 'day') {
        lctx.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < lights.length; i++) {
          const lt = lights[i];
          const lx = (lt.x - camX) * sx;
          const ly = (lt.y - camY) * sy;
          const lr = lt.r * sx * (cfg.lightMult || 1);
          if (lx + lr < 0 || ly + lr < 0 || lx - lr > LM_W || ly - lr > LM_H) continue;
          const g = lctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
          g.addColorStop(0, `rgba(0,0,0,${Math.min(1, lt.intensity * 0.9)})`);
          g.addColorStop(0.55, `rgba(0,0,0,${Math.min(1, lt.intensity * 0.42)})`);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          lctx.fillStyle = g;
          lctx.beginPath();
          lctx.arc(lx, ly, lr, 0, Math.PI * 2);
          lctx.fill();
        }
        lctx.globalCompositeOperation = 'source-over';
        sceneCtx.drawImage(this.canvas, 0, 0, CANVAS_W, CANVAS_H);
      }

      // Soft scene tint & colored additive glow pools (on sceneCanvas ONLY, never emissiveCanvas!)
      if (cfg.tint) {
        sceneCtx.fillStyle = cfg.tint;
        sceneCtx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }
      sceneCtx.save();
      sceneCtx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < lights.length; i++) {
        const lt = lights[i];
        const lx = lt.x - camX;
        const ly = lt.y - camY;
        const r = lt.r * 0.85;
        if (lx + r < 0 || ly + r < 0 || lx - r > CANVAS_W || ly - r > CANVAS_H) continue;
        const g = sceneCtx.createRadialGradient(lx, ly, 2, lx, ly, r);
        g.addColorStop(0, lt.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        sceneCtx.globalAlpha = lt.intensity * (mode === 'day' ? 0.14 : 0.24);
        sceneCtx.fillStyle = g;
        sceneCtx.beginPath();
        sceneCtx.arc(lx, ly, r, 0, Math.PI * 2);
        sceneCtx.fill();
      }
      sceneCtx.restore();

      // 4. Falling petals / night fireflies / storm rain streaks
      sceneCtx.save();
      for (let i = 0; i < this.motes.length; i++) {
        const p = this.motes[i];
        if (mode === 'storm') {
          sceneCtx.strokeStyle = 'rgba(182, 168, 255, 0.34)';
          sceneCtx.lineWidth = 1.2;
          sceneCtx.beginPath();
          sceneCtx.moveTo(p.x, p.y);
          sceneCtx.lineTo(p.x - 10, p.y + 22);
          sceneCtx.stroke();
        } else if (cfg.fireflies && p.kind === 'firefly') {
          const glow = 0.4 + 0.6 * Math.abs(Math.sin(p.phase * 1.4));
          sceneCtx.fillStyle = mode === 'night' ? '#8ef5ff' : '#ffd876';
          sceneCtx.globalAlpha = glow * 0.72;
          sceneCtx.beginPath();
          sceneCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          sceneCtx.fill();
        } else {
          sceneCtx.globalAlpha = 0.5;
          sceneCtx.fillStyle = map && map.ambientTint === 'spiritDust' ? '#b8f7ff' : '#ffd4dc';
          sceneCtx.beginPath();
          sceneCtx.ellipse(p.x, p.y, p.r * 1.4, p.r * 0.75, p.phase, 0, Math.PI * 2);
          sceneCtx.fill();
        }
      }
      sceneCtx.restore();
    }
  }

  XX.LightingSystem = LightingSystem;
})(typeof window !== 'undefined' ? window : globalThis);
