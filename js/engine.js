(function (root) {
  'use strict';

  const MG = (root.MarioGame = root.MarioGame || {});
  const TILE = MG.TILE;
  const VIEW_W = MG.VIEW_W;
  const VIEW_H = MG.VIEW_H;
  const RENDER_SCALE = MG.RENDER_SCALE || 3;
  const CANVAS_W = MG.CANVAS_W || VIEW_W * RENDER_SCALE;
  const CANVAS_H = MG.CANVAS_H || VIEW_H * RENDER_SCALE;
  const FIXED_DT = MG.FIXED_DT;
  const MAX_FRAME_DT = MG.MAX_FRAME_DT;
  const P = MG.PHYSICS;
  const T = MG.TILES;
  const S = MG.GAME_STATES;
  const FORMS = MG.PLAYER_FORMS;

  const HI_SCORE_KEY = 'super_pixel_bros_hiscore';

  function drawSpr(ctx, spr, dx, dy, lw, lh) {
    if (!spr) return;
    const w = lw != null ? lw : (spr._lw || spr.width / RENDER_SCALE);
    const h = lh != null ? lh : (spr._lh || spr.height / RENDER_SCALE);
    ctx.drawImage(spr, dx, dy, w, h);
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      return;
    }
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  class GameEngine {
    constructor(opts) {
      opts = opts || {};
      this.canvas = opts.canvas || null;
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.input = opts.input;
      this.audio = opts.audio || new MG.AudioEngine();
      this.sprites = opts.sprites || new MG.SpriteBank();
      this.lighting = opts.lighting || (MG.LightingSystem ? new MG.LightingSystem() : null);
      this.fxEnabled = this.lighting ? this.lighting.enabled : false;
      this.onStateChange = opts.onStateChange || null;

      // Pure visual squash-and-stretch spring state (does not touch collision box)
      this.squashX = 1;
      this.squashY = 1;

      this.state = S.TITLE;
      this.prevStateBeforePause = S.PLAYING;
      this.score = 0;
      this.hiScore = this._loadHiScore();
      this.coins = 0;
      this.lives = MG.LEVEL_DEFAULTS.START_LIVES;
      this.time = MG.LEVEL_DEFAULTS.TIME;
      this.timeAccum = 0;
      this.hurryTriggered = false;

      this.world = MG.createLevel1_1();
      this.sceneName = 'main';
      this.scene = this.world.scenes.main;
      this.checkpointActive = false;

      this.player = null;
      this.enemies = [];
      this.powerups = [];
      this.fireballs = [];
      this.particles = [];
      this.floatingTexts = [];
      this.blockBumps = [];
      this.popCoins = [];
      this.worldCoins = [];

      this.cameraX = 0;
      this.globalAnim = 0;
      this.stateTimer = 0;
      this.accumulator = 0;
      this.lastFrameTime = 0;
      this.rafId = null;
      this.running = false;

      // Transition metadata
      this.transformData = null;
      this.warpData = null;
      this.fireworkCount = 0;
      this.fireworkTimer = 0;
      this.clearTimePhase = 'tally'; // tally -> fireworks -> done
      this.clearDelay = 0;
      this.flagScoreAwarded = 0;
      this.savedMainEnemies = null;
      this.savedMainCoins = null;
      this.savedMainCameraX = 0;

      this._initTitlePreview();
    }

    _loadHiScore() {
      try {
        if (typeof localStorage !== 'undefined') {
          const val = parseInt(localStorage.getItem(HI_SCORE_KEY), 10);
          return Number.isFinite(val) && val > 0 ? val : 0;
        }
      } catch (_) {
        // ignore
      }
      return 0;
    }

    _saveHiScore() {
      if (this.score > this.hiScore) {
        this.hiScore = this.score;
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem(HI_SCORE_KEY, String(this.hiScore));
          }
        } catch (_) {
          // ignore
        }
      }
    }

    _notify() {
      if (this.onStateChange) this.onStateChange(this.state);
    }

    _initTitlePreview() {
      this.world = MG.createLevel1_1();
      this.sceneName = 'main';
      this.scene = this.world.scenes.main;
      this.player = MG.createPlayer(this.scene.spawn.col * TILE + 2, (this.scene.spawn.row + 1) * TILE);
      this._loadSceneEntities(this.scene);
      this.squashX = 1;
      this.squashY = 1;
      if (this.lighting) this.lighting.clearFx();
      this.cameraX = 0;
      this.state = S.TITLE;
    }

    setFxEnabled(enabled) {
      this.fxEnabled = Boolean(enabled);
      if (this.lighting) {
        this.lighting.enabled = this.fxEnabled;
        if (!this.fxEnabled) this.lighting.clearFx();
      }
      return this.fxEnabled;
    }

    toggleFx() {
      return this.setFxEnabled(!this.fxEnabled);
    }

    _loadSceneEntities(scene) {
      this.enemies = scene.enemySpawns.map((sp) => MG.createEnemy(sp));
      this.worldCoins = scene.coins.map((c) => ({
        x: c.col * TILE,
        y: c.row * TILE,
        w: 16,
        h: 16,
        collected: false,
      }));
      this.powerups = [];
      this.fireballs = [];
      this.particles = [];
      this.blockBumps = [];
      this.popCoins = [];
    }

    startNewGame(skipIntro) {
      this.score = 0;
      this.coins = 0;
      this.lives = MG.LEVEL_DEFAULTS.START_LIVES;
      this.checkpointActive = false;
      this.savedMainEnemies = null;
      this.savedMainCoins = null;
      this.world = MG.createLevel1_1();
      this._beginLife(skipIntro);
    }

    _beginLife(skipIntro) {
      const main = this.world.scenes.main;
      this.sceneName = 'main';
      this.scene = main;
      this.time = MG.LEVEL_DEFAULTS.TIME;
      this.timeAccum = 0;
      this.hurryTriggered = false;
      this.savedMainEnemies = null;
      this.savedMainCoins = null;
      this.floatingTexts = [];
      this.fireworkCount = 0;
      this.clearTimePhase = 'tally';
      this.clearDelay = 0;
      this.flagScoreAwarded = 0;
      main.flagpole.triggered = false;
      main.flagpole.flagY = main.flagpole.topY + 8;
      main.castle.flagRaised = false;
      main.castle.flagOffset = 0;

      const spawnCol = this.checkpointActive && main.checkpoint ? main.checkpoint.respawnCol : main.spawn.col;
      const spawnRow = this.checkpointActive && main.checkpoint ? main.checkpoint.respawnRow : main.spawn.row;
      this.player = MG.createPlayer(spawnCol * TILE + 2, (spawnRow + 1) * TILE);
      this.squashX = 1;
      this.squashY = 1;
      if (this.lighting) this.lighting.clearFx();
      this._loadSceneEntities(main);
      this.cameraX = MG.clamp(this.player.x - VIEW_W * 0.35, 0, main.width - VIEW_W);

      if (skipIntro) {
        this._enterPlaying();
      } else {
        this.state = S.LEVEL_INTRO;
        this.stateTimer = 1.4;
        this.audio.stopMusic();
      }
      this._notify();
    }

    _enterPlaying() {
      this.state = S.PLAYING;
      this._syncMusic();
      this._notify();
    }

    _syncMusic() {
      if (this.player && this.player.starTimer > 0) {
        this.audio.startMusic('star', this.hurryTriggered);
      } else if (this.scene.theme === 'underground') {
        this.audio.startMusic('underground', this.hurryTriggered);
      } else {
        this.audio.startMusic('overworld', this.hurryTriggered);
      }
    }

    togglePause() {
      if (this.state === S.PAUSED) {
        this.state = this.prevStateBeforePause || S.PLAYING;
        if (this.input) {
          this.input.clearStepEdges();
          this.input.clearStartEdges();
        }
        this.audio.resumeMusicIfNeeded();
        this._notify();
      } else if (
        this.state === S.PLAYING ||
        this.state === S.TRANSFORM ||
        this.state === S.PIPE_WARP
      ) {
        this.prevStateBeforePause = this.state;
        this.state = S.PAUSED;
        this.audio.pauseMusic();
        this._notify();
      }
    }

    addScore(points, x, y, customLabel) {
      if (points === '1UP') {
        this.lives += 1;
        this.audio.playSfx('oneUp');
        if (x != null && y != null) {
          this.floatingTexts.push({ x, y, text: '1UP', color: '#7dff75', timer: 0.95 });
        }
        return;
      }
      this.score += points;
      this._saveHiScore();
      if (x != null && y != null) {
        this.floatingTexts.push({
          x,
          y,
          text: customLabel || String(points),
          color: '#ffffff',
          timer: 0.72,
        });
      }
    }

    addCoin(x, y) {
      this.coins += 1;
      this.addScore(200);
      if (this.coins >= 100) {
        this.coins -= 100;
        this.addScore('1UP', x, y);
      } else {
        this.audio.playSfx('coin');
      }
    }

    startLoop() {
      if (this.running || typeof requestAnimationFrame === 'undefined') return;
      this.running = true;
      this.lastFrameTime = performance.now();
      const tick = (now) => {
        if (!this.running) return;
        const rawDt = (now - this.lastFrameTime) / 1000;
        this.lastFrameTime = now;
        const clampedDt = MG.clamp(rawDt, 0, MAX_FRAME_DT);
        this.accumulator += clampedDt;
        while (this.accumulator >= FIXED_DT) {
          this.step(FIXED_DT);
          this.accumulator -= FIXED_DT;
        }
        this.render();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    stopLoop() {
      this.running = false;
      if (this.rafId != null && typeof cancelAnimationFrame !== 'undefined') {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    step(dt) {
      this.globalAnim += dt;

      if (this.input) {
        if (this.input.consumeEdge('mutePressed')) {
          this.audio.toggleMute();
          this._notify();
        }
        if (this.input.consumeEdge('pausePressed')) {
          this.togglePause();
        }
        if (this.input.consumeEdge('restartPressed')) {
          if (this.state !== S.TITLE) {
            this.audio.unlock();
            this.startNewGame(false);
            return;
          }
        }
      }

      if (this.state === S.PAUSED) {
        if (this.input) {
          this.input.clearStepEdges();
          this.input.clearStartEdges();
        }
        return;
      }

      if (this.state === S.TITLE) {
        if (this.lighting) this.lighting.update(dt);
        if (this.input && (this.input.consumeEdge('startPressed') || this.input.consumeEdge('jumpPressed'))) {
          this.audio.unlock();
          this.startNewGame(false);
        }
        return;
      }

      if (this.state === S.LEVEL_INTRO) {
        this.stateTimer -= dt;
        const skip =
          this.input &&
          (this.input.consumeEdge('startPressed') || this.input.consumeEdge('jumpPressed'));
        if (this.stateTimer <= 0 || skip) {
          if (this.input) this.input.clearStepEdges();
          this._enterPlaying();
        }
        return;
      }

      if (this.state === S.GAME_OVER) {
        if (this.input && (this.input.consumeEdge('startPressed') || this.input.consumeEdge('jumpPressed'))) {
          this.audio.unlock();
          this.startNewGame(false);
        }
        return;
      }

      if (this.state === S.STAGE_CLEAR) {
        this._stepStageClear(dt);
        return;
      }

      if (this.state === S.TRANSFORM) {
        this._stepTransform(dt);
        this._stepVisualFx(dt);
        return;
      }

      if (this.state === S.PIPE_WARP) {
        this._stepPipeWarp(dt);
        this._stepVisualFx(dt);
        return;
      }

      if (this.state === S.DYING) {
        this._stepDying(dt);
        return;
      }

      if (this.state === S.FLAGPOLE_SLIDE) {
        this._stepFlagpoleSlide(dt);
        this._stepVisualFx(dt);
        return;
      }

      if (this.state === S.CASTLE_WALK) {
        this._stepCastleWalk(dt);
        this._stepVisualFx(dt);
        return;
      }

      // Main active gameplay
      this._stepPlaying(dt);
    }

    _stepPlaying(dt) {
      const p = this.player;
      const scene = this.scene;

      // Countdown timer
      this.timeAccum += dt;
      if (this.timeAccum >= 0.4) {
        this.timeAccum -= 0.4;
        if (this.time > 0) {
          this.time -= 1;
          if (this.time === MG.LEVEL_DEFAULTS.HURRY_TIME && !this.hurryTriggered) {
            this.hurryTriggered = true;
            this.audio.playSfx('hurryUp');
            this.audio.setHurry(true);
          }
          if (this.time === 0) {
            this.killPlayer();
            return;
          }
        }
      }

      // Player physics
      MG.updatePlayerPhysics(p, this.input, scene, dt, {
        onJump: (isBig) => {
          this.audio.playSfx(isBig ? 'jumpBig' : 'jumpSmall');
          this.squashX = 0.84;
          this.squashY = 1.18;
        },
        onHitBlock: (c, r, tile) => this._handleHitBlock(c, r, tile),
        onEnterWarp: (warp) => this._startPipeWarp(warp),
        onShootFireball: (pl) => this._shootFireball(pl),
        onSkidDust: (x, y) => this._spawnDust(x, y, 2),
        onLandDust: (x, y) => {
          this._spawnDust(x, y, 4);
          this.squashX = 1.22;
          this.squashY = 0.8;
        },
        onSparkle: (x, y) => this._spawnSparkle(x, y),
        onStarEnd: () => this._syncMusic(),
      });

      // State may have changed to PIPE_WARP
      if (this.state !== S.PLAYING) return;

      // Pit death
      if (p.y > scene.pitDeathY) {
        this.killPlayer();
        return;
      }

      // Checkpoint check
      if (scene.checkpoint && !scene.checkpoint.activated) {
        const cpX = scene.checkpoint.col * TILE;
        if (p.x + p.w * 0.5 >= cpX) {
          scene.checkpoint.activated = true;
          this.checkpointActive = true;
          this.audio.playSfx('checkpoint');
          this.floatingTexts.push({
            x: cpX,
            y: scene.checkpoint.row * TILE - 38,
            text: 'CHECKPOINT',
            color: '#8eff80',
            timer: 1.4,
          });
        }
      }

      // Flagpole check
      if (scene.flagpole && !scene.flagpole.triggered) {
        const fp = scene.flagpole;
        if (p.x + p.w >= fp.x && p.x <= fp.x + 8 && p.y + p.h >= fp.topY) {
          this._triggerFlagpole(fp);
          return;
        }
      }

      // Update world floating coins
      for (let i = 0; i < this.worldCoins.length; i++) {
        const wc = this.worldCoins[i];
        if (wc.collected) continue;
        if (MG.aabbOverlap(p, { x: wc.x + 2, y: wc.y + 1, w: 12, h: 14 })) {
          wc.collected = true;
          this.addCoin(wc.x + 8, wc.y);
          this._spawnSparkle(wc.x + 8, wc.y + 8);
        }
      }

      // Update powerups
      for (let i = this.powerups.length - 1; i >= 0; i--) {
        const pu = this.powerups[i];
        MG.updatePowerup(pu, scene, dt);
        if (!pu.emerging && !pu.remove && MG.aabbOverlap(p, pu)) {
          this._collectPowerup(pu);
          pu.remove = true;
        }
        if (pu.remove) this.powerups.splice(i, 1);
        if (this.state !== S.PLAYING) return;
      }

      // Update fireballs
      for (let i = this.fireballs.length - 1; i >= 0; i--) {
        const fb = this.fireballs[i];
        MG.updateFireball(fb, scene, dt, this.cameraX);
        if (!fb.pop && !fb.remove) {
          for (let j = 0; j < this.enemies.length; j++) {
            const e = this.enemies[j];
            if (!e.active || e.dead || e.flipped || e.state === 'squashed') continue;
            if (MG.aabbOverlap(fb, e)) {
              fb.pop = true;
              fb.popTimer = 0;
              this._flipEnemy(e, fb.vx >= 0 ? 1 : -1, 200);
              break;
            }
          }
        }
        if (fb.remove) this.fireballs.splice(i, 1);
      }

      // Update enemies
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const bounced = MG.updateEnemy(e, scene, dt, this.cameraX);
        if (bounced && e.state === 'shellMoving' && e.x > this.cameraX - 16 && e.x < this.cameraX + VIEW_W + 16) {
          this.audio.playSfx('bump');
        }
        if (e.remove) {
          this.enemies.splice(i, 1);
        }
      }

      // Enemy-enemy collisions (shells smash enemies; walkers bounce off each other)
      for (let i = 0; i < this.enemies.length; i++) {
        const a = this.enemies[i];
        if (!a.active || a.dead || a.flipped || a.state === 'squashed') continue;
        for (let j = i + 1; j < this.enemies.length; j++) {
          const b = this.enemies[j];
          if (!b.active || b.dead || b.flipped || b.state === 'squashed') continue;
          if (!MG.aabbOverlap(a, b)) continue;

          if (a.state === 'shellMoving' && b.state !== 'shellMoving') {
            a.shellCombo = Math.min(a.shellCombo + 1, MG.SCORE_CHAIN.length - 1);
            const pts = MG.SCORE_CHAIN[a.shellCombo];
            this._flipEnemy(b, Math.sign(a.vx) || 1, pts);
          } else if (b.state === 'shellMoving' && a.state !== 'shellMoving') {
            b.shellCombo = Math.min(b.shellCombo + 1, MG.SCORE_CHAIN.length - 1);
            const pts = MG.SCORE_CHAIN[b.shellCombo];
            this._flipEnemy(a, Math.sign(b.vx) || 1, pts);
          } else if (a.state === 'shellMoving' && b.state === 'shellMoving') {
            a.vx = -a.vx;
            b.vx = -b.vx;
            a.facing = Math.sign(a.vx) || 1;
            b.facing = Math.sign(b.vx) || 1;
            this.audio.playSfx('bump');
          } else if (a.state === 'walk' && b.state === 'walk') {
            const tmp = a.vx;
            a.vx = b.vx;
            b.vx = tmp;
            a.facing = Math.sign(a.vx) || 1;
            b.facing = Math.sign(b.vx) || 1;
            if (a.x < b.x) {
              a.x -= 0.5;
              b.x += 0.5;
            } else {
              a.x += 0.5;
              b.x -= 0.5;
            }
          }
        }
      }

      // Player-enemy collisions
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (!e.active || e.dead || e.flipped || e.state === 'squashed') continue;
        if (!MG.aabbOverlap(p, e)) continue;

        // Star invincibility kills on touch
        if (p.starTimer > 0) {
          this._flipEnemy(e, p.x < e.x ? 1 : -1, 200);
          continue;
        }

        // Kick grace prevents immediate self-hit right after kicking a shell
        if (e.state === 'shellMoving' && e.kickGraceTimer > 0) {
          continue;
        }

        // Stationary shell: kick it left or right!
        if (e.state === 'shell') {
          const dir = p.x + p.w * 0.5 < e.x + e.w * 0.5 ? 1 : -1;
          e.state = 'shellMoving';
          e.vx = dir * P.SHELL_SPEED;
          e.facing = dir;
          e.timer = 0;
          e.shellCombo = 0;
          e.kickGraceTimer = P.SHELL_KICK_GRACE;

          // Push shell clear of player, bouncing back cleanly if flush against a wall/pillar
          const desiredX = MG.clamp(
            dir > 0 ? p.x + p.w + 1 : p.x - e.w - 1,
            0,
            Math.max(0, scene.width - e.w)
          );
          const rTopS = Math.floor((e.y + 0.5) / TILE);
          const rBotS = Math.floor((e.y + e.h - 0.5) / TILE);
          const cStartS = Math.floor(desiredX / TILE);
          const cEndS = Math.floor((desiredX + e.w - 0.01) / TILE);
          let hitWallCol = null;
          if (dir > 0) {
            for (let c = cStartS; c <= cEndS && hitWallCol === null; c++) {
              for (let r = rTopS; r <= rBotS; r++) {
                if (MG.isSolidAt(scene, c, r)) {
                  hitWallCol = c;
                  break;
                }
              }
            }
          } else {
            for (let c = cEndS; c >= cStartS && hitWallCol === null; c--) {
              for (let r = rTopS; r <= rBotS; r++) {
                if (MG.isSolidAt(scene, c, r)) {
                  hitWallCol = c;
                  break;
                }
              }
            }
          }
          if (hitWallCol !== null) {
            e.x = dir > 0 ? hitWallCol * TILE - e.w : (hitWallCol + 1) * TILE;
            e.vx = -dir * P.SHELL_SPEED;
            e.facing = -dir;
          } else {
            e.x = desiredX;
          }

          this.audio.playSfx('kick');
          this.addScore(400, e.x + 7, e.y - 6);
          continue;
        }

        // Stomp check (forgiving vertical window while descending)
        const pBottom = p.y + p.h;
        const isStomp = p.vy > -10 && pBottom - p.vy * dt <= e.y + e.h * 0.62;
        if (isStomp) {
          this._stompEnemy(e);
        } else {
          this.damagePlayer();
          break;
        }
      }

      // Camera smooth follow (free backtrack allowed)
      const targetCam = MG.clamp(p.x - VIEW_W * 0.38, 0, Math.max(0, scene.width - VIEW_W));
      this.cameraX += (targetCam - this.cameraX) * Math.min(1, dt * 8.5);
      if (Math.abs(this.cameraX - targetCam) < 0.25) this.cameraX = targetCam;
      this.cameraX = MG.clamp(this.cameraX, 0, Math.max(0, scene.width - VIEW_W));

      this._stepVisualFx(dt);
    }

    _handleHitBlock(c, r, tile) {
      const scene = this.scene;
      const key = MG.blockKey(c, r);
      const meta = scene.blocks[key];

      // Bump enemies & powerups sitting directly on top of this block
      const topBox = { x: c * TILE, y: (r - 1) * TILE - 2, w: TILE, h: TILE + 4 };
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (!e.active || e.dead || e.flipped) continue;
        if (MG.aabbOverlap(topBox, e)) {
          this._flipEnemy(e, e.x + e.w * 0.5 >= (c + 0.5) * TILE ? 1 : -1, 100);
        }
      }
      for (let i = 0; i < this.powerups.length; i++) {
        const pu = this.powerups[i];
        if (pu.emerging || pu.remove) continue;
        if (MG.aabbOverlap(topBox, pu)) {
          pu.vy = -170;
          if (pu.type !== 'flower') {
            pu.vx = pu.x + pu.w * 0.5 >= (c + 0.5) * TILE ? Math.abs(pu.vx) : -Math.abs(pu.vx);
          }
        }
      }

      if (tile === T.USED || tile === T.HARD || MG.isPipeTile(tile)) {
        this.audio.playSfx('bump');
        return;
      }

      // Reveal hidden block
      if (tile === T.HIDDEN) {
        scene.grid[r][c] = T.USED;
        this._bumpBlock(c, r);
        if (meta && meta.type === 'oneUp') {
          this.powerups.push(MG.createPowerup('oneUp', c, r));
          this.audio.playSfx('powerupAppear');
        } else {
          this._spawnPopCoin(c, r);
          this.addCoin(c * TILE + 8, r * TILE - 12);
        }
        if (meta) meta.used = true;
        return;
      }

      // Special meta block (? block or special brick)
      if (meta && !meta.used) {
        this._bumpBlock(c, r);
        if (meta.type === 'coin') {
          meta.used = true;
          scene.grid[r][c] = T.USED;
          this._spawnPopCoin(c, r);
          this.addCoin(c * TILE + 8, r * TILE - 12);
        } else if (meta.type === 'multiCoin') {
          meta.count -= 1;
          this._spawnPopCoin(c, r);
          this.addCoin(c * TILE + 8, r * TILE - 12);
          if (meta.count <= 0) {
            meta.used = true;
            scene.grid[r][c] = T.USED;
          }
        } else if (meta.type === 'powerup') {
          meta.used = true;
          scene.grid[r][c] = T.USED;
          const puType = this.player.form === FORMS.SMALL ? 'mushroom' : 'flower';
          this.powerups.push(MG.createPowerup(puType, c, r));
          this.audio.playSfx('powerupAppear');
        } else if (meta.type === 'star') {
          meta.used = true;
          scene.grid[r][c] = T.USED;
          this.powerups.push(MG.createPowerup('star', c, r));
          this.audio.playSfx('powerupAppear');
        } else if (meta.type === 'oneUp') {
          meta.used = true;
          scene.grid[r][c] = T.USED;
          this.powerups.push(MG.createPowerup('oneUp', c, r));
          this.audio.playSfx('powerupAppear');
        }
        return;
      }

      // Standard brick
      if (MG.isBreakableTile(tile)) {
        if (this.player.form !== FORMS.SMALL) {
          scene.grid[r][c] = T.EMPTY;
          this.addScore(50);
          this.audio.playSfx('brickBreak');
          this._spawnBrickDebris(c * TILE + 8, r * TILE + 8, tile === T.UG_BRICK);
          if (this.lighting) {
            this.lighting.triggerShake(2.6, 0.14);
            this.lighting.spawnShockwave(c * TILE + 8, r * TILE + 8, 22, 'rgba(255, 224, 150, 0.85)');
          }
          this.squashX = 1.15;
          this.squashY = 0.86;
        } else {
          this._bumpBlock(c, r);
          this.audio.playSfx('bump');
          if (this.lighting) this.lighting.triggerShake(1.2, 0.08);
        }
      } else {
        this.audio.playSfx('bump');
        if (this.lighting) this.lighting.triggerShake(1.1, 0.07);
      }
    }

    _bumpBlock(c, r) {
      const existing = this.blockBumps.find((b) => b.c === c && b.r === r);
      if (existing) {
        existing.timer = 0;
      } else {
        this.blockBumps.push({ c, r, timer: 0, duration: 0.16 });
      }
    }

    _spawnPopCoin(c, r) {
      this.popCoins.push({
        x: c * TILE,
        y: r * TILE - 12,
        vy: -250,
        timer: 0,
        anim: 0,
      });
    }

    _spawnBrickDebris(cx, cy, isUg) {
      const dirs = [
        [-75, -240],
        [75, -240],
        [-52, -165],
        [52, -165],
      ];
      dirs.forEach(([vx, vy]) => {
        this.particles.push({
          kind: isUg ? 'ugBrick' : 'brick',
          x: cx - 4,
          y: cy - 4,
          vx,
          vy,
          rot: 0,
          life: 1.0,
        });
      });
    }

    _spawnDust(x, y, count) {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          kind: 'dust',
          x: x + (Math.random() - 0.5) * 10,
          y: y - 2,
          vx: (Math.random() - 0.5) * 32,
          vy: -18 - Math.random() * 24,
          life: 0.25 + Math.random() * 0.12,
          maxLife: 0.37,
        });
      }
    }

    _spawnSparkle(x, y) {
      this.particles.push({
        kind: 'sparkle',
        x,
        y,
        vx: (Math.random() - 0.5) * 24,
        vy: -20 - Math.random() * 20,
        life: 0.28,
        maxLife: 0.28,
      });
    }

    _spawnFireworkBurst(x, y) {
      const colors = ['#ffe95c', '#ff5940', '#5eff8d', '#68d4ff', '#ffffff'];
      const col = colors[Math.floor(Math.random() * colors.length)];
      if (this.lighting) {
        this.lighting.triggerShake(2.2, 0.14);
        this.lighting.spawnShockwave(x, y, 28, col);
      }
      for (let i = 0; i < 16; i++) {
        const angle = (Math.PI * 2 * i) / 16;
        const speed = 50 + Math.random() * 38;
        this.particles.push({
          kind: 'firework',
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: col,
          life: 0.65,
          maxLife: 0.65,
        });
      }
    }

    _shootFireball(player) {
      const activeCount = this.fireballs.filter((f) => !f.pop && !f.remove).length;
      if (activeCount >= P.MAX_FIREBALLS) return false;
      const sx = player.facing > 0 ? player.x + player.w : player.x - 8;
      const sy = player.y + 8;
      this.fireballs.push(MG.createFireball(sx, sy, player.facing));
      this.audio.playSfx('fireball');
      return true;
    }

    _collectPowerup(pu) {
      const cx = pu.x + 7;
      const cy = pu.y;
      if (pu.type === 'oneUp') {
        this.addScore('1UP', cx, cy);
        return;
      }
      if (pu.type === 'star') {
        this.addScore(1000, cx, cy);
        this.player.starTimer = P.STAR_TIME;
        this.audio.playSfx('powerupCollect');
        this._syncMusic();
        return;
      }
      if (pu.type === 'mushroom') {
        this.addScore(1000, cx, cy);
        if (this.player.form === FORMS.SMALL) {
          this.audio.playSfx('powerupCollect');
          this.state = S.TRANSFORM;
          this.transformData = {
            from: FORMS.SMALL,
            to: FORMS.BIG,
            timer: 0,
            duration: P.TRANSFORM_TIME,
          };
          this._notify();
        } else {
          this.audio.playSfx('powerupCollect');
        }
        return;
      }
      if (pu.type === 'flower') {
        this.addScore(1000, cx, cy);
        if (this.player.form !== FORMS.FIRE) {
          this.audio.playSfx('powerupCollect');
          this.state = S.TRANSFORM;
          this.transformData = {
            from: this.player.form,
            to: FORMS.FIRE,
            timer: 0,
            duration: P.TRANSFORM_TIME,
          };
          this._notify();
        } else {
          this.audio.playSfx('powerupCollect');
        }
      }
    }

    _stompEnemy(e) {
      const p = this.player;
      const holdJump = this.input && this.input.held.jump;
      p.vy = holdJump ? P.STOMP_BOUNCE_HIGH : P.STOMP_BOUNCE_LOW;
      p.grounded = false;
      p.y = e.y - p.h;

      const idx = Math.min(p.stompCombo, MG.SCORE_CHAIN.length - 1);
      const pts = MG.SCORE_CHAIN[idx];
      p.stompCombo = Math.min(p.stompCombo + 1, MG.SCORE_CHAIN.length - 1);
      this.audio.playSfx('stomp');
      this.squashX = 1.24;
      this.squashY = 0.78;
      if (this.lighting) {
        this.lighting.triggerShake(1.8, 0.1);
        this.lighting.spawnShockwave(e.x + e.w * 0.5, e.y + 4, 18, 'rgba(255, 245, 190, 0.85)');
      }

      if (e.type === 'goomba') {
        e.state = 'squashed';
        e.dead = true;
        e.timer = 0.45;
        e.vx = 0;
        this.addScore(pts, e.x + 7, e.y - 4);
      } else if (e.type === 'koopa') {
        if (e.state === 'walk' || e.state === 'shellMoving') {
          const bottomY = e.y + e.h;
          e.state = 'shell';
          e.h = P.SHELL_H;
          e.y = bottomY - e.h;
          e.vx = 0;
          e.timer = 0;
          this.addScore(pts, e.x + 7, e.y - 4);
        }
      }
    }

    _flipEnemy(e, dir, pts) {
      e.flipped = true;
      e.dead = true;
      e.vx = (dir || 1) * 65;
      e.vy = -195;
      this.audio.playSfx('kick');
      if (this.lighting) {
        this.lighting.triggerShake(1.6, 0.1);
        this.lighting.spawnShockwave(e.x + e.w * 0.5, e.y + e.h * 0.5, 16, 'rgba(255, 210, 130, 0.8)');
      }
      this.addScore(pts || 100, e.x + 7, e.y - 6);
    }

    damagePlayer() {
      const p = this.player;
      if (p.invulnTimer > 0 || p.starTimer > 0) return;

      if (p.form !== FORMS.SMALL) {
        this.audio.playSfx('powerDown');
        if (this.lighting) this.lighting.triggerShake(3.2, 0.2);
        p.invulnTimer = P.INVULN_TIME;
        this.state = S.TRANSFORM;
        this.transformData = {
          from: p.form,
          to: FORMS.SMALL,
          timer: 0,
          duration: P.TRANSFORM_TIME,
        };
        this._notify();
      } else {
        this.killPlayer();
      }
    }

    killPlayer() {
      if (this.state === S.DYING) return;
      this.audio.stopMusic();
      this.audio.playSfx('die');
      this.state = S.DYING;
      this.stateTimer = 2.1;
      const p = this.player;
      p.dead = true;
      p.form = FORMS.SMALL;
      p.w = P.PLAYER_SMALL_W;
      p.h = P.PLAYER_SMALL_H;
      p.vx = 0;
      p.vy = -270;
      p.deathTimer = 0;
      this.squashX = 1;
      this.squashY = 1;
      this._notify();
    }

    _stepTransform(dt) {
      const td = this.transformData;
      td.timer += dt;
      if (td.timer >= td.duration) {
        MG.setPlayerForm(this.player, td.to, this.scene);
        this.transformData = null;
        this.state = S.PLAYING;
        this._notify();
      }
    }

    _startPipeWarp(warp) {
      this.audio.playSfx('pipe');
      this.state = S.PIPE_WARP;
      this.warpData = {
        phase: 'enter',
        timer: 0,
        duration: 0.55,
        warp,
        startY: this.player.y,
      };
      this.player.vx = 0;
      this.player.vy = 0;
      this._notify();
    }

    _stepPipeWarp(dt) {
      const wd = this.warpData;
      wd.timer += dt;
      const p = this.player;

      if (wd.phase === 'enter') {
        p.y = wd.startY + (wd.timer / wd.duration) * (p.h + 12);
        if (wd.timer >= wd.duration) {
          this._completeWarpTransfer(wd.warp);
        }
      } else if (wd.phase === 'exit') {
        const targetY = wd.exitTopY - p.h;
        p.y = wd.exitTopY - (wd.timer / wd.duration) * p.h;
        if (wd.timer >= wd.duration) {
          p.y = targetY;
          p.grounded = true;
          this.warpData = null;
          this.state = S.PLAYING;
          this._syncMusic();
          this._notify();
        }
      }
    }

    _completeWarpTransfer(warp) {
      const targetScene = this.world.scenes[warp.targetScene];
      if (!targetScene) {
        this.state = S.PLAYING;
        return;
      }

      if (this.sceneName === 'main') {
        this.savedMainEnemies = this.enemies;
        this.savedMainCoins = this.worldCoins;
        this.savedMainCameraX = this.cameraX;
      }

      this.sceneName = warp.targetScene;
      this.scene = targetScene;
      if (this.lighting) this.lighting.clearFx();

      if (warp.targetScene === 'main' && this.savedMainEnemies) {
        this.enemies = this.savedMainEnemies;
        this.worldCoins = this.savedMainCoins;
        this.powerups = [];
        this.fireballs = [];
        this.particles = [];
        this.blockBumps = [];
        this.popCoins = [];
      } else {
        this._loadSceneEntities(targetScene);
      }

      const p = this.player;
      p.vx = 0;
      p.vy = 0;
      p.facing = 1;

      if (warp.exitDir === 'up') {
        const pipeTopY = warp.spawnRow * TILE;
        p.x = warp.spawnCol * TILE + (TILE * 2 - p.w) * 0.5;
        p.y = pipeTopY;
        this.cameraX = MG.clamp(p.x - VIEW_W * 0.38, 0, Math.max(0, targetScene.width - VIEW_W));
        this.audio.playSfx('pipe');
        this.warpData = {
          phase: 'exit',
          timer: 0,
          duration: 0.55,
          exitTopY: pipeTopY,
        };
        this._syncMusic();
      } else {
        // Drop into bonus room from ceiling
        p.x = warp.spawnCol * TILE + 2;
        p.y = warp.spawnRow * TILE;
        p.grounded = false;
        this.cameraX = 0;
        this.warpData = null;
        this.state = S.PLAYING;
        this._syncMusic();
        this._notify();
      }
    }

    _stepDying(dt) {
      const p = this.player;
      p.deathTimer += dt;
      if (p.deathTimer > 0.35) {
        p.vy = Math.min(P.MAX_FALL, p.vy + 780 * dt);
        p.y += p.vy * dt;
      }
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.lives -= 1;
        if (this.lives <= 0) {
          this.state = S.GAME_OVER;
          if (this.input) {
            this.input.clearStepEdges();
            this.input.clearStartEdges();
          }
          this.audio.stopMusic();
          this._notify();
        } else {
          this._beginLife(false);
        }
      }
    }

    _triggerFlagpole(fp) {
      fp.triggered = true;
      this.audio.stopMusic();
      this.audio.playSfx('flagpole');
      this.state = S.FLAGPOLE_SLIDE;
      const p = this.player;
      p.vx = 0;
      p.vy = 0;
      p.facing = 1;
      p.x = fp.x - p.w + 3;
      p.crouching = false;

      const grabY = p.y + p.h * 0.5;
      const ratio = MG.clamp((fp.baseY - grabY) / (fp.baseY - fp.topY), 0, 1);
      let awarded = 100;
      for (let i = 0; i < MG.FLAG_SCORES.length; i++) {
        if (ratio >= MG.FLAG_SCORES[i].ratio) {
          awarded = MG.FLAG_SCORES[i].value;
          break;
        }
      }
      this.flagScoreAwarded = awarded;
      this.addScore(awarded, fp.x + 12, p.y);
      this._notify();
    }

    _stepFlagpoleSlide(dt) {
      const p = this.player;
      const fp = this.scene.flagpole;
      const bottomY = fp.baseY - p.h;
      const flagBottomY = fp.baseY - 14;

      if (p.y < bottomY) {
        p.y = Math.min(bottomY, p.y + 115 * dt);
        p.climbAnim += dt * 10;
      }
      if (fp.flagY < flagBottomY) {
        fp.flagY = Math.min(flagBottomY, fp.flagY + 115 * dt);
      }
      if (p.y >= bottomY && fp.flagY >= flagBottomY) {
        this.state = S.CASTLE_WALK;
        p.x = fp.x + 10;
        p.y = (this.scene.rows - 2) * TILE - p.h;
        p.facing = 1;
        this.audio.playSfx('stageClear');
        this._notify();
      }
    }

    _stepCastleWalk(dt) {
      const p = this.player;
      const castle = this.scene.castle;
      const targetX = castle.doorX - p.w * 0.5;
      p.x += 58 * dt;
      p.runAnim += dt * 9;
      p.grounded = true;
      p.y = (this.scene.rows - 2) * TILE - p.h;

      const targetCam = MG.clamp(p.x - VIEW_W * 0.4, 0, Math.max(0, this.scene.width - VIEW_W));
      this.cameraX += (targetCam - this.cameraX) * Math.min(1, dt * 6);

      if (p.x >= targetX) {
        p.x = targetX;
        this.state = S.STAGE_CLEAR;
        this.clearTimePhase = 'tally';
        this.clearDelay = 0.03;
        const lastDigit = this.time % 10;
        this.fireworkTarget = lastDigit === 1 || lastDigit === 3 || lastDigit === 6 ? lastDigit : 3;
        this.fireworkCount = 0;
        this.fireworkTimer = 0.4;
        this._notify();
      }
    }

    _stepStageClear(dt) {
      const castle = this.scene.castle;
      this._stepVisualFx(dt);

      if (this.clearTimePhase === 'tally') {
        this.clearDelay -= dt;
        if (this.clearDelay <= 0) {
          if (this.time > 0) {
            this.time -= 1;
            this.addScore(50);
            if (this.time % 2 === 0) this.audio.playSfx('timeTick');
            this.clearDelay = 0.025;
          } else {
            this.clearTimePhase = 'fireworks';
            castle.flagRaised = true;
            this.fireworkTimer = 0.25;
          }
        }
      } else if (this.clearTimePhase === 'fireworks') {
        if (castle.flagOffset < 16) {
          castle.flagOffset = Math.min(16, castle.flagOffset + 28 * dt);
        }
        this.fireworkTimer -= dt;
        if (this.fireworkTimer <= 0 && this.fireworkCount < this.fireworkTarget) {
          this.fireworkCount += 1;
          const fx = castle.x + 12 + Math.random() * 76;
          const fy = 26 + Math.random() * 44;
          this._spawnFireworkBurst(fx, fy);
          this.audio.playSfx('firework');
          this.addScore(500, fx, fy);
          this.fireworkTimer = 0.5;
        } else if (this.fireworkCount >= this.fireworkTarget && this.fireworkTimer <= -0.35) {
          this.clearTimePhase = 'done';
          if (this.input) {
            this.input.clearStepEdges();
            this.input.clearStartEdges();
          }
        }
      } else if (this.clearTimePhase === 'done') {
        if (castle.flagOffset < 16) {
          castle.flagOffset = Math.min(16, castle.flagOffset + 28 * dt);
        }
        if (this.input && (this.input.consumeEdge('startPressed') || this.input.consumeEdge('jumpPressed'))) {
          this.audio.unlock();
          this.startNewGame(false);
        }
      }
    }

    _stepVisualFx(dt) {
      if (this.lighting) {
        this.lighting.update(dt);
      }

      // Smooth spring back to neutral scale (1, 1)
      const spring = Math.min(1, dt * 14);
      this.squashX += (1 - this.squashX) * spring;
      this.squashY += (1 - this.squashY) * spring;
      if (Math.abs(1 - this.squashX) < 0.005) this.squashX = 1;
      if (Math.abs(1 - this.squashY) < 0.005) this.squashY = 1;

      // Block bump animations
      for (let i = this.blockBumps.length - 1; i >= 0; i--) {
        const b = this.blockBumps[i];
        b.timer += dt;
        if (b.timer >= b.duration) this.blockBumps.splice(i, 1);
      }

      // Popping coins out of blocks
      for (let i = this.popCoins.length - 1; i >= 0; i--) {
        const pc = this.popCoins[i];
        pc.timer += dt;
        pc.anim += dt * 16;
        pc.vy += 880 * dt;
        pc.y += pc.vy * dt;
        if (pc.timer >= 0.5) this.popCoins.splice(i, 1);
      }

      // Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        if (pt.kind === 'brick' || pt.kind === 'ugBrick') {
          pt.vy += 820 * dt;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.rot += dt * 12;
          if (pt.y > VIEW_H + 30) pt.life = -1;
        } else {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          if (pt.kind === 'firework') pt.vy += 60 * dt;
        }
        if (pt.life <= 0) this.particles.splice(i, 1);
      }

      // Floating score/text popups
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.timer -= dt;
        ft.y -= 28 * dt;
        if (ft.timer <= 0) this.floatingTexts.splice(i, 1);
      }
    }

    // --- RENDERING (3x HD 1200x720 with real-time lighting & atmosphere) ---
    render() {
      if (!this.ctx) return;
      const ctx = this.ctx;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      if (this.state === S.LEVEL_INTRO) {
        this._renderIntro(ctx);
        return;
      }

      if (this.state === S.GAME_OVER) {
        this._renderGameOver(ctx);
        return;
      }

      const scene = this.scene;
      const camX = this.cameraX;
      const shakeX = this.lighting ? this.lighting.shakeX : 0;
      const shakeY = this.lighting ? this.lighting.shakeY : 0;

      // Render world in logical 400x240 coords scaled up 3x cleanly to 1200x720
      ctx.save();
      ctx.scale(RENDER_SCALE, RENDER_SCALE);

      // Sky / underground cave backdrop
      if (scene.theme === 'underground') {
        if (this.lighting) {
          this.lighting.renderUndergroundBackdrop(ctx);
        } else {
          ctx.fillStyle = '#091021';
          ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        }
      } else {
        if (this.lighting) {
          this.lighting.renderOverworldSky(ctx, camX);
        } else {
          const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
          sky.addColorStop(0, '#4f8dff');
          sky.addColorStop(0.75, '#7cb2ff');
          sky.addColorStop(1, '#9cd0ff');
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        }
        this._renderParallax(ctx, scene, camX);
        if (this.lighting) {
          this.lighting.renderGodRays(ctx, camX);
        }
      }

      // World space (with damped camera shake)
      ctx.save();
      ctx.translate(-camX + shakeX, shakeY);

      // Castle behind flagpole / player
      if (scene.castle) {
        this._renderCastle(ctx, scene.castle);
      }

      // Flagpole
      if (scene.flagpole) {
        this._renderFlagpole(ctx, scene.flagpole);
      }

      // Checkpoint flag
      if (scene.checkpoint) {
        const cp = scene.checkpoint;
        const spr = cp.activated ? this.sprites.scenery.cpOn : this.sprites.scenery.cpOff;
        drawSpr(ctx, spr, cp.col * TILE, cp.row * TILE - 32, 16, 32);
      }

      // Popping coins (behind bumped tile rim)
      for (let i = 0; i < this.popCoins.length; i++) {
        const pc = this.popCoins[i];
        const f = Math.floor(pc.anim) % 4;
        drawSpr(ctx, this.sprites.items.coin[f], pc.x, pc.y, 16, 16);
      }

      // Emerging powerups behind tiles
      for (let i = 0; i < this.powerups.length; i++) {
        const pu = this.powerups[i];
        if (pu.emerging) this._renderPowerup(ctx, pu);
      }

      // Tiles (with grass auto-tiling!)
      this._renderTiles(ctx, scene, camX);

      // Soft contact shadows grounded beneath moving actors
      if (this.lighting) {
        for (let i = 0; i < this.enemies.length; i++) {
          const e = this.enemies[i];
          if (!e.flipped && e.x + 24 >= camX && e.x <= camX + VIEW_W + 24) {
            this.lighting.drawContactShadow(ctx, scene, e.x + e.w * 0.5, e.y + e.h, e.w + 4);
          }
        }
        for (let i = 0; i < this.powerups.length; i++) {
          const pu = this.powerups[i];
          if (!pu.emerging) {
            this.lighting.drawContactShadow(ctx, scene, pu.x + pu.w * 0.5, pu.y + pu.h, 14);
          }
        }
        if (this.player && this.state !== S.STAGE_CLEAR && this.state !== S.PIPE_WARP) {
          this.lighting.drawContactShadow(
            ctx,
            scene,
            this.player.x + this.player.w * 0.5,
            this.player.y + this.player.h,
            this.player.w + 6
          );
        }
      }

      // Subtle glowing warp chevron hint when player stands near a secret warp pipe
      if (this.state === S.PLAYING && this.player && scene.warps) {
        const activeWarp = MG.findStandingWarp(this.player, scene);
        if (activeWarp) {
          const bounce = Math.sin(this.globalAnim * 7) * 2.2;
          const cx = (activeWarp.col + 1) * TILE;
          const cy = activeWarp.topRow * TILE - 16 + bounce;
          ctx.save();
          ctx.fillStyle = '#2e1b12';
          ctx.beginPath();
          ctx.moveTo(cx - 5.5, cy - 3.5);
          ctx.lineTo(cx + 5.5, cy - 3.5);
          ctx.lineTo(cx, cy + 4.5);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffe966';
          ctx.beginPath();
          ctx.moveTo(cx - 4.0, cy - 2.6);
          ctx.lineTo(cx + 4.0, cy - 2.6);
          ctx.lineTo(cx, cy + 3.0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      // World floating coins (gentle vertical bobbing for hand-painted liveliness)
      const coinFrame = Math.floor(this.globalAnim * 7) % 4;
      for (let i = 0; i < this.worldCoins.length; i++) {
        const wc = this.worldCoins[i];
        if (wc.collected) continue;
        if (wc.x + 16 < camX || wc.x > camX + VIEW_W) continue;
        const bob = Math.sin(this.globalAnim * 3.8 + wc.x * 0.08) * 1.3;
        drawSpr(ctx, this.sprites.items.coin[coinFrame], wc.x, wc.y + bob, 16, 16);
      }

      // Active (non-emerging) powerups
      for (let i = 0; i < this.powerups.length; i++) {
        const pu = this.powerups[i];
        if (!pu.emerging) this._renderPowerup(ctx, pu);
      }

      // Enemies
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.x + 24 < camX || e.x > camX + VIEW_W + 24) continue;
        this._renderEnemy(ctx, e);
      }

      // Fireballs
      for (let i = 0; i < this.fireballs.length; i++) {
        const fb = this.fireballs[i];
        if (fb.pop) {
          const pf = Math.min(2, Math.floor(fb.popTimer / 0.055));
          drawSpr(ctx, this.sprites.fx.fireballPop[pf], fb.x - 4, fb.y - 4, 16, 16);
        } else {
          const ff = Math.floor(fb.anim) % 4;
          drawSpr(ctx, this.sprites.fx.fireball[ff], fb.x, fb.y, 8, 8);
        }
      }

      // Player (hidden once inside castle doorway on STAGE_CLEAR)
      if (this.player && this.state !== S.STAGE_CLEAR) {
        this._renderPlayer(ctx, this.player);
      }

      // Particles & shockwaves
      this._renderParticles(ctx);
      if (this.lighting) {
        this.lighting.renderShockwaves(ctx);
      }

      // Floating texts
      this._renderFloatingTexts(ctx);

      ctx.restore(); // exit world translate

      // Underground dynamic lightmap (dark cavern punched cleanly by lantern/coins/fireballs)
      if (this.lighting && scene.theme === 'underground') {
        this.lighting.renderUndergroundLightmap(ctx, this, camX, shakeX, shakeY);
      }

      // Additive soft light glows (on top of lightmap so coins/fireballs really shine!)
      if (this.lighting) {
        ctx.save();
        ctx.translate(-camX + shakeX, shakeY);
        this.lighting.renderWorldGlows(ctx, this, camX);
        ctx.restore();

        // Ambient floating pollen motes / leaves / cave spores
        this.lighting.renderAmbientMotes(ctx, scene.theme);
      }

      ctx.restore(); // exit 3x logical scale

      // Screen-space atmospheric tint & film-soft vignette (1200x720)
      if (this.lighting) {
        this.lighting.renderPostOverlay(ctx, scene.theme, CANVAS_W, CANVAS_H);
      }

      // Native HD 1200x720 HUD & Overlays
      this._renderHud(ctx);

      if (this.state === S.TITLE) {
        this._renderTitleOverlay(ctx);
      } else if (this.state === S.PAUSED) {
        this._renderPauseOverlay(ctx);
      } else if (this.state === S.STAGE_CLEAR) {
        this._renderStageClearOverlay(ctx);
      }
    }

    _renderParallax(ctx, scene, camX) {
      const sc = this.sprites.scenery;
      const groundY = (scene.rows - 2) * TILE;

      // Far misty alpine peaks (0.14x parallax)
      if (sc.mountainFar) {
        const mw = sc.mountainFar._lw || 220;
        const mh = sc.mountainFar._lh || 90;
        const startX = -((camX * 0.14) % mw);
        for (let sx = startX - mw; sx < VIEW_W + mw; sx += mw) {
          drawSpr(ctx, sc.mountainFar, sx, groundY - mh + 10, mw, mh);
        }
      }

      // Distant watercolor clouds (0.24x parallax)
      const cList = scene.scenery.clouds;
      for (let i = 0; i < cList.length; i++) {
        const cl = cList[i];
        const spr = sc[cl.type];
        if (!spr) continue;
        const cw = spr._lw || spr.width / RENDER_SCALE;
        const sx = (((cl.x - camX * 0.24) % 1200) + 1200) % 1200 - 80;
        if (sx < VIEW_W + 20 && sx + cw > -20) {
          drawSpr(ctx, spr, sx, cl.y);
        }
      }

      // Mid rolling emerald hills (0.48x parallax)
      const hList = scene.scenery.hills;
      for (let i = 0; i < hList.length; i++) {
        const hl = hList[i];
        const spr = sc[hl.type];
        if (!spr) continue;
        const hw = spr._lw || spr.width / RENDER_SCALE;
        const hh = spr._lh || spr.height / RENDER_SCALE;
        const sx = hl.x - camX * 0.48;
        if (sx + hw >= -12 && sx <= VIEW_W + 12) {
          drawSpr(ctx, spr, sx, groundY - hh + 2, hw, hh);
        }
      }

      // Foreground blooming bushes (1.0x)
      const bList = scene.scenery.bushes;
      for (let i = 0; i < bList.length; i++) {
        const bs = bList[i];
        const spr = sc[bs.type];
        if (!spr) continue;
        const bw = spr._lw || spr.width / RENDER_SCALE;
        const bh = spr._lh || spr.height / RENDER_SCALE;
        const sx = bs.x - camX;
        if (sx + bw >= -12 && sx <= VIEW_W + 12) {
          drawSpr(ctx, spr, sx, groundY - bh + 1, bw, bh);
        }
      }
    }

    _renderTiles(ctx, scene, camX) {
      const cStart = Math.max(0, Math.floor(camX / TILE) - 1);
      const cEnd = Math.min(scene.cols - 1, Math.ceil((camX + VIEW_W) / TILE) + 1);
      const qFrame = Math.floor(this.globalAnim * 6) % 4;
      const tiles = this.sprites.tiles;

      for (let r = 0; r < scene.rows; r++) {
        for (let c = cStart; c <= cEnd; c++) {
          const id = scene.grid[r][c];
          if (id === T.EMPTY || id === T.HIDDEN) continue;

          let offsetY = 0;
          for (let i = 0; i < this.blockBumps.length; i++) {
            const b = this.blockBumps[i];
            if (b.c === c && b.r === r) {
              offsetY = -Math.sin((b.timer / b.duration) * Math.PI) * 5;
              break;
            }
          }

          let spr = null;
          switch (id) {
            case T.GROUND: {
              // Auto-tile rounded overhanging grass caps & subsoil strata
              const hasAbove = r > 0 && scene.grid[r - 1][c] === T.GROUND;
              if (hasAbove) {
                spr = tiles.groundSub || tiles.ground;
              } else {
                const hasLeft = c > 0 && scene.grid[r][c - 1] === T.GROUND;
                const hasRight = c < scene.cols - 1 && scene.grid[r][c + 1] === T.GROUND;
                if (!hasLeft && !hasRight) spr = tiles.groundTopSingle || tiles.ground;
                else if (!hasLeft) spr = tiles.groundTopL || tiles.ground;
                else if (!hasRight) spr = tiles.groundTopR || tiles.ground;
                else spr = tiles.groundTopMid || tiles.ground;
              }
              break;
            }
            case T.BRICK: spr = tiles.brick; break;
            case T.UG_GROUND: spr = tiles.ugGround; break;
            case T.UG_BRICK: spr = tiles.ugBrick; break;
            case T.QUESTION: spr = tiles.question[qFrame]; break;
            case T.USED: spr = tiles.used; break;
            case T.HARD: spr = tiles.hard; break;
            case T.PIPE_TL: spr = tiles.pipeTL; break;
            case T.PIPE_TR: spr = tiles.pipeTR; break;
            case T.PIPE_BL: spr = tiles.pipeBL; break;
            case T.PIPE_BR: spr = tiles.pipeBR; break;
            default: break;
          }
          if (spr) {
            drawSpr(ctx, spr, c * TILE, r * TILE + offsetY, TILE, TILE);
          }
        }
      }
    }

    _renderCastle(ctx, castle) {
      if (castle.flagRaised || castle.flagOffset > 0) {
        drawSpr(
          ctx,
          this.sprites.scenery.castleFlag,
          castle.x + 40,
          castle.y + 4 - castle.flagOffset,
          16,
          16
        );
      }
      drawSpr(ctx, this.sprites.scenery.castle, castle.x, castle.y, 96, 88);
    }

    _renderFlagpole(ctx, fp) {
      const pg = ctx.createLinearGradient(fp.x + 1, 0, fp.x + 5, 0);
      pg.addColorStop(0, '#c6d1dc');
      pg.addColorStop(0.5, '#6a798c');
      pg.addColorStop(1, '#2d3748');
      ctx.fillStyle = pg;
      ctx.fillRect(fp.x + 1.6, fp.topY, 3.2, fp.baseY - fp.topY);
      drawSpr(ctx, this.sprites.scenery.flagBall, fp.x - 0.8, fp.topY - 6, 8, 8);
      drawSpr(ctx, this.sprites.scenery.flag, fp.x - 13, fp.flagY, 16, 16);
    }

    _renderPlayer(ctx, p) {
      // Blink during post-hit invulnerability
      if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0 && !this.transformData) {
        return;
      }

      let activeForm = p.form;
      if (this.transformData) {
        const flash = Math.floor(this.transformData.timer * 18) % 2 === 0;
        activeForm = flash ? this.transformData.to : this.transformData.from;
      }

      let set;
      if (p.starTimer > 0) {
        const fast = p.starTimer < 2.2 ? 22 : 12;
        const idx = Math.floor(this.globalAnim * fast) % 3;
        if (activeForm === FORMS.SMALL) {
          set = idx === 0 ? this.sprites.hero.starSmall1 : idx === 1 ? this.sprites.hero.starSmall2 : this.sprites.hero.small;
        } else {
          set = idx === 0 ? this.sprites.hero.starBig1 : idx === 1 ? this.sprites.hero.starBig2 : this.sprites.hero[activeForm];
        }
      } else {
        set = this.sprites.hero[activeForm] || this.sprites.hero.small;
      }

      let pose = 'idle';
      if (p.dead) {
        pose = 'die';
      } else if (this.state === S.FLAGPOLE_SLIDE) {
        pose = Math.floor(p.climbAnim) % 2 === 0 ? 'climb1' : 'climb2';
      } else if (p.crouching && activeForm !== FORMS.SMALL) {
        pose = 'crouch';
      } else if (!p.grounded) {
        pose = 'jump';
      } else if (p.skidding) {
        pose = 'skid';
      } else if (Math.abs(p.vx) > 8 || this.state === S.CASTLE_WALK) {
        const rf = Math.floor(p.runAnim) % 3;
        pose = rf === 0 ? 'run1' : rf === 1 ? 'run2' : 'run3';
      }

      const pair = set[pose] || set.idle;
      const spr = p.facing >= 0 ? pair.r : pair.l;
      if (!spr) return;

      const lw = spr._lw || spr.width / RENDER_SCALE;
      const lh = spr._lh || spr.height / RENDER_SCALE;
      const drawX = p.x - (lw - p.w) * 0.5;
      const drawY = p.y + p.h - lh;

      // Clip cleanly into pipe mouth (source height scaled by 3x sprite resolution!)
      if (this.state === S.PIPE_WARP && this.warpData) {
        const clipY = this.warpData.phase === 'enter'
          ? this.warpData.warp.topRow * TILE
          : this.warpData.exitTopY;
        const visibleH = Math.max(0, Math.min(lh, clipY - drawY));
        if (visibleH > 0) {
          const srcH = (visibleH / lh) * spr.height;
          ctx.drawImage(spr, 0, 0, spr.width, srcH, drawX, drawY, lw, visibleH);
        }
        return;
      }

      // Pure visual squash-and-stretch anchored at player feet center
      ctx.save();
      const footCx = p.x + p.w * 0.5;
      const footY = p.y + p.h;
      ctx.translate(footCx, footY);
      ctx.scale(this.squashX, this.squashY);
      ctx.drawImage(spr, -lw * 0.5, -lh, lw, lh);
      ctx.restore();
    }

    _renderEnemy(ctx, e) {
      let spr = null;
      if (e.type === 'goomba') {
        if (e.state === 'squashed') {
          spr = this.sprites.goomba.squashed;
        } else {
          spr = Math.floor(e.anim) % 2 === 0 ? this.sprites.goomba.walk1 : this.sprites.goomba.walk2;
        }
      } else if (e.type === 'koopa') {
        if (e.state === 'shell' || e.state === 'shellMoving') {
          const waking =
            e.state === 'shell' &&
            e.timer >= P.SHELL_WAKE_START &&
            Math.floor(e.timer * 10) % 2 === 0;
          spr = waking ? this.sprites.koopa.shellWake : this.sprites.koopa.shell;
        } else {
          const kPair = Math.floor(e.anim) % 2 === 0 ? this.sprites.koopa.walk1 : this.sprites.koopa.walk2;
          spr = e.facing > 0 ? kPair.r : kPair.l;
        }
      }
      if (!spr) return;
      const lw = spr._lw || spr.width / RENDER_SCALE;
      const lh = spr._lh || spr.height / RENDER_SCALE;
      const drawX = e.x - (lw - e.w) * 0.5;
      const drawY = e.y + e.h - lh;

      if (e.flipped) {
        ctx.save();
        ctx.translate(drawX + lw * 0.5, drawY + lh * 0.5);
        ctx.scale(1, -1);
        ctx.drawImage(spr, -lw * 0.5, -lh * 0.5, lw, lh);
        ctx.restore();
      } else {
        ctx.drawImage(spr, drawX, drawY, lw, lh);
      }
    }

    _renderPowerup(ctx, pu) {
      let spr = null;
      if (pu.type === 'mushroom') spr = this.sprites.items.mushroom;
      else if (pu.type === 'oneUp') spr = this.sprites.items.oneUp;
      else if (pu.type === 'flower') spr = this.sprites.items.flower[Math.floor(pu.anim) % 4];
      else if (pu.type === 'star') spr = this.sprites.items.star[Math.floor(pu.anim) % 4];
      drawSpr(ctx, spr, pu.x - 1, pu.y - 1, 16, 16);
    }

    _renderParticles(ctx) {
      for (let i = 0; i < this.particles.length; i++) {
        const pt = this.particles[i];
        if (pt.kind === 'brick' || pt.kind === 'ugBrick') {
          const spr = pt.kind === 'ugBrick' ? this.sprites.fx.ugBrickPiece : this.sprites.fx.brickPiece;
          ctx.save();
          ctx.translate(pt.x + 4, pt.y + 4);
          ctx.rotate(pt.rot);
          drawSpr(ctx, spr, -4, -4, 8, 8);
          ctx.restore();
        } else if (pt.kind === 'dust') {
          const alpha = Math.max(0, pt.life / pt.maxLife);
          ctx.save();
          ctx.globalAlpha = alpha * 0.72;
          ctx.fillStyle = '#fff8eb';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 1.5 + (1 - alpha) * 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (pt.kind === 'sparkle') {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
          ctx.fillStyle = '#fff7b0';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 1.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(pt.x - 3.2, pt.y - 0.4, 6.4, 0.8);
          ctx.fillRect(pt.x - 0.4, pt.y - 3.2, 0.8, 6.4);
          ctx.restore();
        } else if (pt.kind === 'firework') {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const a = Math.max(0, pt.life / pt.maxLife);
          ctx.globalAlpha = a;
          ctx.fillStyle = pt.life > 0.25 ? pt.color : '#ffffff';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 1.4 + a * 1.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    _renderFloatingTexts(ctx) {
      ctx.save();
      ctx.font = 'bold 8.5px "Trebuchet MS", "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < this.floatingTexts.length; i++) {
        const ft = this.floatingTexts[i];
        const alpha = Math.min(1, ft.timer / 0.25);
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = 'rgba(30, 18, 12, 0.85)';
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.restore();
    }

    // --- NATIVE 1200x720 STORYBOOK HUD & OVERLAYS ---
    _renderHud(ctx) {
      const scoreStr = String(this.score).padStart(6, '0');
      const coinStr = '×' + String(this.coins).padStart(2, '0');
      const timeStr = String(this.time).padStart(3, '0');
      const hiStr = String(this.hiScore).padStart(6, '0');

      ctx.save();
      // Subtle translucent frosted glass top bar
      const pillX = 28;
      const pillY = 16;
      const pillW = CANVAS_W - 56;
      const pillH = 62;
      ctx.fillStyle = 'rgba(18, 26, 44, 0.44)';
      roundRectPath(ctx, pillX, pillY, pillW, pillH, 16);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 245, 214, 0.24)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textBaseline = 'top';
      const labelFont = '700 15px "Trebuchet MS", "PingFang SC", sans-serif';
      const valueFont = '800 26px "Trebuchet MS", "PingFang SC", ui-monospace, monospace';

      const drawCol = (label, value, x, align, valColor) => {
        ctx.textAlign = align || 'center';
        ctx.font = labelFont;
        ctx.fillStyle = 'rgba(255, 236, 184, 0.92)';
        ctx.fillText(label, x, pillY + 9);

        ctx.font = valueFont;
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(18, 14, 14, 0.72)';
        ctx.strokeText(value, x, pillY + 28);
        ctx.fillStyle = valColor || '#ffffff';
        ctx.fillText(value, x, pillY + 28);
      };

      drawCol('SCORE', scoreStr, 62, 'left', '#ffffff');

      // Crisp spinning HD coin icon
      const cf = Math.floor(this.globalAnim * 6) % 4;
      drawSpr(ctx, this.sprites.items.coin[cf], 270, pillY + 20, 32, 32);
      drawCol('COINS', coinStr, 310, 'left', '#ffe975');

      drawCol('WORLD', this.world.worldLabel, 535, 'center', '#ffffff');
      drawCol('LIVES', '×' + this.lives, 735, 'center', '#94ff8c');
      drawCol('BEST', hiStr, 935, 'center', '#ffd86b');
      drawCol('TIME', timeStr, CANVAS_W - 62, 'right', this.time <= 60 ? '#ff7666' : '#ffffff');
      ctx.restore();
    }

    _renderTitleOverlay(ctx) {
      ctx.save();
      ctx.fillStyle = 'rgba(14, 22, 40, 0.24)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Storybook warm parchment & gilded bronze title plaque
      const bw = 780;
      const bh = 224;
      const bx = (CANVAS_W - bw) * 0.5;
      const by = 136;

      // Drop shadow
      ctx.fillStyle = 'rgba(16, 14, 24, 0.42)';
      roundRectPath(ctx, bx + 8, by + 12, bw, bh, 26);
      ctx.fill();

      // Card body
      const cg = ctx.createLinearGradient(0, by, 0, by + bh);
      cg.addColorStop(0, '#c94c26');
      cg.addColorStop(0.55, '#ab3a1c');
      cg.addColorStop(1, '#7a2512');
      ctx.fillStyle = cg;
      roundRectPath(ctx, bx, by, bw, bh, 26);
      ctx.fill();

      ctx.strokeStyle = '#ffd985';
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(70, 22, 10, 0.65)';
      ctx.lineWidth = 3;
      roundRectPath(ctx, bx + 12, by + 12, bw - 24, bh - 24, 18);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 54px "Trebuchet MS", "Arial Rounded MT Bold", "PingFang SC", sans-serif';
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#331208';
      ctx.strokeText('SUPER STORYBOOK BROS.', CANVAS_W * 0.5, by + 90);
      const tg = ctx.createLinearGradient(0, by + 56, 0, by + 122);
      tg.addColorStop(0, '#fff9d6');
      tg.addColorStop(0.55, '#ffe078');
      tg.addColorStop(1, '#f5a623');
      ctx.fillStyle = tg;
      ctx.fillText('SUPER STORYBOOK BROS.', CANVAS_W * 0.5, by + 90);

      ctx.font = '700 22px "Trebuchet MS", "PingFang SC", sans-serif';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#3b1509';
      ctx.strokeText('WORLD 1-1  ·  高清手绘光影版', CANVAS_W * 0.5, by + 162);
      ctx.fillStyle = '#fff5dc';
      ctx.fillText('WORLD 1-1  ·  高清手绘光影版', CANVAS_W * 0.5, by + 162);

      // Gentle breathing start prompt pill
      const pulse = 0.65 + 0.35 * Math.sin(this.globalAnim * 4.2);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = 'rgba(18, 24, 38, 0.72)';
      roundRectPath(ctx, CANVAS_W * 0.5 - 245, 412, 490, 56, 28);
      ctx.fill();
      ctx.strokeStyle = '#ffe175';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.font = '800 24px "Trebuchet MS", "PingFang SC", sans-serif';
      ctx.fillStyle = '#ffe975';
      ctx.fillText('按 Enter / 空格 或点击屏幕开始', CANVAS_W * 0.5, 441);

      ctx.globalAlpha = 1;
      ctx.font = '700 20px "Trebuchet MS", "PingFang SC", sans-serif';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(20, 14, 14, 0.8)';
      ctx.strokeText('最高分  ' + String(this.hiScore).padStart(6, '0'), CANVAS_W * 0.5, 502);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('最高分  ' + String(this.hiScore).padStart(6, '0'), CANVAS_W * 0.5, 502);
      ctx.restore();
    }

    _renderIntro(ctx) {
      ctx.save();
      const g = ctx.createRadialGradient(CANVAS_W * 0.5, CANVAS_H * 0.5, 80, CANVAS_W * 0.5, CANVAS_H * 0.5, 760);
      g.addColorStop(0, '#18243d');
      g.addColorStop(1, '#090e1a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      this._renderHud(ctx);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 44px "Trebuchet MS", "PingFang SC", sans-serif';
      ctx.fillStyle = '#fff3c4';
      ctx.fillText('WORLD  ' + this.world.worldLabel, CANVAS_W * 0.5, 310);

      const spr = this.sprites.hero.small.idle.r;
      drawSpr(ctx, spr, CANVAS_W * 0.5 - 84, 368, 56, 56);
      ctx.textAlign = 'left';
      ctx.font = '800 38px "Trebuchet MS", monospace';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('×  ' + this.lives, CANVAS_W * 0.5 - 6, 400);
      ctx.restore();
    }

    _renderPauseOverlay(ctx) {
      ctx.save();
      ctx.fillStyle = 'rgba(10, 15, 28, 0.54)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      ctx.fillStyle = 'rgba(22, 30, 48, 0.88)';
      roundRectPath(ctx, CANVAS_W * 0.5 - 230, CANVAS_H * 0.5 - 88, 460, 176, 22);
      ctx.fill();
      ctx.strokeStyle = '#ffd966';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 48px "Trebuchet MS", "PingFang SC", sans-serif';
      ctx.fillStyle = '#ffe975';
      ctx.fillText('PAUSED', CANVAS_W * 0.5, CANVAS_H * 0.5 - 16);
      ctx.font = '600 22px "Trebuchet MS", "PingFang SC", sans-serif';
      ctx.fillStyle = '#e6ecf8';
      ctx.fillText('按 P / Esc 继续游戏', CANVAS_W * 0.5, CANVAS_H * 0.5 + 42);
      ctx.restore();
    }

    _renderGameOver(ctx) {
      ctx.save();
      const g = ctx.createRadialGradient(CANVAS_W * 0.5, CANVAS_H * 0.5, 80, CANVAS_W * 0.5, CANVAS_H * 0.5, 760);
      g.addColorStop(0, '#2a1622');
      g.addColorStop(1, '#0b0e18');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      this._renderHud(ctx);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 62px "Trebuchet MS", "PingFang SC", sans-serif';
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#240808';
      ctx.strokeText('GAME OVER', CANVAS_W * 0.5, 330);
      ctx.fillStyle = '#ff7260';
      ctx.fillText('GAME OVER', CANVAS_W * 0.5, 330);

      ctx.font = '700 28px "Trebuchet MS", monospace';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('SCORE  ' + String(this.score).padStart(6, '0'), CANVAS_W * 0.5, 412);

      const pulse = 0.65 + 0.35 * Math.sin(this.globalAnim * 4.2);
      ctx.globalAlpha = pulse;
      ctx.font = '700 24px "Trebuchet MS", "PingFang SC", sans-serif';
      ctx.fillStyle = '#ffe975';
      ctx.fillText('按 Enter / 空格 或点击屏幕重新挑战', CANVAS_W * 0.5, 488);
      ctx.restore();
    }

    _renderStageClearOverlay(ctx) {
      if (this.clearTimePhase !== 'done') return;
      ctx.save();
      ctx.fillStyle = 'rgba(18, 28, 48, 0.82)';
      roundRectPath(ctx, CANVAS_W * 0.5 - 330, 200, 660, 290, 26);
      ctx.fill();
      ctx.strokeStyle = '#ffe175';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 50px "Trebuchet MS", "PingFang SC", sans-serif';
      ctx.fillStyle = '#ffe975';
      ctx.fillText('STAGE CLEAR!', CANVAS_W * 0.5, 272);

      ctx.font = '800 28px "Trebuchet MS", "PingFang SC", monospace';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('最终得分: ' + String(this.score).padStart(6, '0'), CANVAS_W * 0.5, 342);

      ctx.font = '700 24px "Trebuchet MS", "PingFang SC", sans-serif';
      ctx.fillStyle = '#94ff8c';
      ctx.fillText('金币: ' + this.coins + '    旗杆奖励: ' + this.flagScoreAwarded, CANVAS_W * 0.5, 392);

      const pulse = 0.65 + 0.35 * Math.sin(this.globalAnim * 4.2);
      ctx.globalAlpha = pulse;
      ctx.font = '700 22px "Trebuchet MS", "PingFang SC", sans-serif';
      ctx.fillStyle = '#ffd966';
      ctx.fillText('按 Enter / 空格 再玩一次', CANVAS_W * 0.5, 448);
      ctx.restore();
    }
  }

  MG.GameEngine = GameEngine;
})(typeof window !== 'undefined' ? window : globalThis);
