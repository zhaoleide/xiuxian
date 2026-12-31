(function (root) {
  'use strict';

  const XX = (root.XiuxianGame = root.XiuxianGame || {});
  const SAVE_KEY = 'xiuxian_save_v1';
  const BACKUP_KEY = 'xiuxian_save_corrupt_backup';
  const VALID_MAPS = ['mortal_valley', 'qingyun_sect'];
  const VALID_TIMES = ['dusk', 'day', 'night'];
  const VALID_GFX = ['webgl2', '2d'];
  const VALID_BT_PILLS = [null, 'foundation_pill', 'goldcore_pill'];

  function createDefaultSave() {
    return {
      version: 1,
      savedAt: Date.now(),
      mapId: 'mortal_valley',
      timePreset: 'dusk',
      gfxQuality: 'webgl2',
      player: {
        x: 640,
        y: 540,
        realmIndex: 0,
        subLevel: 1,
        xp: 0,
        hp: 160,
        mp: 80,
        spiritStones: 30,
        activeBreakthroughPill: null,
      },
      equipment: {
        owned: ['robe_mortal', 'wpn_wood'],
        equipped: {
          robe: 'robe_mortal',
          weapon: 'wpn_wood',
          relic: null,
        },
      },
      inventory: {
        herbs: { blood_grass: 0, spirit_grass: 0, nether_grass: 0, dew_flower: 0 },
        materials: { demon_shard: 0, ghost_essence: 0 },
        pills: { heal_pill: 2, qi_pill: 1, foundation_pill: 0, goldcore_pill: 0 },
      },
      progress: {
        talkedElder: false,
        talkedSectMaster: false,
        defeatedBosses: [],
        ascendedPhase1: false,
        kills: 0,
        tribulationWins: 0,
        tribulationFails: 0,
        playSeconds: 0,
      },
    };
  }

  function isFiniteNonNeg(v) {
    return typeof v === 'number' && Number.isFinite(v) && v >= 0;
  }

  function validateSave(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      return { ok: false, error: '存档结构非法' };
    }
    if (obj.version !== 1) return { ok: false, error: '存档版本不支持' };
    if (!VALID_MAPS.includes(obj.mapId)) return { ok: false, error: '未知地图 ID' };
    if (!VALID_TIMES.includes(obj.timePreset)) return { ok: false, error: '未知时辰配置' };
    if (!VALID_GFX.includes(obj.gfxQuality)) return { ok: false, error: '未知画质选项' };

    const p = obj.player;
    if (!p || typeof p !== 'object') return { ok: false, error: '缺少角色数据' };
    if (!Number.isInteger(p.realmIndex) || p.realmIndex < 0 || p.realmIndex > 3) {
      return { ok: false, error: '境界阶位越界 (需 0..3)' };
    }
    const maxSub = XX.getRealm ? XX.getRealm(p.realmIndex).subNames.length : 9;
    if (!Number.isInteger(p.subLevel) || p.subLevel < 1 || p.subLevel > maxSub) {
      return { ok: false, error: '境界小层越界' };
    }
    for (const k of ['x', 'y', 'xp', 'hp', 'mp', 'spiritStones']) {
      if (!isFiniteNonNeg(p[k])) return { ok: false, error: '角色数值非法: ' + k };
    }
    if (!VALID_BT_PILLS.includes(p.activeBreakthroughPill === undefined ? null : p.activeBreakthroughPill)) {
      return { ok: false, error: '破境丹增益非法' };
    }

    const eq = obj.equipment;
    if (!eq || typeof eq !== 'object' || !Array.isArray(eq.owned) || !eq.equipped || typeof eq.equipped !== 'object') {
      return { ok: false, error: '装备数据缺失' };
    }
    const itemsMap = XX.EQUIPMENT_ITEMS || {};
    const seen = new Set();
    for (let i = 0; i < eq.owned.length; i++) {
      const id = eq.owned[i];
      if (typeof id !== 'string' || !itemsMap[id]) return { ok: false, error: '存在未知装备 ID: ' + id };
      seen.add(id);
    }
    for (const slot of ['robe', 'weapon', 'relic']) {
      const eid = eq.equipped[slot];
      if (slot === 'relic' && eid === null) continue;
      if (typeof eid !== 'string' || !itemsMap[eid]) return { ok: false, error: '穿戴未知装备: ' + slot };
      if (itemsMap[eid].slot !== slot) return { ok: false, error: '装备槽位不匹配: ' + eid };
      if (!seen.has(eid)) return { ok: false, error: '穿戴未拥有装备: ' + eid };
    }

    const inv = obj.inventory;
    if (!inv || typeof inv !== 'object' || !inv.herbs || !inv.materials || !inv.pills) {
      return { ok: false, error: '背包数据缺失' };
    }
    const herbKeys = ['blood_grass', 'spirit_grass', 'nether_grass', 'dew_flower'];
    const matKeys = ['demon_shard', 'ghost_essence'];
    const pillKeys = ['heal_pill', 'qi_pill', 'foundation_pill', 'goldcore_pill'];
    for (const k of herbKeys) if (!isFiniteNonNeg(inv.herbs[k])) return { ok: false, error: '灵草数据非法: ' + k };
    for (const k of matKeys) if (!isFiniteNonNeg(inv.materials[k])) return { ok: false, error: '材料数据非法: ' + k };
    for (const k of pillKeys) if (!isFiniteNonNeg(inv.pills[k])) return { ok: false, error: '丹药数据非法: ' + k };

    const pr = obj.progress;
    if (!pr || typeof pr !== 'object' || !Array.isArray(pr.defeatedBosses)) {
      return { ok: false, error: '进度数据缺失' };
    }
    for (const k of ['kills', 'tribulationWins', 'tribulationFails', 'playSeconds']) {
      if (!isFiniteNonNeg(pr[k])) return { ok: false, error: '进度数值非法: ' + k };
    }

    // Return clean cloned object
    const clean = JSON.parse(JSON.stringify(obj));
    clean.equipment.owned = Array.from(seen);
    clean.player.activeBreakthroughPill = clean.player.activeBreakthroughPill || null;
    clean.progress.talkedElder = Boolean(pr.talkedElder);
    clean.progress.talkedSectMaster = Boolean(pr.talkedSectMaster);
    clean.progress.ascendedPhase1 = Boolean(pr.ascendedPhase1);
    clean.progress.defeatedBosses = pr.defeatedBosses.filter((b) => typeof b === 'string');
    return { ok: true, data: clean, error: '' };
  }

  class SaveManager {
    constructor(storage) {
      this.storage = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    }

    _backupCorrupt(raw) {
      if (!this.storage || typeof raw !== 'string') return;
      try {
        this.storage.setItem(BACKUP_KEY, raw);
      } catch (_) {
        // ignore quota errors
      }
    }

    load() {
      if (!this.storage) return { ok: false, empty: true, data: createDefaultSave(), error: '' };
      let raw = null;
      try {
        raw = this.storage.getItem(SAVE_KEY);
      } catch (_) {
        return { ok: false, empty: true, data: createDefaultSave(), error: '无法读取本地存储' };
      }
      if (!raw) return { ok: false, empty: true, data: createDefaultSave(), error: '' };
      try {
        const parsed = JSON.parse(raw);
        const res = validateSave(parsed);
        if (!res.ok) {
          this._backupCorrupt(raw);
          return { ok: false, empty: false, corrupt: true, data: createDefaultSave(), error: res.error };
        }
        return { ok: true, empty: false, corrupt: false, data: res.data, error: '' };
      } catch (_) {
        this._backupCorrupt(raw);
        return { ok: false, empty: false, corrupt: true, data: createDefaultSave(), error: '存档 JSON 已损坏，已备份至 ' + BACKUP_KEY };
      }
    }

    save(snapshot) {
      const copy = JSON.parse(JSON.stringify(snapshot));
      copy.version = 1;
      copy.savedAt = Date.now();
      const res = validateSave(copy);
      if (!res.ok) return { ok: false, error: res.error };
      if (this.storage) {
        try {
          this.storage.setItem(SAVE_KEY, JSON.stringify(res.data));
        } catch (err) {
          return { ok: false, error: '写入本地存储失败' };
        }
      }
      return { ok: true, data: res.data };
    }

    exportJson(snapshot) {
      const copy = JSON.parse(JSON.stringify(snapshot));
      copy.version = 1;
      copy.savedAt = Date.now();
      return JSON.stringify(copy, null, 2);
    }

    importJson(jsonText) {
      if (typeof jsonText !== 'string' || !jsonText.trim()) {
        return { ok: false, error: '导入文本为空' };
      }
      let parsed;
      try {
        parsed = JSON.parse(jsonText);
      } catch (_) {
        return { ok: false, error: 'JSON 格式解析失败' };
      }
      const res = validateSave(parsed);
      if (!res.ok) return { ok: false, error: res.error };
      if (this.storage) {
        try {
          this.storage.setItem(SAVE_KEY, JSON.stringify(res.data));
        } catch (_) {
          // still return valid data in memory
        }
      }
      return { ok: true, data: res.data };
    }

    clear() {
      if (!this.storage) return;
      try {
        this.storage.removeItem(SAVE_KEY);
      } catch (_) {
        // ignore
      }
    }
  }

  XX.SAVE_KEY = SAVE_KEY;
  XX.BACKUP_KEY = BACKUP_KEY;
  XX.createDefaultSave = createDefaultSave;
  XX.validateSave = validateSave;
  XX.SaveManager = SaveManager;
})(typeof window !== 'undefined' ? window : globalThis);
