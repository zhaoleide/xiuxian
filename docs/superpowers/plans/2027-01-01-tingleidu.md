# 《凡尘问道 · 听雷渡》Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 做出从雨后渡口到沉剑潭再回村的 10 到 15 分钟单机首章，先交付可独立试玩的桥头战斗。

**Architecture:** 用固定镜头拍摄真实三维场景。逻辑每秒更新 60 次，渲染在相邻状态间插值。任务、碰撞、战斗与存档采用可单独测试的 ES 模块，模型动画读取同一条战斗时间轴。

**Tech Stack:** WebGL 2、Three.js 0.180.0、Blender 4.3、glTF 2.0、原生 JavaScript、Web Audio、Node 内置测试、Python Playwright 和 Chromium。

**Spec:** [《凡尘问道》第一章 · 听雷渡](../specs/2027-01-01-fanchen-first-chapter-design.md)

## Global Constraints

- 新入口 `/xiuxian/`。保留根游戏、`wuxia/`、`xiuxian/sample/` 及原设计稿。所有下列路径从仓库根计算。
- 桌面浏览器本地静态 HTTP，运行时无需外部接口。所有美术、故事和声音原创。角色、场景、触发器共用米制坐标，Y 朝上。
- 正交斜俯视约 38°，1280×720 下人物站立高度 85 到 100 像素。目标为桌面 720p 稳定 60 帧，另记软件渲染表现。
- 首章只到炼气，不做联网、挂机、跨界、抽卡。首轮以可读性和操作手感为验收重点。
- 以下为待执行计划。测试均在仓库根运行。浏览器用例先在独立终端执行 `python3 -m http.server 3000 --bind 127.0.0.1`，复用正确的已有服务。每次提交仅包含该任务列出的文件。

## Review Focus

1. 浏览器缩放或窗口比例改变后，点在桥上的位置仍和角色最终站位一致。
2. 按住攻击时切出窗口，回来后角色保持暂停且不会自动出招。
3. 剑印已满时再次同时命中多个目标，只替换最早的一枚。
4. 绕过桥头妖狼直接救人仍能学会召回，之后补打不会重复领取剑穗。
5. 击杀首领后未拾剑就刷新，回村能且只能领到同一柄剑一次。

---

## 画面依据

| [听雷渡](../art/tingleidu/01-village.png) | [石拱桥](../art/tingleidu/02-bridge.png) | [沉剑潭](../art/tingleidu/03-pool.png) |
| --- | --- | --- |
| ![渡口](../art/tingleidu/01-village.png) | ![桥头](../art/tingleidu/02-bridge.png) | ![首领](../art/tingleidu/03-pool.png) |
| 炉火、舟楫、留白的主路 | 看得清支撑脚、剑锋与第二头狼 | 金色召回线与冷白雷波 |

三张 AI 概念图只供美术参考。游戏按实测比例重新构建空间、动作与界面，文字通过 DOM 排版，召回图标在炼气后点亮。主角暂名陆青舟。以桥头为第一份验收画面。

## 文件分工

`xiuxian/src/main.mjs` 组装输入、固定步、画面与存档，`view.mjs` 加载场景、相机和角色，`nav.mjs` 管移动，`combat.mjs` 管挥剑与闪避，`marks.mjs` 管剑印，`chapter.mjs` 管剧情，`boss.mjs` 管首领，`save.mjs` 管持久化。三维源文件保留在 `xiuxian/art/`，发布文件放在 `xiuxian/assets/`。每个任务先写测试并确认出现预期失败，再实现和回归。

### Task 1 · 从村口走上石桥

**文件**　新建 `xiuxian/{index.html,style.css,package.json,package-lock.json}`、`xiuxian/src/{main,view,nav}.mjs`、`xiuxian/art/bridge.blend`、`xiuxian/assets/bridge.glb`、`xiuxian/tests/bridge.py`。在 `xiuxian/.gitignore` 忽略 node_modules 和 Blender 备份。

**接口**　`createView(canvas: HTMLCanvasElement): Promise<View>` 加载场景。View 提供 `pick(x:number,y:number):Vec3|null` 和 `draw(world:World,alpha:number):void`。Vec3 为三元数组。World 保存 hero、enemies、paused 和 timeMs。桥面和岸边以独立可行走三角面导出，`route(from:Vec3,to:Vec3,mesh:NavMesh):Vec3[]` 按共享边寻路。

