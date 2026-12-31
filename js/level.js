(function (root) {
  'use strict';

  const MG = (root.MarioGame = root.MarioGame || {});
  const T = MG.TILES;

  function makeGrid(cols, rows, fill) {
    const g = [];
    for (let r = 0; r < rows; r++) {
      const row = new Array(cols).fill(fill || T.EMPTY);
      g.push(row);
    }
    return g;
  }

  function fillRect(grid, c0, r0, w, h, tileId) {
    for (let r = r0; r < r0 + h; r++) {
      if (r < 0 || r >= grid.length) continue;
      for (let c = c0; c < c0 + w; c++) {
        if (c < 0 || c >= grid[0].length) continue;
        grid[r][c] = tileId;
      }
    }
  }

  function placePipe(grid, col, topRow, groundRow) {
    if (topRow < 0 || groundRow > grid.length) return;
    grid[topRow][col] = T.PIPE_TL;
    grid[topRow][col + 1] = T.PIPE_TR;
    for (let r = topRow + 1; r < groundRow; r++) {
      grid[r][col] = T.PIPE_BL;
      grid[r][col + 1] = T.PIPE_BR;
    }
  }

  function placeStairs(grid, startCol, count, groundRow, ascending, tileId) {
    const id = tileId || T.HARD;
    for (let i = 0; i < count; i++) {
      const h = ascending ? i + 1 : count - i;
      fillRect(grid, startCol + i, groundRow - h, 1, h, id);
    }
  }

  function blockKey(c, r) {
    return c + ',' + r;
  }

  function createOverworld() {
    const cols = 212;
    const rows = 15;
    const grid = makeGrid(cols, rows, T.EMPTY);
    const blocks = {}; // key "c,r" -> { type, count, used }

    const setBlock = (c, r, tileId, meta) => {
      grid[r][c] = tileId;
      if (meta) {
        blocks[blockKey(c, r)] = Object.assign({ used: false, count: 1 }, meta);
      }
    };

    // Base ground (rows 13-14)
    fillRect(grid, 0, 13, cols, 2, T.GROUND);

    // Pits (all comfortably jumpable <= 3 tiles wide)
    fillRect(grid, 68, 13, 2, 2, T.EMPTY); // Pit 1 (width 2)
    fillRect(grid, 85, 13, 3, 2, T.EMPTY); // Pit 2 (width 3)
    fillRect(grid, 127, 13, 2, 2, T.EMPTY); // Pit 3 (width 2)
    fillRect(grid, 134, 13, 2, 2, T.EMPTY); // Pit 4 between stair halves (width 2)
    fillRect(grid, 153, 13, 2, 2, T.EMPTY); // Pit 5 between double stairs (width 2)

    // 1. Opening teaching zone (0-27)
    setBlock(16, 9, T.QUESTION, { type: 'coin' });
    setBlock(20, 9, T.BRICK);
    setBlock(21, 9, T.QUESTION, { type: 'powerup' });
    setBlock(22, 9, T.BRICK);
    setBlock(23, 9, T.QUESTION, { type: 'coin' });
    setBlock(24, 9, T.BRICK);
    setBlock(22, 5, T.QUESTION, { type: 'coin' });

    // 2. Pipe progression zone (28-62)
    placePipe(grid, 28, 11, 13); // h=2
    placePipe(grid, 38, 10, 13); // h=3
    placePipe(grid, 46, 9, 13);  // h=4
    placePipe(grid, 57, 9, 13);  // h=4 (Secret warp to bonus underground!)

    // Hidden 1-UP block right of pipe 4
    setBlock(62, 8, T.HIDDEN, { type: 'oneUp' });

    // 3. First pit, multi-coin, star & Koopa shell corridor (63-101)
    setBlock(74, 9, T.BRICK);
    setBlock(75, 9, T.QUESTION, { type: 'powerup' });
    setBlock(76, 9, T.BRICK);
    setBlock(77, 9, T.BRICK);

    // High brick walkway above Pit 2
    for (let c = 79; c <= 85; c++) {
      setBlock(c, 5, T.BRICK);
    }

    // 10-coin brick & hidden star brick right before Koopa parade
    setBlock(89, 9, T.BRICK, { type: 'multiCoin', count: 10 });
    setBlock(94, 9, T.BRICK, { type: 'star' });
    setBlock(95, 9, T.BRICK);

    // 4. Midpoint checkpoint at col 102
    const checkpoint = {
      col: 102,
      row: 13,
      respawnCol: 102,
      respawnRow: 12,
      activated: false,
    };

    // 5. Mid-late platforms & staircases (105-171)
    setBlock(106, 9, T.QUESTION, { type: 'coin' });
    setBlock(108, 9, T.BRICK);
    setBlock(109, 9, T.QUESTION, { type: 'powerup' });
    setBlock(110, 9, T.BRICK);
    setBlock(112, 9, T.QUESTION, { type: 'coin' });

    // Elevated brick line with floating bonus coins
    for (let c = 117; c <= 125; c++) {
      setBlock(c, 5, T.BRICK);
    }

    // Twin stair set 1 (over Pit 4)
    placeStairs(grid, 130, 4, 13, true, T.HARD);
    placeStairs(grid, 136, 4, 13, false, T.HARD);

    // Second mid-late question cluster
    setBlock(142, 9, T.QUESTION, { type: 'coin' });
    setBlock(143, 9, T.BRICK);
    setBlock(144, 9, T.QUESTION, { type: 'powerup' });
    setBlock(145, 9, T.BRICK);

    // Twin stair set 2 (flat top + Pit 5)
    placeStairs(grid, 148, 4, 13, true, T.HARD);
    fillRect(grid, 152, 9, 1, 4, T.HARD);
    placeStairs(grid, 155, 3, 13, false, T.HARD);

    // Return exit pipe from underground bonus room
    placePipe(grid, 158, 11, 13); // h=2

    // 6. Finale staircase (8 steps, 2-tile wide top), flagpole & castle
    placeStairs(grid, 173, 8, 13, true, T.HARD);
    fillRect(grid, 181, 5, 1, 8, T.HARD); // extra top column for easy jump

    // Flagpole pedestal
    grid[12][188] = T.HARD;

    const flagpole = {
      col: 188,
      x: 188 * MG.TILE + 7,
      topY: 2 * MG.TILE,
      baseY: 12 * MG.TILE,
      triggered: false,
      flagY: 2 * MG.TILE + 8,
    };

    const castle = {
      col: 194,
      x: 194 * MG.TILE,
      y: 13 * MG.TILE - 88,
      doorX: 194 * MG.TILE + 48,
      flagRaised: false,
      flagOffset: 0,
    };

    // Enemies
    const enemySpawns = [
      { type: 'goomba', col: 22, row: 12 },
      { type: 'goomba', col: 42, row: 12 },
      { type: 'goomba', col: 51, row: 12 },
      { type: 'goomba', col: 53, row: 12 },
      { type: 'goomba', col: 78, row: 12 },
      { type: 'goomba', col: 81, row: 4 },
      { type: 'koopa', col: 91, row: 12 },
      { type: 'goomba', col: 96, row: 12 },
      { type: 'goomba', col: 98, row: 12 },
      { type: 'goomba', col: 100, row: 12 },
      { type: 'goomba', col: 114, row: 12 },
      { type: 'goomba', col: 116, row: 12 },
      { type: 'goomba', col: 122, row: 4 },
      { type: 'goomba', col: 144, row: 12 },
      { type: 'goomba', col: 162, row: 12 },
      { type: 'goomba', col: 164, row: 12 },
      { type: 'koopa', col: 168, row: 12 },
    ];

    // Floating coins (over arcs and elevated walkways)
    const coins = [
      // Hint above Pit 1
      { col: 68, row: 10 },
      { col: 69, row: 10 },
      // Above high brick walkway
      { col: 80, row: 4 },
      { col: 81, row: 4 },
      { col: 82, row: 4 },
      { col: 83, row: 4 },
      // Above Pit 2
      { col: 86, row: 9 },
      // High bonus arc mid-late
      { col: 118, row: 4 },
      { col: 120, row: 4 },
      { col: 122, row: 4 },
      { col: 124, row: 4 },
      // Above Pit 3
      { col: 127, row: 9 },
      { col: 128, row: 9 },
    ];

    // Parallax scenery (clouds 0.25x, hills 0.5x, bushes 1x)
    const scenery = {
      clouds: [
        { type: 'cloud1', x: 30, y: 36 },
        { type: 'cloud3', x: 140, y: 28 },
        { type: 'cloud2', x: 265, y: 44 },
        { type: 'cloud1', x: 360, y: 30 },
        { type: 'cloud2', x: 470, y: 38 },
        { type: 'cloud3', x: 600, y: 26 },
        { type: 'cloud1', x: 740, y: 42 },
        { type: 'cloud2', x: 860, y: 34 },
        { type: 'cloud3', x: 1020, y: 30 },
      ],
      hills: [
        { type: 'hillBig', x: 10 },
        { type: 'hillSmall', x: 155 },
        { type: 'hillBig', x: 330 },
        { type: 'hillSmall', x: 495 },
        { type: 'hillBig', x: 650 },
        { type: 'hillSmall', x: 820 },
        { type: 'hillBig', x: 990 },
        { type: 'hillSmall', x: 1160 },
        { type: 'hillBig', x: 1320 },
        { type: 'hillSmall', x: 1510 },
      ],
      bushes: [
        { type: 'bush3', x: 11 * 16 },
        { type: 'bush1', x: 23 * 16 },
        { type: 'bush2', x: 32 * 16 },
        { type: 'bush3', x: 52 * 16 },
        { type: 'bush1', x: 70 * 16 },
        { type: 'bush2', x: 91 * 16 },
        { type: 'bush3', x: 105 * 16 },
        { type: 'bush1', x: 121 * 16 },
        { type: 'bush2', x: 140 * 16 },
        { type: 'bush2', x: 164 * 16 },
        { type: 'bush1', x: 184 * 16 },
        { type: 'bush2', x: 202 * 16 },
      ],
    };

    // Warp pipes
    const warps = [
      {
        col: 57,
        colEnd: 58,
        topRow: 9,
        dir: 'down',
        targetScene: 'bonus',
        spawnCol: 3,
        spawnRow: 3,
        exitDir: 'drop',
      },
    ];

    return {
      id: 'main',
      theme: 'overworld',
      cols,
      rows,
      width: cols * MG.TILE,
      height: rows * MG.TILE,
      grid,
      blocks,
      spawn: { col: 3, row: 12 },
      checkpoint,
      flagpole,
      castle,
      enemySpawns,
      coins,
      scenery,
      warps,
      exitPipe: { col: 158, topRow: 11 },
      pitDeathY: rows * MG.TILE + 24,
    };
  }

  function createBonusRoom() {
    const cols = 25;
    const rows = 15;
    const grid = makeGrid(cols, rows, T.EMPTY);
    const blocks = {};

    // Underground borders: left wall, ceiling, floor, right wall
    fillRect(grid, 0, 0, 1, rows, T.UG_BRICK);
    fillRect(grid, 1, 1, 18, 1, T.UG_BRICK);
    fillRect(grid, 0, 13, cols, 2, T.UG_GROUND);
    fillRect(grid, 24, 0, 1, rows, T.UG_BRICK);

    // Inner coin-island platform (cols 5-15, rows 10-12)
    fillRect(grid, 5, 10, 11, 3, T.UG_BRICK);

    // Exit warp pipe at col 20-21 (vertical pipe, press Down to ascend back to main world!)
    placePipe(grid, 20, 11, 13);

    // 19 coins in a classic sparkling pyramid
    const coins = [
      // Bottom row (7)
      { col: 7, row: 9 },
      { col: 8, row: 9 },
      { col: 9, row: 9 },
      { col: 10, row: 9 },
      { col: 11, row: 9 },
      { col: 12, row: 9 },
      { col: 13, row: 9 },
      // Middle row (7)
      { col: 7, row: 7 },
      { col: 8, row: 7 },
      { col: 9, row: 7 },
      { col: 10, row: 7 },
      { col: 11, row: 7 },
      { col: 12, row: 7 },
      { col: 13, row: 7 },
      // Top arc (5)
      { col: 8, row: 5 },
      { col: 9, row: 5 },
      { col: 10, row: 5 },
      { col: 11, row: 5 },
      { col: 12, row: 5 },
    ];

    const warps = [
      {
        col: 20,
        colEnd: 21,
        topRow: 11,
        dir: 'down',
        targetScene: 'main',
        spawnCol: 158,
        spawnRow: 11,
        exitDir: 'up',
      },
    ];

    return {
      id: 'bonus',
      theme: 'underground',
      cols,
      rows,
      width: cols * MG.TILE,
      height: rows * MG.TILE,
      grid,
      blocks,
      spawn: { col: 3, row: 3 },
      checkpoint: null,
      flagpole: null,
      castle: null,
      enemySpawns: [],
      coins,
      scenery: { clouds: [], hills: [], bushes: [] },
      warps,
      exitPipe: null,
      pitDeathY: rows * MG.TILE + 24,
    };
  }

  function createLevel1_1() {
    return {
      worldLabel: MG.LEVEL_DEFAULTS.WORLD_LABEL,
      scenes: {
        main: createOverworld(),
        bonus: createBonusRoom(),
      },
    };
  }

  MG.createLevel1_1 = createLevel1_1;
  MG.blockKey = blockKey;
})(typeof window !== 'undefined' ? window : globalThis);
