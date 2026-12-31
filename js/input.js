(function (root) {
  'use strict';

  const MG = (root.MarioGame = root.MarioGame || {});

  const KEY_MAP = {
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    ArrowDown: 'down',
    KeyS: 'down',
    Space: 'jump',
    ArrowUp: 'jump',
    KeyW: 'jump',
    KeyK: 'jump',
    KeyZ: 'jump',
    ShiftLeft: 'run',
    ShiftRight: 'run',
    KeyJ: 'run',
    KeyX: 'run',
    KeyP: 'pause',
    Escape: 'pause',
    KeyM: 'mute',
    KeyR: 'restart',
    Enter: 'start',
  };

  const PREVENT_DEFAULT_CODES = new Set([
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'ArrowDown',
    'Space',
  ]);

  class InputManager {
    constructor(target) {
      this.target = target || (typeof window !== 'undefined' ? window : null);
      this.held = {
        left: false,
        right: false,
        down: false,
        jump: false,
        run: false,
      };
      this.kbHeld = {
        left: false,
        right: false,
        down: false,
        jump: false,
        run: false,
      };
      this.touchCounts = {
        left: 0,
        right: 0,
        down: 0,
        jump: 0,
        run: 0,
      };
      this.edge = {
        jumpPressed: false,
        firePressed: false,
        pausePressed: false,
        mutePressed: false,
        restartPressed: false,
        startPressed: false,
      };
      this.onAnyGesture = null;
      this._touchResetCallbacks = [];

      this._boundKeyDown = this._onKeyDown.bind(this);
      this._boundKeyUp = this._onKeyUp.bind(this);
      this._boundBlur = this._onBlur.bind(this);

      if (this.target && this.target.addEventListener) {
        this.target.addEventListener('keydown', this._boundKeyDown);
        this.target.addEventListener('keyup', this._boundKeyUp);
        this.target.addEventListener('blur', this._boundBlur);
      }
    }

    _syncHeld(action) {
      this.held[action] = Boolean(this.kbHeld[action] || this.touchCounts[action] > 0);
    }

    _onKeyDown(e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const code = e.code;
      if (PREVENT_DEFAULT_CODES.has(code) && e.preventDefault) {
        e.preventDefault();
      }
      if (this.onAnyGesture) this.onAnyGesture();

      const action = KEY_MAP[code];
      if (!action) return;

      if (action === 'pause') {
        if (!e.repeat) this.edge.pausePressed = true;
        return;
      }
      if (action === 'mute') {
        if (!e.repeat) this.edge.mutePressed = true;
        return;
      }
      if (action === 'restart') {
        if (!e.repeat) this.edge.restartPressed = true;
        return;
      }
      if (action === 'start') {
        if (!e.repeat) this.edge.startPressed = true;
        return;
      }

      const wasDown = this.kbHeld[action];
      this.kbHeld[action] = true;
      this._syncHeld(action);

      if (!e.repeat && !wasDown) {
        if (action === 'jump') this.edge.jumpPressed = true;
        if (action === 'run') this.edge.firePressed = true;
      }
    }

    _onKeyUp(e) {
      const action = KEY_MAP[e.code];
      if (!action) return;
      if (action in this.kbHeld) {
        this.kbHeld[action] = false;
        this._syncHeld(action);
      }
    }

    _onBlur() {
      this.releaseAll();
    }

    releaseAll() {
      for (const k of Object.keys(this.kbHeld)) {
        this.kbHeld[k] = false;
        this.touchCounts[k] = 0;
        this.held[k] = false;
      }
      for (let i = 0; i < this._touchResetCallbacks.length; i++) {
        this._touchResetCallbacks[i]();
      }
      this.clearStepEdges();
      this.clearStartEdges();
    }

    setVirtualInput(action, active, activePointers) {
      if (!(action in this.touchCounts)) return;
      if (this.onAnyGesture && active) this.onAnyGesture();
      const prev = this.touchCounts[action] > 0;
      if (typeof activePointers === 'number') {
        this.touchCounts[action] = Math.max(0, activePointers);
      } else {
        this.touchCounts[action] = active ? 1 : 0;
      }
      this._syncHeld(action);
      if (active && !prev) {
        if (action === 'jump') this.edge.jumpPressed = true;
        if (action === 'run') this.edge.firePressed = true;
      }
    }

    bindTouchPanel(container) {
      if (!container || !container.querySelectorAll) return;
      const buttons = container.querySelectorAll('[data-key]');
      const activeByButton = new Map();

      buttons.forEach((btn) => {
        const key = btn.getAttribute('data-key');
        if (!key) return;
        const ptrSet = new Set();
        activeByButton.set(btn, ptrSet);

        const update = (isPress) => {
          btn.classList.toggle('active', ptrSet.size > 0);
          this.setVirtualInput(key, isPress && ptrSet.size > 0, ptrSet.size);
        };

        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (btn.setPointerCapture) {
            try {
              btn.setPointerCapture(e.pointerId);
            } catch (_) {
              // ignore unsupported capture
            }
          }
          const wasEmpty = ptrSet.size === 0;
          ptrSet.add(e.pointerId);
          update(wasEmpty);
        });

        const release = (e) => {
          if (ptrSet.has(e.pointerId)) {
            ptrSet.delete(e.pointerId);
            update(false);
          }
        };

        btn.addEventListener('pointerup', release);
        btn.addEventListener('pointercancel', release);
        btn.addEventListener('lostpointercapture', release);

        this._touchResetCallbacks.push(() => {
          ptrSet.clear();
          btn.classList.remove('active');
        });
      });
    }

    consumeEdge(name) {
      const val = Boolean(this.edge[name]);
      this.edge[name] = false;
      return val;
    }

    peekEdge(name) {
      return Boolean(this.edge[name]);
    }

    clearStepEdges() {
      this.edge.jumpPressed = false;
      this.edge.firePressed = false;
    }

    clearStartEdges() {
      this.edge.startPressed = false;
    }

    destroy() {
      if (this.target && this.target.removeEventListener) {
        this.target.removeEventListener('keydown', this._boundKeyDown);
        this.target.removeEventListener('keyup', this._boundKeyUp);
        this.target.removeEventListener('blur', this._boundBlur);
      }
    }
  }

  MG.InputManager = InputManager;
})(typeof window !== 'undefined' ? window : globalThis);
