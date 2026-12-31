(function (root) {
  'use strict';

  const WX = (root.WuxiaGame = root.WuxiaGame || {});
  const W = WX.WORLD_W;
  const H = WX.WORLD_H;
  const inPoly = WX.pointInPoly;

  // Coordinates calibrated directly from the 2048x1152 painted scene_bg.png grid!
  function createWuxiaMap() {
    // 1. Walkable bridge deck polygon (wide arched wooden bridge spanning the lotus creek)
    const bridgePoly = [
      [690, 515],
      [860, 495],
      [1080, 535],
      [1295, 650],
      [1140, 775],
      [940, 680],
      [755, 625],
      [660, 585],
    ];

    // 2. Non-walkable obstacle polygons (strictly matching real painted structures & water)
    const obstaclePolys = [
      // Two-story wooden inn footprint (upper-left)
      [[80, 290], [310, 470], [670, 275], [470, 60], [180, 40]],
      // Upper jade lotus creek (north of bridge)
      [[780, 0], [1080, 0], [1280, 120], [1420, 290], [1400, 495], [1260, 615], [1070, 540], [1065, 360], [1005, 220], [820, 130]],
      // Lower jade lotus creek (south of bridge)
      [[0, 860], [290, 760], [630, 645], [965, 765], [840, 935], [560, 1152], [0, 1152]],
      // Thick east-edge bamboo/rock wall border
      [[1850, 0], [2048, 0], [2048, 1152], [1880, 1152], [1830, 920], [1870, 660], [1760, 420], [1810, 190]],
    ];

    // Compact base circles for stone well, campfire, jars, benches, rocks
    const obstacleCircles = [
      { x: 1020, y: 365, r: 42 }, // stone well
      { x: 1555, y: 905, r: 52 }, // campfire stone ring
      { x: 1650, y: 945, r: 28 }, // firewood stack
      { x: 705, y: 270, r: 34 },  // wine jars right of inn
      { x: 1380, y: 1070, r: 44 }, // south Taihu rock
      { x: 890, y: 1120, r: 55 },  // south maple base
    ];

    // Additional Y-sorted transparent 2.5D landmark prop (walk behind -> fades smoothly!)
    const props = [
      { key: 'prop_pavilion', x: 1615, y: 215, h: 205, collR: 54, fadeH: 185, fadeW: 170 },
    ];

    // Exact lantern & warm glowing window light points painted onto scene_bg.png
    const staticLights = [
      // Inn hanging red lanterns
      { x: 122, y: 178, r: 105, kind: 'lanternAmber' },
      { x: 92, y: 290, r: 95, kind: 'lanternAmber' },
      { x: 300, y: 232, r: 115, kind: 'lanternAmber' },
      { x: 300, y: 388, r: 110, kind: 'lanternAmber' },
      { x: 622, y: 148, r: 110, kind: 'lanternAmber' },
      { x: 682, y: 218, r: 110, kind: 'lanternAmber' },
      // Warm inn lattice windows & doorway
      { x: 370, y: 245, r: 130, kind: 'lanternAmber' },
      { x: 455, y: 200, r: 130, kind: 'lanternAmber' },
      { x: 515, y: 265, r: 140, kind: 'lanternAmber' },
      { x: 440, y: 330, r: 130, kind: 'lanternAmber' },
      // Pavilion warm hanging lantern
      { x: 1665, y: 170, r: 115, kind: 'lanternAmber' },
    ];

    // Animated campfire pit (live flickering flame + warm dynamic light)
    const fires = [
      { x: 1555, y: 902 },
    ];

    // Shimmering water sparkle anchor spots on the painted creek
    const waterSpots = [
      { x: 1185, y: 330 },
      { x: 1110, y: 205 },
      { x: 1245, y: 455 },
      { x: 465, y: 865 },
      { x: 640, y: 785 },
      { x: 240, y: 975 },
    ];

    const npc = {
      name: '隐世剑老',
      x: 560,
      y: 440,
      h: 112,
      dialog: [
        '少年且慢！黑风寨「铁面刀王」盘踞溪南林间篝火营地，已令云溪镇夜不能寐。',
        '沿青石广场过中央「木石拱桥」往东南去，便是黑风寨营地。',
        '我已替你调息内功，气血与内力尽复！记得善用「L」莲华剑阵与「空格」轻功。',
      ],
    };

    const enemySpawns = [
      { type: 'bandit', x: 1330, y: 735 },
      { type: 'wolf', x: 1480, y: 580 },
      { type: 'bandit', x: 1620, y: 440 },
      { type: 'wolf', x: 1690, y: 690 },
      { type: 'bandit', x: 1340, y: 920 },
      { type: 'boss', x: 1660, y: 830 },
    ];

    function isWalkable(x, y, radius) {
      const r = radius || 22;
      if (x < 45 + r || x > W - 45 - r || y < 55 + r || y > H - 45 - r) return false;

      // Bridge surface always overrides water polygons underneath it!
      if (inPoly(x, y, bridgePoly)) {
        // Still block the solid camp obstacles if any overlap
        for (let i = 0; i < obstacleCircles.length; i++) {
          const c = obstacleCircles[i];
          if (Math.hypot(x - c.x, y - c.y) < c.r + r) return false;
        }
        return true;
      }

      for (let i = 0; i < obstaclePolys.length; i++) {
        if (inPoly(x, y, obstaclePolys[i])) return false;
      }
      for (let i = 0; i < obstacleCircles.length; i++) {
        const c = obstacleCircles[i];
        if (Math.hypot(x - c.x, y - c.y) < c.r + r) return false;
      }
      for (let i = 0; i < props.length; i++) {
        const p = props[i];
        if (Math.hypot(x - p.x, y - p.y) < p.collR + r * 0.7) return false;
      }
      return true;
    }

    return {
      width: W,
      height: H,
      bridgePoly,
      obstaclePolys,
      obstacleCircles,
      props,
      staticLights,
      fires,
      waterSpots,
      npc,
      enemySpawns,
      playerSpawn: { x: 645, y: 505 },
      isWalkable,
    };
  }

  WX.createWuxiaMap = createWuxiaMap;
})(typeof window !== 'undefined' ? window : globalThis);
