(function (root) {
  'use strict';

  const XX = (root.XiuxianGame = root.XiuxianGame || {});

  const clamp =
    XX.clamp ||
    function (v, lo, hi) {
      return v < lo ? lo : v > hi ? hi : v;
    };
  const dist =
    XX.dist ||
    function (ax, ay, bx, by) {
      return Math.hypot(bx - ax, by - ay);
    };

  function isWalkable(map, x, y, r) {
    if (!map || typeof map.isWalkable !== 'function') return true;
    return map.isWalkable(x, y, r == null ? 16 : r);
  }

  function tryMoveEntity(map, e, dx, dy, rad) {
    const r = rad == null ? (e.isBoss ? 18 : 16) : rad;
    let movedX = false;
    let movedY = false;
    const nx = e.x + dx;
    if (isWalkable(map, nx, e.y, r)) {
      e.x = nx;
      movedX = Math.abs(dx) > 0.001;
    }
    const ny = e.y + dy;
    if (isWalkable(map, e.x, ny, r)) {
      e.y = ny;
      movedY = Math.abs(dy) > 0.001;
    }
    return movedX || movedY;
  }

  function playAudio(engine, key) {
    if (engine && engine.audio && typeof engine.audio.play === 'function') {
      engine.audio.play(key);
    }
  }

  function emitToast(engine, text, color) {
    if (engine && typeof engine.toast === 'function') {
      engine.toast(text, color);
    }
  }

  function emitShake(engine, amount) {
    if (engine && engine.lighting && typeof engine.lighting.addShake === 'function') {
      engine.lighting.addShake(amount);
    }
  }

  function emitWave(engine, x, y, maxR, dur, strength, chroma) {
    if (engine && typeof engine._addWave === 'function') {
      engine._addWave(x, y, maxR, dur, strength, chroma);
    }
  }

  function emitDecal(engine, decal) {
    if (engine && Array.isArray(engine.decals)) {
      engine.decals.push(decal);
    }
  }

  function emitSparks(engine, x, y, count, color) {
    if (engine && typeof engine._spawnSparks === 'function') {
      engine._spawnSparks(x, y, count, color);
    }
  }

  function triggerHit(engine, dmg, heavy, srcX, srcY) {
    if (!engine) return;
    if (typeof engine.triggerEnemyHit === 'function') {
      engine.triggerEnemyHit(dmg, Boolean(heavy), srcX, srcY);
    } else if (typeof engine._damagePlayer === 'function') {
      engine._damagePlayer(dmg, Boolean(heavy), srcX, srcY);
    }
  }

  function spawnEnemyProjectile(engine, opts) {
    if (!engine) return null;
    if (!Array.isArray(engine.enemyProjectiles)) {
      engine.enemyProjectiles = [];
    }
    const pr = {
      x: opts.x,
      y: opts.y,
      vx: opts.vx,
      vy: opts.vy,
      dmg: opts.dmg,
      color: opts.color || '#ff6b54',
      radius: opts.radius || 11,
      heavy: Boolean(opts.heavy),
      life: opts.life != null ? opts.life : 2.1,
      maxLife: opts.life != null ? opts.life : 2.1,
      kind: opts.kind || 'orb',
      trail: [],
    };
    engine.enemyProjectiles.push(pr);
    return pr;
  }

  function startLaneTelegraph(e, ang, length, width, windupDur, pattern, color) {
    e.state = 'windup';
    e.aiPattern = pattern;
    e.windup = Math.max(0.24, windupDur);
    e.windupTimer = e.windup;
    e.chargeDirX = Math.cos(ang);
    e.chargeDirY = Math.sin(ang);
    e.facing = e.chargeDirX >= 0 ? 1 : -1;
    e.telegraph = {
      kind: 'lane',
      x1: e.x,
      y1: e.y,
      x2: e.x + e.chargeDirX * length,
      y2: e.y + e.chargeDirY * length,
      width: width || 38,
      pct: 0,
      color: color || (e.enraged ? '#ff2c2c' : '#ff5238'),
    };
  }

  function startRingTelegraph(e, tx, ty, radius, windupDur, pattern, color) {
    e.state = 'windup';
    e.aiPattern = pattern;
    e.windup = Math.max(0.28, windupDur);
    e.windupTimer = e.windup;
    e._targetX = tx;
    e._targetY = ty;
    e.facing = tx >= e.x ? 1 : -1;
    e.telegraph = {
      kind: 'ring',
      x: tx,
      y: ty,
      radius: radius || 120,
      pct: 0,
      color: color || (e.enraged ? '#ff2c2c' : '#ff5840'),
    };
  }

  function fireRadialOrFan(engine, e, centerAng, count, spreadRad, speed, dmg, color, radius, heavy, life) {
    if (count <= 1) {
      spawnEnemyProjectile(engine, {
        x: e.x + Math.cos(centerAng) * (e.radius * 0.6),
        y: e.y + Math.sin(centerAng) * (e.radius * 0.4),
        vx: Math.cos(centerAng) * speed,
        vy: Math.sin(centerAng) * speed,
        dmg,
        color,
        radius: radius || 11,
        heavy,
        life: life || 2.1,
      });
      return;
    }
    const step = spreadRad / (count - 1);
    const start = centerAng - spreadRad * 0.5;
    for (let i = 0; i < count; i++) {
      const a = start + step * i;
      spawnEnemyProjectile(engine, {
        x: e.x + Math.cos(a) * (e.radius * 0.6),
        y: e.y + Math.sin(a) * (e.radius * 0.4),
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        dmg,
        color,
        radius: radius || 11,
        heavy,
        life: life || 2.2,
      });
    }
  }

  function fireRingVolley(engine, e, offsetAng, count, speed, dmg, color, radius, heavy, life) {
    for (let i = 0; i < count; i++) {
      const a = offsetAng + (i / count) * Math.PI * 2;
      spawnEnemyProjectile(engine, {
        x: e.x + Math.cos(a) * (e.radius * 0.7),
        y: e.y + Math.sin(a) * (e.radius * 0.5),
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        dmg,
        color,
        radius: radius || 12,
        heavy,
        life: life || 2.5,
      });
    }
  }

  function executeWindupPayoff(engine, e, cfg, p, pRad, cdMult) {
    const pattern = e.aiPattern;
    const map = engine.map;
    const projColor = cfg.projColor || '#ff6450';
    const projSpeed = cfg.projSpeed || 340;
    const angToPlayer = Math.atan2(p.y - e.y, p.x - e.x);

    if (pattern === 'charge_windup' || pattern === 'dash_charge') {
      e.aiPattern = 'charging';
      e.state = 'charge';
      e.chargeTimer = pattern === 'dash_charge' ? (e.enraged ? 0.42 : 0.48) : 0.44;
      e.chargeSpeed = pattern === 'dash_charge' ? (e.enraged ? 560 : 475) : 395;
      e.chargeDmg = pattern === 'dash_charge' ? Math.round(e.atk * 1.15) : e.atk;
      e.chargeHeavy = pattern === 'dash_charge';
      e._chargeHit = false;
      e.telegraph = null;
      e.slamJump = 0;
      playAudio(engine, 'dash');
      return;
    }

    if (pattern === 'lunge_fox' || pattern === 'swoop_crow' || pattern === 'shadow_blink') {
      e.aiPattern = 'charging';
      e.state = 'charge';
      e.chargeTimer = pattern === 'shadow_blink' ? 0.34 : 0.32;
      e.chargeSpeed = pattern === 'shadow_blink' ? (e.enraged ? 640 : 540) : pattern === 'swoop_crow' ? 490 : 430;
      e.chargeDmg = pattern === 'shadow_blink' ? Math.round(e.atk * 1.1) : e.atk;
      e.chargeHeavy = pattern === 'shadow_blink';
      e._chargeHit = false;
      e.telegraph = null;
      e.slamJump = 0;
      if (pattern === 'swoop_crow') {
        fireRadialOrFan(engine, e, angToPlayer, 1, 0, projSpeed, Math.round(e.atk * 0.65), projColor, 9, false, 1.8);
        playAudio(engine, 'enemyCast');
      } else {
        playAudio(engine, 'dash');
      }
      return;
    }

    if (pattern === 'slam' || pattern === 'leap_slam' || pattern === 'halberd_slam') {
      const tx = e.telegraph ? e.telegraph.x : e.x;
      const ty = e.telegraph ? e.telegraph.y : e.y;
      const rad = (e.telegraph && e.telegraph.radius) || 120;
      e.slamJump = 0;
      e.telegraph = null;
      e.state = 'idle';
      e.aiPattern = 'idle';
      e.attackCd = e.attackCdMax * cdMult;

      if (dist(tx, ty, p.x, p.y) <= rad + pRad * 0.6) {
        triggerHit(engine, Math.round(e.atk * (e.isBoss ? 1.1 : 1.0)), true, tx, ty);
      }
      emitShake(engine, e.isBoss ? 10 : 6);
      emitSparks(engine, tx, ty, e.isBoss ? 18 : 10, e.isBoss ? '#ff7c52' : '#d2b48c');
      if (e.isBoss) {
        if (engine.hitstop != null) engine.hitstop = Math.max(engine.hitstop, 0.055);
        emitWave(engine, tx, ty, Math.max(240, rad * 1.8), 0.45, 0.04, 0.55);
        emitDecal(engine, {
          key: 'vfx_boss_crater',
          x: tx,
          y: ty,
          size: Math.round(rad * 1.05),
          life: 4.5,
          maxLife: 4.5,
          alpha: 0.66,
        });
      }
      playAudio(engine, e.isBoss ? 'thunderStrike' : 'hit');
      // Subtle push to ensure player doesn't sit clipped on boss center
      if (map && !isWalkable(map, e.x, e.y, e.radius * 0.65)) {
        tryMoveEntity(map, e, e.homeX - e.x, e.homeY - e.y, 16);
      }
      return;
    }

    if (pattern === 'spit_snake') {
      e.telegraph = null;
      e.state = 'idle';
      e.aiPattern = 'idle';
      e.attackCd = e.attackCdMax * cdMult;
      fireRadialOrFan(engine, e, angToPlayer, 1, 0, projSpeed, Math.round(e.atk * 0.9), projColor, 10, false, 2.0);
      playAudio(engine, 'enemyCast');
      return;
    }

    if (pattern === 'cast_fan') {
      e.telegraph = null;
      e.state = 'idle';
      e.aiPattern = 'idle';
      e.attackCd = e.attackCdMax * cdMult;
      fireRadialOrFan(engine, e, angToPlayer, 3, 0.52, projSpeed, Math.round(e.atk * 0.72), projColor, 10, false, 2.1);
      playAudio(engine, 'enemyCast');
      return;
    }

    if (pattern === 'fire_howl') {
      e.telegraph = null;
      e.state = 'idle';
      e.aiPattern = 'idle';
      e.attackCd = e.attackCdMax * cdMult;
      fireRadialOrFan(
        engine,
        e,
        angToPlayer,
        5,
        e.enraged ? 1.55 : 1.25,
        projSpeed * (e.enraged ? 1.12 : 1.0),
        Math.round(e.atk * 0.78),
        projColor,
        13,
        true,
        2.2
      );
      emitWave(engine, e.x, e.y - 16, 210, 0.4, 0.03, 0.35);
      playAudio(engine, 'bossRoar');
      return;
    }

    if (pattern === 'spirit_barrage') {
      e.telegraph = null;
      e.state = 'idle';
      e.aiPattern = 'idle';
      e.attackCd = e.attackCdMax * cdMult;
      e._spiralPhase = (e._spiralPhase || 0) + 0.45;
      fireRingVolley(
        engine,
        e,
        angToPlayer + e._spiralPhase,
        e.enraged ? 8 : 6,
        projSpeed * (e.enraged ? 1.1 : 1.0),
        Math.round(e.atk * 0.72),
        projColor,
        13,
        true,
        2.5
      );
      emitWave(engine, e.x, e.y - 18, 220, 0.42, 0.032, 0.4);
      playAudio(engine, 'enemyCast');
      return;
    }

    if (pattern === 'demon_shot' || pattern === 'demon_thunder_shot') {
      e.telegraph = null;
      e.state = 'idle';
      e.aiPattern = 'idle';
      e.aiCooldown = (pattern === 'demon_thunder_shot' ? 2.1 : 2.6) * cdMult;
      const count = pattern === 'demon_thunder_shot' ? 2 : 1;
      fireRadialOrFan(engine, e, angToPlayer, count, count > 1 ? 0.28 : 0, projSpeed, Math.round(e.atk * 0.8), projColor, 11, false, 2.0);
      playAudio(engine, 'enemyCast');
      return;
    }

    // Fallback standard melee swing
    e.telegraph = null;
    e.state = 'idle';
    e.aiPattern = 'idle';
    e.attackCd = e.attackCdMax * cdMult;
    if (dist(e.x, e.y, p.x, p.y) <= e.attackRange + pRad + 16) {
      triggerHit(engine, e.atk, e.isBoss, e.x, e.y);
    }
  }

  function updatePatrolOrLeash(dt, map, e) {
    const hd = dist(e.x, e.y, e.homeX, e.homeY);
    if (hd > 108) {
      const ang = Math.atan2(e.homeY - e.y, e.homeX - e.x);
      e.facing = Math.cos(ang) >= 0 ? 1 : -1;
      e.state = 'idle';
      const step = e.speed * 0.58 * dt;
      const moved = tryMoveEntity(map, e, Math.cos(ang) * step, Math.sin(ang) * step, 16);
      if (!moved) {
        // Gentle tangent slide along obstacle edge when returning home
        tryMoveEntity(map, e, -Math.sin(ang) * step * 0.8, Math.cos(ang) * step * 0.8, 16);
      }
      e.walkCycle += dt * 4.8;
      return;
    }

    e.patrolTimer -= dt;
    if (e.patrolTimer <= 0) {
      e.patrolAngle += (Math.random() - 0.5) * 2.1 + 0.6;
      e.patrolTimer = 2.0 + Math.random() * 2.4;
      const pr = 30 + Math.random() * 55; // ~85px patrol radius around home
      const tx = e.homeX + Math.cos(e.patrolAngle) * pr;
      const ty = e.homeY + Math.sin(e.patrolAngle) * pr;
      if (isWalkable(map, tx, ty, 16)) {
        e._patrolX = tx;
        e._patrolY = ty;
      } else {
        e._patrolX = e.homeX;
        e._patrolY = e.homeY;
      }
    }

    if (e._patrolX != null && e._patrolY != null) {
      const pd = dist(e.x, e.y, e._patrolX, e._patrolY);
      if (pd > 14) {
        const ang = Math.atan2(e._patrolY - e.y, e._patrolX - e.x);
        e.facing = Math.cos(ang) >= 0 ? 1 : -1;
        const step = e.speed * 0.34 * dt;
        tryMoveEntity(map, e, Math.cos(ang) * step, Math.sin(ang) * step, 16);
        e.walkCycle += dt * 3.6;
      }
    }
    e.state = 'idle';
  }

  function updateEnemyAI(dt, engine) {
    if (!engine || !Array.isArray(engine.enemies) || !engine.player) return;
    const p = engine.player;
    const map = engine.map;
    const pRad = (XX.PLAYER_BASE && XX.PLAYER_BASE.RADIUS) || 22;
    const inTrib = Boolean(
      engine.tribulation &&
        typeof engine.tribulation.isActive === 'function' &&
        engine.tribulation.isActive() &&
        engine.tribulation.config &&
        engine.tribulation.config.waves > 0
    );
    const enemyTypes = XX.ENEMY_TYPES || {};

    for (let i = 0; i < engine.enemies.length; i++) {
      const e = engine.enemies[i];
      const cfg = enemyTypes[e.type] || {};
      if (e.kbVx == null) e.kbVx = 0;
      if (e.kbVy == null) e.kbVy = 0;
      if (e.staggerTimer == null) e.staggerTimer = 0;
      if (e.aiCooldown == null) e.aiCooldown = 0.7 + (i % 3) * 0.35;
      if (e.patrolAngle == null) e.patrolAngle = (e.id || i + 1) * 1.9;
      if (e.patrolTimer == null) e.patrolTimer = 0.8 + (i % 4) * 0.4;
      if (!e.aiPattern) e.aiPattern = 'idle';
      if (!e.aiStyle) {
        e.aiStyle =
          cfg.aiStyle ||
          (e.type === 'boss_ghost'
            ? 'boss_ghost'
            : e.type === 'boss_wolf'
            ? 'boss_wolf'
            : e.type === 'thunder_fiend'
            ? 'demon_thunder'
            : e.isDemon
            ? 'demon'
            : 'charger');
      }
      if (!e.realmLabel && cfg.realmLabel) e.realmLabel = cfg.realmLabel;

      e.hitFlash = Math.max(0, (e.hitFlash || 0) - dt);
      e.attackCd = Math.max(0, (e.attackCd || 0) - dt);
      e.aiCooldown = Math.max(0, e.aiCooldown - dt);

      // Smooth knockback velocity obeying map walkability per axis
      if (Math.abs(e.kbVx) > 2 || Math.abs(e.kbVy) > 2) {
        tryMoveEntity(map, e, e.kbVx * dt, e.kbVy * dt, e.isBoss ? 18 : 16);
        const decay = Math.exp(-9.5 * dt);
        e.kbVx *= decay;
        e.kbVy *= decay;
      } else {
        e.kbVx = 0;
        e.kbVy = 0;
      }

      // Pause ordinary mobs during active wave tribulation (only demons act)
      if (inTrib && !e.isDemon) {
        e.state = 'idle';
        e.aiPattern = 'idle';
        e.windupTimer = 0;
        e.chargeTimer = 0;
        e.slamJump = 0;
        e.telegraph = null;
        continue;
      }

      // Stagger pauses attack & movement decisions cleanly
      if (e.staggerTimer > 0) {
        e.staggerTimer = Math.max(0, e.staggerTimer - dt);
        if (!e.isBoss && e.state === 'windup') {
          e.state = 'idle';
          e.aiPattern = 'idle';
          e.windupTimer = 0;
          e.slamJump = 0;
          e.telegraph = null;
        }
        continue;
      }

      const d = dist(e.x, e.y, p.x, p.y);

      // Boss roar once when player enters 390px
      if (e.isBoss && d < 390 && !e.roared) {
        e.roared = true;
        playAudio(engine, 'bossRoar');
        emitToast(engine, `⚠ 强敌「${e.name}」苏醒`, '#ff7b72');
      }

      // Boss enrage at <50% HP
      if (e.isBoss && !e.enraged && e.maxHp > 0 && e.hp <= e.maxHp * 0.5) {
        e.enraged = true;
        playAudio(engine, 'bossRoar');
        emitShake(engine, 11);
        emitWave(engine, e.x, e.y, 280, 0.5, 0.045, 0.62);
        emitToast(engine, `⚠ 「${e.name}」狂暴化！`, '#ff4b3a');
      }

      const spdMult = e.enraged ? 1.25 : 1.0;
      const cdMult = e.enraged ? 0.72 : 1.0;
      const effSpeed = e.speed * spdMult;

      // Active charge / lunge execution
      if (e.aiPattern === 'charging' && (e.chargeTimer || 0) > 0) {
        e.chargeTimer -= dt;
        const step = (e.chargeSpeed || effSpeed * 3.0) * dt;
        const moved = tryMoveEntity(map, e, e.chargeDirX * step, e.chargeDirY * step, e.isBoss ? 18 : 16);
        e.walkCycle += dt * 13;
        if (!e._chargeHit && dist(e.x, e.y, p.x, p.y) <= e.radius + pRad + 14) {
          e._chargeHit = true;
          triggerHit(engine, e.chargeDmg || e.atk, Boolean(e.chargeHeavy), e.x, e.y);
          emitShake(engine, e.chargeHeavy ? 8 : 5);
        }
        if (engine.particles && Math.random() < dt * 24) {
          engine.particles.push({
            x: e.x + (Math.random() - 0.5) * 18,
            y: e.y - 6,
            vx: -e.chargeDirX * 50,
            vy: -20 - Math.random() * 25,
            size: 2.8,
            color: e.enraged ? '#ff5438' : '#ffd8a8',
            life: 0.25,
            maxLife: 0.25,
            emissive: Boolean(e.enraged),
          });
        }
        if (e.chargeTimer <= 0 || !moved) {
          e.chargeTimer = 0;
          e.aiPattern = 'idle';
          e.state = 'idle';
          e.attackCd = e.attackCdMax * cdMult;
          e.telegraph = null;
        }
        continue;
      }

      // Active telegraph windup
      if (e.state === 'windup') {
        e.windupTimer -= dt;
        const totalDur = Math.max(0.1, e.windup || 0.5);
        const pct = clamp(1 - Math.max(0, e.windupTimer) / totalDur, 0, 1);
        if (e.telegraph) e.telegraph.pct = pct;

        if (e.aiPattern === 'leap_slam' || e.aiPattern === 'slam' || e.aiPattern === 'halberd_slam') {
          const peak = e.aiPattern === 'leap_slam' ? 66 : e.isBoss ? 50 : 24;
          e.slamJump = Math.sin(pct * Math.PI) * peak;
          if (e.aiPattern === 'leap_slam' && e._targetX != null) {
            const dx = (e._targetX - e.x) * Math.min(1, dt * 4.5);
            const dy = (e._targetY - e.y) * Math.min(1, dt * 4.5);
            tryMoveEntity(map, e, dx, dy, 18);
          }
        }

        if (e.windupTimer <= 0) {
          executeWindupPayoff(engine, e, cfg, p, pRad, cdMult);
        }
        continue;
      }

      // Not aggroed -> patrol near home & walkable leash
      if (d > e.aggroRange && !e.isDemon) {
        updatePatrolOrLeash(dt, map, e);
        continue;
      }

      // Aggroed state machine differentiated by aiStyle
      const ang = Math.atan2(p.y - e.y, p.x - e.x);
      e.facing = Math.cos(ang) >= 0 ? 1 : -1;
      const style = e.aiStyle;

      if (style === 'charger') {
        // Boar: lane charge telegraph + rush
        if (d <= 260 && e.attackCd <= 0) {
          startLaneTelegraph(e, ang, Math.min(300, Math.max(185, d + 75)), 38, 0.58, 'charge_windup', '#ff5238');
          continue;
        }
        e.state = 'chase';
        if (d > 68) {
          tryMoveEntity(map, e, Math.cos(ang) * effSpeed * dt, Math.sin(ang) * effSpeed * dt, 16);
          e.walkCycle += dt * 7.8;
        }
      } else if (style === 'dasher') {
        // Fox: agile dash lunge + occasional fox-fire orb at mid range
        if (d >= 120 && d <= 295 && e.aiCooldown <= 0) {
          e.aiCooldown = 2.6;
          fireRadialOrFan(engine, e, ang, 1, 0, cfg.projSpeed || 310, Math.round(e.atk * 0.72), cfg.projColor || '#ff8a48', 9, false, 1.8);
          playAudio(engine, 'enemyCast');
        }
        if (d <= 165 && e.attackCd <= 0) {
          startLaneTelegraph(e, ang, 195, 34, 0.42, 'lunge_fox', '#ff8a48');
          continue;
        }
        e.state = 'chase';
        if (d > 82) {
          const weave = Math.sin(engine.time * 3.2 + (e.id || 0)) * 0.25;
          tryMoveEntity(map, e, Math.cos(ang + weave) * effSpeed * dt, Math.sin(ang + weave) * effSpeed * dt, 16);
          e.walkCycle += dt * 8.6;
        }
      } else if (style === 'spitter') {
        // Snake: hold 160..270px distance & spit green venom orb
        if (d <= 330 && e.attackCd <= 0) {
          startLaneTelegraph(e, ang, 220, 22, 0.46, 'spit_snake', cfg.projColor || '#66f268');
          continue;
        }
        e.state = 'chase';
        if (d < 155) {
          tryMoveEntity(map, e, -Math.cos(ang) * effSpeed * 0.85 * dt, -Math.sin(ang) * effSpeed * 0.85 * dt, 16);
          e.walkCycle += dt * 6.5;
        } else if (d > 265) {
          tryMoveEntity(map, e, Math.cos(ang) * effSpeed * dt, Math.sin(ang) * effSpeed * dt, 16);
          e.walkCycle += dt * 6.8;
        } else {
          // Strafe gently at mid range
          const dir = (e.id || 1) % 2 === 0 ? 1 : -1;
          tryMoveEntity(map, e, -Math.sin(ang) * effSpeed * 0.42 * dir * dt, Math.cos(ang) * effSpeed * 0.42 * dir * dt, 16);
          e.walkCycle += dt * 5.0;
        }
      } else if (style === 'slam') {
        // Golem: slow march + wide AoE ring slam (radius 120)
        if (d <= 122 && e.attackCd <= 0) {
          startRingTelegraph(e, e.x, e.y, 120, 0.78, 'slam', '#ff923a');
          continue;
        }
        e.state = 'chase';
        if (d > 82) {
          tryMoveEntity(map, e, Math.cos(ang) * effSpeed * dt, Math.sin(ang) * effSpeed * dt, 18);
          e.walkCycle += dt * 5.2;
        }
      } else if (style === 'swooper') {
        // Crow: orbit at range, then swoop + feather bolt
        if (d <= 290 && e.attackCd <= 0) {
          startLaneTelegraph(e, ang, Math.min(310, d + 90), 32, 0.42, 'swoop_crow', cfg.projColor || '#b388ff');
          continue;
        }
        e.state = 'chase';
        const orbitDir = (e.id || 0) % 2 === 0 ? 1 : -1;
        const radial = d > 230 ? 0.85 : d < 145 ? -0.55 : 0.1;
        const vx = Math.cos(ang) * radial - Math.sin(ang) * 0.78 * orbitDir;
        const vy = Math.sin(ang) * radial + Math.cos(ang) * 0.78 * orbitDir;
        const vl = Math.hypot(vx, vy) || 1;
        tryMoveEntity(map, e, (vx / vl) * effSpeed * dt, (vy / vl) * effSpeed * dt, 16);
        e.walkCycle += dt * 9.0;
      } else if (style === 'caster') {
        // Rogue cultivator: kite range + 3-orb magenta fan
        if (d <= 350 && e.attackCd <= 0) {
          startRingTelegraph(e, e.x, e.y, 64, 0.52, 'cast_fan', cfg.projColor || '#ff5eb8');
          continue;
        }
        e.state = 'chase';
        if (d < 165) {
          tryMoveEntity(map, e, -Math.cos(ang) * effSpeed * 0.88 * dt, -Math.sin(ang) * effSpeed * 0.88 * dt, 16);
          e.walkCycle += dt * 6.8;
        } else if (d > 295) {
          tryMoveEntity(map, e, Math.cos(ang) * effSpeed * dt, Math.sin(ang) * effSpeed * dt, 16);
          e.walkCycle += dt * 7.0;
        } else {
          const strafe = (e.id || 0) % 2 === 0 ? 1 : -1;
          tryMoveEntity(map, e, -Math.sin(ang) * effSpeed * 0.45 * strafe * dt, Math.cos(ang) * effSpeed * 0.45 * strafe * dt, 16);
          e.walkCycle += dt * 5.2;
        }
      } else if (style === 'demon' || style === 'demon_thunder') {
        // Tribulation demons: relentless pursuit + periodic void/thunder orb
        const isThunder = style === 'demon_thunder';
        if (d <= e.attackRange && e.attackCd <= 0) {
          startRingTelegraph(e, e.x, e.y, e.attackRange * 0.92, e.windup || 0.45, 'melee', cfg.projColor || '#d078ff');
          continue;
        }
        if (d <= 360 && e.aiCooldown <= 0) {
          startRingTelegraph(
            e,
            e.x,
            e.y,
            56,
            0.44,
            isThunder ? 'demon_thunder_shot' : 'demon_shot',
            cfg.projColor || (isThunder ? '#58f0ff' : '#d078ff')
          );
          continue;
        }
        e.state = 'chase';
        if (d > e.attackRange * 0.72) {
          tryMoveEntity(map, e, Math.cos(ang) * effSpeed * dt, Math.sin(ang) * effSpeed * dt, 16);
          e.walkCycle += dt * 7.6;
        }
      } else if (style === 'boss_wolf') {
        // 3-move rotation: leap_slam -> dash_charge -> fire_howl
        if (d <= 340 && e.attackCd <= 0) {
          const move = (e._moveIdx || 0) % 3;
          e._moveIdx = move + 1;
          if (move === 0) {
            const tx = p.x;
            const ty = p.y;
            startRingTelegraph(e, tx, ty, 145, Math.max(0.48, 0.72 * cdMult), 'leap_slam', e.enraged ? '#ff2a2a' : '#ff5a38');
          } else if (move === 1) {
            startLaneTelegraph(e, ang, 360, 52, Math.max(0.4, 0.62 * cdMult), 'dash_charge', e.enraged ? '#ff2222' : '#ff4636');
          } else {
            startRingTelegraph(e, e.x, e.y, 110, Math.max(0.38, 0.56 * cdMult), 'fire_howl', e.enraged ? '#ff3020' : '#ff6b35');
          }
          continue;
        }
        e.state = 'chase';
        if (d > 92) {
          tryMoveEntity(map, e, Math.cos(ang) * effSpeed * dt, Math.sin(ang) * effSpeed * dt, 18);
          e.walkCycle += dt * (e.enraged ? 9.5 : 7.5);
        }
      } else if (style === 'boss_ghost') {
        // 3-move rotation: halberd_slam -> spirit_barrage -> shadow_blink
        if (d <= 360 && e.attackCd <= 0) {
          const move = (e._moveIdx || 0) % 3;
          e._moveIdx = move + 1;
          if (move === 0) {
            startRingTelegraph(e, e.x, e.y, 162, Math.max(0.5, 0.76 * cdMult), 'halberd_slam', e.enraged ? '#ff3458' : '#b26bff');
          } else if (move === 1) {
            startRingTelegraph(e, e.x, e.y, 108, Math.max(0.4, 0.58 * cdMult), 'spirit_barrage', e.enraged ? '#ff3c7a' : '#9b5eff');
          } else {
            startLaneTelegraph(e, ang, 315, 48, Math.max(0.4, 0.58 * cdMult), 'shadow_blink', e.enraged ? '#ff2a48' : '#c068ff');
          }
          continue;
        }
        e.state = 'chase';
        if (d > 98) {
          tryMoveEntity(map, e, Math.cos(ang) * effSpeed * dt, Math.sin(ang) * effSpeed * dt, 18);
          e.walkCycle += dt * (e.enraged ? 8.2 : 6.4);
        }
      }
    }

    // Soft enemy-enemy separation force so enemies never stack on top of each other
    const n = engine.enemies.length;
    for (let i = 0; i < n; i++) {
      const a = engine.enemies[i];
      for (let j = i + 1; j < n; j++) {
        const b = engine.enemies[j];
        const minSep = (a.radius || 24) + (b.radius || 24) + 8;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d >= minSep) continue;
        if (d < 0.001) {
          const fallbackAng = (i * 1.7 + j * 2.3) % (Math.PI * 2);
          dx = Math.cos(fallbackAng);
          dy = Math.sin(fallbackAng);
          d = 1;
        }
        const overlap = minSep - d;
        const push = Math.min(72 * dt, overlap * 0.4);
        const nx = dx / d;
        const ny = dy / d;
        const wA = a.isBoss ? 0.2 : 0.5;
        const wB = b.isBoss ? 0.2 : 0.5;
        tryMoveEntity(map, a, -nx * push * wA, -ny * push * wA, a.isBoss ? 18 : 16);
        tryMoveEntity(map, b, nx * push * wB, ny * push * wB, b.isBoss ? 18 : 16);
      }
    }
  }

  function updateEnemyProjectiles(dt, engine) {
    if (!engine || !Array.isArray(engine.enemyProjectiles) || !engine.player) return;
    const p = engine.player;
    const map = engine.map;
    const maxW = (map && map.width) || XX.WORLD_W || 2048;
    const maxH = (map && map.height) || XX.WORLD_H || 1152;

    for (let i = engine.enemyProjectiles.length - 1; i >= 0; i--) {
      const pr = engine.enemyProjectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (!pr.trail) pr.trail = [];
      pr.trail.push({ x: pr.x, y: pr.y });
      if (pr.trail.length > 7) pr.trail.shift();

      if (pr.life <= 0 || pr.x < -60 || pr.x > maxW + 60 || pr.y < -60 || pr.y > maxH + 60) {
        engine.enemyProjectiles.splice(i, 1);
        continue;
      }

      if (dist(pr.x, pr.y, p.x, p.y) <= (pr.radius || 10) + 18) {
        triggerHit(engine, pr.dmg, Boolean(pr.heavy), pr.x, pr.y);
        emitSparks(engine, pr.x, pr.y - 24, 7, pr.color || '#ff6450');
        engine.enemyProjectiles.splice(i, 1);
      }
    }
  }

  function drawLane(ctx, x1, y1, x2, y2, width, pct, color, isEmissive) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 2) return;
    const ang = Math.atan2(dy, dx);
    const pulse = 0.72 + Math.sin(pct * Math.PI * 5) * 0.22;

    ctx.save();
    ctx.translate(x1, y1);
    ctx.rotate(ang);

    // Outer danger lane
    ctx.fillStyle = color;
    ctx.globalAlpha = isEmissive ? 0.22 * pulse : 0.16 + pct * 0.16;
    ctx.fillRect(0, -width * 0.5, len, width);

    // Growing inner sweep showing windup progress
    ctx.globalAlpha = isEmissive ? 0.36 : 0.26 + pct * 0.28;
    ctx.fillRect(0, -width * 0.44, len * clamp(pct, 0, 1), width * 0.88);

    // Crisp rim outline + directional chevron tip
    ctx.strokeStyle = color;
    ctx.lineWidth = isEmissive ? 3.0 : 2.2;
    ctx.globalAlpha = isEmissive ? 0.72 : 0.78 + pct * 0.22;
    ctx.strokeRect(0, -width * 0.5, len, width);

    ctx.beginPath();
    ctx.moveTo(len - 18, -width * 0.32);
    ctx.lineTo(len - 4, 0);
    ctx.lineTo(len - 18, width * 0.32);
    ctx.stroke();

    ctx.restore();
  }

  function drawRing(ctx, x, y, radius, pct, color, isEmissive) {
    const ry = radius * 0.56;
    const pulse = 0.78 + Math.sin(pct * Math.PI * 6) * 0.18;

    ctx.save();
    ctx.translate(x, y);

    // Soft base danger ellipse
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = isEmissive ? 0.18 * pulse : 0.12 + pct * 0.1;
    ctx.fill();

    // Expanding inner charge ellipse
    const innerScale = 0.16 + 0.84 * clamp(pct, 0, 1);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * innerScale, ry * innerScale, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = isEmissive ? 0.32 : 0.24 + pct * 0.24;
    ctx.fill();

    // Crisp outer rim
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = pct > 0.78 ? '#ffffff' : color;
    ctx.lineWidth = isEmissive ? 3.2 : 2.6;
    ctx.globalAlpha = isEmissive ? 0.75 : 0.82 + pct * 0.18;
    ctx.stroke();

    ctx.restore();
  }

  function drawEnemyTelegraphsAndProjectiles(sctx, ectx, camX, camY, engine) {
    if (!sctx || !engine) return;
    const cx = camX || 0;
    const cy = camY || 0;

    // 1. Enemy Telegraphs
    if (Array.isArray(engine.enemies)) {
      for (let i = 0; i < engine.enemies.length; i++) {
        const e = engine.enemies[i];
        const tg = e.telegraph;
        if (!tg) continue;
        const pct = clamp(tg.pct || 0, 0, 1);
        const color = tg.color || (e.enraged ? '#ff2a2a' : '#ff5238');

        if (tg.kind === 'lane') {
          drawLane(sctx, tg.x1 - cx, tg.y1 - cy, tg.x2 - cx, tg.y2 - cy, tg.width || 38, pct, color, false);
          if (ectx) {
            drawLane(ectx, tg.x1 - cx, tg.y1 - cy, tg.x2 - cx, tg.y2 - cy, tg.width || 38, pct, color, true);
          }
        } else if (tg.kind === 'ring') {
          drawRing(sctx, tg.x - cx, tg.y - cy, tg.radius || 120, pct, color, false);
          if (ectx) {
            drawRing(ectx, tg.x - cx, tg.y - cy, tg.radius || 120, pct, color, true);
          }
        }
      }
    }

    // 2. Enemy Projectiles
    if (Array.isArray(engine.enemyProjectiles)) {
      for (let i = 0; i < engine.enemyProjectiles.length; i++) {
        const pr = engine.enemyProjectiles[i];
        const sx = pr.x - cx;
        const sy = pr.y - cy;
        const liftY = sy - 26;
        const r = pr.radius || 11;
        const col = pr.color || '#ff6450';

        // Ground shadow ellipse
        sctx.save();
        sctx.fillStyle = 'rgba(0,0,0,0.34)';
        sctx.beginPath();
        sctx.ellipse(sx, sy + 2, r * 0.95, r * 0.42, 0, 0, Math.PI * 2);
        sctx.fill();
        sctx.restore();

        // Comet trail on scene + emissive
        if (Array.isArray(pr.trail) && pr.trail.length > 1) {
          for (let tIdx = 0; tIdx < pr.trail.length - 1; tIdx++) {
            const frac = (tIdx + 1) / pr.trail.length;
            const pt = pr.trail[tIdx];
            const tr = r * (0.28 + 0.56 * frac);
            sctx.save();
            sctx.globalAlpha = frac * 0.45;
            sctx.fillStyle = col;
            sctx.beginPath();
            sctx.arc(pt.x - cx, pt.y - cy - 26, tr, 0, Math.PI * 2);
            sctx.fill();
            sctx.restore();
            if (ectx) {
              ectx.save();
              ectx.globalAlpha = frac * 0.55;
              ectx.fillStyle = col;
              ectx.beginPath();
              ectx.arc(pt.x - cx, pt.y - cy - 26, tr * 1.25, 0, Math.PI * 2);
              ectx.fill();
              ectx.restore();
            }
          }
        }

        // Core glowing orb on scene canvas
        sctx.save();
        sctx.globalAlpha = 0.92;
        sctx.fillStyle = col;
        sctx.beginPath();
        sctx.arc(sx, liftY, r * 1.15, 0, Math.PI * 2);
        sctx.fill();
        sctx.fillStyle = '#ffffff';
        sctx.beginPath();
        sctx.arc(sx, liftY, r * 0.55, 0, Math.PI * 2);
        sctx.fill();
        sctx.restore();

        // Emissive halo
        if (ectx) {
          ectx.save();
          ectx.globalAlpha = 0.85;
          ectx.fillStyle = col;
          ectx.beginPath();
          ectx.arc(sx, liftY, r * 1.65, 0, Math.PI * 2);
          ectx.fill();
          ectx.fillStyle = '#ffffff';
          ectx.globalAlpha = 0.65;
          ectx.beginPath();
          ectx.arc(sx, liftY, r * 0.72, 0, Math.PI * 2);
          ectx.fill();
          ectx.restore();
        }
      }
    }
  }

  XX.updateEnemyAI = updateEnemyAI;
  XX.updateEnemyProjectiles = updateEnemyProjectiles;
  XX.drawEnemyTelegraphsAndProjectiles = drawEnemyTelegraphsAndProjectiles;
})(typeof window !== 'undefined' ? window : globalThis);
