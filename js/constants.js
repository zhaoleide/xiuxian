(function (root) {
  'use strict';

  const XX = (root.XiuxianGame = root.XiuxianGame || {});

  const CANVAS_W = 1280;
  const CANVAS_H = 720;
  const WORLD_W = 2048;
  const WORLD_H = 1152;
  const FIXED_DT = 1 / 60;
  const MAX_FRAME_DT = 0.1;

  const STATES = {
    TITLE: 'TITLE',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    DIALOG: 'DIALOG',
    DRAWER: 'DRAWER',
    ASCENSION_END: 'ASCENSION_END',
  };

  const TIME_PRESETS = ['dusk', 'day', 'night'];

  const TIME_CONFIG = {
    dusk: {
      label: '暮色华灯',
      ambient: 'rgba(24, 16, 38, 0.24)',
      tint: 'rgba(255, 168, 92, 0.05)',
      godRays: false,
      fireflies: true,
      lightMult: 1.0,
      shadowGrade: [0.93, 0.95, 1.05],
      highGrade: [1.05, 1.01, 0.94],
    },
    day: {
      label: '晴昼仙山',
      ambient: 'rgba(0, 0, 0, 0)',
      tint: 'rgba(255, 246, 208, 0.04)',
      godRays: true,
      fireflies: false,
      lightMult: 0.72,
      shadowGrade: [0.97, 0.99, 1.02],
      highGrade: [1.03, 1.02, 0.97],
    },
    night: {
      label: '月夜灵谷',
      ambient: 'rgba(8, 16, 42, 0.54)',
      tint: 'rgba(108, 165, 255, 0.045)',
      godRays: false,
      fireflies: true,
      lightMult: 1.25,
      shadowGrade: [0.84, 0.91, 1.12],
      highGrade: [0.96, 1.01, 1.08],
    },
    storm: {
      label: '劫云雷暴',
      ambient: 'rgba(12, 10, 30, 0.54)',
      tint: 'rgba(135, 92, 235, 0.065)',
      godRays: false,
      fireflies: false,
      lightMult: 1.32,
      shadowGrade: [0.85, 0.84, 1.15],
      highGrade: [1.04, 0.96, 1.12],
    },
  };

  const PLAYER_BASE = {
    SPEED: 245,
    DASH_SPEED: 640,
    DASH_DURATION: 0.22,
    DASH_INVULN: 0.28,
    DASH_CD: 1.25,
    DASH_MP: 12,
    ATTACK_CD: 0.28,
    COMBO_WINDOW: 0.75,
    QI_CD: 0.85,
    QI_MP: 16,
    SHIELD_DURATION: 1.2,
    SHIELD_CD: 2.0,
    SHIELD_MP: 18,
    SHIELD_DMG_MULT: 0.35, // 65% reduction
    SHIELD_DEFLECT_RADIUS: 180,
    SHIELD_DEFLECT_MP: 22,
    LOTUS_CD: 5.0,
    LOTUS_MP: 36,
    LOTUS_DURATION: 2.2,
    PILL_CD: 6.0,
    MEDITATE_HEAL_PCT: 0.15,
    RADIUS: 22,
    DRAW_H: 122,
    MORTAL_HP: 160,
    MORTAL_MP: 80,
    MORTAL_ATK: 18,
  };

  const ENEMY_TYPES = {
    boar: {
      name: '荒野山猪',
      prefix: 'enemy_boar',
      aiStyle: 'charger',
      realmLabel: '凡兽',
      dangerTier: 1,
      hp: 82,
      atk: 16,
      speed: 122,
      aggroRange: 270,
      attackRange: 88,
      windup: 0.48,
      attackCd: 1.45,
      xp: 65,
      stones: 14,
      radius: 26,
      drawH: 82,
      respawnCd: 18,
      projColor: null,
      projSpeed: 0,
      drops: [{ kind: 'herb', id: 'blood_grass', chance: 0.42 }, { kind: 'equip', id: 'relic_gourd', chance: 0.12 }],
    },
    fox: {
      name: '山林妖狐',
      prefix: 'enemy_fox',
      aiStyle: 'dasher',
      realmLabel: '灵兽',
      dangerTier: 1,
      hp: 96,
      atk: 20,
      speed: 158,
      aggroRange: 320,
      attackRange: 96,
      windup: 0.42,
      attackCd: 1.25,
      xp: 88,
      stones: 18,
      radius: 24,
      drawH: 82,
      respawnCd: 18,
      projColor: '#ff8a48',
      projSpeed: 310,
      drops: [{ kind: 'herb', id: 'spirit_grass', chance: 0.45 }, { kind: 'equip', id: 'relic_gourd', chance: 0.14 }],
    },
    snake: {
      name: '林间毒蛇',
      prefix: 'enemy_snake',
      aiStyle: 'spitter',
      realmLabel: '毒妖',
      dangerTier: 2,
      hp: 112,
      atk: 24,
      speed: 132,
      aggroRange: 295,
      attackRange: 102,
      windup: 0.44,
      attackCd: 1.32,
      xp: 112,
      stones: 22,
      radius: 24,
      drawH: 92,
      respawnCd: 18,
      projColor: '#66f268',
      projSpeed: 340,
      drops: [{ kind: 'herb', id: 'blood_grass', chance: 0.35 }, { kind: 'herb', id: 'spirit_grass', chance: 0.35 }],
    },
    boss_wolf: {
      name: '赤目妖狼',
      prefix: 'boss_wolf',
      aiStyle: 'boss_wolf',
      realmLabel: '妖王 · 建议炼气六层+',
      dangerTier: 3,
      hp: 620,
      atk: 38,
      speed: 145,
      aggroRange: 380,
      attackRange: 128,
      windup: 0.62,
      attackCd: 1.65,
      xp: 450,
      stones: 110,
      radius: 36,
      drawH: 138,
      isBoss: true,
      hasSlam: true,
      projColor: '#ff5238',
      projSpeed: 360,
      guaranteedDrops: [
        { kind: 'material', id: 'demon_shard', count: 1 },
        { kind: 'equip', id: 'wpn_frost' },
        { kind: 'equip', id: 'relic_bagua' },
      ],
      drops: [{ kind: 'equip', id: 'robe_wolf_flame', chance: 0.45 }],
    },
    golem: {
      name: '幽林石傀',
      prefix: 'enemy_golem',
      aiStyle: 'slam',
      realmLabel: '筑基中期',
      dangerTier: 2,
      hp: 580,
      atk: 78,
      speed: 96,
      aggroRange: 290,
      attackRange: 112,
      windup: 0.6,
      attackCd: 1.75,
      xp: 380,
      stones: 48,
      radius: 32,
      drawH: 124,
      respawnCd: 18,
      projColor: null,
      projSpeed: 0,
      drops: [{ kind: 'herb', id: 'nether_grass', chance: 0.45 }, { kind: 'equip', id: 'relic_thunder_bell', chance: 0.14 }],
    },
    crow: {
      name: '噬灵妖鸦',
      prefix: 'enemy_crow',
      aiStyle: 'swooper',
      realmLabel: '筑基初期',
      dangerTier: 2,
      hp: 420,
      atk: 88,
      speed: 168,
      aggroRange: 350,
      attackRange: 98,
      windup: 0.38,
      attackCd: 1.2,
      xp: 410,
      stones: 52,
      radius: 24,
      drawH: 98,
      respawnCd: 18,
      projColor: '#b388ff',
      projSpeed: 390,
      drops: [{ kind: 'herb', id: 'dew_flower', chance: 0.45 }, { kind: 'equip', id: 'wpn_thunder', chance: 0.12 }],
    },
    rogue: {
      name: '魔修散人',
      prefix: 'enemy_rogue',
      aiStyle: 'caster',
      realmLabel: '筑基后期',
      dangerTier: 3,
      hp: 520,
      atk: 98,
      speed: 138,
      aggroRange: 330,
      attackRange: 108,
      windup: 0.44,
      attackCd: 1.35,
      xp: 460,
      stones: 64,
      radius: 26,
      drawH: 122,
      respawnCd: 18,
      projColor: '#ff5eb8',
      projSpeed: 370,
      drops: [{ kind: 'herb', id: 'nether_grass', chance: 0.38 }, { kind: 'equip', id: 'relic_thunder_bell', chance: 0.16 }],
    },
    boss_ghost: {
      name: '玄阴鬼将',
      prefix: 'boss_ghost',
      aiStyle: 'boss_ghost',
      realmLabel: '金丹鬼王',
      dangerTier: 4,
      hp: 2600,
      atk: 145,
      speed: 126,
      aggroRange: 400,
      attackRange: 146,
      windup: 0.64,
      attackCd: 1.6,
      xp: 1650,
      stones: 260,
      radius: 38,
      drawH: 168,
      isBoss: true,
      hasSlam: true,
      projColor: '#a662ff',
      projSpeed: 340,
      guaranteedDrops: [
        { kind: 'material', id: 'ghost_essence', count: 1 },
        { kind: 'equip', id: 'wpn_lotus_twin' },
        { kind: 'equip', id: 'relic_lotus_wheel' },
      ],
      drops: [{ kind: 'equip', id: 'robe_nether_star', chance: 0.5 }],
    },
    demon: {
      name: '域外心魔',
      prefix: 'enemy_demon',
      aiStyle: 'demon',
      realmLabel: '心魔',
      dangerTier: 3,
      hp: 220,
      atk: 42,
      speed: 128,
      aggroRange: 640,
      attackRange: 98,
      windup: 0.5,
      attackCd: 1.5,
      xp: 120,
      stones: 30,
      radius: 24,
      drawH: 122,
      isDemon: true,
      rimKind: 'purple',
      projColor: '#d078ff',
      projSpeed: 320,
    },
    thunder_fiend: {
      name: '雷煞妖灵',
      prefix: 'enemy_demon',
      aiStyle: 'demon_thunder',
      realmLabel: '雷煞',
      dangerTier: 4,
      hp: 580,
      atk: 88,
      speed: 142,
      aggroRange: 660,
      attackRange: 102,
      windup: 0.45,
      attackCd: 1.4,
      xp: 260,
      stones: 55,
      radius: 25,
      drawH: 126,
      isDemon: true,
      rimKind: 'cyan',
      projColor: '#58f0ff',
      projSpeed: 360,
    },
  };

  const HERB_NAMES = {
    blood_grass: '凝血草',
    spirit_grass: '青灵草',
    nether_grass: '幽冥草',
    dew_flower: '凝露花',
  };

  const MATERIAL_NAMES = {
    demon_shard: '妖丹残片',
    ghost_essence: '鬼煞精魄',
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  function pointInPoly(px, py, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0];
      const yi = poly[i][1];
      const xj = poly[j][0];
      const yj = poly[j][1];
      const intersect = (yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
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

  XX.CANVAS_W = CANVAS_W;
  XX.CANVAS_H = CANVAS_H;
  XX.WORLD_W = WORLD_W;
  XX.WORLD_H = WORLD_H;
  XX.FIXED_DT = FIXED_DT;
  XX.MAX_FRAME_DT = MAX_FRAME_DT;
  XX.STATES = STATES;
  XX.TIME_PRESETS = TIME_PRESETS;
  XX.TIME_CONFIG = TIME_CONFIG;
  XX.PLAYER_BASE = PLAYER_BASE;
  XX.ENEMY_TYPES = ENEMY_TYPES;
  XX.HERB_NAMES = HERB_NAMES;
  XX.MATERIAL_NAMES = MATERIAL_NAMES;
  XX.clamp = clamp;
  XX.dist = dist;
  XX.pointInPoly = pointInPoly;
  XX.roundRectPath = roundRectPath;
})(typeof window !== 'undefined' ? window : globalThis);
