import test from 'node:test'
import assert from 'node:assert/strict'
import {bestiary,makeEnemy} from '../bestiary.mjs'
import {region,safe} from '../world.mjs'
import {raster,rect,straight,line,route,dist,WATER,canWalk} from '../path.mjs'
import {evade} from '../spells.mjs'
import {tickMonsters,enemyHit,inHazard,blockedByIce} from '../monsters.mjs'

const fauna = {
  he:'妖狼 山豕 竹魅 山贼刀客 山贼弓手 河蚌精 驭狼人 雷角兽',
  sha:'沙蝎 遁沙虫 焰蜥 投矛匪 甲俑 滚石怪 沙将军 熔岩巨灵',
  ze:'毒蛛 瘴蜂 藤妖 泥偶 蛊师 鳄妖 织雾婆 九首泽蛟',
  xue:'冰魈 雪豹 寒鸦 冰甲卒 雪巫 冻魂 狼骑统领 霜背巨猿',
  hai:'潮蟹 鳗妖 鲛兵 螺妖 海寇 灯鱼 船阵师 覆海龙王'
}

test('营地以地区和序号选种，每区六种常见、一名精英、一名首领',()=>{
  assert.equal(new Set(bestiary.map(d=>d.kind)).size,40)
  assert.deepEqual(bestiary.slice(0,8).map(d=>d.kind),['wolf','boar','bamboo','bandit','archer','clam','handler','horn'])
  assert.deepEqual(bestiary.map(d=>[d.region,d.name,d.elite,d.boss]),
    Object.entries(fauna).flatMap(([region,names])=>names.split(' ').map((n,i)=>[region,n,i===6,i===7])))
})

test('营地决定出生等级，移动和受伤不污染出生点或同种怪物',()=>{
  const p = {x:3,y:4}
  const a = makeEnemy('wolf',1,p,1), b = makeEnemy('wolf',2,p,20)
  assert.equal(a.hp,45)
  assert.ok(b.maxHp>a.maxHp && b.damage>a.damage)
  a.x += 3
  a.hp = 0
  p.y = -1
  assert.deepEqual(a.home,{x:3,y:4})
  assert.equal(b.y,4)
  assert.equal(b.hp,b.maxHp)
  assert.equal(makeEnemy('wolf',3,p,1).hp,45)
  for (const def of bestiary) {
    const e = makeEnemy(def.kind,1,p,1)
    assert.ok(e.hp>0 && e.speed>0)
    if (!e.elite && !e.boss) assert.ok(e.damage>=3 && e.damage<=6,e.name)
  }
})

function arena(kind,d=1.5) {
  const map = {width:96,height:96,props:[]}
  raster(map)
  const first = makeEnemy(kind,1,{x:40,y:40},1)
  const g = {
    map,region:first.region,mode:'field',time:0,rng:()=>.3,
    p:{round:1,chapter:{},relics:[],equipment:{},handlerDead:false},
    e:first,enemies:[first],effects:[],hazards:[],hits:[],
    hero:{x:40+d,y:40,dir:Math.PI,hp:100,maxHp:100},
    walkable:(x,y)=>canWalk(map,x,y),straight:(a,b)=>straight(map,a,b),visible:(a,b)=>line(map,a,b),
    safe:()=>false,
    move(a,dx,dy) {
      const p = {x:a.x+dx,y:a.y+dy}
      if (!g.straight(a,p)) return false
      Object.assign(a,p)
      return true
    },
    seek(a,b,d) {
      const p = route(map,a,b,200)?.[0]
      if (!p) return false
      const f = Math.min(1,d/(dist(a,p)||1))
      return g.move(a,(p.x-a.x)*f,(p.y-a.y)*f)
    },
    hurt(amount,source) {
      const h = g.hero
      if (evade(g,source)) return 0
      const loss = Math.min(h.hp,amount)
      h.hp -= loss
      g.hits.push({loss,source,time:g.time})
      return loss
    },
    summon(e,kind,p) {
      const add = makeEnemy(kind,g.enemies.length+1,p,e.level)
      add.summon = true
      g.enemies.push(add)
      return add
    }
  }
  return g
}

function step(g) {
  g.time += 1/30
  tickMonsters(g,1/30)
}
function run(g,seconds) {
  for (let i=0;i<Math.round(seconds*30);i++) step(g)
}
function until(g,done,seconds=5) {
  const stop = g.time+seconds
  while (!done() && g.time<stop) step(g)
  assert.ok(done(),g.e.name+' 超时 '+g.time)
}
function windup(g) {
  until(g,()=>g.e.windup)
  return g.e.windup
}
function release(g) {
  const warning = windup(g)
  until(g,()=>!g.e.windup)
  return warning
}

test('新怪静候，接敌朝玩家追击，离巢太远取消仇恨并回出生点',()=>{
  const g = arena('bandit',25), e = g.e
  run(g,1)
  assert.ok(!e.aggro && !e.moving && dist(e,e.home)===0)
  Object.assign(g.hero,{x:40,y:47})
  run(g,.5)
  assert.ok(e.aggro && e.moving && e.y>40)
  assert.ok(Math.abs(e.dir-Math.PI/2)<.05)
  g.hero.y += 40
  step(g)
  assert.equal(e.aggro,false)
  run(g,2)
  assert.ok(!e.moving && dist(e,e.home)<.1)
})

