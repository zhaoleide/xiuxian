# 《凡尘问道》Phase 1 + 方案 B 渲染引擎 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the complete, self-contained Phase 1 playable 2.5D action xianxia RPG 《凡尘问道》 in `xiuxian/` featuring Mortal → Qi Refining → Foundation → Golden Core progression, 3-slot visible equipment, dual `2048×1152` hand-painted maps, interactive lightning tribulation, local JSON save/import/export, and the Plan B (Canvas 2D + zero-dependency native WebGL2 post-processing with `file://` automatic fallback) rendering engine.

**Architecture:** Zero-build `<script defer>` architecture with 12 modular files under `window.XiuxianGame`. Four layered canvases isolate `sceneCanvas` (base painting, Y-sort entities, soft shadows, baked rim-lights), `emissiveCanvas` (ONLY crisp self-luminous VFX, sword ribbons, lightning bolts, aura runes, small flame cores, floating relic/sword glow), `glCanvas` (native WebGL2 shader pipeline performing emissive-only soft-knee Bloom, 2.5D shockwave refraction, water/heat distortion, chromatic aberration, ACES tone map), and top-layer `hudCanvas` (100% sharp UI unaffected by post-processing).

**Tech Stack:** Pure HTML/CSS/JS (zero external JS libraries, zero build step), Canvas 2D, WebGL2 GLSL ES 3.00, Web Audio pentatonic synth, Python Pillow + NumPy (offline sprite matting with 8-connected island cleanup), Node.js (`node --check` + headless `.mjs` test suite), Playwright + Chromium SwiftShader E2E.

**Spec:** `xiuxian/DESIGN.md`

## Global Constraints
- Work ONLY on branch `feat/xiuxian-phase1-design`. Never modify root Mario files (`index.html`, `styles.css`, `js/*`), `wuxia/*`, `xiuxian/sample/*`, or branch `chore/env-setup`.
- Zero build step, zero CDN URLs, zero third-party runtime JS libraries. Exact 12 `<script defer>` files in `xiuxian/js/` under global namespace `window.XiuxianGame`.
- No `ctx.filter` inside per-frame sprite loops; no `getImageData` (must stay `file://` safe).
- WebGL2 Bloom extracts ONLY from `emissiveCanvas` with soft-knee compression (`em * 0.78`, `e / (1 + maxC * 0.45)`) and conservative composite gains (`sc + em * 0.10 + bTight * 0.42 + bWide * 0.24`).
- `hudCanvas` sits cleanly above `glCanvas` and never enters post-processing.
- Automatic `try/catch` fallback to Plan A 2D mode on missing WebGL2, `texImage2D` `SecurityError` (`file://`), or `webglcontextlost`.
- All character/mob/prop/weapon PNGs must pass Pillow + NumPy 8-connected component island cleanup (removing disconnected islands `< max(25, 0.012 * main_area)`). Hero frames must have height `>= 280px` (target `320px`).

## Review Focus
1. `file://` or `texImage2D` `SecurityError` must seamlessly switch to 2D fallback mode without uncaught errors or black canvas.
2. Pre-armed breakthrough pill (`activeBreakthroughPill`) must survive save/export/import, apply during tribulation, clear on finish/fail, and mutually exclude the other breakthrough pill (no stacking).
3. Calling `T` near map obstacles or while already in tribulation / below bottleneck must safely clamp to safe arena center or cleanly no-op.
4. Duplicate equipment drops must convert to spirit stones (`25/60/120/260`) rather than duplicating entries in `equipment.owned`, and corrupt/unknown equipment IDs in imported JSON must be rejected safely.
5. Normal combat defeat (`HP -> 0` outside tribulation) must deduct 10% sub-level XP (floor 0, never demote sub-level or realm), revive full HP/MP at safe spring, and reset any surviving Boss HP/position.

## File Structure
- `xiuxian/index.html` — Four-canvas cabinet, toolbar, `C` drawer (Realms / Alchemy / Equipment), Save modal, 12 ordered `<script defer>` tags.
- `xiuxian/styles.css` — Deep-ink bronze-and-jade styling, drawer tabs, modal dialogs.
- `xiuxian/assets/` — Self-contained 2× HD PNGs (2 maps, 8 props, 24 hero frames, 2 NPCs, 18 mob frames, 3 demon frames, 8 boss frames, 8 VFX, 4 weapons, 4 relics, 7 copied VFX).
- `xiuxian/js/constants.js` — World/canvas constants, states, 4 time configs (`dusk/day/night/storm`), player base params, 10 enemy types, math helpers.
- `xiuxian/js/realms.js` — 9-tier `CULTIVATION_REALMS`, separated ATK/HP/MP curves, skill unlocks, `TRIBULATION_CONFIGS`, `RECIPES`.
- `xiuxian/js/equipment.js` — 15 `EQUIPMENT_ITEMS` (`robe`/`weapon`/`relic`), duplicate stone conversion, stat & VFX palette aggregation.
- `xiuxian/js/save.js` — `SaveManager` (`xiuxian_save_v1`, `xiuxian_save_corrupt_backup`, validation, JSON export/import).
- `xiuxian/js/maps.js` — Calibrated `mortal_valley` & `qingyun_sect` maps, walkability, `64×36` BFS pathfinder.
- `xiuxian/js/art.js` — Asset bank, `REF_HEIGHTS` scaling, pre-flipped canvases, offscreen baked hit-flash/rim/robe-tint masks.
- `xiuxian/js/lighting.js` — `320×180` lightmap, `storm` lightning flash, shake/zoom spring, mist/petals/embers/fireflies.
- `xiuxian/js/webgl2_post.js` — Zero-dependency WebGL2 post-processing pipeline + `file://` fallback hook.
- `xiuxian/js/audio.js` — Pentatonic Web Audio BGM (peaceful/combat/tribulation) + 20 xianxia SFX.
- `xiuxian/js/tribulation.js` — Decoupled `TribulationController` state machine (`IDLE → GATHER_CLOUDS → WAVE_ACTIVE → LIGHTNING_STRIKE → ASCEND_SUCCESS / TRIBULATION_FAIL`).
- `xiuxian/js/engine.js` — Game loop, combat, AI, skills, ribbons, 8-sword lotus, floating weapon/relic, dissolve particles, four-canvas render, HUD.
- `xiuxian/js/main.js` — DOM bindings, drawer live preview, save modal, toolbar state, pause/visibility lifecycle.
- `xiuxian/verify_xiuxian.mjs` — Headless Node regression covering assets, maps, realms, equipment, tribulations, defeats, saves, and WebGL2 fallback.