- [ ] 新建 `test_bridge_pointer`，用 Python Playwright 打开 `/xiuxian/`。在 1280×720 和 1440×900 两个窗口点击投影后的桥面标记，读取仅在 `?test=1` 启用的 `window.__test.snapshot()`，断言终点误差小于 0.15 米、点击河水不穿岸、WASD 中止寻路。
- [ ] 执行 `python3 xiuxian/tests/bridge.py`，确认缺少游戏画布时失败。脚本直接运行测试函数，断言异常须传递到进程。
- [ ] 在 xiuxian 中执行 `npm install --save-exact three@0.180.0`，锁定 three 精确版本并生成锁文件。用 import map 指向本地 three.module.js 和 addons 目录。新建桥面、青石、槐树、水流、灯笼和绑定骨骼的主角，导出 Idle、Run 动作。按画布客户区坐标做射线检测，贴坡行走并淡出遮挡树冠，显示 WebGL 2 不可用提示。
- [ ] 运行 `npm ci --prefix xiuxian && python3 xiuxian/tests/bridge.py`，两种尺寸通过。截图量取站姿高度、确认转向不靠镜像、脚底贴桥。
- [ ] 提交 `feat: 让主角从渡口走过石桥`。

### Task 2 · 桥头试剑，首个可独立试玩版本

**文件**　新增 `xiuxian/src/{combat,input,audio}.mjs`、`xiuxian/tests/combat.test.mjs`。更新任务 1 的模型、入口、样式、主循环、视图和浏览器用例。

**接口**　消费 World 与 View。输入模块产出 `Command`，包含 move、attackTarget、dodge、interact、pause。每步调用 `stepCombat(world:World,cmd:Command,dtMs:number):Event[]`，事件含 kind、source、target、position，画面和音效共同消费。

- [ ] 在 `combat.test.mjs` 用 node:test 注册以下断言，测试通过薄封装 `duel()` 在无遮挡地面生成持剑者与木桩，`advanceTo` 以开招为零点逐步推进。
  ```js
  test('同一刀不会在起手或收势中再次命中', () => {
    const d = duel()
    d.attack()
    assert.equal(d.advanceTo(119).hits, 0)
    assert.equal(d.advanceTo(219).hits, 1)
    assert.equal(d.advanceTo(400).hits, 1)
  })
  ```
  另测挥空无停顿、第三击踏步、收势可取消、闪身不穿墙。浏览器补 `test_blur`，按住攻击触发失焦，恢复焦点后仍暂停，继续时没有残余攻击。
- [ ] 运行 `node --test xiuxian/tests/combat.test.mjs`，确认缺少战斗模块。
- [ ] 加入三段剑、妖狼蓄力扑击与落地硬直、影子与水花。按 120/100/180 毫秒起手、剑锋扫掠、收势分段。保存本刀命中集合，命中停顿 45 毫秒，末 120 毫秒接受下一刀。闪身 300 毫秒，中间 150 毫秒无敌，冷却 1.2 秒。左键移动或追击，空格闪身，失焦清空输入。左上放头像和气血，右上显示地名与线索，底部放普攻、闪身、召回与药品。制作同步的脚步、剑、狼和碰撞音效。
- [ ] 运行 `node --test xiuxian/tests/combat.test.mjs && python3 xiuxian/tests/bridge.py`。检查八方向、关掉特效仍能辨认攻击、录制 720p 帧时并标明 GPU 或软件渲染。与桥头概念图并排评估走位和轮廓。
- [ ] 提交 `feat: 完成石桥妖狼遭遇战`。

### Task 3 · 两条路与第一次收剑

**文件**　新增 `xiuxian/src/{chapter,marks}.mjs`、`xiuxian/tests/chapter.test.mjs`、`xiuxian/art/valley.blend`、`xiuxian/assets/valley.glb`。更新主循环、视图、导航、输入、音效与页面。

**接口**　World 增加 chapter、marks、equipment。用 `progress(world:World,event:Event):void` 推进任务，`mark(world:World,point:Vec3):void` 留印，`recall(world:World):Event[]` 生成飞剑。沿用任务 2 的事件字段。

