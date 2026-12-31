(function () {
  'use strict';

  const MG = window.MarioGame;
  const canvas = document.getElementById('gameCanvas');
  const touchControls = document.getElementById('touchControls');

  const btnMute = document.getElementById('btnMute');
  const btnPause = document.getElementById('btnPause');
  const btnRestart = document.getElementById('btnRestart');
  const btnFx = document.getElementById('btnFx');
  const btnTouch = document.getElementById('btnTouch');

  const input = new MG.InputManager(window);
  const audio = new MG.AudioEngine();
  const sprites = new MG.SpriteBank();
  const lighting = new MG.LightingSystem();

  input.onAnyGesture = () => {
    audio.unlock();
  };

  if (touchControls) {
    input.bindTouchPanel(touchControls);
  }

  function syncMuteUi() {
    if (!btnMute) return;
    btnMute.setAttribute('aria-pressed', audio.muted ? 'true' : 'false');
    const lbl = btnMute.querySelector('.btn-label');
    if (lbl) lbl.textContent = audio.muted ? '音效: 关' : '音效: 开';
  }

  function syncPauseUi(state) {
    if (!btnPause) return;
    const isPaused = state === MG.GAME_STATES.PAUSED;
    btnPause.setAttribute('aria-pressed', isPaused ? 'true' : 'false');
    const lbl = btnPause.querySelector('.btn-label');
    if (lbl) lbl.textContent = isPaused ? '继续' : '暂停';
  }

  const engine = new MG.GameEngine({
    canvas,
    input,
    audio,
    sprites,
    lighting,
    onStateChange: (state) => {
      syncMuteUi();
      syncPauseUi(state);
    },
  });

  if (btnMute) {
    btnMute.addEventListener('click', () => {
      audio.unlock();
      audio.toggleMute();
      syncMuteUi();
      btnMute.blur();
    });
  }

  if (btnPause) {
    btnPause.addEventListener('click', () => {
      audio.unlock();
      engine.togglePause();
      syncPauseUi(engine.state);
      btnPause.blur();
    });
  }

  if (btnRestart) {
    btnRestart.addEventListener('click', () => {
      audio.unlock();
      engine.startNewGame(false);
      btnRestart.blur();
    });
  }

  if (btnFx) {
    let fxOn = true;
    try {
      const saved = localStorage.getItem('super_storybook_fx');
      if (saved === '0') fxOn = false;
    } catch (_) {
      fxOn = true;
    }
    const applyFx = () => {
      engine.setFxEnabled(fxOn);
      btnFx.setAttribute('aria-pressed', fxOn ? 'true' : 'false');
      const lbl = btnFx.querySelector('.btn-label');
      if (lbl) lbl.textContent = fxOn ? '光影特效: 开' : '光影特效: 关';
    };
    applyFx();
    btnFx.addEventListener('click', () => {
      fxOn = !fxOn;
      try {
        localStorage.setItem('super_storybook_fx', fxOn ? '1' : '0');
      } catch (_) {
        // ignore
      }
      applyFx();
      btnFx.blur();
    });
  }

  if (btnTouch && touchControls) {
    const isCoarse =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    if (isCoarse) {
      touchControls.classList.add('visible');
      btnTouch.setAttribute('aria-pressed', 'true');
    }
    btnTouch.addEventListener('click', () => {
      const visible = touchControls.classList.toggle('visible');
      btnTouch.setAttribute('aria-pressed', visible ? 'true' : 'false');
      btnTouch.blur();
    });
  }

  // Click/tap canvas on title/gameover/clear to start cleanly
  if (canvas) {
    canvas.addEventListener('pointerdown', () => {
      audio.unlock();
      if (
        engine.state === MG.GAME_STATES.TITLE ||
        engine.state === MG.GAME_STATES.GAME_OVER ||
        (engine.state === MG.GAME_STATES.STAGE_CLEAR && engine.clearTimePhase === 'done')
      ) {
        engine.startNewGame(false);
      }
    });
  }

  // Auto-pause when tab is hidden
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      input.releaseAll();
      if (
        engine.state === MG.GAME_STATES.PLAYING ||
        engine.state === MG.GAME_STATES.TRANSFORM ||
        engine.state === MG.GAME_STATES.PIPE_WARP
      ) {
        engine.togglePause();
      }
    }
  });

  syncMuteUi();
  syncPauseUi(engine.state);
  engine.render();
  engine.startLoop();

  // Lightweight handle for automated testing & inspection
  window.__gameEngine = engine;
})();