test('隔墙不主动追击，秘境会沿路寻找远处的目标',()=>{
  const g = arena('bandit',5)
  rect(g.map,43,40,1,6)
  run(g,1)
  assert.equal(g.e.aggro,false)
  g.mode = 'secret'
  g.hero.x = 62
  run(g,.5)
  assert.ok(g.e.aggro && g.e.moving)
  assert.ok(Math.abs(g.e.y-40)>.25)
})

test('定身停步，减速到时恢复，受击即警觉而不重复扣血',()=>{
  const g = arena('bandit',13), e = g.e
  const hp = e.hp
  assert.equal(enemyHit(g,e,10,'basic'),10)
  assert.ok(e.aggro && e.hp===hp)
  e.rootUntil = .55
  run(g,.5)
  assert.equal(e.x,40)
  e.slowUntil = 1.55
  run(g,1)
  const x = e.x
  run(g,1)
  assert.ok(x>40 && e.x-x>x-40)
})

test('刀客侧砍有预警，刀刃锁向侧前方且不追踪背后目标',()=>{
  for (const side of [-1,1]) {
    const g = arena('bandit'), w = windup(g)
    assert.ok(w.start<w.until && w.warning && g.hazards.includes(w))
    assert.ok(g.e.actionEnd>g.time && !g.hits.length)
    const flank = {x:40,y:40+Math.sign(Math.sin(w.dir))*1.2}
    assert.ok(inHazard(w,flank))
    Object.assign(g.hero,side===1 ? flank : {x:38.5,y:40})
    release(g)
    assert.equal(g.hits.length,side===1 ? 1 : 0)
    assert.ok(!g.hazards.includes(w))
  }
})

test('起手后倒地、被打断、玩家战败或进入村口都要撤掉预警',()=>{
  for (const stop of [
    g=>{g.e.hp=0},g=>{g.e.stunUntil=g.time+1},g=>{g.hero.hp=0},g=>{g.safe=p=>p.x>41}
  ]) {
    const g = arena('bandit')
    windup(g)
    stop(g)
    step(g)
    assert.ok(!g.e.windup && !g.hazards.length)
    run(g,.8)
    assert.equal(g.hits.length,0)
  }
})

test('近战不可跨河，玩家进村后追兵不能入村或继续攻击',()=>{
  const g = arena('bandit',1.7)
  rect(g.map,41,40,.5,14,WATER)
  run(g,.9)
  assert.ok(g.e.aggro && !g.e.windup && !g.hits.length)
  g.safe = p=>p.x>41
  run(g,3)
  assert.ok(!g.e.aggro && !g.safe(g.e) && !g.hits.length)
})

test('大群会错峰蓄力，单帧不让二十次侧砍一起打中',()=>{
  const g = arena('bandit')
  for (let i=2;i<=20;i++) g.enemies.push(makeEnemy('bandit',i,g.e,1))
  run(g,1)
  assert.ok(g.hits.length>0 && g.hits.length<=6)
  assert.ok(g.hero.hp>50)
})

test('妖狼起跳前钉住落点，扑咬到身前一次，横移可避开',()=>{
  for (const dodge of [true,false]) {
    const g = arena('wolf',3.3)
    const w = windup(g)
    assert.equal(g.e.x,40)
    assert.ok(inHazard(w,g.hero))
    if (dodge) g.hero.y += 2
    release(g)
    assert.equal(g.e.action,'Pounce')
    run(g,.45)
    assert.equal(g.hits.length,dodge ? 0 : 1)
    assert.ok(g.e.x>42 && g.e.x<43.3 && g.e.y===40)
  }
})

test('山豕冲出预警直线，撞退玩家，河流和定身都能挡住突进',()=>{
  for (const block of ['none','river','root']) {
    const g = arena('boar',4)
    const w = windup(g)
    assert.ok(w.tx>44 && inHazard(w,g.hero) && !inHazard(w,{x:43,y:42}))
    if (block==='river') rect(g.map,42,40,1,12,WATER)
    if (block==='root') g.e.rootUntil = g.time+2
    run(g,1.55)
    if (block==='none') {
      assert.ok(g.e.x>44 && g.hero.x>44 && g.hits.length===1)
    } else assert.ok(g.e.x<42 && !g.hits.length)
  }
})

test('竹魅远缠命中后才定身，精准闪避不留控制',()=>{
  for (const evade of [true,false]) {
    const g = arena('bamboo',4)
    windup(g)
    if (evade) g.hero.invulnerableUntil = g.time+2
    release(g)
    assert.equal(g.hero.rootUntil>g.time,!evade)
    assert.equal(g.e.x,40)
  }
})

