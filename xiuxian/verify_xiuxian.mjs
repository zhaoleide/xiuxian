import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const JS_DIR = path.join(__dirname, 'js');
const ASSETS_DIR = path.join(__dirname, 'assets');

function makeSandbox() {
  const mem = new Map();
  const storage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
  };
  const sandbox = {
    console,
    Math,
    Date,
    JSON,
    Object,
    Array,
    Number,
    String,
    Boolean,
    Set,
    Map,
    localStorage: storage,
    globalThis: null,
    window: null,
  };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  return { sandbox, mem };
}

function loadScripts(sandbox, names) {
  for (const name of names) {
    const p = path.join(JS_DIR, name);
    const code = fs.readFileSync(p, 'utf8');
    vm.runInContext(code, sandbox, { filename: name });
  }
}

function readWebpSize(filePath) {
  const stat = fs.statSync(filePath);
  assert.ok(stat.size > 0, `WebP file empty: ${filePath}`);
  const buf = fs.readFileSync(filePath);
  assert.ok(buf.length >= 20, `WebP too small: ${filePath}`);
  assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF', `Not RIFF: ${filePath}`);
  assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP', `Not WEBP: ${filePath}`);

  let offset = 12;
  while (offset + 8 <= buf.length) {
    const fourcc = buf.subarray(offset, offset + 4).toString('ascii');
    const chunkSize = buf.readUInt32LE(offset + 4);
    const dataStart = offset + 8;
    if (dataStart + chunkSize > buf.length) break;

    if (fourcc === 'VP8X' && chunkSize >= 10) {
      const w = 1 + (buf[dataStart + 4] | (buf[dataStart + 5] << 8) | (buf[dataStart + 6] << 16));
      const h = 1 + (buf[dataStart + 7] | (buf[dataStart + 8] << 8) | (buf[dataStart + 9] << 16));
      assert.ok(w > 0 && h > 0, `Invalid VP8X dimensions in ${filePath}`);
      return { w, h };
    }
    if (fourcc === 'VP8L' && chunkSize >= 5) {
      assert.equal(buf[dataStart], 0x2f, `Invalid VP8L signature in ${filePath}`);
      const bits = buf.readUInt32LE(dataStart + 1);
      const w = (bits & 0x3fff) + 1;
      const h = ((bits >>> 14) & 0x3fff) + 1;
      assert.ok(w > 0 && h > 0, `Invalid VP8L dimensions in ${filePath}`);
      return { w, h };
    }
    if (fourcc === 'VP8 ' && chunkSize >= 10) {
      assert.equal(buf[dataStart] & 1, 0, `Expected VP8 keyframe in ${filePath}`);
      assert.equal(buf[dataStart + 3], 0x9d, `Invalid VP8 start code byte 0 in ${filePath}`);
      assert.equal(buf[dataStart + 4], 0x01, `Invalid VP8 start code byte 1 in ${filePath}`);
      assert.equal(buf[dataStart + 5], 0x2a, `Invalid VP8 start code byte 2 in ${filePath}`);
      const w = buf.readUInt16LE(dataStart + 6) & 0x3fff;
      const h = buf.readUInt16LE(dataStart + 8) & 0x3fff;
      assert.ok(w > 0 && h > 0, `Invalid VP8 dimensions in ${filePath}`);
      return { w, h };
    }
    offset = dataStart + chunkSize + (chunkSize & 1);
  }
  assert.fail(`No supported WebP bitstream chunk (VP8 /VP8L/VP8X) found in ${filePath}`);
}

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

console.log('=== 《凡尘问道》Phase 1 Headless Verification ===');

// --- 1. Core data, realms, equipment, save ---
const { sandbox, mem } = makeSandbox();
loadScripts(sandbox, ['constants.js', 'realms.js', 'equipment.js', 'save.js']);
const XX = sandbox.XiuxianGame;

test('9 realms skeleton with Phase 1 indices 0..3 playable', () => {
  assert.equal(XX.CULTIVATION_REALMS.length, 9);
  for (let i = 0; i < 4; i++) assert.equal(XX.CULTIVATION_REALMS[i].playable, true);
  for (let i = 4; i < 9; i++) assert.equal(XX.CULTIVATION_REALMS[i].playable, false);
});

test('Separated ATK / HP / MP curves and Qi 5 shield unlock', () => {
  const m = XX.getRealmStats(0, 1);
  assert.equal(m.atk, 18);
  assert.equal(m.maxHp, 160);
  assert.equal(m.maxMp, 80);

  const gc = XX.getRealmStats(3, 3);
  assert.equal(gc.atk, Math.round(18 * 22));
  assert.equal(gc.maxHp, Math.round(160 * 16));
  assert.ok(gc.maxMp < 300, 'MP should stay modest');

  assert.equal(XX.getUnlockedSkills(0, 1).meditate, true);
  assert.equal(XX.getUnlockedSkills(1, 4).shield, false);
  assert.equal(XX.getUnlockedSkills(1, 5).shield, true);
  assert.equal(XX.getUnlockedSkills(1, 9).qiWave, false);
  assert.equal(XX.getUnlockedSkills(2, 1).qiWave, true);
  assert.equal(XX.getUnlockedSkills(2, 1).portal, true);
  assert.equal(XX.getUnlockedSkills(2, 3).lotus, false);
  assert.equal(XX.getUnlockedSkills(3, 1).lotus, true);
  assert.equal(XX.getUnlockedSkills(3, 3).voidStele, true);
});

