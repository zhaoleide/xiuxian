(function (root) {
  'use strict';

  const MG = (root.MarioGame = root.MarioGame || {});
  const VIEW_W = MG.VIEW_W;
  const VIEW_H = MG.VIEW_H;
  const TILE = MG.TILE;

  function makeCanvas(w, h) {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function createGlowTexture(size, stops) {
    const c = makeCanvas(size, size);
    if (!c) return null;
    const ctx = c.getContext('2d');
    const r = size * 0.5;
    const g = ctx.createRadialGradient(r, r, 0, r, r, r);
    for (let i = 0; i < stops.length; i++) {
      g.addColorStop(stops[i][0], stops[i][1]);
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return c;
  }

  class LightingSystem {
    constructor() {
      this.ready = typeof document !== 'undefined';
      this.enabled = true;
      this.time = 0;

      // Shake state (pure visual camera offset)
      this.shakeTime = 0;
      this.shakeDuration = 0;
      this.shakeIntensity = 0;
      this.shakeX = 0;
      this.shakeY = 0;

      // Dynamic shockwave rings
      this.shockwaves = [];

      // Ambient drifting motes & leaves (logical world/screen coords)
      this.motes = [];
      for (let i = 0; i < 24; i++) {
        this.motes.push({
          x: Math.random() * VIEW_W,
          y: Math.random() * (VIEW_H - 36),
          r: 0.7 + Math.random() * 1.4,
          speedX: -4 - Math.random() * 8,
          speedY: -2 + Math.random() * 7,
          phase: Math.random() * Math.PI * 2,
          isLeaf: i < 4,
          rot: Math.random() * Math.PI * 2,
        });
      }

      if (!this.ready) return;

      // Pre-cached soft radial glow textures (zero per-frame gradient allocs)
      this.glows = {
        warmGold: createGlowTexture(128, [
          [0, 'rgba(255, 232, 145, 0.92)'],
          [0.35, 'rgba(255, 190, 75, 0.42)'],
          [1, 'rgba(255, 150, 40, 0)'],
        ]),
        fireOrange: createGlowTexture(128, [
          [0, 'rgba(255, 240, 175, 0.95)'],
          [0.3, 'rgba(255, 118, 32, 0.56)'],
          [0.7, 'rgba(255, 50, 10, 0.14)'],
          [1, 'rgba(200, 20, 0, 0)'],
        ]),
        emerald: createGlowTexture(128, [
          [0, 'rgba(180, 255, 190, 0.9)'],
          [0.4, 'rgba(60, 220, 100, 0.35)'],
          [1, 'rgba(20, 140, 60, 0)'],
        ]),
        cyan: createGlowTexture(128, [
          [0, 'rgba(190, 248, 255, 0.88)'],
          [0.4, 'rgba(65, 195, 255, 0.34)'],
          [1, 'rgba(15, 100, 180, 0)'],
        ]),
        white: createGlowTexture(128, [
          [0, 'rgba(255, 255, 255, 0.92)'],
          [0.35, 'rgba(255, 248, 220, 0.35)'],
          [1, 'rgba(255, 240, 200, 0)'],
        ]),
        punch: createGlowTexture(128, [
          [0, 'rgba(0, 0, 0, 1)'],
          [0.45, 'rgba(0, 0, 0, 0.72)'],
          [0.78, 'rgba(0, 0, 0, 0.25)'],
          [1, 'rgba(0, 0, 0, 0)'],
        ]),
        shadow: createGlowTexture(64, [
          [0, 'rgba(20, 14, 18, 0.55)'],
          [0.6, 'rgba(20, 14, 18, 0.22)'],
          [1, 'rgba(20, 14, 18, 0)'],
        ]),
      };

      // Pre-cached screen vignette (1200x720 rendered once)
      const scale = MG.RENDER_SCALE || 3;
      this.vignette = makeCanvas(VIEW_W * scale, VIEW_H * scale);
      if (this.vignette) {
        const vctx = this.vignette.getContext('2d');
        const vw = this.vignette.width;
        const vh = this.vignette.height;
        const vg = vctx.createRadialGradient(
          vw * 0.5,
          vh * 0.48,
          vw * 0.34,
          vw * 0.5,
          vh * 0.5,
          vw * 0.64
        );
        vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
        vg.addColorStop(1, 'rgba(18, 16, 30, 0.34)');
        vctx.fillStyle = vg;
        vctx.fillRect(0, 0, vw, vh);
      }

      // Reusable offscreen underground lightmap (300x180 — fast & silky smooth)
      this.lmW = 300;
      this.lmH = 180;
      this.lightCanvas = makeCanvas(this.lmW, this.lmH);
      this.lightCtx = this.lightCanvas ? this.lightCanvas.getContext('2d') : null;
    }

    triggerShake(intensity, duration) {
      if (!this.enabled) return;
      if (intensity >= this.shakeIntensity || this.shakeTime <= 0) {
        this.shakeIntensity = intensity;
        this.shakeDuration = duration || 0.14;
        this.shakeTime = this.shakeDuration;
      }
    }

    spawnShockwave(x, y, maxR, color) {
      if (!this.enabled) return;
      this.shockwaves.push({
        x,
        y,
        r: 2,
        maxR: maxR || 20,
        color: color || 'rgba(255, 240, 175, 0.85)',
        life: 0.24,
        maxLife: 0.24,
      });
    }

    clearFx() {
      this.shockwaves.length = 0;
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

      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.life -= dt;
        const t = 1 - Math.max(0, sw.life / sw.maxLife);
        sw.r = 2 + (sw.maxR - 2) * (1 - (1 - t) * (1 - t));
        if (sw.life <= 0) this.shockwaves.splice(i, 1);
      }

      for (let i = 0; i < this.motes.length; i++) {
        const m = this.motes[i];
        m.x += m.speedX * dt;
        m.y += (m.speedY + Math.sin(this.time * 1.6 + m.phase) * 5) * dt;
        if (m.isLeaf) m.rot += dt * 2.2;
        if (m.x < -8) m.x = VIEW_W + 8;
        if (m.y < -8) m.y = VIEW_H - 36;
        if (m.y > VIEW_H - 30) m.y = -6;
      }
    }

    renderOverworldSky(ctx, camX) {
      if (!this.ready) return;
      // Rich golden-hour storybook sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      sky.addColorStop(0, '#3e7de8');
      sky.addColorStop(0.52, '#73b3ff');
      sky.addColorStop(0.84, '#b8ddff');
      sky.addColorStop(1, '#ffe6b8');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      if (!this.enabled) return;

      // Soft warm sun orb with gentle breathing corona
      const sunX = 326 - (camX * 0.03) % 40;
      const sunY = 44;
      const pulse = 1 + Math.sin(this.time * 1.1) * 0.04;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.7;
      ctx.drawImage(this.glows.warmGold, sunX - 72 * pulse, sunY - 72 * pulse, 144 * pulse, 144 * pulse);
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = '#fff9d6';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 13.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    renderGodRays(ctx, camX) {
      if (!this.ready || !this.enabled) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const rays = [
        { x: 90, w: 62, alpha: 0.085 },
        { x: 225, w: 88, alpha: 0.075 },
        { x: 350, w: 54, alpha: 0.07 },
      ];
      for (let i = 0; i < rays.length; i++) {
        const r = rays[i];
        const rx = (((r.x - camX * 0.14) % 480) + 480) % 480 - 40;
        const breathe = 0.78 + 0.22 * Math.sin(this.time * 0.9 + i * 2.1);
        const grad = ctx.createLinearGradient(rx, 0, rx - 55, VIEW_H);
        grad.addColorStop(0, 'rgba(255, 240, 178, ' + (r.alpha * breathe).toFixed(3) + ')');
        grad.addColorStop(0.75, 'rgba(255, 224, 150, ' + (r.alpha * breathe * 0.45).toFixed(3) + ')');
        grad.addColorStop(1, 'rgba(255, 210, 120, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(rx, 0);
        ctx.lineTo(rx + r.w, 0);
        ctx.lineTo(rx + r.w - 86, VIEW_H);
        ctx.lineTo(rx - 86, VIEW_H);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    renderUndergroundBackdrop(ctx) {
      if (!this.ready) return;
      const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      g.addColorStop(0, '#091426');
      g.addColorStop(0.55, '#10243d');
      g.addColorStop(1, '#0b1829');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Subtle painted stalactites & background cave arches
      ctx.save();
      ctx.fillStyle = 'rgba(20, 46, 74, 0.55)';
      for (let i = 0; i < 9; i++) {
        const bx = i * 52 + 12;
        const len = 18 + ((i * 17) % 24);
        ctx.beginPath();
        ctx.moveTo(bx - 12, 16);
        ctx.quadraticCurveTo(bx - 3, 16 + len * 0.7, bx, 16 + len);
        ctx.quadraticCurveTo(bx + 3, 16 + len * 0.7, bx + 12, 16);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    renderAmbientMotes(ctx, theme) {
      if (!this.ready || !this.enabled) return;
      ctx.save();
      for (let i = 0; i < this.motes.length; i++) {
        const m = this.motes[i];
        const flicker = 0.45 + 0.55 * Math.sin(this.time * 2.4 + m.phase);
        if (theme === 'underground') {
          if (m.isLeaf) continue;
          ctx.globalAlpha = flicker * 0.65;
          ctx.fillStyle = i % 2 === 0 ? '#7de8ff' : '#ffe885';
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r * 0.85, 0, Math.PI * 2);
          ctx.fill();
        } else if (m.isLeaf) {
          ctx.save();
          ctx.translate(m.x, m.y);
          ctx.rotate(m.rot);
          ctx.globalAlpha = 0.72;
          ctx.fillStyle = i % 2 === 0 ? '#5fd44c' : '#8ef054';
          ctx.beginPath();
          ctx.ellipse(0, 0, 2.8, 1.3, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.globalAlpha = flicker * 0.45;
          ctx.fillStyle = '#fff5c2';
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    drawContactShadow(ctx, scene, cx, footY, width) {
      if (!this.ready || !this.enabled) return;
      const col = Math.floor(cx / TILE);
      if (col < 0 || col >= scene.cols) return;
      const startRow = Math.max(0, Math.floor((footY - 2) / TILE));
      let groundY = null;
      for (let r = startRow; r < Math.min(scene.rows, startRow + 9); r++) {
        if (MG.isSolidTile(scene.grid[r][col])) {
          groundY = r * TILE;
          break;
        }
      }
      if (groundY === null) return;
      const dist = Math.max(0, groundY - footY);
      if (dist > 110) return;
      const factor = 1 - dist / 110;
      const sw = width * (0.45 + 0.55 * factor);
      const sh = 4.2 * (0.55 + 0.45 * factor);

      ctx.save();
      ctx.globalAlpha = 0.62 * factor * factor;
      ctx.drawImage(this.glows.shadow, cx - sw * 0.5, groundY - sh * 0.5 + 0.4, sw, sh);
      ctx.restore();
    }

    renderWorldGlows(ctx, engine, camX) {
      if (!this.ready || !this.enabled) return;
      const scene = engine.scene;
      const pulse = 0.92 + 0.08 * Math.sin(this.time * 5.2);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Question blocks warm shimmer
      const cStart = Math.max(0, Math.floor(camX / TILE));
      const cEnd = Math.min(scene.cols - 1, Math.ceil((camX + VIEW_W) / TILE));
      ctx.globalAlpha = 0.22 * pulse;
      for (let r = 0; r < scene.rows; r++) {
        for (let c = cStart; c <= cEnd; c++) {
          if (scene.grid[r][c] === MG.TILES.QUESTION) {
            ctx.drawImage(this.glows.warmGold, c * TILE - 8, r * TILE - 8, 32, 32);
          }
        }
      }

      // Coins gentle sparkle halo
      ctx.globalAlpha = scene.theme === 'underground' ? 0.32 : 0.18;
      for (let i = 0; i < engine.worldCoins.length; i++) {
        const wc = engine.worldCoins[i];
        if (wc.collected) continue;
        if (wc.x + 24 < camX || wc.x - 16 > camX + VIEW_W) continue;
        ctx.drawImage(this.glows.warmGold, wc.x - 8, wc.y - 8, 32, 32);
      }

      // Powerups aura
      for (let i = 0; i < engine.powerups.length; i++) {
        const pu = engine.powerups[i];
        const tex =
          pu.type === 'oneUp'
            ? this.glows.emerald
            : pu.type === 'flower'
              ? this.glows.fireOrange
              : this.glows.warmGold;
        ctx.globalAlpha = 0.36 * pulse;
        ctx.drawImage(tex, pu.x - 15, pu.y - 15, 44, 44);
      }

      // Fireballs vibrant orange illumination
      for (let i = 0; i < engine.fireballs.length; i++) {
        const fb = engine.fireballs[i];
        const size = fb.pop ? 56 : 38;
        ctx.globalAlpha = fb.pop ? 0.65 : 0.56;
        ctx.drawImage(this.glows.fireOrange, fb.x + 4 - size * 0.5, fb.y + 4 - size * 0.5, size, size);
      }

      // Star power rainbow hero glow
      if (engine.player && engine.player.starTimer > 0) {
        const p = engine.player;
        const glowKey = Math.floor(this.time * 12) % 3 === 0 ? 'warmGold' : Math.floor(this.time * 12) % 3 === 1 ? 'emerald' : 'cyan';
        ctx.globalAlpha = 0.48;
        ctx.drawImage(this.glows[glowKey], p.x + p.w * 0.5 - 30, p.y + p.h * 0.5 - 30, 60, 60);
      }

      // Checkpoint active lantern halo
      if (scene.checkpoint && scene.checkpoint.activated) {
        ctx.globalAlpha = 0.38 * pulse;
        ctx.drawImage(this.glows.emerald, scene.checkpoint.col * TILE - 16, scene.checkpoint.row * TILE - 48, 38, 38);
      }

      ctx.restore();
    }

    renderShockwaves(ctx) {
      if (!this.ready || !this.enabled || this.shockwaves.length === 0) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.shockwaves.length; i++) {
        const sw = this.shockwaves[i];
        const alpha = Math.max(0, sw.life / sw.maxLife);
        ctx.globalAlpha = alpha * 0.72;
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 1.6 * alpha + 0.5;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Dynamic offscreen lightmap exclusively for the underground coin cavern
    renderUndergroundLightmap(ctx, engine, camX, shakeX, shakeY) {
      if (!this.ready || !this.enabled || !this.lightCtx || !this.lightCanvas) return;
      const lctx = this.lightCtx;
      const sx = this.lmW / VIEW_W;
      const sy = this.lmH / VIEW_H;
      const ox = shakeX || 0;
      const oy = shakeY || 0;
      const pulse = 0.94 + 0.06 * Math.sin(this.time * 4.5);

      lctx.save();
      lctx.globalCompositeOperation = 'source-over';
      lctx.clearRect(0, 0, this.lmW, this.lmH);
      lctx.fillStyle = 'rgba(7, 14, 34, 0.72)';
      lctx.fillRect(0, 0, this.lmW, this.lmH);

      lctx.globalCompositeOperation = 'destination-out';
      const punch = (wx, wy, rad) => {
        const lx = (wx - camX + ox) * sx;
        const ly = (wy + oy) * sy;
        const lr = rad * sx;
        if (lx + lr < 0 || lx - lr > this.lmW) return;
        lctx.drawImage(this.glows.punch, lx - lr, ly - lr, lr * 2, lr * 2);
      };

      // Player lantern cone
      if (engine.player) {
        punch(engine.player.x + engine.player.w * 0.5, engine.player.y + engine.player.h * 0.4, 96 * pulse);
      }
      // Coins shimmer pools
      for (let i = 0; i < engine.worldCoins.length; i++) {
        const wc = engine.worldCoins[i];
        if (!wc.collected) punch(wc.x + 8, wc.y + 8, 34);
      }
      // Fireballs big dynamic glow
      for (let i = 0; i < engine.fireballs.length; i++) {
        const fb = engine.fireballs[i];
        punch(fb.x + 4, fb.y + 4, fb.pop ? 72 : 58);
      }
      // Warp pipe exit glow
      if (engine.scene.warps) {
        for (let i = 0; i < engine.scene.warps.length; i++) {
          const w = engine.scene.warps[i];
          punch((w.col + 1) * TILE, w.topRow * TILE, 54 * pulse);
        }
      }
      lctx.restore();

      // Composite shadow lightmap softly onto main logical canvas
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.lightCanvas, 0, 0, VIEW_W, VIEW_H);
      ctx.restore();
    }

    renderPostOverlay(ctx, theme, canvasW, canvasH) {
      if (!this.ready || !this.enabled) return;
      ctx.save();
      // Subtle atmospheric golden tint on overworld
      if (theme === 'overworld') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.045;
        ctx.fillStyle = '#ffd27d';
        ctx.fillRect(0, 0, canvasW, canvasH);
      }
      ctx.restore();

      // Film-soft edge vignette
      if (this.vignette) {
        ctx.save();
        ctx.drawImage(this.vignette, 0, 0, canvasW, canvasH);
        ctx.restore();
      }
    }
  }

  MG.LightingSystem = LightingSystem;
})(typeof window !== 'undefined' ? window : globalThis);