test('山贼弓手先后撤再射，飞箭被剑罡挡住，无遮挡的河面可以穿过',()=>{
  const g = arena('archer')
  windup(g)
  assert.ok(g.e.x<39.5)
  Object.assign(g.hero,{blockArrow:true,shieldUntil:g.time+2})
  release(g)
  assert.ok(!g.hero.blockArrow && !g.hits.length)
  const far = arena('archer',6)
  rect(far.map,43,40,2,18,WATER)
  release(far)
  assert.equal(far.hits[0]?.source,'arrow')
  windup(far)
  rect(far.map,43,40,2,18)
  release(far)
  assert.equal(far.hits.length,1)
})

test('河蚌精闭壳减伤，破甲与开壳可绕过防御',()=>{
  const g = arena('clam')
  windup(g)
  assert.ok(enemyHit(g,g.e,20,'s0')<10)
  g.e.armorBreakUntil = g.time+.3
  assert.ok(enemyHit(g,g.e,20,'s0')>=20)
  release(g)
  assert.equal(enemyHit(g,g.e,20,'s0'),20)
  assert.equal(g.hits.length,1)
})

test('驭狼人吹哨只召一对援军，选点避开村落，哨声可被打断',()=>{
  const g = arena('handler',5)
  g.safe = p=>p.y>40.3
  release(g)
  assert.equal(g.enemies.length,3)
  const [a,b] = g.enemies.slice(1)
  assert.ok(a.kind==='wolf' && b.kind==='wolf' && !g.safe(a) && !g.safe(b) && dist(a,b)>1)
  run(g,6)
  assert.equal(g.enemies.length,3)
  const other = arena('handler',5)
  windup(other)
  other.e.stunUntil = other.time+.5
  run(other,1.4)
  assert.equal(other.enemies.length,1)
})

function pillars(g) {
  for (const x of [33,47]) {
    rect(g.map,x,40,1.6,1.5)
    g.map.props.push({type:'spire',x,y:40})
  }
}

test('雷角兽冲撞锁定直线，诱它撞柱会眩晕易伤，撞普通障碍不露破绽',()=>{
  for (const side of [-1,1,0]) {
    const g = arena('horn',side<0 ? -5 : 5), e = g.e
    if (side) pillars(g)
    else rect(g.map,47,40,1,4)
    const w = windup(g)
    assert.ok(inHazard(w,g.hero) && Math.abs(w.tx-40)>6)
    g.hero.y += 3
    run(g,2)
    assert.ok(!g.hits.length && g.walkable(e.x,e.y))
    assert.equal(e.exposedUntil>g.time,!!side)
    if (side) {
      assert.ok((e.x-40)*side>5 && e.stunUntil>g.time)
      assert.ok(enemyHit(g,e,20,'basic')>20)
      run(g,3)
      assert.equal(enemyHit(g,e,20,'basic'),20)
    }
  }
})

test('雷角兽半血援军只在未除哨台驭狼人的野外剧情触发一次',()=>{
  for (const mode of ['field','secret','trial']) for (const dead of [true,false]) {
    const g = arena('horn',4)
    g.mode = mode
    g.e.guardian = mode==='secret'
    g.p.handlerDead = dead
    g.e.hp /= 2
    run(g,2)
    assert.equal(g.enemies.length,mode==='field' && !dead ? 3 : 1)
    assert.equal(g.p.handlerDead,dead)
    assert.ok(g.hits.length)
  }
})

test('首领出界即返巢，取消冲撞和预警，回巢后恢复气血',()=>{
  const g = arena('horn',5), e = g.e
  release(g)
  run(g,.2)
  assert.ok(e.x>41)
  e.hp -= 20
  g.hero.x = 70
  step(g)
  assert.ok(!e.aggro && !e.windup && !g.hazards.length)
  assert.equal(enemyHit(g,e,10,'s0'),0)
  run(g,3)
  assert.ok(e.hp===e.maxHp && dist(e,e.home)<.1 && !g.hits.length)
})

function ally(g,kind,x,y) {
  const a = makeEnemy(kind,g.enemies.length+1,{x,y},1)
  g.enemies.push(a)
  return a
}

test('沙蝎尾刺附毒，服药清毒或回到安全区后停止毒发',()=>{
  for (const cure of ['none','antidote','village']) {
    const g = arena('scorpion',2)
    release(g)
    assert.ok(g.hero.poisonUntil>g.time)
    if (cure==='antidote') g.hero.poisonUntil = 0
    if (cure==='village') g.safe = p=>p.x>=41
    run(g,1.2)
    assert.equal(g.hits.some(h=>h.source==='poison'),cure==='none')
  }
})

test('遁沙虫潜行期间避开刀剑，钻出时只能命中原落点',()=>{
  const g = arena('worm',4.5)
  windup(g)
  assert.equal(enemyHit(g,g.e,10,'basic'),0)
  g.hero.y += 3
  release(g)
  assert.ok(g.e.x>43 && !g.hits.length)
  assert.ok(enemyHit(g,g.e,10,'basic')>0)
})

test('焰蜥吐火扇区，离开落火点就不再受灼烧',()=>{
  for (const move of [true,false]) {
    const g = arena('lizard',3)
    const w = windup(g)
    assert.ok(inHazard(w,{x:43,y:41}) && !inHazard(w,{x:39,y:40}))
    release(g)
    assert.equal(g.hits.length,1)
    if (move) g.hero.y += 3
    run(g,1.1)
    assert.equal(g.hits.length>1,!move)
  }
})