test('Alchemy recipes, caps, and crafting deduction', () => {
  const inv = { herbs: { blood_grass: 2, spirit_grass: 2, nether_grass: 0, dew_flower: 0 }, materials: { demon_shard: 1, ghost_essence: 0 }, pills: { heal_pill: 0, qi_pill: 0, foundation_pill: 0, goldcore_pill: 0 } };
  const player = { spiritStones: 80 };
  const r = XX.craftRecipe(inv, player, 'foundation_pill');
  assert.equal(r.ok, true);
  assert.equal(inv.pills.foundation_pill, 1);
  assert.equal(inv.materials.demon_shard, 0);
  assert.equal(player.spiritStones, 20);
  assert.equal(XX.craftRecipe(inv, player, 'foundation_pill').ok, false);
});

test('Equipment 15 items, equip VFX palette change, and duplicate->spiritStones conversion', () => {
  assert.equal(Object.keys(XX.EQUIPMENT_ITEMS).length, 15);
  assert.equal(XX.listEquipmentBySlot('robe').length, 6);
  assert.equal(XX.listEquipmentBySlot('weapon').length, 5);
  assert.equal(XX.listEquipmentBySlot('relic').length, 4);

  const def = XX.createDefaultSave();
  const res1 = XX.grantEquipment(def.equipment, def.player, 'wpn_frost');
  assert.equal(res1.granted, true);
  assert.equal(res1.duplicate, false);

  const stonesBefore = def.player.spiritStones;
  const resDup = XX.grantEquipment(def.equipment, def.player, 'wpn_frost');
  assert.equal(resDup.duplicate, true);
  assert.equal(resDup.stonesGained, 60);
  assert.equal(def.player.spiritStones, stonesBefore + 60);
  assert.equal(def.equipment.owned.filter((id) => id === 'wpn_frost').length, 1);

  assert.equal(XX.equipItem(def.equipment, 'wpn_frost').ok, true);
  const b = XX.computeEquipmentBonuses(def.equipment.equipped);
  assert.equal(b.atkFlat, 38);
  assert.equal(b.vfx.ribbonOuter, '#2cb6ff');
});

test('SaveManager round-trip, activeBreakthroughPill persistence, corrupt backup & bad equip ID rejection', () => {
  const mgr = new XX.SaveManager(sandbox.localStorage);
  const snap = XX.createDefaultSave();
  snap.player.realmIndex = 2;
  snap.player.subLevel = 3;
  snap.player.activeBreakthroughPill = 'goldcore_pill';
  XX.grantEquipment(snap.equipment, snap.player, 'wpn_frost');
  XX.equipItem(snap.equipment, 'wpn_frost');

  const json = mgr.exportJson(snap);
  const imp = mgr.importJson(json);
  assert.equal(imp.ok, true);
  assert.equal(imp.data.player.activeBreakthroughPill, 'goldcore_pill');
  assert.equal(imp.data.equipment.equipped.weapon, 'wpn_frost');

  // Corrupt JSON backup
  sandbox.localStorage.setItem(XX.SAVE_KEY, '{broken json');
  const badLoad = mgr.load();
  assert.equal(badLoad.ok, false);
  assert.equal(badLoad.corrupt, true);
  assert.equal(mem.get(XX.BACKUP_KEY), '{broken json');

  // Unknown equip ID rejection
  const tampered = XX.createDefaultSave();
  tampered.equipment.equipped.weapon = 'wpn_fake_999';
  assert.equal(mgr.importJson(JSON.stringify(tampered)).ok, false);
  // Unequipped unowned rejection
  const unowned = XX.createDefaultSave();
  unowned.equipment.equipped.relic = 'relic_bagua';
  assert.equal(mgr.importJson(JSON.stringify(unowned)).ok, false);
});

