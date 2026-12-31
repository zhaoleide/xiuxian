(function (root) {
  'use strict';

  const XX = (root.XiuxianGame = root.XiuxianGame || {});

  const ASSET_LIST = [
    // Maps
    'map_mortal_valley',
    'map_qingyun_sect',
    // NPCs
    'npc_elder',
    'npc_sect_master',
    // Foreground props
    'prop_locust',
    'prop_village_gate',
    'prop_bamboo_tall',
    'prop_lantern_rock',
    'prop_sect_gate',
    'prop_cliff_pine',
    'prop_furnace',
    'prop_void_stele',
    // Weapons & Relics
    'wpn_iron',
    'wpn_frost',
    'wpn_thunder',
    'wpn_lotus_twin',
    'relic_gourd',
    'relic_bagua',
    'relic_thunder_bell',
    'relic_lotus_wheel',
    // VFX (8 new + 7 reused)
    'vfx_lightning_purple',
    'vfx_lightning_cyan',
    'vfx_shield_dome',
    'vfx_ascend_pillar',
    'vfx_aura_cyan',
    'vfx_aura_gold',
    'vfx_portal_rune',
    'vfx_herb_glow',
    'vfx_slash_cyan',
    'vfx_slash_gold',
    'vfx_qi_wave',
    'vfx_lotus_array',
    'vfx_spirit_sword',
    'vfx_impact_flare',
    'vfx_boss_crater',
  ];

  for (let t = 0; t < 4; t++) {
    for (const f of ['idle_se', 'idle_ne', 'run_0', 'run_1', 'run_2', 'run_3', 'slash_0', 'slash_1', 'meditate', 'dash']) {
      ASSET_LIST.push(`hero_t${t}_${f}`);
    }
  }
  for (const m of ['boar', 'fox', 'snake', 'golem', 'crow', 'rogue', 'demon']) {
    for (const f of ['idle', 'walk_0', 'walk_1']) {
      ASSET_LIST.push(`enemy_${m}_${f}`);
    }
  }
  for (const b of ['wolf', 'ghost']) {
    for (const f of ['idle', 'walk_0', 'walk_1', 'slam']) {
      ASSET_LIST.push(`boss_${b}_${f}`);
    }
  }

  const REF_HEIGHTS = {
    hero: 122,
    npc_elder: 132,
    npc_sect_master: 138,
    boar: 82,
    fox: 82,
    snake: 90,
    golem: 124,
    crow: 98,
    rogue: 122,
    demon: 122,
    thunder_fiend: 126,
    boss_wolf: 138,
    boss_ghost: 168,
    weapon: 68,
    relic: 44,
  };

  const CORE_KEYS = ASSET_LIST.filter(
    (key) =>
      key === 'map_mortal_valley' ||
      key.startsWith('hero_t0_') ||
      key.startsWith('hero_t1_') ||
      key === 'npc_elder' ||
      key.startsWith('enemy_boar_') ||
      key.startsWith('enemy_fox_') ||
      key.startsWith('enemy_snake_') ||
      key.startsWith('enemy_demon_') ||
      key.startsWith('boss_wolf_') ||
      key === 'prop_locust' ||
      key === 'prop_village_gate' ||
      key === 'prop_bamboo_tall' ||
      key === 'prop_lantern_rock' ||
      key === 'wpn_iron' ||
      key === 'wpn_frost' ||
      key === 'relic_gourd' ||
      key === 'relic_bagua' ||
      key.startsWith('vfx_')
  );

  const MAP_ASSET_KEYS = {
    mortal_valley: CORE_KEYS,
    qingyun_sect: ASSET_LIST.filter(
      (key) =>
        key === 'map_qingyun_sect' ||
        key.startsWith('hero_t2_') ||
        key.startsWith('hero_t3_') ||
        key === 'npc_sect_master' ||
        key.startsWith('enemy_golem_') ||
        key.startsWith('enemy_crow_') ||
        key.startsWith('enemy_rogue_') ||
        key.startsWith('enemy_demon_') ||
        key.startsWith('boss_ghost_') ||
        key === 'prop_cliff_pine' ||
        key === 'prop_furnace' ||
        key === 'prop_void_stele' ||
        key === 'wpn_thunder' ||
        key === 'wpn_lotus_twin' ||
        key === 'relic_thunder_bell' ||
        key === 'relic_lotus_wheel' ||
        key.startsWith('vfx_')
    ),
  };

  const VFX_TINT_TARGETS = new Set(['vfx_qi_wave', 'vfx_slash_cyan']);
  const VFX_PALETTES = {
    white: { hex: '#f5f2e8', colorAlpha: 0.92, washAlpha: 0.35 },
    cyan: { hex: '#52f0df', colorAlpha: 0.85, washAlpha: 0.14 },
    frost: { hex: '#38b8ff', colorAlpha: 0.95, washAlpha: 0.24 },
    thunder: { hex: '#b362ff', colorAlpha: 0.96, washAlpha: 0.28 },
    gold: { hex: '#ffcf4d', colorAlpha: 0.96, washAlpha: 0.28 },
  };

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function bakeSolidMask(srcCanvas, color, alpha) {
    const w = srcCanvas.naturalWidth || srcCanvas.width;
    const h = srcCanvas.naturalHeight || srcCanvas.height;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.drawImage(srcCanvas, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    return c;
  }

  function bakeTintedVfx(img, spec) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const mask = bakeSolidMask(img, spec.hex, 1);
    const out = makeCanvas(w, h);
    const ctx = out.getContext('2d');
    // Preserve hand-painted brush stroke luminance and bright inner core
    ctx.drawImage(img, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'color';
    ctx.globalAlpha = spec.colorAlpha;
    ctx.drawImage(mask, 0, 0);
    ctx.restore();
    // Gently shift cyan midtones toward the target weapon tint without flattening strokes
    if (spec.washAlpha > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = spec.washAlpha;
      ctx.drawImage(mask, 0, 0);
      ctx.restore();
    }
    // Restore original alpha halo so wispy edges stay crisp and do not fatten
    ctx.save();
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(img, 0, 0);
    ctx.restore();
    return out;
  }

  function bakeGradientMask(srcCanvas, topColor, midColor, botColor, alpha) {
    const c = makeCanvas(srcCanvas.width, srcCanvas.height);
    const ctx = c.getContext('2d');
    ctx.drawImage(srcCanvas, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    const g = ctx.createLinearGradient(0, 0, 0, c.height);
    g.addColorStop(0, topColor);
    g.addColorStop(0.55, midColor);
    g.addColorStop(1, botColor);
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    return c;
  }

  function bakeRimMask(srcCanvas, color) {
    // Crisp directional edge-rim mask using offset destination-out (zero getImageData, zero ctx.filter)
    const c = makeCanvas(srcCanvas.width, srcCanvas.height);
    const ctx = c.getContext('2d');
    ctx.drawImage(srcCanvas, 0, 0);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(srcCanvas, 5, 4);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.globalCompositeOperation = 'source-over';
    return c;
  }

  function shouldBakeMasks(key) {
    return (
      key.startsWith('hero_') ||
      key.startsWith('enemy_') ||
      key.startsWith('boss_') ||
      key.startsWith('npc_')
    );
  }

  class ArtBank {
    constructor(basePath) {
      this.basePath = basePath || 'assets/';
      this.entries = {};
      this.total = ASSET_LIST.length;
      this.loaded = 0;
      this.coreReady = false;
      this.ready = false;
      this.failed = [];
      this.loadingMap = {};
      this._settledKeys = new Set();
      this._failedSet = new Set();
    }

    _markSettled(key, ok) {
      if (!this._settledKeys.has(key)) {
        this._settledKeys.add(key);
        this.loaded = this._settledKeys.size;
      }
      if (!ok && !this._failedSet.has(key)) {
        this._failedSet.add(key);
        this.failed.push(key);
      }
      if (ok && this._failedSet.has(key)) {
        this._failedSet.delete(key);
        const idx = this.failed.indexOf(key);
        if (idx >= 0) this.failed.splice(idx, 1);
      }
      if (this._settledKeys.size >= this.total) {
        this.ready = true;
      }
    }

    _loadKey(key) {
      if (this.entries[key]) {
        return Promise.resolve({ key, ok: true, entry: this.entries[key] });
      }
      if (this.loadingMap[key]) {
        return this.loadingMap[key];
      }
      const p = new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          let entry;
          try {
            entry = this._buildEntry(key, img);
          } catch (_) {
            entry = {
              key,
              img,
              flip: null,
              w: img.naturalWidth || img.width,
              h: img.naturalHeight || img.height,
              masks: {},
              flipMasks: {},
              tintedVfx: {},
            };
          }
          this.entries[key] = entry;
          delete this.loadingMap[key];
          this._markSettled(key, true);
          resolve({ key, ok: true, entry });
        };
        img.onerror = () => {
          delete this.loadingMap[key];
          this._markSettled(key, false);
          resolve({ key, ok: false, entry: null });
        };
        img.src = this.basePath + key + '.webp';
      });
      this.loadingMap[key] = p;
      return p;
    }

    _loadKeys(keys, onProgress) {
      const unique = [];
      const seen = new Set();
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        if (!seen.has(k)) {
          seen.add(k);
          unique.push(k);
        }
      }
      if (unique.length === 0) {
        return Promise.resolve(this);
      }
      let done = 0;
      const total = unique.length;
      const promises = unique.map((key) =>
        this._loadKey(key).then((res) => {
          done += 1;
          if (onProgress) onProgress(done, total, res.key);
          return res;
        })
      );
      return Promise.all(promises).then(() => this);
    }

    loadCore(onProgress) {
      return this._loadKeys(CORE_KEYS, onProgress).then(() => {
        this.coreReady = true;
        return this;
      });
    }

    loadDeferred(onProgress) {
      const remaining = ASSET_LIST.filter((k) => !this.entries[k]);
      return this._loadKeys(remaining, onProgress).then(() => {
        if (ASSET_LIST.every((k) => this.entries[k] || this._settledKeys.has(k))) {
          this.ready = true;
        }
        return this;
      });
    }

    loadAll(onProgress) {
      if (ASSET_LIST.length === 0) {
        this.coreReady = true;
        this.ready = true;
        return Promise.resolve(this);
      }
      const report = onProgress
        ? (_d, _t, key) => onProgress(this.loaded, this.total, key)
        : null;
      return this.loadCore(report)
        .then(() => this.loadDeferred(report))
        .then(() => {
          this.ready = true;
          return this;
        });
    }

    ensureMapAssets(mapId) {
      const keys = MAP_ASSET_KEYS[mapId] || MAP_ASSET_KEYS.mortal_valley;
      const missing = keys.filter((k) => !this.entries[k]);
      if (missing.length === 0) {
        return Promise.resolve(this);
      }
      return this._loadKeys(missing, null);
    }

    _buildEntry(key, img) {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const isMap = key.startsWith('map_');
      const isVfx = key.startsWith('vfx_');
      const entry = { key, img, flip: null, w, h, masks: {}, flipMasks: {}, tintedVfx: {} };

      if (isVfx && VFX_TINT_TARGETS.has(key) && w > 0 && h > 0) {
        Object.keys(VFX_PALETTES).forEach((pName) => {
          entry.tintedVfx[pName] = bakeTintedVfx(img, VFX_PALETTES[pName]);
        });
      }

      if (!isMap && !isVfx && w > 0 && h > 0) {
        const flip = makeCanvas(w, h);
        const fctx = flip.getContext('2d');
        fctx.translate(w, 0);
        fctx.scale(-1, 1);
        fctx.drawImage(img, 0, 0);
        entry.flip = flip;

        if (shouldBakeMasks(key)) {
          const white = bakeSolidMask(img, '#ffffff', 0.96);
          const amberRim = bakeRimMask(img, '#ffaa44');
          const cyanRim = bakeRimMask(img, '#5ff5e8');
          const goldRim = bakeRimMask(img, '#ffe074');
          const purpleRim = bakeRimMask(img, '#c87cff');
          const crimsonRim = bakeRimMask(img, '#ff5260');
          entry.masks = { white, amberRim, cyanRim, goldRim, purpleRim, crimsonRim };

          if (key.startsWith('hero_')) {
            entry.masks.wolfFlame = bakeGradientMask(img, '#ff6832', '#d43c1e', '#ffc252', 0.38);
            entry.masks.netherStar = bakeGradientMask(img, '#7848ff', '#2a2270', '#c88aff', 0.42);
          }

          // Pre-flip masks in memory so drawing flipped characters stays 0-overhead
          Object.keys(entry.masks).forEach((mKey) => {
            const src = entry.masks[mKey];
            const fm = makeCanvas(w, h);
            const mctx = fm.getContext('2d');
            mctx.translate(w, 0);
            mctx.scale(-1, 1);
            mctx.drawImage(src, 0, 0);
            entry.flipMasks[mKey] = fm;
          });
        }
      }
      return entry;
    }

    get(key) {
      return this.entries[key] || null;
    }

    drawTintedVfx(ctx, key, paletteName, x, y, w, h, opts) {
      const e = this.entries[key];
      if (!e || !e.img) return false;
      const src = (paletteName && e.tintedVfx && e.tintedVfx[paletteName]) || e.img;
      const o = opts || {};
      const ax = o.anchorX == null ? 0.5 : o.anchorX;
      const ay = o.anchorY == null ? 0.5 : o.anchorY;
      ctx.save();
      ctx.translate(x, y);
      if (o.angle) ctx.rotate(o.angle);
      if (o.flip || o.flipY) ctx.scale(o.flip ? -1 : 1, o.flipY ? -1 : 1);
      if (o.alpha != null) ctx.globalAlpha *= o.alpha;
      ctx.drawImage(src, -w * ax, -h * ay, w, h);
      ctx.restore();
      return true;
    }

    drawSprite(ctx, key, x, y, drawH, opts) {
      const e = this.entries[key];
      if (!e || !e.img) return null;
      const o = opts || {};
      const scale = drawH / Math.max(1, e.h);
      let dw = e.w * scale;
      let dh = drawH;
      if (o.maxW && dw > o.maxW) {
        const s2 = o.maxW / dw;
        dw = o.maxW;
        dh *= s2;
      }
      const anchorY = o.anchorY == null ? 0.96 : o.anchorY;
      const src = o.flip && e.flip ? e.flip : e.img;
      const dx = -dw * 0.5;
      const dy = -dh * anchorY;

      ctx.save();
      ctx.translate(x, y + (o.offsetY || 0));
      if (o.rotation) ctx.rotate(o.rotation);
      if (o.skewX) ctx.transform(1, 0, o.skewX, 1, 0, 0);
      const sx = (o.scaleX == null ? 1 : o.scaleX) * (o.flipScaleX == null ? 1 : o.flipScaleX);
      const sy = o.scaleY == null ? 1 : o.scaleY;
      if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
      if (o.alpha != null) ctx.globalAlpha *= o.alpha;

      ctx.drawImage(src, dx, dy, dw, dh);

      const mSet = o.flip && e.flipMasks ? e.flipMasks : e.masks;
      if (mSet) {
        if (o.tintKey && mSet[o.tintKey]) {
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha *= o.tintAlpha == null ? 0.78 : o.tintAlpha;
          ctx.drawImage(mSet[o.tintKey], dx, dy, dw, dh);
          ctx.restore();
        }
        if (o.rimKey && mSet[o.rimKey]) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha *= o.rimAlpha == null ? 0.55 : o.rimAlpha;
          ctx.drawImage(mSet[o.rimKey], dx, dy, dw, dh);
          ctx.restore();
        }
        if (o.flash > 0.01 && mSet.white) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha *= Math.min(1, o.flash);
          ctx.drawImage(mSet.white, dx, dy, dw, dh);
          ctx.restore();
        }
      }
      ctx.restore();
      return { w: dw, h: dh };
    }
  }

  XX.ASSET_LIST = ASSET_LIST;
  XX.CORE_KEYS = CORE_KEYS;
  XX.MAP_ASSET_KEYS = MAP_ASSET_KEYS;
  XX.VFX_PALETTES = VFX_PALETTES;
  XX.REF_HEIGHTS = REF_HEIGHTS;
  XX.ArtBank = ArtBank;
})(typeof window !== 'undefined' ? window : globalThis);