test('投矛匪三路齐射，走出中线也会中侧矛，近处重合只结算一次',()=>{
  for (const d of [1,6]) {
    const g = arena('javelin',d)
    windup(g)
    const lanes = g.hazards.filter(h=>h.warning)
    assert.equal(lanes.length,3)
    if (d>1) {
      const flank = lanes.find(h=>h.ty>41)
      Object.assign(g.hero,{x:flank.tx,y:flank.ty})
    }
    release(g)
    assert.equal(g.hits.length,1)
    assert.equal(g.hazards.length,0)
  }
})

test('甲俑正面举盾掩护后排，贯穿、绕背、破甲与商队剑能破阵',()=>{
  const g = arena('guardian'), e = g.e
  const rear = ally(g,'javelin',38,40)
  rear.stunUntil = 2
  windup(g)
  const hit = (target,source='basic')=>enemyHit(g,target,20,source)
  assert.ok(hit(e)<15 && hit(rear)<20)
  assert.equal(hit(rear,'s0'),20)
  g.p.equipment.sword = {id:'caravan-blade'}
  assert.ok(hit(e)>20)
  g.p.equipment.sword = null
  g.hero.x = 39
  assert.equal(hit(e),20)
  g.hero.x = 41.5
  e.armorBreakUntil = g.time+3
  assert.ok(hit(e)>=20 && hit(rear)===20)
})

test('滚石怪沿直线越滚越快，掠过玩家只伤一次',()=>{
  const g = arena('boulder',4)
  release(g)
  run(g,.3)
  const x = g.e.x
  run(g,.3)
  assert.ok(x>40 && g.e.x-x>x-40)
  run(g,.65)
  assert.ok(g.e.x>46 && g.hits.length===1)
})

test('沙将军号令周围部众列盾墙，远处部众不受保护',()=>{
  const g = arena('general',4)
  const near = ally(g,'javelin',41,41), far = ally(g,'javelin',41,52)
  near.stunUntil = far.stunUntil = 3
  release(g)
  assert.ok(enemyHit(g,near,20,'basic')<20)
  assert.equal(enemyHit(g,far,20,'basic'),20)
  g.time += 5
  assert.equal(enemyHit(g,near,20,'basic'),20)
})

test('熔岩巨灵裂地后留熔浆，踏上可走岩脊免伤，巨灵趁隙可击',()=>{
  for (const hide of [true,false]) {
    const g = arena('magma',5)
    const w = release(g)
    assert.ok(w.tx && g.hits.length===1)
    const ridge = g.hazards.find(h=>h.kind==='ridge')
    const lava = g.hazards.find(h=>h.kind==='lava')
    assert.ok(ridge?.safe && g.walkable(ridge.x,ridge.y))
    assert.ok(inHazard(lava,g.hero) && !inHazard(lava,ridge) && !inHazard(ridge,ridge))
    if (hide) Object.assign(g.hero,{x:ridge.x,y:ridge.y})
    run(g,1.3)
    assert.equal(g.hits.length>1,!hide)
    assert.ok(g.e.exposedUntil>g.time && enemyHit(g,g.e,20,'t7')>20)
    g.enemies = []
    step(g)
    assert.equal(g.hazards.length,0)
  }
})

test('毒蛛织网持续减速，雷罡可免，移动出网后短时消退',()=>{
  for (const immune of [true,false]) {
    const g = arena('spider',4)
    if (immune) g.hero.slowImmuneUntil = 5
    release(g)
    assert.ok(g.hazards.some(h=>h.kind==='web' && inHazard(h,g.hero)))
    run(g,.35)
    assert.equal(g.hero.slowUntil>g.time,!immune)
    g.hero.y += 3
    run(g,.85)
    assert.ok(!(g.hero.slowUntil>g.time))
  }
})

test('瘴蜂聚群可增强蛰刺，单只或失去同伴时恢复原伤害',()=>{
  const g = arena('wasp')
  const peer = ally(g,'wasp',39,41)
  peer.stunUntil = 5
  release(g)
  peer.hp = 0
  release(g)
  assert.ok(g.hits[0].loss>g.hits[1].loss && g.hits[1].loss===g.e.damage)
})

test('藤妖将人拉近，缠藤不会拖人过河',()=>{
  for (const river of [true,false]) {
    const g = arena('vine',4)
    windup(g)
    if (river) rect(g.map,43,40,1,12,WATER)
    release(g)
    assert.equal(g.hero.x<43,!river)
  }
})

test('泥偶半血裂成两个小泥偶，分身不能无限分裂',()=>{
  const g = arena('golem')
  g.e.hp = 20
  release(g)
  assert.equal(g.enemies.length,3)
  for (const child of g.enemies.slice(1)) {
    assert.ok(child.kind==='golem' && child.hp<g.e.maxHp)
    child.hp = 1
  }
  run(g,5)
  assert.equal(g.enemies.length,3)
})