// --- 2. Optional Maps & Tribulation tests (run once files exist) ---
if (fs.existsSync(path.join(JS_DIR, 'maps.js')) && fs.existsSync(path.join(JS_DIR, 'tribulation.js'))) {
  loadScripts(sandbox, ['maps.js', 'tribulation.js']);

  test('Dual maps walkability & 64x36 BFS pathfinding', () => {
    for (const mapId of ['mortal_valley', 'qingyun_sect']) {
      const m = XX.createMap(mapId);
      assert.equal(m.width, 2048);
      assert.equal(m.height, 1152);
      const pts = [
        ['playerSpawn', m.playerSpawn],
        ['spiritSpring', m.spiritSpring],
        ['npc', m.npc],
        ['portal', m.portal],
        ['bossSpawn', m.bossSpawn],
        ['bossStelePos', m.bossStelePos],
        ['safeTribulationCenter', m.safeTribulationCenter],
      ];
      if (m.voidStele) pts.push(['voidStele', m.voidStele]);
      for (const [label, pt] of pts) {
        assert.equal(m.isWalkable(pt.x, pt.y, 18), true, `${mapId}.${label} (${pt.x},${pt.y}) must be walkable`);
      }
      for (const h of m.herbs) {
        assert.equal(m.isWalkable(h.x, h.y, 14), true, `${mapId}.herb ${h.id} (${h.x},${h.y}) must be walkable`);
      }
      for (const e of m.enemySpawns) {
        assert.equal(m.isWalkable(e.x, e.y, 18), true, `${mapId}.enemy ${e.type} (${e.x},${e.y}) must be walkable`);
      }
      // Cross-map BFS path check (spawn -> bossSpawn)
      const pathPts = XX.findPath(m, m.playerSpawn.x, m.playerSpawn.y, m.bossSpawn.x, m.bossSpawn.y);
      assert.ok(pathPts.length >= 2, `${mapId} BFS path from spawn to boss should exist`);
      const portalPath = XX.findPath(m, m.playerSpawn.x, m.playerSpawn.y, m.portal.x, m.portal.y);
      assert.ok(portalPath.length >= 2, `${mapId} BFS path from spawn to portal should exist`);
      if (m.voidStele) {
        const stelePath = XX.findPath(m, m.playerSpawn.x, m.playerSpawn.y, m.voidStele.x, m.voidStele.y);
        assert.ok(stelePath.length >= 2, `${mapId} BFS path from spawn to voidStele should exist`);
      }
    }
  });

  test('Tribulation mortal_to_qi, qi_to_foundation, shield deflect, demon amp, pill mutex & fail rollback', () => {
    const map = XX.createMap('mortal_valley');
    // A. Mortal -> Qi direct breakthrough
    let ascended = 0;
    const tc1 = new XX.TribulationController({ onAscendSuccess: () => { ascended += 1; } });
    const pMortal = { x: 100, y: 100, realmIndex: 0, subLevel: 1, xp: 60, hp: 160, maxHp: 160, mp: 80, maxMp: 80, shieldTimer: 0, activeBreakthroughPill: null };
    assert.equal(tc1.start(pMortal, map).ok, true);
    assert.equal(tc1.start(pMortal, map).ok, false, 'cannot double-start');
    for (let i = 0; i < 80; i++) tc1.update(0.05, pMortal, map, { livingDemons: 0, lightningResistPct: 0, demonAmpReduction: 0 });
    assert.equal(ascended, 1);

    // B. Foundation 3 waves + lock-on Q shield 65% reduction + pre-armed pill resist 25%
    let strikes = [];
    let deflects = 0;
    const tc2 = new XX.TribulationController({
      onStrike: (info) => strikes.push(info),
      onDeflect: () => { deflects += 1; },
      onAscendSuccess: () => { ascended += 1; },
    });
    const qi9Need = XX.getRealmInfo(1, 9).xpNeed;
    const pQi = { x: 1470, y: 740, realmIndex: 1, subLevel: 9, xp: qi9Need, hp: 448, maxHp: 448, mp: 160, maxMp: 205, shieldTimer: 1.0, activeBreakthroughPill: 'foundation_pill' };
    assert.equal(tc2.applyBreakthroughPill(pQi, 'goldcore_pill').ok, true);
    assert.equal(pQi.activeBreakthroughPill, 'goldcore_pill', 'replaces rather than stacks');
    assert.equal(tc2.start(pQi, map).ok, true);
    // Clamped inside safe walkable arena
    assert.equal(map.isWalkable(tc2.arenaCenter.x, tc2.arenaCenter.y, 18), true);
    // Check demon amp halved under goldcore_pill (20% -> 10%)
    const ampNormal = tc2.computeDamage(100, { isLockon: false, shieldActive: false, livingDemons: 1, lightningResistPct: 0, demonAmpReduction: 0 });
    const ampRaw = (() => {
      const tNoPill = new XX.TribulationController({});
      tNoPill.activePill = null;
      return tNoPill.computeDamage(100, { isLockon: false, shieldActive: false, livingDemons: 1, lightningResistPct: 0, demonAmpReduction: 0 });
    })();
    assert.equal(ampRaw, 120);
    // With goldcore pill: 100 * (1 + 0.10) * 0.75 = 83
    assert.equal(ampNormal, Math.round(100 * 1.1 * 0.75));
    // With Q shield (0.35x) on lockon
    const ampShield = tc2.computeDamage(100, { isLockon: true, shieldActive: true, livingDemons: 0, lightningResistPct: 0, demonAmpReduction: 0 });
    assert.equal(ampShield, Math.round(100 * 0.75 * 0.35));

    // C. Failure rollback (deduct 20% bottleneck XP, clear pill, full heal at spring)
    let failedInfo = null;
    const tc3 = new XX.TribulationController({ onFail: (info) => { failedInfo = info; } });
    const pFail = { x: 1470, y: 740, realmIndex: 1, subLevel: 9, xp: qi9Need, hp: 5, maxHp: 448, mp: 10, maxMp: 205, shieldTimer: 0, activeBreakthroughPill: 'foundation_pill' };
    tc3.start(pFail, map);
    tc3.state = 'WAVE_ACTIVE';
    pFail.hp = 0;
    tc3.update(0.05, pFail, map, { livingDemons: 0, lightningResistPct: 0, demonAmpReduction: 0 });
    assert.ok(failedInfo, 'fail callback fired');
    assert.equal(pFail.xp, qi9Need - Math.round(qi9Need * 0.2), `lost 20% of ${qi9Need} bottleneck XP`);
    assert.equal(pFail.hp, pFail.maxHp);
    assert.equal(pFail.mp, pFail.maxMp);
    assert.equal(pFail.activeBreakthroughPill, null);
    assert.equal(pFail.x, map.spiritSpring.x);
    assert.equal(pFail.y, map.spiritSpring.y);
  });
}

