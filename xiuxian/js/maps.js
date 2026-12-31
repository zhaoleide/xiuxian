(function (root) {
  'use strict';

  const XX = (root.XiuxianGame = root.XiuxianGame || {});
  const WORLD_W = XX.WORLD_W || 2048;
  const WORLD_H = XX.WORLD_H || 1152;
  const pointInPoly =
    XX.pointInPoly ||
    function (px, py, poly) {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i][0];
        const yi = poly[i][1];
        const xj = poly[j][0];
        const yj = poly[j][1];
        const intersect = (yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
        if (intersect) inside = !inside;
      }
      return inside;
    };

  const GRID_COLS = 64;
  const GRID_ROWS = 36;
  const CELL_W = WORLD_W / GRID_COLS; // 32
  const CELL_H = WORLD_H / GRID_ROWS; // 32

  const MAP_DEFS = {
    mortal_valley: {
      id: 'mortal_valley',
      name: '青牛凡村 · 灵溪谷',
      subtitle: '凡人 → 炼气九层 → 筑基初成',
      bgKey: 'map_mortal_valley',
      width: WORLD_W,
      height: WORLD_H,
      playerSpawn: { x: 690, y: 530 },
      spiritSpring: { x: 925, y: 375, r: 145, label: '后山聚灵泉', xpPerSec: 8, mortalXpPerSec: 6 },
      npc: {
        id: 'elder',
        name: '引路老道',
        spriteKey: 'npc_elder',
        x: 580,
        y: 470,
        r: 72,
        drawH: 132,
      },
      portal: {
        id: 'to_qingyun',
        name: '青云接引阵',
        targetMap: 'qingyun_sect',
        targetSpawn: { x: 1060, y: 745 },
        x: 1755,
        y: 250,
        r: 86,
        minRealm: 2,
      },
      campfire: { x: 1555, y: 905, r: 46, heatPoint: { x: 1555, y: 895 } },
      safeTribulationCenter: { x: 1470, y: 740 },
      bossSpawn: { type: 'boss_wolf', x: 1810, y: 870, dangerLabel: '妖王领地 · 建议炼气六层+' },
      bossStelePos: { x: 1810, y: 870, r: 78 },
      voidStele: null,
      obstaclesPolys: [
        // Top-left village cottages & trees
        [[0, 0], [740, 0], [740, 250], [500, 380], [280, 500], [0, 480]],
        // Upper spirit creek (east of spring, north of bridge)
        [[1080, 0], [1400, 0], [1460, 180], [1410, 490], [1260, 595], [1085, 515], [1120, 360], [1065, 160]],
        // Lower spirit creek (south-west of bridge)
        [[0, 820], [290, 745], [645, 650], [985, 765], [840, 965], [580, 1152], [0, 1152]],
      ],
      walkableOverrides: [
        // Wooden bridge deck overriding lower/upper creek water edges
        [[690, 505], [910, 495], [1110, 545], [1310, 655], [1160, 795], [920, 685], [670, 600]],
      ],
      obstacleCircles: [
        { x: 675, y: 335, r: 38 }, // Stone well
        { x: 1555, y: 905, r: 46 }, // Campfire stones
      ],
      waterZones: [
        // [x, y, w, h] in world space for WebGL2 subtle UV shimmer & 2D specular drift
        { x: 960, y: 40, w: 470, h: 490 },
        { x: 40, y: 710, w: 860, h: 410 },
      ],
      heatPoints: [
        { x: 1555, y: 895, radius: 0.14 },
      ],
      lights: [
        { x: 395, y: 240, r: 155, color: '#ffae54', intensity: 0.72, flicker: 0.16, core: true },
        { x: 495, y: 210, r: 140, color: '#ff9e42', intensity: 0.65, flicker: 0.14, core: true },
        { x: 320, y: 395, r: 150, color: '#ffaa4e', intensity: 0.68, flicker: 0.14, core: true },
        { x: 465, y: 345, r: 135, color: '#ff9d40', intensity: 0.62, flicker: 0.12, core: true },
        { x: 1555, y: 900, r: 225, color: '#ff8a34', intensity: 0.92, flicker: 0.24, core: true },
        { x: 1005, y: 325, r: 185, color: '#5ef5e8', intensity: 0.68, flicker: 0.1, core: false },
        { x: 1755, y: 250, r: 175, color: '#64f0ff', intensity: 0.62, flicker: 0.12, core: false },
      ],
      herbs: [
        { id: 'mv_herb_1', herbType: 'blood_grass', x: 390, y: 620, xp: 25 },
        { id: 'mv_herb_2', herbType: 'spirit_grass', x: 860, y: 205, xp: 25 },
        { id: 'mv_herb_3', herbType: 'blood_grass', x: 1380, y: 760, xp: 25 },
        { id: 'mv_herb_4', herbType: 'spirit_grass', x: 1560, y: 460, xp: 25 },
      ],
      enemySpawns: [
        { id: 'mv_boar_1', type: 'boar', x: 1275, y: 785 },
        { id: 'mv_fox_1', type: 'fox', x: 1430, y: 645 },
        { id: 'mv_boar_2', type: 'boar', x: 1645, y: 645 },
        { id: 'mv_fox_2', type: 'fox', x: 1710, y: 455 },
        { id: 'mv_snake_1', type: 'snake', x: 1415, y: 980 },
      ],
      props: [
        { key: 'prop_locust', x: 240, y: 570, drawH: 260, collR: 26, shadowRx: 58, shadowRy: 22, fadeBehind: true },
        { key: 'prop_lantern_rock', x: 1240, y: 960, drawH: 135, collR: 20, shadowRx: 36, shadowRy: 15, fadeBehind: true },
        { key: 'prop_bamboo_tall', x: 1890, y: 540, drawH: 250, collR: 22, shadowRx: 42, shadowRy: 16, fadeBehind: true },
        { key: 'prop_bamboo_tall', x: 1920, y: 910, drawH: 240, collR: 22, shadowRx: 40, shadowRy: 15, fadeBehind: true },
      ],
      ambientTint: 'petals',
    },

    qingyun_sect: {
      id: 'qingyun_sect',
      name: '青云仙门 · 幽冥灵林',
      subtitle: '筑基初期 → 金丹大圆满',
      bgKey: 'map_qingyun_sect',
      width: WORLD_W,
      height: WORLD_H,
      playerSpawn: { x: 860, y: 535 },
      spiritSpring: { x: 650, y: 815, r: 142, label: '宗门聚灵玉台', xpPerSec: 18, mortalXpPerSec: 6 },
      npc: {
        id: 'sect_master',
        name: '青云掌门长老',
        spriteKey: 'npc_sect_master',
        x: 560,
        y: 385,
        r: 76,
        drawH: 138,
      },
      portal: {
        id: 'to_mortal',
        name: '青云接引阵',
        targetMap: 'mortal_valley',
        targetSpawn: { x: 1755, y: 250 },
        x: 1060,
        y: 745,
        r: 82,
        minRealm: 0,
      },
      campfire: { x: 725, y: 410, r: 54, heatPoint: { x: 725, y: 355 } },
      safeTribulationCenter: { x: 1320, y: 760 },
      bossSpawn: { type: 'boss_ghost', x: 1520, y: 845 },
      bossStelePos: { x: 1520, y: 845, r: 80 },
      voidStele: { x: 1715, y: 435, r: 86, name: '破碎虚空碑' },
      obstaclesPolys: [
        // Main sect temple roof, left wall & back cliff behind temple
        [[0, 0], [920, 0], [920, 185], [745, 195], [565, 265], [285, 385], [0, 370]],
        // Upper sky / cliff abyss behind void stele & NE planter
        [[920, 0], [2048, 0], [2048, 325], [1860, 345], [1645, 305], [1340, 340], [1100, 315], [920, 185]],
        // Far-east cliff dropoff right of void stele platform
        [[1935, 325], [2048, 325], [2048, 565], [1900, 565], [1935, 450]],
        // Upper courtyard SW balustrade + lower-left cloud abyss wrapping west/south of jade terrace (south stairs x=590..720 clear)
        [[0, 445], [110, 480], [395, 595], [480, 565], [568, 610], [568, 708], [478, 708], [405, 780], [405, 895], [495, 975], [645, 998], [765, 998], [840, 1085], [910, 1152], [0, 1152]],
        // Upper courtyard balustrade between south stairs (x=590..720) and east stairs (x=840..980)
        [[742, 612], [818, 574], [818, 636], [742, 676]],
        // Jade terrace NE & E balustrade rail (keeps south stairs x=590..720 & SE stairs clear)
        [[742, 690], [902, 765], [902, 892], [876, 892], [876, 780], [742, 712]],
        // Eastern courtyard balustrade ledge (east of east stairs x=840..980)
        [[1004, 518], [1132, 455], [1132, 395], [1075, 355], [1004, 410]],
      ],
      walkableOverrides: [],
      obstacleCircles: [
        { x: 725, y: 410, r: 54 }, // Bronze alchemy furnace
      ],
      waterZones: [],
      heatPoints: [
        { x: 725, y: 355, radius: 0.16 },
      ],
      lights: [
        { x: 110, y: 225, r: 150, color: '#ffae4e', intensity: 0.72, flicker: 0.15, core: true },
        { x: 320, y: 315, r: 155, color: '#ffb45c', intensity: 0.74, flicker: 0.14, core: true },
        { x: 670, y: 210, r: 145, color: '#ffaa4a', intensity: 0.68, flicker: 0.13, core: true },
        { x: 725, y: 365, r: 235, color: '#ff962e', intensity: 0.94, flicker: 0.25, core: true },
        { x: 650, y: 815, r: 210, color: '#64f5e8', intensity: 0.78, flicker: 0.12, core: false },
        { x: 1060, y: 745, r: 155, color: '#62eaff', intensity: 0.56, flicker: 0.12, core: false },
        { x: 1740, y: 360, r: 210, color: '#8ad8ff', intensity: 0.85, flicker: 0.16, core: false },
      ],
      herbs: [
        { id: 'qy_herb_1', herbType: 'nether_grass', x: 1160, y: 540, xp: 120 },
        { id: 'qy_herb_2', herbType: 'dew_flower', x: 1400, y: 610, xp: 120 },
        { id: 'qy_herb_3', herbType: 'nether_grass', x: 1290, y: 950, xp: 120 },
        { id: 'qy_herb_4', herbType: 'dew_flower', x: 1610, y: 880, xp: 120 },
      ],
      enemySpawns: [
        { id: 'qy_golem_1', type: 'golem', x: 1260, y: 760 },
        { id: 'qy_golem_2', type: 'golem', x: 1560, y: 650 },
        { id: 'qy_crow_1', type: 'crow', x: 1420, y: 720 },
        { id: 'qy_crow_2', type: 'crow', x: 1660, y: 740 },
        { id: 'qy_rogue_1', type: 'rogue', x: 1340, y: 890 },
      ],
      props: [
        { key: 'prop_cliff_pine', x: 240, y: 880, drawH: 245, collR: 28, shadowRx: 60, shadowRy: 22, fadeBehind: true },
        { key: 'prop_cliff_pine', x: 1910, y: 700, drawH: 255, collR: 28, shadowRx: 62, shadowRy: 23, fadeBehind: true },
        { key: 'prop_cliff_pine', x: 1190, y: 1080, drawH: 230, collR: 26, shadowRx: 56, shadowRy: 20, fadeBehind: true },
      ],
      ambientTint: 'spiritDust',
    },
  };

  function pointBlocked(def, x, y) {
    if (x < 36 || x > def.width - 36 || y < 56 || y > def.height - 36) return true;
    for (let i = 0; i < def.obstacleCircles.length; i++) {
      const c = def.obstacleCircles[i];
      if (Math.hypot(x - c.x, y - c.y) < c.r) return true;
    }
    for (let i = 0; i < def.props.length; i++) {
      const p = def.props[i];
      if (p.collR > 0 && Math.hypot(x - p.x, y - p.y) < p.collR) return true;
    }
    // Walkable bridge overrides polygon obstacles
    for (let i = 0; i < def.walkableOverrides.length; i++) {
      if (pointInPoly(x, y, def.walkableOverrides[i])) return false;
    }
    for (let i = 0; i < def.obstaclesPolys.length; i++) {
      if (pointInPoly(x, y, def.obstaclesPolys[i])) return true;
    }
    return false;
  }

  function createMap(mapId) {
    const def = MAP_DEFS[mapId] || MAP_DEFS.mortal_valley;
    const map = JSON.parse(JSON.stringify(def));

    map.isWalkable = function (x, y, radius) {
      const r = radius == null ? 16 : radius;
      if (pointBlocked(map, x, y)) return false;
      if (r <= 0) return true;
      const samples = 8;
      for (let i = 0; i < samples; i++) {
        const a = (i / samples) * Math.PI * 2;
        if (pointBlocked(map, x + Math.cos(a) * r, y + Math.sin(a) * r)) return false;
      }
      return true;
    };

    // Precompute 64x36 walkability grid for fast BFS pathfinding
    const grid = new Uint8Array(GRID_COLS * GRID_ROWS);
    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        const cx = (col + 0.5) * CELL_W;
        const cy = (row + 0.5) * CELL_H;
        grid[row * GRID_COLS + col] = map.isWalkable(cx, cy, 12) ? 1 : 0;
      }
    }
    map._gridCols = GRID_COLS;
    map._gridRows = GRID_ROWS;
    map._cellW = CELL_W;
    map._cellH = CELL_H;
    map._grid = grid;
    return map;
  }

  function findNearestWalkable(map, x, y, radius) {
    const r = radius == null ? 18 : radius;
    const cx = Math.max(40, Math.min(map.width - 40, x));
    const cy = Math.max(60, Math.min(map.height - 40, y));
    if (map.isWalkable(cx, cy, r)) return { x: cx, y: cy };
    for (let dist = 16; dist <= 420; dist += 16) {
      const steps = Math.max(12, Math.round((dist * Math.PI * 2) / 24));
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const nx = cx + Math.cos(a) * dist;
        const ny = cy + Math.sin(a) * dist;
        if (map.isWalkable(nx, ny, r)) return { x: Math.round(nx), y: Math.round(ny) };
      }
    }
    return { x: map.playerSpawn.x, y: map.playerSpawn.y };
  }

  function nearestWalkableCell(map, col, row) {
    const cols = map._gridCols;
    const rows = map._gridRows;
    const g = map._grid;
    const c0 = Math.max(0, Math.min(cols - 1, col));
    const r0 = Math.max(0, Math.min(rows - 1, row));
    if (g[r0 * cols + c0]) return { c: c0, r: r0 };
    for (let rad = 1; rad <= 12; rad++) {
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          if (Math.abs(dr) !== rad && Math.abs(dc) !== rad) continue;
          const nc = c0 + dc;
          const nr = r0 + dr;
          if (nc >= 0 && nc < cols && nr >= 0 && nr < rows && g[nr * cols + nc]) {
            return { c: nc, r: nr };
          }
        }
      }
    }
    return { c: c0, r: r0 };
  }

  function findPath(map, sx, sy, gx, gy) {
    const cols = map._gridCols;
    const rows = map._gridRows;
    const cw = map._cellW;
    const ch = map._cellH;
    const g = map._grid;

    const start = nearestWalkableCell(map, Math.floor(sx / cw), Math.floor(sy / ch));
    const goal = nearestWalkableCell(map, Math.floor(gx / cw), Math.floor(gy / ch));
    const sIdx = start.r * cols + start.c;
    const gIdx = goal.r * cols + goal.c;
    if (sIdx === gIdx) return [{ x: gx, y: gy }];

    const parent = new Int32Array(cols * rows);
    parent.fill(-1);
    const visited = new Uint8Array(cols * rows);
    const queue = new Int32Array(cols * rows);
    let qHead = 0;
    let qTail = 0;
    queue[qTail++] = sIdx;
    visited[sIdx] = 1;

    const dirs = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [-1, 1], [1, -1], [-1, -1],
    ];
    let found = false;
    while (qHead < qTail) {
      const cur = queue[qHead++];
      if (cur === gIdx) {
        found = true;
        break;
      }
      const cr = Math.floor(cur / cols);
      const cc = cur - cr * cols;
      for (let i = 0; i < dirs.length; i++) {
        const dc = dirs[i][0];
        const dr = dirs[i][1];
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const nIdx = nr * cols + nc;
        if (visited[nIdx] || !g[nIdx]) continue;
        // Prevent diagonal corner cutting
        if (dc !== 0 && dr !== 0) {
          if (!g[cr * cols + nc] || !g[nr * cols + cc]) continue;
        }
        visited[nIdx] = 1;
        parent[nIdx] = cur;
        queue[qTail++] = nIdx;
      }
    }

    if (!found) return [];
    const pts = [];
    let cur = gIdx;
    while (cur !== -1 && cur !== sIdx) {
      const cr = Math.floor(cur / cols);
      const cc = cur - cr * cols;
      pts.push({ x: (cc + 0.5) * cw, y: (cr + 0.5) * ch });
      cur = parent[cur];
    }
    pts.reverse();
    if (pts.length > 0 && map.isWalkable(gx, gy, 12)) {
      pts[pts.length - 1] = { x: gx, y: gy };
    }
    // Thin redundant collinear/close points slightly
    if (pts.length <= 2) return pts;
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const prev = out[out.length - 1];
      const next = pts[i + 1];
      const d1x = pts[i].x - prev.x;
      const d1y = pts[i].y - prev.y;
      const d2x = next.x - pts[i].x;
      const d2y = next.y - pts[i].y;
      if (Math.abs(d1x * d2y - d1y * d2x) > 10 || Math.hypot(d1x, d1y) > 96) {
        out.push(pts[i]);
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  XX.MAP_DEFS = MAP_DEFS;
  XX.createMap = createMap;
  XX.findNearestWalkable = findNearestWalkable;
  XX.findPath = findPath;
})(typeof window !== 'undefined' ? window : globalThis);
