(function (root) {
  'use strict';

  const WX = (root.WuxiaGame = root.WuxiaGame || {});
  const CANVAS_W = WX.CANVAS_W;
  const CANVAS_H = WX.CANVAS_H;
  const WORLD_W = WX.WORLD_W;
  const WORLD_H = WX.WORLD_H;
  const FIXED_DT = WX.FIXED_DT;
  const MAX_FRAME_DT = WX.MAX_FRAME_DT;
  const S = WX.STATES;
  const PB = WX.PLAYER_BASE;

  class WuxiaEngine {
    constructor(opts) {
      opts = opts || {};
      this.canvas = opts.canvas || null;
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.audio = opts.audio || new WX.WuxiaAudio();
      this.art = opts.art || new WX.ArtBank();
      this.lighting = opts.lighting || new WX.WuxiaLighting();
      this.onStateChange = opts.onStateChange || null;

      this.state = S.TITLE;
      this.prevState = S.PLAYING;
      this.time = 0;
      this.camX = 0;
      this.camY = 0;
      this.running = false;
      this.rafId = null;
      this.accumulator = 0;
      this.lastTime = 0;

      this.keys = {};
      this.moveTarget = null;
      this.movePath = [];
      this.attackTarget = null;
      this.clickMarker = null;

      this.map = null;
      this.player = null;
      this.enemies = [];
      this.projectiles = [];
      this.slashes = [];
      this.lotusRings = [];
      this.loots = [];
      this.afterimages = [];
      this.dustPuffs = [];
      this.impacts = [];
      this.dashBursts = [];
      this.groundCraters = [];
      this.popups = [];
      this.sparks = [];
      this.dialogIndex = 0;
      this.kills = 0;
      this.silver = 0;
      this.bossWarned = false;
      this.npcFacing = 1;
      this.propAlphas = [];

      this._initWorld();
      this.state = S.TITLE;
    }

    _initWorld() {
      this.map = WX.createWuxiaMap();
      const sp = this.map.playerSpawn;
      this.player = {
        x: sp.x,
        y: sp.y,
        h: 112,
        angle: Math.PI * 0.25,
        facingX: 1,
        facingY: 1,
        moving: false,
        walkAnim: 0,
        dustTimer: 0,
        currentFrame: 'hero_se',
        hp: PB.MAX_HP,
        maxHp: PB.MAX_HP,
        mp: PB.MAX_MP,
        maxMp: PB.MAX_MP,
        atk: 26,
        level: 1,
        xp: 0,
        xpNext: 100,
        potionsHp: 3,
        potionsMp: 2,
        comboStep: 0,
        comboTimer: 0,
        attackCd: 0,
        attackTimer: 0,
        qiCd: 0,
        lotusCd: 0,
        dashCd: 0,
        dashTimer: 0,
        dashVx: 0,
        dashVy: 0,
        invulnTimer: 0,
        hitFlash: 0,
      };

      this.enemies = this.map.enemySpawns.map((s, idx) => {
        const cfg = WX.ENEMY_TYPES[s.type];
        return {
          id: idx + 1,
          type: s.type,
          name: cfg.name,
          x: s.x,
          y: s.y,
          hp: cfg.hp,
          maxHp: cfg.hp,
          atk: cfg.atk,
          speed: cfg.speed,
          aggroRange: cfg.aggroRange,
          attackRange: cfg.attackRange,
          windup: cfg.windup,
          attackCdBase: cfg.attackCd,
          xp: cfg.xp,
          radius: cfg.radius,
          drawH: cfg.drawH,
          isBoss: Boolean(cfg.isBoss),
          aiState: 'idle',
          aiTimer: 0,
          cdTimer: 0.4,
          facing: -1,
          anim: Math.random() * 6,
          moving: false,
          homeX: s.x,
          homeY: s.y,
          waypoints: this._buildPatrolWaypoints(s.x, s.y, cfg.radius, Boolean(cfg.isBoss)),
          wpIndex: 0,
          patrolWait: 0.35 + Math.random() * 1.1,
          dustTimer: Math.random() * 0.25,
          currentFrame: cfg.isBoss ? 'enemy_boss' : s.type === 'wolf' ? 'enemy_wolf' : 'enemy_bandit',
          hitFlash: 0,
          telegraphAngle: 0,
          slamMode: false,
          jumpZ: 0,
          dead: false,
          remove: false,
        };
      });

      this.projectiles = [];
      this.slashes = [];
      this.lotusRings = [];
      this.loots = [];
      this.afterimages = [];
      this.dustPuffs = [];
      this.impacts = [];
      this.dashBursts = [];
      this.groundCraters = [];
      this.popups = [];
      this.sparks = [];
      this.moveTarget = null;
      this.movePath = [];
      this.attackTarget = null;
      this.clickMarker = null;
      this.keys = {};
      this.dialogIndex = 0;
      this.kills = 0;
      this.silver = 0;
      this.bossWarned = false;
      this.npcFacing = 1;
      this.propAlphas = this.map.props.map(() => 1.0);

      // Frame the inn, courtyard, hero, NPC & arched bridge dramatically on start
      this.camX = WX.clamp(this.player.x - CANVAS_W * 0.48, 0, WORLD_W - CANVAS_W);
      this.camY = WX.clamp(this.player.y - CANVAS_H * 0.56, 0, WORLD_H - CANVAS_H);
      if (this.lighting) this.lighting.clearShake();
      this.audio.setBossMode(false);
    }

    startNewGame() {
      this._initWorld();
      this.state = S.PLAYING;
      this.audio.startMusic();
      this._notify();
    }

    togglePause() {
      if (this.state === S.PAUSED) {
        this.state = this.prevState || S.PLAYING;
        this.keys = {};
        this.audio.resumeIfNeeded();
        this._notify();
      } else if (this.state === S.PLAYING || this.state === S.DIALOG) {
        this.prevState = this.state;
        this.state = S.PAUSED;
        this.keys = {};
        this.audio.pauseMusic();
        this._notify();
      }
    }

    cycleTimePreset() {
      const next = this.lighting.cyclePreset();
      this._notify();
      return next;
    }

    _notify() {
      if (this.onStateChange) this.onStateChange(this.state);
    }

    onKeyDown(code, e) {
      if (e && (e.metaKey || e.ctrlKey || e.altKey)) return;
      if (e && e.preventDefault && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      this.audio.unlock();
      const repeat = Boolean(e && e.repeat);
      this.keys[code] = true;
      if (repeat) return;

      if (code === 'KeyM') {
        this.audio.toggleMute();
        this._notify();
        return;
      }
      if (code === 'KeyP' || code === 'Escape') {
        if (this.state === S.DIALOG) {
          this.state = S.PLAYING;
          this._notify();
        } else {
          this.togglePause();
        }
        return;
      }
      if (code === 'KeyR' && this.state !== S.TITLE) {
        this.startNewGame();
        return;
      }
      if (this.state === S.TITLE || this.state === S.VICTORY || this.state === S.DEFEAT) {
        if (code === 'Enter' || code === 'Space') this.startNewGame();
        return;
      }
      if (this.state === S.DIALOG) {
        if (code === 'KeyF' || code === 'Enter' || code === 'Space') this.advanceDialog();
        return;
      }
      if (this.state !== S.PLAYING) {
        // Keep the living painting breathing & gently patrolling even on TITLE screen!
        if (this.state === S.TITLE) {
          for (let i = 0; i < this.enemies.length; i++) {
            const en = this.enemies[i];
            if (en.dead) continue;
            en.anim += dt;
            this._stepEnemyPatrol(en, dt);
          }
          for (let i = this.dustPuffs.length - 1; i >= 0; i--) {
            const d = this.dustPuffs[i];
            d.life -= dt;
            d.x += d.vx * dt;
            d.y += d.vy * dt;
            if (d.life <= 0) this.dustPuffs.splice(i, 1);
          }
        }
        return;
      }

      if (code === 'KeyJ') this.castSwordCombo();
      else if (code === 'KeyK') this.castQiWave();
      else if (code === 'KeyL') this.castLotusSkill();
      else if (code === 'Space') this.castDash();
      else if (code === 'Digit1') this.usePotion('hp');
      else if (code === 'Digit2') this.usePotion('mp');
      else if (code === 'KeyF') this.tryInteractNpc();
    }

    onKeyUp(code) {
      this.keys[code] = false;
    }

    releaseAllKeys() {
      this.keys = {};
    }

    onPointerDown(sx, sy, button) {
      this.audio.unlock();
      if (this.state === S.TITLE || this.state === S.VICTORY || this.state === S.DEFEAT) {
        this.startNewGame();
        return;
      }
      if (this.state === S.DIALOG) {
        this.advanceDialog();
        return;
      }
      if (this.state !== S.PLAYING) {
        // Keep the living painting breathing & gently patrolling even on TITLE screen!
        if (this.state === S.TITLE) {
          for (let i = 0; i < this.enemies.length; i++) {
            const en = this.enemies[i];
            if (en.dead) continue;
            en.anim += dt;
            this._stepEnemyPatrol(en, dt);
          }
          for (let i = this.dustPuffs.length - 1; i >= 0; i--) {
            const d = this.dustPuffs[i];
            d.life -= dt;
            d.x += d.vx * dt;
            d.y += d.vy * dt;
            if (d.life <= 0) this.dustPuffs.splice(i, 1);
          }
        }
        return;
      }

      const wx = sx + this.camX;
      const wy = sy + this.camY;

      if (button === 2) {
        this.castQiWave(wx, wy);
        return;
      }

      // Click enemy to chase & slash
      for (let i = 0; i < this.enemies.length; i++) {
        const en = this.enemies[i];
        if (en.dead) continue;
        if (Math.hypot(wx - en.x, wy - (en.y - en.drawH * 0.45)) < (en.isBoss ? 78 : 54)) {
          this.attackTarget = en;
          this.moveTarget = null;
          this.movePath = [];
          return;
        }
      }

      // Click NPC to talk if nearby
      const npc = this.map.npc;
      if (Math.hypot(wx - npc.x, wy - (npc.y - 52)) < 54 && Math.hypot(this.player.x - npc.x, this.player.y - npc.y) < 200) {
        this.tryInteractNpc();
        return;
      }

      this.attackTarget = null;
      const path = this._findPath(this.player.x, this.player.y, wx, wy);
      if (path && path.length > 0) {
        this.movePath = path;
        this.moveTarget = path[0];
      } else {
        this.movePath = [];
        this.moveTarget = { x: wx, y: wy };
      }
      this.clickMarker = { x: wx, y: wy, life: 0.45 };
    }

    // Fast 64x36 grid BFS pathfinding (routes seamlessly across the arched bridge!)
    _findPath(sx, sy, gx, gy) {
      const cell = 32;
      const cols = Math.floor(WORLD_W / cell);
      const rows = Math.floor(WORLD_H / cell);
      const sc = WX.clamp(Math.floor(sx / cell), 1, cols - 2);
      const sr = WX.clamp(Math.floor(sy / cell), 1, rows - 2);
      let gc = WX.clamp(Math.floor(gx / cell), 1, cols - 2);
      let gr = WX.clamp(Math.floor(gy / cell), 1, rows - 2);

      if (!this.map.isWalkable((gc + 0.5) * cell, (gr + 0.5) * cell, 18)) {
        let found = false;
        for (let rad = 1; rad <= 5 && !found; rad++) {
          for (let dr = -rad; dr <= rad && !found; dr++) {
            for (let dc = -rad; dc <= rad && !found; dc++) {
              const nc = gc + dc;
              const nr = gr + dr;
              if (nc < 1 || nc >= cols - 1 || nr < 1 || nr >= rows - 1) continue;
              if (this.map.isWalkable((nc + 0.5) * cell, (nr + 0.5) * cell, 18)) {
                gc = nc;
                gr = nr;
                found = true;
              }
            }
          }
        }
        if (!found) return null;
      }

      if (sc === gc && sr === gr) return [{ x: gx, y: gy }];

      const key = (c, r) => r * cols + c;
      const visited = new Uint8Array(cols * rows);
      const parent = new Int32Array(cols * rows).fill(-1);
      const q = [key(sc, sr)];
      visited[key(sc, sr)] = 1;
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
      let reached = false;
      let head = 0;

      while (head < q.length) {
        const cur = q[head++];
        const cc = cur % cols;
        const cr = (cur - cc) / cols;
        if (cc === gc && cr === gr) {
          reached = true;
          break;
        }
        for (let i = 0; i < 8; i++) {
          const nc = cc + dirs[i][0];
          const nr = cr + dirs[i][1];
          if (nc < 1 || nc >= cols - 1 || nr < 1 || nr >= rows - 1) continue;
          const nk = key(nc, nr);
          if (visited[nk]) continue;
          if (!this.map.isWalkable((nc + 0.5) * cell, (nr + 0.5) * cell, 18)) continue;
          visited[nk] = 1;
          parent[nk] = cur;
          q.push(nk);
        }
      }

      if (!reached) return null;
      const path = [];
      let cur = key(gc, gr);
      const startKey = key(sc, sr);
      while (cur !== -1 && cur !== startKey) {
        const cc = cur % cols;
        const cr = (cur - cc) / cols;
        path.push({ x: (cc + 0.5) * cell, y: (cr + 0.5) * cell });
        cur = parent[cur];
      }
      path.reverse();
      if (path.length > 0 && this.map.isWalkable(gx, gy, PB.RADIUS)) {
        path[path.length - 1] = { x: gx, y: gy };
      }
      return path;
    }

    castSwordCombo(tx, ty) {
      const p = this.player;
      if (p.attackCd > 0 || p.dashTimer > 0) return false;
      if (tx != null && ty != null) {
        p.angle = Math.atan2(ty - p.y, tx - p.x);
        p.facingX = Math.cos(p.angle) >= 0 ? 1 : -1;
        p.facingY = Math.sin(p.angle) >= 0 ? 1 : -1;
      }

      const step = p.comboTimer > 0 ? p.comboStep : 0;
      p.comboStep = (step + 1) % 3;
      p.comboTimer = PB.COMBO_WINDOW;
      p.attackCd = step === 2 ? PB.ATTACK_CD * 1.25 : PB.ATTACK_CD;
      p.attackTimer = 0.24;

      const mult = step === 2 ? 1.55 : step === 1 ? 1.2 : 1.0;
      const range = step === 2 ? 148 : 122;
      const arcColor = step === 2 ? '#ffe48a' : '#80fff0';
      const slashLife = step === 2 ? 0.28 : 0.22;
      this.audio.playSfx(step === 2 ? 'sword3' : step === 1 ? 'sword2' : 'sword1');

      this.slashes.push({
        x: p.x,
        y: p.y - 46,
        angle: p.angle,
        radius: step === 2 ? 118 : 94,
        step,
        vfxKey: step === 2 ? 'vfx_slash_gold' : 'vfx_slash_cyan',
        flipY: step === 1,
        color: arcColor,
        life: slashLife,
        maxLife: slashLife,
      });

      if (step === 2) {
        this.dashBursts.push({ x: p.x + Math.cos(p.angle) * 26, y: p.y, radius: 138, color: '#ffdf78', life: 0.34, maxLife: 0.34 });
        this._spawnSparks(p.x + Math.cos(p.angle) * 56, p.y - 46, '#ffe078', 8);
      }

      let hitAny = false;
      for (let i = 0; i < this.enemies.length; i++) {
        const en = this.enemies[i];
        if (en.dead) continue;
        const dx = en.x - p.x;
        const dy = en.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > range + en.radius) continue;
        const angTo = Math.atan2(dy, dx);
        let diff = Math.abs(angTo - p.angle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff <= 1.35 || dist < 64) {
          this._damageEnemy(en, Math.round(p.atk * mult), dx, dy, step === 2 ? 26 : 14);
          hitAny = true;
        }
      }
      if (hitAny && step === 2) this.lighting.triggerShake(4.8, 0.16);
      return true;
    }

    castQiWave(tx, ty) {
      const p = this.player;
      if (p.qiCd > 0 || p.mp < PB.QI_MP) return false;
      p.mp -= PB.QI_MP;
      p.qiCd = PB.QI_CD;
      p.attackTimer = 0.22;
      if (tx != null && ty != null) {
        p.angle = Math.atan2(ty - p.y, tx - p.x);
        p.facingX = Math.cos(p.angle) >= 0 ? 1 : -1;
        p.facingY = Math.sin(p.angle) >= 0 ? 1 : -1;
      }
      const dx = Math.cos(p.angle);
      const dy = Math.sin(p.angle);
      this.audio.playSfx('qiWave');
      this.projectiles.push({
        x: p.x + dx * 38,
        y: p.y + dy * 38,
        vx: dx * 520,
        vy: dy * 520,
        angle: p.angle,
        damage: Math.round(p.atk * 1.45),
        life: 0.9,
        hitIds: new Set(),
        trail: [{ x: p.x + dx * 38, y: p.y + dy * 38 }],
        sparkTimer: 0,
      });
      this.lighting.triggerShake(2.4, 0.1);
      return true;
    }

    castLotusSkill() {
      const p = this.player;
      if (p.lotusCd > 0 || p.mp < PB.LOTUS_MP) return false;
      p.mp -= PB.LOTUS_MP;
      p.lotusCd = PB.LOTUS_CD;
      this.audio.playSfx('lotusSkill');
      this.lotusRings.push({
        x: p.x,
        y: p.y,
        radius: 195,
        life: 1.4,
        maxLife: 1.4,
        tickTimer: 0.01,
        damage: Math.round(p.atk * 0.95),
        swords: 6,
        moteTimer: 0,
      });
      this.dashBursts.push({ x: p.x, y: p.y, radius: 195, color: '#ffe078', life: 0.42, maxLife: 0.42 });
      this.lighting.triggerShake(5.0, 0.22);
      return true;
    }

    castDash() {
      const p = this.player;
      if (p.dashCd > 0 || p.mp < PB.DASH_MP || p.dashTimer > 0) return false;
      p.mp -= PB.DASH_MP;
      p.dashCd = PB.DASH_CD;
      p.dashTimer = PB.DASH_DURATION;
      p.invulnTimer = Math.max(p.invulnTimer, PB.DASH_INVULN);
      p.dashVx = Math.cos(p.angle) * PB.DASH_SPEED;
      p.dashVy = Math.sin(p.angle) * PB.DASH_SPEED;
      this.dashBursts.push({ x: p.x, y: p.y, radius: 88, color: '#94fff2', life: 0.32, maxLife: 0.32 });
      this._spawnSparks(p.x, p.y - 26, '#94fff2', 7);
      this.audio.playSfx('dash');
      return true;
    }

    usePotion(kind) {
      const p = this.player;
      if (kind === 'hp') {
        if (p.potionsHp <= 0 || p.hp >= p.maxHp) return false;
        p.potionsHp -= 1;
        const heal = Math.min(p.maxHp - p.hp, PB.POTION_HP_HEAL);
        p.hp += heal;
        this.audio.playSfx('potion');
        this._spawnPopup(p.x, p.y - 108, '+' + Math.round(heal) + ' 气血', '#8cff9e', false);
        return true;
      }
      if (kind === 'mp') {
        if (p.potionsMp <= 0 || p.mp >= p.maxMp) return false;
        p.potionsMp -= 1;
        const gain = Math.min(p.maxMp - p.mp, PB.POTION_MP_HEAL);
        p.mp += gain;
        this.audio.playSfx('potion');
        this._spawnPopup(p.x, p.y - 108, '+' + Math.round(gain) + ' 内力', '#7de3ff', false);
        return true;
      }
      return false;
    }

    tryInteractNpc() {
      const npc = this.map.npc;
      if (Math.hypot(this.player.x - npc.x, this.player.y - npc.y) <= 175) {
        this.state = S.DIALOG;
        this.dialogIndex = 0;
        this.moveTarget = null;
        this.movePath = [];
        this.attackTarget = null;
        this.player.hp = this.player.maxHp;
        this.player.mp = this.player.maxMp;
        this.audio.playSfx('talk');
        this._spawnPopup(this.player.x, this.player.y - 115, '调息恢复全满', '#ffe994', false);
        this._notify();
        return true;
      }
      return false;
    }

    advanceDialog() {
      this.dialogIndex += 1;
      if (this.dialogIndex >= this.map.npc.dialog.length) {
        this.state = S.PLAYING;
        this.dialogIndex = 0;
        this._notify();
      } else {
        this.audio.playSfx('talk');
      }
    }

    _damageEnemy(en, baseDmg, dx, dy, knock) {
      if (en.dead) return;
      const isCrit = Math.random() < 0.24;
      const dmg = Math.round(baseDmg * (isCrit ? 1.65 : 0.92 + Math.random() * 0.16));
      en.hp = Math.max(0, en.hp - dmg);
      en.hitFlash = 0.14;

      if (en.isBoss && !this.bossWarned) {
        this.bossWarned = true;
        this.audio.setBossMode(true);
        this.audio.playSfx('bossWarn');
      }

      const len = Math.hypot(dx, dy);
      if (len > 0.001 && !en.isBoss) {
        this._moveWithSlide(en, (dx / len) * knock, (dy / len) * knock);
      }

      this.audio.playSfx(isCrit ? 'crit' : 'hit');
      this._spawnPopup(en.x, en.y - en.drawH - 6, isCrit ? '暴击! ' + dmg : String(dmg), isCrit ? '#ffdf6b' : '#fff7eb', isCrit);
      this._spawnSparks(en.x, en.y - en.drawH * 0.45, isCrit ? '#ffd95e' : '#94fff2', isCrit ? 12 : 7);
      this.impacts.push({
        x: en.x + (Math.random() - 0.5) * 18,
        y: en.y - en.drawH * 0.48 + (Math.random() - 0.5) * 14,
        size: isCrit ? 118 : 78,
        rot: Math.random() * Math.PI,
        crit: isCrit,
        life: isCrit ? 0.24 : 0.18,
        maxLife: isCrit ? 0.24 : 0.18,
      });
      if (isCrit) this.lighting.triggerShake(3.6, 0.12);

      if (en.hp <= 0) {
        en.dead = true;
        en.remove = true;
        this.kills += 1;
        this.audio.playSfx('kill');
        this._gainXp(en.xp);
        this._dropLoot(en);
        this.lighting.triggerShake(en.isBoss ? 9.5 : 3.2, en.isBoss ? 0.4 : 0.14);
        if (en.isBoss) {
          this.audio.setBossMode(false);
          this.audio.playSfx('levelUp');
          this.state = S.VICTORY;
          this._notify();
        }
      }
    }

    _damagePlayer(dmg) {
      const p = this.player;
      if (p.invulnTimer > 0 || this.state !== S.PLAYING) return;
      p.hp = Math.max(0, p.hp - dmg);
      p.hitFlash = 0.2;
      p.invulnTimer = 0.45;
      this.audio.playSfx('hurt');
      this.lighting.triggerShake(5.0, 0.18);
      this._spawnPopup(p.x, p.y - 108, '-' + dmg, '#ff6d59', false);
      if (p.hp <= 0) {
        this.state = S.DEFEAT;
        this.audio.setBossMode(false);
        this._notify();
      }
    }

    _gainXp(amount) {
      const p = this.player;
      p.xp += amount;
      while (p.xp >= p.xpNext) {
        p.xp -= p.xpNext;
        p.level += 1;
        p.xpNext = Math.round(p.xpNext * 1.45);
        p.maxHp += 40;
        p.maxMp += 20;
        p.atk += 6;
        p.hp = p.maxHp;
        p.mp = p.maxMp;
        this.audio.playSfx('levelUp');
        this._spawnPopup(p.x, p.y - 128, '升级! Lv.' + p.level, '#ffe975', true);
        this.lotusRings.push({ x: p.x, y: p.y, radius: 130, life: 0.7, maxLife: 0.7, tickTimer: 99, damage: 0, swords: 0, moteTimer: 0 });
      }
    }

    _dropLoot(en) {
      this.loots.push({
        type: 'silver',
        amount: en.isBoss ? 180 : 18 + Math.floor(Math.random() * 14),
        x: en.x + (Math.random() - 0.5) * 32,
        y: en.y + (Math.random() - 0.5) * 20,
        bob: Math.random() * 6,
      });
      const r = Math.random();
      if (en.isBoss) {
        this.loots.push({ type: 'chest', x: en.x, y: en.y, bob: 0 });
      } else if (r < 0.35) {
        this.loots.push({ type: 'hp', x: en.x - 18, y: en.y + 12, bob: 1 });
      } else if (r < 0.62) {
        this.loots.push({ type: 'mp', x: en.x + 18, y: en.y - 10, bob: 2 });
      } else if (r < 0.76) {
        this.loots.push({ type: 'chest', x: en.x, y: en.y, bob: 0 });
      }
    }

    _spawnPopup(x, y, text, color, big) {
      this.popups.push({ x, y, text, color, big, life: 0.9, maxLife: 0.9 });
    }

    _spawnSparks(x, y, color, count, opts) {
      const o = opts || {};
      for (let i = 0; i < count; i++) {
        const ang = o.up ? -Math.PI * 0.5 + (Math.random() - 0.5) * 0.8 : Math.random() * Math.PI * 2;
        const spd = o.spd != null ? o.spd * (0.65 + Math.random() * 0.7) : 110 + Math.random() * 190;
        this.sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - (o.up ? 10 : 40),
          color,
          life: o.life != null ? o.life + Math.random() * 0.18 : 0.28 + Math.random() * 0.18,
          maxLife: o.life != null ? o.life + 0.18 : 0.46,
          gravity: o.gravity != null ? o.gravity : 260,
          size: o.size || 2.4,
        });
      }
    }

    _spawnDust(x, y, size) {
      const sz = size || 8;
      if (this.dustPuffs.length > 80) this.dustPuffs.shift();
      this.dustPuffs.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 18,
        vy: -10 - Math.random() * 14,
        r: sz,
        maxR: sz * 2.15,
        life: 0.42 + Math.random() * 0.14,
        maxLife: 0.56,
      });
    }

    _buildPatrolWaypoints(sx, sy, radius, isBoss) {
      const pts = [{ x: sx, y: sy }];
      const span = isBoss ? 86 : 112;
      const dirs = isBoss
        ? [[-span, -span * 0.35], [span * 0.85, span * 0.32], [-span * 0.4, span * 0.55]]
        : [[-span, -span * 0.45], [span, span * 0.3], [span * 0.4, -span * 0.6], [-span * 0.6, span * 0.55]];
      const startOff = Math.floor(Math.random() * dirs.length);
      for (let k = 0; k < dirs.length && pts.length < 3; k++) {
        const d = dirs[(startOff + k) % dirs.length];
        const wx = WX.clamp(sx + d[0], 60, WORLD_W - 60);
        const wy = WX.clamp(sy + d[1], 60, WORLD_H - 60);
        if (this.map.isWalkable(wx, wy, radius + 6)) {
          pts.push({ x: wx, y: wy });
        }
      }
      if (pts.length === 1) {
        // Short fallback nudge so every enemy breathes and shifts subtly
        for (const d of [[-48, 0], [48, 0], [0, -36], [0, 36]]) {
          if (this.map.isWalkable(sx + d[0], sy + d[1], radius + 4)) {
            pts.push({ x: sx + d[0], y: sy + d[1] });
            break;
          }
        }
      }
      return pts;
    }

    _resolveAnimKey(primary, fallback) {
      if (this.art && this.art.has && this.art.has(primary)) return primary;
      return fallback;
    }

    _pickHeroFrame(p) {
      if (p.attackTimer > 0) {
        const prog = 1 - Math.max(0, p.attackTimer / 0.24);
        const idx = prog < 0.22 ? 0 : prog < 0.5 ? 1 : prog < 0.78 ? 2 : 3;
        return this._resolveAnimKey('hero_slash_' + idx, 'hero_slash');
      }
      if (p.moving) {
        const idx = Math.floor(p.walkAnim * 9.5) % 4;
        return this._resolveAnimKey('hero_run_' + idx, 'hero_run');
      }
      return p.facingY < 0 ? 'hero_ne' : 'hero_se';
    }

    _pickEnemyFrame(en) {
      if (en.isBoss) {
        if (en.aiState === 'windup') return this._resolveAnimKey('boss_windup', 'enemy_boss');
        if (en.aiState === 'swing') return this._resolveAnimKey('boss_slam', 'enemy_boss');
        if (en.moving) {
          const seq = ['boss_walk_0', 'enemy_boss', 'boss_walk_1', 'enemy_boss'];
          const rate = en.aiState === 'chase' ? 5.2 : 3.2;
          return this._resolveAnimKey(seq[Math.floor(en.anim * rate) % seq.length], 'enemy_boss');
        }
        return 'enemy_boss';
      }
      if (en.type === 'wolf') {
        if (en.moving) {
          const seq = ['wolf_run_0', 'enemy_wolf', 'wolf_run_1'];
          const rate = en.aiState === 'chase' ? 8.5 : 5.0;
          return this._resolveAnimKey(seq[Math.floor(en.anim * rate) % seq.length], 'enemy_wolf');
        }
        return 'enemy_wolf';
      }
      if (en.moving) {
        const seq = ['bandit_walk_0', 'enemy_bandit', 'bandit_walk_1', 'enemy_bandit'];
        const rate = en.aiState === 'chase' ? 6.5 : 4.0;
        return this._resolveAnimKey(seq[Math.floor(en.anim * rate) % seq.length], 'enemy_bandit');
      }
      return 'enemy_bandit';
    }

    _stepEnemyPatrol(en, dt) {
      en.moving = false;
      if (!en.waypoints || en.waypoints.length < 2) {
        en.aiState = 'idle';
        en.currentFrame = this._pickEnemyFrame(en);
        return;
      }
      if (en.patrolWait > 0) {
        en.patrolWait -= dt;
        en.aiState = 'idle';
        en.currentFrame = this._pickEnemyFrame(en);
        return;
      }
      const wp = en.waypoints[en.wpIndex % en.waypoints.length];
      const wx = wp.x - en.x;
      const wy = wp.y - en.y;
      const wDist = Math.hypot(wx, wy);
      if (wDist < 14) {
        en.wpIndex = (en.wpIndex + 1) % en.waypoints.length;
        en.patrolWait = 0.7 + Math.random() * 1.1;
        en.aiState = 'idle';
        en.currentFrame = this._pickEnemyFrame(en);
        return;
      }
      const pSpeed = en.speed * (en.isBoss ? 0.36 : 0.45);
      en.facing = wx >= 0 ? 1 : -1;
      const moved = this._moveWithSlide(en, (wx / wDist) * pSpeed * dt, (wy / wDist) * pSpeed * dt);
      if (moved) {
        en.aiState = 'patrol';
        en.moving = true;
        en.dustTimer -= dt;
        if (en.dustTimer <= 0) {
          en.dustTimer = en.isBoss ? 0.42 : en.type === 'wolf' ? 0.28 : 0.34;
          this._spawnDust(en.x, en.y - 2, en.isBoss ? 9 : 6);
        }
      } else {
        en.wpIndex = (en.wpIndex + 1) % en.waypoints.length;
        en.patrolWait = 0.55 + Math.random() * 0.7;
        en.aiState = 'idle';
      }
      en.currentFrame = this._pickEnemyFrame(en);
    }

    _moveWithSlide(ent, dx, dy) {
      const r = ent.radius || PB.RADIUS;
      if (this.map.isWalkable(ent.x + dx, ent.y + dy, r)) {
        ent.x += dx;
        ent.y += dy;
        return true;
      }
      let moved = false;
      if (Math.abs(dx) > 0.01 && this.map.isWalkable(ent.x + dx, ent.y, r)) {
        ent.x += dx;
        moved = true;
      }
      if (Math.abs(dy) > 0.01 && this.map.isWalkable(ent.x, ent.y + dy, r)) {
        ent.y += dy;
        moved = true;
      }
      return moved;
    }

    startLoop() {
      if (this.running || typeof requestAnimationFrame === 'undefined') return;
      this.running = true;
      this.lastTime = performance.now();
      const tick = (now) => {
        if (!this.running) return;
        const raw = (now - this.lastTime) / 1000;
        this.lastTime = now;
        this.accumulator += WX.clamp(raw, 0, MAX_FRAME_DT);
        while (this.accumulator >= FIXED_DT) {
          this.step(FIXED_DT);
          this.accumulator -= FIXED_DT;
        }
        this.render();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    step(dt) {
      this.time += dt;
      if (this.lighting) this.lighting.update(dt);

      if (this.state !== S.PLAYING) {
        // Keep the living painting breathing & gently patrolling even on TITLE screen!
        if (this.state === S.TITLE) {
          for (let i = 0; i < this.enemies.length; i++) {
            const en = this.enemies[i];
            if (en.dead) continue;
            en.anim += dt;
            this._stepEnemyPatrol(en, dt);
          }
          for (let i = this.dustPuffs.length - 1; i >= 0; i--) {
            const d = this.dustPuffs[i];
            d.life -= dt;
            d.x += d.vx * dt;
            d.y += d.vy * dt;
            if (d.life <= 0) this.dustPuffs.splice(i, 1);
          }
        }
        return;
      }

      const p = this.player;
      p.attackCd = Math.max(0, p.attackCd - dt);
      p.attackTimer = Math.max(0, p.attackTimer - dt);
      p.comboTimer = Math.max(0, p.comboTimer - dt);
      p.qiCd = Math.max(0, p.qiCd - dt);
      p.lotusCd = Math.max(0, p.lotusCd - dt);
      p.dashCd = Math.max(0, p.dashCd - dt);
      p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      p.hitFlash = Math.max(0, p.hitFlash - dt);
      p.hp = Math.min(p.maxHp, p.hp + PB.HP_REGEN * dt);
      p.mp = Math.min(p.maxMp, p.mp + PB.MP_REGEN * dt);

      p.moving = false;
      if (p.dashTimer > 0) {
        p.dashTimer = Math.max(0, p.dashTimer - dt);
        this._moveWithSlide(p, p.dashVx * dt, p.dashVy * dt);
        p.moving = true;
        p.walkAnim += dt * 1.4;
        p.dustTimer -= dt;
        if (p.dustTimer <= 0) {
          p.dustTimer = 0.08;
          this._spawnDust(p.x, p.y - 2, 10);
        }
        this.afterimages.push({ x: p.x, y: p.y, facingX: p.facingX, facingY: p.facingY, frame: p.currentFrame, life: 0.24, maxLife: 0.24 });
      } else {
        let ix = 0;
        let iy = 0;
        if (this.keys.KeyA || this.keys.ArrowLeft) ix -= 1;
        if (this.keys.KeyD || this.keys.ArrowRight) ix += 1;
        if (this.keys.KeyW || this.keys.ArrowUp) iy -= 1;
        if (this.keys.KeyS || this.keys.ArrowDown) iy += 1;

        if (ix !== 0 || iy !== 0) {
          this.moveTarget = null;
          this.movePath = [];
          this.attackTarget = null;
          const len = Math.hypot(ix, iy);
          const nx = ix / len;
          const ny = iy / len;
          this._moveWithSlide(p, nx * PB.SPEED * dt, ny * PB.SPEED * dt);
          p.angle = Math.atan2(ny, nx);
          if (Math.abs(nx) > 0.1) p.facingX = nx > 0 ? 1 : -1;
          if (Math.abs(ny) > 0.1) p.facingY = ny > 0 ? 1 : -1;
          p.moving = true;
          p.walkAnim += dt;
        } else if (this.attackTarget && !this.attackTarget.dead) {
          const dx = this.attackTarget.x - p.x;
          const dy = this.attackTarget.y - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= 98) {
            this.castSwordCombo(this.attackTarget.x, this.attackTarget.y);
          } else {
            this._moveWithSlide(p, (dx / dist) * PB.SPEED * dt, (dy / dist) * PB.SPEED * dt);
            p.angle = Math.atan2(dy, dx);
            p.facingX = dx >= 0 ? 1 : -1;
            p.facingY = dy >= 0 ? 1 : -1;
            p.moving = true;
            p.walkAnim += dt;
          }
        } else if (this.moveTarget) {
          const dx = this.moveTarget.x - p.x;
          const dy = this.moveTarget.y - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 18) {
            if (this.movePath.length > 1) {
              this.movePath.shift();
              this.moveTarget = this.movePath[0];
            } else {
              this.movePath = [];
              this.moveTarget = null;
            }
          } else {
            const moved = this._moveWithSlide(p, (dx / dist) * PB.SPEED * dt, (dy / dist) * PB.SPEED * dt);
            p.angle = Math.atan2(dy, dx);
            p.facingX = dx >= 0 ? 1 : -1;
            p.facingY = dy >= 0 ? 1 : -1;
            p.moving = moved;
            p.walkAnim += dt;
            if (!moved) {
              this.movePath = [];
              this.moveTarget = null;
            }
          }
        }
      }

      // Update hero frame & footstep dust
      if (p.moving && p.dashTimer <= 0) {
        p.dustTimer -= dt;
        if (p.dustTimer <= 0) {
          p.dustTimer = 0.21;
          this._spawnDust(p.x - p.facingX * 10, p.y - 2, 7.5);
        }
      }
      p.currentFrame = this._pickHeroFrame(p);

      // Keep the elder facing the approaching hero
      const npc = this.map.npc;
      if (Math.hypot(p.x - npc.x, p.y - npc.y) < 300) {
        if (p.x < npc.x - 16) this.npcFacing = -1;
        else if (p.x > npc.x + 16) this.npcFacing = 1;
      }

      // Projectiles
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.life -= dt;
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        pr.trail.push({ x: pr.x, y: pr.y });
        if (pr.trail.length > 10) pr.trail.shift();
        pr.sparkTimer -= dt;
        if (pr.sparkTimer <= 0) {
          pr.sparkTimer = 0.035;
          this._spawnSparks(pr.x - Math.cos(pr.angle) * 16, pr.y - 44, '#8effef', 1, { spd: 55, gravity: -30, life: 0.22, size: 1.8 });
        }
        for (let j = 0; j < this.enemies.length; j++) {
          const en = this.enemies[j];
          if (en.dead || pr.hitIds.has(en.id)) continue;
          if (Math.hypot(en.x - pr.x, en.y - pr.y) < en.radius + 42) {
            pr.hitIds.add(en.id);
            this._damageEnemy(en, pr.damage, pr.vx, pr.vy, 18);
          }
        }
        if (pr.life <= 0) this.projectiles.splice(i, 1);
      }

      // Lotus AoE rings
      for (let i = this.lotusRings.length - 1; i >= 0; i--) {
        const lr = this.lotusRings[i];
        lr.life -= dt;
        lr.moteTimer = (lr.moteTimer || 0) - dt;
        if (lr.moteTimer <= 0) {
          lr.moteTimer = 0.07;
          const a = Math.random() * Math.PI * 2;
          const rad = lr.radius * (0.35 + Math.random() * 0.55);
          this._spawnSparks(lr.x + Math.cos(a) * rad, lr.y + Math.sin(a) * rad * 0.54, '#ffe484', 1, { up: true, spd: 85, gravity: -95, life: 0.45, size: 2.2 });
        }
        if (lr.damage > 0) {
          lr.tickTimer -= dt;
          if (lr.tickTimer <= 0) {
            lr.tickTimer = 0.28;
            for (let j = 0; j < this.enemies.length; j++) {
              const en = this.enemies[j];
              if (en.dead) continue;
              const dx = en.x - lr.x;
              const dy = en.y - lr.y;
              if (Math.hypot(dx, dy) <= lr.radius + en.radius) {
                this._damageEnemy(en, lr.damage, dx, dy, 16);
              }
            }
          }
        }
        if (lr.life <= 0) this.lotusRings.splice(i, 1);
      }

      // Enemy AI
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const en = this.enemies[i];
        if (en.remove) {
          this.enemies.splice(i, 1);
          continue;
        }
        en.anim += dt;
        en.moving = false;
        en.hitFlash = Math.max(0, en.hitFlash - dt);
        en.cdTimer = Math.max(0, en.cdTimer - dt);

        const dx = p.x - en.x;
        const dy = p.y - en.y;
        const dist = Math.hypot(dx, dy);

        if (en.isBoss && dist < en.aggroRange && !this.bossWarned) {
          this.bossWarned = true;
          this.audio.setBossMode(true);
          this.audio.playSfx('bossWarn');
        }

        if (en.aiState === 'windup') {
          en.aiTimer -= dt;
          if (en.isBoss && en.slamMode) {
            const prog = 1 - Math.max(0, en.aiTimer / Math.max(0.01, en.windup));
            en.jumpZ = Math.sin(prog * Math.PI) * 62;
            if (Math.random() < 0.35) this._spawnSparks(en.x + (Math.random() - 0.5) * 90, en.y, '#ff7430', 1, { up: true, spd: 80, gravity: -90, life: 0.35 });
          } else {
            en.jumpZ = 0;
          }
          if (en.aiTimer <= 0) {
            en.aiState = 'swing';
            en.aiTimer = 0.22;
            en.jumpZ = 0;
            const hitRange = en.isBoss && en.slamMode ? 185 : en.attackRange + 36;
            if (dist <= hitRange) {
              this._damagePlayer(en.isBoss && en.slamMode ? Math.round(en.atk * 1.25) : en.atk);
            }
            if (en.isBoss) {
              if (en.slamMode) {
                this.lighting.triggerShake(7.0, 0.24);
                this._spawnSparks(en.x, en.y - 20, '#ff8b38', 22);
                for (let d = 0; d < 6; d++) this._spawnDust(en.x + (Math.random() - 0.5) * 90, en.y, 12);
                this.groundCraters.push({ x: en.x, y: en.y, radius: 175, life: 0.9, maxLife: 0.9 });
                this.dashBursts.push({ x: en.x, y: en.y, radius: 195, color: '#ff7030', life: 0.38, maxLife: 0.38 });
                this.slashes.push({ x: en.x, y: en.y, angle: 0, radius: 175, color: '#ff6e30', life: 0.3, maxLife: 0.3, fullCircle: true });
              } else {
                this.lighting.triggerShake(4.2, 0.16);
                this._spawnSparks(en.x + Math.cos(en.telegraphAngle) * 70, en.y - 52, '#ff7d38', 10);
                this.slashes.push({ x: en.x, y: en.y - 52, angle: en.telegraphAngle, radius: 158, vfxKey: 'vfx_boss_fire', color: '#ff4f2e', life: 0.3, maxLife: 0.3 });
              }
            }
          }
          en.currentFrame = this._pickEnemyFrame(en);
        } else if (en.aiState === 'swing') {
          en.jumpZ = 0;
          en.aiTimer -= dt;
          if (en.aiTimer <= 0) {
            en.aiState = 'chase';
            en.cdTimer = en.attackCdBase;
          }
          en.currentFrame = this._pickEnemyFrame(en);
        } else if (dist <= en.aggroRange) {
          en.aiState = 'chase';
          en.facing = dx >= 0 ? 1 : -1;
          if (dist <= en.attackRange && en.cdTimer <= 0) {
            en.aiState = 'windup';
            en.aiTimer = en.windup;
            en.slamMode = en.isBoss && Math.random() < 0.45;
            en.telegraphAngle = Math.atan2(dy, dx);
          } else if (dist > en.attackRange * 0.72) {
            const moved = this._moveWithSlide(en, (dx / dist) * en.speed * dt, (dy / dist) * en.speed * dt);
            if (moved) {
              en.moving = true;
              en.dustTimer -= dt;
              if (en.dustTimer <= 0) {
                en.dustTimer = en.isBoss ? 0.32 : en.type === 'wolf' ? 0.2 : 0.28;
                this._spawnDust(en.x, en.y - 2, en.isBoss ? 10 : 7);
              }
            }
          }
          en.currentFrame = this._pickEnemyFrame(en);
        } else {
          en.jumpZ = 0;
          this._stepEnemyPatrol(en, dt);
        }
      }

      // Loot pickup
      for (let i = this.loots.length - 1; i >= 0; i--) {
        const lt = this.loots[i];
        lt.bob += dt * 4;
        if (Math.hypot(lt.x - p.x, lt.y - p.y) < 58) {
          this.audio.playSfx('loot');
          if (lt.type === 'silver') {
            this.silver += lt.amount;
            this._spawnPopup(p.x, p.y - 105, '+' + lt.amount + ' 银两', '#ffe994', false);
          } else if (lt.type === 'hp') {
            p.potionsHp += 1;
            this._spawnPopup(p.x, p.y - 105, '获得 金创药', '#8cff9e', false);
          } else if (lt.type === 'mp') {
            p.potionsMp += 1;
            this._spawnPopup(p.x, p.y - 105, '获得 回气丹', '#7de3ff', false);
          } else if (lt.type === 'chest') {
            p.atk += 5;
            this.silver += 80;
            this._spawnPopup(p.x, p.y - 122, '神兵秘籍! 攻击+5', '#e39eff', true);
          }
          this.loots.splice(i, 1);
        }
      }

      // FX decay
      for (let i = this.slashes.length - 1; i >= 0; i--) {
        this.slashes[i].life -= dt;
        if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
      }
      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].life -= dt;
        if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
      }
      for (let i = this.dustPuffs.length - 1; i >= 0; i--) {
        const d = this.dustPuffs[i];
        d.life -= dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.life <= 0) this.dustPuffs.splice(i, 1);
      }
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const po = this.popups[i];
        po.life -= dt;
        po.y -= 36 * dt;
        if (po.life <= 0) this.popups.splice(i, 1);
      }
      for (let i = this.impacts.length - 1; i >= 0; i--) {
        this.impacts[i].life -= dt;
        if (this.impacts[i].life <= 0) this.impacts.splice(i, 1);
      }
      for (let i = this.dashBursts.length - 1; i >= 0; i--) {
        this.dashBursts[i].life -= dt;
        if (this.dashBursts[i].life <= 0) this.dashBursts.splice(i, 1);
      }
      for (let i = this.groundCraters.length - 1; i >= 0; i--) {
        this.groundCraters[i].life -= dt;
        if (this.groundCraters[i].life <= 0) this.groundCraters.splice(i, 1);
      }
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const sk = this.sparks[i];
        sk.life -= dt;
        sk.x += sk.vx * dt;
        sk.y += sk.vy * dt;
        sk.vy += (sk.gravity != null ? sk.gravity : 260) * dt;
        if (sk.life <= 0) this.sparks.splice(i, 1);
      }
      if (this.clickMarker) {
        this.clickMarker.life -= dt;
        if (this.clickMarker.life <= 0) this.clickMarker = null;
      }

      // Smooth camera clamped cleanly inside 2048x1152 painted scene!
      const tCamX = WX.clamp(p.x - CANVAS_W * 0.5, 0, WORLD_W - CANVAS_W);
      const tCamY = WX.clamp(p.y - CANVAS_H * 0.52, 0, WORLD_H - CANVAS_H);
      this.camX += (tCamX - this.camX) * Math.min(1, dt * 6.0);
      this.camY += (tCamY - this.camY) * Math.min(1, dt * 6.0);

      // Occlusion fade for foreground Y-sorted pavilion/trees
      for (let i = 0; i < this.map.props.length; i++) {
        const pr = this.map.props[i];
        const behind = p.y < pr.y && Math.abs(p.x - pr.x) < pr.fadeW * 0.6 && p.y > pr.y - pr.fadeH;
        const want = behind ? 0.45 : 1.0;
        this.propAlphas[i] += (want - this.propAlphas[i]) * Math.min(1, dt * 10);
      }
    }

    render() {
      if (!this.ctx) return;
      const ctx = this.ctx;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      if (!this.art.ready || !this.art.images.bg) {
        ctx.fillStyle = '#14110f';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.fillStyle = '#e6c684';
        ctx.font = 'bold 26px "Songti SC", "PingFang SC", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('正在展卷加载江湖原画…… (' + this.art.loadedCount + '/' + this.art.totalCount + ')', CANVAS_W * 0.5, CANVAS_H * 0.5);
        return;
      }

      const shX = this.lighting.shakeX;
      const shY = this.lighting.shakeY;

      ctx.save();
      ctx.translate(-this.camX + shX, -this.camY + shY);

      // 1. High-resolution hand-painted panoramic map!
      ctx.drawImage(this.art.images.bg, 0, 0, WORLD_W, WORLD_H);

      // 2. Subtle animated water shimmer ripples on the creek
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(180, 245, 240, 0.24)';
      ctx.lineWidth = 1.8;
      for (let i = 0; i < this.map.waterSpots.length; i++) {
        const ws = this.map.waterSpots[i];
        const r = 10 + ((this.time * 16 + i * 11) % 34);
        ctx.globalAlpha = Math.max(0, 1 - r / 44) * 0.55;
        ctx.beginPath();
        ctx.ellipse(ws.x, ws.y, r * 1.4, r * 0.55, -0.3, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // 3. Click ripple, red enemy attack telegraphs, dust puffs & spinning golden lotus rings
      this._renderGroundEffects(ctx);

      // Subtle warm ground dust puffs under boots & hooves
      for (let i = 0; i < this.dustPuffs.length; i++) {
        const d = this.dustPuffs[i];
        const frac = Math.max(0, d.life / d.maxLife);
        const rad = d.r + (1 - frac) * (d.maxR - d.r);
        ctx.save();
        ctx.globalAlpha = frac * 0.34;
        ctx.fillStyle = '#e8d4b0';
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, rad * 1.25, rad * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 4. Y-Sort Render Queue (characters, NPC, enemies, loots, afterimages, foreground pavilion)
      const queue = [];
      for (let i = 0; i < this.map.props.length; i++) {
        const pr = this.map.props[i];
        queue.push({ depth: pr.y, kind: 'prop', data: pr, alpha: this.propAlphas[i] });
      }
      queue.push({ depth: this.map.npc.y, kind: 'npc', data: this.map.npc });
      for (let i = 0; i < this.loots.length; i++) {
        queue.push({ depth: this.loots[i].y, kind: 'loot', data: this.loots[i] });
      }
      for (let i = 0; i < this.enemies.length; i++) {
        queue.push({ depth: this.enemies[i].y, kind: 'enemy', data: this.enemies[i] });
      }
      for (let i = 0; i < this.afterimages.length; i++) {
        queue.push({ depth: this.afterimages[i].y - 1, kind: 'afterimage', data: this.afterimages[i] });
      }
      // 3D-orbiting spirit swords around active Golden Lotus Arrays!
      for (let i = 0; i < this.lotusRings.length; i++) {
        const lr = this.lotusRings[i];
        const count = lr.swords || 0;
        if (count <= 0) continue;
        const fade = Math.min(1, lr.life / 0.25);
        for (let k = 0; k < count; k++) {
          const ang = this.time * 4.2 + (Math.PI * 2 * k) / count;
          const sx = lr.x + Math.cos(ang) * lr.radius * 0.78;
          const sy = lr.y + Math.sin(ang) * lr.radius * 0.42;
          const z = 26 + Math.sin(this.time * 7 + k) * 14;
          queue.push({ depth: sy, kind: 'spiritSword', data: { x: sx, y: sy, z, fade, ang } });
        }
      }
      queue.push({ depth: this.player.y, kind: 'player', data: this.player });
      queue.sort((a, b) => a.depth - b.depth);

      for (let i = 0; i < queue.length; i++) {
        const item = queue[i];
        if (item.kind === 'prop') {
          const pr = item.data;
          ctx.save();
          ctx.globalAlpha = item.alpha;
          this.art.drawProp(ctx, pr.key, pr.x, pr.y, pr.h);
          ctx.restore();
        } else if (item.kind === 'npc') {
          const n = item.data;
          const breath = Math.sin(this.time * 2.1);
          this._drawShadow(ctx, n.x, n.y, 28, 12);
          this.art.drawChar(ctx, 'npc_elder', n.x, n.y, n.h, this.npcFacing < 0, {
            useNaturalScale: true,
            scaleX: 1 - breath * 0.008,
            scaleY: 1 + breath * 0.018,
          });
          // Floating quest tag
          const bob = Math.sin(this.time * 3.5) * 4;
          ctx.save();
          ctx.fillStyle = 'rgba(26, 20, 14, 0.78)';
          WX.roundRectPath(ctx, n.x - 40, n.y - n.h - 28 + bob, 80, 22, 11);
          ctx.fill();
          ctx.strokeStyle = '#ffd978';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.fillStyle = '#ffe99c';
          ctx.font = 'bold 12px "PingFang SC", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('剑老 [F]', n.x, n.y - n.h - 17 + bob);
          ctx.restore();
        } else if (item.kind === 'loot') {
          this._renderLoot(ctx, item.data);
        } else if (item.kind === 'afterimage') {
          const ai = item.data;
          const a = Math.max(0, ai.life / ai.maxLife);
          ctx.save();
          ctx.globalAlpha = a * 0.36;
          this.art.drawChar(ctx, ai.frame || 'hero_run', ai.x, ai.y, 112, ai.facingX < 0, { useNaturalScale: true });
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = a * 0.26;
          ctx.filter = 'hue-rotate(15deg) brightness(1.6)';
          this.art.drawChar(ctx, ai.frame || 'hero_run', ai.x, ai.y, 112, ai.facingX < 0, { useNaturalScale: true });
          ctx.restore();
        } else if (item.kind === 'spiritSword') {
          const sw = item.data;
          const img = this.art && this.art.images && this.art.images.vfx_spirit_sword;
          ctx.save();
          // Ground shadow dot underneath floating spirit sword
          ctx.globalAlpha = sw.fade * 0.28;
          ctx.fillStyle = '#ffd978';
          ctx.beginPath();
          ctx.ellipse(sw.x, sw.y, 11, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          // Glowing cyan-gold vertical trail streak
          ctx.globalCompositeOperation = 'lighter';
          const tg = ctx.createLinearGradient(sw.x, sw.y - sw.z - 88, sw.x, sw.y - sw.z + 10);
          tg.addColorStop(0, 'rgba(130, 255, 240, 0)');
          tg.addColorStop(0.65, 'rgba(255, 224, 128, 0.38)');
          tg.addColorStop(1, 'rgba(255, 250, 220, 0.55)');
          ctx.globalAlpha = sw.fade * 0.72;
          ctx.fillStyle = tg;
          ctx.fillRect(sw.x - 4, sw.y - sw.z - 88, 8, 98);
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = sw.fade * 0.96;
          if (img) {
            const dh = 76;
            const dw = img.width * (dh / Math.max(1, img.height));
            ctx.drawImage(img, sw.x - dw * 0.5, sw.y - sw.z - dh, dw, dh);
          } else {
            ctx.strokeStyle = '#9effef';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(sw.x, sw.y - sw.z - 52);
            ctx.lineTo(sw.x, sw.y - sw.z);
            ctx.stroke();
          }
          ctx.restore();
        } else if (item.kind === 'enemy') {
          const en = item.data;
          const jumpZ = en.jumpZ || 0;
          const shScale = Math.max(0.55, 1 - jumpZ / 130);
          this._drawShadow(ctx, en.x, en.y, (en.isBoss ? 48 : en.type === 'wolf' ? 38 : 30) * shScale, (en.isBoss ? 18 : 13) * shScale);
          const key = en.currentFrame || this._pickEnemyFrame(en);
          // Source images face LEFT (bandit/wolf/boss), so flip when facing RIGHT (+1)!
          const flipX = en.facing > 0;
          const breath = Math.sin(en.anim * (en.type === 'wolf' ? 4.2 : 2.5));
          const bob = en.moving ? Math.abs(Math.sin(en.anim * (en.type === 'wolf' ? 11 : 7))) * (en.type === 'wolf' ? 4 : 2.5) : 0;
          const opts = {
            useNaturalScale: true,
            scaleX: en.moving ? 1 : 1 - breath * 0.01,
            scaleY: en.moving ? 1 : 1 + breath * (en.type === 'wolf' ? 0.025 : 0.018),
            lean: en.moving && en.type === 'wolf' ? en.facing * -0.05 : 0,
          };
          ctx.save();
          if (en.hitFlash > 0) ctx.filter = 'brightness(1.8)';
          this.art.drawChar(ctx, key, en.x, en.y - jumpZ - bob, en.drawH, flipX, opts);
          ctx.restore();

          if (!en.isBoss && en.hp < en.maxHp) {
            ctx.fillStyle = 'rgba(16, 12, 12, 0.78)';
            ctx.fillRect(en.x - 24, en.y - en.drawH - 14, 48, 6);
            ctx.fillStyle = '#e84b3c';
            ctx.fillRect(en.x - 23, en.y - en.drawH - 13, 46 * (en.hp / en.maxHp), 4);
          }
        } else if (item.kind === 'player') {
          const p = item.data;
          this._drawShadow(ctx, p.x, p.y, 28, 12);
          const key = p.currentFrame || this._pickHeroFrame(p);
          const flipX = p.facingX < 0;
          const isIdle = !p.moving && p.attackTimer <= 0;
          const breath = isIdle ? Math.sin(this.time * 2.5) : 0;
          const bob = p.moving && p.attackTimer <= 0 ? Math.abs(Math.sin(p.walkAnim * 13)) * 3.5 : 0;
          const lean = p.moving && p.attackTimer <= 0 ? p.facingX * -0.045 : 0;
          ctx.save();
          if (p.hitFlash > 0 && Math.floor(this.time * 24) % 2 === 0) ctx.globalAlpha = 0.65;
          this.art.drawChar(ctx, key, p.x, p.y - bob, p.h, flipX, {
            useNaturalScale: true,
            scaleX: 1 - breath * 0.008,
            scaleY: 1 + breath * 0.018,
            lean,
          });
          ctx.restore();
        }
      }

      // 5. Campfire live flickering flame on top of painted pit
      for (let i = 0; i < this.map.fires.length; i++) {
        const f = this.map.fires[i];
        const flick = Math.sin(this.time * 16 + i) * 5;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(f.x, f.y - 16, 2, f.x, f.y - 16, 36 + flick);
        g.addColorStop(0, 'rgba(255, 245, 180, 0.72)');
        g.addColorStop(0.5, 'rgba(255, 128, 30, 0.35)');
        g.addColorStop(1, 'rgba(220, 40, 10, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(f.x, f.y - 16, 36 + flick, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 6. Sword slashes, crescent qi waves & sparks
      this._renderCombatFx(ctx);

      ctx.restore(); // exit world camera transform

      // 7. Dynamic real-time lightmap & colored glows
      this.lighting.renderLightmapAndGlows(ctx, this._collectScreenLights(), this.camX);

      // 8. Floating peach petals, bamboo leaves, fireflies & vignette
      this.lighting.renderAtmosphere(ctx);

      // 9. Crisp damage popups
      this._renderPopups(ctx);

      // 10. Classic Jianxia HUD & overlays
      if (this.state === S.TITLE) {
        this._renderTitleOverlay(ctx);
      } else {
        this._renderHud(ctx);
        if (this.state === S.DIALOG) this._renderDialogOverlay(ctx);
        else if (this.state === S.PAUSED) this._renderPauseOverlay(ctx);
        else if (this.state === S.VICTORY) this._renderEndOverlay(ctx, true);
        else if (this.state === S.DEFEAT) this._renderEndOverlay(ctx, false);
      }
    }

    _drawShadow(ctx, x, y, rx, ry) {
      ctx.fillStyle = 'rgba(18, 12, 10, 0.42)';
      ctx.beginPath();
      ctx.ellipse(x, y - 2, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    _collectScreenLights() {
      const out = [];
      const add = (wx, wy, r, kind, alpha) => {
        const sx = wx - this.camX;
        const sy = wy - this.camY;
        if (sx + r < 0 || sx - r > CANVAS_W || sy + r < 0 || sy - r > CANVAS_H) return;
        out.push({ sx, sy, r, kind, alpha });
      };
      add(this.player.x, this.player.y - 46, 175, 'qiCyan', 0.14);
      add(this.map.npc.x, this.map.npc.y - 50, 115, 'lotusGold', 0.24);
      for (let i = 0; i < this.map.staticLights.length; i++) {
        const sl = this.map.staticLights[i];
        add(sl.x, sl.y, sl.r, sl.kind, 0.34);
      }
      for (let i = 0; i < this.map.fires.length; i++) {
        const f = this.map.fires[i];
        add(f.x, f.y - 16, 195 + Math.sin(this.time * 9 + i) * 18, 'fireRed', 0.48);
      }
      for (let i = 0; i < this.enemies.length; i++) {
        const en = this.enemies[i];
        if (en.isBoss && !en.dead) add(en.x, en.y - 58, 135, 'crimsonBoss', 0.32);
      }
      for (let i = 0; i < this.projectiles.length; i++) {
        add(this.projectiles[i].x, this.projectiles[i].y - 42, 105, 'qiCyan', 0.5);
      }
      for (let i = 0; i < this.lotusRings.length; i++) {
        add(this.lotusRings[i].x, this.lotusRings[i].y - 10, 235, 'lotusGold', 0.42);
      }
      for (let i = 0; i < this.slashes.length; i++) {
        const sl = this.slashes[i];
        const a = sl.life / sl.maxLife;
        const kind = sl.vfxKey === 'vfx_boss_fire' || sl.fullCircle ? 'fireRed' : sl.step === 2 ? 'lotusGold' : 'qiCyan';
        add(sl.x + Math.cos(sl.angle) * 44, sl.y + Math.sin(sl.angle) * 24, 155, kind, 0.36 * a);
      }
      for (let i = 0; i < this.impacts.length; i++) {
        const im = this.impacts[i];
        const a = im.life / im.maxLife;
        add(im.x, im.y, im.crit ? 140 : 95, im.crit ? 'lotusGold' : 'qiCyan', (im.crit ? 0.48 : 0.34) * a);
      }
      for (let i = 0; i < this.groundCraters.length; i++) {
        const cr = this.groundCraters[i];
        add(cr.x, cr.y, cr.radius * 1.15, 'fireRed', 0.45 * (cr.life / cr.maxLife));
      }
      for (let i = 0; i < this.dashBursts.length; i++) {
        const db = this.dashBursts[i];
        add(db.x, db.y, db.radius * 1.1, db.color === '#ffe078' || db.color === '#ffdf78' ? 'lotusGold' : db.color === '#ff7030' ? 'fireRed' : 'qiCyan', 0.35 * (db.life / db.maxLife));
      }
      for (let i = 0; i < this.loots.length; i++) {
        const lt = this.loots[i];
        add(lt.x, lt.y - 14, lt.type === 'chest' ? 100 : 56, lt.type === 'chest' ? 'purpleLoot' : lt.type === 'mp' ? 'qiCyan' : 'lotusGold', 0.44);
      }
      return out;
    }

    _renderGroundEffects(ctx) {
      if (this.clickMarker) {
        const a = this.clickMarker.life / 0.45;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = '#9effe8';
        ctx.lineWidth = 2.6;
        const r = 14 + (1 - a) * 28;
        ctx.beginPath();
        ctx.ellipse(this.clickMarker.x, this.clickMarker.y, r, r * 0.52, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Molten ground craters left behind by Boss leap-slam
      for (let i = 0; i < this.groundCraters.length; i++) {
        const cr = this.groundCraters[i];
        const a = Math.min(1, cr.life / 0.35);
        const img = this.art && this.art.images && this.art.images.vfx_boss_crater;
        ctx.save();
        ctx.translate(cr.x, cr.y);
        ctx.scale(1, 0.54);
        if (img) {
          const d = cr.radius * 2.15;
          ctx.globalAlpha = a * 0.88;
          ctx.drawImage(img, -d * 0.5, -d * 0.5, d, d);
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = a * 0.42 * (0.85 + 0.15 * Math.sin(this.time * 18));
          ctx.drawImage(img, -d * 0.5, -d * 0.5, d, d);
        } else {
          ctx.globalAlpha = a * 0.6;
          ctx.strokeStyle = '#ff6d30';
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.arc(0, 0, cr.radius * 0.85, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Expanding ground shockwave / wind-takeoff rings
      for (let i = 0; i < this.dashBursts.length; i++) {
        const db = this.dashBursts[i];
        const prog = 1 - Math.max(0, db.life / db.maxLife);
        const a = Math.max(0, db.life / db.maxLife);
        const rad = db.radius * (0.28 + prog * 0.78);
        ctx.save();
        ctx.translate(db.x, db.y);
        ctx.scale(1, 0.54);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * 0.82;
        ctx.strokeStyle = db.color;
        ctx.lineWidth = Math.max(2, 12 * a);
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = a * 0.5;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, 4 * a);
        ctx.beginPath();
        ctx.arc(0, 0, rad * 0.92, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = 0; i < this.enemies.length; i++) {
        const en = this.enemies[i];
        if (en.dead || en.aiState !== 'windup') continue;
        const rad = en.isBoss && en.slamMode ? 185 : en.attackRange + 36;
        const prog = 1 - Math.max(0, en.aiTimer / Math.max(0.01, en.windup));
        const pulse = 0.85 + 0.15 * Math.sin(this.time * 24);
        ctx.save();
        ctx.translate(en.x, en.y);
        ctx.scale(1, 0.55);
        ctx.fillStyle = 'rgba(205, 36, 22, 0.22)';
        ctx.strokeStyle = 'rgba(255, 168, 92, ' + (0.78 * pulse) + ')';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Inner expanding danger fill
        ctx.fillStyle = 'rgba(255, 72, 36, 0.34)';
        ctx.beginPath();
        ctx.arc(0, 0, rad * prog, 0, Math.PI * 2);
        ctx.fill();
        // Outer dashed antique-gold warning rim
        ctx.setLineDash([14, 10]);
        ctx.lineDashOffset = -this.time * 48;
        ctx.strokeStyle = 'rgba(255, 92, 54, 0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, rad + 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = 0; i < this.lotusRings.length; i++) {
        const lr = this.lotusRings[i];
        const a = Math.min(1, lr.life / 0.35);
        const img = this.art && this.art.images && this.art.images.vfx_lotus_array;
        ctx.save();
        ctx.translate(lr.x, lr.y);
        ctx.scale(1, 0.54);
        if (img) {
          const outerD = lr.radius * 2.16;
          // Outer antique-gold layer in source-over so Bagua trigrams stay crisp on daylight stone
          ctx.save();
          ctx.rotate(this.time * 1.6);
          ctx.globalAlpha = a * 0.88;
          ctx.drawImage(img, -outerD * 0.5, -outerD * 0.5, outerD, outerD);
          ctx.restore();
          // Inner counter-rotating radiant lotus layer in additive lighter mode
          const innerD = lr.radius * 1.56;
          ctx.save();
          ctx.rotate(-this.time * 2.4);
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = a * 0.5;
          ctx.drawImage(img, -innerD * 0.5, -innerD * 0.5, innerD, innerD);
          ctx.restore();
        } else {
          ctx.rotate(this.time * 4.2);
          ctx.globalAlpha = a * 0.9;
          ctx.strokeStyle = '#ffe175';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, lr.radius, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    _renderLoot(ctx, lt) {
      const by = lt.y - 12 + Math.sin(lt.bob) * 5;
      ctx.save();
      if (lt.type === 'chest') {
        ctx.globalCompositeOperation = 'lighter';
        const pg = ctx.createLinearGradient(lt.x, by, lt.x, by - 130);
        pg.addColorStop(0, 'rgba(210, 130, 255, 0.58)');
        pg.addColorStop(1, 'rgba(210, 130, 255, 0)');
        ctx.fillStyle = pg;
        ctx.fillRect(lt.x - 14, by - 130, 28, 130);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#7e3eb5';
        WX.roundRectPath(ctx, lt.x - 15, by - 22, 30, 22, 4);
        ctx.fill();
        ctx.strokeStyle = '#ffd975';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.fillStyle = '#ffe585';
        ctx.fillRect(lt.x - 4, by - 14, 8, 8);
      } else {
        ctx.fillStyle = lt.type === 'hp' ? '#eb4b3c' : lt.type === 'mp' ? '#38b2f5' : '#ffe375';
        ctx.beginPath();
        ctx.arc(lt.x, by - 6, lt.type === 'silver' ? 7.5 : 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff9df';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      ctx.restore();
    }

    _renderCombatFx(ctx) {
      const imgs = (this.art && this.art.images) || {};

      // Painted sword slashes & Boss flame cleave arcs
      for (let i = 0; i < this.slashes.length; i++) {
        const sl = this.slashes[i];
        const a = Math.max(0, sl.life / sl.maxLife);
        const prog = 1 - a;
        if (sl.fullCircle) {
          // Ground fiery ring complement to Boss molten crater
          ctx.save();
          ctx.translate(sl.x, sl.y);
          ctx.scale(1, 0.54);
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = a * 0.72;
          ctx.strokeStyle = sl.color;
          ctx.lineWidth = 14 * a;
          ctx.beginPath();
          ctx.arc(0, 0, sl.radius * (0.72 + prog * 0.42), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          continue;
        }

        const vfxImg = sl.vfxKey && imgs[sl.vfxKey];
        const sweepRot = (sl.flipY ? 1 : -1) * (prog - 0.5) * 0.42;
        const sc = 0.78 + prog * 0.34;
        ctx.save();
        ctx.translate(sl.x, sl.y);
        ctx.rotate(sl.angle + sweepRot);
        ctx.scale(sc, sc * (sl.flipY ? -0.78 : 0.78));
        if (vfxImg) {
          const dh = sl.radius * 2.15;
          const dw = vfxImg.width * (dh / Math.max(1, vfxImg.height));
          // Subtle crisp base pass + vivid additive pass
          ctx.globalAlpha = a * 0.42;
          ctx.drawImage(vfxImg, -dw * 0.28, -dh * 0.5, dw, dh);
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = a * 0.92;
          ctx.drawImage(vfxImg, -dw * 0.28, -dh * 0.5, dw, dh);
          // Razor-sharp inner white-jade edge highlight
          ctx.strokeStyle = '#ffffff';
          ctx.globalAlpha = a * 0.75;
          ctx.lineWidth = 3.2 * a;
          ctx.beginPath();
          ctx.arc(-sl.radius * 0.08, 0, sl.radius * 0.92, -0.95, 0.95);
          ctx.stroke();
        } else {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = a * 0.9;
          ctx.strokeStyle = sl.color;
          ctx.lineWidth = 16 * a;
          ctx.beginPath();
          ctx.arc(0, 0, sl.radius * (1.15 - a * 0.2), -1.05, 1.05);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Qi wave projectiles: tapered ink-cyan ribbon trail + sculpted crescent wave sprite
      const qiImg = imgs.vfx_qi_wave;
      for (let i = 0; i < this.projectiles.length; i++) {
        const pr = this.projectiles[i];
        const a = Math.min(1, pr.life / 0.2);

        if (pr.trail && pr.trail.length > 1) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          for (let t = 1; t < pr.trail.length; t++) {
            const p0 = pr.trail[t - 1];
            const p1 = pr.trail[t];
            const frac = t / pr.trail.length;
            ctx.globalAlpha = frac * 0.48 * a;
            ctx.strokeStyle = '#68fff0';
            ctx.lineWidth = 22 * frac;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y - 44);
            ctx.lineTo(p1.x, p1.y - 44);
            ctx.stroke();
            ctx.globalAlpha = frac * 0.65 * a;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 6 * frac;
            ctx.stroke();
          }
          ctx.restore();
        }

        ctx.save();
        ctx.translate(pr.x, pr.y - 44);
        ctx.rotate(pr.angle);
        ctx.globalAlpha = a * 0.96;
        if (qiImg) {
          const dh = 98;
          const dw = qiImg.width * (dh / Math.max(1, qiImg.height));
          ctx.globalAlpha = a * 0.42;
          ctx.drawImage(qiImg, -dw * 0.65, -dh * 0.5, dw, dh);
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = a * 0.92;
          ctx.drawImage(qiImg, -dw * 0.65, -dh * 0.5, dw, dh);
        } else {
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = '#75fff0';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.arc(-10, 0, 28, -0.95, 0.95);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Cross-star painted hit-impact flares
      const flareImg = imgs.vfx_impact_flare;
      for (let i = 0; i < this.impacts.length; i++) {
        const im = this.impacts[i];
        const a = Math.max(0, im.life / im.maxLife);
        const prog = 1 - a;
        const sc = 0.52 + prog * 0.74;
        ctx.save();
        ctx.translate(im.x, im.y);
        ctx.rotate(im.rot + prog * 0.25);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * (im.crit ? 0.96 : 0.84);
        if (flareImg) {
          const d = im.size * sc;
          ctx.drawImage(flareImg, -d * 0.5, -d * 0.5, d, d);
        } else {
          ctx.strokeStyle = im.crit ? '#ffe175' : '#9effef';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(-24 * sc, 0);
          ctx.lineTo(24 * sc, 0);
          ctx.moveTo(0, -24 * sc);
          ctx.lineTo(0, 24 * sc);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Velocity-stretched glowing needle sparks & rising lotus motes
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = 0; i < this.sparks.length; i++) {
        const sk = this.sparks[i];
        const frac = sk.maxLife ? Math.max(0, sk.life / sk.maxLife) : 0.8;
        ctx.globalAlpha = frac;
        ctx.strokeStyle = sk.color;
        ctx.lineWidth = (sk.size || 2.4) * 1.9;
        ctx.beginPath();
        ctx.moveTo(sk.x - sk.vx * 0.025, sk.y - sk.vy * 0.025);
        ctx.lineTo(sk.x, sk.y);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = (sk.size || 2.4) * 0.75;
        ctx.stroke();
      }
      ctx.restore();
    }

    _renderPopups(ctx) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < this.popups.length; i++) {
        const po = this.popups[i];
        const sx = po.x - this.camX;
        const sy = po.y - this.camY;
        ctx.globalAlpha = Math.min(1, po.life / 0.28);
        ctx.font = po.big ? 'bold 22px "PingFang SC", sans-serif' : 'bold 16px "PingFang SC", sans-serif';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(20, 14, 10, 0.88)';
        ctx.strokeText(po.text, sx, sy);
        ctx.fillStyle = po.color;
        ctx.fillText(po.text, sx, sy);
      }
      ctx.restore();
    }

    _renderHud(ctx) {
      const p = this.player;

      ctx.save();
      ctx.fillStyle = 'rgba(20, 16, 14, 0.72)';
      WX.roundRectPath(ctx, 22, 18, 336, 68, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(222, 184, 108, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#f2cf7e';
      ctx.font = 'bold 14px "Songti SC", "PingFang SC", serif';
      ctx.fillText('主线 · 除暴黑风寨', 36, 28);
      ctx.fillStyle = '#efe7d6';
      ctx.font = '13px "PingFang SC", sans-serif';
      ctx.fillText('击败溪南篝火处「铁面刀王」  斩敌 ' + this.kills + ' · 银两 ' + this.silver, 36, 54);
      ctx.restore();

      const boss = this.enemies.find((e) => e.isBoss && !e.dead);
      if (boss && this.bossWarned) {
        ctx.save();
        const bw = 420;
        const bx = (CANVAS_W - bw) * 0.5;
        ctx.fillStyle = 'rgba(24, 14, 14, 0.84)';
        WX.roundRectPath(ctx, bx - 12, 18, bw + 24, 48, 10);
        ctx.fill();
        ctx.strokeStyle = '#d98a4a';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.font = 'bold 15px "Songti SC", serif';
        ctx.fillStyle = '#ffe29c';
        ctx.fillText('黑风寨主 · 铁面刀王', CANVAS_W * 0.5, 34);
        ctx.fillStyle = '#3b1514';
        ctx.fillRect(bx, 46, bw, 12);
        const bg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        bg.addColorStop(0, '#a31c15');
        bg.addColorStop(1, '#ff683b');
        ctx.fillStyle = bg;
        ctx.fillRect(bx, 46, bw * (boss.hp / boss.maxHp), 12);
        ctx.restore();
      }

      // Live real-painting circular minimap!
      this._renderMinimap(ctx);

      const barW = 540;
      const barH = 82;
      const bx = (CANVAS_W - barW) * 0.5;
      const by = CANVAS_H - barH - 12;

      ctx.save();
      ctx.fillStyle = 'rgba(20, 16, 14, 0.82)';
      WX.roundRectPath(ctx, bx, by, barW, barH, 16);
      ctx.fill();
      ctx.strokeStyle = '#a8844c';
      ctx.lineWidth = 2.0;
      ctx.stroke();

      this._drawOrb(ctx, bx - 22, by + 40, 40, p.hp / p.maxHp, '#eb3b2d', '#75110d', Math.round(p.hp));
      this._drawOrb(ctx, bx + barW + 22, by + 40, 40, p.mp / p.maxMp, '#389ff5', '#0e3b73', Math.round(p.mp));

      const slots = [
        { key: 'J', name: '三连剑', cd: p.attackCd, maxCd: PB.ATTACK_CD },
        { key: 'K', name: '剑气', cd: p.qiCd, maxCd: PB.QI_CD },
        { key: 'L', name: '莲华阵', cd: p.lotusCd, maxCd: PB.LOTUS_CD },
        { key: '空', name: '轻功', cd: p.dashCd, maxCd: PB.DASH_CD },
        { key: '1', name: '气血(' + p.potionsHp + ')', cd: 0, maxCd: 1 },
        { key: '2', name: '内力(' + p.potionsMp + ')', cd: 0, maxCd: 1 },
      ];
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        const sx = bx + 38 + i * 78;
        const sy = by + 12;
        ctx.fillStyle = '#2e2620';
        WX.roundRectPath(ctx, sx, sy, 66, 46, 8);
        ctx.fill();
        ctx.strokeStyle = s.cd > 0 ? '#6e5c44' : '#e0b96e';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        if (s.cd > 0) {
          const frac = Math.min(1, s.cd / s.maxCd);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
          ctx.fillRect(sx + 1, sy + 1 + 44 * (1 - frac), 64, 44 * frac);
        }
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffe59c';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(s.key, sx + 13, sy + 12);
        ctx.fillStyle = '#f5ecd8';
        ctx.font = 'bold 12px "PingFang SC", sans-serif';
        ctx.fillText(s.name, sx + 33, sy + 30);
      }

      ctx.fillStyle = '#14100e';
      ctx.fillRect(bx + 38, by + 65, barW - 76, 8);
      ctx.fillStyle = '#f5c451';
      ctx.fillRect(bx + 38, by + 65, (barW - 76) * (p.xp / p.xpNext), 8);

      ctx.fillStyle = '#ffe994';
      ctx.font = 'bold 12px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(18, 12, 10, 0.85)';
      ctx.strokeText('Lv.' + p.level + '  青衫剑客', CANVAS_W * 0.5, by - 14);
      ctx.fillText('Lv.' + p.level + '  青衫剑客', CANVAS_W * 0.5, by - 14);
      ctx.restore();
    }

    _drawOrb(ctx, cx, cy, r, ratio, colTop, colBot, value) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#14100e';
      ctx.fill();
      ctx.clip();
      const fillH = r * 2 * WX.clamp(ratio, 0, 1);
      const g = ctx.createLinearGradient(0, cy + r - fillH, 0, cy + r);
      g.addColorStop(0, colTop);
      g.addColorStop(1, colBot);
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy + r - fillH, r * 2, fillH);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.ellipse(cx - 12, cy - 14, 14, 8, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = '#d1ac68';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fffaf0';
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(value), cx, cy);
    }

    _renderMinimap(ctx) {
      const mx = CANVAS_W - 86;
      const my = 86;
      const mr = 64;
      const sx = (mr * 2) / WORLD_W;
      const sy = (mr * 2) / WORLD_H;

      ctx.save();
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(this.art.images.bg, mx - mr, my - mr, mr * 2, mr * 2);
      ctx.fillStyle = 'rgba(18, 16, 14, 0.2)';
      ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);

      // NPC gold dot
      ctx.fillStyle = '#ffe575';
      ctx.beginPath();
      ctx.arc(mx - mr + this.map.npc.x * sx, my - mr + this.map.npc.y * sy, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Enemies & Boss dots
      for (let i = 0; i < this.enemies.length; i++) {
        const en = this.enemies[i];
        if (en.dead) continue;
        ctx.fillStyle = en.isBoss ? '#ff3d2e' : '#ff9468';
        ctx.beginPath();
        ctx.arc(mx - mr + en.x * sx, my - mr + en.y * sy, en.isBoss ? 4.8 : 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Player bright cyan dot
      ctx.fillStyle = '#75fff0';
      ctx.beginPath();
      ctx.arc(mx - mr + this.player.x * sx, my - mr + this.player.y * sy, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = '#c9a66b';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.stroke();
    }

    _renderTitleOverlay(ctx) {
      ctx.save();
      ctx.fillStyle = 'rgba(12, 10, 14, 0.22)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      const bw = 620;
      const bh = 216;
      const bx = (CANVAS_W - bw) * 0.5;
      const by = 226;

      ctx.fillStyle = 'rgba(22, 16, 14, 0.78)';
      WX.roundRectPath(ctx, bx, by, bw, bh, 20);
      ctx.fill();
      ctx.strokeStyle = '#e6c275';
      ctx.lineWidth = 3.0;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 64px "Songti SC", "STSong", "PingFang SC", serif';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(20, 10, 8, 0.85)';
      ctx.strokeText('青 衫 剑 影', CANVAS_W * 0.5, by + 76);
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText('青 衫 剑 影', CANVAS_W * 0.5, by + 76);

      ctx.font = '19px "Songti SC", "PingFang SC", serif';
      ctx.fillStyle = '#e8dcc6';
      ctx.fillText('高清原画 2.5D 国风武侠 Demo  ·  云溪古镇 · 荷花拱桥 · 黑风寨', CANVAS_W * 0.5, by + 132);

      const pulse = 0.65 + 0.35 * Math.sin(this.time * 4);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#ffe585';
      ctx.font = 'bold 22px "PingFang SC", sans-serif';
      ctx.fillText('按 Enter / 空格 或点击踏入江湖', CANVAS_W * 0.5, by + 178);
      ctx.restore();
    }

    _renderDialogOverlay(ctx) {
      const msg = this.map.npc.dialog[this.dialogIndex] || '';
      ctx.save();
      const bx = 240;
      const by = CANVAS_H - 220;
      const bw = 800;
      const bh = 110;
      ctx.fillStyle = 'rgba(26, 20, 15, 0.92)';
      WX.roundRectPath(ctx, bx, by, bw, bh, 14);
      ctx.fill();
      ctx.strokeStyle = '#e6c275';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#ffe59c';
      ctx.font = 'bold 17px "Songti SC", serif';
      ctx.fillText('隐世剑老', bx + 26, by + 18);
      ctx.fillStyle = '#f5ecd8';
      ctx.font = '16px "PingFang SC", sans-serif';
      ctx.fillText(msg, bx + 26, by + 50);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#c9a66b';
      ctx.font = '13px "PingFang SC", sans-serif';
      ctx.fillText('点击或按 F 继续 (' + (this.dialogIndex + 1) + '/' + this.map.npc.dialog.length + ')', bx + bw - 22, by + bh - 26);
      ctx.restore();
    }

    _renderPauseOverlay(ctx) {
      ctx.save();
      ctx.fillStyle = 'rgba(8, 10, 14, 0.52)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.fillStyle = 'rgba(26, 20, 16, 0.9)';
      WX.roundRectPath(ctx, CANVAS_W * 0.5 - 200, CANVAS_H * 0.5 - 75, 400, 150, 16);
      ctx.fill();
      ctx.strokeStyle = '#e6c275';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffe99c';
      ctx.font = 'bold 40px "Songti SC", serif';
      ctx.fillText('暂 歇 片 刻', CANVAS_W * 0.5, CANVAS_H * 0.5 - 14);
      ctx.fillStyle = '#e6dcc8';
      ctx.font = '18px "PingFang SC", sans-serif';
      ctx.fillText('按 P / Esc 继续闯荡', CANVAS_W * 0.5, CANVAS_H * 0.5 + 34);
      ctx.restore();
    }

    _renderEndOverlay(ctx, isVictory) {
      ctx.save();
      ctx.fillStyle = 'rgba(10, 10, 14, 0.6)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.fillStyle = 'rgba(28, 22, 18, 0.92)';
      WX.roundRectPath(ctx, CANVAS_W * 0.5 - 280, CANVAS_H * 0.5 - 125, 560, 250, 20);
      ctx.fill();
      ctx.strokeStyle = isVictory ? '#ffd975' : '#cf5246';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 50px "Songti SC", serif';
      ctx.fillStyle = isVictory ? '#ffe894' : '#ff7a6b';
      ctx.fillText(isVictory ? '凯 旋 大 捷' : '力 战 重 伤', CANVAS_W * 0.5, CANVAS_H * 0.5 - 52);
      ctx.font = '20px "PingFang SC", sans-serif';
      ctx.fillStyle = '#f5ecd8';
      ctx.fillText('等级 Lv.' + this.player.level + '   ·   斩敌 ' + this.kills + '   ·   银两 ' + this.silver, CANVAS_W * 0.5, CANVAS_H * 0.5 + 14);
      ctx.font = 'bold 20px "PingFang SC", sans-serif';
      ctx.fillStyle = '#ffd975';
      ctx.fillText('按 Enter / 空格 再闯江湖', CANVAS_W * 0.5, CANVAS_H * 0.5 + 72);
      ctx.restore();
    }
  }

  WX.WuxiaEngine = WuxiaEngine;
})(typeof window !== 'undefined' ? window : globalThis);