// --- 3. WebGL2 fallback contract (run once file exists) ---
if (fs.existsSync(path.join(JS_DIR, 'webgl2_post.js'))) {
  loadScripts(sandbox, ['webgl2_post.js']);
  test('webgl2_post cleanly falls back when WebGL2 unavailable or texImage2D throws SecurityError', () => {
    const fakeNoGl = { width: 1280, height: 720, getContext: () => null, addEventListener: () => {} };
    const r1 = XX.createWebGL2Post(fakeNoGl);
    assert.equal(r1.available, false);
    assert.equal(r1.fallbackReason, 'no-webgl2');

    const fakeSecCanvas = {
      width: 1280,
      height: 720,
      addEventListener: () => {},
      getContext: () => ({
        VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, COMPILE_STATUS: 3, LINK_STATUS: 4,
        TEXTURE_2D: 5, TEXTURE_MIN_FILTER: 6, TEXTURE_MAG_FILTER: 7, LINEAR: 8,
        TEXTURE_WRAP_S: 9, TEXTURE_WRAP_T: 10, CLAMP_TO_EDGE: 11, RGBA: 12,
        UNSIGNED_BYTE: 13, FRAMEBUFFER: 14, COLOR_ATTACHMENT0: 15,
        ARRAY_BUFFER: 16, STATIC_DRAW: 17, FLOAT: 18, TEXTURE0: 19, TEXTURE1: 20,
        UNPACK_FLIP_Y_WEBGL: 21, TRIANGLE_STRIP: 22,
        createShader: () => ({}), shaderSource: () => {}, compileShader: () => {},
        getShaderParameter: () => true, createProgram: () => ({}), attachShader: () => {},
        linkProgram: () => {}, getProgramParameter: () => true, createVertexArray: () => ({}),
        bindVertexArray: () => {}, createBuffer: () => ({}), bindBuffer: () => {},
        bufferData: () => {}, enableVertexAttribArray: () => {}, vertexAttribPointer: () => {},
        createTexture: () => ({}), bindTexture: () => {}, texParameteri: () => {},
        texImage2D: () => { throw new Error('SecurityError: tainted canvas'); },
        createFramebuffer: () => ({}), framebufferTexture2D: () => {},
        bindFramebuffer: () => {}, viewport: () => {}, useProgram: () => {},
        activeTexture: () => {}, pixelStorei: () => {}, getUniformLocation: () => ({}),
        uniform1i: () => {}, uniform1f: () => {}, uniform2f: () => {}, uniform4fv: () => {},
        drawArrays: () => {},
      }),
    };
    const r2 = XX.createWebGL2Post(fakeSecCanvas);
    assert.equal(r2.available, true);
    const ok = r2.render({ sceneCanvas: {}, emissiveCanvas: {} });
    assert.equal(ok, false);
    assert.equal(r2.available, false);
    assert.equal(r2.fallbackReason, 'security-error');
  });
}