---

### Task 1: Save Implementation Plan & Copy 7 Reused VFX
- [x] Write `docs/superpowers/plans/2026-12-31-xiuxian-phase1.md`.
- [ ] Copy 7 VFX PNGs from `wuxia/assets/` to `xiuxian/assets/`.
- [ ] Commit plan and copied VFX.

### Task 2: Generate & Matte All 2× HD Assets + QC Inspection
- [ ] Generate 2 `2048×1152` maps (`mortal_valley`, `qingyun_sect`), 2 prop sheets, 8 hero 4-tier sheets, 10 NPC/mob/demon/boss sheets, and 4 VFX/equipment sheets via `generate_image`.
- [ ] Process via Pillow + NumPy script (`process_assets.py`) with chroma despill, black-luminance alpha, 8-connected island cleanup (`< max(25, 0.012 * main_area)`), baseline foot alignment, target heights (`320px` hero, `300px` mob/NPC/demon, `400/420px` bosses, `380–440px` props, `180px` equip, `440px` VFX), labeled `128px` map grids, and QC contact sheets.
- [ ] Visually inspect grids & QC contact sheets via `view_file`; regenerate/retune any flawed sheet.
- [ ] Commit `xiuxian/assets/`.

### Task 3: Core Data, Equipment & Save Modules
- [ ] Create `constants.js`, `realms.js`, `equipment.js`, `save.js`.
- [ ] Create `xiuxian/verify_xiuxian.mjs` testing `realms`, `equipment` (including duplicate -> spirit stones), and `save` (including round-trip, `activeBreakthroughPill`, corrupt JSON backup, invalid equip ID rejection).
- [ ] Run `node --check` and `node xiuxian/verify_xiuxian.mjs` -> PASS, then commit.

### Task 4: Calibrated Dual Maps & Tribulation Controller
- [ ] Create `maps.js` (calibrated from inspected `bg_grid_*.png` coordinates) with `isWalkable`, `findPath` (`64×36` BFS), and `findNearestWalkable`.
- [ ] Create `tribulation.js` (`TribulationController`) matching DESIGN.md §5.2–§5.3 exact wave/bolt/demon/shield/pill/rollback rules.
- [ ] Extend `verify_xiuxian.mjs` with map walkability/BFS + tribulation success/fail/shield/deflect/demon/pill-mutex/clamp tests.
- [ ] Run `node --check` and `node xiuxian/verify_xiuxian.mjs` -> PASS, then commit.

### Task 5: Plan B WebGL2, Lighting, Art & Audio
- [ ] Create `art.js`, `lighting.js`, `webgl2_post.js`, `audio.js`.
- [ ] Extend `verify_xiuxian.mjs` with `webgl2_post.js` fallback-contract tests (missing WebGL2 & `SecurityError` on `texImage2D`).
- [ ] Run `node --check` and `node xiuxian/verify_xiuxian.mjs` -> PASS, then commit.

### Task 6: Engine, UI Shell & Drawer Panels
- [ ] Create `engine.js`, `index.html`, `styles.css`, `main.js`.
- [ ] Verify all 12 `<script defer>` tags match DESIGN.md §8.1 order.
- [ ] Commit UI and engine files.

### Task 7: 3-Layer Verification & Visual Audit
- [ ] Layer 1: `for f in xiuxian/js/*.js; do node --check "$f" || exit 1; done`.
- [ ] Layer 2: `node xiuxian/verify_xiuxian.mjs` (including asset dimensions & completeness).
- [ ] Layer 3: Serve via `python3 -m http.server 8765 --bind 127.0.0.1`, run Playwright E2E verifying HTTP 200 for all assets, 0 console/page errors, `gfxMode === 'webgl2'`, capture 6 screenshots (`valley_mortal`, `drawer_equip`, `equip_combat`, `tribulation_shield`, `sect_lotus_boss`, `fallback_2d`), stop server.
- [ ] Inspect all 6 screenshots via `view_file`; fix any defect found and re-verify.
- [ ] Verify `git status` clean and `git diff --name-only main..HEAD` strictly limited to `xiuxian/` (excluding `xiuxian/sample/`) and `docs/superpowers/plans/`.
