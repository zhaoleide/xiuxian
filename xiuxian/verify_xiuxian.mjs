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

function readPngSize(filePath) {
  const buf = fs.readFileSync(filePath);
  assert.ok(buf.length > 24, `PNG too small: ${filePath}`);
  assert.equal(buf.subarray(1, 4).toString('ascii'), 'PNG', `Not PNG: ${filePath}`);
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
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
    const pQi = { x: 1470, y: 740, realmIndex: 1, subLevel: 9, xp: 500, hp: 448, maxHp: 448, mp: 160, maxMp: 205, shieldTimer: 1.0, activeBreakthroughPill: 'foundation_pill' };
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
    const pFail = { x: 1470, y: 740, realmIndex: 1, subLevel: 9, xp: 500, hp: 5, maxHp: 448, mp: 10, maxMp: 205, shieldTimer: 0, activeBreakthroughPill: 'foundation_pill' };
    tc3.start(pFail, map);
    tc3.state = 'WAVE_ACTIVE';
    pFail.hp = 0;
    tc3.update(0.05, pFail, map, { livingDemons: 0, lightningResistPct: 0, demonAmpReduction: 0 });
    assert.ok(failedInfo, 'fail callback fired');
    assert.equal(pFail.xp, 400, 'lost 20% of 500 bottleneck XP');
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

// --- 4. Asset completeness & 2x hero resolution ---
test('Asset completeness and 2x hero frame resolution (>=280px)', () => {
  const required = [
    'map_mortal_valley.png', 'map_qingyun_sect.png',
    'npc_elder.png', 'npc_sect_master.png',
    'prop_locust.png', 'prop_village_gate.png', 'prop_bamboo_tall.png', 'prop_lantern_rock.png',
    'prop_sect_gate.png', 'prop_cliff_pine.png', 'prop_furnace.png', 'prop_void_stele.png',
    'wpn_iron.png', 'wpn_frost.png', 'wpn_thunder.png', 'wpn_lotus_twin.png',
    'relic_gourd.png', 'relic_bagua.png', 'relic_thunder_bell.png', 'relic_lotus_wheel.png',
    'vfx_lightning_purple.png', 'vfx_lightning_cyan.png', 'vfx_shield_dome.png', 'vfx_ascend_pillar.png',
    'vfx_aura_cyan.png', 'vfx_aura_gold.png', 'vfx_portal_rune.png', 'vfx_herb_glow.png',
    'vfx_slash_cyan.png', 'vfx_slash_gold.png', 'vfx_qi_wave.png', 'vfx_lotus_array.png',
    'vfx_spirit_sword.png', 'vfx_impact_flare.png', 'vfx_boss_crater.png',
  ];
  for (let t = 0; t < 4; t++) {
    for (const f of ['idle_se', 'idle_ne', 'run_0', 'run_1', 'slash_0', 'slash_1']) {
      const name = `hero_t${t}_${f}.png`;
      required.push(name);
      const sz = readPngSize(path.join(ASSETS_DIR, name));
      assert.ok(sz.h >= 280, `Hero sprite ${name} height ${sz.h} < 280`);
    }
  }
  for (const m of ['boar', 'fox', 'snake', 'golem', 'crow', 'rogue', 'demon']) {
    for (const f of ['idle', 'walk_0', 'walk_1']) required.push(`enemy_${m}_${f}.png`);
  }
  for (const b of ['wolf', 'ghost']) {
    for (const f of ['idle', 'walk_0', 'walk_1', 'slam']) required.push(`boss_${b}_${f}.png`);
  }
  for (const f of required) {
    assert.ok(fs.existsSync(path.join(ASSETS_DIR, f)), `Missing asset: ${f}`);
    readPngSize(path.join(ASSETS_DIR, f));
  }
  const m1 = readPngSize(path.join(ASSETS_DIR, 'map_mortal_valley.png'));
  const m2 = readPngSize(path.join(ASSETS_DIR, 'map_qingyun_sect.png'));
  assert.deepEqual(m1, { w: 2048, h: 1152 });
  assert.deepEqual(m2, { w: 2048, h: 1152 });
});

console.log(`\nALL ${passed} TESTS PASSED!`);