// --- 4. combat_ai.js headless test ---
if (!fs.existsSync(path.join(JS_DIR, 'combat_ai.js'))) {
  console.log('  ⚠ Skipping combat_ai.js test (file not present yet)');
} else {
  const { sandbox: aiBox } = makeSandbox();
  loadScripts(aiBox, ['constants.js', 'maps.js', 'combat_ai.js']);
  const AI = aiBox.XiuxianGame;

  test('combat_ai separation, walkable leash return, knockback decay, and boss_wolf rotation/enrage', () => {
    const map = AI.createMap('mortal_valley');
    const makeEnemy = (id, type, x, y, homeX, homeY) => {
      const cfg = AI.ENEMY_TYPES[type];
      return {
        id,
        type,
        name: cfg.name || type,
        x,
        y,
        homeX: homeX ?? x,
        homeY: homeY ?? y,
        hp: cfg.hp,
        maxHp: cfg.hp,
        atk: cfg.atk,
        speed: cfg.speed,
        radius: cfg.radius || 22,
        aggroRange: cfg.aggroRange || 260,
        leashRange: cfg.leashRange || 420,
        attackRange: cfg.attackRange || 52,
        attackCd: 0.25,
        attackCdMax: cfg.attackCd || 1.2,
        windupTimer: 0,
        walkCycle: 0,
        state: 'idle',
        projColor: cfg.projColor,
        projSpeed: cfg.projSpeed,
        isBoss: Boolean(cfg.isBoss),
        isDemon: Boolean(cfg.isDemon),
        alive: true,
        hitFlash: 0,
        kbVx: 0,
        kbVy: 0,
        staggerTimer: 0,
        patrolAngle: 0,
        patrolTimer: 1.5,
        aiCooldown: 0.25,
        aiPattern: 'idle',
        chargeDirX: 0,
        chargeDirY: 0,
        chargeTimer: 0,
        telegraph: null,
        enraged: false,
        realmLabel: cfg.realmLabel || '妖兽',
        aiStyle: cfg.aiStyle || 'melee',
        dir: 1,
        animTime: 0,
        roared: false,
      };
    };

    const hits = [];
    const makeEngine = (player, enemies) => ({
      map,
      player,
      enemies,
      enemyProjectiles: [],
      tribulation: { isActive: () => false, config: null },
      elapsed: 0,
      audio: { play: () => {} },
      toast: () => {},
      triggerEnemyHit: (dmg, heavy, sx, sy) => hits.push({ dmg, heavy, sx, sy }),
      _spawnSparks: () => {},
      addScreenShake: () => {},
    });

    // A. Enemy-enemy separation pulls overlapping mobs apart
    const e1 = makeEnemy('m1', 'boar', map.playerSpawn.x + 500, map.playerSpawn.y);
    const e2 = makeEnemy('m2', 'boar', map.playerSpawn.x + 500, map.playerSpawn.y);
    const sepEng = makeEngine({ x: 100, y: 100, hp: 160, maxHp: 160, shieldTimer: 0, dead: false }, [e1, e2]);
    // Ensure spawn point is walkable (fallback to first enemySpawn)
    if (!map.isWalkable(e1.x, e1.y, 16)) {
      const sp = map.enemySpawns[0];
      e1.x = e1.homeX = e2.x = e2.homeX = sp.x;
      e1.y = e1.homeY = e2.y = e2.homeY = sp.y;
    }
    for (let i = 0; i < 20; i++) {
      sepEng.elapsed += 0.05;
      AI.updateEnemyAI(0.05, sepEng);
    }
    const sepDist = Math.hypot(e1.x - e2.x, e1.y - e2.y);
    assert.ok(sepDist > 2, `Expected overlapping mobs to separate, got dist=${sepDist.toFixed(2)}`);

    // B. Walkable leash return never steps into blocked water/obstacles
    let pair = null;
    for (let y = 180; y < map.height - 180 && !pair; y += 20) {
      for (let x1 = 180; x1 < map.width - 700 && !pair; x1 += 40) {
        const x2 = x1 + 520;
        if (!map.isWalkable(x1, y, 18) || !map.isWalkable(x2, y, 18)) continue;
        let sawBlocked = false;
        for (let xm = x1 + 40; xm < x2 - 40; xm += 20) {
          if (!map.isWalkable(xm, y, 10)) {
            sawBlocked = true;
            break;
          }
        }
        if (sawBlocked) pair = { x1, x2, y };
      }
    }
    const leashMob = pair
      ? makeEnemy('l1', 'boar', pair.x2, pair.y, pair.x1, pair.y)
      : makeEnemy('l1', 'boar', map.bossSpawn.x, map.bossSpawn.y, map.playerSpawn.x, map.playerSpawn.y);
    const leashEng = makeEngine({ x: 80, y: 80, hp: 160, maxHp: 160, shieldTimer: 0, dead: false }, [leashMob]);
    for (let i = 0; i < 120; i++) {
      leashEng.elapsed += 0.05;
      AI.updateEnemyAI(0.05, leashEng);
      assert.equal(
        map.isWalkable(leashMob.x, leashMob.y, 8),
        true,
        `Leash return stepped into blocked area at (${leashMob.x.toFixed(1)}, ${leashMob.y.toFixed(1)})`
      );
    }

    // C. Knockback velocity decays cleanly
    const kbAnchor = map.enemySpawns[0];
    const kbMob = makeEnemy('k1', 'boar', kbAnchor.x, kbAnchor.y, kbAnchor.x, kbAnchor.y);
    kbMob.kbVx = 240;
    kbMob.kbVy = 0;
    const kbStartX = kbMob.x;
    const kbEng = makeEngine({ x: 80, y: 80, hp: 160, maxHp: 160, shieldTimer: 0, dead: false }, [kbMob]);
    for (let i = 0; i < 15; i++) {
      kbEng.elapsed += 0.05;
      AI.updateEnemyAI(0.05, kbEng);
    }
    assert.ok(Math.abs(kbMob.kbVx) < 60, `Expected kbVx to decay cleanly, got ${kbMob.kbVx}`);
    assert.ok(kbMob.x !== kbStartX || !map.isWalkable(kbStartX + 10, kbMob.y, 14), 'Expected knockback to displace mob');

    // D. boss_wolf rotates moves and triggers enraged = true below 50% HP
    const boss = makeEnemy('b1', 'boss_wolf', map.bossSpawn.x, map.bossSpawn.y, map.bossSpawn.x, map.bossSpawn.y);
    boss.hp = Math.floor(boss.maxHp * 0.45);
    const bossEng = makeEngine(
      { x: map.bossSpawn.x - 160, y: map.bossSpawn.y, hp: 500, maxHp: 500, shieldTimer: 0, dead: false },
      [boss]
    );
    const patternsSeen = new Set();
    for (let i = 0; i < 400; i++) {
      bossEng.elapsed += 0.05;
      AI.updateEnemyAI(0.05, bossEng);
      AI.updateEnemyProjectiles(0.05, bossEng);
      if (boss.aiPattern && boss.aiPattern !== 'idle' && boss.aiPattern !== 'chase') {
        patternsSeen.add(boss.aiPattern);
      }
      if (boss.enraged && patternsSeen.size >= 3) break;
    }
    assert.equal(boss.enraged, true, 'boss_wolf should become enraged below 50% HP');
    assert.ok(patternsSeen.size >= 2, `Expected boss_wolf to rotate moves, saw: ${[...patternsSeen].join(', ')}`);
  });
}