test('蛊师优先治疗受伤的同伴，不能隔墙抬血或复活',()=>{
  for (const stop of ['none','wall','dead']) {
    const g = arena('shaman',4)
    const target = ally(g,'golem',39,43)
    target.hp = 33
    target.stunUntil = 3
    const w = windup(g)
    assert.ok(!inHazard(w,target))
    if (stop==='wall') rect(g.map,40,42,5,1)
    if (stop==='dead') target.hp = 0
    release(g)
    assert.equal(target.hp>33,stop==='none')
    assert.ok(target.hp<=target.maxHp && !g.hits.length)
  }
})

test('鳄妖远处伏击不暴露，进入伏击圈才扑出，第二次普通咬击较轻',()=>{
  const g = arena('croc',7)
  run(g,2)
  assert.ok(!g.e.aggro && dist(g.e,g.e.home)===0)
  g.hero.x = 43
  release(g)
  run(g,.45)
  assert.ok(g.e.x>41 && g.hits.length===1)
  release(g)
  assert.ok(g.hits[1].loss<g.hits[0].loss)
})

test('织雾婆遮蔽雾中同伴，近身能破雾，施法者倒地后立即散雾',()=>{
  const g = arena('mist',6)
  const allyInFog = ally(g,'spider',41,40)
  release(g)
  assert.ok(g.hazards.some(h=>h.kind==='fog'))
  assert.ok(enemyHit(g,allyInFog,20,'t0')<20)
  g.hero.x = 42.5
  assert.equal(enemyHit(g,allyInFog,20,'basic'),20)
  g.hero.x = 46
  g.e.hp = 0
  step(g)
  assert.equal(enemyHit(g,allyInFog,20,'t0'),20)
})

test('九首泽蛟九头轮流喷毒，斩断当前毒囊可取消这次吐息并露出破绽',()=>{
  const g = arena('hydra',4)
  g.hero.hp = 1000
  const heads = new Set()
  for (let i=0;i<9;i++) heads.add(release(g).head)
  assert.equal(heads.size,9)
  assert.ok(g.hero.poisonUntil>g.time)
  const h = windup(g)
  assert.ok(enemyHit(g,g.e,3,'basic')>0 && g.e.windup)
  enemyHit(g,g.e,50,'s7')
  assert.ok(!g.e.windup && !g.hazards.includes(h))
  assert.ok(g.e.exposedUntil>g.time && enemyHit(g,g.e,20,'basic')>20)
  const casts = g.hits.filter(hit=>hit.source==='hydra').length
  run(g,1.1)
  assert.equal(g.hits.filter(hit=>hit.source==='hydra').length,casts)
  for (let i=0;i<9;i++) assert.notEqual(release(g).head,h.head)
})

test('冰魈跳砸落点范围减速，雷罡只免减速',()=>{
  for (const immune of [true,false]) {
    const g = arena('yeti',4)
    if (immune) g.hero.slowImmuneUntil = 3
    windup(g)
    g.hero.y += 1.4
    release(g)
    run(g,.4)
    assert.ok(g.e.x>43 && g.hits.length===1)
    assert.equal(g.hero.slowUntil>g.time,!immune)
  }
})

test('雪豹绕至身后才扑击，转身面向它能减少背刺伤害',()=>{
  const loss = []
  for (const turn of [true,false]) {
    const g = arena('leopard',2)
    windup(g)
    assert.ok(g.e.x>g.hero.x)
    if (turn) g.hero.dir = 0
    release(g)
    loss.push(g.hits[0].loss)
  }
  assert.ok(loss[0]<loss[1])
})

test('寒鸦俯冲穿过原目标，侧移能躲开，位置留在玩家身后',()=>{
  const g = arena('raven',5)
  const w = windup(g)
  assert.ok(w.tx>g.hero.x)
  g.hero.y += 2
  release(g)
  run(g,.7)
  assert.ok(g.e.x>g.hero.x && !g.hits.length)
})

test('冰甲卒架势中近战打它会遭到重击，破甲打断反击',()=>{
  const loss = []
  for (const broken of [false,true]) {
    const g = arena('sentinel')
    windup(g)
    if (broken) g.e.armorBreakUntil = g.time+2
    assert.equal(enemyHit(g,g.e,20,'basic')<20,!broken)
    release(g)
    loss.push(g.hits[0].loss)
  }
  assert.ok(loss[0]>loss[1])
})

test('雪巫冰墙拦路及视线，端点外可绕行，杀死施术者会立即融化',()=>{
  const g = arena('witch',5)
  release(g)
  const wall = g.hazards.find(h=>h.kind==='wall')
  assert.ok(wall && blockedByIce(g,g.e,g.hero))
  assert.ok(!blockedByIce(g,{x:40,y:44},{x:45,y:44}))
  assert.ok(blockedByIce(g,{x:40,y:38},{x:45,y:42}))
  g.e.hp = 0
  step(g)
  assert.ok(!blockedByIce(g,g.e,g.hero))
})

test('冻魂只吸收实际造成的伤害，不能把闪避掉的攻击算作治疗',()=>{
  for (const evade of [true,false]) {
    const g = arena('wraith',3.5)
    g.e.hp -= 10
    const hp = g.e.hp
    if (evade) g.hero.invulnerableUntil = 5
    release(g)
    assert.equal(g.e.hp-hp,100-g.hero.hp)
    assert.equal(g.e.hp>hp,!evade)
  }
})

