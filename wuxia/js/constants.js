(function (root) {
  'use strict';

  const WX = (root.WuxiaGame = root.WuxiaGame || {});

  const CANVAS_W = 1280;
  const CANVAS_H = 720;
  // Matches exact native resolution of wuxia/assets/scene_bg.png
  const WORLD_W = 2048;
  const WORLD_H = 1152;
  const FIXED_DT = 1 / 60;
  const MAX_FRAME_DT = 0.1;

  const STATES = {
    TITLE: 'TITLE',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    DIALOG: 'DIALOG',
    VICTORY: 'VICTORY',
    DEFEAT: 'DEFEAT',
  };

  const TIME_PRESETS = ['dusk', 'day', 'night'];

  const TIME_CONFIG = {
    dusk: {
      label: '暮色华灯',
      ambient: 'rgba(24, 16, 36, 0.24)',
      tint: 'rgba(255, 166, 86, 0.055)',
      godRays: false,
      fireflies: true,
      lightMult: 1.0,
    },
    day: {
      label: '晴日竹林',
      ambient: 'rgba(0, 0, 0, 0)',
      tint: 'rgba(255, 242, 192, 0.045)',
      godRays: true,
      fireflies: false,
      lightMult: 0.65,
    },
    night: {
      label: '月夜剑影',
      ambient: 'rgba(8, 16, 40, 0.56)',
      tint: 'rgba(105, 165, 255, 0.04)',
      godRays: false,
      fireflies: true,
      lightMult: 1.25,
    },
  };

  const PLAYER_BASE = {
    SPEED: 235,
    DASH_SPEED: 620,
    DASH_DURATION: 0.22,
    DASH_INVULN: 0.28,
    DASH_CD: 1.35,
    DASH_MP: 12,
    ATTACK_CD: 0.28,
    COMBO_WINDOW: 0.72,
    QI_CD: 0.85,
    QI_MP: 14,
    LOTUS_CD: 4.5,
    LOTUS_MP: 30,
    MAX_HP: 220,
    MAX_MP: 120,
    HP_REGEN: 2.0,
    MP_REGEN: 8.5,
    RADIUS: 22,
    POTION_HP_HEAL: 95,
    POTION_MP_HEAL: 70,
  };

  const ENEMY_TYPES = {
    bandit: {
      name: '黑风山贼',
      hp: 95,
      atk: 16,
      speed: 108,
      aggroRange: 300,
      attackRange: 92,
      windup: 0.44,
      attackCd: 1.35,
      xp: 35,
      radius: 24,
      drawH: 114,
    },
    wolf: {
      name: '暗影恶狼',
      hp: 75,
      atk: 19,
      speed: 152,
      aggroRange: 340,
      attackRange: 105,
      windup: 0.36,
      attackCd: 1.15,
      xp: 42,
      radius: 24,
      drawH: 78,
    },
    boss: {
      name: '铁面刀王',
      hp: 580,
      atk: 28,
      speed: 122,
      aggroRange: 380,
      attackRange: 132,
      windup: 0.65,
      attackCd: 1.75,
      xp: 260,
      radius: 34,
      drawH: 148,
      isBoss: true,
    },
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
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

  WX.CANVAS_W = CANVAS_W;
  WX.CANVAS_H = CANVAS_H;
  WX.WORLD_W = WORLD_W;
  WX.WORLD_H = WORLD_H;
  WX.FIXED_DT = FIXED_DT;
  WX.MAX_FRAME_DT = MAX_FRAME_DT;
  WX.STATES = STATES;
  WX.TIME_PRESETS = TIME_PRESETS;
  WX.TIME_CONFIG = TIME_CONFIG;
  WX.PLAYER_BASE = PLAYER_BASE;
  WX.ENEMY_TYPES = ENEMY_TYPES;
  WX.clamp = clamp;
  WX.pointInPoly = pointInPoly;
  WX.roundRectPath = roundRectPath;
})(typeof window !== 'undefined' ? window : globalThis);
