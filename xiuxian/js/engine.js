(function (root) {
  'use strict';

  const XX = (root.XiuxianGame = root.XiuxianGame || {});
  const CANVAS_W = XX.CANVAS_W || 1280;
  const CANVAS_H = XX.CANVAS_H || 720;
  const PB = XX.PLAYER_BASE;
  const STATES = XX.STATES;
  const clamp = XX.clamp;
  const dist = XX.dist;
  const roundRectPath = XX.roundRectPath;

  class XiuxianEngine {
    constructor(opts) {
      this.sceneCanvas = opts.sceneCanvas;
      this.glCanvas = opts.glCanvas;
      this.hudCanvas = opts.hudCanvas;
      this.onStateChange = opts.onStateChange || (() => {});
      this.onDialog = opts.onDialog || (() => {});
      this.onAscensionEnd = opts.onAscensionEnd || (() => {});
      this.onToast = opts.onToast || (() => {});
      this.onGfxChange = opts.onGfxChange || (() => {});

      this.dpr = Math.min(root.devicePixelRatio || 1, 2);

      // Offscreen emissive canvas (fixed 1280x720 for crispness & speed)
      this.emissiveCanvas = document.createElement('canvas');
      this.emissiveCanvas.width = CANVAS_W;
      this.emissiveCanvas.height = CANVAS_H;
      this.emissiveCtx = this.emissiveCanvas.getContext('2d');

      // Offscreen 320x180 bloom canvas for Plan A 2D fallback mode
      this.bloom2dCanvas = document.createElement('canvas');
      this.bloom2dCanvas.width = 320;
      this.bloom2dCanvas.height = 180;
      this.bloom2dCtx = this.bloom2dCanvas.getContext('2d');

      this.sceneCtx = this.sceneCanvas.getContext('2d');
      this.hudCtx = this.hudCanvas.getContext('2d');
      this._resizeCanvases();

      this.art = new XX.ArtBank('assets/');
      this.lighting = new XX.LightingSystem();
      this.audio = new XX.SoundEngine();
      this.saveMgr = new XX.SaveManager(root.localStorage);

      this.webglPost = null;
      this.gfxPreference = 'webgl2';
      this.gfxMode = '2d'; // 'webgl2' | '2d'
      this.gfxFallbackReason = '';

      this.state = STATES.TITLE;
      this.prevStateBeforePause = STATES.PLAYING;
      this.time = 0;
      this.elapsed = 0;
      this.hitstop = 0;
      this.chroma = 0;
      this.fps = 60;
      this._fpsAcc = 0;
      this._fpsFrames = 0;
      this._autosaveTimer = 0;
      this._pendingSave = false;

      // Active WebGL2 shockwave refraction rings (up to 4)
      this.waves = [];

      // Gameplay world state
      this.map = null;
      this.mapId = 'mortal_valley';
      this.player = null;
      this.equipment = null;
      this.inventory = null;
      this.progress = null;
      this.bonuses = null;

      this.enemies = [];
      this.respawnQueue = [];
      this.herbs = [];
      this.projectiles = [];
      this.slashes = [];
      this.ribbons = [];
      this.particles = [];
      this.afterimages = [];
      this.souls = [];
      this.decals = [];
      this.floats = [];
      this.lotus = null;
      this.ascendPillarTimer = 0;
      this.ascendPillarColor = '#ffe280';
      this.ascensionCutscene = 0;
      this.defeatTimer = 0;
      this.portalWarpTimer = 0;

      // Camera
      this.camX = 0;
      this.camY = 0;

      // Input state
      this.keys = {};
      this.movePath = [];
      this.targetEnemyId = null;
      this.mouseWorldX = 0;
      this.mouseWorldY = 0;
      this.nextEntityId = 1;

      this.tribulation = new XX.TribulationController({
        onGatherStart: (info) => this._onTribGatherStart(info),
        onWaveStart: (info) => this._onTribWaveStart(info),
        onWarning: (bolt) => this._onTribWarning(bolt),
        onStrike: (info) => this._onTribStrike(info),
        onDeflect: (info) => this._onTribDeflect(info),
        onSpawnDemon: (info) => this._onTribSpawnDemon(info),
        onAscendStart: (info) => this._onTribAscendStart(info),
        onAscendSuccess: (info) => this._onTribAscendSuccess(info),
        onFail: (info) => this._onTribFail(info),
      });

      this._initDefaultWorld();
      this._initWebGL2();
      this._bindResize();
      this._rafId = 0;
      this._lastNow = 0;
      this._lastUiEmit = 0;
    }

    _resizeCanvases() {
      this.dpr = Math.min(root.devicePixelRatio || 1, 2);
      const pw = Math.round(CANVAS_W * this.dpr);
      const ph = Math.round(CANVAS_H * this.dpr);

      this.sceneCanvas.width = pw;
      this.sceneCanvas.height = ph;
      this.sceneCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      this.glCanvas.width = pw;
      this.glCanvas.height = ph;

      this.hudCanvas.width = pw;
      this.hudCanvas.height = ph;
      this.hudCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    _bindResize() {
      root.addEventListener('resize', () => {
        const nextDpr = Math.min(root.devicePixelRatio || 1, 2);
        if (Math.abs(nextDpr - this.dpr) > 0.05) {
          this._resizeCanvases();
        }
      });
    }

    _initWebGL2() {
      if (this.webglPost && typeof this.webglPost.destroy === 'function') {
        this.webglPost.destroy();
      }
      this.webglPost = XX.createWebGL2Post ? XX.createWebGL2Post(this.glCanvas) : null;
      this._applyGfxMode();
    }

    _applyGfxMode() {
      const wantGL = this.gfxPreference === 'webgl2';
      const canGL = Boolean(this.webglPost && this.webglPost.available);
      if (wantGL && canGL) {
        this.gfxMode = 'webgl2';
        this.gfxFallbackReason = '';
        this.glCanvas.style.display = 'block';
        this.sceneCanvas.style.display = 'none';
      } else {
        this.gfxMode = '2d';
        this.gfxFallbackReason = canGL ? '' : (this.webglPost && this.webglPost.fallbackReason) || 'no-webgl2';
        this.glCanvas.style.display = 'none';
        this.sceneCanvas.style.display = 'block';
      }
      this.onGfxChange(this.gfxMode, this.gfxFallbackReason, this.gfxPreference);
    }

    setGfxPreference(pref) {
      this.gfxPreference = pref === '2d' ? '2d' : 'webgl2';
      if (this.gfxPreference === 'webgl2' && (!this.webglPost || !this.webglPost.available)) {
        // Re-try only if not permanently security-blocked
        if (this.gfxFallbackReason !== 'security-error' && this.gfxFallbackReason !== 'no-webgl2') {
          this._initWebGL2();
        }
      }
      this._applyGfxMode();
      this._saveNow(true);
    }

    setTimePreset(preset) {
      if (!XX.TIME_CONFIG[preset] || preset === 'storm') return;
      this.lighting.timePreset = preset;
      this._saveNow(true);
    }

    async init(onProgress) {
      await this.art.loadAll(onProgress);
      const loaded = this.saveMgr.load();
      if (loaded.corrupt) {
        this.toast('存档异常已备份，已载入新存档', '#ffaa55');
      } else if (loaded.ok && loaded.data) {
        this.applySaveData(loaded.data);
      }
      this._applyGfxMode();
      this.onStateChange(this.state);
      this._startLoop();
    }

    _initDefaultWorld() {
      const def = XX.createDefaultSave();
      this.applySaveData(def);
    }

    applySaveData(data) {
      this.mapId = data.mapId || 'mortal_valley';
      this.lighting.timePreset = data.timePreset || 'dusk';
      this.gfxPreference = data.gfxQuality || 'webgl2';
      this.equipment = JSON.parse(JSON.stringify(data.equipment));
      this.inventory = JSON.parse(JSON.stringify(data.inventory));
      this.progress = JSON.parse(JSON.stringify(data.progress));

      const p = data.player;
      this.player = {
        x: p.x,
        y: p.y,
        vx: 0,
        vy: 0,
        facing: 1, // 1 right, -1 left
        facingBack: false,
        realmIndex: p.realmIndex,
        subLevel: p.subLevel,
        xp: p.xp,
        hp: p.hp,
        mp: p.mp,
        maxHp: 160,
        maxMp: 80,
        atk: 18,
        spiritStones: p.spiritStones,
        activeBreakthroughPill: p.activeBreakthroughPill || null,
        attackCd: 0,
        comboStep: 0,
        comboTimer: 0,
        qiCd: 0,
        shieldCd: 0,
        shieldTimer: 0,
        lotusCd: 0,
        dashCd: 0,
        dashTimer: 0,
        dashDirX: 1,
        dashDirY: 0,
        invulnTimer: 0,
        pillHealCd: 0,
        pillQiCd: 0,
        attackAnim: 0,
        hitFlash: 0,
        meditating: false,
        walkCycle: 0,
        moving: false,
      };
      this.recomputeStats(false);
      this.player.hp = Math.min(this.player.maxHp, Math.max(1, p.hp || this.player.maxHp));
      this.player.mp = Math.min(this.player.maxMp, Math.max(0, p.mp || this.player.maxMp));
      this.loadMap(this.mapId, { x: p.x, y: p.y });
      this._applyGfxMode();
    }

    buildSaveSnapshot() {
      return {
        version: 1,
        savedAt: Date.now(),
        mapId: this.mapId,
        timePreset: this.lighting.timePreset,
        gfxQuality: this.gfxPreference,
        player: {
          x: Math.round(this.player.x),
          y: Math.round(this.player.y),
          realmIndex: this.player.realmIndex,
          subLevel: this.player.subLevel,
          xp: Math.round(this.player.xp),
          hp: Math.round(this.player.hp),
          mp: Math.round(this.player.mp),
          spiritStones: Math.round(this.player.spiritStones),
          activeBreakthroughPill: this.player.activeBreakthroughPill || null,
        },
        equipment: JSON.parse(JSON.stringify(this.equipment)),
        inventory: JSON.parse(JSON.stringify(this.inventory)),
        progress: JSON.parse(JSON.stringify(this.progress)),
      };
    }

    _saveNow(silent) {
      if (this.tribulation.isActive()) return { ok: false, reason: '渡劫中暂缓存档' };
      const res = this.saveMgr.save(this.buildSaveSnapshot());
      if (!silent && res.ok) this.toast('进度已保存', '#72f2de');
      return res;
    }

    newGame() {
      this.saveMgr.clear();
      this.tribulation.state = 'IDLE';
      this.tribulation.bolts = [];
      this.lighting.overrideMode = null;
      this.applySaveData(XX.createDefaultSave());
      this.state = STATES.PLAYING;
      this.audio.unlock();
      this.audio.setMode('peaceful');
      this.onStateChange(this.state);
      this.toast('踏入凡尘 · 寻道长生', '#ffe280');
    }

    startPlay() {
      this.audio.unlock();
      this.state = STATES.PLAYING;
      this.onStateChange(this.state);
    }

    setState(newState) {
      this.state = newState;
      this.onStateChange(this.state);
    }

    togglePause() {
      if (this.state === STATES.PLAYING) {
        this.prevStateBeforePause = STATES.PLAYING;
        this.setState(STATES.PAUSED);
      } else if (this.state === STATES.PAUSED) {
        this.setState(STATES.PLAYING);
      } else if (this.state === STATES.DRAWER) {
        this.setState(STATES.PLAYING);
      } else if (this.state === STATES.DIALOG) {
        this.setState(STATES.PLAYING);
      }
    }

    recomputeStats(healRatio) {
      const base = XX.getRealmStats(this.player.realmIndex, this.player.subLevel);
      const b = XX.computeEquipmentBonuses(this.equipment.equipped);
      this.bonuses = b;

      const oldMaxHp = this.player.maxHp || base.maxHp;
      const oldMaxMp = this.player.maxMp || base.maxMp;
      const hpRatio = oldMaxHp > 0 ? this.player.hp / oldMaxHp : 1;
      const mpRatio = oldMaxMp > 0 ? this.player.mp / oldMaxMp : 1;

      const allMult = 1 + (b.allStatPct || 0);
      this.player.atk = Math.round((base.atk + (b.atkFlat || 0)) * (1 + (b.atkPct || 0)) * allMult);
      this.player.maxHp = Math.round((base.maxHp + (b.hpFlat || 0)) * allMult);
      this.player.maxMp = Math.round(base.maxMp * allMult);
      this.player.mpRegen = base.mpRegen + (b.mpRegen || 0);
      this.player.hpRegen = base.hpRegen;
      if (healRatio) {
        this.player.hp = Math.min(this.player.maxHp, Math.round(this.player.maxHp * hpRatio));
        this.player.mp = Math.min(this.player.maxMp, Math.round(this.player.maxMp * mpRatio));
      } else {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp);
        this.player.mp = Math.min(this.player.maxMp, this.player.mp);
      }
    }

    loadMap(mapId, spawnPos) {
      this.mapId = mapId;
      this.map = XX.createMap(mapId);
      const sp = spawnPos || this.map.playerSpawn;
      const safe = XX.findNearestWalkable(this.map, sp.x, sp.y, 18);
      this.player.x = safe.x;
      this.player.y = safe.y;
      this.player.meditating = false;
      this.movePath = [];
      this.targetEnemyId = null;
      this.projectiles = [];
      this.slashes = [];
      this.ribbons = [];
      this.particles = [];
      this.afterimages = [];
      this.souls = [];
      this.decals = [];
      this.lotus = null;
      this.respawnQueue = [];
      this.enemies = [];

      // Spawn herbs
      this.herbs = this.map.herbs.map((h) => ({
        id: h.id,
        herbType: h.herbType,
        x: h.x,
        y: h.y,
        xp: h.xp,
        ready: true,
        regrowTimer: 0,
        bobPhase: Math.random() * Math.PI * 2,
      }));

      // Spawn normal enemies
      for (let i = 0; i < this.map.enemySpawns.length; i++) {
        const spDef = this.map.enemySpawns[i];
        this._spawnEnemy(spDef.type, spDef.x, spDef.y, spDef.id);
      }

      // Spawn Boss if not defeated yet
      const bDef = this.map.bossSpawn;
      if (bDef && !this.progress.defeatedBosses.includes(bDef.type)) {
        this._spawnEnemy(bDef.type, bDef.x, bDef.y, bDef.type);
      }

      this._snapCamera();
    }

    _spawnEnemy(type, x, y, spawnId) {
      const cfg = XX.ENEMY_TYPES[type];
      if (!cfg) return null;
      const safe = XX.findNearestWalkable(this.map, x, y, cfg.radius * 0.7);
      const ent = {
        id: this.nextEntityId++,
        spawnId: spawnId || type + '_' + this.nextEntityId,
        type,
        name: cfg.name,
        prefix: cfg.prefix,
        x: safe.x,
        y: safe.y,
        homeX: safe.x,
        homeY: safe.y,
        hp: cfg.hp,
        maxHp: cfg.hp,
        atk: cfg.atk,
        speed: cfg.speed,
        aggroRange: cfg.aggroRange,
        attackRange: cfg.attackRange,
        windup: cfg.windup,
        attackCdMax: cfg.attackCd,
        attackCd: 0.4 + Math.random() * 0.4,
        windupTimer: 0,
        slamJump: 0,
        xp: cfg.xp,
        stones: cfg.stones,
        radius: cfg.radius,
        drawH: cfg.drawH,
        isBoss: Boolean(cfg.isBoss),
        isDemon: Boolean(cfg.isDemon),
        rimKind: cfg.rimKind || null,
        hasSlam: Boolean(cfg.hasSlam),
        facing: -1,
        walkCycle: Math.random() * 6,
        hitFlash: 0,
        state: 'idle', // idle | chase | windup | slam
        vx: 0,
        vy: 0,
        drops: cfg.drops || [],
        guaranteedDrops: cfg.guaranteedDrops || [],
        respawnCd: cfg.respawnCd || 28,
        roared: false,
      };
      this.enemies.push(ent);
      return ent;
    }

    _snapCamera() {
      this.camX = clamp(this.player.x - CANVAS_W * 0.5, 0, this.map.width - CANVAS_W);
      this.camY = clamp(this.player.y - CANVAS_H * 0.5, 0, this.map.height - CANVAS_H);
    }

    // --- Helper: spawn WebGL2 shockwave refraction ring ---
    _addWave(worldX, worldY, maxRadiusPx, duration, peakStrength, chromaPeak) {
      const sx = worldX - this.camX;
      const sy = worldY - this.camY;
      const uvX = sx / CANVAS_W;
      const uvY = 1.0 - sy / CANVAS_H; // Matches UNPACK_FLIP_Y_WEBGL = true
      if (this.waves.length >= 4) this.waves.shift();
      this.waves.push({
        x: uvX,
        y: uvY,
        radius: 0.02,
        maxRadius: maxRadiusPx / CANVAS_H,
        age: 0,
        duration: duration || 0.5,
        peakStrength: peakStrength || 0.045,
        strength: peakStrength || 0.045,
      });
      if (chromaPeak && chromaPeak > this.chroma) this.chroma = chromaPeak;
    }

    _addFloat(x, y, text, color, size, vy) {
      this.floats.push({
        x: x + (Math.random() - 0.5) * 20,
        y,
        text,
        color: color || '#fff8e2',
        size: size || 20,
        vy: vy || -64,
        life: 1.05,
        maxLife: 1.05,
      });
    }

    toast(text, color) {
      this.onToast(text, color || '#ffe280');
    }

    // --- Public UI/Input Actions ---
    triggerAttack(aimEnemy) {
      if (this.state !== STATES.PLAYING || this.defeatTimer > 0) return;
      const p = this.player;
      if (p.attackCd > 0) return;
      this.audio.unlock();
      p.meditating = false;

      if (aimEnemy) {
        p.facing = aimEnemy.x >= p.x ? 1 : -1;
        p.facingBack = aimEnemy.y < p.y - 24;
      }

      const skills = XX.getUnlockedSkills(p.realmIndex, p.subLevel);
      if (skills.combo3) {
        p.comboStep = p.comboTimer > 0 ? ((p.comboStep % 3) + 1) : 1;
        p.comboTimer = PB.COMBO_WINDOW;
      } else {
        p.comboStep = 1;
        p.comboTimer = 0;
      }

      p.attackCd = p.comboStep === 3 ? PB.ATTACK_CD * 1.25 : PB.ATTACK_CD;
      p.attackAnim = 0.24;

      const vfx = (this.bonuses && this.bonuses.vfx) || XX.EQUIPMENT_ITEMS.wpn_wood.vfx;
      const isCrit = Math.random() < (0.08 + (this.bonuses.critPct || 0)) || p.comboStep === 3;
      const reach = p.comboStep === 3 ? 132 : 108;
      const angle = p.facingBack ? -Math.PI * 0.45 : (p.facing > 0 ? 0 : Math.PI);

      // Visual slash arc + tapered weapon ribbon
      this.slashes.push({
        x: p.x + p.facing * 32,
        y: p.y - 42,
        angle,
        flip: p.facing < 0,
        key: vfx.slashKey,
        color: vfx.slashColor,
        size: p.comboStep === 3 ? 156 : 122,
        life: 0.22,
        maxLife: 0.22,
      });
      this._spawnRibbonArc(p.x, p.y - 44, p.facing, p.comboStep, vfx.ribbonOuter, vfx.ribbonCore);

      // Small forward lunge step
      const lx = p.x + p.facing * (p.comboStep === 3 ? 22 : 10);
      if (this.map.isWalkable(lx, p.y, 16)) p.x = lx;

      // Hit check
      let hitCount = 0;
      const mult = p.comboStep === 3 ? 1.55 : p.comboStep === 2 ? 1.18 : 1.0;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        const d = dist(p.x, p.y, e.x, e.y);
        if (d > reach + e.radius) continue;
        const dirOk = (e.x - p.x) * p.facing >= -42;
        if (!dirOk && d > 58) continue;
        let dmg = Math.round(p.atk * mult * (isCrit ? 1.55 : 1.0));
        if (e.isDemon && this.bonuses.demonDamageBonusPct) {
          dmg = Math.round(dmg * (1 + this.bonuses.demonDamageBonusPct));
        }
        this._damageEnemy(e, dmg, isCrit, vfx.sparkColor);
        hitCount += 1;
      }

      if (hitCount > 0) {
        this.audio.play(isCrit ? 'slashCrit' : 'hit');
        if (isCrit || p.comboStep === 3) {
          this.hitstop = Math.max(this.hitstop, 0.045);
          this.lighting.punchZoom(1.045);
          this.lighting.addShake(6.5);
          this.chroma = Math.max(this.chroma, 0.34);
        } else {
          this.lighting.addShake(2.8);
        }
      } else {
        this.audio.play('slash');
      }
    }

    _spawnRibbonArc(cx, cy, facing, step, outerCol, coreCol) {
      const pts = [];
      const radius = step === 3 ? 78 : 62;
      const startA = facing > 0 ? (step % 2 === 0 ? 1.05 : -1.15) : (step % 2 === 0 ? 2.1 : 4.2);
      const endA = facing > 0 ? (step % 2 === 0 ? -1.1 : 1.15) : (step % 2 === 0 ? 4.25 : 2.05);
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const a = startA + (endA - startA) * t;
        pts.push({ x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius * 0.68 });
      }
      this.ribbons.push({ pts, outerCol, coreCol, life: 0.24, maxLife: 0.24, width: step === 3 ? 18 : 13 });
    }

    triggerQiWave() {
      if (this.state !== STATES.PLAYING || this.defeatTimer > 0) return;
      const p = this.player;
      const skills = XX.getUnlockedSkills(p.realmIndex, p.subLevel);
      if (!skills.qiWave) {
        this.toast('筑基期解锁「青霜剑气」', '#ffb866');
        return;
      }
      if (p.qiCd > 0 || p.mp < PB.QI_MP) return;
      this.audio.unlock();
      p.meditating = false;
      p.qiCd = PB.QI_CD;
      p.mp -= PB.QI_MP;
      p.attackAnim = 0.22;

      const vfx = (this.bonuses && this.bonuses.vfx) || XX.EQUIPMENT_ITEMS.wpn_iron.vfx;
      const dx = this.mouseWorldX ? this.mouseWorldX - p.x : p.facing;
      const dy = this.mouseWorldY ? this.mouseWorldY - (p.y - 24) : 0;
      const ang = Math.hypot(dx, dy) > 24 ? Math.atan2(dy, dx) : (p.facing > 0 ? 0 : Math.PI);
      p.facing = Math.cos(ang) >= 0 ? 1 : -1;

      const buff = this.progress.talkedSectMaster ? 1.15 : 1.0;
      const dmg = Math.round(p.atk * 2.15 * buff);

      this.projectiles.push({
        x: p.x + Math.cos(ang) * 34,
        y: p.y - 34 + Math.sin(ang) * 20,
        vx: Math.cos(ang) * 620,
        vy: Math.sin(ang) * 620,
        angle: ang,
        dmg,
        outerCol: vfx.ribbonOuter,
        coreCol: vfx.ribbonCore,
        sparkCol: vfx.sparkColor,
        trail: [],
        hitIds: new Set(),
        life: 0.95,
      });
      this.audio.play('qiWave');
    }

    triggerShield() {
      if (this.state !== STATES.PLAYING || this.defeatTimer > 0) return;
      const p = this.player;
      const skills = XX.getUnlockedSkills(p.realmIndex, p.subLevel);
      if (!skills.shield) {
        this.toast('炼气五层解锁「玄光护体盾」', '#ffb866');
        return;
      }
      if (p.shieldCd > 0 || p.mp < PB.SHIELD_MP) return;
      this.audio.unlock();
      p.meditating = false;
      p.mp -= PB.SHIELD_MP;
      p.shieldTimer = PB.SHIELD_DURATION;
      p.shieldCd = Math.max(0.85, PB.SHIELD_CD + ((this.bonuses && this.bonuses.shieldCdDelta) || 0));
      this.audio.play('shieldOn');
      this._addFloat(p.x, p.y - 98, '玄光护体', '#78fff2', 18, -36);
    }

    triggerLotus() {
      if (this.state !== STATES.PLAYING || this.defeatTimer > 0) return;
      const p = this.player;
      const skills = XX.getUnlockedSkills(p.realmIndex, p.subLevel);
      if (!skills.lotus) {
        this.toast('金丹期解锁「金莲万剑阵」', '#ffb866');
        return;
      }
      if (p.lotusCd > 0 || p.mp < PB.LOTUS_MP || this.lotus) return;
      this.audio.unlock();
      p.meditating = false;
      p.mp -= PB.LOTUS_MP;
      p.lotusCd = PB.LOTUS_CD;

      this.lotus = {
        x: p.x,
        y: p.y - 10,
        age: 0,
        duration: PB.LOTUS_DURATION,
        tickTimer: 0.12,
        detonated: false,
        swords: Array.from({ length: 8 }, (_, idx) => ({
          ang: (idx / 8) * Math.PI * 2,
          trail: [],
        })),
      };
      this.audio.play('lotusStart');
      this._addWave(p.x, p.y - 10, 320, 0.52, 0.036, 0.42);
      this.lighting.punchZoom(1.055);
      this._addFloat(p.x, p.y - 110, '金莲万剑阵', '#ffe678', 24, -40);
    }

    triggerDash() {
      if (this.state !== STATES.PLAYING || this.defeatTimer > 0) return;
      const p = this.player;
      if (p.dashCd > 0 || p.mp < PB.DASH_MP) return;
      this.audio.unlock();
      p.meditating = false;
      p.mp -= PB.DASH_MP;
      p.dashCd = PB.DASH_CD;
      p.dashTimer = PB.DASH_DURATION;
      p.invulnTimer = Math.max(p.invulnTimer, PB.DASH_INVULN);

      let dx = (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) - (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);
      let dy = (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0) - (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0);
      if (dx === 0 && dy === 0) dx = p.facing;
      const len = Math.hypot(dx, dy) || 1;
      p.dashDirX = dx / len;
      p.dashDirY = dy / len;
      if (dx !== 0) p.facing = dx > 0 ? 1 : -1;
      this.movePath = [];
      this.audio.play('dash');
    }

    triggerMeditate() {
      if (this.state !== STATES.PLAYING || this.defeatTimer > 0) return;
      const p = this.player;
      const sp = this.map.spiritSpring;
      if (dist(p.x, p.y, sp.x, sp.y) > sp.r) {
        this.toast('请前往「' + sp.label + '」打坐吐纳', '#8ae8ff');
        return;
      }
      if (this.tribulation.isActive()) return;
      this.audio.unlock();
      p.meditating = !p.meditating;
      this.movePath = [];
      if (p.meditating) this.toast('吐纳灵息中（移动或受击打断）', '#78fff2');
    }

    triggerTribulation() {
      if (this.state !== STATES.PLAYING || this.defeatTimer > 0) return;
      this.audio.unlock();
      this.player.meditating = false;
      const res = this.tribulation.start(this.player, this.map);
      if (!res.ok) this.toast(res.reason || '尚未达到引劫条件', '#ffb866');
    }

    usePill(pillId) {
      if (this.defeatTimer > 0) return false;
      if (this.state !== STATES.PLAYING && this.state !== STATES.DRAWER) return false;
      const p = this.player;
      const count = (this.inventory.pills && this.inventory.pills[pillId]) || 0;
      if (count <= 0) {
        this.toast('丹药不足', '#ff9966');
        return false;
      }
      const recipe = XX.RECIPE_MAP[pillId];
      if (!recipe) return false;
      this.audio.unlock();

      if (recipe.kind === 'restore') {
        if (pillId === 'heal_pill') {
          if (p.pillHealCd > 0) {
            this.toast(`回春丹冷却中 (${p.pillHealCd.toFixed(1)}s)`, '#ffb866');
            return false;
          }
          const gain = Math.round(p.maxHp * recipe.healPct);
          p.hp = Math.min(p.maxHp, p.hp + gain);
          p.pillHealCd = PB.PILL_CD;
          this._addFloat(p.x, p.y - 84, `+${gain} 气血`, '#7dffb3', 20, -48);
        } else {
          if (p.pillQiCd > 0) {
            this.toast(`聚灵丹冷却中 (${p.pillQiCd.toFixed(1)}s)`, '#ffb866');
            return false;
          }
          const gainMp = Math.round(p.maxMp * recipe.mpPct);
          p.mp = Math.min(p.maxMp, p.mp + gainMp);
          p.pillQiCd = PB.PILL_CD;
          this._addXp(recipe.xpGain || 120);
          this._addFloat(p.x, p.y - 84, `+${gainMp} 灵力`, '#68e8ff', 20, -48);
        }
        this.inventory.pills[pillId] -= 1;
        this.audio.play('pillDrink');
        return true;
      }

      // Breakthrough pill (mutex, pre-armable!)
      const res = this.tribulation.applyBreakthroughPill(p, pillId);
      if (!res.ok) return false;
      this.inventory.pills[pillId] -= 1;
      this.audio.play('pillDrink');
      const extra = res.replaced ? '（已替换旧破境丹增益）' : '';
      this.toast(`已服「${recipe.name}」${extra}`, '#ffe280');
      this._addFloat(p.x, p.y - 96, recipe.name + ' 护持', '#ffe280', 22, -45);
      this._saveNow(true);
      return true;
    }

    craftPill(recipeId) {
      this.audio.unlock();
      const res = XX.craftRecipe(this.inventory, this.player, recipeId);
      if (!res.ok) {
        this.toast(res.reason || '无法炼制', '#ff9966');
        return res;
      }
      this.audio.play('craftSuccess');
      this.toast(`丹成！获得「${res.recipe.name}」×1`, '#ffe68e');
      this._saveNow(true);
      return res;
    }

    equipGear(itemId) {
      this.audio.unlock();
      const res = XX.equipItem(this.equipment, itemId);
      if (!res.ok) {
        this.toast(res.reason || '无法装备', '#ff9966');
        return res;
      }
      this.recomputeStats(true);
      this.audio.play('equipSwap');
      this.toast(`已装备「${res.item.name}」`, XX.TIER_COLORS[res.item.tier] || '#ffe280');
      this._saveNow(true);
      return res;
    }

    unequipRelicSlot() {
      this.audio.unlock();
      XX.unequipRelic(this.equipment);
      this.recomputeStats(true);
      this.audio.play('equipSwap');
      this._saveNow(true);
    }

    getNearestInteractable() {
      const p = this.player;
      const m = this.map;
      if (!m || !p) return null;

      if (m.npc && dist(p.x, p.y, m.npc.x, m.npc.y) <= m.npc.r + 24) {
        return { kind: 'npc', target: m.npc, prompt: `[F] 交谈 ${m.npc.name}` };
      }
      for (let i = 0; i < this.herbs.length; i++) {
        const h = this.herbs[i];
        if (h.ready && dist(p.x, p.y, h.x, h.y) <= 74) {
          return { kind: 'herb', target: h, prompt: `[F] 采集 ${XX.HERB_NAMES[h.herbType]} (+${h.xp}修为)` };
        }
      }
      if (m.portal && dist(p.x, p.y, m.portal.x, m.portal.y) <= m.portal.r + 18) {
        const ok = p.realmIndex >= (m.portal.minRealm || 0);
        return {
          kind: 'portal',
          target: m.portal,
          prompt: ok ? `[F] 启动${m.portal.name}` : `${m.portal.name}（筑基期开启）`,
        };
      }
      if (m.voidStele && dist(p.x, p.y, m.voidStele.x, m.voidStele.y) <= m.voidStele.r + 20) {
        const ready = XX.getUnlockedSkills(p.realmIndex, p.subLevel).voidStele;
        return {
          kind: 'voidStele',
          target: m.voidStele,
          prompt: ready ? '[F] 触碰破碎虚空碑（终章飞升）' : '破碎虚空碑（金丹后期开启）',
        };
      }
      if (m.bossSpawn && this.progress.defeatedBosses.includes(m.bossSpawn.type) && !this.enemies.some((e) => e.isBoss)) {
        const st = m.bossStelePos;
        if (dist(p.x, p.y, st.x, st.y) <= st.r + 22 && !this.tribulation.isActive()) {
          return {
            kind: 'bossStele',
            target: m.bossSpawn,
            prompt: `[F] 触碰试炼战碑（重召${XX.ENEMY_TYPES[m.bossSpawn.type].name}）`,
          };
        }
      }
      if (m.spiritSpring && dist(p.x, p.y, m.spiritSpring.x, m.spiritSpring.y) <= m.spiritSpring.r) {
        return { kind: 'spring', target: m.spiritSpring, prompt: p.meditating ? '[E] 收功起身' : `[E] ${m.spiritSpring.label}打坐吐纳` };
      }
      return null;
    }

    triggerInteract() {
      if (this.state !== STATES.PLAYING || this.defeatTimer > 0) return;
      const act = this.getNearestInteractable();
      if (!act) return;
      this.audio.unlock();
      if (act.kind === 'spring') {
        this.triggerMeditate();
        return;
      }
      if (act.kind === 'herb') {
        const h = act.target;
        h.ready = false;
        h.regrowTimer = 45.0;
        this.inventory.herbs[h.herbType] = (this.inventory.herbs[h.herbType] || 0) + 1;
        this._addXp(h.xp);
        this.audio.play('herbPick');
        this._addFloat(h.x, h.y - 34, `${XX.HERB_NAMES[h.herbType]} +1 · +${h.xp}修为`, '#78ffbc', 18, -46);
        return;
      }
      if (act.kind === 'npc') {
        this._talkToNpc(act.target);
        return;
      }
      if (act.kind === 'portal') {
        const pt = act.target;
        if (this.player.realmIndex < (pt.minRealm || 0)) {
          this.toast('需筑基期方可开启青云接引阵', '#ffb866');
          return;
        }
        if (this.tribulation.isActive()) {
          this.toast('渡劫中无法传送', '#ff9966');
          return;
        }
        this.audio.play('portalWarp');
        this.portalWarpTimer = 0.65;
        this.loadMap(pt.targetMap, pt.targetSpawn);
        this.toast(`已抵达「${this.map.name}」`, '#8ef5ff');
        this._saveNow(true);
        return;
      }
      if (act.kind === 'bossStele') {
        const bs = act.target;
        this._spawnEnemy(bs.type, bs.x, bs.y, bs.type);
        this.audio.play('bossRoar');
        this.lighting.addShake(10);
        this._addWave(bs.x, bs.y, 260, 0.5, 0.04, 0.45);
        this.toast(`试炼再启！${XX.ENEMY_TYPES[bs.type].name}现身`, '#ff8880');
        return;
      }
      if (act.kind === 'voidStele') {
        if (!XX.getUnlockedSkills(this.player.realmIndex, this.player.subLevel).voidStele) {
          this.toast('需修炼至金丹后期大圆满方可感应虚空', '#ffb866');
          return;
        }
        if (this.tribulation.isActive()) return;
        this.ascensionCutscene = 4.0;
        this.ascendPillarTimer = 4.0;
        this.ascendPillarColor = '#ffe484';
        this.audio.play('ascendEnd');
        this._addWave(this.player.x, this.player.y - 20, 560, 0.9, 0.062, 0.85);
        this.lighting.punchZoom(1.09);
      }
    }

    _talkToNpc(npc) {
      this.audio.play('npcTalk');
      if (npc.id === 'elder') {
        if (!this.progress.talkedElder) {
          this.progress.talkedElder = true;
          this._addXp(40);
          this.inventory.pills.heal_pill = Math.min(9, (this.inventory.pills.heal_pill || 0) + 2);
          this._grantEquipWithToast('relic_gourd', true);
          this._saveNow(true);
          this.onDialog(npc.name, [
            '小友根骨清奇，乃修仙好苗子。此间灵气虽薄，却也藏着一份造化。',
            '老道赠你【聚灵青葫芦】、【回春丹 ×2】与 40 点初悟修为！',
            '前往后山聚灵泉按 [E] 打坐，或在谷中采草除妖，攒满修为按 [T] 引气入体！',
          ]);
        } else {
          this.onDialog(npc.name, [
            '炼气五层自悟【玄光护体盾 [Q]】，九层圆满后按 [T] 可引动筑基小天劫。',
            '谷中赤目妖狼守护【妖丹残片】、【青霜寒剑】与【玄金八卦镜】，切莫轻敌！',
          ]);
        }
      } else {
        if (!this.progress.talkedSectMaster) {
          this.progress.talkedSectMaster = true;
          this._grantEquipWithToast('wpn_thunder', false);
          this._saveNow(true);
          this.onDialog(npc.name, [
            '善哉！你竟以凡躯逆行至此，踏入我青云仙门！',
            '本座赐你《青霜剑典》（[K] 青霜剑气伤害永久 +15%），并赠你宝品【紫霄雷剑】！',
            '深林盘踞【玄阴鬼将】，斩之必得【鬼煞精魄】、【金莲双灵剑】与【九曜金莲轮】。突破金丹大圆满后，便可前往东方「破碎虚空碑」望见灵界！',
          ]);
        } else {
          this.onDialog(npc.name, [
            '金丹九霄雷劫凶险万分，备好【结金丹 [4]】与【Q 盾】方能稳渡六波紫雷！',
            '若需重战鬼将，可至林中「试炼战碑」按 [F] 重新唤出。',
          ]);
        }
      }
      this.setState(STATES.DIALOG);
    }

    _grantEquipWithToast(itemId, autoEquip) {
      const res = XX.grantEquipment(this.equipment, this.player, itemId);
      if (!res.item) return;
      if (res.duplicate) {
        this._addFloat(this.player.x, this.player.y - 78, `重复${res.item.name} → +${res.stonesGained}灵石`, '#ffd966', 17, -42);
      } else {
        this.toast(`获得${res.item.tier}装备「${res.item.name}」`, XX.TIER_COLORS[res.item.tier] || '#ffe280');
        if (autoEquip) {
          XX.equipItem(this.equipment, itemId);
          this.recomputeStats(true);
        }
      }
    }

    _addXp(amount) {
      if (amount <= 0) return;
      const p = this.player;
      p.xp += amount;
      let leveled = false;
      while (true) {
        const info = XX.getRealmInfo(p.realmIndex, p.subLevel);
        if (info.isMaxSub) {
          // Clamp at bottleneck so XP doesn't silently vanish or overflow wildly
          p.xp = Math.min(p.xp, info.xpNeed);
          break;
        }
        if (p.xp >= info.xpNeed) {
          p.xp -= info.xpNeed;
          p.subLevel += 1;
          leveled = true;
          this.recomputeStats(true);
          p.hp = Math.min(p.maxHp, Math.round(p.hp + p.maxHp * 0.3));
          p.mp = Math.min(p.maxMp, Math.round(p.mp + p.maxMp * 0.3));
          const newInfo = XX.getRealmInfo(p.realmIndex, p.subLevel);
          this.audio.play('breakthroughMinor');
          this._addFloat(p.x, p.y - 100, `晋升 ${newInfo.label}！`, '#7effea', 22, -52);
          this._addWave(p.x, p.y - 20, 220, 0.45, 0.032, 0.35);
          if (p.realmIndex === 1 && p.subLevel === 5) {
            this.toast('悟道成功！已解锁【玄光护体盾 [Q]】', '#7effea');
          }
        } else {
          break;
        }
      }
      if (leveled) this._saveNow(true);
    }

    // --- Tribulation callbacks ---
    _onTribGatherStart(info) {
      const cfg = info.config;
      if (cfg.waves > 0) {
        this.lighting.overrideMode = 'storm';
        this.audio.setMode('tribulation');
        this.toast(`⚡ 「${cfg.name}」即将降临！备好护盾 [Q]`, '#d494ff');
      } else {
        this.toast('感气入体 · 洗髓引灵中…', '#ffe280');
      }
    }

    _onTribWaveStart(info) {
      this.toast(`⚡ 第 ${info.wave} / ${info.totalWaves} 波雷劫！`, '#c88cff');
      this.audio.play('thunderWarn');
    }

    _onTribWarning(bolt) {
      if (bolt.kind === 'lockon') {
        this._addFloat(bolt.x, bolt.y - 78, '锁魂雷 [按Q抵挡]', '#ff88ff', 17, -30);
      }
    }

    _onTribStrike(info) {
      const b = info.bolt;
      this.audio.play('thunderStrike');
      this.lighting.triggerFlash(0.12, b.kind === 'lockon' ? 0.58 : 0.42, [0.85, 0.90, 1.0]);
      this.lighting.addShake(b.kind === 'lockon' ? 14 : 9);
      this.lighting.punchZoom(1.07);
      this.hitstop = Math.max(this.hitstop, 0.075);
      this._addWave(b.x, b.y, 300, 0.48, 0.048, 0.8);
      this.decals.push({
        key: 'vfx_boss_crater',
        x: b.x,
        y: b.y,
        size: b.kind === 'lockon' ? 132 : 104,
        life: 6.0,
        maxLife: 6.0,
        alpha: 0.72,
      });
      if (info.hit && info.dmg > 0) {
        this.player.hitFlash = 0.25;
        this._addFloat(this.player.x, this.player.y - 90, `-${info.dmg}${info.deflected ? ' (盾反!)' : ''}`, info.deflected ? '#78fff2' : '#ff6872', info.deflected ? 22 : 24, -56);
      }
    }

    _onTribDeflect(info) {
      const p = this.player;
      const skills = XX.getUnlockedSkills(p.realmIndex, p.subLevel);
      this.audio.play('shieldDeflect');
      this.hitstop = Math.max(this.hitstop, 0.06);
      this.lighting.punchZoom(1.055);
      this._addWave(p.x, p.y - 18, 320, 0.45, 0.042, 0.65);
      if (skills.shieldDeflect) {
        p.mp = Math.min(p.maxMp, p.mp + PB.SHIELD_DEFLECT_MP);
        const blast = Math.round(p.atk * 1.5);
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          if (dist(p.x, p.y, this.enemies[i].x, this.enemies[i].y) <= PB.SHIELD_DEFLECT_RADIUS) {
            this._damageEnemy(this.enemies[i], blast, true, '#78fff2');
          }
        }
        this._addFloat(p.x, p.y - 115, `反震波 +${PB.SHIELD_DEFLECT_MP}灵`, '#78fff2', 20, -52);
      }
    }

    _onTribSpawnDemon(info) {
      this._spawnEnemy(info.type, info.x, info.y, 'trib_demon_' + this.nextEntityId);
      this.toast(`心魔「${XX.ENEMY_TYPES[info.type].name}」来袭！速斩之`, '#ff88bb');
    }

    _onTribAscendStart(info) {
      this.ascendPillarTimer = info.config.ascendDuration || 3.0;
      this.ascendPillarColor = info.config.waves === 0 ? '#ffe68e' : '#ffd86b';
      this.audio.play('breakthroughMajor');
      this.lighting.punchZoom(1.09);
      this.hitstop = Math.max(this.hitstop, 0.11);
      this._addWave(this.player.x, this.player.y - 24, 540, 0.78, 0.06, 0.85);
    }

    _onTribAscendSuccess(info) {
      const p = this.player;
      const toRealm = info.config.toRealm;
      p.realmIndex = toRealm;
      p.subLevel = 1;
      p.xp = 0;
      this.lighting.overrideMode = null;
      this.audio.setMode('peaceful');

      // Remove lingering tribulation demons
      this.enemies = this.enemies.filter((e) => !e.isDemon);

      // Grant & auto-equip realm appearance upgrade
      if (toRealm === 1) {
        this._grantEquipWithToast('robe_qi', this.equipment.equipped.robe === 'robe_mortal');
        this._grantEquipWithToast('wpn_iron', this.equipment.equipped.weapon === 'wpn_wood');
        this.toast('恭喜踏入【炼气期】！灵剑三连斩已解锁', '#7effea');
      } else if (toRealm === 2) {
        this._grantEquipWithToast('robe_foundation', ['robe_mortal', 'robe_qi'].includes(this.equipment.equipped.robe));
        this.toast('恭喜结成【筑基期】！解锁青霜剑气 [K] 与青云接引阵', '#80f4ff');
      } else if (toRealm === 3) {
        this._grantEquipWithToast('robe_goldcore', ['robe_mortal', 'robe_qi', 'robe_foundation'].includes(this.equipment.equipped.robe));
        this.toast('大道可期！证得【金丹期】！解锁金莲万剑阵 [L]', '#ffe47a');
      }

      this.recomputeStats(false);
      p.hp = p.maxHp;
      p.mp = p.maxMp;
      this.progress.tribulationWins += 1;
      this._saveNow(true);
    }

    _onTribFail(info) {
      this.lighting.overrideMode = null;
      this.audio.setMode('peaceful');
      this.audio.play('thunderFail');
      this.enemies = this.enemies.filter((e) => !e.isDemon);
      this.progress.tribulationFails += 1;
      this.toast(`渡劫失利（-${info.xpLost} 修为），已返回灵泉重调气息`, '#ff9478');
      this._saveNow(true);
    }

    _damageEnemy(e, dmg, isCrit, sparkColor) {
      e.hp -= dmg;
      e.hitFlash = 0.14;
      this._addFloat(e.x, e.y - e.drawH * 0.72, isCrit ? `${dmg}!` : String(dmg), isCrit ? '#ffe468' : '#fff7e0', isCrit ? 24 : 18, isCrit ? -68 : -52);
      this._spawnSparks(e.x, e.y - e.drawH * 0.42, isCrit ? 12 : 6, sparkColor || '#ffe280');

      if (e.hp <= 0) {
        this._killEnemy(e);
      }
    }

    _killEnemy(e) {
      const idx = this.enemies.indexOf(e);
      if (idx >= 0) this.enemies.splice(idx, 1);
      this.audio.play('enemyDie');
      this.progress.kills += 1;
      this._addXp(e.xp);
      this.player.spiritStones += e.stones;
      this._addFloat(e.x, e.y - e.drawH * 0.9, `+${e.xp}修为 +${e.stones}石`, '#8ef7ff', 16, -42);

      // Shatter dissolve dust + ascending spirit soul
      const pCount = e.isBoss ? 68 : 34;
      for (let i = 0; i < pCount; i++) {
        this.particles.push({
          x: e.x + (Math.random() - 0.5) * e.radius * 1.8,
          y: e.y - Math.random() * e.drawH * 0.85,
          vx: (Math.random() - 0.5) * (e.isBoss ? 150 : 80),
          vy: -(55 + Math.random() * (e.isBoss ? 155 : 95)),
          size: e.isBoss ? 3 + Math.random() * 4.5 : 2 + Math.random() * 3.2,
          color: e.isBoss ? '#ffe280' : e.isDemon ? '#cc88ff' : '#8afff0',
          life: 0.7 + Math.random() * 0.7,
          maxLife: 1.4,
          emissive: true,
        });
      }
      this.souls.push({
        key: e.prefix + '_idle',
        x: e.x,
        y: e.y,
        drawH: e.drawH,
        flip: e.facing < 0,
        life: 0.9,
        maxLife: 0.9,
      });

      // Drops
      for (let i = 0; i < e.guaranteedDrops.length; i++) {
        const d = e.guaranteedDrops[i];
        if (d.kind === 'material') {
          this.inventory.materials[d.id] = (this.inventory.materials[d.id] || 0) + (d.count || 1);
          this.toast(`获得核心灵材「${XX.MATERIAL_NAMES[d.id]}」×${d.count || 1}`, '#ffe47a');
        } else if (d.kind === 'equip') {
          this._grantEquipWithToast(d.id, false);
        }
      }
      for (let i = 0; i < e.drops.length; i++) {
        const d = e.drops[i];
        if (Math.random() < d.chance) {
          if (d.kind === 'herb') {
            this.inventory.herbs[d.id] = (this.inventory.herbs[d.id] || 0) + 1;
            this._addFloat(e.x, e.y - 38, `+1 ${XX.HERB_NAMES[d.id]}`, '#88ffb8', 15, -34);
          } else if (d.kind === 'equip') {
            this._grantEquipWithToast(d.id, false);
          }
        }
      }

      if (e.isBoss) {
        if (!this.progress.defeatedBosses.includes(e.type)) {
          this.progress.defeatedBosses.push(e.type);
        }
        this.hitstop = Math.max(this.hitstop, 0.11);
        this.lighting.punchZoom(1.09);
        this.lighting.addShake(15);
        this._addWave(e.x, e.y - 40, 540, 0.78, 0.06, 0.85);
        this.toast(`斩杀「${e.name}」！原位已立试炼战碑`, '#ffe47a');
        this._saveNow(true);
      } else if (!e.isDemon) {
        this.respawnQueue.push({
          type: e.type,
          spawnId: e.spawnId,
          x: e.homeX,
          y: e.homeY,
          timer: e.respawnCd || 28,
        });
      }
    }

    _spawnSparks(x, y, count, color) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 90 + Math.random() * 220;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 2.2 + Math.random() * 3.0,
          color: color || '#ffe280',
          life: 0.25 + Math.random() * 0.25,
          maxLife: 0.5,
          emissive: true,
        });
      }
    }

    _damagePlayer(rawDmg, heavy, srcX, srcY) {
      const p = this.player;
      if (p.invulnTimer > 0 || this.defeatTimer > 0 || this.ascensionCutscene > 0) return;
      p.meditating = false;

      let dmg = rawDmg;
      const dr = (this.bonuses && this.bonuses.drPct) || 0;
      dmg = Math.round(dmg * (1 - dr));

      if (p.shieldTimer > 0) {
        dmg = Math.max(1, Math.round(dmg * PB.SHIELD_DMG_MULT));
        const skills = XX.getUnlockedSkills(p.realmIndex, p.subLevel);
        if (heavy && skills.shieldDeflect) {
          this.audio.play('shieldDeflect');
          this.hitstop = Math.max(this.hitstop, 0.06);
          this.lighting.punchZoom(1.055);
          p.mp = Math.min(p.maxMp, p.mp + PB.SHIELD_DEFLECT_MP);
          this._addWave(p.x, p.y - 20, 300, 0.44, 0.04, 0.6);
          this._addFloat(p.x, p.y - 102, `格挡反震 +${PB.SHIELD_DEFLECT_MP}灵`, '#78fff2', 19, -50);
          const blast = Math.round(p.atk * 1.5);
          for (let i = this.enemies.length - 1; i >= 0; i--) {
            if (dist(p.x, p.y, this.enemies[i].x, this.enemies[i].y) <= PB.SHIELD_DEFLECT_RADIUS) {
              this._damageEnemy(this.enemies[i], blast, true, '#78fff2');
            }
          }
        }
      }

      p.hp = Math.max(0, p.hp - dmg);
      p.hitFlash = 0.18;
      this.lighting.addShake(heavy ? 10 : 5);
      this._addFloat(p.x, p.y - 84, `-${dmg}`, p.shieldTimer > 0 ? '#9be8ff' : '#ff6872', heavy ? 24 : 19, -52);

      if (p.hp <= 0 && !this.tribulation.isActive()) {
        // Normal defeat rule (DESIGN.md 5.3): 2s respawn, -10% sub-level XP, full revive at spring, reset surviving Boss!
        this.defeatTimer = 2.0;
        const loss = Math.round(p.xp * 0.1);
        p.xp = Math.max(0, p.xp - loss);
        this.audio.play('thunderFail');
        this.toast(`灵体溃散 · 重塑肉身（-${loss} 修为）`, '#ff9478');
      }
      if (srcX != null && srcY != null) {
        const pushAng = Math.atan2(p.y - srcY, p.x - srcX);
        const nx = p.x + Math.cos(pushAng) * 18;
        const ny = p.y + Math.sin(pushAng) * 14;
        if (this.map.isWalkable(nx, ny, 16)) { p.x = nx; p.y = ny; }
      }
    }

    // --- Input Event Handlers ---
    handleCanvasClick(worldX, worldY, button) {
      this.mouseWorldX = worldX;
      this.mouseWorldY = worldY;
      if (this.state !== STATES.PLAYING || this.defeatTimer > 0) return;
      this.audio.unlock();
      if (button === 2) {
        this.triggerQiWave();
        return;
      }
      const sx = worldX - this.camX;
      const sy = worldY - this.camY;
      if (
        button === 0 &&
        !this.tribulation.isActive() &&
        XX.canBreakthroughMajor(this.player.realmIndex, this.player.subLevel, this.player.xp) &&
        sx >= CANVAS_W * 0.5 - 125 &&
        sx <= CANVAS_W * 0.5 + 125 &&
        sy >= 16 &&
        sy <= 60
      ) {
        this.triggerTribulation();
        return;
      }
      // Check if clicking an enemy
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (dist(worldX, worldY, e.x, e.y - e.drawH * 0.35) <= Math.max(44, e.radius + 22)) {
          this.targetEnemyId = e.id;
          if (dist(this.player.x, this.player.y, e.x, e.y) <= 125 + e.radius) {
            this.triggerAttack(e);
          } else {
            this.movePath = XX.findPath(this.map, this.player.x, this.player.y, e.x, e.y);
          }
          return;
        }
      }
      this.targetEnemyId = null;
      this.player.meditating = false;
      this.movePath = XX.findPath(this.map, this.player.x, this.player.y, worldX, worldY);
    }

    // --- Main Fixed-Timestep Loop ---
    _startLoop() {
      this._lastNow = performance.now();
      const loop = (now) => {
        const rawDt = (now - this._lastNow) / 1000;
        this._lastNow = now;
        const dt = Math.min(XX.MAX_FRAME_DT || 0.1, Math.max(0, rawDt));

        this._fpsAcc += rawDt;
        this._fpsFrames += 1;
        if (this._fpsAcc >= 0.5) {
          this.fps = Math.round(this._fpsFrames / this._fpsAcc);
          this._fpsAcc = 0;
          this._fpsFrames = 0;
        }

        this.update(dt);
        this.render();

        if (now - this._lastUiEmit > 160) {
          this._lastUiEmit = now;
        }
        this._rafId = requestAnimationFrame(loop);
      };
      this._rafId = requestAnimationFrame(loop);
    }

    update(dt) {
      this.elapsed += dt;
      this.lighting.update(dt, this.map);
      this.chroma = Math.max(0, this.chroma - dt * 2.1);

      // Update WebGL2 shockwave expansion
      for (let i = this.waves.length - 1; i >= 0; i--) {
        const w = this.waves[i];
        w.age += dt;
        const t = w.age / w.duration;
        if (t >= 1) {
          this.waves.splice(i, 1);
          continue;
        }
        w.radius = 0.02 + w.maxRadius * (1 - Math.pow(1 - t, 2.2));
        w.strength = w.peakStrength * (1 - t);
      }

      if (this.state !== STATES.PLAYING) return;

      // Hitstop freezes entities while shake, waves, and chroma keep breathing!
      if (this.hitstop > 0) {
        this.hitstop = Math.max(0, this.hitstop - dt);
        return;
      }

      this.time += dt;
      this.progress.playSeconds += dt;
      this._autosaveTimer += dt;
      if (this._autosaveTimer >= 30) {
        this._autosaveTimer = 0;
        this._saveNow(true);
      }

      if (this.portalWarpTimer > 0) this.portalWarpTimer = Math.max(0, this.portalWarpTimer - dt);
      if (this.ascendPillarTimer > 0) this.ascendPillarTimer = Math.max(0, this.ascendPillarTimer - dt);

      if (this.ascensionCutscene > 0) {
        this.ascensionCutscene -= dt;
        if (this.ascensionCutscene <= 0) {
          this.progress.ascendedPhase1 = true;
          this._saveNow(true);
          this.setState(STATES.ASCENSION_END);
          this.onAscensionEnd();
        }
        return;
      }

      if (this.defeatTimer > 0) {
        this.defeatTimer -= dt;
        if (this.defeatTimer <= 0) {
          const sp = this.map.spiritSpring;
          this.player.x = sp.x;
          this.player.y = sp.y;
          this.player.hp = this.player.maxHp;
          this.player.mp = this.player.maxMp;
          this.movePath = [];
          // Reset surviving Boss HP & position
          for (let i = 0; i < this.enemies.length; i++) {
            if (this.enemies[i].isBoss) {
              this.enemies[i].hp = this.enemies[i].maxHp;
              this.enemies[i].x = this.enemies[i].homeX;
              this.enemies[i].y = this.enemies[i].homeY;
              this.enemies[i].state = 'idle';
              this.enemies[i].windupTimer = 0;
            }
          }
          this.toast('重塑肉身完毕，已返回灵泉', '#7effea');
        }
        return;
      }

      this._updatePlayer(dt);
      this._updateHerbs(dt);
      this._updateRespawns(dt);
      this._updateEnemies(dt);
      this._updateProjectiles(dt);
      this._updateLotus(dt);
      this._updateEffects(dt);

      // Update Tribulation controller
      const livingDemons = this.enemies.filter((e) => e.isDemon).length;
      this.tribulation.update(dt, this.player, this.map, {
        livingDemons,
        lightningResistPct: (this.bonuses && this.bonuses.lightningResistPct) || 0,
        demonAmpReduction: (this.bonuses && this.bonuses.demonAmpReduction) || 0,
      });

      // BGM mode switch
      if (this.tribulation.isActive() && this.tribulation.config && this.tribulation.config.waves > 0) {
        this.audio.setMode('tribulation');
      } else if (this.enemies.some((e) => e.state === 'chase' || e.state === 'windup' || (e.isBoss && dist(e.x, e.y, this.player.x, this.player.y) < 360))) {
        this.audio.setMode('combat');
      } else {
        this.audio.setMode('peaceful');
      }

      // Smooth camera follow
      const targetCamX = clamp(this.player.x - CANVAS_W * 0.5, 0, this.map.width - CANVAS_W);
      const targetCamY = clamp(this.player.y - CANVAS_H * 0.5, 0, this.map.height - CANVAS_H);
      const camLerp = 1 - Math.exp(-8.5 * dt);
      this.camX += (targetCamX - this.camX) * camLerp;
      this.camY += (targetCamY - this.camY) * camLerp;
    }

    _updatePlayer(dt) {
      const p = this.player;
      p.attackCd = Math.max(0, p.attackCd - dt);
      p.comboTimer = Math.max(0, p.comboTimer - dt);
      p.qiCd = Math.max(0, p.qiCd - dt);
      p.shieldCd = Math.max(0, p.shieldCd - dt);
      p.shieldTimer = Math.max(0, p.shieldTimer - dt);
      p.lotusCd = Math.max(0, p.lotusCd - dt);
      p.dashCd = Math.max(0, p.dashCd - dt);
      p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      p.pillHealCd = Math.max(0, p.pillHealCd - dt);
      p.pillQiCd = Math.max(0, p.pillQiCd - dt);
      p.attackAnim = Math.max(0, p.attackAnim - dt);
      p.hitFlash = Math.max(0, p.hitFlash - dt);

      // Natural MP & gentle HP regen
      p.mp = Math.min(p.maxMp, p.mp + (p.mpRegen || 6) * dt);
      if (!this.tribulation.isActive() && p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + (p.hpRegen || 2) * dt);
      }

      // Meditation regen & controlled passive XP
      if (p.meditating) {
        const sp = this.map.spiritSpring;
        p.hp = Math.min(p.maxHp, p.hp + p.maxHp * PB.MEDITATE_HEAL_PCT * dt);
        p.mp = Math.min(p.maxMp, p.mp + p.maxMp * PB.MEDITATE_HEAL_PCT * dt);
        const xpRate = p.realmIndex === 0 ? sp.mortalXpPerSec : sp.xpPerSec;
        this._addXp(xpRate * dt);
        if (Math.random() < dt * 10) {
          this.particles.push({
            x: p.x + (Math.random() - 0.5) * 44,
            y: p.y - 4,
            vx: 0,
            vy: -(48 + Math.random() * 28),
            size: 2.5,
            color: p.realmIndex >= 3 ? '#ffe280' : '#78fff2',
            life: 0.7,
            maxLife: 0.7,
            emissive: true,
          });
        }
      }

      // Movement
      let ix = (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) - (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);
      let iy = (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0) - (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0);

      if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        const nx = p.x + p.dashDirX * PB.DASH_SPEED * dt;
        const ny = p.y + p.dashDirY * PB.DASH_SPEED * dt;
        if (this.map.isWalkable(nx, p.y, 16)) p.x = nx;
        if (this.map.isWalkable(p.x, ny, 16)) p.y = ny;
        this.afterimages.push({
          key: this._getHeroSpriteKey(),
          x: p.x,
          y: p.y,
          flip: p.facing < 0,
          life: 0.24,
          maxLife: 0.24,
          color: p.realmIndex >= 3 ? '#ffe280' : '#72f2de',
        });
        p.moving = true;
        return;
      }

      let mx = 0;
      let my = 0;
      if (ix !== 0 || iy !== 0) {
        this.movePath = [];
        this.targetEnemyId = null;
        p.meditating = false;
        const l = Math.hypot(ix, iy);
        mx = ix / l;
        my = iy / l;
      } else if (this.movePath.length > 0) {
        const next = this.movePath[0];
        const dx = next.x - p.x;
        const dy = next.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < 16) {
          this.movePath.shift();
        } else {
          mx = dx / d;
          my = dy / d;
        }
        if (this.targetEnemyId) {
          const te = this.enemies.find((e) => e.id === this.targetEnemyId);
          if (!te) {
            this.targetEnemyId = null;
            this.movePath = [];
          } else if (dist(p.x, p.y, te.x, te.y) <= 105 + te.radius) {
            this.movePath = [];
            this.triggerAttack(te);
          }
        }
      }

      p.moving = Math.hypot(mx, my) > 0.05;
      if (p.moving) {
        p.walkCycle += dt * 9.0;
        if (Math.abs(mx) > 0.1) p.facing = mx > 0 ? 1 : -1;
        p.facingBack = my < -0.35;
        const nx = p.x + mx * PB.SPEED * dt;
        const ny = p.y + my * PB.SPEED * dt;
        if (this.map.isWalkable(nx, p.y, 16)) p.x = nx;
        if (this.map.isWalkable(p.x, ny, 16)) p.y = ny;
      }

      // Continuous aura motes for high-tier robes
      if (this.bonuses && this.bonuses.robe && this.bonuses.robe.auraParticles && Math.random() < dt * 7) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 40,
          y: p.y - 12 - Math.random() * 52,
          vx: (Math.random() - 0.5) * 18,
          vy: -(24 + Math.random() * 28),
          size: 2.0 + Math.random() * 1.8,
          color: this.bonuses.robe.auraParticles,
          life: 0.75,
          maxLife: 0.75,
          emissive: true,
        });
      }
    }

    _updateHerbs(dt) {
      for (let i = 0; i < this.herbs.length; i++) {
        const h = this.herbs[i];
        h.bobPhase += dt * 2.5;
        if (!h.ready) {
          h.regrowTimer -= dt;
          if (h.regrowTimer <= 0) {
            h.ready = true;
            h.regrowTimer = 0;
          }
        }
      }
    }

    _updateRespawns(dt) {
      if (this.tribulation.isActive()) return;
      for (let i = this.respawnQueue.length - 1; i >= 0; i--) {
        const r = this.respawnQueue[i];
        r.timer -= dt;
        if (r.timer <= 0) {
          this.respawnQueue.splice(i, 1);
          this._spawnEnemy(r.type, r.x, r.y, r.spawnId);
        }
      }
    }

    _updateEnemies(dt) {
      const p = this.player;
      const inTrib = this.tribulation.isActive() && this.tribulation.config && this.tribulation.config.waves > 0;

      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        e.hitFlash = Math.max(0, e.hitFlash - dt);
        e.attackCd = Math.max(0, e.attackCd - dt);

        // Pause ordinary mob aggro during active tribulation (only demons act!)
        if (inTrib && !e.isDemon) {
          e.state = 'idle';
          e.windupTimer = 0;
          continue;
        }

        const d = dist(e.x, e.y, p.x, p.y);
        if (e.isBoss && d < 390 && !e.roared) {
          e.roared = true;
          this.audio.play('bossRoar');
          this.toast(`⚠ 强敌「${e.name}」苏醒`, '#ff7b72');
        }

        if (e.state === 'windup') {
          e.windupTimer -= dt;
          if (e.hasSlam) {
            const frac = 1 - Math.max(0, e.windupTimer / e.windup);
            e.slamJump = Math.sin(frac * Math.PI) * 52;
          }
          if (e.windupTimer <= 0) {
            e.slamJump = 0;
            e.state = 'idle';
            e.attackCd = e.attackCdMax;
            if (d <= e.attackRange + p.radius + 18) {
              this._damagePlayer(e.atk, e.isBoss, e.x, e.y);
            }
            if (e.isBoss) {
              this.lighting.addShake(9);
              this.hitstop = Math.max(this.hitstop, 0.055);
              this._addWave(e.x, e.y, 260, 0.45, 0.04, 0.55);
              this.decals.push({ key: 'vfx_boss_crater', x: e.x, y: e.y, size: 120, life: 4.5, maxLife: 4.5, alpha: 0.65 });
            }
          }
          continue;
        }

        if (d <= e.attackRange && e.attackCd <= 0) {
          e.state = 'windup';
          e.windupTimer = e.windup;
          e.facing = p.x >= e.x ? 1 : -1;
          continue;
        }

        if (d <= e.aggroRange || e.isDemon) {
          e.state = 'chase';
          const ang = Math.atan2(p.y - e.y, p.x - e.x);
          e.facing = Math.cos(ang) >= 0 ? 1 : -1;
          if (d > e.attackRange * 0.72) {
            const nx = e.x + Math.cos(ang) * e.speed * dt;
            const ny = e.y + Math.sin(ang) * e.speed * dt;
            if (this.map.isWalkable(nx, e.y, 16)) e.x = nx;
            if (this.map.isWalkable(e.x, ny, 16)) e.y = ny;
            e.walkCycle += dt * 7.2;
          }
        } else {
          // Return gently near home
          const hd = dist(e.x, e.y, e.homeX, e.homeY);
          if (hd > 32) {
            const ang = Math.atan2(e.homeY - e.y, e.homeX - e.x);
            e.facing = Math.cos(ang) >= 0 ? 1 : -1;
            e.x += Math.cos(ang) * e.speed * 0.55 * dt;
            e.y += Math.sin(ang) * e.speed * 0.55 * dt;
            e.walkCycle += dt * 5;
          } else {
            e.state = 'idle';
          }
        }
      }
    }

    _updateProjectiles(dt) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.life -= dt;
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        pr.trail.push({ x: pr.x, y: pr.y });
        if (pr.trail.length > 10) pr.trail.shift();

        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (pr.hitIds.has(e.id)) continue;
          if (dist(pr.x, pr.y, e.x, e.y - e.drawH * 0.35) <= e.radius + 32) {
            pr.hitIds.add(e.id);
            this._damageEnemy(e, pr.dmg, true, pr.sparkCol);
          }
        }
        if (pr.life <= 0) this.projectiles.splice(i, 1);
      }
    }

    _updateLotus(dt) {
      const lt = this.lotus;
      if (!lt) return;
      lt.age += dt;
      const lotusMult = 1 + ((this.bonuses && this.bonuses.lotusDmgPct) || 0);

      // Orbiting 8 flying swords (Phase 2: 0.45 - 1.55s; visible spinning throughout)
      for (let i = 0; i < lt.swords.length; i++) {
        const s = lt.swords[i];
        s.ang += dt * (lt.age < 0.45 ? 4.2 : 6.4);
        const rad = lt.age < 0.45 ? 50 + (lt.age / 0.45) * 95 : lt.age < 1.55 ? 145 : 145 + (lt.age - 1.55) * 280;
        const sx = lt.x + Math.cos(s.ang) * rad;
        const sy = lt.y + Math.sin(s.ang) * rad * 0.56 - 24;
        s.x = sx;
        s.y = sy;
        s.trail.push({ x: sx, y: sy });
        if (s.trail.length > 8) s.trail.shift();
      }

      if (lt.age >= 0.45 && lt.age < 1.55) {
        lt.tickTimer -= dt;
        if (lt.tickTimer <= 0) {
          lt.tickTimer = 0.24;
          const tickDmg = Math.round(this.player.atk * 1.15 * lotusMult);
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const e = this.enemies[j];
            if (dist(lt.x, lt.y, e.x, e.y) <= 210) {
              this._damageEnemy(e, tickDmg, false, '#ffe280');
            }
          }
        }
      }

      if (lt.age >= 1.55 && !lt.detonated) {
        lt.detonated = true;
        this.audio.play('lotusBurst');
        this.lighting.punchZoom(1.075);
        this.lighting.addShake(11);
        this.hitstop = Math.max(this.hitstop, 0.065);
        this._addWave(lt.x, lt.y, 420, 0.6, 0.046, 0.7);
        this.decals.push({ key: 'vfx_lotus_array', x: lt.x, y: lt.y, size: 280, life: 2.2, maxLife: 2.2, alpha: 0.46, golden: true });
        const boomDmg = Math.round(this.player.atk * 3.4 * lotusMult);
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (dist(lt.x, lt.y, e.x, e.y) <= 240) {
            this._damageEnemy(e, boomDmg, true, '#ffe68e');
          }
        }
      }

      if (lt.age >= lt.duration) this.lotus = null;
    }

    _updateEffects(dt) {
      for (let i = this.slashes.length - 1; i >= 0; i--) {
        this.slashes[i].life -= dt;
        if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
      }
      for (let i = this.ribbons.length - 1; i >= 0; i--) {
        this.ribbons[i].life -= dt;
        if (this.ribbons[i].life <= 0) this.ribbons.splice(i, 1);
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.exp(-3 * dt);
        if (pt.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].life -= dt;
        if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
      }
      for (let i = this.souls.length - 1; i >= 0; i--) {
        this.souls[i].life -= dt;
        this.souls[i].y -= 36 * dt;
        if (this.souls[i].life <= 0) this.souls.splice(i, 1);
      }
      for (let i = this.decals.length - 1; i >= 0; i--) {
        this.decals[i].life -= dt;
        if (this.decals[i].life <= 0) this.decals.splice(i, 1);
      }
      for (let i = this.floats.length - 1; i >= 0; i--) {
        const f = this.floats[i];
        f.life -= dt;
        f.y += f.vy * dt;
        f.vy *= Math.exp(-2.2 * dt);
        if (f.life <= 0) this.floats.splice(i, 1);
      }
    }

    _getHeroTier() {
      const robe = this.bonuses && this.bonuses.robe;
      if (robe && robe.spriteTier != null) return robe.spriteTier;
      return XX.getRealm(this.player.realmIndex).heroTier;
    }

    _getHeroSpriteKey() {
      const t = this._getHeroTier();
      const p = this.player;
      if (p.attackAnim > 0) return `hero_t${t}_${p.comboStep % 2 === 0 ? 'slash_1' : 'slash_0'}`;
      if (p.moving) return `hero_t${t}_run_${Math.floor(p.walkCycle) % 2}`;
      return `hero_t${t}_${p.facingBack ? 'idle_ne' : 'idle_se'}`;
    }

    _collectLights() {
      const lights = [];
      if (!this.map) return lights;
      for (let i = 0; i < this.map.lights.length; i++) {
        const lt = this.map.lights[i];
        const flick = 1 + Math.sin(this.elapsed * 7.2 + i * 2.1) * lt.flicker;
        lights.push({ ...lt, r: lt.r * flick });
      }
      // Player aura soft light
      if (this.player.realmIndex >= 1) {
        lights.push({
          x: this.player.x,
          y: this.player.y - 36,
          r: this.player.realmIndex >= 3 ? 175 : 130,
          color: this.player.realmIndex >= 3 ? '#ffd868' : '#64f2de',
          intensity: 0.45,
          core: false,
        });
      }
      if (this.lotus) {
        lights.push({ x: this.lotus.x, y: this.lotus.y, r: 240, color: '#ffdd68', intensity: 0.36, core: false });
      }
      return lights;
    }

    // --- Four-Canvas Render Pipeline ---
    render() {
      const sctx = this.sceneCtx;
      const ectx = this.emissiveCtx;
      const camX = this.camX;
      const camY = this.camY;
      const zoom = this.lighting.camZoom;
      const sxOff = this.lighting.shakeX;
      const syOff = this.lighting.shakeY;

      // Clear canvases
      sctx.save();
      sctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      sctx.fillStyle = '#0c0f16';
      sctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      ectx.setTransform(1, 0, 0, 1, 0, 0);
      ectx.clearRect(0, 0, CANVAS_W, CANVAS_H);

      // Apply camera punch zoom + micro-shake identically to scene & emissive
      const applyCam = (ctx) => {
        ctx.translate(CANVAS_W * 0.5 + sxOff, CANVAS_H * 0.5 + syOff);
        ctx.scale(zoom, zoom);
        ctx.translate(-CANVAS_W * 0.5, -CANVAS_H * 0.5);
      };
      sctx.save();
      applyCam(sctx);
      ectx.save();
      applyCam(ectx);

      // 1. Background 2048x1152 painted map
      const bg = this.map && this.art.get(this.map.bgKey);
      if (bg && bg.img) {
        sctx.drawImage(bg.img, -camX, -camY, this.map.width, this.map.height);
      }

      // 2. Ground decals (craters, lotus scorched rune)
      this._drawGroundDecals(sctx, ectx, camX, camY);

      // 3. Static landmark floor runes (Spring glow, Portal rune, Boss Trial Stele, Void Stele)
      this._drawLandmarksGround(sctx, ectx, camX, camY);

      // 4. Compact flame cores into emissiveCanvas (NEVER large radius ambient sprites!)
      if (this.map) {
        for (let i = 0; i < this.map.lights.length; i++) {
          const lt = this.map.lights[i];
          if (!lt.core) continue;
          const fx = lt.x - camX;
          const fy = lt.y - camY;
          const cr = 12 + Math.sin(this.elapsed * 9.5 + i * 1.7) * 3;
          const g = ectx.createRadialGradient(fx, fy, 1, fx, fy, cr);
          g.addColorStop(0, '#fff2c4');
          g.addColorStop(0.45, lt.color);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ectx.fillStyle = g;
          ectx.beginPath();
          ectx.arc(fx, fy, cr, 0, Math.PI * 2);
          ectx.fill();
        }
      }

      // 5. Animated creek shimmer & rising embers
      this.lighting.drawAmbientBehindOrEmbers(sctx, ectx, camX, camY, this.map);

      // 6. Tribulation arena ring & ground warning circles
      this._drawTribulationGround(sctx, ectx, camX, camY);

      // 7. Player afterimages
      for (let i = 0; i < this.afterimages.length; i++) {
        const ai = this.afterimages[i];
        const a = Math.max(0, ai.life / ai.maxLife) * 0.48;
        this.art.drawSprite(sctx, ai.key, ai.x - camX, ai.y - camY, PB.DRAW_H, {
          flip: ai.flip,
          alpha: a,
          rimKey: this.player.realmIndex >= 3 ? 'goldRim' : 'cyanRim',
          rimAlpha: 0.9,
        });
      }

      // 8. Ascending souls
      for (let i = 0; i < this.souls.length; i++) {
        const s = this.souls[i];
        const a = Math.max(0, s.life / s.maxLife) * 0.55;
        this.art.drawSprite(sctx, s.key, s.x - camX, s.y - camY, s.drawH, {
          flip: s.flip,
          alpha: a,
          rimKey: 'cyanRim',
          rimAlpha: 0.85,
        });
      }

      // 9. Lotus array floor rings
      this._drawLotusFloor(sctx, ectx, camX, camY);

      // 10. Y-Sorted Entities (Herbs, NPC, Enemies, Player + gear, Foreground Props)
      const list = [];
      for (let i = 0; i < this.herbs.length; i++) list.push({ y: this.herbs[i].y, kind: 'herb', obj: this.herbs[i] });
      if (this.map && this.map.npc) list.push({ y: this.map.npc.y, kind: 'npc', obj: this.map.npc });
      for (let i = 0; i < this.enemies.length; i++) list.push({ y: this.enemies[i].y, kind: 'enemy', obj: this.enemies[i] });
      list.push({ y: this.player.y, kind: 'player', obj: this.player });
      if (this.map && this.map.props) {
        for (let i = 0; i < this.map.props.length; i++) list.push({ y: this.map.props[i].y, kind: 'prop', obj: this.map.props[i] });
      }
      list.sort((a, b) => a.y - b.y);

      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        if (it.kind === 'herb') this._drawHerb(sctx, ectx, it.obj, camX, camY);
        else if (it.kind === 'npc') this._drawNpc(sctx, it.obj, camX, camY);
        else if (it.kind === 'enemy') this._drawEnemy(sctx, ectx, it.obj, camX, camY);
        else if (it.kind === 'player') this._drawPlayer(sctx, ectx, camX, camY);
        else if (it.kind === 'prop') this._drawProp(sctx, it.obj, camX, camY);
      }

      // 11. Combat VFX (Ribbons, Slashes, Qi Waves, Lotus 8-swords, Sparks, Lightning bolts, Ascend Pillar)
      this._drawRibbonsAndSlashes(sctx, ectx, camX, camY);
      this._drawProjectiles(sctx, ectx, camX, camY);
      this._drawLotusSwords(sctx, ectx, camX, camY);
      this._drawParticles(sctx, ectx, camX, camY);
      this._drawTribulationBolts(sctx, ectx, camX, camY);
      this._drawAscendPillar(sctx, ectx, camX, camY);

      // 12. 320x180 lightmap + mist + god rays + petals/fireflies (sceneCanvas ONLY)
      this.lighting.drawAtmosphere(sctx, this.map, camX, camY, this._collectLights());

      sctx.restore();
      ectx.restore();
      sctx.restore();

      // 13. Composite via WebGL2 (Plan B) or 2D fallback (Plan A)
      if (this.gfxMode === 'webgl2' && this.webglPost && this.webglPost.available) {
        const cfg = this.lighting.getConfig();
        const heatPts = (this.map && this.map.heatPoints || []).map((hp) => ({
          x: (hp.x - camX) / CANVAS_W,
          y: 1.0 - (hp.y - camY) / CANVAS_H,
          radius: hp.radius || 0.14,
          strength: 1.0,
        }));
        const waterZones = (this.map && this.map.waterZones || []).map((wz) => ({
          x0: (wz.x - camX) / CANVAS_W,
          x1: (wz.x + wz.w - camX) / CANVAS_W,
          y0: 1.0 - (wz.y + wz.h - camY) / CANVAS_H,
          y1: 1.0 - (wz.y - camY) / CANVAS_H,
        }));
        const ok = this.webglPost.render({
          sceneCanvas: this.sceneCanvas,
          emissiveCanvas: this.emissiveCanvas,
          time: this.elapsed,
          chroma: this.chroma,
          flash: this.lighting.getFlashValue(),
          flashColor: this.lighting.flashColor,
          shadowGrade: cfg.shadowGrade,
          highGrade: cfg.highGrade,
          heatPoints: heatPts,
          waterZones,
          waves: this.waves,
        });
        if (!ok) {
          this._applyGfxMode();
          this._compositePlanAFallback();
        }
      } else {
        this._compositePlanAFallback();
      }

      // 14. Sharp HUD layer (never post-processed!)
      this._renderHUD();
    }

    _compositePlanAFallback() {
      const bctx = this.bloom2dCtx;
      bctx.clearRect(0, 0, 320, 180);
      bctx.drawImage(this.emissiveCanvas, 0, 0, 320, 180);

      const sctx = this.sceneCtx;
      sctx.save();
      sctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      sctx.globalCompositeOperation = 'lighter';
      sctx.globalAlpha = 0.52;
      sctx.drawImage(this.bloom2dCanvas, 0, 0, CANVAS_W, CANVAS_H);
      sctx.globalAlpha = 0.25;
      sctx.drawImage(this.emissiveCanvas, 0, 0, CANVAS_W, CANVAS_H);
      const fv = this.lighting.getFlashValue();
      if (fv > 0.01) {
        sctx.fillStyle = `rgba(220, 238, 255, ${fv * 0.35})`;
        sctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }
      sctx.restore();
    }

    _drawSoftShadow(ctx, x, y, rx, ry, alpha) {
      const g = ctx.createRadialGradient(x, y, rx * 0.1, x, y, rx);
      g.addColorStop(0, `rgba(6, 10, 18, ${alpha})`);
      g.addColorStop(1, 'rgba(6, 10, 18, 0)');
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, ry / Math.max(1, rx));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawGroundDecals(sctx, ectx, camX, camY) {
      for (let i = 0; i < this.decals.length; i++) {
        const d = this.decals[i];
        const a = Math.max(0, d.life / d.maxLife) * d.alpha;
        const sx = d.x - camX;
        const sy = d.y - camY;
        const e = this.art.get(d.key);
        if (!e) continue;
        sctx.save();
        sctx.globalAlpha = a;
        sctx.translate(sx, sy);
        sctx.scale(1, 0.56);
        sctx.drawImage(e.img, -d.size * 0.5, -d.size * 0.5, d.size, d.size);
        sctx.restore();
        if (d.golden) {
          ectx.save();
          ectx.globalAlpha = a * 0.72;
          ectx.translate(sx, sy);
          ectx.scale(1, 0.56);
          ectx.drawImage(e.img, -d.size * 0.5, -d.size * 0.5, d.size, d.size);
          ectx.restore();
        }
      }
    }

    _drawLandmarksGround(sctx, ectx, camX, camY) {
      if (!this.map) return;
      // Spirit spring subtle meditation aura
      const sp = this.map.spiritSpring;
      if (sp) {
        const sx = sp.x - camX;
        const sy = sp.y - camY;
        const pulse = 0.72 + Math.sin(this.elapsed * 2.2) * 0.2;
        sctx.save();
        sctx.translate(sx, sy);
        sctx.scale(1, 0.58);
        sctx.strokeStyle = `rgba(105, 250, 236, ${0.32 * pulse})`;
        sctx.lineWidth = 3;
        sctx.setLineDash([12, 8]);
        sctx.beginPath();
        sctx.arc(0, 0, sp.r * 0.58, 0, Math.PI * 2);
        sctx.stroke();
        sctx.restore();
      }
      // Portal rune
      const pt = this.map.portal;
      const pr = this.art.get('vfx_portal_rune');
      if (pt && pr) {
        const unlocked = this.player.realmIndex >= (pt.minRealm || 0);
        const sx = pt.x - camX;
        const sy = pt.y - camY;
        sctx.save();
        sctx.translate(sx, sy);
        sctx.scale(1, 0.58);
        sctx.rotate(this.elapsed * (unlocked ? 0.55 : 0.12));
        sctx.globalAlpha = unlocked ? 0.92 : 0.35;
        sctx.drawImage(pr.img, -96, -96, 192, 192);
        sctx.restore();
        if (unlocked) {
          ectx.save();
          ectx.translate(sx, sy);
          ectx.scale(1, 0.58);
          ectx.rotate(this.elapsed * 0.55);
          ectx.globalAlpha = 0.68;
          ectx.drawImage(pr.img, -86, -86, 172, 172);
          ectx.restore();
        }
      }
      // Boss trial stele when defeated
      const bs = this.map.bossSpawn;
      if (bs && this.progress.defeatedBosses.includes(bs.type) && !this.enemies.some((e) => e.isBoss)) {
        const sx = bs.x - camX;
        const sy = bs.y - camY;
        const stele = this.art.get('prop_void_stele');
        if (stele) {
          this.art.drawSprite(sctx, 'prop_void_stele', sx, sy, 126, { alpha: 0.9 });
        }
        ectx.save();
        ectx.strokeStyle = 'rgba(255, 190, 90, 0.72)';
        ectx.lineWidth = 3;
        ectx.translate(sx, sy);
        ectx.scale(1, 0.56);
        ectx.beginPath();
        ectx.arc(0, 0, 48 + Math.sin(this.elapsed * 3) * 6, 0, Math.PI * 2);
        ectx.stroke();
        ectx.restore();
      }
      // Void stele glow
      if (this.map.voidStele) {
        const vs = this.map.voidStele;
        const ready = XX.getUnlockedSkills(this.player.realmIndex, this.player.subLevel).voidStele;
        const sx = vs.x - camX;
        const sy = vs.y - camY;
        const aura = this.art.get(ready ? 'vfx_aura_gold' : 'vfx_aura_cyan');
        if (aura) {
          ectx.save();
          ectx.translate(sx, sy);
          ectx.scale(1, 0.58);
          ectx.rotate(-this.elapsed * 0.6);
          ectx.globalAlpha = ready ? 0.85 : 0.35;
          ectx.drawImage(aura.img, -74, -74, 148, 148);
          ectx.restore();
        }
      }
    }

    _drawHerb(sctx, ectx, h, camX, camY) {
      const sx = h.x - camX;
      const sy = h.y - camY;
      const glow = this.art.get('vfx_herb_glow');
      const isRare = h.herbType === 'nether_grass' || h.herbType === 'dew_flower';
      if (h.ready) {
        const bob = Math.sin(h.bobPhase) * 3;
        if (glow) {
          sctx.save();
          sctx.drawImage(glow.img, sx - 28, sy - 42 + bob, 56, 56);
          sctx.restore();
          ectx.save();
          ectx.globalAlpha = 0.65;
          ectx.drawImage(glow.img, sx - 24, sy - 38 + bob, 48, 48);
          ectx.restore();
        }
        sctx.fillStyle = isRare ? '#c888ff' : '#72ffba';
        sctx.beginPath();
        sctx.arc(sx, sy - 14 + bob, 7, 0, Math.PI * 2);
        sctx.fill();
      } else {
        // Sprout dot while regrowing
        sctx.fillStyle = 'rgba(110, 220, 175, 0.35)';
        sctx.beginPath();
        sctx.arc(sx, sy - 4, 4, 0, Math.PI * 2);
        sctx.fill();
      }
    }

    _drawNpc(sctx, npc, camX, camY) {
      const sx = npc.x - camX;
      const sy = npc.y - camY;
      this._drawSoftShadow(sctx, sx, sy, 34, 13, 0.38);
      const bob = Math.sin(this.elapsed * 2.0) * 2;
      this.art.drawSprite(sctx, npc.spriteKey, sx, sy + bob, npc.drawH, {
        rimKey: 'cyanRim',
        rimAlpha: 0.25,
      });
      // Floating name tag
      sctx.save();
      sctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
      sctx.textAlign = 'center';
      sctx.fillStyle = '#ffe280';
      sctx.shadowColor = 'rgba(0,0,0,0.85)';
      sctx.shadowBlur = 4;
      sctx.fillText(npc.name, sx, sy - npc.drawH - 8);
      sctx.restore();
    }

    _drawEnemy(sctx, ectx, e, camX, camY) {
      const sx = e.x - camX;
      const sy = e.y - camY;
      const jump = e.slamJump || 0;
      const shScale = Math.max(0.45, 1 - jump / 110);
      this._drawSoftShadow(sctx, sx, sy, e.radius * 1.15 * shScale, e.radius * 0.42 * shScale, 0.42 * shScale);

      // Avoid snake walk_0 (635px wide); use idle / walk_1 with gentle sine sway
      let key;
      if (e.state === 'windup' && e.hasSlam) key = e.prefix + '_slam';
      else if (e.state === 'chase') {
        if (e.type === 'snake') key = Math.floor(e.walkCycle) % 2 === 0 ? e.prefix + '_idle' : e.prefix + '_walk_1';
        else key = e.prefix + '_walk_' + (Math.floor(e.walkCycle) % 2);
      } else key = e.prefix + '_idle';

      let rimKey = e.state === 'windup' ? 'crimsonRim' : (e.rimKind === 'cyan' ? 'cyanRim' : e.rimKind === 'purple' ? 'purpleRim' : null);
      if (!rimKey && e.isBoss) rimKey = 'amberRim';

      this.art.drawSprite(sctx, key, sx, sy - jump, e.drawH, {
        flip: e.facing < 0,
        maxW: e.type === 'snake' ? 116 : undefined,
        rimKey,
        rimAlpha: e.state === 'windup' ? 0.85 : e.isDemon ? 0.72 : 0.36,
        flash: e.hitFlash > 0 ? Math.min(1, e.hitFlash / 0.14) : 0,
      });

      // Windup danger ring on ground
      if (e.state === 'windup') {
        const frac = 1 - Math.max(0, e.windupTimer / e.windup);
        ectx.save();
        ectx.translate(sx, sy);
        ectx.scale(1, 0.56);
        ectx.strokeStyle = `rgba(255, 88, 92, ${0.4 + frac * 0.55})`;
        ectx.lineWidth = 3;
        ectx.beginPath();
        ectx.arc(0, 0, e.attackRange * (0.4 + frac * 0.6), 0, Math.PI * 2);
        ectx.stroke();
        ectx.restore();
      }

      // Small HP bar above non-Boss enemies
      if (!e.isBoss && e.hp < e.maxHp) {
        const bw = 48;
        const bx = sx - bw * 0.5;
        const by = sy - e.drawH - 12;
        sctx.fillStyle = 'rgba(0,0,0,0.65)';
        sctx.fillRect(bx, by, bw, 5);
        sctx.fillStyle = e.isDemon ? '#cc78ff' : '#ff5e62';
        sctx.fillRect(bx + 1, by + 1, (bw - 2) * Math.max(0, e.hp / e.maxHp), 3);
      }
    }

    _drawPlayer(sctx, ectx, camX, camY) {
      const p = this.player;
      const sx = p.x - camX;
      const sy = p.y - camY;
      this._drawHeroComposite(sctx, ectx, sx, sy, 1.0, false);
    }

    _drawHeroComposite(sctx, ectx, sx, sy, scale, isPreview) {
      const p = this.player;
      const b = this.bonuses || XX.computeEquipmentBonuses(this.equipment.equipped);
      const t = this._getHeroTier();
      const bob = isPreview ? Math.sin(this.elapsed * 2.5) * 3 : (p.moving ? Math.abs(Math.sin(p.walkCycle * 1.1)) * -4 : Math.sin(this.elapsed * 2.6) * 2.5);
      const drawH = PB.DRAW_H * scale;

      // 1. Ground realm aura rings (0=none, 1=faint cyan, 2=bright cyan, 3=gold+cyan dual!)
      if (p.realmIndex >= 1 || isPreview) {
        const auraTier = p.realmIndex;
        if (auraTier >= 1) {
          const cyan = this.art.get('vfx_aura_cyan');
          const gold = this.art.get('vfx_aura_gold');
          const sz = (auraTier === 1 ? 104 : auraTier === 2 ? 124 : 148) * scale;
          if (auraTier >= 3 && gold) {
            sctx.save();
            sctx.translate(sx, sy);
            sctx.scale(1, 0.56);
            sctx.rotate(this.elapsed * 0.7);
            sctx.globalAlpha = 0.85;
            sctx.drawImage(gold.img, -sz * 0.5, -sz * 0.5, sz, sz);
            sctx.restore();
            if (ectx) {
              ectx.save();
              ectx.translate(sx, sy);
              ectx.scale(1, 0.56);
              ectx.rotate(this.elapsed * 0.7);
              ectx.globalAlpha = 0.55;
              ectx.drawImage(gold.img, -sz * 0.46, -sz * 0.46, sz * 0.92, sz * 0.92);
              ectx.restore();
            }
          }
          if (cyan) {
            sctx.save();
            sctx.translate(sx, sy);
            sctx.scale(1, 0.56);
            sctx.rotate(-this.elapsed * (auraTier >= 2 ? 0.95 : 0.45));
            sctx.globalAlpha = auraTier === 1 ? 0.48 : auraTier === 2 ? 0.78 : 0.5;
            const csz = auraTier >= 3 ? sz * 0.8 : sz;
            sctx.drawImage(cyan.img, -csz * 0.5, -csz * 0.5, csz, csz);
            sctx.restore();
            if (ectx && auraTier >= 2) {
              ectx.save();
              ectx.translate(sx, sy);
              ectx.scale(1, 0.56);
              ectx.rotate(-this.elapsed * 0.95);
              ectx.globalAlpha = 0.45;
              ectx.drawImage(cyan.img, -csz * 0.46, -csz * 0.46, csz * 0.92, csz * 0.92);
              ectx.restore();
            }
          }
        }
      }

      // 2. Soft contact shadow
      this._drawSoftShadow(sctx, sx, sy, 32 * scale, 12 * scale, 0.42);

      // 3. Back-orbiting Relic (bagua / lotus_wheel)
      if (b.relic && (b.relic.orbitMode === 'backSpin' || b.relic.orbitMode === 'backHalo')) {
        const rs = (b.relic.orbitMode === 'backHalo' ? 92 : 66) * scale;
        const ry = sy - (b.relic.orbitMode === 'backHalo' ? 68 : 62) * scale + bob;
        const rot = this.elapsed * (b.relic.orbitMode === 'backHalo' ? 0.65 : -0.9);
        this.art.drawSprite(sctx, b.relic.visualKey, sx, ry, rs, { anchorY: 0.5, rotation: rot, alpha: 0.95 });
        if (ectx) {
          ectx.save();
          ectx.translate(sx, ry);
          ectx.rotate(rot);
          ectx.strokeStyle = b.relic.glowColor || '#ffd86b';
          ectx.lineWidth = 2.2 * scale;
          ectx.globalAlpha = 0.65;
          ectx.beginPath();
          ectx.arc(0, 0, rs * 0.42, 0, Math.PI * 2);
          ectx.stroke();
          ectx.restore();
        }
      }

      // 4. Floating flying sword(s) behind hero
      if (b.weapon && b.weapon.visualKey && b.weapon.floatingCount > 0) {
        const fc = b.weapon.floatingCount;
        for (let i = 0; i < fc; i++) {
          const side = fc === 1 ? -p.facing : (i === 0 ? -1 : 1);
          const ox = side * (fc === 2 ? 42 : 34) * scale + Math.sin(this.elapsed * 2.2 + i * Math.PI) * 5 * scale;
          const oy = sy - 72 * scale + Math.cos(this.elapsed * 3.1 + i * Math.PI) * 8 * scale + bob;
          const tilt = side * 0.36 + Math.sin(this.elapsed * 2.0 + i) * 0.08;
          this.art.drawSprite(sctx, b.weapon.visualKey, sx + ox, oy, 76 * scale, { anchorY: 0.5, rotation: tilt });
          if (ectx) {
            ectx.save();
            ectx.translate(sx + ox, oy);
            ectx.rotate(tilt);
            ectx.strokeStyle = b.weapon.vfx.ribbonOuter;
            ectx.lineWidth = 3.2 * scale;
            ectx.globalAlpha = 0.72;
            ectx.beginPath();
            ectx.moveTo(0, -30 * scale);
            ectx.lineTo(0, 26 * scale);
            ectx.stroke();
            ectx.restore();
          }
        }
      }

      // 5. Female Protagonist Sprite with baked robe tint + rim + hit flash
      const key = isPreview ? `hero_t${t}_idle_se` : this._getHeroSpriteKey();
      const nearFire = !isPreview && this.map && this.map.campfire && dist(p.x, p.y, this.map.campfire.x, this.map.campfire.y) < 280;
      const rimKey = (b.robe && b.robe.rimKey) || (nearFire ? 'amberRim' : null);
      const rimAlpha = (b.robe && b.robe.rimAlpha) || (nearFire ? 0.45 : 0);

      this.art.drawSprite(sctx, key, sx, sy + bob, drawH, {
        flip: isPreview ? false : p.facing < 0,
        tintKey: b.robe && b.robe.tintKey,
        rimKey,
        rimAlpha,
        flash: !isPreview && p.hitFlash > 0 ? Math.min(1, p.hitFlash / 0.18) : 0,
      });

      // 6. Side-orbiting Relic (gourd / thunder_bell)
      if (b.relic && b.relic.orbitMode === 'side') {
        const ox = p.facing * -28 * scale;
        const oy = sy - 42 * scale + Math.sin(this.elapsed * 3.2) * 5 * scale + bob;
        this.art.drawSprite(sctx, b.relic.visualKey, sx + ox, oy, 42 * scale, { anchorY: 0.5 });
        if (ectx) {
          ectx.save();
          ectx.fillStyle = b.relic.glowColor || '#68f2cb';
          ectx.globalAlpha = 0.65;
          ectx.beginPath();
          ectx.arc(sx + ox, oy, 10 * scale, 0, Math.PI * 2);
          ectx.fill();
          ectx.restore();
        }
      }

      // 7. Jade Shield Dome [Q]
      if (!isPreview && p.shieldTimer > 0) {
        const dome = this.art.get('vfx_shield_dome');
        const pulse = 0.8 + Math.sin(this.elapsed * 14) * 0.12;
        if (dome) {
          sctx.save();
          sctx.globalAlpha = 0.68 * pulse;
          sctx.drawImage(dome.img, sx - 68 * scale, sy - 118 * scale, 136 * scale, 128 * scale);
          sctx.restore();
          if (ectx) {
            ectx.save();
            ectx.globalAlpha = 0.58 * pulse;
            ectx.drawImage(dome.img, sx - 66 * scale, sy - 116 * scale, 132 * scale, 124 * scale);
            ectx.restore();
          }
        }
      }
    }

    _drawProp(sctx, prop, camX, camY) {
      const sx = prop.x - camX;
      const sy = prop.y - camY;
      let alpha = 1.0;
      if (prop.fadeBehind && this.player.y < prop.y && Math.abs(this.player.x - prop.x) < 110 && this.player.y > prop.y - prop.drawH * 0.9) {
        alpha = 0.44;
      }
      this.art.drawSprite(sctx, prop.key, sx, sy, prop.drawH, { alpha });
    }

    _drawRibbonsAndSlashes(sctx, ectx, camX, camY) {
      // Tapered polygon ribbons
      for (let i = 0; i < this.ribbons.length; i++) {
        const r = this.ribbons[i];
        const a = Math.max(0, r.life / r.maxLife);
        this._drawTaperedRibbon(sctx, r.pts, camX, camY, r.width, r.outerCol, r.coreCol, a);
        this._drawTaperedRibbon(ectx, r.pts, camX, camY, r.width * 0.85, r.outerCol, r.coreCol, a * 0.9);
      }

      // Hand-painted slash arcs
      for (let i = 0; i < this.slashes.length; i++) {
        const sl = this.slashes[i];
        const a = Math.max(0, sl.life / sl.maxLife);
        const e = this.art.get(sl.key);
        if (!e) continue;
        const sx = sl.x - camX;
        const sy = sl.y - camY;
        [sctx, ectx].forEach((ctx, idx) => {
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(sl.angle);
          if (sl.flip) ctx.scale(1, -1);
          ctx.globalAlpha = idx === 0 ? a * 0.88 : a * 0.72;
          ctx.drawImage(e.img, -sl.size * 0.5, -sl.size * 0.5, sl.size, sl.size);
          ctx.restore();
        });
      }
    }

    _drawTaperedRibbon(ctx, pts, camX, camY, maxW, outerCol, coreCol, alpha) {
      if (pts.length < 2) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      for (let i = 0; i < pts.length - 1; i++) {
        const t = (i + 1) / pts.length;
        const w = maxW * Math.sin(t * Math.PI);
        ctx.strokeStyle = outerCol;
        ctx.lineWidth = Math.max(1.5, w);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pts[i].x - camX, pts[i].y - camY);
        ctx.lineTo(pts[i + 1].x - camX, pts[i + 1].y - camY);
        ctx.stroke();

        ctx.strokeStyle = coreCol;
        ctx.lineWidth = Math.max(0.8, w * 0.36);
        ctx.beginPath();
        ctx.moveTo(pts[i].x - camX, pts[i].y - camY);
        ctx.lineTo(pts[i + 1].x - camX, pts[i + 1].y - camY);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawProjectiles(sctx, ectx, camX, camY) {
      const wave = this.art.get('vfx_qi_wave');
      for (let i = 0; i < this.projectiles.length; i++) {
        const pr = this.projectiles[i];
        this._drawTaperedRibbon(ectx, pr.trail, camX, camY, 12, pr.outerCol, pr.coreCol, 0.85);
        this._drawTaperedRibbon(sctx, pr.trail, camX, camY, 14, pr.outerCol, pr.coreCol, 0.65);
        const sx = pr.x - camX;
        const sy = pr.y - camY;
        if (wave) {
          [sctx, ectx].forEach((ctx, idx) => {
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(pr.angle);
            ctx.globalAlpha = idx === 0 ? 0.95 : 0.78;
            ctx.drawImage(wave.img, -48, -36, 96, 72);
            ctx.restore();
          });
        }
      }
    }

    _drawLotusFloor(sctx, ectx, camX, camY) {
      const lt = this.lotus;
      if (!lt) return;
      const sx = lt.x - camX;
      const sy = lt.y - camY;
      const arr = this.art.get('vfx_lotus_array');
      const grow = Math.min(1, lt.age / 0.45);
      const fade = lt.age > 1.7 ? Math.max(0, 1 - (lt.age - 1.7) / 0.5) : 1;
      const sz = 290 * (0.45 + 0.55 * grow);
      if (arr) {
        sctx.save();
        sctx.translate(sx, sy);
        sctx.scale(1, 0.56);
        sctx.rotate(lt.age * 1.4);
        sctx.globalAlpha = fade * 0.68;
        sctx.drawImage(arr.img, -sz * 0.5, -sz * 0.5, sz, sz);
        sctx.restore();

        ectx.save();
        ectx.translate(sx, sy);
        ectx.scale(1, 0.56);
        ectx.rotate(-lt.age * 1.8);
        ectx.globalAlpha = fade * 0.44;
        ectx.drawImage(arr.img, -sz * 0.46, -sz * 0.46, sz * 0.92, sz * 0.92);
        ectx.restore();
      }
    }

    _drawLotusSwords(sctx, ectx, camX, camY) {
      const lt = this.lotus;
      if (!lt) return;
      const sw = this.art.get('vfx_spirit_sword');
      const flare = this.art.get('vfx_impact_flare');
      const fade = lt.age > 1.8 ? Math.max(0, 1 - (lt.age - 1.8) / 0.4) : 1;

      for (let i = 0; i < lt.swords.length; i++) {
        const s = lt.swords[i];
        this._drawTaperedRibbon(ectx, s.trail, camX, camY, 7, '#f5b832', '#eaffff', 0.65 * fade);
        const sx = s.x - camX;
        const sy = s.y - camY;
        if (sw) {
          [sctx, ectx].forEach((ctx, idx) => {
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(s.ang + Math.PI * 0.5);
            ctx.globalAlpha = fade * (idx === 0 ? 0.95 : 0.56);
            ctx.drawImage(sw.img, -16, -42, 32, 84);
            ctx.restore();
          });
        }
        // Phase 2 sky-piercing sword-light beams!
        if (lt.age >= 0.45 && lt.age < 1.55 && i % 2 === Math.floor(lt.age * 4) % 2) {
          ectx.save();
          const g = ectx.createLinearGradient(sx, sy - 250, sx, sy + 20);
          g.addColorStop(0, 'rgba(255, 224, 120, 0)');
          g.addColorStop(0.55, 'rgba(255, 218, 108, 0.34)');
          g.addColorStop(1, 'rgba(130, 255, 240, 0.08)');
          ectx.fillStyle = g;
          ectx.fillRect(sx - 5, sy - 250, 10, 270);
          ectx.restore();
        }
      }
      if (lt.detonated && lt.age < 1.9 && flare) {
        const bt = (lt.age - 1.55) / 0.35;
        const fsz = 180 + bt * 190;
        ectx.save();
        ectx.globalAlpha = (1 - bt) * 0.85;
        ectx.drawImage(flare.img, lt.x - camX - fsz * 0.5, lt.y - camY - fsz * 0.5, fsz, fsz);
        ectx.restore();
      }
    }

    _drawParticles(sctx, ectx, camX, camY) {
      for (let i = 0; i < this.particles.length; i++) {
        const pt = this.particles[i];
        const a = Math.max(0, pt.life / pt.maxLife);
        const sx = pt.x - camX;
        const sy = pt.y - camY;
        sctx.save();
        sctx.globalAlpha = a;
        sctx.fillStyle = pt.color;
        sctx.beginPath();
        sctx.arc(sx, sy, pt.size, 0, Math.PI * 2);
        sctx.fill();
        sctx.restore();
        if (pt.emissive) {
          ectx.save();
          ectx.globalAlpha = a * 0.82;
          ectx.fillStyle = pt.color;
          ectx.beginPath();
          ectx.arc(sx, sy, pt.size * 0.9, 0, Math.PI * 2);
          ectx.fill();
          ectx.restore();
        }
      }
    }

    _drawTribulationGround(sctx, ectx, camX, camY) {
      const tb = this.tribulation;
      if (!tb.isActive() || !tb.config || tb.config.waves === 0) return;

      // Protective arena rune ring
      const ax = tb.arenaCenter.x - camX;
      const ay = tb.arenaCenter.y - camY;
      sctx.save();
      sctx.translate(ax, ay);
      sctx.scale(1, 0.74);
      sctx.strokeStyle = 'rgba(182, 118, 255, 0.55)';
      sctx.lineWidth = 3;
      sctx.setLineDash([16, 10]);
      sctx.beginPath();
      sctx.arc(0, 0, tb.arenaRadius, 0, Math.PI * 2);
      sctx.stroke();
      sctx.restore();

      // Warning circles shrinking toward strike
      for (let i = 0; i < tb.bolts.length; i++) {
        const b = tb.bolts[i];
        if (b.struck || b.delay > 0) continue;
        const frac = 1 - Math.max(0, b.timer / b.warnMax);
        const sx = b.x - camX;
        const sy = b.y - camY;
        const col = b.kind === 'lockon' ? 'rgba(255, 92, 220, ' : 'rgba(120, 232, 255, ';
        [sctx, ectx].forEach((ctx) => {
          ctx.save();
          ctx.translate(sx, sy);
          ctx.scale(1, 0.58);
          ctx.strokeStyle = col + (0.45 + frac * 0.5) + ')';
          ctx.lineWidth = b.kind === 'lockon' ? 4 : 3;
          ctx.beginPath();
          ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = col + (0.12 + frac * 0.25) + ')';
          ctx.beginPath();
          ctx.arc(0, 0, b.radius * Math.max(0.15, frac), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      }
    }

    _drawTribulationBolts(sctx, ectx, camX, camY) {
      const tb = this.tribulation;
      if (!tb.isActive() || !tb.config) return;
      const key = tb.config.lightningKey || 'vfx_lightning_purple';
      const spr = this.art.get(key);
      if (!spr) return;
      for (let i = 0; i < tb.bolts.length; i++) {
        const b = tb.bolts[i];
        if (!b.struck) continue;
        const a = Math.max(0, b.fade / 0.55);
        const sx = b.x - camX;
        const sy = b.y - camY;
        const w = b.kind === 'lockon' ? 210 : 155;
        const h = 480;
        [sctx, ectx].forEach((ctx, idx) => {
          ctx.save();
          ctx.globalAlpha = idx === 0 ? a : a * 0.82;
          ctx.drawImage(spr.img, sx - w * 0.5, sy - h + 30, w, h);
          ctx.restore();
        });
      }
    }

    _drawAscendPillar(sctx, ectx, camX, camY) {
      if (this.ascendPillarTimer <= 0) return;
      const pil = this.art.get('vfx_ascend_pillar');
      if (!pil) return;
      const a = Math.min(1, this.ascendPillarTimer / 0.8) * 0.88;
      const sx = this.player.x - camX;
      const sy = this.player.y - camY;
      [sctx, ectx].forEach((ctx, idx) => {
        ctx.save();
        ctx.globalAlpha = idx === 0 ? a * 0.72 : a * 0.65;
        ctx.drawImage(pil.img, sx - 135, sy - 460, 270, 490);
        ctx.restore();
      });
    }

    // --- Crisp Top-Layer HUD (Never Post-Processed!) ---
    _renderHUD() {
      const ctx = this.hudCtx;
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      if (this.state === STATES.TITLE) return;

      const p = this.player;
      const info = XX.getRealmInfo(p.realmIndex, p.subLevel);
      const skills = XX.getUnlockedSkills(p.realmIndex, p.subLevel);

      // 1. Top-left Realm & XP panel
      ctx.save();
      roundRectPath(ctx, 16, 14, 290, 82, 12);
      ctx.fillStyle = 'rgba(13, 14, 20, 0.84)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(202, 170, 102, 0.62)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.font = 'bold 17px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#ffe28a';
      ctx.fillText(info.label, 30, 40);

      ctx.font = '12px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#a8e8df';
      ctx.textAlign = 'right';
      ctx.fillText(`灵石 ${p.spiritStones}`, 292, 40);
      ctx.textAlign = 'left';

      // XP bar
      const barW = 262;
      const xpRatio = Math.min(1, p.xp / Math.max(1, info.xpNeed));
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      roundRectPath(ctx, 30, 52, barW, 12, 6);
      ctx.fill();
      const xg = ctx.createLinearGradient(30, 0, 30 + barW, 0);
      xg.addColorStop(0, '#4be6cf');
      xg.addColorStop(1, '#ffe278');
      ctx.fillStyle = xg;
      roundRectPath(ctx, 30, 52, Math.max(4, barW * xpRatio), 12, 6);
      ctx.fill();

      ctx.font = '11px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#e8e2d0';
      ctx.fillText(`修为 ${Math.floor(p.xp)} / ${info.xpNeed}   攻击 ${p.atk}`, 30, 82);
      if (p.activeBreakthroughPill) {
        ctx.fillStyle = '#ffd86b';
        ctx.textAlign = 'right';
        ctx.fillText(XX.RECIPE_MAP[p.activeBreakthroughPill].name + '·已服', 292, 82);
        ctx.textAlign = 'left';
      }
      ctx.restore();

      // 2. Top-center: Boss bar OR Tribulation banner OR Pulsing [T] button
      const boss = this.enemies.find((e) => e.isBoss);
      if (this.tribulation.isActive() && this.tribulation.config) {
        ctx.save();
        roundRectPath(ctx, CANVAS_W * 0.5 - 190, 14, 380, 54, 12);
        ctx.fillStyle = 'rgba(22, 10, 34, 0.88)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(204, 130, 255, 0.82)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.font = 'bold 17px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#f0ccff';
        ctx.textAlign = 'center';
        const cfg = this.tribulation.config;
        const msg =
          this.tribulation.state === 'GATHER_CLOUDS'
            ? `${cfg.name} · 劫云凝聚中…`
            : this.tribulation.state === 'ASCEND_SUCCESS'
            ? `${cfg.name} · 破境金光洗髓！`
            : `${cfg.name} · 第 ${this.tribulation.waveIndex}/${cfg.waves} 波`;
        ctx.fillText(msg, CANVAS_W * 0.5, 42);
        const demCount = this.enemies.filter((e) => e.isDemon).length;
        ctx.font = '12px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = demCount > 0 ? '#ff88bb' : '#a8f2ff';
        ctx.fillText(demCount > 0 ? `心魔存活 ${demCount}（雷伤增幅！速斩）` : '走位躲散雷 · 锁魂雷按 [Q] 护盾弹反', CANVAS_W * 0.5, 59);
        ctx.restore();
      } else if (XX.canBreakthroughMajor(p.realmIndex, p.subLevel, p.xp)) {
        const pulse = 0.8 + Math.sin(this.elapsed * 6.5) * 0.2;
        ctx.save();
        roundRectPath(ctx, CANVAS_W * 0.5 - 125, 16, 250, 44, 22);
        ctx.fillStyle = `rgba(92, 58, 12, ${0.88 * pulse})`;
        ctx.fill();
        ctx.strokeStyle = '#ffe278';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.font = 'bold 16px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#fff5c0';
        ctx.textAlign = 'center';
        ctx.fillText(p.realmIndex === 0 ? '⚡ 感气入体 · 按 [T] 破境' : '⚡ 瓶颈圆满 · 按 [T] 引劫', CANVAS_W * 0.5, 44);
        ctx.restore();
      } else if (boss && dist(boss.x, boss.y, p.x, p.y) < 580) {
        ctx.save();
        const bw = 380;
        const bx = CANVAS_W * 0.5 - bw * 0.5;
        roundRectPath(ctx, bx - 10, 12, bw + 20, 48, 10);
        ctx.fillStyle = 'rgba(18, 10, 14, 0.86)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(220, 110, 92, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#ffd2a6';
        ctx.textAlign = 'center';
        ctx.fillText(`${boss.name}   ${Math.max(0, Math.round(boss.hp))} / ${boss.maxHp}`, CANVAS_W * 0.5, 32);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        roundRectPath(ctx, bx, 40, bw, 11, 5);
        ctx.fill();
        ctx.fillStyle = '#e84852';
        roundRectPath(ctx, bx, 40, Math.max(2, bw * (boss.hp / boss.maxHp)), 11, 5);
        ctx.fill();
        ctx.restore();
      }

      // 3. Top-right Circular Live Minimap + Render Mode pill
      this._renderMinimap(ctx);

      // 4. Bottom-left HP & MP Orbs
      this._renderOrbs(ctx);

      // 5. Bottom-center Skill & Pill Slots
      this._renderActionBar(ctx, skills);

      // 6. Floating combat texts
      ctx.save();
      ctx.textAlign = 'center';
      for (let i = 0; i < this.floats.length; i++) {
        const f = this.floats[i];
        const a = Math.max(0, Math.min(1, f.life / 0.45));
        ctx.globalAlpha = a;
        ctx.font = `bold ${f.size}px "Microsoft YaHei", sans-serif`;
        ctx.fillStyle = f.color;
        ctx.shadowColor = 'rgba(0,0,0,0.88)';
        ctx.shadowBlur = 4;
        ctx.fillText(f.text, f.x - this.camX, f.y - this.camY);
      }
      ctx.restore();

      // 7. Context Interaction Prompt
      const act = this.getNearestInteractable();
      if (act && this.state === STATES.PLAYING && this.defeatTimer <= 0) {
        ctx.save();
        ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
        const tw = ctx.measureText(act.prompt).width + 30;
        const px = CANVAS_W * 0.5 - tw * 0.5;
        const py = CANVAS_H - 122;
        roundRectPath(ctx, px, py, tw, 30, 15);
        ctx.fillStyle = 'rgba(14, 18, 26, 0.86)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(116, 240, 224, 0.72)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#e8fffb';
        ctx.textAlign = 'center';
        ctx.fillText(act.prompt, CANVAS_W * 0.5, py + 20);
        ctx.restore();
      }

      // 8. Defeat / Ascension Cutscene Banner
      if (this.defeatTimer > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(8, 6, 12, 0.55)';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.font = 'bold 34px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#ff9684';
        ctx.textAlign = 'center';
        ctx.fillText('灵体溃散 · 重塑肉身', CANVAS_W * 0.5, CANVAS_H * 0.48);
        ctx.restore();
      }
      if (this.ascensionCutscene > 0) {
        ctx.save();
        const a = Math.min(1, (4.0 - this.ascensionCutscene) / 2.2);
        ctx.fillStyle = `rgba(255, 242, 195, ${a * 0.45})`;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.font = 'bold 36px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#fff5c8';
        ctx.shadowColor = 'rgba(120, 72, 0, 0.8)';
        ctx.shadowBlur = 12;
        ctx.textAlign = 'center';
        ctx.fillText('破碎虚空 · 窥见灵界', CANVAS_W * 0.5, CANVAS_H * 0.46);
        ctx.restore();
      }
    }

    _renderMinimap(ctx) {
      if (!this.map) return;
      const cx = CANVAS_W - 82;
      const cy = 82;
      const r = 64;

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(14, 16, 22, 0.86)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(202, 170, 102, 0.72)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();

      const bg = this.art.get(this.map.bgKey);
      if (bg && bg.img) {
        ctx.globalAlpha = 0.85;
        ctx.drawImage(bg.img, cx - r, cy - r, r * 2, r * 2);
        ctx.globalAlpha = 1;
      }

      const toM = (wx, wy) => ({
        x: cx - r + (wx / this.map.width) * r * 2,
        y: cy - r + (wy / this.map.height) * r * 2,
      });

      const dot = (wx, wy, rad, col) => {
        const pt = toM(wx, wy);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
        ctx.fill();
      };

      dot(this.map.spiritSpring.x, this.map.spiritSpring.y, 4, '#62fff0');
      if (this.map.portal) dot(this.map.portal.x, this.map.portal.y, 4, '#6bb8ff');
      if (this.map.voidStele) dot(this.map.voidStele.x, this.map.voidStele.y, 4.5, '#c88cff');
      if (this.map.npc) dot(this.map.npc.x, this.map.npc.y, 3.5, '#ffe678');
      this.herbs.forEach((h) => { if (h.ready) dot(h.x, h.y, 2.5, '#68ff9a'); });
      this.enemies.forEach((e) => dot(e.x, e.y, e.isBoss ? 5 : 2.8, e.isBoss ? '#ffaa38' : '#ff525a'));
      dot(this.player.x, this.player.y, 4, '#ffffff');
      ctx.restore();

      ctx.save();
      const label = `${this.map.name.split(' · ')[0]} · ${this.gfxMode === 'webgl2' ? 'WebGL2' : '2D'} · ${this.fps}fps`;
      ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
      const lw = ctx.measureText(label).width + 16;
      const lx = cx - lw * 0.5;
      const ly = cy + r + 7;
      roundRectPath(ctx, lx, ly, lw, 19, 9);
      ctx.fillStyle = 'rgba(11, 13, 20, 0.84)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(202, 170, 102, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = this.gfxMode === 'webgl2' ? '#7effea' : '#ffd280';
      ctx.textAlign = 'center';
      ctx.fillText(label, cx, ly + 13);
      ctx.restore();
    }

    _renderOrbs(ctx) {
      const p = this.player;
      const drawOrb = (cx, cy, r, ratio, col1, col2, label, val) => {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(12, 12, 18, 0.85)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(202, 170, 102, 0.72)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.clip();
        const fillH = r * 2 * clamp(ratio, 0, 1);
        const g = ctx.createLinearGradient(0, cy + r - fillH, 0, cy + r);
        g.addColorStop(0, col1);
        g.addColorStop(1, col2);
        ctx.fillStyle = g;
        ctx.fillRect(cx - r, cy + r - fillH, r * 2, fillH);
        ctx.restore();

        ctx.save();
        ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = 3;
        ctx.fillText(label, cx, cy - 3);
        ctx.font = '11px "Microsoft YaHei", sans-serif';
        ctx.fillText(val, cx, cy + 13);
        ctx.restore();
      };

      drawOrb(58, CANVAS_H - 56, 36, p.hp / p.maxHp, '#f05862', '#8f1b24', '气血', `${Math.round(p.hp)}`);
      drawOrb(142, CANVAS_H - 56, 32, p.mp / p.maxMp, '#42d8ff', '#165a96', '灵力', `${Math.round(p.mp)}`);
    }

    _renderActionBar(ctx, skills) {
      const p = this.player;
      const slots = [
        { k: 'J', name: '挥斩', cd: p.attackCd, max: PB.ATTACK_CD, unlocked: true, col: '#e8dfc6' },
        { k: 'K', name: '剑气', cd: p.qiCd, max: PB.QI_CD, unlocked: skills.qiWave, col: '#68f2ff' },
        { k: 'Q', name: '护盾', cd: p.shieldCd, max: PB.SHIELD_CD, unlocked: skills.shield, col: '#78ffde' },
        { k: 'L', name: '万剑', cd: p.lotusCd, max: PB.LOTUS_CD, unlocked: skills.lotus, col: '#ffe278' },
        { k: 'Sp', name: '御风', cd: p.dashCd, max: PB.DASH_CD, unlocked: true, col: '#9ee8ff' },
      ];
      const pills = [
        { k: '1', name: '回春', cnt: this.inventory.pills.heal_pill || 0, cd: p.pillHealCd, max: PB.PILL_CD, col: '#78ffb8' },
        { k: '2', name: '聚灵', cnt: this.inventory.pills.qi_pill || 0, cd: p.pillQiCd, max: PB.PILL_CD, col: '#68d8ff' },
        { k: '3', name: '筑基', cnt: this.inventory.pills.foundation_pill || 0, cd: 0, max: 1, col: '#ffd26e' },
        { k: '4', name: '结金', cnt: this.inventory.pills.goldcore_pill || 0, cd: 0, max: 1, col: '#e89eff' },
      ];

      const totalW = slots.length * 56 + 18 + pills.length * 52;
      let x = CANVAS_W * 0.5 - totalW * 0.5 + 36;
      const y = CANVAS_H - 68;

      const drawBox = (bx, by, w, h, keyLabel, name, cd, maxCd, locked, accent, badge) => {
        ctx.save();
        roundRectPath(ctx, bx, by, w, h, 8);
        ctx.fillStyle = locked ? 'rgba(18, 18, 24, 0.72)' : 'rgba(16, 18, 26, 0.86)';
        ctx.fill();
        ctx.strokeStyle = locked ? 'rgba(120, 120, 130, 0.45)' : accent;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        if (!locked && cd > 0.05) {
          const ch = h * clamp(cd / maxCd, 0, 1);
          ctx.fillStyle = 'rgba(0,0,0,0.62)';
          ctx.fillRect(bx + 1, by + h - ch, w - 2, ch);
        }

        ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = locked ? '#777' : accent;
        ctx.fillText(keyLabel, bx + 5, by + 13);

        ctx.textAlign = 'center';
        ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = locked ? '#666' : '#f4eedf';
        ctx.fillText(name, bx + w * 0.5, by + 33);
        if (badge != null) {
          ctx.textAlign = 'right';
          ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
          ctx.fillStyle = badge > 0 ? '#ffe688' : '#777';
          ctx.fillText(String(badge), bx + w - 5, by + 44);
        } else if (!locked && cd > 0.05) {
          ctx.font = '10px "Microsoft YaHei", sans-serif';
          ctx.fillStyle = '#fff';
          ctx.fillText(cd.toFixed(1), bx + w * 0.5, by + 46);
        }
        ctx.restore();
      };

      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        drawBox(x, y, 50, 50, s.k, s.name, s.cd, s.max, !s.unlocked, s.col, null);
        x += 56;
      }
      x += 16;
      for (let i = 0; i < pills.length; i++) {
        const pl = pills[i];
        drawBox(x, y, 48, 50, pl.k, pl.name, pl.cd, pl.max, pl.cnt <= 0 && pl.cd <= 0, pl.col, pl.cnt);
        x += 52;
      }
    }

    // Live Equipment Preview Mini-Canvas inside `C` drawer
    renderHeroPreview(canvas) {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const g = ctx.createRadialGradient(w * 0.5, h * 0.52, 16, w * 0.5, h * 0.52, w * 0.56);
      g.addColorStop(0, 'rgba(62, 108, 118, 0.42)');
      g.addColorStop(1, 'rgba(12, 14, 22, 0.92)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      this._drawHeroComposite(ctx, null, w * 0.5, h * 0.84, 1.38, true);
    }
  }

  XX.XiuxianEngine = XiuxianEngine;
})(typeof window !== 'undefined' ? window : globalThis);