// --- 5. quests_drops.js headless test ---
if (!fs.existsSync(path.join(JS_DIR, 'quests_drops.js'))) {
  console.log('  ⚠ Skipping quests_drops.js test (file not present yet)');
} else {
  const { sandbox: qdBox } = makeSandbox();
  loadScripts(qdBox, ['constants.js', 'realms.js', 'equipment.js', 'quests_drops.js']);
  const QD = qdBox.XiuxianGame;

  test('quests_drops quest progression, loot magnet/pickup, equipment score & hasBetterEquipment', () => {
    const mortalMap = {
      id: 'mortal_valley',
      npc: { x: 580, y: 470, name: '引路老道' },
      spiritSpring: { x: 925, y: 375 },
      portal: { x: 1620, y: 260 },
      bossSpawn: { x: 1810, y: 870 },
      voidStele: null,
    };
    const sectMap = {
      id: 'qingyun_sect',
      npc: { x: 560, y: 385, name: '青云掌门长老' },
      spiritSpring: { x: 650, y: 815 },
      portal: { x: 120, y: 920 },
      bossSpawn: { x: 1660, y: 540 },
      voidStele: { x: 1020, y: 170 },
    };
    const collected = [];
    const eng = {
      mapId: 'mortal_valley',
      map: mortalMap,
      player: { x: 690, y: 530, realmIndex: 0, subLevel: 1, xp: 0, hp: 160, maxHp: 160, mp: 80, maxMp: 80, spiritStones: 0 },
      progress: { talkedElder: false, talkedSectMaster: false, defeatedBosses: [], ascendedPhase1: false },
      inventory: { herbs: {}, materials: {}, pills: {} },
      equipment: { owned: ['robe_mortal', 'wpn_wood'], equipped: { robe: 'robe_mortal', weapon: 'wpn_wood', relic: null } },
      lootDrops: [],
      audio: { play: () => {} },
      _collectLoot: (d) => collected.push(d),
    };

    // 1. Mortal talk to elder
    const q1 = QD.getCurrentQuest(eng);
    assert.ok(q1 && q1.targetPos, 'Quest 1 should have targetPos');
    assert.equal(q1.targetPos.x, mortalMap.npc.x);
    assert.equal(q1.targetPos.y, mortalMap.npc.y);

    // 2. Qi 5 unlock shield
    eng.progress.talkedElder = true;
    eng.player.realmIndex = 1;
    eng.player.subLevel = 3;
    const q2 = QD.getCurrentQuest(eng);
    assert.ok(/5|五|护盾|Q/.test(`${q2.id} ${q2.title} ${q2.detail} ${q2.progressText}`), `Expected Qi 5 quest, got ${q2.title}`);

    // 3. Foundation portal to Qingyun Sect
    eng.player.realmIndex = 2;
    eng.player.subLevel = 1;
    eng.mapId = 'mortal_valley';
    eng.map = mortalMap;
    const q3 = QD.getCurrentQuest(eng);
    assert.ok(q3.targetPos, 'Foundation portal quest should have targetPos');
    assert.equal(q3.targetPos.x, mortalMap.portal.x);
    assert.equal(q3.targetPos.y, mortalMap.portal.y);

    // 4. Gold Core void stele
    eng.player.realmIndex = 3;
    eng.player.subLevel = 3;
    eng.mapId = 'qingyun_sect';
    eng.map = sectMap;
    eng.progress.talkedSectMaster = true;
    eng.progress.defeatedBosses = ['boss_wolf', 'boss_ghost'];
    const q4 = QD.getCurrentQuest(eng);
    assert.ok(q4.targetPos, 'Gold Core void stele quest should have targetPos');
    assert.equal(q4.targetPos.x, sectMap.voidStele.x);
    assert.equal(q4.targetPos.y, sectMap.voidStele.y);

    // Loot drop magnet pull & pickup callback
    QD.spawnLootDrop(eng, eng.player.x + 80, eng.player.y, {
      kind: 'stones',
      id: 'stones',
      count: 25,
      tier: '凡',
      label: '灵石×25',
    });
    assert.equal(eng.lootDrops.length, 1);
    const startDropDist = Math.hypot(eng.lootDrops[0].x - eng.player.x, eng.lootDrops[0].y - eng.player.y);
    let pulledCloser = false;
    for (let i = 0; i < 60 && eng.lootDrops.length > 0; i++) {
      QD.updateLootDrops(0.05, eng);
      if (eng.lootDrops.length > 0) {
        const d = Math.hypot(eng.lootDrops[0].x - eng.player.x, eng.lootDrops[0].y - eng.player.y);
        if (d < startDropDist - 5) pulledCloser = true;
      }
    }
    assert.equal(pulledCloser || collected.length === 1, true, 'Loot drop should magnet-pull toward player');
    assert.equal(collected.length, 1, 'Loot drop should fire _collectLoot callback on pickup');
    assert.equal(eng.lootDrops.length, 0, 'Picked-up loot drop should be removed');

    // Equipment score & hasBetterEquipment
    const sWood = QD.getEquipmentScore(QD.EQUIPMENT_ITEMS.wpn_wood);
    const sFrost = QD.getEquipmentScore(QD.EQUIPMENT_ITEMS.wpn_frost);
    const sLotus = QD.getEquipmentScore(QD.EQUIPMENT_ITEMS.wpn_lotus_twin);
    assert.ok(sFrost > sWood && sLotus > sFrost, 'Weapon scores should ascend with tier');
    const b0 = QD.computeEquipmentBonuses(eng.equipment.equipped);
    assert.equal(QD.hasBetterEquipment(eng.equipment, b0), false, 'Starter-only gear has no upgrades');
    QD.grantEquipment(eng.equipment, eng.player, 'relic_gourd');
    assert.equal(QD.hasBetterEquipment(eng.equipment, b0), true, 'Owned relic with empty relic slot should flag upgrade');
    QD.equipItem(eng.equipment, 'relic_gourd');
    const b1 = QD.computeEquipmentBonuses(eng.equipment.equipped);
    assert.equal(QD.hasBetterEquipment(eng.equipment, b1), false, 'No upgrade once relic is equipped');
    QD.grantEquipment(eng.equipment, eng.player, 'wpn_frost');
    assert.equal(QD.hasBetterEquipment(eng.equipment, b1), true, 'Better weapon in inventory should flag upgrade');
    QD.equipItem(eng.equipment, 'wpn_frost');
    const b2 = QD.computeEquipmentBonuses(eng.equipment.equipped);
    assert.equal(QD.hasBetterEquipment(eng.equipment, b2), false, 'No upgrade once better weapon is equipped');
  });
}

