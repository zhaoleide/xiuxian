(function (root) {
  'use strict';

  const WX = (root.WuxiaGame = root.WuxiaGame || {});
  const CANVAS_W = WX.CANVAS_W;
  const CANVAS_H = WX.CANVAS_H;

  function makeCanvas(w, h) {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function makeGlow(size, stops) {
    const c = makeCanvas(size, size);
    if (!c) return null;
    const ctx = c.getContext('2d');
    const r = size * 0.5;
    const g = ctx.createRadialGradient(r, r, 0, r, r, r);
    for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return c;
  }

  class WuxiaLighting {
    constructor() {
      this.ready = typeof document !== 'undefined';
      this.time = 0;
      this.preset = 'dusk';

      this.shakeTime = 0;
      this.shakeDuration = 0;
      this.shakeIntensity = 0;
      this.shakeX = 0;
      this.shakeY = 0;

      this.particles = [];
      for (let i = 0; i < 38; i++) {
        this.particles.push({
          x: Math.random() * CANVAS_W,
          y: Math.random() * CANVAS_H,
          vx: -18 - Math.random() * 24,
          vy: 14 + Math.random() * 20,
          phase: Math.random() * Math.PI * 2,
          rot: Math.random() * Math.PI * 2,
          size: 2.4 + Math.random() * 2.6,
          kind: i < 14 ? 'petal' : i < 24 ? 'leaf' : 'firefly',
        });
      }

      if (!this.ready) return;

      this.glows = {
        lanternAmber: makeGlow(128, [
          [0, 'rgba(255, 224, 138, 0.9)'],
          [0.35, 'rgba(255, 148, 56, 0.38)'],
          [1, 'rgba(220, 80, 15, 0)'],
        ]),
        qiCyan: makeGlow(128, [
          [0, 'rgba(205, 255, 250, 0.92)'],
          [0.38, 'rgba(72, 220, 212, 0.42)'],
          [1, 'rgba(20, 120, 145, 0)'],
        ]),
        lotusGold: makeGlow(128, [
          [0, 'rgba(255, 248, 194, 0.92)'],
          [0.42, 'rgba(245, 198, 72, 0.42)'],
          [1, 'rgba(180, 110, 20, 0)'],
        ]),
        fireRed: makeGlow(128, [
          [0, 'rgba(255, 232, 165, 0.92)'],
          [0.32, 'rgba(255, 102, 36, 0.52)'],
          [1, 'rgba(190, 25, 10, 0)'],
        ]),
        crimsonBoss: makeGlow(128, [
          [0, 'rgba(255, 130, 110, 0.85)'],
          [0.45, 'rgba(200, 35, 25, 0.32)'],
          [1, 'rgba(120, 10, 10, 0)'],
        ]),
        purpleLoot: makeGlow(128, [
          [0, 'rgba(255, 240, 255, 0.92)'],
          [0.4, 'rgba(195, 110, 255, 0.48)'],
          [1, 'rgba(110, 30, 180, 0)'],
        ]),
        punch: makeGlow(128, [
          [0, 'rgba(0,0,0,1)'],
          [0.45, 'rgba(0,0,0,0.72)'],
          [0.8, 'rgba(0,0,0,0.2)'],
          [1, 'rgba(0,0,0,0)'],
        ]),
      };

      this.vignette = makeCanvas(CANVAS_W, CANVAS_H);
      if (this.vignette) {
        const vctx = this.vignette.getContext('2d');
        const vg = vctx.createRadialGradient(CANVAS_W * 0.5, CANVAS_H * 0.5, 420, CANVAS_W * 0.5, CANVAS_H * 0.5, 780);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, 'rgba(12, 10, 16, 0.32)');
        vctx.fillStyle = vg;
        vctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }

      this.lmW = 320;
      this.lmH = 180;
      this.lightCanvas = makeCanvas(this.lmW, this.lmH);
      this.lightCtx = this.lightCanvas ? this.lightCanvas.getContext('2d') : null;
    }

    setPreset(name) {
      if (WX.TIME_CONFIG[name]) this.preset = name;
      return this.preset;
    }

    cyclePreset() {
      const idx = WX.TIME_PRESETS.indexOf(this.preset);
      return this.setPreset(WX.TIME_PRESETS[(idx + 1) % WX.TIME_PRESETS.length]);
    }

    triggerShake(intensity, duration) {
      if (intensity >= this.shakeIntensity || this.shakeTime <= 0) {
        this.shakeIntensity = intensity;
        this.shakeDuration = duration || 0.14;
        this.shakeTime = this.shakeDuration;
      }
    }

    clearShake() {
      this.shakeTime = 0;
      this.shakeIntensity = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }

    update(dt) {
      this.time += dt;
      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
        const fade = this.shakeDuration > 0 ? this.shakeTime / this.shakeDuration : 0;
        const mag = this.shakeIntensity * fade;
        this.shakeX = (Math.random() * 2 - 1) * mag;
        this.shakeY = (Math.random() * 2 - 1) * mag;
      } else {
        this.shakeX = 0;
        this.shakeY = 0;
        this.shakeIntensity = 0;
      }

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        if (p.kind === 'firefly') {
          p.x += Math.sin(this.time * 0.8 + p.phase) * 16 * dt;
          p.y += Math.cos(this.time * 1.1 + p.phase) * 12 * dt;
        } else {
          p.x += (p.vx + Math.sin(this.time * 1.4 + p.phase) * 14) * dt;
          p.y += p.vy * dt;
          p.rot += dt * 1.9;
        }
        if (p.x < -16) p.x = CANVAS_W + 16;
        if (p.x > CANVAS_W + 16) p.x = -16;
        if (p.y > CANVAS_H + 16) p.y = -16;
        if (p.y < -16) p.y = CANVAS_H + 16;
      }
    }

    renderLightmapAndGlows(ctx, lights, camX) {
      if (!this.ready) return;
      const cfg = WX.TIME_CONFIG[this.preset];
      const pulse = 0.94 + 0.06 * Math.sin(this.time * 4.8);

      if (this.lightCtx && this.lightCanvas && this.preset !== 'day') {
        const lctx = this.lightCtx;
        const sx = this.lmW / CANVAS_W;
        const sy = this.lmH / CANVAS_H;

        lctx.save();
        lctx.globalCompositeOperation = 'source-over';
        lctx.clearRect(0, 0, this.lmW, this.lmH);
        lctx.fillStyle = cfg.ambient;
        lctx.fillRect(0, 0, this.lmW, this.lmH);

        lctx.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < lights.length; i++) {
          const lt = lights[i];
          const lx = (lt.sx + this.shakeX) * sx;
          const ly = (lt.sy + this.shakeY) * sy;
          const lr = lt.r * pulse * sx * cfg.lightMult;
          if (lx + lr < 0 || lx - lr > this.lmW || ly + lr < 0 || ly - lr > this.lmH) continue;
          lctx.drawImage(this.glows.punch, lx - lr, ly - lr, lr * 2, lr * 2);
        }
        lctx.restore();

        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(this.lightCanvas, 0, 0, CANVAS_W, CANVAS_H);
        ctx.restore();
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < lights.length; i++) {
        const lt = lights[i];
        const tex = this.glows[lt.kind] || this.glows.lanternAmber;
        const r = lt.r * (0.85 + 0.15 * pulse);
        ctx.globalAlpha = (lt.alpha != null ? lt.alpha : 0.28) * (this.preset === 'day' ? 0.45 : 1.0);
        ctx.drawImage(tex, lt.sx + this.shakeX - r, lt.sy + this.shakeY - r, r * 2, r * 2);
      }

      if (cfg.godRays) {
        const rays = [
          { x: 240, w: 160, a: 0.08 },
          { x: 650, w: 210, a: 0.07 },
          { x: 1050, w: 145, a: 0.065 },
        ];
        for (let i = 0; i < rays.length; i++) {
          const ry = rays[i];
          const rx = (((ry.x - camX * 0.12) % 1400) + 1400) % 1400 - 120;
          const b = 0.78 + 0.22 * Math.sin(this.time * 0.9 + i * 2);
          ctx.globalAlpha = ry.a * b;
          ctx.fillStyle = '#fff0b8';
          ctx.beginPath();
          ctx.moveTo(rx, 0);
          ctx.lineTo(rx + ry.w, 0);
          ctx.lineTo(rx + ry.w - 220, CANVAS_H);
          ctx.lineTo(rx - 220, CANVAS_H);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }

    renderAtmosphere(ctx) {
      if (!this.ready) return;
      const cfg = WX.TIME_CONFIG[this.preset];

      ctx.save();
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        if (p.kind === 'firefly') {
          if (!cfg.fireflies) continue;
          const flicker = Math.max(0, 0.35 + 0.65 * Math.sin(this.time * 3.5 + p.phase));
          ctx.globalAlpha = flicker * 0.8;
          ctx.fillStyle = i % 3 === 0 ? '#a8fff0' : '#ffe885';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'petal') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = this.preset === 'night' ? 0.35 : 0.78;
          ctx.fillStyle = '#ffc7d4';
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 1.4, p.size * 0.75, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = this.preset === 'night' ? 0.28 : 0.65;
          ctx.fillStyle = '#73b358';
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 1.8, p.size * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = cfg.tint;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.restore();

      if (this.vignette) {
        ctx.save();
        ctx.drawImage(this.vignette, 0, 0);
        ctx.restore();
      }
    }
  }

  WX.WuxiaLighting = WuxiaLighting;
})(typeof window !== 'undefined' ? window : globalThis);