test('狼骑统领从远处发起骑冲，撞到人会短暂冻结，御寒符缩短冻结',()=>{
  const duration = []
  for (const cold of [true,false]) {
    const g = arena('rider',7)
    if (cold) g.p.relics.push('cold')
    const w = windup(g)
    assert.ok(w.tx>47 && g.e.x===40)
    until(g,()=>g.hits.length)
    duration.push(g.hero.freezeUntil-g.time)
    run(g,.45)
    assert.ok(g.e.x>47 && g.hits.length===1)
  }
  assert.ok(duration[0]>0 && duration[0]<duration[1])
})

test('霜背巨猿震落冰锥，岩棚避险后仍能反击虚弱巨猿',()=>{
  for (const hide of [true,false]) {
    const g = arena('ape',4)
    const w = windup(g)
    const shelter = g.hazards.find(h=>h.kind==='shelter')
    assert.ok(shelter?.safe && !inHazard(w,shelter) && inHazard(w,g.hero))
    if (hide) Object.assign(g.hero,{x:shelter.x,y:shelter.y})
    release(g)
    assert.equal(g.hero.freezeUntil>g.time,!hide)
    assert.equal(g.hits.length,hide ? 0 : 1)
    assert.ok(g.e.exposedUntil>g.time && enemyHit(g,g.e,20,'basic')>20)
  }
})

test('潮蟹横移再夹击，贴身先偏离原来的攻击线',()=>{
  const g = arena('crab')
  windup(g)
  assert.ok(Math.abs(g.e.y-40)>.45 && Math.abs(g.e.x-40)<.25)
  release(g)
  assert.equal(g.hits.length,1)
})

test('鳗妖近身放电再激起一次余电，远离水环能避过第二段',()=>{
  for (const move of [true,false]) {
    const g = arena('eel',2)
    release(g)
    assert.equal(g.hits.length,1)
    if (move) g.hero.x += 5
    run(g,1.2)
    assert.equal(g.hits.length,move ? 1 : 2)
  }
})

test('鲛兵向前突刺，细长矛线内外命中不同',()=>{
  for (const dodge of [true,false]) {
    const g = arena('merman',3)
    const h = windup(g)
    assert.ok(h.tx>=43 && h.radius<.7)
    if (dodge) g.hero.y += 1
    release(g)
    assert.equal(g.hits.length,dodge ? 0 : 1)
    assert.ok(g.e.x>40.4)
  }
})

test('螺妖蓄力时最多反弹一次远攻，近攻和破甲不会触发',()=>{
  const g = arena('conch',4)
  windup(g)
  g.e.armorBreakUntil = g.time+.05
  enemyHit(g,g.e,20,'t0')
  run(g,.1)
  enemyHit(g,g.e,20,'basic')
  assert.ok(!g.hits.length)
  enemyHit(g,g.e,20,'s0')
  enemyHit(g,g.e,20,'s0')
  assert.equal(g.hits.length,1)
  assert.ok(g.hits[0].loss>0 && g.hits[0].loss<20)
})

test('海寇撒网范围缠足，挣脱后残留短时减速',()=>{
  const g = arena('pirate',4)
  windup(g)
  g.hero.y += 1.2
  release(g)
  assert.ok(g.hero.rootUntil>g.time && g.hero.slowUntil>g.hero.rootUntil)
})

test('灯鱼发光后逐渐将目标牵近，路径受阻时不能穿过墙或河',()=>{
  for (const river of [true,false]) {
    const g = arena('angler',4)
    release(g)
    if (river) rect(g.map,43,40,.5,8,WATER)
    run(g,.35)
    const x = g.hero.x
    run(g,1.1)
    if (river) assert.ok(g.hero.x>=43.5)
    else assert.ok(x<44 && g.hero.x<x)
  }
})

test('船阵师沿拦截线布三雷，绕开安全，踩中一颗只爆一次',()=>{
  const g = arena('admiral',5)
  windup(g)
  g.hero.x += 2
  release(g)
  const mines = g.hazards.filter(h=>h.kind==='mine')
  assert.equal(mines.length,3)
  run(g,.8)
  assert.equal(g.hits.length,0)
  Object.assign(g.hero,{x:mines[0].x,y:mines[0].y})
  run(g,.8)
  assert.ok(g.hits.length===1 && !g.hazards.includes(mines[0]))
})

test('覆海龙王涨潮推开外圈玩家，近身潮眼安全，退潮露逆鳞',()=>{
  for (const hide of [true,false]) {
    const g = arena('dragon',5)
    const w = windup(g)
    assert.ok(inHazard(w,g.hero) && !inHazard(w,g.e) && w.innerRadius>1)
    if (hide) g.hero.x = 41.5
    release(g)
    assert.equal(g.hits.length,hide ? 0 : 1)
    assert.equal(g.hero.x>45,!hide)
    assert.ok(g.e.exposedUntil>g.time && enemyHit(g,g.e,20,'basic')>20)
  }
})

