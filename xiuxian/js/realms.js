(function (root) {
  'use strict';

  const XX = (root.XiuxianGame = root.XiuxianGame || {});
  const PB = XX.PLAYER_BASE || { MORTAL_HP: 160, MORTAL_MP: 80, MORTAL_ATK: 18, PILL_CD: 6.0 };

  // Full 9-realm skeleton; Phase 1 implements indices 0..3, reserves 4..8
  const CULTIVATION_REALMS = [
    {
      index: 0,
      id: 'mortal',
      name: '凡人',
      phase: 1,
      playable: true,
      subNames: ['初入尘世'],
      thresholds: [60],
      atkMults: [1.0],
      hpMults: [1.0],
      heroTier: 0,
      auraTier: 0,
      auraLabel: '无',
      outfitLabel: '粗布短打少女',
      unlockText: '挥击 [J] · 翻滚 [Space] · 基础打坐 [E] · 采集/交互 [F]',
      tribulationId: 'mortal_to_qi',
    },
    {
      index: 1,
      id: 'qi_refining',
      name: '炼气期',
      phase: 1,
      playable: true,
      subNames: ['一层', '二层', '三层', '四层', '五层', '六层', '七层', '八层', '九层'],
      thresholds: [80, 110, 145, 185, 230, 280, 340, 410, 500],
      atkMults: [1.8, 2.0, 2.2, 2.4, 2.6, 2.8, 3.0, 3.2, 3.4],
      hpMults: [1.6, 1.75, 1.9, 2.05, 2.2, 2.35, 2.5, 2.65, 2.8],
      heroTier: 1,
      auraTier: 1,
      auraLabel: '淡青微风灵环',
      outfitLabel: '青灰劲装女侠',
      unlockText: '灵剑三连斩 [J] · 御风步 [Space] · 5层解锁玄光护体盾 [Q]',
      tribulationId: 'qi_to_foundation',
    },
    {
      index: 2,
      id: 'foundation',
      name: '筑基期',
      phase: 1,
      playable: true,
      subNames: ['初期', '中期', '后期'],
      thresholds: [1200, 1850, 2700],
      atkMults: [5.5, 6.8, 8.2],
      hpMults: [4.2, 5.2, 6.2],
      heroTier: 2,
      auraTier: 2,
      auraLabel: '旋转碧青灵纹阵',
      outfitLabel: '白青流云仙裙仙子',
      unlockText: '青霜剑气 [K] · 玄光盾进阶（反震+回灵） · 青云接引阵跨图',
      tribulationId: 'foundation_to_goldcore',
    },
    {
      index: 3,
      id: 'gold_core',
      name: '金丹期',
      phase: 1,
      playable: true,
      subNames: ['初期', '中期', '后期'],
      thresholds: [4200, 6000, 8500],
      atkMults: [14.0, 18.0, 22.0],
      hpMults: [10.5, 13.2, 16.0],
      heroTier: 3,
      auraTier: 3,
      auraLabel: '金莲八卦双环 + 金尘',
      outfitLabel: '玄金凤云霓裳女尊',
      unlockText: '金莲万剑阵 [L] · 丹火强化 · 大圆满开启「破碎虚空碑」',
      tribulationId: null,
    },
    {
      index: 4,
      id: 'nascent_soul',
      name: '元婴期',
      phase: 2,
      playable: false,
      subNames: ['初期', '中期', '后期'],
      thresholds: [16000, 24000, 34000],
      atkMults: [45, 58, 72],
      hpMults: [30, 38, 46],
      heroTier: 3,
      auraTier: 3,
      auraLabel: '悬浮元婴虚影 + 紫金环',
      outfitLabel: '银紫仙甲（Phase 2 预留）',
      unlockText: '元婴出窍分身助战 · 踏水疾行',
      tribulationId: null,
    },
    {
      index: 5,
      id: 'soul_transform',
      name: '化神期',
      phase: 2,
      playable: false,
      subNames: ['初期', '中期', '后期'],
      thresholds: [55000, 78000, 110000],
      atkMults: [110, 145, 185],
      hpMults: [70, 92, 115],
      heroTier: 3,
      auraTier: 3,
      auraLabel: '九曜星环',
      outfitLabel: '星辉法衣（Phase 2 预留）',
      unlockText: '领域技「法则镇压」 · 跨界入灵界',
      tribulationId: null,
    },
    {
      index: 6,
      id: 'tribulation',
      name: '合体 / 渡劫',
      phase: 2,
      playable: false,
      subNames: ['初期', '中期', '大圆满'],
      thresholds: [180000, 260000, 380000],
      atkMults: [280, 360, 460],
      hpMults: [170, 220, 280],
      heroTier: 3,
      auraTier: 3,
      auraLabel: '混沌阴阳双环',
      outfitLabel: '冰火道尊袍（Phase 2 预留）',
      unlockText: '破界斩空 · 器灵合击 · 飞升灭世劫',
      tribulationId: null,
    },
    {
      index: 7,
      id: 'true_immortal',
      name: '真仙 / 金仙',
      phase: 3,
      playable: false,
      subNames: ['下品', '中品', '上品', '极品'],
      thresholds: [600000, 900000, 1300000, 1900000],
      atkMults: [800, 1050, 1350, 1700],
      hpMults: [480, 620, 790, 980],
      heroTier: 3,
      auraTier: 3,
      auraLabel: '仙霞瑞气 + 浮空仙莲',
      outfitLabel: '白玉金冠仙尊装（Phase 3 预留）',
      unlockText: '仙界法则神通 · 凌霄天宫',
      tribulationId: null,
    },
    {
      index: 8,
      id: 'god_sovereign',
      name: '神界主宰',
      phase: 3,
      playable: false,
      subNames: ['神君', '神王', '至高神'],
      thresholds: [3000000, 5000000, 9000000],
      atkMults: [2500, 3800, 6000],
      hpMults: [1400, 2100, 3200],
      heroTier: 3,
      auraTier: 3,
      auraLabel: '创世星云九重神环',
      outfitLabel: '混沌星辰神袍（Phase 3 预留）',
      unlockText: '万界法则全开 · 登临神界王座',
      tribulationId: null,
    },
  ];

  const TRIBULATION_CONFIGS = {
    mortal_to_qi: {
      id: 'mortal_to_qi',
      name: '感气入体',
      fromRealm: 0,
      toRealm: 1,
      waves: 0,
      gatherDuration: 0.6,
      ascendDuration: 2.5,
      color: '#ffe68e',
      lightningKey: 'vfx_lightning_cyan',
      boltSchedule: [],
      demonSpawns: [],
      recommendedPill: null,
    },
    qi_to_foundation: {
      id: 'qi_to_foundation',
      name: '筑基小天劫',
      fromRealm: 1,
      toRealm: 2,
      waves: 3,
      gatherDuration: 2.0,
      waveDuration: 4.4,
      scatteredPerWave: [3, 3, 4],
      scatteredWarn: 0.75,
      scatteredDmgPct: 0.28,
      lockonWaves: [2, 3],
      lockonWarn: 0.9,
      lockonDmgPct: 0.45,
      demonWaves: { 2: { type: 'demon', count: 1 } },
      lightningKey: 'vfx_lightning_cyan',
      ascendDuration: 3.0,
      recommendedPill: 'foundation_pill',
    },
    foundation_to_goldcore: {
      id: 'foundation_to_goldcore',
      name: '金丹九霄雷劫',
      fromRealm: 2,
      toRealm: 3,
      waves: 6,
      gatherDuration: 2.0,
      waveDuration: 4.2,
      scatteredPerWave: [4, 4, 5, 5, 5, 6],
      scatteredWarn: 0.75,
      scatteredDmgPct: 0.3,
      lockonWaves: [2, 4, 6],
      lockonWarn: 0.9,
      lockonDmgPct: 0.48,
      demonWaves: {
        2: { type: 'demon', count: 1 },
        4: { type: 'thunder_fiend', count: 1 },
        6: { type: 'thunder_fiend', count: 2 },
      },
      lightningKey: 'vfx_lightning_purple',
      ascendDuration: 3.2,
      recommendedPill: 'goldcore_pill',
    },
  };

  const RECIPES = [
    {
      id: 'heal_pill',
      name: '回春丹',
      shortDesc: '瞬回 45% 气血',
      ingredients: { blood_grass: 2 },
      stones: 15,
      maxCarry: 9,
      cooldown: PB.PILL_CD,
      hotkey: '1',
      kind: 'restore',
      healPct: 0.45,
    },
    {
      id: 'qi_pill',
      name: '聚灵丹',
      shortDesc: '回 55% 灵力 · +120 修为',
      ingredients: { spirit_grass: 2 },
      stones: 20,
      maxCarry: 9,
      cooldown: PB.PILL_CD,
      hotkey: '2',
      kind: 'restore',
      mpPct: 0.55,
      xpGain: 120,
    },
    {
      id: 'foundation_pill',
      name: '筑基丹',
      shortDesc: '渡劫 +25% 雷抗 · 3.5%/s 回血',
      ingredients: { blood_grass: 2, spirit_grass: 2, demon_shard: 1 },
      stones: 60,
      maxCarry: 5,
      cooldown: 0,
      hotkey: '3',
      kind: 'breakthrough',
      lightningResist: 0.25,
      regenPct: 0.035,
      halveDemonAmp: false,
    },
    {
      id: 'goldcore_pill',
      name: '结金丹',
      shortDesc: '渡劫 +25% 雷抗 · 4%/s 回血 · 心魔增伤减半',
      ingredients: { nether_grass: 2, dew_flower: 2, ghost_essence: 1 },
      stones: 180,
      maxCarry: 5,
      cooldown: 0,
      hotkey: '4',
      kind: 'breakthrough',
      lightningResist: 0.25,
      regenPct: 0.04,
      halveDemonAmp: true,
    },
  ];

  const RECIPE_MAP = {};
  RECIPES.forEach((r) => { RECIPE_MAP[r.id] = r; });

  function getRealm(realmIndex) {
    const idx = Math.max(0, Math.min(CULTIVATION_REALMS.length - 1, realmIndex | 0));
    return CULTIVATION_REALMS[idx];
  }

  function clampSubLevel(realmIndex, subLevel) {
    const r = getRealm(realmIndex);
    return Math.max(1, Math.min(r.subNames.length, subLevel | 0 || 1));
  }

  function getRealmInfo(realmIndex, subLevel) {
    const r = getRealm(realmIndex);
    const sl = clampSubLevel(realmIndex, subLevel);
    const subIdx = sl - 1;
    const isMaxSub = sl >= r.subNames.length;
    return {
      realm: r,
      realmIndex: r.index,
      subLevel: sl,
      subName: r.subNames[subIdx],
      label: r.index === 0 ? r.name : r.name + '·' + r.subNames[subIdx],
      xpNeed: r.thresholds[subIdx],
      isMaxSub,
      heroTier: r.heroTier,
      auraTier: r.auraTier,
    };
  }

  function getRealmStats(realmIndex, subLevel) {
    const r = getRealm(realmIndex);
    const sl = clampSubLevel(realmIndex, subLevel);
    const subIdx = sl - 1;
    const atkMult = r.atkMults[subIdx] || 1;
    const hpMult = r.hpMults[subIdx] || 1;
    return {
      atk: Math.round(PB.MORTAL_ATK * atkMult),
      maxHp: Math.round(PB.MORTAL_HP * hpMult),
      maxMp: Math.round(PB.MORTAL_MP + r.index * 45 + subIdx * 10),
      mpRegen: 6 + r.index * 4,
      hpRegen: 2 + r.index * 2.5,
      atkMult,
      hpMult,
    };
  }

  function getUnlockedSkills(realmIndex, subLevel) {
    const sl = clampSubLevel(realmIndex, subLevel);
    return {
      meditate: true, // Available from Mortal
      attack: true,
      combo3: realmIndex >= 1,
      dash: true, // Roll for mortal, Wind Step from Qi Refining
      shield: realmIndex >= 2 || (realmIndex === 1 && sl >= 5), // Unlocked at Qi 5!
      shieldDeflect: realmIndex >= 2,
      qiWave: realmIndex >= 2,
      portal: realmIndex >= 2,
      lotus: realmIndex >= 3,
      voidStele: realmIndex >= 3 && sl >= 3,
    };
  }

  function canBreakthroughMajor(realmIndex, subLevel, xp) {
    const info = getRealmInfo(realmIndex, subLevel);
    if (!info.realm.tribulationId) return false;
    if (!info.isMaxSub) return false;
    return xp >= info.xpNeed;
  }

  function getMaterialCount(inventory, itemId) {
    if (!inventory) return 0;
    if (inventory.herbs && inventory.herbs[itemId] != null) return inventory.herbs[itemId];
    if (inventory.materials && inventory.materials[itemId] != null) return inventory.materials[itemId];
    return 0;
  }

  function canCraftRecipe(inventory, spiritStones, recipeId) {
    const recipe = RECIPE_MAP[recipeId];
    if (!recipe || !inventory) return { ok: false, reason: '未知丹方' };
    const carried = (inventory.pills && inventory.pills[recipeId]) || 0;
    if (carried >= recipe.maxCarry) return { ok: false, reason: '已达携带上限' };
    if ((spiritStones || 0) < recipe.stones) return { ok: false, reason: '灵石不足' };
    const keys = Object.keys(recipe.ingredients);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (getMaterialCount(inventory, k) < recipe.ingredients[k]) {
        return { ok: false, reason: '灵材不足' };
      }
    }
    return { ok: true, reason: '' };
  }

  function craftRecipe(inventory, playerState, recipeId) {
    const check = canCraftRecipe(inventory, playerState.spiritStones, recipeId);
    if (!check.ok) return { ok: false, reason: check.reason };
    const recipe = RECIPE_MAP[recipeId];
    playerState.spiritStones -= recipe.stones;
    Object.keys(recipe.ingredients).forEach((k) => {
      if (inventory.herbs && inventory.herbs[k] != null) inventory.herbs[k] -= recipe.ingredients[k];
      else if (inventory.materials && inventory.materials[k] != null) inventory.materials[k] -= recipe.ingredients[k];
    });
    inventory.pills[recipeId] = (inventory.pills[recipeId] || 0) + 1;
    return { ok: true, recipe };
  }

  XX.CULTIVATION_REALMS = CULTIVATION_REALMS;
  XX.TRIBULATION_CONFIGS = TRIBULATION_CONFIGS;
  XX.RECIPES = RECIPES;
  XX.RECIPE_MAP = RECIPE_MAP;
  XX.getRealm = getRealm;
  XX.clampSubLevel = clampSubLevel;
  XX.getRealmInfo = getRealmInfo;
  XX.getRealmStats = getRealmStats;
  XX.getUnlockedSkills = getUnlockedSkills;
  XX.canBreakthroughMajor = canBreakthroughMajor;
  XX.canCraftRecipe = canCraftRecipe;
  XX.craftRecipe = craftRecipe;
})(typeof window !== 'undefined' ? window : globalThis);