- [ ] 添加 `rescueBeforeQuest`，先救人后击狼，断言雷纹穗数量为 1 且开闸。添加 `markLimit`，满三印后第三击同时击中双狼，只替换最旧的一枚，八秒过期。添加 `recallLine`，两敌成线各受一次伤害，离线不受伤，空按不进冷却。
- [ ] 执行 `node --test xiuxian/tests/chapter.test.mjs`，确认缺少剧情模块。
- [ ] 制作炉火、渔民、铁匠、竹林上坡、磨坊、铸剑坊、驭狼人和阿绫。两岔路均连通，铸剑坊距桥至少两屏。按设计稿实现锤声引路、先救人补穗、训练、开闸与回村短路。雷纹穗第三击留印，回风穗闪避成功留印。右键沿直线召回至施法时位置，冷却两秒。切穗清印。数字 1 用药，上限三瓶，休息至少补至两瓶。
- [ ] 执行 `node --test xiuxian/tests/*.test.mjs`，全部通过。实走两路，验证不接任务也能入炼气、错过教学可以重试。
- [ ] 提交 `feat: 完成岔路探索与飞剑召回`。

### Task 4 · 沉剑潭首领与换装

**文件**　新增 `xiuxian/src/{boss,gear}.mjs`、`xiuxian/tests/boss.test.mjs`、`xiuxian/art/pool.blend`、`xiuxian/assets/pool.glb`，更新主循环、章节、战斗、视图、音效、界面及输入。

**接口**　`stepBoss(world:World,dtMs:number):Event[]` 和 `rollSword(round:number,random:()=>number):Sword`。Sword 保存 id、穿透增伤与闪避留印两个开关。World 增加 round、handlerDead、boss、pendingSword 和 inventory。

- [ ] 写 `reinforcements` 覆盖半血时驭狼人健在只召两头狼一次、清理驭狼人后战败重试仍无援兵、回村再战刷新。写 `chargeAndWave` 覆盖撞柱两秒硬直、两轮雷波和石台安全。写 `swordRoll` 注入 0、0.6、0.99 覆盖首次单词条与再战双词条，换装后实际攻击验证效果。
- [ ] 执行 `node --test xiuxian/tests/boss.test.mjs`，确认缺少首领模块。
- [ ] 制作雷角兽的刨地、冲撞、撞柱、雷波与倒地动作，白色雷波和金色召回分别显示。半血触发援兵检查。战败从最近休息点重试。首胜随机值小于 0.5 取第二目标起增伤 30%，否则闪避后下一剑额外留印。再战随机值大于等于 0.9 时同时获得两条。每轮只生成一柄剑，存入 pendingSword。保留自由行动，点取入库，回村可补领。I 比较并暂停，脱战可换装，Esc 逐层退出，铁匠处再战，木桩和摆锤可试剑。
- [ ] 执行 `node --test xiuxian/tests/*.test.mjs`，全部通过。用普通剑法取胜一次，再用走位召回击穿援兵。
- [ ] 提交 `feat: 加入雷角兽、战利品和回村再战`。

### Task 5 · 保存、重试与整章验收

**文件**　新增 `xiuxian/src/save.mjs`、`xiuxian/tests/{save.test.mjs,journey.py}`、`xiuxian/README.md`。更新主循环、界面与章节。

**接口**　`save(world:World,storage:Storage):void`、`load(storage:Storage):World`。共用键 `tingleidu.v1`，序列化版本、任务和闸门、境界、剑穗、药量、装备、库存、重试点、轮次、驭狼人状态、首领结算与待领剑。读档清除剑印和战斗临时状态。

- [ ] 写 `unclaimedDrop`，击杀后直接载入两次，检查待领剑 id 和词条一致，领取再载入后库存只有一柄。写 `corruptedSave` 和 `quotaExceeded`，断言保留原数据、提示保存失败。浏览器新档从村口走两条分支，入道、战败、胜利、刷新、找铁匠领取和再战，捕获页面异常及失败请求。
- [ ] 执行 `node --test xiuxian/tests/save.test.mjs`，确认缺少存档模块。
- [ ] 击杀时把首领结算与待领剑写入同一份快照。补领取剑时同次移除待领项并写入库存。开始下一轮前自动入库任何未领剑。剧情推进、换装、拾取、回村后立即保存。坏档备份成功前禁止覆盖。README 写明安装、启动、测试、浏览器和实测帧时。
- [ ] 执行 `node --test xiuxian/tests/*.test.mjs && python3 xiuxian/tests/bridge.py && python3 xiuxian/tests/journey.py`。确认所有测试实际运行，两路均可回村，无资源错误。另记录首次试玩者能否独立找到铸剑坊、解释两种剑穗并完成一次主动走位收剑。无人试玩时保留未验证标记。
- [ ] 提交 `feat: 保存听雷渡进度并验证完整旅程`。
