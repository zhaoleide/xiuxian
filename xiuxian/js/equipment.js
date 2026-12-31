(function (root) {
  'use strict';

  const XX = (root.XiuxianGame = root.XiuxianGame || {});

  const DUPLICATE_STONE_VALUE = {
    '凡品': 25,
    '灵品': 60,
    '宝品': 120,
    '仙品': 260,
  };

  const TIER_COLORS = {
    '凡品': '#d5ccb8',
    '灵品': '#68f2de',
    '宝品': '#c48eff',
    '仙品': '#ffd86b',
  };

  const EQUIPMENT_ITEMS = {
    // --- Slot 1: Robes (法衣 / 道袍) ---
    robe_mortal: {
      id: 'robe_mortal',
      slot: 'robe',
      name: '粗布短打',
      tier: '凡品',
      source: '初始自带',
      desc: '凡村粗布衣，HP +0',
      visualKey: 'hero_t0_idle_se',
      spriteTier: 0,
      rimKey: null,
      tintKey: null,
      auraParticles: null,
      stats: { hpFlat: 0 },
    },
    robe_qi: {
      id: 'robe_qi',
      slot: 'robe',
      name: '青灰散修劲装',
      tier: '凡品',
      source: '炼气破境赠',
      desc: '青灰利落女侠劲装，HP +60',
      visualKey: 'hero_t1_idle_se',
      spriteTier: 1,
      rimKey: 'cyanRim',
      rimAlpha: 0.25,
      tintKey: null,
      auraParticles: null,
      stats: { hpFlat: 60 },
    },
    robe_foundation: {
      id: 'robe_foundation',
      slot: 'robe',
      name: '白青流云仙裙',
      tier: '灵品',
      source: '筑基破境赠',
      desc: '云纹仙裙青玉流光，HP +220 · 减伤 +5%',
      visualKey: 'hero_t2_idle_se',
      spriteTier: 2,
      rimKey: 'cyanRim',
      rimAlpha: 0.55,
      tintKey: null,
      auraParticles: '#8afff0',
      stats: { hpFlat: 220, drPct: 0.05 },
    },
    robe_goldcore: {
      id: 'robe_goldcore',
      slot: 'robe',
      name: '玄金凤云霓裳',
      tier: '宝品',
      source: '金丹破境赠',
      desc: '玄金霓裳紫金流光，HP +520 · 减伤 +10%',
      visualKey: 'hero_t3_idle_se',
      spriteTier: 3,
      rimKey: 'goldRim',
      rimAlpha: 0.65,
      tintKey: null,
      auraParticles: '#ffe280',
      stats: { hpFlat: 520, drPct: 0.1 },
    },
    robe_wolf_flame: {
      id: 'robe_wolf_flame',
      slot: 'robe',
      name: '赤炎战袍',
      tier: '灵品',
      source: '赤目妖狼掉落',
      desc: '赤金战纹染身与火星微粒，ATK +12% · HP +140',
      visualKey: 'hero_t1_idle_se',
      spriteTier: null, // Keeps highest realm base sprite or tinted variant!
      rimKey: 'amberRim',
      rimAlpha: 0.72,
      tintKey: 'wolfFlame',
      auraParticles: '#ff8a38',
      stats: { atkPct: 0.12, hpFlat: 140 },
    },
    robe_nether_star: {
      id: 'robe_nether_star',
      slot: 'robe',
      name: '玄阴星袍',
      tier: '仙品',
      source: '玄阴鬼将掉落',
      desc: '紫星流光染身与星尘微粒，ATK +18% · HP +360 · 减伤 +8%',
      visualKey: 'hero_t3_idle_se',
      spriteTier: null,
      rimKey: 'purpleRim',
      rimAlpha: 0.78,
      tintKey: 'netherStar',
      auraParticles: '#c98aff',
      stats: { atkPct: 0.18, hpFlat: 360, drPct: 0.08 },
    },

    // --- Slot 2: Flying Swords / Weapons (本命飞剑) ---
    wpn_wood: {
      id: 'wpn_wood',
      slot: 'weapon',
      name: '桃木短棍',
      tier: '凡品',
      source: '初始自带',
      desc: '素白微弧刀光 · 无悬剑',
      visualKey: null,
      floatingCount: 0,
      vfx: {
        palette: 'white',
        slashKey: 'vfx_slash_cyan',
        slashColor: '#f2f0e6',
        ribbonOuter: '#e5e0cf',
        ribbonCore: '#ffffff',
        sparkColor: '#fff8e2',
      },
      stats: { atkFlat: 0 },
    },
    wpn_iron: {
      id: 'wpn_iron',
      slot: 'weapon',
      name: '百炼铁剑',
      tier: '凡品',
      source: '炼气破境赠',
      desc: '悬 1 剑 · 淡青剑丝 · ATK +12',
      visualKey: 'wpn_iron',
      floatingCount: 1,
      vfx: {
        palette: 'cyan',
        slashKey: 'vfx_slash_cyan',
        slashColor: '#88f7e8',
        ribbonOuter: '#42d8cc',
        ribbonCore: '#eafffc',
        sparkColor: '#9effef',
      },
      stats: { atkFlat: 12 },
    },
    wpn_frost: {
      id: 'wpn_frost',
      slot: 'weapon',
      name: '青霜寒剑',
      tier: '灵品',
      source: '赤目妖狼 100% 掉落',
      desc: '冰蓝寒霜丝带 · 暴击 +6% · ATK +38',
      visualKey: 'wpn_frost',
      floatingCount: 1,
      vfx: {
        palette: 'frost',
        slashKey: 'vfx_slash_cyan',
        slashColor: '#72dbff',
        ribbonOuter: '#2cb6ff',
        ribbonCore: '#e6fbff',
        sparkColor: '#8ae8ff',
      },
      stats: { atkFlat: 38, critPct: 0.06 },
    },
    wpn_thunder: {
      id: 'wpn_thunder',
      slot: 'weapon',
      name: '紫霄雷剑',
      tier: '宝品',
      source: '仙门试炼 / 妖灵掉落',
      desc: '紫白电弧丝带 · 雷抗 +8% · ATK +95',
      visualKey: 'wpn_thunder',
      floatingCount: 1,
      vfx: {
        palette: 'thunder',
        slashKey: 'vfx_slash_gold',
        slashColor: '#d494ff',
        ribbonOuter: '#9b4dff',
        ribbonCore: '#fff2ff',
        sparkColor: '#d8a6ff',
      },
      stats: { atkFlat: 95, lightningResistPct: 0.08 },
    },
    wpn_lotus_twin: {
      id: 'wpn_lotus_twin',
      slot: 'weapon',
      name: '金莲双灵剑',
      tier: '仙品',
      source: '玄阴鬼将 100% 掉落',
      desc: '双剑绕身 · 金青流虹 · 暴击 +12% · ATK +195',
      visualKey: 'wpn_lotus_twin',
      floatingCount: 2,
      vfx: {
        palette: 'gold',
        slashKey: 'vfx_slash_gold',
        slashColor: '#ffe078',
        ribbonOuter: '#f5b832',
        ribbonCore: '#eafff8',
        sparkColor: '#ffe68e',
      },
      stats: { atkFlat: 195, critPct: 0.12 },
    },

    // --- Slot 3: Floating Relics (护身法宝) ---
    relic_gourd: {
      id: 'relic_gourd',
      slot: 'relic',
      name: '聚灵青葫芦',
      tier: '凡品',
      source: '引路老道赠 / 凡村妖兽',
      desc: '腰侧发光青葫芦 · 回灵 +3/s',
      visualKey: 'relic_gourd',
      orbitMode: 'side',
      glowColor: '#66f2cb',
      stats: { mpRegen: 3 },
    },
    relic_bagua: {
      id: 'relic_bagua',
      slot: 'relic',
      name: '玄金八卦镜',
      tier: '灵品',
      source: '赤目妖狼 100% 掉落',
      desc: '背后旋转金八卦 · Q盾冷却 -0.35s · 减伤 +5%',
      visualKey: 'relic_bagua',
      orbitMode: 'backSpin',
      glowColor: '#ffd966',
      stats: { shieldCdDelta: -0.35, drPct: 0.05 },
    },
    relic_thunder_bell: {
      id: 'relic_thunder_bell',
      slot: 'relic',
      name: '镇魂玄雷铃',
      tier: '宝品',
      source: '青云仙门妖兽 / 宝箱',
      desc: '身侧紫雷法铃 · 心魔增伤 -5% · 对心魔 +25%',
      visualKey: 'relic_thunder_bell',
      orbitMode: 'side',
      glowColor: '#c87cff',
      stats: { demonAmpReduction: 0.05, demonDamageBonusPct: 0.25 },
    },
    relic_lotus_wheel: {
      id: 'relic_lotus_wheel',
      slot: 'relic',
      name: '九曜金莲轮',
      tier: '仙品',
      source: '玄阴鬼将 100% 掉落',
      desc: '背后紫金旋转光轮 · 全属性 +12% · 万剑阵 +25%',
      visualKey: 'relic_lotus_wheel',
      orbitMode: 'backHalo',
      glowColor: '#ffda72',
      stats: { allStatPct: 0.12, lotusDmgPct: 0.25 },
    },
  };

  function getEquipment(id) {
    return id && EQUIPMENT_ITEMS[id] ? EQUIPMENT_ITEMS[id] : null;
  }

  function listEquipmentBySlot(slot) {
    return Object.values(EQUIPMENT_ITEMS).filter((it) => it.slot === slot);
  }

  function grantEquipment(equipmentState, playerState, itemId) {
    const item = getEquipment(itemId);
    if (!item || !equipmentState) return { granted: false, duplicate: false, stonesGained: 0, item: null };
    if (!Array.isArray(equipmentState.owned)) equipmentState.owned = [];
    if (equipmentState.owned.includes(itemId)) {
      const stones = DUPLICATE_STONE_VALUE[item.tier] || 25;
      if (playerState) playerState.spiritStones = (playerState.spiritStones || 0) + stones;
      return { granted: false, duplicate: true, stonesGained: stones, item };
    }
    equipmentState.owned.push(itemId);
    return { granted: true, duplicate: false, stonesGained: 0, item };
  }

  function equipItem(equipmentState, itemId) {
    if (!equipmentState || !equipmentState.equipped) return { ok: false, reason: '状态异常' };
    if (itemId === null) return { ok: false, reason: '无效装备' };
    const item = getEquipment(itemId);
    if (!item) return { ok: false, reason: '未知装备' };
    if (!Array.isArray(equipmentState.owned) || !equipmentState.owned.includes(itemId)) {
      return { ok: false, reason: '尚未拥有该装备' };
    }
    equipmentState.equipped[item.slot] = itemId;
    return { ok: true, item };
  }

  function unequipRelic(equipmentState) {
    if (!equipmentState || !equipmentState.equipped) return { ok: false };
    equipmentState.equipped.relic = null;
    return { ok: true };
  }

  function computeEquipmentBonuses(equipped) {
    const eq = equipped || {};
    const robe = getEquipment(eq.robe) || EQUIPMENT_ITEMS.robe_mortal;
    const weapon = getEquipment(eq.weapon) || EQUIPMENT_ITEMS.wpn_wood;
    const relic = getEquipment(eq.relic) || null;
    const list = [robe, weapon, relic].filter(Boolean);

    const out = {
      hpFlat: 0,
      atkFlat: 0,
      atkPct: 0,
      drPct: 0,
      critPct: 0,
      lightningResistPct: 0,
      mpRegen: 0,
      shieldCdDelta: 0,
      demonDamageBonusPct: 0,
      demonAmpReduction: 0,
      lotusDmgPct: 0,
      allStatPct: 0,
      robe,
      weapon,
      relic,
      vfx: weapon.vfx,
    };

    for (let i = 0; i < list.length; i++) {
      const s = list[i].stats || {};
      Object.keys(s).forEach((k) => {
        if (typeof s[k] === 'number') out[k] += s[k];
      });
    }
    // Cap damage reduction & lightning resist safely so player never becomes permanently invulnerable
    out.drPct = Math.min(0.45, out.drPct);
    out.lightningResistPct = Math.min(0.45, out.lightningResistPct);
    return out;
  }

  XX.EQUIPMENT_ITEMS = EQUIPMENT_ITEMS;
  XX.DUPLICATE_STONE_VALUE = DUPLICATE_STONE_VALUE;
  XX.TIER_COLORS = TIER_COLORS;
  XX.getEquipment = getEquipment;
  XX.listEquipmentBySlot = listEquipmentBySlot;
  XX.grantEquipment = grantEquipment;
  XX.equipItem = equipItem;
  XX.unequipRelic = unequipRelic;
  XX.computeEquipmentBonuses = computeEquipmentBonuses;
})(typeof window !== 'undefined' ? window : globalThis);
