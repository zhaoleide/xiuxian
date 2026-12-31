(function (root) {
  'use strict';

  const XX = (root.XiuxianGame = root.XiuxianGame || {});
  const PB = XX.PLAYER_BASE || { SHIELD_DMG_MULT: 0.35 };

  class TribulationController {
    constructor(callbacks) {
      this.cb = callbacks || {};
      this.state = 'IDLE'; // IDLE | GATHER_CLOUDS | WAVE_ACTIVE | ASCEND_SUCCESS | TRIBULATION_FAIL
      this.config = null;
      this.arenaCenter = { x: 1470, y: 740 };
      this.arenaRadius = 260;
      this.activePill = null;
      this.timer = 0;
      this.waveIndex = 0;
      this.waveTimer = 0;
      this.waveSpawned = false;
      this.bolts = [];
      this.lastStrikeFlash = 0;
      this.nextBoltId = 1;
      this.demonSpawnedForWave = {};
    }

    isActive() {
      return this.state !== 'IDLE';
    }

    applyBreakthroughPill(player, pillId) {
      if (pillId !== 'foundation_pill' && pillId !== 'goldcore_pill') {
        return { ok: false, reason: '无效的破境丹' };
      }
      const prev = player.activeBreakthroughPill || this.activePill || null;
      player.activeBreakthroughPill = pillId;
      this.activePill = pillId;
      return { ok: true, pillId, replaced: prev && prev !== pillId ? prev : null };
    }

    start(player, map) {
      if (this.isActive()) return { ok: false, reason: '天劫正在进行中' };
      const realm = XX.getRealm ? XX.getRealm(player.realmIndex) : null;
      if (!realm || !realm.tribulationId) return { ok: false, reason: '当前境界无法引劫' };
      if (!XX.canBreakthroughMajor || !XX.canBreakthroughMajor(player.realmIndex, player.subLevel, player.xp)) {
        return { ok: false, reason: '修为尚未圆满' };
      }
      const cfg = XX.TRIBULATION_CONFIGS && XX.TRIBULATION_CONFIGS[realm.tribulationId];
      if (!cfg) return { ok: false, reason: '未知天劫配置' };

      this.config = cfg;
      this.activePill = player.activeBreakthroughPill || null;
      this.bolts = [];
      this.waveIndex = 0;
      this.waveTimer = 0;
      this.waveSpawned = false;
      this.demonSpawnedForWave = {};
      this.timer = cfg.gatherDuration || 2.0;

      // Clamp arena center onto guaranteed safe walkable ground
      const prefer = map && map.safeTribulationCenter ? map.safeTribulationCenter : { x: player.x, y: player.y };
      const playerOk = map && map.isWalkable ? map.isWalkable(player.x, player.y, 26) : true;
      const chosen =
        cfg.waves > 0 && !playerOk && map && XX.findNearestWalkable
          ? XX.findNearestWalkable(map, prefer.x, prefer.y, 26)
          : map && XX.findNearestWalkable
          ? XX.findNearestWalkable(map, playerOk ? player.x : prefer.x, playerOk ? player.y : prefer.y, 22)
          : { x: player.x, y: player.y };

      this.arenaCenter = { x: chosen.x, y: chosen.y };
      if (cfg.waves > 0 && Math.hypot(player.x - chosen.x, player.y - chosen.y) > 48) {
        player.x = chosen.x;
        player.y = chosen.y;
      }

      this.state = 'GATHER_CLOUDS';
      if (this.cb.onGatherStart) {
        this.cb.onGatherStart({ config: cfg, arenaCenter: this.arenaCenter, activePill: this.activePill });
      }
      return { ok: true, config: cfg };
    }

    computeDamage(baseDmg, opts) {
      const o = opts || {};
      const livingDemons = Math.max(0, o.livingDemons || 0);
      const pill = this.activePill;
      const perDemon = pill === 'goldcore_pill' ? 0.1 : 0.2;
      const reduction = o.demonAmpReduction || 0;
      const demonMult = 1 + livingDemons * Math.max(0, perDemon - reduction);

      const pillResist = pill === 'foundation_pill' || pill === 'goldcore_pill' ? 0.25 : 0;
      const totalResist = Math.min(0.65, (o.lightningResistPct || 0) + pillResist);
      const shieldMult = o.shieldActive ? PB.SHIELD_DMG_MULT : 1.0;

      return Math.max(1, Math.round(baseDmg * demonMult * (1 - totalResist) * shieldMult));
    }

    _spawnWaveBolts(player, map) {
      const cfg = this.config;
      if (!cfg) return;
      const wIdx = this.waveIndex; // 1-based
      const scatteredCount = cfg.scatteredPerWave[wIdx - 1] || 3;
      const spread = this.arenaRadius * 0.84;

      for (let i = 0; i < scatteredCount; i++) {
        const angle = (i / scatteredCount) * Math.PI * 2 + Math.random() * 0.9;
        const dist = 50 + Math.random() * (spread - 50);
        let bx = this.arenaCenter.x + Math.cos(angle) * dist;
        let by = this.arenaCenter.y + Math.sin(angle) * dist * 0.72;
        if (map && XX.findNearestWalkable) {
          const safe = XX.findNearestWalkable(map, bx, by, 14);
          bx = safe.x;
          by = safe.y;
        }
        const bolt = {
          id: this.nextBoltId++,
          kind: 'scattered',
          x: bx,
          y: by,
          radius: 56,
          warnMax: cfg.scatteredWarn || 0.75,
          timer: cfg.scatteredWarn || 0.75,
          delay: i * 0.34,
          dmgPct: cfg.scatteredDmgPct || 0.28,
          struck: false,
          fade: 0,
        };
        this.bolts.push(bolt);
        if (this.cb.onWarning) this.cb.onWarning(bolt);
      }

      if (cfg.lockonWaves && cfg.lockonWaves.includes(wIdx)) {
        const lockBolt = {
          id: this.nextBoltId++,
          kind: 'lockon',
          x: player.x,
          y: player.y,
          radius: 66,
          warnMax: cfg.lockonWarn || 0.9,
          timer: cfg.lockonWarn || 0.9,
          delay: 0.55,
          dmgPct: cfg.lockonDmgPct || 0.45,
          struck: false,
          fade: 0,
        };
        this.bolts.push(lockBolt);
        if (this.cb.onWarning) this.cb.onWarning(lockBolt);
      }

      const demonSpec = cfg.demonWaves && cfg.demonWaves[wIdx];
      if (demonSpec && !this.demonSpawnedForWave[wIdx]) {
        this.demonSpawnedForWave[wIdx] = true;
        if (this.cb.onSpawnDemon) {
          for (let i = 0; i < demonSpec.count; i++) {
            const ang = (i * Math.PI * 2) / Math.max(1, demonSpec.count) + wIdx * 0.7;
            let dx = this.arenaCenter.x + Math.cos(ang) * 145;
            let dy = this.arenaCenter.y + Math.sin(ang) * 95;
            if (map && XX.findNearestWalkable) {
              const safe = XX.findNearestWalkable(map, dx, dy, 20);
              dx = safe.x;
              dy = safe.y;
            }
            this.cb.onSpawnDemon({ type: demonSpec.type, x: dx, y: dy, wave: wIdx });
          }
        }
      }
    }

    _fail(player, map) {
      const cfg = this.config;
      const info = XX.getRealmInfo ? XX.getRealmInfo(player.realmIndex, player.subLevel) : { xpNeed: 500 };
      const xpLost = Math.round((info.xpNeed || 0) * 0.2);
      player.xp = Math.max(0, (player.xp || 0) - xpLost);
      player.activeBreakthroughPill = null;
      this.activePill = null;
      player.hp = player.maxHp;
      player.mp = player.maxMp;
      if (map && map.spiritSpring) {
        player.x = map.spiritSpring.x;
        player.y = map.spiritSpring.y;
      }
      this.bolts = [];
      this.state = 'IDLE';
      this.config = null;
      if (this.cb.onFail) this.cb.onFail({ xpLost, config: cfg });
    }

    update(dt, player, map, opts) {
      if (this.state === 'IDLE' || !this.config) return;
      const o = opts || {};

      // Check defeat during active tribulation (ignore mortal direct breakthrough)
      if ((this.state === 'GATHER_CLOUDS' || this.state === 'WAVE_ACTIVE') && this.config.waves > 0 && player.hp <= 0) {
        this._fail(player, map);
        return;
      }

      // Passive breakthrough pill heal during clouds & waves
      if ((this.state === 'GATHER_CLOUDS' || this.state === 'WAVE_ACTIVE') && this.activePill) {
        const recipe = XX.RECIPE_MAP && XX.RECIPE_MAP[this.activePill];
        if (recipe && recipe.regenPct && player.hp > 0) {
          player.hp = Math.min(player.maxHp, player.hp + player.maxHp * recipe.regenPct * dt);
        }
      }

      if (this.state === 'GATHER_CLOUDS') {
        this.timer -= dt;
        if (this.timer <= 0) {
          if (this.config.waves === 0) {
            this.state = 'ASCEND_SUCCESS';
            this.timer = this.config.ascendDuration || 2.5;
            if (this.cb.onAscendStart) this.cb.onAscendStart({ config: this.config });
          } else {
            this.state = 'WAVE_ACTIVE';
            this.waveIndex = 1;
            this.waveTimer = this.config.waveDuration || 4.2;
            this.waveSpawned = false;
            if (this.cb.onWaveStart) {
              this.cb.onWaveStart({ wave: this.waveIndex, totalWaves: this.config.waves, config: this.config });
            }
          }
        }
        return;
      }

      if (this.state === 'WAVE_ACTIVE') {
        // Clamp player gently inside arena ring during active tribulation
        const dx = player.x - this.arenaCenter.x;
        const dy = player.y - this.arenaCenter.y;
        const r = Math.hypot(dx, dy);
        if (r > this.arenaRadius + 16) {
          const s = (this.arenaRadius + 16) / r;
          const nx = this.arenaCenter.x + dx * s;
          const ny = this.arenaCenter.y + dy * s;
          if (!map || !map.isWalkable || map.isWalkable(nx, ny, 16)) {
            player.x = nx;
            player.y = ny;
          }
        }

        if (!this.waveSpawned && this.waveIndex <= this.config.waves) {
          this.waveSpawned = true;
          this._spawnWaveBolts(player, map);
        }

        // Update warning bolts & strikes
        for (let i = this.bolts.length - 1; i >= 0; i--) {
          const b = this.bolts[i];
          if (!b.struck) {
            if (b.delay > 0) {
              b.delay = Math.max(0, b.delay - dt);
              if (b.kind === 'lockon') {
                b.x = player.x;
                b.y = player.y;
              }
              continue;
            }
            b.timer -= dt;
            if (b.kind === 'lockon' && b.timer > 0.14) {
              // Follow player smoothly until final lock moment
              b.x += (player.x - b.x) * Math.min(1, dt * 10);
              b.y += (player.y - b.y) * Math.min(1, dt * 10);
            }
            if (b.timer <= 0) {
              b.struck = true;
              b.fade = 0.55;
              const hitDist = Math.hypot(player.x - b.x, player.y - b.y);
              const hit = b.kind === 'lockon' || hitDist <= b.radius;
              const shieldActive = (player.shieldTimer || 0) > 0;
              let dmg = 0;
              let deflected = false;
              if (hit && (b.kind === 'lockon' || (player.invulnTimer || 0) <= 0)) {
                const rawDmg = Math.round(player.maxHp * b.dmgPct);
                dmg = this.computeDamage(rawDmg, {
                  isLockon: b.kind === 'lockon',
                  shieldActive,
                  livingDemons: o.livingDemons || 0,
                  lightningResistPct: o.lightningResistPct || 0,
                  demonAmpReduction: o.demonAmpReduction || 0,
                });
                player.hp = Math.max(0, player.hp - dmg);
                if (b.kind === 'lockon' && shieldActive) {
                  deflected = true;
                  if (this.cb.onDeflect) this.cb.onDeflect({ bolt: b, dmg, x: player.x, y: player.y });
                }
              }
              if (this.cb.onStrike) {
                this.cb.onStrike({ bolt: b, hit, dmg, deflected, config: this.config });
              }
              if (player.hp <= 0) {
                this._fail(player, map);
                return;
              }
            }
          } else {
            b.fade -= dt;
            if (b.fade <= 0) this.bolts.splice(i, 1);
          }
        }

        // Advance waves once active wave timer ends & unstruck bolts clear
        const anyPendingBolts = this.bolts.some((b) => !b.struck);
        if (this.waveIndex < this.config.waves) {
          this.waveTimer -= dt;
          if (this.waveTimer <= 0 && !anyPendingBolts) {
            this.waveIndex += 1;
            this.waveTimer = this.config.waveDuration || 4.2;
            this.waveSpawned = false;
            if (this.cb.onWaveStart) {
              this.cb.onWaveStart({ wave: this.waveIndex, totalWaves: this.config.waves, config: this.config });
            }
          }
        } else if (!anyPendingBolts && (o.livingDemons || 0) === 0) {
          this.state = 'ASCEND_SUCCESS';
          this.timer = this.config.ascendDuration || 3.0;
          if (this.cb.onAscendStart) this.cb.onAscendStart({ config: this.config });
        }
        return;
      }

      if (this.state === 'ASCEND_SUCCESS') {
        this.timer -= dt;
        if (this.timer <= 0) {
          const cfg = this.config;
          player.activeBreakthroughPill = null;
          this.activePill = null;
          this.bolts = [];
          this.state = 'IDLE';
          this.config = null;
          if (this.cb.onAscendSuccess) this.cb.onAscendSuccess({ config: cfg });
        }
      }
    }
  }

  XX.TribulationController = TribulationController;
})(typeof window !== 'undefined' ? window : globalThis);