for (const kind of ['horn','magma','hydra','ape','dragon']) {
  test(kind+' 秘境守关兽使用简化招式，无援军或强制机关',()=>{
    const g = arena(kind,4)
    g.mode = 'secret'
    g.e.guardian = true
    g.e.hp /= 2
    const w = windup(g)
    assert.ok(inHazard(w,g.hero) && !w.shelters?.length && !w.sacHp)
    release(g)
    run(g,.8)
    assert.ok(g.hits.length===1 && g.hits[0].loss<g.e.damage)
    assert.ok(g.enemies.length===1 && !g.hazards.length && !g.hero.freezeUntil && !g.hero.poisonUntil)
  })
}

test('真地图沉剑潭两根实柱均可引撞，雷角兽停在可行走一侧',()=>{
  const map = region('he')
  const boss = map.camps.find(c=>c.boss)
  for (const side of [-1,1]) {
    const g = arena('horn')
    g.map = map
    g.walkable = (x,y)=>canWalk(map,x,y)
    g.straight = (a,b)=>straight(map,a,b)
    g.visible = (a,b)=>line(map,a,b)
    g.safe = a=>safe(map,a)
    g.e = makeEnemy('horn','beast',boss,boss.level)
    g.enemies = [g.e]
    Object.assign(g.hero,{x:boss.x+side*5,y:boss.y})
    windup(g)
    g.hero.y += 3
    until(g,()=>g.e.exposedUntil>g.time,2)
    assert.ok(!g.hits.length && canWalk(map,g.e.x,g.e.y))
  }
})

test('无路可走的野外近战会放弃追击，受击后仍能警觉',()=>{
  const g = arena('bandit',4)
  rect(g.map,42,40,1,96,WATER)
  step(g)
  assert.ok(g.e.aggro)
  run(g,4)
  assert.ok(!g.e.aggro && !g.hits.length)
  enemyHit(g,g.e,20,'t0')
  assert.ok(g.e.aggro)
})

test('推离原冲锋线不会让冲撞在预警之外命中',()=>{
  const g = arena('boar',4)
  const w = windup(g)
  g.e.y += 2
  g.hero.y += 2
  assert.equal(inHazard(w,g.hero),false)
  run(g,1.65)
  assert.equal(g.hits.length,0)
})

test('冰墙施术会在原预警方向落成，即使玩家已移开也可阻挡追兵',()=>{
  const g = arena('witch',5)
  const h = windup(g)
  g.hero.y += 3
  release(g)
  assert.ok(!g.hits.length && blockedByIce(g,g.e,h))
})

test('斩断毒囊不会永久削弱已脱战返巢的泽蛟',()=>{
  const g = arena('hydra',4)
  const first = windup(g).head
  enemyHit(g,g.e,60,'s7')
  g.hero.x = 76
  run(g,3)
  g.hero.x = 44
  const heads = new Set()
  g.hero.hp = 1000
  for (let i=0;i<9;i++) heads.add(release(g).head)
  assert.ok(heads.has(first))
})

test('四十种敌人在可达距离内能对静止玩家造成威胁，死亡会清理关联危险',()=>{
  const idle = []
  for (const def of bestiary) {
    const g = arena(def.kind,def.kind==='dragon' ? 1.5 : 4)
    g.hero.hp = 1000
    run(g,9)
    if (g.hero.hp===1000) idle.push(def.kind)
    for (const e of g.enemies) e.hp = 0
    step(g)
    assert.equal(g.hazards.length,0,def.name)
  }
  assert.deepEqual(idle,[])
})

for (const variant of ['守关','断尽九囊']) {
  function biteAt(d) {
    const g = arena('hydra',d)
    if (variant==='守关') {
      g.mode = 'secret'
      g.e.guardian = true
    } else g.e.severed = 0x1ff
    return g
  }
  test(variant+'泽蛟咬击要先靠近，隔河不能起手',()=>{
    const g = biteAt(2)
    rect(g.map,41,40,.5,96,WATER)
    run(g,1.4)
    assert.ok(!g.e.windup && !g.hits.length)
    const far = biteAt(6)
    const h = windup(far)
    assert.equal(h.kind,'bite')
    assert.ok(dist(far.hero,far.e)<=2.5)
  })
  test(variant+'泽蛟咬击蓄力后被河道隔断或离开近战范围不能命中',()=>{
    for (const cause of ['river','distance']) {
      const g = biteAt(2)
      windup(g)
      if (cause==='river') rect(g.map,41,40,.5,8,WATER)
      else g.hero.x += 1
      release(g)
      assert.equal(g.hits.length,0,cause)
    }
  })
}

test('泽蛟喷毒仍能隔着无遮挡的窄河命中远处玩家',()=>{
  const g = arena('hydra',6)
  rect(g.map,43,40,2,96,WATER)
  const w = release(g)
  assert.ok(w.kind==='venom' && g.e.x===40 && g.hero.poisonUntil>g.time)
})

function homebound() {
  const g = arena('bandit',35)
  Object.assign(g.e,{x:50,hp:8,aggro:true})
  return g
}

