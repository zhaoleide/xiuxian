(function (root) {
  'use strict';

  const WX = (root.WuxiaGame = root.WuxiaGame || {});

  const ASSET_LIST = {
    bg: 'assets/scene_bg.png',
    hero_se: 'assets/hero_se.png',
    hero_ne: 'assets/hero_ne.png',
    hero_run: 'assets/hero_run.png',
    hero_run_0: 'assets/hero_run_0.png',
    hero_run_1: 'assets/hero_run_1.png',
    hero_run_2: 'assets/hero_run_2.png',
    hero_run_3: 'assets/hero_run_3.png',
    hero_slash: 'assets/hero_slash.png',
    hero_slash_0: 'assets/hero_slash_0.png',
    hero_slash_1: 'assets/hero_slash_1.png',
    hero_slash_2: 'assets/hero_slash_2.png',
    hero_slash_3: 'assets/hero_slash_3.png',
    npc_elder: 'assets/npc_elder.png',
    enemy_bandit: 'assets/enemy_bandit.png',
    bandit_walk_0: 'assets/bandit_walk_0.png',
    bandit_walk_1: 'assets/bandit_walk_1.png',
    enemy_wolf: 'assets/enemy_wolf.png',
    wolf_run_0: 'assets/wolf_run_0.png',
    wolf_run_1: 'assets/wolf_run_1.png',
    enemy_boss: 'assets/enemy_boss.png',
    boss_walk_0: 'assets/boss_walk_0.png',
    boss_walk_1: 'assets/boss_walk_1.png',
    boss_windup: 'assets/boss_windup.png',
    boss_slam: 'assets/boss_slam.png',
    prop_peach: 'assets/prop_peach.png',
    prop_bamboo: 'assets/prop_bamboo.png',
    prop_maple: 'assets/prop_maple.png',
    prop_pavilion: 'assets/prop_pavilion.png',
    vfx_slash_cyan: 'assets/vfx_slash_cyan.png',
    vfx_slash_gold: 'assets/vfx_slash_gold.png',
    vfx_qi_wave: 'assets/vfx_qi_wave.png',
    vfx_lotus_array: 'assets/vfx_lotus_array.png',
    vfx_boss_fire: 'assets/vfx_boss_fire.png',
    vfx_spirit_sword: 'assets/vfx_spirit_sword.png',
    vfx_impact_flare: 'assets/vfx_impact_flare.png',
    vfx_boss_crater: 'assets/vfx_boss_crater.png',
  };

  // Base reference heights used when keeping body proportions locked across raised-weapon/crouch frames
  const REF_HEIGHTS = {
    hero_se: 170,
    hero_ne: 170,
    hero_run: 170,
    hero_run_0: 170,
    hero_run_1: 170,
    hero_run_2: 170,
    hero_run_3: 170,
    hero_slash: 170,
    hero_slash_0: 170,
    hero_slash_1: 170,
    hero_slash_2: 170,
    hero_slash_3: 170,
    npc_elder: 170,
    enemy_bandit: 170,
    bandit_walk_0: 170,
    bandit_walk_1: 170,
    enemy_wolf: 120,
    wolf_run_0: 120,
    wolf_run_1: 120,
    enemy_boss: 225,
    boss_walk_0: 225,
    boss_walk_1: 225,
    boss_windup: 225,
    boss_slam: 225,
  };

  // Builds a crisp pre-flipped copy in memory (file:// safe, no getImageData needed!)
  function makeFlippedCanvas(img) {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || img.width;
    c.height = img.naturalHeight || img.height;
    const ctx = c.getContext('2d');
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0);
    return c;
  }

  class ArtBank {
    constructor(onReady) {
      this.ready = false;
      this.images = {};
      this.flipped = {};
      this.loadedCount = 0;
      this.totalCount = Object.keys(ASSET_LIST).length;
      this.onReady = onReady || null;

      if (typeof Image === 'undefined' || typeof document === 'undefined') {
        return;
      }

      const keys = Object.keys(ASSET_LIST);
      keys.forEach((key) => {
        const img = new Image();
        img.onload = () => {
          this.images[key] = img;
          if (key !== 'bg' && !key.startsWith('prop_') && !key.startsWith('vfx_')) {
            try {
              this.flipped[key] = makeFlippedCanvas(img);
            } catch (_) {
              this.flipped[key] = null;
            }
          }
          this.loadedCount += 1;
          if (this.loadedCount >= this.totalCount) {
            this.ready = true;
            if (this.onReady) this.onReady();
          }
        };
        img.onerror = () => {
          this.loadedCount += 1;
          if (this.loadedCount >= this.totalCount) {
            this.ready = Boolean(this.images.bg);
            if (this.onReady) this.onReady();
          }
        };
        img.src = ASSET_LIST[key];
      });
    }

    has(key) {
      return Boolean(this.images[key]);
    }

    drawChar(ctx, key, cx, footY, targetH, flipX, opts) {
      const src = flipX && this.flipped[key] ? this.flipped[key] : this.images[key];
      if (!src) return false;
      const iw = src.naturalWidth || src.width;
      const ih = src.naturalHeight || src.height;
      if (!iw || !ih) return false;
      const useNatural = Boolean(opts && opts.useNaturalScale);
      const scaleX = opts && opts.scaleX != null ? opts.scaleX : 1;
      const scaleY = opts && opts.scaleY != null ? opts.scaleY : 1;
      const lean = opts && opts.lean ? opts.lean : 0;
      const needFlipNow = Boolean(flipX && !this.flipped[key]);
      const baseRef = useNatural && REF_HEIGHTS[key] ? REF_HEIGHTS[key] : ih;
      const unit = targetH / baseRef;
      const dw = iw * unit;
      const dh = ih * unit;

      if (needFlipNow || scaleX !== 1 || scaleY !== 1 || lean !== 0) {
        ctx.save();
        ctx.translate(cx, footY);
        if (lean !== 0) ctx.transform(1, 0, lean, 1, 0, 0);
        ctx.scale(needFlipNow ? -scaleX : scaleX, scaleY);
        ctx.drawImage(src, -dw * 0.5, -dh, dw, dh);
        ctx.restore();
      } else {
        ctx.drawImage(src, cx - dw * 0.5, footY - dh, dw, dh);
      }
      return true;
    }

    drawProp(ctx, key, cx, footY, targetH) {
      const src = this.images[key];
      if (!src) return false;
      const iw = src.naturalWidth || src.width;
      const ih = src.naturalHeight || src.height;
      if (!iw || !ih) return false;
      const dw = iw * (targetH / ih);
      ctx.drawImage(src, cx - dw * 0.5, footY - targetH, dw, targetH);
      return true;
    }
  }

  WX.ArtBank = ArtBank;
})(typeof window !== 'undefined' ? window : globalThis);
