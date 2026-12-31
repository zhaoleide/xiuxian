(function (root) {
  'use strict';

  const MG = (root.MarioGame = root.MarioGame || {});
  const TILE = MG.TILE;
  const P = MG.PHYSICS;
  const T = MG.TILES;
  const FORMS = MG.PLAYER_FORMS;

  function getTile(scene, c, r) {
    if (c < 0 || c >= scene.cols) return T.EMPTY;
    if (r < 0) return T.EMPTY;
    if (r >= scene.rows) return T.EMPTY;
    return scene.grid[r][c];
  }

  function isSolidAt(scene, c, r) {
    return MG.isSolidTile(getTile(scene, c, r));
  }

  function createPlayer(x, bottomY) {
    const h = P.PLAYER_SMALL_H;
    return {
      x,
      y: bottomY - h,
      w: P.PLAYER_SMALL_W,
      h,
      vx: 0,
      vy: 0,
      facing: 1, // 1 right, -1 left
      form: FORMS.SMALL,
      grounded: false,
      crouching: false,
      skidding: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      invulnTimer: 0,
      starTimer: 0,
      fireCooldown: 0,
      stompCombo: 0,
      runAnim: 0,
      climbAnim: 0,
      dead: false,
      deathTimer: 0,
    };
  }

  function setPlayerForm(player, newForm, scene) {
    const oldBottom = player.y + player.h;
    const oldH = player.h;
    player.form = newForm;
    if (newForm === FORMS.SMALL) {
      player.crouching = false;
      player.w = P.PLAYER_SMALL_W;
      player.h = P.PLAYER_SMALL_H;
    } else {
      player.w = P.PLAYER_BIG_W;
      player.h = player.crouching ? P.PLAYER_CROUCH_H : P.PLAYER_BIG_H;
    }
    player.y = oldBottom - player.h;
    // Prevent head clipping into overhead solid tile when growing mid-air under bricks
    if (scene && player.h > oldH) {
      const c0 = Math.floor((player.x + 0.5) / TILE);
      const c1 = Math.floor((player.x + player.w - 0.5) / TILE);
      const rTop = Math.floor(player.y / TILE);
      let blockedTop = false;
      for (let c = c0; c <= c1; c++) {
        if (isSolidAt(scene, c, rTop)) {
          blockedTop = true;
          break;
        }
      }
      if (blockedTop) {
        const pushedY = (rTop + 1) * TILE;
        const rBot = Math.floor((pushedY + player.h - 0.5) / TILE);
        let blockedBot = false;
        for (let c = c0; c <= c1; c++) {
          if (isSolidAt(scene, c, rBot)) {
            blockedBot = true;
            break;
          }
        }
        if (!blockedBot) {
          player.y = pushedY;
        }
      }
    }
  }

  function setPlayerCrouch(player, scene, crouch) {
    if (player.form === FORMS.SMALL) {
      player.crouching = false;
      return;
    }
    if (crouch === player.crouching) return;
    const oldBottom = player.y + player.h;
    if (crouch) {
      player.crouching = true;
      player.h = P.PLAYER_CROUCH_H;
      player.y = oldBottom - player.h;
    } else {
      // Check headroom before standing back up
      const targetH = P.PLAYER_BIG_H;
      const targetY = oldBottom - targetH;
      const c0 = Math.floor((player.x + 0.5) / TILE);
      const c1 = Math.floor((player.x + player.w - 0.5) / TILE);
      const rTop = Math.floor(targetY / TILE);
      let blocked = false;
      for (let c = c0; c <= c1; c++) {
        if (isSolidAt(scene, c, rTop)) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        player.crouching = false;
        player.h = targetH;
        player.y = targetY;
      }
    }
  }

  function findStandingWarp(player, scene) {
    if (!player.grounded || !scene.warps || scene.warps.length === 0) return null;
    const footR = Math.floor((player.y + player.h + 1) / TILE);
    const centerX = player.x + player.w * 0.5;
    for (let i = 0; i < scene.warps.length; i++) {
      const w = scene.warps[i];
      if (w.dir !== 'down') continue;
      if (footR !== w.topRow) continue;
      const leftEdge = w.col * TILE + 2;
      const rightEdge = (w.colEnd + 1) * TILE - 2;
      if (centerX >= leftEdge && centerX <= rightEdge) {
        return w;
      }
    }
    return null;
  }

  function updatePlayerPhysics(player, input, scene, dt, callbacks) {
    const held = input.held;
    const jumpPressed = input.consumeEdge('jumpPressed');
    const firePressed = input.consumeEdge('firePressed');

    // Timers
    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    if (player.starTimer > 0) {
      player.starTimer = Math.max(0, player.starTimer - dt);
      if (player.starTimer === 0 && callbacks && callbacks.onStarEnd) {
        callbacks.onStarEnd();
      }
    }
    if (player.fireCooldown > 0) player.fireCooldown = Math.max(0, player.fireCooldown - dt);

    // Coyote & Jump Buffer
    if (player.grounded) {
      player.coyoteTimer = P.COYOTE_TIME;
      player.stompCombo = 0;
    } else {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }

    if (jumpPressed) {
      player.jumpBufferTimer = P.JUMP_BUFFER;
    } else {
      player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
    }

    // Crouch / Pipe warp down
    if (player.grounded && held.down) {
      const warp = findStandingWarp(player, scene);
      if (warp && callbacks && callbacks.onEnterWarp) {
        callbacks.onEnterWarp(warp);
        return;
      }
      setPlayerCrouch(player, scene, true);
    } else if (player.crouching) {
      setPlayerCrouch(player, scene, false);
    }

    // Horizontal movement
    const wantLeft = held.left && !(player.crouching && player.grounded);
    const wantRight = held.right && !(player.crouching && player.grounded);
    const moveDir = (wantRight ? 1 : 0) - (wantLeft ? 1 : 0);
    const running = held.run && !player.crouching;
    const maxSpeed = running ? P.RUN_MAX : P.WALK_MAX;
    player.skidding = false;

    if (moveDir !== 0) {
      const turning = player.vx !== 0 && Math.sign(player.vx) !== moveDir;
      const overMaxSameDir = !turning && Math.abs(player.vx) > maxSpeed;

      if (overMaxSameDir) {
        // Do not keep accelerating past maxSpeed; glide smoothly down when releasing run
        const drop = P.FRICTION * dt * 0.7;
        if (Math.abs(player.vx) - drop <= maxSpeed) {
          player.vx = moveDir * maxSpeed;
        } else {
          player.vx -= moveDir * drop;
        }
        if (player.grounded) player.facing = moveDir;
      } else if (player.grounded) {
        if (turning && Math.abs(player.vx) > 45) {
          player.skidding = true;
          player.vx += moveDir * P.SKID_DECEL * dt;
          if (callbacks && callbacks.onSkidDust && Math.random() < 0.45) {
            callbacks.onSkidDust(player.x + player.w * 0.5, player.y + player.h);
          }
        } else {
          const accel = running ? P.RUN_ACCEL : P.WALK_ACCEL;
          player.vx += moveDir * accel * dt;
        }
        player.facing = moveDir;
      } else {
        player.vx += moveDir * P.AIR_ACCEL * dt;
        // Classic air facing matches intended input lightly
        if (turning && Math.abs(player.vx) < 25) {
          player.facing = moveDir;
        }
      }

      if (!turning && !overMaxSameDir && Math.abs(player.vx) > maxSpeed) {
        player.vx = moveDir * maxSpeed;
      }
    } else {
      if (player.grounded) {
        if (Math.abs(player.vx) <= P.FRICTION * dt) {
          player.vx = 0;
        } else {
          player.vx -= Math.sign(player.vx) * P.FRICTION * dt;
        }
      } else {
        const airDrag = 110 * dt;
        if (Math.abs(player.vx) <= airDrag) {
          player.vx = 0;
        } else {
          player.vx -= Math.sign(player.vx) * airDrag;
        }
      }
    }

    // Fireball shoot
    if (firePressed && player.form === FORMS.FIRE && player.fireCooldown <= 0) {
      if (callbacks && callbacks.onShootFireball) {
        if (callbacks.onShootFireball(player)) {
          player.fireCooldown = 0.2;
        }
      }
    }

    // Jump execution (supports coyote time + jump buffer)
    if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
      const speedRatio = MG.clamp(Math.abs(player.vx) / P.RUN_MAX, 0, 1);
      player.vy = P.JUMP_VEL_BASE + P.JUMP_VEL_RUN_BONUS * speedRatio;
      player.grounded = false;
      player.coyoteTimer = 0;
      player.jumpBufferTimer = 0;
      if (callbacks && callbacks.onJump) {
        callbacks.onJump(player.form !== FORMS.SMALL);
      }
    }

    // Variable gravity
    let gravity;
    if (player.vy < 0) {
      gravity = held.jump ? P.GRAVITY_RISE : P.GRAVITY_CUT;
    } else {
      gravity = P.GRAVITY_FALL;
    }
    player.vy = Math.min(P.MAX_FALL, player.vy + gravity * dt);

    // --- Axis X move + collide (Y inset 0.5px prevents floor seam snags) ---
    player.x += player.vx * dt;
    if (player.x < 0) {
      player.x = 0;
      player.vx = 0;
    } else if (player.x + player.w > scene.width) {
      player.x = scene.width - player.w;
      player.vx = 0;
    }

    const rTopX = Math.floor((player.y + 0.5) / TILE);
    const rBotX = Math.floor((player.y + player.h - 0.5) / TILE);
    if (player.vx > 0) {
      const cRight = Math.floor((player.x + player.w) / TILE);
      for (let r = rTopX; r <= rBotX; r++) {
        if (isSolidAt(scene, cRight, r)) {
          player.x = cRight * TILE - player.w;
          player.vx = 0;
          break;
        }
      }
    } else if (player.vx < 0) {
      const cLeft = Math.floor(player.x / TILE);
      for (let r = rTopX; r <= rBotX; r++) {
        if (isSolidAt(scene, cLeft, r)) {
          player.x = (cLeft + 1) * TILE;
          player.vx = 0;
          break;
        }
      }
    }

    // --- Axis Y move + collide (X inset 0.5px prevents wall seam snags) ---
    const wasGrounded = player.grounded;
    const prevY = player.y;
    player.grounded = false;
    player.y += player.vy * dt;

    const cLeftY = Math.floor((player.x + 0.5) / TILE);
    const cRightY = Math.floor((player.x + player.w - 0.5) / TILE);

    if (player.vy >= 0) {
      const rBot = Math.floor((player.y + player.h) / TILE);
      for (let c = cLeftY; c <= cRightY; c++) {
        if (isSolidAt(scene, c, rBot)) {
          player.y = rBot * TILE - player.h;
          if (!wasGrounded && player.vy > 220 && callbacks && callbacks.onLandDust) {
            callbacks.onLandDust(player.x + player.w * 0.5, player.y + player.h);
          }
          player.vy = 0;
          player.grounded = true;
          break;
        }
      }
    } else {
      // Moving upward: support hidden blocks from below + corner nudge + single nearest block bump
      const rTop = Math.floor(player.y / TILE);
      const hits = [];
      for (let c = cLeftY; c <= cRightY; c++) {
        const tile = getTile(scene, c, rTop);
        if (MG.isSolidTile(tile)) {
          hits.push({ c, r: rTop, tile });
        } else if (tile === T.HIDDEN && prevY >= (rTop + 1) * TILE - 1) {
          hits.push({ c, r: rTop, tile });
        }
      }

      if (hits.length > 0) {
        // Corner nudge forgiveness: only when hitting a single edge block by <= CORNER_NUDGE_PX
        if (hits.length === 1 && hits[0].tile !== T.HIDDEN) {
          const b = hits[0];
          const bLeft = b.c * TILE;
          const bRight = bLeft + TILE;
          const overlapLeft = player.x + player.w - bLeft;
          const overlapRight = bRight - player.x;
          if (overlapLeft > 0 && overlapLeft <= P.CORNER_NUDGE_PX && !isSolidAt(scene, b.c - 1, rTop)) {
            player.x = bLeft - player.w - 0.1;
            hits.length = 0;
          } else if (overlapRight > 0 && overlapRight <= P.CORNER_NUDGE_PX && !isSolidAt(scene, b.c + 1, rTop)) {
            player.x = bRight + 0.1;
            hits.length = 0;
          }
        }
      }

      if (hits.length > 0) {
        // Choose nearest block center to player center (so seam hits only trigger one brick)
        const pCenter = player.x + player.w * 0.5;
        hits.sort((a, b) => Math.abs((a.c + 0.5) * TILE - pCenter) - Math.abs((b.c + 0.5) * TILE - pCenter));
        const target = hits[0];
        player.y = (target.r + 1) * TILE;
        player.vy = 0;
        if (callbacks && callbacks.onHitBlock) {
          callbacks.onHitBlock(target.c, target.r, target.tile);
        }
      }
    }

    // Animation phase
    if (player.grounded && Math.abs(player.vx) > 8) {
      player.runAnim += dt * (4 + Math.abs(player.vx) * 0.065);
    } else if (!player.grounded) {
      // freeze run frame while airborne
    } else {
      player.runAnim = 0;
    }

    // Star sparkle trail
    if (player.starTimer > 0 && callbacks && callbacks.onSparkle && Math.random() < 0.35) {
      callbacks.onSparkle(
        player.x + Math.random() * player.w,
        player.y + Math.random() * player.h
      );
    }
  }

  function createEnemy(spawn) {
    const isKoopa = spawn.type === 'koopa';
    const w = isKoopa ? P.KOOPA_W : P.GOOMBA_W;
    const h = isKoopa ? P.KOOPA_H : P.GOOMBA_H;
    const bottomY = (spawn.row + 1) * TILE;
    return {
      type: spawn.type,
      x: spawn.col * TILE + (TILE - w) * 0.5,
      y: bottomY - h,
      w,
      h,
      vx: -P.ENEMY_SPEED,
      vy: 0,
      facing: -1,
      active: false,
      dead: false,
      flipped: false,
      state: 'walk', // walk | squashed | shell | shellMoving
      timer: 0,
      kickGraceTimer: 0,
      shellCombo: 0,
      anim: 0,
      remove: false,
    };
  }

  function updateEnemy(e, scene, dt, cameraX) {
    if (e.remove) return;

    if (!e.active) {
      if (e.x < cameraX + MG.VIEW_W + 48 && e.x + e.w > cameraX - 96) {
        e.active = true;
      } else {
        return;
      }
    }

    if (e.kickGraceTimer > 0) {
      e.kickGraceTimer = Math.max(0, e.kickGraceTimer - dt);
    }

    if (e.state === 'squashed') {
      e.timer -= dt;
      if (e.timer <= 0) e.remove = true;
      return;
    }

    if (e.flipped) {
      e.vy = Math.min(P.MAX_FALL, e.vy + P.GRAVITY_FALL * dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.y > scene.pitDeathY + 40) e.remove = true;
      return;
    }

    // Idle shell wake-up countdown
    if (e.state === 'shell') {
      e.timer += dt;
      if (e.timer >= P.SHELL_WAKE_START + P.SHELL_WAKE_DURATION) {
        const bottomY = e.y + e.h;
        e.state = 'walk';
        e.h = P.KOOPA_H;
        e.y = bottomY - e.h;
        e.vx = e.facing * P.ENEMY_SPEED;
        e.timer = 0;
      }
      // Still apply gravity so shell falls if kicked off ledge
      e.vy = Math.min(P.MAX_FALL, e.vy + P.GRAVITY_FALL * dt);
      e.y += e.vy * dt;
      const c0 = Math.floor((e.x + 0.5) / TILE);
      const c1 = Math.floor((e.x + e.w - 0.5) / TILE);
      const rBot = Math.floor((e.y + e.h) / TILE);
      for (let c = c0; c <= c1; c++) {
        if (isSolidAt(scene, c, rBot)) {
          e.y = rBot * TILE - e.h;
          e.vy = 0;
          break;
        }
      }
      if (e.y > scene.pitDeathY) e.remove = true;
      return;
    }

    // Walking or moving shell
    e.anim += dt * (e.state === 'shellMoving' ? 14 : 6);
    e.vy = Math.min(P.MAX_FALL, e.vy + P.GRAVITY_FALL * dt);

    // Axis X
    e.x += e.vx * dt;
    if (e.x < 0) {
      e.x = 0;
      e.vx = Math.abs(e.vx);
      e.facing = 1;
    } else if (e.x + e.w > scene.width) {
      e.x = scene.width - e.w;
      e.vx = -Math.abs(e.vx);
      e.facing = -1;
    }

    const rTop = Math.floor((e.y + 0.5) / TILE);
    const rBot = Math.floor((e.y + e.h - 0.5) / TILE);
    let wallBounced = false;
    if (e.vx > 0) {
      const cR = Math.floor((e.x + e.w) / TILE);
      for (let r = rTop; r <= rBot; r++) {
        if (isSolidAt(scene, cR, r)) {
          e.x = cR * TILE - e.w;
          e.vx = -Math.abs(e.vx);
          e.facing = -1;
          wallBounced = true;
          break;
        }
      }
    } else if (e.vx < 0) {
      const cL = Math.floor(e.x / TILE);
      for (let r = rTop; r <= rBot; r++) {
        if (isSolidAt(scene, cL, r)) {
          e.x = (cL + 1) * TILE;
          e.vx = Math.abs(e.vx);
          e.facing = 1;
          wallBounced = true;
          break;
        }
      }
    }

    // Axis Y
    e.y += e.vy * dt;
    const cL2 = Math.floor((e.x + 0.5) / TILE);
    const cR2 = Math.floor((e.x + e.w - 0.5) / TILE);
    if (e.vy >= 0) {
      const rB = Math.floor((e.y + e.h) / TILE);
      for (let c = cL2; c <= cR2; c++) {
        if (isSolidAt(scene, c, rB)) {
          e.y = rB * TILE - e.h;
          e.vy = 0;
          break;
        }
      }
    }

    if (e.y > scene.pitDeathY) {
      e.remove = true;
    }
    return wallBounced;
  }

  function createPowerup(type, col, row) {
    const startY = row * TILE;
    return {
      type, // 'mushroom' | 'oneUp' | 'flower' | 'star'
      x: col * TILE + 1,
      y: startY,
      w: 14,
      h: 14,
      vx: type === 'flower' ? 0 : P.MUSHROOM_SPEED,
      vy: type === 'star' ? -200 : 0,
      emerging: true,
      emergeProgress: 0,
      originY: startY,
      anim: 0,
      remove: false,
    };
  }

  function updatePowerup(p, scene, dt) {
    if (p.remove) return;
    p.anim += dt * 10;

    if (p.emerging) {
      p.emergeProgress += dt / P.POWERUP_EMERGE_TIME;
      if (p.emergeProgress >= 1) {
        p.emergeProgress = 1;
        p.emerging = false;
        p.y = p.originY - TILE + 1;
      } else {
        p.y = p.originY - p.emergeProgress * (TILE - 1);
      }
      return;
    }

    if (p.type === 'flower') return;

    p.vy = Math.min(P.MAX_FALL, p.vy + P.GRAVITY_FALL * dt);

    // X
    p.x += p.vx * dt;
    if (p.x < 0) {
      p.x = 0;
      p.vx = Math.abs(p.vx);
    } else if (p.x + p.w > scene.width) {
      p.x = scene.width - p.w;
      p.vx = -Math.abs(p.vx);
    }
    const rTop = Math.floor((p.y + 0.5) / TILE);
    const rBot = Math.floor((p.y + p.h - 0.5) / TILE);
    if (p.vx > 0) {
      const cR = Math.floor((p.x + p.w) / TILE);
      for (let r = rTop; r <= rBot; r++) {
        if (isSolidAt(scene, cR, r)) {
          p.x = cR * TILE - p.w;
          p.vx = -Math.abs(p.vx);
          break;
        }
      }
    } else if (p.vx < 0) {
      const cL = Math.floor(p.x / TILE);
      for (let r = rTop; r <= rBot; r++) {
        if (isSolidAt(scene, cL, r)) {
          p.x = (cL + 1) * TILE;
          p.vx = Math.abs(p.vx);
          break;
        }
      }
    }

    // Y
    p.y += p.vy * dt;
    const cL2 = Math.floor((p.x + 0.5) / TILE);
    const cR2 = Math.floor((p.x + p.w - 0.5) / TILE);
    if (p.vy >= 0) {
      const rB = Math.floor((p.y + p.h) / TILE);
      for (let c = cL2; c <= cR2; c++) {
        if (isSolidAt(scene, c, rB)) {
          p.y = rB * TILE - p.h;
          p.vy = p.type === 'star' ? -245 : 0;
          break;
        }
      }
    }
    if (p.y > scene.pitDeathY) p.remove = true;
  }

  function createFireball(x, y, dir) {
    return {
      x,
      y,
      w: 8,
      h: 8,
      vx: dir * P.FIREBALL_SPEED_X,
      vy: 30,
      anim: 0,
      remove: false,
      pop: false,
      popTimer: 0,
    };
  }

  function updateFireball(f, scene, dt, cameraX) {
    if (f.remove) return;
    if (f.pop) {
      f.popTimer += dt;
      if (f.popTimer >= 0.16) f.remove = true;
      return;
    }

    f.anim += dt * 18;
    f.vy = Math.min(340, f.vy + P.FIREBALL_GRAVITY * dt);

    // X
    f.x += f.vx * dt;
    const rTop = Math.floor((f.y + 1) / TILE);
    const rBot = Math.floor((f.y + f.h - 1) / TILE);
    const checkCol = f.vx > 0 ? Math.floor((f.x + f.w) / TILE) : Math.floor(f.x / TILE);
    for (let r = rTop; r <= rBot; r++) {
      if (isSolidAt(scene, checkCol, r)) {
        f.pop = true;
        f.popTimer = 0;
        return;
      }
    }

    // Y
    f.y += f.vy * dt;
    const cL = Math.floor((f.x + 1) / TILE);
    const cR = Math.floor((f.x + f.w - 1) / TILE);
    if (f.vy > 0) {
      const rB = Math.floor((f.y + f.h) / TILE);
      for (let c = cL; c <= cR; c++) {
        if (isSolidAt(scene, c, rB)) {
          f.y = rB * TILE - f.h;
          f.vy = P.FIREBALL_BOUNCE_Y;
          break;
        }
      }
    } else if (f.vy < 0) {
      const rT = Math.floor(f.y / TILE);
      for (let c = cL; c <= cR; c++) {
        if (isSolidAt(scene, c, rT)) {
          f.pop = true;
          f.popTimer = 0;
          return;
        }
      }
    }

    if (
      f.y > scene.pitDeathY ||
      f.x < cameraX - 48 ||
      f.x > cameraX + MG.VIEW_W + 48
    ) {
      f.remove = true;
    }
  }

  MG.getTile = getTile;
  MG.isSolidAt = isSolidAt;
  MG.createPlayer = createPlayer;
  MG.setPlayerForm = setPlayerForm;
  MG.setPlayerCrouch = setPlayerCrouch;
  MG.findStandingWarp = findStandingWarp;
  MG.updatePlayerPhysics = updatePlayerPhysics;
  MG.createEnemy = createEnemy;
  MG.updateEnemy = updateEnemy;
  MG.createPowerup = createPowerup;
  MG.updatePowerup = updatePowerup;
  MG.createFireball = createFireball;
  MG.updateFireball = updateFireball;
})(typeof window !== 'undefined' ? window : globalThis);