test('返巢绕开村庄，不穿越安全区或跳回巢穴',()=>{
  const g = homebound()
  g.safe = p=>Math.abs(p.x-45)<1.5 && Math.abs(p.y-40)<2
  const detour = {...g.map,tiles:g.map.tiles.slice()}
  rect(detour,45,40,4,5)
  g.path = (a,b,limit,options)=>route(options?.avoidSafe ? detour : g.map,a,b,limit)
  let wentAround = false
  for (let i=0;i<180;i++) {
    const prev = {x:g.e.x,y:g.e.y}
    step(g)
    assert.ok(!g.safe(g.e) && dist(prev,g.e)<.2)
    if (Math.abs(g.e.y-40)>2) wentAround = true
  }
  assert.ok(wentAround && dist(g.e,g.e.home)<.1)
  assert.ok(!g.e.returning && g.e.hp===g.e.maxHp)
})

test('返巢旧路线受阻时重新寻路，沿可走的绕路脱困',()=>{
  const g = homebound()
  let blocked = false
  g.safe = p=>blocked && Math.abs(p.x-45)<1 && Math.abs(p.y-40)<1
  const detour = {...g.map,tiles:g.map.tiles.slice()}
  rect(detour,45,40,3,3)
  g.path = (a,b,limit,options)=>route(blocked && options?.avoidSafe ? detour : g.map,a,b,limit)
  step(g)
  blocked = true
  let wentAround = false
  for (let i=0;i<180;i++) {
    step(g)
    assert.ok(!g.safe(g.e))
    if (Math.abs(g.e.y-40)>1) wentAround = true
  }
  assert.ok(wentAround && dist(g.e,g.e.home)<.1 && !g.e.returning)
})

test('返巢完全无路可走时有限时复位，恢复可受击状态',()=>{
  const g = homebound()
  rect(g.map,45,40,1,96,WATER)
  g.path = (a,b,limit)=>route(g.map,a,b,limit)
  run(g,1)
  assert.ok(g.e.returning && g.e.hp===8)
  run(g,4)
  assert.ok(!g.e.returning && dist(g.e,g.e.home)<.1 && g.e.hp===g.e.maxHp)
  g.hero.x = 41
  assert.ok(enemyHit(g,g.e,20,'basic')>0)
})

function disengage(g) {
  g.hero.x = 76
  run(g,2)
  assert.ok(!g.e.aggro && !g.e.returning && dist(g.e,g.e.home)<.1 && g.e.hp===g.e.maxHp)
}

test('同一鳄妖返巢后再次伏击，第二次接敌仍有突袭伤害',()=>{
  const g = arena('croc',3)
  release(g)
  run(g,.4)
  assert.equal(g.hits.length,1)
  g.e.hp -= 12
  disengage(g)
  g.hero.x = 43
  const second = release(g)
  run(g,.4)
  assert.equal(second.kind,'ambush')
  assert.equal(g.hits[0].loss,g.hits[1].loss)
})

test('龙王脱战后重新从涨潮开始，不保留上次退潮待发的扫尾',()=>{
  const g = arena('dragon',1.5)
  assert.equal(release(g).kind,'tide')
  disengage(g)
  g.hero.x = 41.5
  assert.equal(windup(g).kind,'tide')
})

test('沙将军撤出战斗清除盾墙和发令间隔，重新接敌可以再次号令',()=>{
  const g = arena('general',4)
  release(g)
  disengage(g)
  g.hero.x = 44
  assert.equal(enemyHit(g,g.e,20,'basic'),20)
  assert.equal(windup(g).kind,'command')
})

test('返巢不刷新驭狼人哨声、雷角兽半血援军和泥偶分裂的次数',()=>{
  for (const kind of ['handler','horn','golem']) {
    const g = arena(kind,2)
    g.e.hp = g.e.maxHp/2
    run(g,1.8)
    assert.equal(g.enemies.length,3,kind)
    g.enemies = [g.e]
    disengage(g)
    g.hero.x = 42
    g.e.hp = g.e.maxHp/2
    run(g,2)
    assert.equal(g.enemies.length,1,kind)
  }
})

test('滚石怪偏离玩家沿坡向南碾压，落地再绕往坡上对齐下一次碾压',()=>{
  const g = arena('boulder',4)
  g.e.slopeDir = Math.PI/2
  const w = windup(g)
  assert.ok(Math.abs(w.tx-40)<.01 && w.ty>46 && !inHazard(w,g.hero))
  release(g)
  until(g,()=>!g.e.rush)
  assert.ok(Math.abs(g.e.x-40)<.01 && g.e.y>46 && !g.hits.length)
  until(g,()=>g.hits.length,8)
  assert.ok(g.hits[0].source==='boulder' && g.e.y<=g.hero.y)
})

test('滚石营地的正东坡向零弧度有效，预警与碰撞都按下坡路线',()=>{
  const g = arena('boulder',0)
  g.hero.y = 44
  g.e = makeEnemy('boulder',1,{x:40,y:40,slopeDir:0},1)
  g.enemies = [g.e]
  rect(g.map,43,40,1,3)
  const w = windup(g)
  assert.ok(w.tx>46 && Math.abs(w.ty-40)<.01)
  release(g)
  until(g,()=>!g.e.rush)
  assert.ok(g.e.x>42 && g.e.x<43 && g.e.y===40 && !g.hits.length)
})
