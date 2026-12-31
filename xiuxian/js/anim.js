(function (root) {
  'use strict';

  const XX = (root.XiuxianGame = root.XiuxianGame || {});
  const PB = XX.PLAYER_BASE || { SPEED: 245, DASH_SPEED: 640, DRAW_H: 122 };
  const clamp = XX.clamp || ((v, lo, hi) => (v < lo ? lo : v > hi ? hi : v));

  const ACCEL = 1900;
  const DECEL = 1750;
  const SPRING_K = 240;
  const SPRING_DAMP = 18;
  const TURN_DUR = 0.068;
  const LUNGE_DECAY = 14;
  const RIBBON_NODES = 6;
  const RIBBON_SEG = 9;

  function makeRibbon(x, y) {
    const nodes = [];
    for (let i = 0; i < RIBBON_NODES; i++) {
      nodes.push({ x: x - i * RIBBON_SEG, y, px: x - i * RIBBON_SEG, py: y });
    }
    return nodes;
  }

  function createHeroAnimState() {
    return {
      vx: 0,
      vy: 0,
      lungeVx: 0,
      lungeVy: 0,
      lastFacing: 1,
      turnTimer: 0,
      turnScaleX: 1,
      springSX: 1,
      springSY: 1,
      springVx: 0,
      springVy: 0,
      stridePhase: 0,
      lastStepHalf: 0,
      atkTime: 0,
      atkDur: 0,
      atkStep: 1,
      atkAngle: 0,
      atkKind: 'slash',
      castTimer: 0,
      castDur: 0.24,
      meditateBlend: 0,
      wasDashing: false,
      ribbons: [makeRibbon(0, 0), makeRibbon(0, 0)],
      ribbonsInit: false,
    };
  }

  function punchSquash(anim, sx, sy) {
    if (!anim) return;
    anim.springSX = sx;
    anim.springSY = sy;
    anim.springVx = 0;
    anim.springVy = 0;
  }

  function startAttackAnim(anim, step, dur, angle, lungeSpeed) {
    if (!anim) return;
    anim.atkTime = 0;
    anim.atkDur = dur || (step === 3 ? 0.36 : 0.30);
    anim.atkStep = step || 1;
    anim.atkAngle = angle || 0;
    anim.atkKind = 'slash';
    const spd = lungeSpeed == null ? (step === 3 ? 280 : 145) : lungeSpeed;
    anim.lungeVx = Math.cos(anim.atkAngle) * spd;
    anim.lungeVy = Math.sin(anim.atkAngle) * spd * 0.72;
    // Slight anticipation coil immediately on press
    if (step === 3) punchSquash(anim, 0.90, 1.12);
    else if (step === 2) punchSquash(anim, 1.07, 0.93);
    else punchSquash(anim, 0.92, 1.07);
  }

  function startCastAnim(anim, dur) {
    if (!anim) return;
    anim.castDur = dur || 0.26;
    anim.castTimer = anim.castDur;
    punchSquash(anim, 0.92, 1.09);
  }

  function _spawnFootDust(engine, x, y, vx, vy, count) {
    if (!engine || !engine.particles) return;
    const speed = Math.hypot(vx, vy) || 1;
    for (let i = 0; i < count; i++) {
      engine.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y - 2 + (Math.random() - 0.5) * 4,
        vx: -(vx / speed) * (24 + Math.random() * 28) + (Math.random() - 0.5) * 26,
        vy: -(10 + Math.random() * 22),
        size: 3 + Math.random() * 3.5,
        color: engine.mapId === 'qingyun_sect' ? 'rgba(206, 224, 232, 0.65)' : 'rgba(222, 206, 174, 0.62)',
        life: 0.34 + Math.random() * 0.16,
        maxLife: 0.5,
        emissive: false,
      });
    }
  }

  function _resetRibbonsToHero(anim, px, py, facing) {
    const anchors = [
      { x: px - facing * 8, y: py - 78 },
      { x: px + facing * 4, y: py - 68 },
    ];
    for (let r = 0; r < 2; r++) {
      const a = anchors[r];
      const nodes = anim.ribbons[r];
      for (let i = 0; i < nodes.length; i++) {
        nodes[i].x = a.x - facing * i * RIBBON_SEG;
        nodes[i].y = a.y + i * 3;
        nodes[i].px = nodes[i].x;
        nodes[i].py = nodes[i].y;
      }
    }
    anim.ribbonsInit = true;
  }

  function _updateRibbons(dt, anim, px, py, facing, elapsed, levitate) {
    if (!anim.ribbonsInit) {
      _resetRibbonsToHero(anim, px, py - levitate, facing);
      return;
    }
    // Reset cleanly if player teleported across map
    if (Math.hypot(anim.ribbons[0][0].x - px, anim.ribbons[0][0].y - (py - 78 - levitate)) > 200) {
      _resetRibbonsToHero(anim, px, py - levitate, facing);
      return;
    }

    const seatDrop = 18 * (anim.meditateBlend || 0);
    const anchors = [
      { x: px - facing * 9, y: py - (80 - seatDrop) - levitate },
      { x: px + facing * 4, y: py - (70 - seatDrop * 0.9) - levitate },
    ];
    const windX = -facing * 42 - anim.vx * 0.35 + Math.sin(elapsed * 2.7) * 28;
    const damp = 0.86;
    const dt2 = dt * dt;

    for (let r = 0; r < 2; r++) {
      const nodes = anim.ribbons[r];
      const phaseOff = r * 1.7;
      nodes[0].x = anchors[r].x;
      nodes[0].y = anchors[r].y;
      nodes[0].px = nodes[0].x;
      nodes[0].py = nodes[0].y;

      for (let i = 1; i < nodes.length; i++) {
        const n = nodes[i];
        const nvx = (n.x - n.px) * damp;
        const nvy = (n.y - n.py) * damp;
        n.px = n.x;
        n.py = n.y;
        const flutterY = Math.sin(elapsed * 5.2 + i * 0.9 + phaseOff) * 52 + (r === 0 ? -18 : 26);
        n.x += nvx + windX * dt2 * 6.5;
        n.y += nvy + flutterY * dt2 * 5.0;
      }

      // Distance constraint iterations
      for (let iter = 0; iter < 3; iter++) {
        nodes[0].x = anchors[r].x;
        nodes[0].y = anchors[r].y;
        for (let i = 1; i < nodes.length; i++) {
          const prev = nodes[i - 1];
          const cur = nodes[i];
          const dx = cur.x - prev.x;
          const dy = cur.y - prev.y;
          const d = Math.hypot(dx, dy) || 0.001;
          const diff = (d - RIBBON_SEG) / d;
          if (i === 1) {
            cur.x -= dx * diff;
            cur.y -= dy * diff;
          } else {
            prev.x += dx * diff * 0.28;
            prev.y += dy * diff * 0.28;
            cur.x -= dx * diff * 0.72;
            cur.y -= dy * diff * 0.72;
          }
        }
      }
    }
  }

  function updateHeroAnim(dt, engine, inputX, inputY) {
    const p = engine.player;
    if (!p) return;
    if (!p.anim) p.anim = createHeroAnimState();
    const a = p.anim;
    const map = engine.map;
    const isWalkable = (x, y) => !map || !map.isWalkable || map.isWalkable(x, y, 16);

    // 1. Damped harmonic squash/stretch spring
    const fx = (1 - a.springSX) * SPRING_K;
    const fy = (1 - a.springSY) * SPRING_K;
    a.springVx = (a.springVx + fx * dt) * Math.exp(-SPRING_DAMP * dt);
    a.springVy = (a.springVy + fy * dt) * Math.exp(-SPRING_DAMP * dt);
    a.springSX = clamp(a.springSX + a.springVx * dt, 0.74, 1.32);
    a.springSY = clamp(a.springSY + a.springVy * dt, 0.74, 1.32);

    // 2. Smooth turn flip-squash when horizontal facing flips
    if (p.facing !== a.lastFacing) {
      a.lastFacing = p.facing;
      a.turnTimer = TURN_DUR;
    }
    if (a.turnTimer > 0) {
      a.turnTimer = Math.max(0, a.turnTimer - dt);
      const t = 1 - a.turnTimer / TURN_DUR; // 0 -> 1
      if (t < 0.35) a.turnScaleX = 1 - (t / 0.35) * 0.28; // -> 0.72 (natural pivot snap)
      else if (t < 0.78) a.turnScaleX = 0.72 + ((t - 0.35) / 0.43) * 0.33; // -> 1.05
      else a.turnScaleX = 1.05 - ((t - 0.78) / 0.22) * 0.05; // -> 1.0
    } else {
      a.turnScaleX = 1;
    }

    // 3. Meditate blend ease
    const medTarget = p.meditating ? 1 : 0;
    a.meditateBlend += (medTarget - a.meditateBlend) * Math.min(1, dt * 8.5);
    if (Math.abs(a.meditateBlend - medTarget) < 0.005) a.meditateBlend = medTarget;

    // 4. Timers for 3-phase attack & skill casts
    if (a.atkDur > 0 && a.atkTime < a.atkDur) {
      a.atkTime = Math.min(a.atkDur, a.atkTime + dt);
      if (a.atkTime >= a.atkDur) a.atkDur = 0;
    }
    if (a.castTimer > 0) {
      a.castTimer = Math.max(0, a.castTimer - dt);
    }

    // 5. Dash landing squash detection
    const isDashing = (p.dashTimer || 0) > 0;
    if (a.wasDashing && !isDashing) {
      punchSquash(a, 1.18, 0.84);
      _spawnFootDust(engine, p.x, p.y, p.dashDirX || p.facing, p.dashDirY || 0, 5);
    }
    a.wasDashing = isDashing;

    // 6. Smooth velocity inertia + lunge velocity (zero instant teleport!)
    if (!isDashing) {
      const hasInput = Math.hypot(inputX || 0, inputY || 0) > 0.05;
      const targetVx = hasInput ? inputX * PB.SPEED : 0;
      const targetVy = hasInput ? inputY * PB.SPEED : 0;
      const rate = hasInput ? ACCEL : DECEL;
      const dvx = targetVx - a.vx;
      const dvy = targetVy - a.vy;
      const dLen = Math.hypot(dvx, dvy);
      const maxDelta = rate * dt;
      if (dLen <= maxDelta || dLen < 0.001) {
        a.vx = targetVx;
        a.vy = targetVy;
      } else {
        a.vx += (dvx / dLen) * maxDelta;
        a.vy += (dvy / dLen) * maxDelta;
      }

      // Exponential lunge velocity decay
      const decay = Math.exp(-LUNGE_DECAY * dt);
      a.lungeVx *= decay;
      a.lungeVy *= decay;
      if (Math.abs(a.lungeVx) < 1) a.lungeVx = 0;
      if (Math.abs(a.lungeVy) < 1) a.lungeVy = 0;

      const totalVx = a.vx + a.lungeVx;
      const totalVy = a.vy + a.lungeVy;
      const nx = p.x + totalVx * dt;
      const ny = p.y + totalVy * dt;
      if (isWalkable(nx, p.y)) p.x = nx;
      else { a.vx = 0; a.lungeVx = 0; }
      if (isWalkable(p.x, ny)) p.y = ny;
      else { a.vy = 0; a.lungeVy = 0; }

      p.vx = totalVx;
      p.vy = totalVy;

      const speed = Math.hypot(a.vx, a.vy);
      p.moving = speed > 16;
      if (p.moving) {
        if (Math.abs(a.vx) > 22 && a.atkDur <= 0) p.facing = a.vx > 0 ? 1 : -1;
        if (a.atkDur <= 0) p.facingBack = a.vy < -55;
        const speedNorm = clamp(speed / PB.SPEED, 0.25, 1.35);
        // Full 4-frame loop completes at 2*PI rad -> comfortable brisk stride cadence
        a.stridePhase += dt * 7.8 * speedNorm;
        p.walkCycle = (a.stridePhase / (Math.PI * 2)) * 4;
        const halfIdx = Math.floor(a.stridePhase / Math.PI);
        if (halfIdx !== a.lastStepHalf) {
          a.lastStepHalf = halfIdx;
          punchSquash(a, 1.055, 0.945);
          _spawnFootDust(engine, p.x, p.y, a.vx, a.vy, 2);
        }
      } else {
        // Gently settle stride phase
        a.stridePhase = 0;
        a.lastStepHalf = 0;
      }
    } else {
      a.vx = (p.dashDirX || p.facing) * PB.DASH_SPEED;
      a.vy = (p.dashDirY || 0) * PB.DASH_SPEED;
    }

    // 7. Update Verlet silk ribbons
    const lev = a.meditateBlend > 0.01 ? (18 * a.meditateBlend + Math.sin((engine.elapsed || 0) * 2.2) * 3.8 * a.meditateBlend) : 0;
    _updateRibbons(dt, a, p.x, p.y, p.facing || 1, engine.elapsed || 0, lev);
  }

  function getHeroRenderPose(engine, isPreview) {
    const p = engine.player;
    const t = engine._getHeroTier ? engine._getHeroTier() : 0;
    const el = engine.elapsed || 0;
    if (isPreview) {
      const br = Math.sin(el * 2.5);
      return {
        key: `hero_t${t}_idle_se`,
        drawH: PB.DRAW_H,
        offsetY: 0,
        scaleX: 1 - br * 0.015,
        scaleY: 1 + br * 0.025,
        skewX: Math.sin(el * 1.4) * 0.02,
        rotation: 0,
        flip: false,
        flipScaleX: 1,
      };
    }

    const a = p.anim || createHeroAnimState();
    const facing = p.facing || 1;
    const flip = facing < 0;
    const flipScaleX = a.turnScaleX || 1;

    // 1. Seated meditation pose (smooth blend)
    if (p.meditating || a.meditateBlend > 0.25) {
      const br = Math.sin(el * 2.2);
      const b = a.meditateBlend;
      return {
        key: `hero_t${t}_meditate`,
        drawH: PB.DRAW_H * 0.82,
        offsetY: -(18 * b + br * 3.8 * b),
        scaleX: (1 - br * 0.018) * a.springSX,
        scaleY: (1 + br * 0.028) * a.springSY,
        skewX: Math.sin(el * 1.1) * 0.015,
        rotation: 0,
        flip,
        flipScaleX,
      };
    }

    // 2. Wind-step Dash pose
    if ((p.dashTimer || 0) > 0) {
      const ddx = p.dashDirX == null ? facing : p.dashDirX;
      return {
        key: `hero_t${t}_dash`,
        drawH: PB.DRAW_H,
        offsetY: -7,
        scaleX: 1.16 * a.springSX,
        scaleY: 0.88 * a.springSY,
        skewX: -ddx * 0.26,
        rotation: ddx * 0.06,
        flip,
        flipScaleX,
      };
    }

    // 3. 3-Phase Attack Choreography (anticipation -> strike -> follow-through)
    if (a.atkDur > 0 && a.atkTime < a.atkDur) {
      const u = a.atkTime;
      const dur = a.atkDur;
      const step = a.atkStep;
      let key = `hero_t${t}_slash_0`;
      let sx = 1;
      let sy = 1;
      let skewX = 0;
      let offsetY = 0;
      let rot = 0;

      if (step === 1) {
        if (u < 0.065) {
          const k = u / 0.065;
          key = `hero_t${t}_slash_0`;
          sx = 1 - 0.08 * k;
          sy = 1 + 0.07 * k;
          skewX = facing * 0.10 * k;
        } else if (u < 0.19) {
          const k = (u - 0.065) / 0.125;
          const e = 1 - Math.pow(1 - k, 2);
          key = `hero_t${t}_slash_1`;
          sx = 1.15 - 0.05 * e;
          sy = 0.90 + 0.05 * e;
          skewX = -facing * 0.22 * (1 - 0.2 * e);
          rot = facing * 0.04 * (1 - e);
        } else {
          const k = (u - 0.19) / Math.max(0.01, dur - 0.19);
          key = `hero_t${t}_slash_1`;
          sx = 1.10 - 0.10 * k;
          sy = 0.95 + 0.05 * k;
          skewX = -facing * 0.17 * (1 - k);
        }
      } else if (step === 2) {
        if (u < 0.06) {
          const k = u / 0.06;
          key = `hero_t${t}_slash_1`;
          sx = 1 + 0.08 * k;
          sy = 1 - 0.07 * k;
          skewX = facing * 0.11 * k;
        } else if (u < 0.19) {
          const k = (u - 0.06) / 0.13;
          key = `hero_t${t}_slash_0`;
          sx = 0.93 + 0.03 * k;
          sy = 1.11 - 0.04 * k;
          skewX = -facing * 0.18 * (1 - 0.3 * k);
          offsetY = -4 * (1 - k);
        } else {
          const k = (u - 0.19) / Math.max(0.01, dur - 0.19);
          key = `hero_t${t}_slash_0`;
          sx = 0.96 + 0.04 * k;
          sy = 1.07 - 0.07 * k;
          skewX = -facing * 0.12 * (1 - k);
        }
      } else {
        // Heavy 3rd hit: hop coil -> plunging strike -> settle
        if (u < 0.08) {
          const k = u / 0.08;
          key = `hero_t${t}_slash_0`;
          sx = 0.90;
          sy = 1.12;
          skewX = facing * 0.14 * k;
          offsetY = -9 * Math.sin(k * Math.PI * 0.65);
        } else if (u < 0.24) {
          const k = (u - 0.08) / 0.16;
          key = `hero_t${t}_slash_1`;
          sx = 1.22 - 0.10 * k;
          sy = 0.85 + 0.08 * k;
          skewX = -facing * 0.26 * (1 - 0.25 * k);
          offsetY = -9 * (1 - Math.min(1, k * 2.2));
          rot = facing * 0.06 * (1 - k);
        } else {
          const k = (u - 0.24) / Math.max(0.01, dur - 0.24);
          key = `hero_t${t}_slash_1`;
          sx = 1.12 - 0.12 * k;
          sy = 0.93 + 0.07 * k;
          skewX = -facing * 0.19 * (1 - k);
        }
      }

      return {
        key,
        drawH: PB.DRAW_H,
        offsetY,
        scaleX: sx * a.springSX,
        scaleY: sy * a.springSY,
        skewX,
        rotation: rot,
        flip,
        flipScaleX,
      };
    }

    // 4. Skill Cast pose (K/Q/L)
    if (a.castTimer > 0) {
      const k = a.castTimer / Math.max(0.01, a.castDur);
      return {
        key: `hero_t${t}_slash_0`,
        drawH: PB.DRAW_H,
        offsetY: -3 * k,
        scaleX: (1 - 0.05 * k) * a.springSX,
        scaleY: (1 + 0.08 * k) * a.springSY,
        skewX: -facing * 0.08 * k,
        rotation: 0,
        flip,
        flipScaleX,
      };
    }

    // 5. 4-Frame Alternating Run Cycle
    const speed = Math.hypot(a.vx || 0, a.vy || 0);
    if (p.moving && speed > 16) {
      const speedRatio = clamp(speed / PB.SPEED, 0.2, 1.15);
      const vxNorm = clamp((a.vx || 0) / PB.SPEED, -1, 1);
      const frameIdx = Math.floor(((a.stridePhase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 0.5)) % 4;
      const bounce = -Math.pow(Math.abs(Math.sin(a.stridePhase)), 0.8) * 7.5 * speedRatio;
      return {
        key: `hero_t${t}_run_${frameIdx}`,
        drawH: PB.DRAW_H,
        offsetY: bounce,
        scaleX: a.springSX,
        scaleY: a.springSY,
        skewX: -vxNorm * 0.13,
        rotation: vxNorm * 0.045,
        flip,
        flipScaleX,
      };
    }

    // 6. Planted Idle (feet STRICTLY locked at offsetY: 0!)
    const br = Math.sin(el * 2.5);
    return {
      key: `hero_t${t}_${p.facingBack ? 'idle_ne' : 'idle_se'}`,
      drawH: PB.DRAW_H,
      offsetY: 0,
      scaleX: (1 - br * 0.015) * a.springSX,
      scaleY: (1 + br * 0.025) * a.springSY,
      skewX: Math.sin(el * 1.4) * 0.022,
      rotation: 0,
      flip,
      flipScaleX,
    };
  }

  function _strokeSmoothVerlet(ctx, nodes, camX, camY, maxW, outerCol, coreCol, alpha) {
    if (!nodes || nodes.length < 3) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = alpha;
    const pts = [];
    for (let i = 0; i < nodes.length; i++) {
      pts.push({ x: nodes[i].x - camX, y: nodes[i].y - camY });
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const t = 1 - i / pts.length;
      const w = Math.max(1.2, maxW * Math.pow(t, 0.72));
      const p0 = i === 0 ? pts[0] : { x: (pts[i - 1].x + pts[i].x) * 0.5, y: (pts[i - 1].y + pts[i].y) * 0.5 };
      const cp = pts[i];
      const p1 = i === pts.length - 2
        ? pts[pts.length - 1]
        : { x: (pts[i].x + pts[i + 1].x) * 0.5, y: (pts[i].y + pts[i + 1].y) * 0.5 };

      ctx.strokeStyle = outerCol;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();

      ctx.strokeStyle = coreCol;
      ctx.lineWidth = Math.max(0.7, w * 0.36);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHeroSilkRibbons(sctx, ectx, camX, camY, engine, isPreview) {
    if (isPreview || !engine || !engine.player || !engine.player.anim) return;
    const t = engine._getHeroTier ? engine._getHeroTier() : 0;
    if (t < 1) return;
    const a = engine.player.anim;
    if (!a.ribbonsInit) return;

    if (t === 1) {
      // Single subtle cyan sword tassel ribbon
      _strokeSmoothVerlet(sctx, a.ribbons[0], camX, camY, 4.2, 'rgba(66, 210, 200, 0.72)', 'rgba(218, 255, 250, 0.8)', 0.65);
      return;
    }
    const isGold = t >= 3;
    const outer = isGold ? 'rgba(245, 178, 128, 0.82)' : 'rgba(138, 236, 238, 0.80)';
    const core = isGold ? 'rgba(255, 244, 206, 0.92)' : 'rgba(244, 255, 255, 0.90)';
    _strokeSmoothVerlet(sctx, a.ribbons[0], camX, camY, 7.5, outer, core, 0.82);
    _strokeSmoothVerlet(sctx, a.ribbons[1], camX, camY, 6.2, outer, core, 0.72);
    if (ectx) {
      _strokeSmoothVerlet(ectx, a.ribbons[0], camX, camY, 4.5, outer, core, 0.38);
      _strokeSmoothVerlet(ectx, a.ribbons[1], camX, camY, 3.8, outer, core, 0.30);
    }
  }

  function getNpcRenderPose(npc, elapsed) {
    const ph = (elapsed || 0) + (npc && npc.x ? (npc.x * 0.01) : 0);
    const br = Math.sin(ph * 2.0);
    return {
      offsetY: 0, // Feet strictly planted!
      scaleX: 1 - br * 0.014,
      scaleY: 1 + br * 0.022,
      skewX: Math.sin(ph * 1.15) * 0.02,
      rotation: 0,
    };
  }

  function getEnemyRenderPose(e, elapsed) {
    const el = elapsed || 0;
    const facing = e.facing || 1;
    const moving = e.state === 'chase' || e.state === 'charge' || e.state === 'patrol' || e.state === 'return';
    const windup = e.state === 'windup' || Boolean(e.telegraph);
    const ph = (e.walkCycle || 0) * 1.6 + el * 1.2 + (e.id || 0) * 0.7;

    let offsetY = 0;
    let scaleX = 1;
    let scaleY = 1;
    let skewX = 0;
    let rotation = 0;

    if (e.type === 'boar' || e.type === 'fox' || e.type === 'boss_wolf') {
      // Quadruped gallop bounce & pitch rocking
      if (e.state === 'charge') {
        offsetY = -Math.abs(Math.sin(el * 18)) * 7;
        scaleX = 1.16;
        scaleY = 0.87;
        skewX = -facing * 0.18;
        rotation = facing * 0.06;
      } else if (windup) {
        scaleX = 1.12;
        scaleY = 0.86;
        skewX = facing * 0.10;
      } else if (moving) {
        offsetY = -Math.abs(Math.sin(ph * 2.2)) * (e.type === 'fox' ? 8.5 : 6.0);
        rotation = Math.sin(ph * 2.2) * 0.08 * facing;
        scaleX = 1 + Math.sin(ph * 4.4) * 0.04;
        scaleY = 1 - Math.sin(ph * 4.4) * 0.04;
      } else {
        const br = Math.sin(el * 2.4 + (e.id || 0));
        scaleY = 1 + br * 0.025;
        scaleX = 1 - br * 0.015;
      }
    } else if (e.type === 'snake') {
      // Smooth S-wave horizontal slither & coiled venom rear-back
      if (windup) {
        scaleX = 0.90;
        scaleY = 1.12;
        skewX = facing * 0.14;
        offsetY = -3;
      } else {
        const sl = Math.sin(el * (moving ? 9.5 : 3.2) + (e.id || 0));
        skewX = sl * (moving ? 0.17 : 0.07);
        scaleX = 1 + Math.cos(el * (moving ? 9.5 : 3.2)) * (moving ? 0.08 : 0.03);
        scaleY = 1 - Math.cos(el * (moving ? 9.5 : 3.2)) * (moving ? 0.05 : 0.02);
        offsetY = 0;
      }
    } else if (e.type === 'crow' || e.type === 'demon' || e.type === 'thunder_fiend') {
      // True levitating hover & banking dive tilt
      const hover = 14 + Math.sin(el * 3.4 + (e.id || 0) * 1.1) * 6;
      offsetY = -hover;
      if (e.state === 'charge') {
        rotation = facing * 0.20;
        skewX = -facing * 0.14;
        scaleX = 1.12;
        scaleY = 0.92;
      } else if (moving) {
        rotation = facing * 0.10 + Math.sin(el * 4.5) * 0.03;
      }
      const flap = Math.sin(el * (moving ? 10 : 5) + (e.id || 0));
      scaleY *= 1 + flap * 0.04;
      scaleX *= 1 - flap * 0.025;
    } else if (e.type === 'golem' || e.type === 'boss_ghost') {
      // Heavy weighty waddle & tall slam lift
      if (windup) {
        scaleX = 0.94;
        scaleY = 1.10;
        skewX = facing * 0.08;
      } else if (moving) {
        const step = Math.sin(ph * 1.5);
        rotation = step * 0.06;
        offsetY = -Math.abs(Math.cos(ph * 1.5)) * 4.5;
        scaleX = 1 + Math.pow(Math.abs(step), 4) * 0.06;
        scaleY = 1 - Math.pow(Math.abs(step), 4) * 0.05;
      } else {
        const br = Math.sin(el * 1.8 + (e.id || 0));
        scaleY = 1 + br * 0.02;
        scaleX = 1 - br * 0.01;
      }
    } else {
      // Rogue / fallback cultivator
      if (moving) {
        offsetY = -Math.abs(Math.sin(ph * 2.0)) * 5;
        skewX = -facing * 0.09;
      } else {
        const br = Math.sin(el * 2.5 + (e.id || 0));
        scaleY = 1 + br * 0.022;
      }
    }

    // Universal hit recoil tilt & squash
    const rec = e.hitRecoil || 0;
    if (rec > 0.01) {
      const rDir = e.hitRecoilDir || -facing;
      rotation += rDir * 0.19 * rec;
      skewX += rDir * 0.14 * rec;
      scaleX *= 1 + 0.10 * rec;
      scaleY *= 1 - 0.09 * rec;
    }

    // Subtle tremble during stagger hitstun
    const trembleX = (e.staggerTimer || 0) > 0 ? Math.sin(el * 62) * 2.8 : 0;

    return { offsetY, scaleX, scaleY, skewX, rotation, trembleX };
  }

  XX.Anim = {
    createHeroAnimState,
    punchSquash,
    startAttackAnim,
    startCastAnim,
    updateHeroAnim,
    getHeroRenderPose,
    drawHeroSilkRibbons,
    getNpcRenderPose,
    getEnemyRenderPose,
  };
})(typeof window !== 'undefined' ? window : globalThis);