// --- 6. anim.js procedural animation unit test ---
if (fs.existsSync(path.join(JS_DIR, 'anim.js'))) {
  const { sandbox: animBox } = makeSandbox();
  loadScripts(animBox, ['constants.js', 'maps.js', 'anim.js']);
  const AN = animBox.XiuxianGame.Anim;

  test('anim.js inertia, 4-frame stride alternation, turn-squash, 3-phase attack, meditate, and enemy archetypes', () => {
    const map = animBox.XiuxianGame.createMap('mortal_valley');
    const eng = {
      map,
      mapId: 'mortal_valley',
      elapsed: 0,
      particles: [],
      player: {
        x: map.playerSpawn.x,
        y: map.playerSpawn.y,
        vx: 0,
        vy: 0,
        facing: 1,
        facingBack: false,
        moving: false,
        meditating: false,
        dashTimer: 0,
        dashDirX: 1,
        dashDirY: 0,
        walkCycle: 0,
        anim: AN.createHeroAnimState(),
      },
      _getHeroTier: () => 2,
    };

    // A. Planted idle (offsetY strictly 0)
    const idlePose = AN.getHeroRenderPose(eng, false);
    assert.equal(idlePose.offsetY, 0, 'Idle hero feet must stay planted at offsetY=0');
    assert.equal(idlePose.key, 'hero_t2_idle_se');

    // B. Smooth acceleration + 4-frame run alternation
    const runKeys = new Set();
    let vFirst = 0;
    for (let i = 0; i < 60; i++) {
      eng.elapsed += 0.02;
      AN.updateHeroAnim(0.02, eng, 1, 0);
      if (i === 0) vFirst = eng.player.anim.vx;
      runKeys.add(AN.getHeroRenderPose(eng, false).key);
    }
    assert.ok(vFirst > 0 && vFirst < 100, `Expected smooth acceleration on first tick, got vx=${vFirst}`);
    for (const k of ['hero_t2_run_0', 'hero_t2_run_1', 'hero_t2_run_2', 'hero_t2_run_3']) {
      assert.ok(runKeys.has(k), `Expected 4-frame run cycle to visit ${k}, got ${[...runKeys].join(',')}`);
    }

    // C. Turn squash when flipping direction
    eng.player.facing = -1;
    AN.updateHeroAnim(0.02, eng, -1, 0);
    assert.ok(eng.player.anim.turnScaleX < 1, `Expected turn-squash (<1), got ${eng.player.anim.turnScaleX}`);

    // D. 3-phase attack (anticipation slash_0 -> snap slash_1 + lunge velocity)
    AN.startAttackAnim(eng.player.anim, 1, 0.30, 0, 160);
    assert.ok(eng.player.anim.lungeVx > 100, 'Attack should apply forward lunge velocity');
    const atkAntic = AN.getHeroRenderPose(eng, false);
    assert.equal(atkAntic.key, 'hero_t2_slash_0');
    AN.updateHeroAnim(0.10, eng, 0, 0);
    const atkSnap = AN.getHeroRenderPose(eng, false);
    assert.equal(atkSnap.key, 'hero_t2_slash_1');

    // E. Seated meditation pose & blend
    eng.player.anim.atkDur = 0;
    eng.player.meditating = true;
    for (let i = 0; i < 30; i++) AN.updateHeroAnim(0.02, eng, 0, 0);
    const medPose = AN.getHeroRenderPose(eng, false);
    assert.equal(medPose.key, 'hero_t2_meditate');
    assert.ok(medPose.offsetY < -10, `Expected levitating meditation offsetY < -10, got ${medPose.offsetY}`);

    // F. Enemy archetype poses (gallop/slither/hover/recoil)
    const snakePose = AN.getEnemyRenderPose({ id: 1, type: 'snake', state: 'chase', walkCycle: 1, facing: 1 }, 0.4);
    assert.ok(Math.abs(snakePose.skewX) > 0.01, 'Snake should show S-wave slither skew');
    const demonPose = AN.getEnemyRenderPose({ id: 2, type: 'demon', state: 'idle', walkCycle: 0, facing: 1 }, 0.4);
    assert.ok(demonPose.offsetY < -8, 'Demon should hover above ground');
    const wolfRecoil = AN.getEnemyRenderPose({ id: 3, type: 'boss_wolf', state: 'chase', walkCycle: 1, facing: 1, hitRecoil: 1, hitRecoilDir: -1 }, 0.2);
    assert.ok(Math.abs(wolfRecoil.rotation) > 0.05, 'Hit recoil should tilt enemy');
    const npcPose = AN.getNpcRenderPose({ x: 580, y: 470 }, 1.2);
    assert.equal(npcPose.offsetY, 0, 'NPC feet must stay planted');
  });
}

