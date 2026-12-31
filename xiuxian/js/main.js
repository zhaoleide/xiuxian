(function (root) {
  'use strict';

  const XX = (root.XiuxianGame = root.XiuxianGame || {});
  const STATES = XX.STATES;

  const $ = (id) => document.getElementById(id);

  let engine = null;
  let dialogLines = [];
  let dialogIdx = 0;
  let activeDrawerTab = 'realms';
  let previewRaf = 0;

  function showToast(msg, color) {
    const area = $('toastArea');
    if (!area) return;
    const el = document.createElement('div');
    el.className = 'toast-item';
    el.textContent = msg;
    el.style.color = color || '#ffe280';
    area.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.3s';
      setTimeout(() => el.remove(), 320);
    }, 2600);
  }

  function updateToolbarLabels() {
    if (!engine) return;
    $('btnAudio').textContent = '音律：' + (engine.audio.muted ? '关' : '开');
    const tc = XX.TIME_CONFIG[engine.lighting.timePreset];
    $('btnTime').textContent = '时辰：' + (tc ? tc.label : '暮色华灯');
    const btnGfx = $('btnGfx');
    if (engine.gfxMode === 'webgl2') {
      btnGfx.textContent = '画质：高(WebGL2)';
      btnGfx.title = '点击切换至 2D 兼容模式';
    } else {
      btnGfx.textContent = '画质：兼容(2D)';
      btnGfx.title =
        engine.gfxFallbackReason === 'security-error'
          ? '当前 file:// 环境自动降级为 2D 兼容模式'
          : engine.gfxFallbackReason === 'no-webgl2'
          ? '当前浏览器不支持 WebGL2，已启用 2D 兼容模式'
          : '点击尝试切换至 WebGL2 高画质模式';
    }
  }

  function syncOverlays(st) {
    $('titleOverlay').classList.toggle('hidden', st !== STATES.TITLE);
    $('dialogOverlay').classList.toggle('hidden', st !== STATES.DIALOG);
    $('pauseOverlay').classList.toggle('hidden', st !== STATES.PAUSED);
    $('ascendOverlay').classList.toggle('hidden', st !== STATES.ASCENSION_END);
    $('drawerBackdrop').classList.toggle('hidden', st !== STATES.DRAWER);

    if (st === STATES.DRAWER) {
      renderDrawer();
    } else if (previewRaf) {
      cancelAnimationFrame(previewRaf);
      previewRaf = 0;
    }
    updateToolbarLabels();
  }

  function renderDialogLine() {
    $('dialogText').textContent = dialogLines[dialogIdx] || '';
    $('btnDialogNext').textContent = dialogIdx < dialogLines.length - 1 ? '下一句' : '知道了';
  }

  function openDrawer(tab) {
    if (!engine) return;
    if (tab) activeDrawerTab = tab;
    if (engine.state === STATES.DRAWER) {
      if (!tab) {
        engine.setState(STATES.PLAYING);
      } else {
        renderDrawer();
      }
      return;
    }
    if (engine.state === STATES.PLAYING || engine.state === STATES.PAUSED) {
      engine.setState(STATES.DRAWER);
    }
  }

  function renderDrawer() {
    const body = $('drawerBody');
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === activeDrawerTab);
    });
    if (previewRaf) {
      cancelAnimationFrame(previewRaf);
      previewRaf = 0;
    }

    if (activeDrawerTab === 'realms') {
      const p = engine.player;
      const cards = XX.CULTIVATION_REALMS.map((r) => {
        const isCurrent = r.index === p.realmIndex;
        const done = r.index < p.realmIndex;
        const cls = isCurrent ? 'card current' : r.playable ? 'card' : 'card locked';
        const status = isCurrent ? '当前' : done ? '已证' : r.playable ? '待破境' : `Phase ${r.phase}`;
        return `
          <div class="${cls}">
            <div class="card-title">
              <span>${r.index}. ${r.name}</span>
              <span class="badge">${status}</span>
            </div>
            <div class="muted">造型：${r.outfitLabel}</div>
            <div class="muted">光环：${r.auraLabel}</div>
            <div class="desc-line">${r.unlockText}</div>
          </div>`;
      }).join('');
      body.innerHTML = `<div class="realm-grid">${cards}</div>`;
      return;
    }

    if (activeDrawerTab === 'alchemy') {
      const inv = engine.inventory;
      const p = engine.player;
      const strip = `
        <div class="inv-strip">
          <span>灵石：<strong style="color:#ffe278">${p.spiritStones}</strong></span>
          <span>凝血草：<strong>${inv.herbs.blood_grass || 0}</strong></span>
          <span>青灵草：<strong>${inv.herbs.spirit_grass || 0}</strong></span>
          <span>幽冥草：<strong>${inv.herbs.nether_grass || 0}</strong></span>
          <span>凝露花：<strong>${inv.herbs.dew_flower || 0}</strong></span>
          <span>妖丹残片：<strong style="color:#ffaa66">${inv.materials.demon_shard || 0}</strong></span>
          <span>鬼煞精魄：<strong style="color:#c888ff">${inv.materials.ghost_essence || 0}</strong></span>
        </div>`;
      const cards = XX.RECIPES.map((r) => {
        const check = XX.canCraftRecipe(inv, p.spiritStones, r.id);
        const owned = inv.pills[r.id] || 0;
        const ingText = Object.keys(r.ingredients)
          .map((k) => `${XX.HERB_NAMES[k] || XX.MATERIAL_NAMES[k] || k}×${r.ingredients[k]}`)
          .join(' + ');
        return `
          <div class="card">
            <div class="card-title">
              <span>[${r.hotkey}] ${r.name}</span>
              <span class="badge">持有 ${owned}/${r.maxCarry}</span>
            </div>
            <div class="desc-line">${r.shortDesc}</div>
            <div class="muted">消耗：${ingText} + ${r.stones} 灵石</div>
            <div class="btn-row" style="justify-content:flex-start;margin-top:6px;">
              <button class="jade-btn" data-craft="${r.id}" ${check.ok ? '' : 'disabled style="opacity:0.45;cursor:not-allowed;"'}>${check.ok ? '开炉炼制' : check.reason}</button>
              <button class="tb-btn" data-usepill="${r.id}" ${owned > 0 ? '' : 'disabled style="opacity:0.45;cursor:not-allowed;"'}>服用</button>
            </div>
          </div>`;
      }).join('');
      body.innerHTML = strip + `<div class="alchemy-grid">${cards}</div>`;
      body.querySelectorAll('[data-craft]').forEach((btn) => {
        btn.onclick = () => { engine.craftPill(btn.dataset.craft); renderDrawer(); };
      });
      body.querySelectorAll('[data-usepill]').forEach((btn) => {
        btn.onclick = () => { engine.usePill(btn.dataset.usepill); renderDrawer(); };
      });
      return;
    }

    // Equipment Tab with live preview canvas
    const p = engine.player;
    const eq = engine.equipment;
    const b = engine.bonuses;
    const slotDefs = [
      { key: 'robe', label: '法衣 / 道袍（切换女角色整套外观与边缘流光）' },
      { key: 'weapon', label: '本命飞剑（独立悬剑 PNG + 挥砍/剑气色板）' },
      { key: 'relic', label: '护身法宝（独立悬浮法器 + WebGL2 自发光泛光）' },
    ];
    const groupsHtml = slotDefs
      .map((sd) => {
        const items = XX.listEquipmentBySlot(sd.key);
        const listHtml = items
          .map((it) => {
            const owned = eq.owned.includes(it.id);
            const active = eq.equipped[sd.key] === it.id;
            const col = XX.TIER_COLORS[it.tier] || '#d5ccb8';
            return `
              <div class="equip-item ${active ? 'active' : owned ? '' : 'unowned'}">
                <div class="equip-item-row">
                  <strong style="color:${col};font-size:13px;">${it.name}</strong>
                  <span class="badge" style="color:${col};">${it.tier}</span>
                </div>
                <div class="muted">${it.desc}</div>
                <div class="equip-item-row" style="margin-top:4px;">
                  <span class="muted" style="font-size:11px;">${it.source}</span>
                  ${
                    active
                      ? sd.key === 'relic'
                        ? `<button class="tb-btn" data-unequip-relic="1" style="padding:3px 9px;font-size:11px;">卸下</button>`
                        : `<span class="badge" style="color:#72f2de;">已穿戴</span>`
                      : owned
                      ? `<button class="jade-btn" data-equip="${it.id}" style="padding:3px 10px;font-size:11px;">穿戴</button>`
                      : `<span class="muted" style="font-size:11px;">未获得</span>`
                  }
                </div>
              </div>`;
          })
          .join('');
        return `<div class="slot-group"><h4>${sd.label}</h4><div class="slot-list">${listHtml}</div></div>`;
      })
      .join('');

    body.innerHTML = `
      <div class="equip-layout">
        <div class="equip-preview-box">
          <canvas id="equipPreviewCanvas" width="240" height="250"></canvas>
          <div class="muted" style="text-align:center;">实时立绘预览 · ${XX.getRealmInfo(p.realmIndex, p.subLevel).label}</div>
          <div class="stat-grid">
            <div class="stat-pill">攻击：${p.atk}</div>
            <div class="stat-pill">气血：${p.maxHp}</div>
            <div class="stat-pill">灵力：${p.maxMp}</div>
            <div class="stat-pill">暴击：${Math.round((0.08 + (b.critPct || 0)) * 100)}%</div>
            <div class="stat-pill">减伤：${Math.round((b.drPct || 0) * 100)}%</div>
            <div class="stat-pill">雷抗：${Math.round((b.lightningResistPct || 0) * 100)}%</div>
          </div>
          <div class="muted" style="font-size:11px;">重复掉落自动分解灵石：凡+25 / 灵+60 / 宝+120 / 仙+260</div>
        </div>
        <div class="equip-slots">${groupsHtml}</div>
      </div>`;

    body.querySelectorAll('[data-equip]').forEach((btn) => {
      btn.onclick = () => { engine.equipGear(btn.dataset.equip); renderDrawer(); };
    });
    const unRelic = body.querySelector('[data-unequip-relic]');
    if (unRelic) unRelic.onclick = () => { engine.unequipRelicSlot(); renderDrawer(); };

    const previewCanvas = $('equipPreviewCanvas');
    const tickPreview = () => {
      if (engine.state !== STATES.DRAWER || activeDrawerTab !== 'equip') return;
      engine.elapsed += 0.016;
      engine.renderHeroPreview(previewCanvas);
      previewRaf = requestAnimationFrame(tickPreview);
    };
    tickPreview();
  }

  function screenToWorld(ev) {
    const rect = $('stage').getBoundingClientRect();
    const sx = ((ev.clientX - rect.left) / rect.width) * XX.CANVAS_W;
    const sy = ((ev.clientY - rect.top) / rect.height) * XX.CANVAS_H;
    return { x: sx + engine.camX, y: sy + engine.camY };
  }

  function boot() {
    engine = new XX.XiuxianEngine({
      sceneCanvas: $('sceneCanvas'),
      glCanvas: $('glCanvas'),
      hudCanvas: $('hudCanvas'),
      onStateChange: syncOverlays,
      onDialog: (speaker, lines) => {
        $('dialogSpeaker').textContent = speaker;
        dialogLines = lines;
        dialogIdx = 0;
        renderDialogLine();
      },
      onAscensionEnd: () => {
        const pr = engine.progress;
        $('ascendStats').textContent = `用时 ${Math.round(pr.playSeconds)} 秒 · 斩妖 ${pr.kills} · 渡劫成 ${pr.tribulationWins} / 败 ${pr.tribulationFails}`;
      },
      onToast: showToast,
      onGfxChange: updateToolbarLabels,
    });

    root.__xiuxianEngine = engine;

    engine.init((done, total) => {
      const pct = Math.round((done / Math.max(1, total)) * 100);
      $('loadBar').style.width = pct + '%';
      $('loadText').textContent = `正在加载灵境画卷 (${done}/${total})…`;
      if (done >= total) {
        $('loadWrap').classList.add('hidden');
        $('titleActions').classList.remove('hidden');
        const hasSave = Boolean(root.localStorage && root.localStorage.getItem(XX.SAVE_KEY));
        $('btnContinue').classList.toggle('hidden', !hasSave);
      }
    });

    // Title actions
    $('btnContinue').onclick = () => engine.startPlay();
    $('btnStartNew').onclick = () => engine.newGame();

    // Dialog
    $('btnDialogNext').onclick = () => {
      dialogIdx += 1;
      if (dialogIdx >= dialogLines.length) engine.setState(STATES.PLAYING);
      else renderDialogLine();
    };

    // Pause & Ascension overlays
    $('btnResume').onclick = () => engine.setState(STATES.PLAYING);
    $('btnOpenDrawerFromPause').onclick = () => openDrawer('equip');
    $('btnAscendContinue').onclick = () => engine.setState(STATES.PLAYING);
    $('btnAscendRestart').onclick = () => engine.newGame();

    // Toolbar
    $('btnAudio').onclick = () => {
      engine.audio.unlock();
      engine.audio.setMuted(!engine.audio.muted);
      updateToolbarLabels();
    };
    $('btnTime').onclick = () => {
      const idx = XX.TIME_PRESETS.indexOf(engine.lighting.timePreset);
      engine.setTimePreset(XX.TIME_PRESETS[(idx + 1) % XX.TIME_PRESETS.length]);
      updateToolbarLabels();
    };
    $('btnGfx').onclick = () => {
      engine.setGfxPreference(engine.gfxMode === 'webgl2' ? '2d' : 'webgl2');
      updateToolbarLabels();
    };
    $('btnMeditate').onclick = () => engine.triggerMeditate();
    $('btnDrawer').onclick = () => openDrawer();
    $('btnPause').onclick = () => engine.togglePause();

    // Drawer tabs & close
    $('btnCloseDrawer').onclick = () => engine.setState(STATES.PLAYING);
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.onclick = () => { activeDrawerTab = btn.dataset.tab; renderDrawer(); };
    });

    // Save Modal
    $('btnSave').onclick = () => {
      $('saveFeedback').textContent = '';
      $('saveModal').classList.remove('hidden');
      if (engine.state === STATES.PLAYING) engine.setState(STATES.PAUSED);
    };
    $('btnCloseSave').onclick = () => {
      $('saveModal').classList.add('hidden');
      if (engine.state === STATES.PAUSED) engine.setState(STATES.PLAYING);
    };
    $('btnDoSave').onclick = () => {
      const res = engine._saveNow(false);
      $('saveFeedback').textContent = res.ok ? '已保存至本地浏览器存储。' : (res.reason || res.error || '保存失败');
    };
    $('btnExportSave').onclick = () => {
      $('saveJsonArea').value = engine.saveMgr.exportJson(engine.buildSaveSnapshot());
      $('saveFeedback').textContent = '已生成存档 JSON，可复制备份。';
    };
    $('btnImportSave').onclick = () => {
      const res = engine.saveMgr.importJson($('saveJsonArea').value);
      if (!res.ok) {
        $('saveFeedback').textContent = '导入失败：' + res.error;
        return;
      }
      engine.applySaveData(res.data);
      $('saveFeedback').textContent = '存档导入成功！';
      showToast('存档已成功导入', '#7effea');
    };
    $('btnNewGame').onclick = () => {
      $('saveModal').classList.add('hidden');
      engine.newGame();
    };

    // Canvas mouse input
    const stage = $('stage');
    stage.addEventListener('contextmenu', (ev) => ev.preventDefault());
    stage.addEventListener('mousemove', (ev) => {
      const w = screenToWorld(ev);
      engine.mouseWorldX = w.x;
      engine.mouseWorldY = w.y;
    });
    stage.addEventListener('mousedown', (ev) => {
      if (ev.target.closest('.overlay')) return;
      const w = screenToWorld(ev);
      engine.handleCanvasClick(w.x, w.y, ev.button);
    });

    // Keyboard input
    root.addEventListener('keydown', (ev) => {
      if (ev.target.tagName === 'TEXTAREA' || ev.target.tagName === 'INPUT') return;
      engine.keys[ev.code] = true;

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(ev.code)) {
        ev.preventDefault();
      }
      if (ev.code === 'KeyM') {
        engine.audio.unlock();
        engine.audio.setMuted(!engine.audio.muted);
        updateToolbarLabels();
        return;
      }
      if (ev.code === 'KeyC') {
        openDrawer();
        return;
      }
      if (ev.code === 'KeyP' || ev.code === 'Escape') {
        if (!$('saveModal').classList.contains('hidden')) {
          $('saveModal').classList.add('hidden');
          if (engine.state === STATES.PAUSED) engine.setState(STATES.PLAYING);
        } else {
          engine.togglePause();
        }
        return;
      }
      if (engine.state === STATES.DIALOG && (ev.code === 'Space' || ev.code === 'Enter' || ev.code === 'KeyF')) {
        $('btnDialogNext').click();
        return;
      }
      if (ev.code === 'KeyJ') engine.triggerAttack();
      else if (ev.code === 'KeyK') engine.triggerQiWave();
      else if (ev.code === 'KeyQ') engine.triggerShield();
      else if (ev.code === 'KeyL') engine.triggerLotus();
      else if (ev.code === 'Space') engine.triggerDash();
      else if (ev.code === 'KeyE') engine.triggerMeditate();
      else if (ev.code === 'KeyF') engine.triggerInteract();
      else if (ev.code === 'KeyT') engine.triggerTribulation();
      else if (ev.code === 'Digit1') engine.usePill('heal_pill');
      else if (ev.code === 'Digit2') engine.usePill('qi_pill');
      else if (ev.code === 'Digit3') engine.usePill('foundation_pill');
      else if (ev.code === 'Digit4') engine.usePill('goldcore_pill');
    });
    root.addEventListener('keyup', (ev) => {
      engine.keys[ev.code] = false;
    });

    // Auto-pause when tab loses visibility
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && engine.state === STATES.PLAYING) {
        engine.setState(STATES.PAUSED);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
