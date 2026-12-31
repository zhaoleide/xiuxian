(function () {
  'use strict';

  const WX = window.WuxiaGame;
  const canvas = document.getElementById('gameCanvas');
  const btnMute = document.getElementById('btnMute');
  const btnTime = document.getElementById('btnTime');
  const btnPause = document.getElementById('btnPause');
  const btnRestart = document.getElementById('btnRestart');

  const audio = new WX.WuxiaAudio();
  const lighting = new WX.WuxiaLighting();
  let engine = null;

  const art = new WX.ArtBank(() => {
    if (engine) engine.render();
  });

  try {
    const savedTime = localStorage.getItem('wuxia_time_preset');
    if (savedTime && WX.TIME_CONFIG[savedTime]) lighting.setPreset(savedTime);
  } catch (_) {
    // ignore
  }

  engine = new WX.WuxiaEngine({
    canvas,
    audio,
    art,
    lighting,
    onStateChange: syncUi,
  });

  function syncUi() {
    if (btnMute) {
      btnMute.setAttribute('aria-pressed', audio.muted ? 'true' : 'false');
      const lbl = btnMute.querySelector('.btn-label');
      if (lbl) lbl.textContent = audio.muted ? '琴音: 关' : '琴音: 开';
    }
    if (btnTime) {
      const cfg = WX.TIME_CONFIG[lighting.preset];
      const lbl = btnTime.querySelector('.btn-label');
      if (lbl && cfg) lbl.textContent = '时辰: ' + cfg.label;
    }
    if (btnPause) {
      const isPaused = engine.state === WX.STATES.PAUSED;
      btnPause.setAttribute('aria-pressed', isPaused ? 'true' : 'false');
      const lbl = btnPause.querySelector('.btn-label');
      if (lbl) lbl.textContent = isPaused ? '继续' : '暂停';
    }
  }

  function toCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * WX.CANVAS_W,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * WX.CANVAS_H,
    };
  }

  window.addEventListener('keydown', (e) => engine.onKeyDown(e.code, e));
  window.addEventListener('keyup', (e) => engine.onKeyUp(e.code));
  window.addEventListener('blur', () => engine.releaseAllKeys());

  if (canvas) {
    canvas.addEventListener('pointerdown', (e) => {
      const pt = toCanvasCoords(e);
      engine.onPointerDown(pt.x, pt.y, e.button);
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  if (btnMute) {
    btnMute.addEventListener('click', () => {
      audio.unlock();
      audio.toggleMute();
      syncUi();
      btnMute.blur();
    });
  }

  if (btnTime) {
    btnTime.addEventListener('click', () => {
      const next = engine.cycleTimePreset();
      try {
        localStorage.setItem('wuxia_time_preset', next);
      } catch (_) {
        // ignore
      }
      syncUi();
      btnTime.blur();
    });
  }

  if (btnPause) {
    btnPause.addEventListener('click', () => {
      audio.unlock();
      engine.togglePause();
      syncUi();
      btnPause.blur();
    });
  }

  if (btnRestart) {
    btnRestart.addEventListener('click', () => {
      audio.unlock();
      engine.startNewGame();
      syncUi();
      btnRestart.blur();
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      engine.releaseAllKeys();
      if (engine.state === WX.STATES.PLAYING || engine.state === WX.STATES.DIALOG) {
        engine.togglePause();
      }
    }
  });

  syncUi();
  engine.render();
  engine.startLoop();

  window.__wuxiaEngine = engine;
})();
