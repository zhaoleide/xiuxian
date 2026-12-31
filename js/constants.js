(function (root) {
  'use strict';

  const MG = (root.MarioGame = root.MarioGame || {});

  const TILE = 16;
  const VIEW_W = 400;
  const VIEW_H = 240;
  const VIEW_COLS = VIEW_W / TILE; // 25
  const VIEW_ROWS = VIEW_H / TILE; // 15
  const RENDER_SCALE = 3;
  const CANVAS_W = VIEW_W * RENDER_SCALE; // 1200
  const CANVAS_H = VIEW_H * RENDER_SCALE; // 720
  const FIXED_DT = 1 / 60;
  const MAX_FRAME_DT = 0.1;

  const PHYSICS = {
    WALK_ACCEL: 520,
    RUN_ACCEL: 720,
    AIR_ACCEL: 420,
    WALK_MAX: 115,
    RUN_MAX: 195,
    FRICTION: 760,
    SKID_DECEL: 1150,
    JUMP_VEL_BASE: -355,
    JUMP_VEL_RUN_BONUS: -35,
    GRAVITY_RISE: 920,
    GRAVITY_CUT: 1900,
    GRAVITY_FALL: 1380,
    MAX_FALL: 460,
    COYOTE_TIME: 0.09,
    JUMP_BUFFER: 0.11,
    CORNER_NUDGE_PX: 4,
    STOMP_BOUNCE_LOW: -230,
    STOMP_BOUNCE_HIGH: -350,
    INVULN_TIME: 1.8,
    TRANSFORM_TIME: 0.55,
    STAR_TIME: 10.0,
    ENEMY_SPEED: 38,
    SHELL_SPEED: 235,
    SHELL_KICK_GRACE: 0.15,
    SHELL_WAKE_START: 5.5,
    SHELL_WAKE_DURATION: 1.5,
    MUSHROOM_SPEED: 54,
    FIREBALL_SPEED_X: 255,
    FIREBALL_BOUNCE_Y: -185,
    FIREBALL_GRAVITY: 980,
    MAX_FIREBALLS: 2,
    POWERUP_EMERGE_TIME: 0.45,
    PLAYER_SMALL_W: 12,
    PLAYER_SMALL_H: 15,
    PLAYER_BIG_W: 12,
    PLAYER_BIG_H: 28,
    PLAYER_CROUCH_H: 16,
    GOOMBA_W: 14,
    GOOMBA_H: 14,
    KOOPA_W: 14,
    KOOPA_H: 22,
    SHELL_W: 14,
    SHELL_H: 14,
  };

  const TILES = {
    EMPTY: 0,
    GROUND: 1,
    BRICK: 2,
    QUESTION: 3,
    USED: 4,
    HARD: 5,
    PIPE_TL: 6,
    PIPE_TR: 7,
    PIPE_BL: 8,
    PIPE_BR: 9,
    HIDDEN: 10,
    UG_GROUND: 11,
    UG_BRICK: 12,
  };

  const GAME_STATES = {
    TITLE: 'TITLE',
    LEVEL_INTRO: 'LEVEL_INTRO',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    TRANSFORM: 'TRANSFORM',
    PIPE_WARP: 'PIPE_WARP',
    DYING: 'DYING',
    FLAGPOLE_SLIDE: 'FLAGPOLE_SLIDE',
    CASTLE_WALK: 'CASTLE_WALK',
    STAGE_CLEAR: 'STAGE_CLEAR',
    GAME_OVER: 'GAME_OVER',
  };

  const PLAYER_FORMS = {
    SMALL: 'small',
    BIG: 'big',
    FIRE: 'fire',
  };

  const SCORE_CHAIN = [100, 200, 400, 800, 1000, 2000, 4000, 8000, '1UP'];

  const FLAG_SCORES = [
    { ratio: 0.88, value: 5000 },
    { ratio: 0.65, value: 2000 },
    { ratio: 0.42, value: 800 },
    { ratio: 0.2, value: 400 },
    { ratio: 0.0, value: 100 },
  ];

  const LEVEL_DEFAULTS = {
    TIME: 400,
    HURRY_TIME: 100,
    START_LIVES: 3,
    WORLD_LABEL: '1-1',
  };

  function isSolidTile(id) {
    return id !== TILES.EMPTY && id !== TILES.HIDDEN;
  }

  function isPipeTopTile(id) {
    return id === TILES.PIPE_TL || id === TILES.PIPE_TR;
  }

  function isPipeTile(id) {
    return (
      id === TILES.PIPE_TL ||
      id === TILES.PIPE_TR ||
      id === TILES.PIPE_BL ||
      id === TILES.PIPE_BR
    );
  }

  function isBreakableTile(id) {
    return id === TILES.BRICK || id === TILES.UG_BRICK;
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function aabbOverlap(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  MG.TILE = TILE;
  MG.VIEW_W = VIEW_W;
  MG.VIEW_H = VIEW_H;
  MG.VIEW_COLS = VIEW_COLS;
  MG.VIEW_ROWS = VIEW_ROWS;
  MG.RENDER_SCALE = RENDER_SCALE;
  MG.CANVAS_W = CANVAS_W;
  MG.CANVAS_H = CANVAS_H;
  MG.FIXED_DT = FIXED_DT;
  MG.MAX_FRAME_DT = MAX_FRAME_DT;
  MG.PHYSICS = PHYSICS;
  MG.TILES = TILES;
  MG.GAME_STATES = GAME_STATES;
  MG.PLAYER_FORMS = PLAYER_FORMS;
  MG.SCORE_CHAIN = SCORE_CHAIN;
  MG.FLAG_SCORES = FLAG_SCORES;
  MG.LEVEL_DEFAULTS = LEVEL_DEFAULTS;
  MG.isSolidTile = isSolidTile;
  MG.isPipeTopTile = isPipeTopTile;
  MG.isPipeTile = isPipeTile;
  MG.isBreakableTile = isBreakableTile;
  MG.clamp = clamp;
  MG.aabbOverlap = aabbOverlap;
})(typeof window !== 'undefined' ? window : globalThis);
