(function (root) {
  'use strict';

  const XX = (root.XiuxianGame = root.XiuxianGame || {});

  const dist =
    XX.dist ||
    function (ax, ay, bx, by) {
      return Math.hypot(bx - ax, by - ay);
    };

  function getLootColor(spec) {
    const tierColors = XX.TIER_COLORS || {
      '凡品': '#d5ccb8',
      '灵品': '#68f2de',
      '宝品': '#c48eff',
      '仙品': '#ffd86b',
    };
    if (spec.tier && tierColors[spec.tier]) return tierColors[spec.tier];
    if (spec.kind === 'herb') return '#68f2b4';
    if (spec.kind === 'stones' || spec.kind === 'stone') return '#ffd86b';
    if (spec.kind === 'material') return '#ffaa44';
    return '#d5ccb8';
  }

  function resolveLootLabel(spec) {
    if (spec.label) return spec.label;
    const count = spec.count || 1;
    if (spec.kind === 'herb') {
      const name = (XX.HERB_NAMES && XX.HERB_NAMES[spec.id]) || spec.id || '灵草';
      return count > 1 ? `${name} ×${count}` : name;
    }
    if (spec.kind === 'material') {
      const name = (XX.MATERIAL_NAMES && XX.MATERIAL_NAMES[spec.id]) || spec.id || '灵材';
      return count > 1 ? `${name} ×${count}` : name;
    }
    if (spec.kind === 'equip') {
      const eq = typeof XX.getEquipment === 'function' ? XX.getEquipment(spec.id) : null;
      return eq ? eq.name : spec.id || '法宝';
    }
    if (spec.kind === 'stones' || spec.kind === 'stone') {
      return `灵石 ×${count}`;
    }
    return spec.id || '秘宝';
  }

  function getCurrentQuest(engine) {
    const p = (engine && engine.player) || { realmIndex: 0, subLevel: 1, xp: 0 };
    const progress = (engine && engine.progress) || {};
    const defeatedBosses = Array.isArray(progress.defeatedBosses) ? progress.defeatedBosses : [];
    const mapId = (engine && engine.mapId) || 'mortal_valley';
    const mapDefs = XX.MAP_DEFS || {};
    const mv = (mapId === 'mortal_valley' && engine && engine.map) || mapDefs.mortal_valley || {};
    const qy = (mapId === 'qingyun_sect' && engine && engine.map) || mapDefs.qingyun_sect || {};
    const info =
      typeof XX.getRealmInfo === 'function'
        ? XX.getRealmInfo(p.realmIndex, p.subLevel)
        : { xpNeed: 60, subName: '一层', isMaxSub: false };
    const skills =
      typeof XX.getUnlockedSkills === 'function'
        ? XX.getUnlockedSkills(p.realmIndex, p.subLevel)
        : { voidStele: false };
    const canMajor =
      typeof XX.canBreakthroughMajor === 'function'
        ? XX.canBreakthroughMajor(p.realmIndex, p.subLevel, p.xp)
        : false;
    const xpNow = Math.floor(p.xp || 0);
    const xpNeed = info.xpNeed || 60;

    // 1. Talk to village elder
    if (!progress.talkedElder) {
      return {
        id: 'talk_elder',
        title: '拜见引路老道',
        detail: '前往青牛村口与引路老道交谈 [F]，领取聚灵青葫芦与初悟修为',
        progressText: '0/1',
        targetPos: mv.npc ? { x: mv.npc.x, y: mv.npc.y } : { x: 580, y: 470 },
        targetLabel: '引路老道',
        mapId: 'mortal_valley',
      };
    }

    // 2. Mortal gather / meditate / slay to threshold (60)
    if (p.realmIndex === 0 && xpNow < xpNeed) {
      return {
        id: 'mortal_gather',
        title: '积聚初灵',
        detail: '采摘灵草 [F]、后山聚灵泉打坐 [E]，或斩杀凡兽至修为圆满',
        progressText: `${xpNow}/${xpNeed}`,
        targetPos: mv.spiritSpring ? { x: mv.spiritSpring.x, y: mv.spiritSpring.y } : { x: 925, y: 375 },
        targetLabel: '后山聚灵泉',
        mapId: 'mortal_valley',
      };
    }

    // 3. Mortal sense Qi
    if (p.realmIndex === 0) {
      return {
        id: 'mortal_break',
        title: '感气入体',
        detail: '修为已圆满！按 [T] 或点击顶部突破横幅引气入体，踏入炼气期',
        progressText: '可突破 [T]',
        targetPos: null,
        targetLabel: '按 [T] 引气入体',
        mapId: 'mortal_valley',
      };
    }

    // 4. Qi Refining 1..4 -> Qi 5 unlocks shield
    if (p.realmIndex === 1 && p.subLevel < 5) {
      const mob = mv.enemySpawns && mv.enemySpawns[0];
      return {
        id: 'qi_to_5',
        title: '冲破炼气五层',
        detail: '清扫灵谷妖兽或在聚灵泉打坐，晋升五层解锁「玄光护体盾 [Q]」',
        progressText: `炼气${p.subLevel}/5层`,
        targetPos: mob ? { x: mob.x, y: mob.y } : mv.spiritSpring ? { x: mv.spiritSpring.x, y: mv.spiritSpring.y } : null,
        targetLabel: mob ? '谷东妖兽' : '后山聚灵泉',
        mapId: 'mortal_valley',
      };
    }

    // 5. Defeat Wolf Boss
    if (p.realmIndex === 1 && !defeatedBosses.includes('boss_wolf')) {
      return {
        id: 'defeat_wolf',
        title: '斩杀赤目妖狼',
        detail: '前往东南妖狼巢穴击败赤目妖狼，必得妖丹残片 / 青霜寒剑 / 玄金八卦镜',
        progressText: '0/1 · 建议炼气六层+',
        targetPos: mv.bossSpawn ? { x: mv.bossSpawn.x, y: mv.bossSpawn.y } : { x: 1760, y: 860 },
        targetLabel: '赤目妖狼',
        mapId: 'mortal_valley',
      };
    }

    // 6. Reach Qi 9 bottleneck (uses live info.xpNeed so tightened thresholds work smoothly!)
    if (p.realmIndex === 1 && (p.subLevel < 9 || !canMajor)) {
      const pillCount = (engine && engine.inventory && engine.inventory.pills && engine.inventory.pills.foundation_pill) || 0;
      const pillHint = pillCount > 0 ? '已备筑基丹 [3]' : '可按 [B] 炼制筑基丹 [3]';
      return {
        id: 'qi_to_9',
        title: '达至炼气九层圆满',
        detail: `继续历练冲破九层瓶颈，备战筑基小天劫 [T]（${pillHint}）`,
        progressText: p.subLevel < 9 ? `炼气${p.subLevel}/9层` : `${xpNow}/${xpNeed}`,
        targetPos: mv.spiritSpring ? { x: mv.spiritSpring.x, y: mv.spiritSpring.y } : { x: 925, y: 375 },
        targetLabel: '后山聚灵泉',
        mapId: 'mortal_valley',
      };
    }

    // 7. Trigger Foundation Tribulation
    if (p.realmIndex === 1 && canMajor) {
      return {
        id: 'trib_foundation',
        title: '筑基小天劫 [T]',
        detail: '按 [T] 引动三波天雷！灵雷落前按 [Q] 护体，可预服筑基丹 [3]',
        progressText: '可渡劫 [T]',
        targetPos: mv.safeTribulationCenter ? { x: mv.safeTribulationCenter.x, y: mv.safeTribulationCenter.y } : null,
        targetLabel: '渡劫开阔地',
        mapId: 'mortal_valley',
      };
    }

    // 8. Enter Qingyun Sect portal
    if (p.realmIndex === 2 && mapId === 'mortal_valley') {
      return {
        id: 'enter_sect',
        title: '踏入青云接引阵',
        detail: '前往青牛谷东北「青云接引阵」，按 [F] 跨图前往青云仙门',
        progressText: '筑基已成',
        targetPos: mv.portal ? { x: mv.portal.x, y: mv.portal.y } : { x: 1755, y: 250 },
        targetLabel: '青云接引阵',
        mapId: 'mortal_valley',
      };
    }

    // 9. Meet Sect Master
    if (p.realmIndex === 2 && !progress.talkedSectMaster) {
      return {
        id: 'talk_master',
        title: '拜见青云掌门长老',
        detail: '前往主殿前与青云掌门长老交谈 [F]，获赐《青霜剑典》与宝品紫霄雷剑',
        progressText: '0/1',
        targetPos: qy.npc ? { x: qy.npc.x, y: qy.npc.y } : { x: 560, y: 385 },
        targetLabel: '青云掌门长老',
        mapId: 'qingyun_sect',
      };
    }

    // 10. Defeat Ghost Boss
    if (p.realmIndex === 2 && !defeatedBosses.includes('boss_ghost')) {
      return {
        id: 'defeat_ghost',
        title: '镇压玄阴鬼将',
        detail: '深入幽冥灵林击败玄阴鬼将，夺取鬼煞精魄 / 金莲双灵剑 / 九曜金莲轮',
        progressText: '0/1',
        targetPos: qy.bossSpawn ? { x: qy.bossSpawn.x, y: qy.bossSpawn.y } : { x: 1520, y: 845 },
        targetLabel: '玄阴鬼将',
        mapId: 'qingyun_sect',
      };
    }

    // 11. Foundation Late bottleneck
    if (p.realmIndex === 2 && !canMajor) {
      const pillCount = (engine && engine.inventory && engine.inventory.pills && engine.inventory.pills.goldcore_pill) || 0;
      const pillHint = pillCount > 0 ? '已备结金丹 [4]' : '可按 [B] 炼制结金丹 [4]';
      return {
        id: 'foundation_to_late',
        title: '冲破筑基后期圆满',
        detail: `清扫灵林妖修或在聚灵玉台打坐，备战金丹九霄雷劫（${pillHint}）`,
        progressText: `筑基${info.subName} · ${xpNow}/${xpNeed}`,
        targetPos: qy.spiritSpring ? { x: qy.spiritSpring.x, y: qy.spiritSpring.y } : { x: 650, y: 815 },
        targetLabel: '宗门聚灵玉台',
        mapId: 'qingyun_sect',
      };
    }

    // 12. Gold Core Tribulation
    if (p.realmIndex === 2 && canMajor) {
      return {
        id: 'trib_goldcore',
        title: '金丹九霄雷劫 [T]',
        detail: '按 [T] 迎战六波紫霄雷劫与心魔！善用 [Q] 盾反与结金丹 [4]',
        progressText: '可渡劫 [T]',
        targetPos: qy.safeTribulationCenter ? { x: qy.safeTribulationCenter.x, y: qy.safeTribulationCenter.y } : null,
        targetLabel: '渡劫广场',
        mapId: 'qingyun_sect',
      };
    }

    // 13. Gold Core -> Late (voidStele unlock)
    if (p.realmIndex === 3 && !skills.voidStele) {
      return {
        id: 'goldcore_to_late',
        title: '淬炼金丹大圆满',
        detail: '在宗门玉台悟道或清扫灵林至金丹后期，开启东北「破碎虚空碑」',
        progressText: `金丹${info.subName} · ${xpNow}/${xpNeed}`,
        targetPos: mapId === 'mortal_valley' && mv.portal ? { x: mv.portal.x, y: mv.portal.y } : qy.spiritSpring ? { x: qy.spiritSpring.x, y: qy.spiritSpring.y } : null,
        targetLabel: mapId === 'mortal_valley' ? '青云接引阵' : '宗门聚灵玉台',
        mapId: mapId === 'mortal_valley' ? 'mortal_valley' : 'qingyun_sect',
      };
    }

    // 14. Touch Void Stele
    if (p.realmIndex === 3 && !progress.ascendedPhase1) {
      const needReturn = mapId === 'mortal_valley' && mv.portal;
      return {
        id: 'touch_stele',
        title: '触碰破碎虚空碑',
        detail: needReturn
          ? '先经由「青云接引阵 [F]」返回青云仙门，再前往破碎虚空碑'
          : '前往青云东北悬崖触碰「破碎虚空碑 [F]」，完成终章飞升',
        progressText: '终章开启',
        targetPos: needReturn
          ? { x: mv.portal.x, y: mv.portal.y }
          : qy.voidStele
          ? { x: qy.voidStele.x, y: qy.voidStele.y }
          : { x: 1715, y: 435 },
        targetLabel: needReturn ? '青云接引阵' : '破碎虚空碑',
        mapId: needReturn ? 'mortal_valley' : 'qingyun_sect',
      };
    }

    // 15. Post-ascension free roam / boss trials
    const stele = mapId === 'qingyun_sect' ? qy.bossStelePos : mv.bossStelePos;
    return {
      id: 'post_ascension',
      title: '逍遥仙途 · 自由历练',
      detail: '已证大道初章！可前往试炼战碑重战妖王与鬼将，收集全部仙品法宝',
      progressText: '首章圆满',
      targetPos: stele ? { x: stele.x, y: stele.y } : null,
      targetLabel: '试炼战碑',
      mapId,
    };
  }

  function spawnLootDrop(engine, x, y, spec) {
    if (!engine) return null;
    if (!Array.isArray(engine.lootDrops)) {
      engine.lootDrops = [];
    }
    const s = spec || {};
    const ang = Math.random() * Math.PI * 2;
    const spd = 48 + Math.random() * 64;
    const drop = {
      id: s.id || 'loot',
      kind: s.kind || 'stones',
      count: s.count || 1,
      tier: s.tier || null,
      label: resolveLootLabel(s),
      color: getLootColor(s),
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd * 0.65,
      z: 14,
      vz: 155 + Math.random() * 55,
      age: 0,
      ttl: 60,
    };
    engine.lootDrops.push(drop);
    if (engine.audio && typeof engine.audio.play === 'function') {
      engine.audio.play('lootDrop');
    }
    return drop;
  }

  function updateLootDrops(dt, engine) {
    if (!engine || !Array.isArray(engine.lootDrops) || !engine.player) return;
    const p = engine.player;
    const map = engine.map;
    const gravity = 560;

    for (let i = engine.lootDrops.length - 1; i >= 0; i--) {
      const dr = engine.lootDrops[i];
      dr.age = (dr.age || 0) + dt;
      dr.ttl = (dr.ttl != null ? dr.ttl : 60) - dt;
      if (dr.ttl <= 0) {
        engine.lootDrops.splice(i, 1);
        continue;
      }

      // Bounce physics
      if (dr.z > 0 || dr.vz !== 0) {
        dr.vz -= gravity * dt;
        dr.z += dr.vz * dt;
        if (dr.z <= 0) {
          dr.z = 0;
          if (Math.abs(dr.vz) > 48) {
            dr.vz = -dr.vz * 0.42;
            dr.vx *= 0.58;
            dr.vy *= 0.58;
          } else {
            dr.vz = 0;
            dr.vx *= 0.4;
            dr.vy *= 0.4;
          }
        }
      }

      // Horizontal pop motion checked against walkability
      if (Math.abs(dr.vx) > 0.5 || Math.abs(dr.vy) > 0.5) {
        const nx = dr.x + dr.vx * dt;
        const ny = dr.y + dr.vy * dt;
        if (!map || typeof map.isWalkable !== 'function' || map.isWalkable(nx, dr.y, 8)) dr.x = nx;
        else dr.vx *= -0.4;
        if (!map || typeof map.isWalkable !== 'function' || map.isWalkable(dr.x, ny, 8)) dr.y = ny;
        else dr.vy *= -0.4;
        const damp = Math.exp(-3.2 * dt);
        dr.vx *= damp;
        dr.vy *= damp;
      }

      const d = dist(dr.x, dr.y, p.x, p.y);
      // Magnet pull within 120px
      if (d <= 120 && d > 1) {
        const pull = 280 + (120 - d) * 3.8;
        dr.x += ((p.x - dr.x) / d) * Math.min(d, pull * dt);
        dr.y += ((p.y - dr.y) / d) * Math.min(d, pull * dt);
      }

      // Pickup within 36px
      if (dist(dr.x, dr.y, p.x, p.y) <= 36) {
        if (typeof engine._collectLoot === 'function') {
          engine._collectLoot(dr);
        } else if (engine.audio && typeof engine.audio.play === 'function') {
          engine.audio.play('lootPick');
        }
        engine.lootDrops.splice(i, 1);
      }
    }
  }

  function drawLootDrops(sctx, ectx, camX, camY, engine) {
    if (!sctx || !engine || !Array.isArray(engine.lootDrops)) return;
    const cx = camX || 0;
    const cy = camY || 0;
    const vw = XX.CANVAS_W || 1280;
    const vh = XX.CANVAS_H || 720;
    const roundRectPath = XX.roundRectPath;

    for (let i = 0; i < engine.lootDrops.length; i++) {
      const dr = engine.lootDrops[i];
      const sx = dr.x - cx;
      const sy = dr.y - cy;
      if (sx < -90 || sx > vw + 90 || sy < -160 || sy > vh + 90) continue;

      const col = dr.color || '#d5ccb8';
      const bob = Math.sin((dr.age || 0) * 4.2 + i) * 3.5;
      const orbY = sy - (dr.z || 0) - 12 + bob;
      const isHighTier = dr.tier === '仙品' || dr.tier === '宝品';
      const beamH = dr.tier === '仙品' ? 118 : dr.tier === '宝品' ? 92 : dr.tier === '灵品' ? 72 : 52;
      const baseW = isHighTier ? 16 : 11;

      // Ground contact ring
      sctx.save();
      sctx.strokeStyle = col;
      sctx.lineWidth = 1.6;
      sctx.globalAlpha = 0.55;
      sctx.beginPath();
      sctx.ellipse(sx, sy + 2, 14, 6.5, 0, 0, Math.PI * 2);
      sctx.stroke();
      sctx.restore();

      // Vertical tapered rarity light-beam (scene + emissive)
      const drawBeam = (ctx, alphaMult) => {
        const grad = ctx.createLinearGradient(sx, sy, sx, sy - beamH);
        grad.addColorStop(0, col);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.save();
        ctx.globalAlpha = (isHighTier ? 0.58 : 0.42) * alphaMult;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(sx - baseW * 0.5, sy);
        ctx.lineTo(sx - baseW * 0.14, sy - beamH);
        ctx.lineTo(sx + baseW * 0.14, sy - beamH);
        ctx.lineTo(sx + baseW * 0.5, sy);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      drawBeam(sctx, 1.0);
      if (ectx) drawBeam(ectx, 1.15);

      // Pulsing core orb
      const pulse = 1 + Math.sin((dr.age || 0) * 6.0) * 0.14;
      sctx.save();
      sctx.fillStyle = col;
      sctx.beginPath();
      sctx.arc(sx, orbY, 8 * pulse, 0, Math.PI * 2);
      sctx.fill();
      sctx.fillStyle = '#ffffff';
      sctx.beginPath();
      sctx.arc(sx, orbY, 4 * pulse, 0, Math.PI * 2);
      sctx.fill();
      sctx.restore();

      if (ectx) {
        ectx.save();
        ectx.globalAlpha = 0.85;
        ectx.fillStyle = col;
        ectx.beginPath();
        ectx.arc(sx, orbY, 13 * pulse, 0, Math.PI * 2);
        ectx.fill();
        ectx.restore();
      }

      // Floating item name pill
      const label = dr.label || '战利品';
      sctx.save();
      sctx.font = 'bold 12px "Microsoft YaHei", "PingFang SC", sans-serif';
      const tw = sctx.measureText(label).width;
      const pw = tw + 14;
      const ph = 20;
      const px = sx - pw * 0.5;
      const py = orbY - 30;
      if (typeof roundRectPath === 'function') {
        roundRectPath(sctx, px, py, pw, ph, 10);
      } else {
        sctx.beginPath();
        sctx.rect(px, py, pw, ph);
      }
      sctx.fillStyle = 'rgba(14, 18, 28, 0.82)';
      sctx.fill();
      sctx.strokeStyle = col;
      sctx.lineWidth = 1.25;
      sctx.stroke();
      sctx.fillStyle = col;
      sctx.textAlign = 'center';
      sctx.textBaseline = 'middle';
      sctx.fillText(label, sx, py + ph * 0.5 + 0.5);
      sctx.restore();
    }
  }

  function getEquipmentScore(item) {
    if (!item || !item.stats) return 0;
    const s = item.stats;
    return (
      (s.atkFlat || 0) * 2.2 +
      (s.hpFlat || 0) * 0.3 +
      (s.atkPct || 0) * 400 +
      (s.drPct || 0) * 500 +
      (s.critPct || 0) * 450 +
      (s.lightningResistPct || 0) * 300 +
      (s.mpRegen || 0) * 15 +
      (s.allStatPct || 0) * 800 +
      (s.lotusDmgPct || 0) * 250 +
      (s.demonDamageBonusPct || 0) * 200 +
      Math.abs(s.shieldCdDelta || 0) * 220 +
      (s.demonAmpReduction || 0) * 350
    );
  }

  function hasBetterEquipment(equipmentState, bonuses) {
    if (!equipmentState || !Array.isArray(equipmentState.owned)) return false;
    const getEq =
      typeof XX.getEquipment === 'function'
        ? XX.getEquipment
        : function (id) {
            return (XX.EQUIPMENT_ITEMS && XX.EQUIPMENT_ITEMS[id]) || null;
          };
    const eq = equipmentState.equipped || {};
    const slots = ['robe', 'weapon', 'relic'];

    for (let sIdx = 0; sIdx < slots.length; sIdx++) {
      const slot = slots[sIdx];
      const currentItem = (bonuses && bonuses[slot]) || getEq(eq[slot]) || null;
      const currentId = currentItem ? currentItem.id : eq[slot] || null;
      const currentScore = currentItem ? getEquipmentScore(currentItem) : -Infinity;

      for (let i = 0; i < equipmentState.owned.length; i++) {
        const oid = equipmentState.owned[i];
        if (oid === currentId) continue;
        const cand = getEq(oid);
        if (!cand || cand.slot !== slot) continue;
        if (slot === 'relic' && !currentItem) return true;
        if (getEquipmentScore(cand) > currentScore + 1e-6) return true;
      }
    }
    return false;
  }

  XX.getCurrentQuest = getCurrentQuest;
  XX.spawnLootDrop = spawnLootDrop;
  XX.updateLootDrops = updateLootDrops;
  XX.drawLootDrops = drawLootDrops;
  XX.getEquipmentScore = getEquipmentScore;
  XX.hasBetterEquipment = hasBetterEquipment;
})(typeof window !== 'undefined' ? window : globalThis);