// --- 7. Asset completeness (104 .webp, 0 .png) & 2x hero resolution ---
test('Asset completeness (104 .webp, 0 .png) and 2x hero frame resolution', () => {
  const dirEntries = fs.readdirSync(ASSETS_DIR);
  const pngFiles = dirEntries.filter((f) => f.toLowerCase().endsWith('.png'));
  const webpFiles = dirEntries.filter((f) => f.toLowerCase().endsWith('.webp'));
  assert.equal(pngFiles.length, 0, `Expected 0 .png files in assets/, found: ${pngFiles.slice(0, 10).join(', ')}`);
  assert.equal(webpFiles.length, 104, `Expected 104 .webp files in assets/, found ${webpFiles.length}`);

  const required = [
    'map_mortal_valley.webp', 'map_qingyun_sect.webp',
    'npc_elder.webp', 'npc_sect_master.webp',
    'prop_locust.webp', 'prop_village_gate.webp', 'prop_bamboo_tall.webp', 'prop_lantern_rock.webp',
    'prop_sect_gate.webp', 'prop_cliff_pine.webp', 'prop_furnace.webp', 'prop_void_stele.webp',
    'wpn_iron.webp', 'wpn_frost.webp', 'wpn_thunder.webp', 'wpn_lotus_twin.webp',
    'relic_gourd.webp', 'relic_bagua.webp', 'relic_thunder_bell.webp', 'relic_lotus_wheel.webp',
    'vfx_lightning_purple.webp', 'vfx_lightning_cyan.webp', 'vfx_shield_dome.webp', 'vfx_ascend_pillar.webp',
    'vfx_aura_cyan.webp', 'vfx_aura_gold.webp', 'vfx_portal_rune.webp', 'vfx_herb_glow.webp',
    'vfx_slash_cyan.webp', 'vfx_slash_gold.webp', 'vfx_qi_wave.webp', 'vfx_lotus_array.webp',
    'vfx_spirit_sword.webp', 'vfx_impact_flare.webp', 'vfx_boss_crater.webp',
  ];
  for (let t = 0; t < 4; t++) {
    for (const f of ['idle_se', 'idle_ne', 'run_0', 'run_1', 'run_2', 'run_3', 'slash_0', 'slash_1', 'dash']) {
      const name = `hero_t${t}_${f}.webp`;
      required.push(name);
      const sz = readWebpSize(path.join(ASSETS_DIR, name));
      assert.ok(sz.h >= 280, `Hero sprite ${name} height ${sz.h} < 280`);
    }
    const med = `hero_t${t}_meditate.webp`;
    required.push(med);
    const msz = readWebpSize(path.join(ASSETS_DIR, med));
    assert.ok(msz.h >= 200, `Hero meditate sprite ${med} height ${msz.h} < 200`);
  }
  for (const m of ['boar', 'fox', 'snake', 'golem', 'crow', 'rogue', 'demon']) {
    for (const f of ['idle', 'walk_0', 'walk_1']) required.push(`enemy_${m}_${f}.webp`);
  }
  for (const b of ['wolf', 'ghost']) {
    for (const f of ['idle', 'walk_0', 'walk_1', 'slam']) required.push(`boss_${b}_${f}.webp`);
  }
  assert.equal(required.length, 104, 'Required asset manifest should total 104');
  for (const f of required) {
    assert.ok(fs.existsSync(path.join(ASSETS_DIR, f)), `Missing asset: ${f}`);
    readWebpSize(path.join(ASSETS_DIR, f));
  }
  const m1 = readWebpSize(path.join(ASSETS_DIR, 'map_mortal_valley.webp'));
  const m2 = readWebpSize(path.join(ASSETS_DIR, 'map_qingyun_sect.webp'));
  assert.deepEqual(m1, { w: 2048, h: 1152 });
  assert.deepEqual(m2, { w: 2048, h: 1152 });
});

console.log(`\nALL ${passed} TESTS PASSED!`);
