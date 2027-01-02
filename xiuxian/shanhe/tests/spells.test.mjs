import test from 'node:test'
import assert from 'node:assert/strict'
import {basic,cast,dodge,evade,tickSpells,clearSpells,remaining} from '../spells.mjs'
import { skills, skill, makeBuilds, learn, setSlot, switchSchool } from '../skills.mjs'

test('招式谱按两派设计表排列，每级开放指定招式，通用动作不占主动位', () => {
  assert.equal(skills.length, 24)
  assert.equal(skill('dodge'), undefined)
  const names = {
    sword: '裂空剑气 归剑 月轮斩 护身剑罡 追星刺 揽月式 飞燕双回 点破山 移形换影 四象剑阵 游龙过隙 万剑朝宗',
    thunder: '掌心连雷 落雷阵 引雷爆 雷罡护体 惊雷指 缚雷牢 震地雷 破霄枪 电光遁 引雷幡 雷龙巡天 九霄天罚'
  }
  for (const [school, order] of Object.entries(names)) {
    const list = skills.filter(s => s.school === school)
    assert.equal(list.filter(s => s.type === '群攻').length, 8)
    assert.deepEqual(list.map(s => s.name), order.split(' '))
    assert.deepEqual(list.map(s => s.level), [1,1,1,1,3,5,8,12,16,20,25,30])
    assert.deepEqual(list.map(s => s.type), '群攻 群攻 群攻 防护 单体 群攻 群攻 单体 身法 群攻 群攻 群攻'.split(' '))
    for (const [i, item] of list.entries()) {
      assert.equal(item, skill(school[0]+i))
      assert.ok(item.description && item.range >= 0 && item.cd > item.windup && item.windup >= 0)
    }
  }
})

test('1 级四招，3/5 级按空位补齐。手动调位和优先级不被升级覆盖', () => {
  const p = {school:'sword', builds:makeBuilds(1), level:1}
  assert.deepEqual(p.builds.sword.slots, ['s1','s0','s2','s3',null,null])
  assert.deepEqual(p.builds.thunder.slots, ['t2','t0','t1','t3',null,null])
  assert.equal(setSlot({p}, 5, 's0'), true)
  p.builds.sword.priority.reverse()
  p.level = 3
  learn({p})
  assert.deepEqual(p.builds.sword.slots, ['s1','s4','s2','s3',null,'s0'])
  p.level = 5
  learn({p})
  assert.deepEqual(p.builds.sword.slots, ['s1','s4','s2','s3','s5','s0'])
  assert.deepEqual(p.builds.thunder.slots, ['t2','t0','t1','t3','t4','t5'])
  assert.deepEqual(p.builds.sword.priority, [5,4,3,2,1,0])
  assert.deepEqual(p.builds.thunder.priority, [0,1,2,3,4,5])
  assert.deepEqual(makeBuilds(30).sword.slots, ['s1','s0','s2','s3','s4','s5'])
})

test('配招拒绝未解锁、越位、混派，已装招式互换且无重复', () => {
  const p = {school:'sword', builds:makeBuilds(5), level:5}
  for (const [i,id] of [[0,'s6'],[5,'t0'],[0,'s12'],[-1,'s1'],[6,'s2'],[1.5,'s3']]) {
    assert.equal(setSlot({p}, i, id), false)
  }
  assert.equal(setSlot({p}, 0, 's0'), true)
  assert.deepEqual(p.builds.sword.slots, ['s0','s1','s2','s3','s4','s5'])
  p.level = 30
  assert.equal(setSlot({p}, 3, 's9'), true)
  assert.deepEqual(p.builds.sword.slots, ['s0','s1','s2','s9','s4','s5'])
})

function scene(school='sword', level=30) {
  const p = {level, school, builds:makeBuilds(level), cultivation:{art:0}, chapter:{qi:true},
    equipment:{sword:null,tassel:null}, relics:[]}
  const g = {
    p, time:0, lastFight:-10, hero:{x:0,y:0,dir:0,hp:100,maxHp:100,moving:false,marks:[]},
    enemies:[], effects:[], stats:{power:2,crit:0,recall:1,guard:0}, hits:[],
    visible:()=>true, walkable:()=>true,
    move(actor,dx,dy) {
      if (!g.walkable(actor.x+dx,actor.y+dy)) return false
      actor.x += dx
      actor.y += dy
      return true
    },
    hit(e,base,source) {
      const loss = Math.min(e.hp,base*g.stats.power)
      e.hp -= loss
      g.hits.push({target:e.id,base,source,time:g.time})
      g.lastFight = g.time
      return loss
    }
  }
  return g
}

function wolf(g,x,y=0,traits={}) {
  const e = {id:g.enemies.length,kind:'wolf',x,y,hp:1000,maxHp:1000,dir:0,level:1,
    elite:false,boss:false,...traits}
  g.enemies.push(e)
  return e
}

test('换派需要停挂、无人追击、脱战满五秒，保留两派的配招、顺序与心法', () => {
  const g = scene()
  const e = wolf(g, 1)
  const p = g.p
  assert.equal(setSlot(g,1,'s9'), true)
  p.builds.sword.priority.reverse()
  p.cultivation.art = 1
  g.lastFight = 0
  g.time = 4.99
  assert.equal(switchSchool(g,'thunder'), false)
  g.time = 5
  e.aggro = true
  assert.equal(switchSchool(g,'thunder'), false)
  e.aggro = false
  g.auto = {active:true,kills:8}
  assert.equal(switchSchool(g,'thunder'), false)
  assert.deepEqual(g.auto, {active:true,kills:8})
  g.auto.active = false
  assert.equal(switchSchool(g,'other'), false)
  assert.equal(p.school, 'sword')
  assert.equal(switchSchool(g,'thunder'), true)
  assert.equal(p.cultivation.art, 0)
  p.cultivation.art = 2
  assert.equal(setSlot(g,5,'t11'), true)
  assert.equal(switchSchool(g,'sword'), true)
  assert.equal(p.cultivation.art, 1)
  assert.deepEqual(p.builds.sword.slots, ['s1','s9','s2','s3','s4','s5'])
  assert.deepEqual(p.builds.sword.priority, [5,4,3,2,1,0])
  assert.deepEqual(p.builds.thunder.slots, ['t2','t0','t1','t3','t4','t11'])
  assert.equal(p.builds.thunder.art, 2)
})

test('切派清掉旧派印记、感电和护盾，不继承无敌或控制效果', () => {
  const g = scene()
  const e = wolf(g, 2, 0, {shock:2,shockUntil:6,rootUntil:1})
  Object.assign(g.hero,{marks:[{x:2,y:0,until:8}],shield:30,shieldUntil:5,invulnerableUntil:2})
  assert.equal(switchSchool(g,'thunder'), true)
  assert.deepEqual(g.hero.marks, [])
  assert.equal(g.hero.shield, 0)
  assert.equal(g.hero.invulnerableUntil, 0)
  assert.equal(e.shock, 0)
  assert.equal(e.rootUntil, 0)
})


const aim = (x,y=0) => ({x,y})
function advance(g,dt) {
  g.time += dt
  tickSpells(g,dt)
}
function equip(g,id) {
  assert.equal(setSlot(g,0,id),true)
}
function perform(g,id,point=aim(2)) {
  equip(g,id)
  assert.equal(cast(g,id,point), true)
  advance(g,skill(id).windup)
}

for (const [school,indices] of [['sword',[0,1,2,5,6,9,10,11]],['thunder',[0,1,2,5,6,9,10,11]]]) {
  for (const index of indices) {
    const id = school[0] + index
    test(id+' 群攻一发实伤至少两人，前摇、动作、冷却、效果数据完整', () => {
      const g = scene(school)
      equip(g,id)
      const a = wolf(g,1), b = wolf(g,2)
      if (id === 's1') g.hero.marks.push({x:3,y:0,until:8})
      if (id === 't2') Object.assign(a,{shock:2,shockUntil:6})
      if (id === 's6') {
        Object.assign(a,aim(3,2))
        Object.assign(b,aim(3,-2))
      }
      if (id === 's9') {
        Object.assign(a,aim(1,1))
        Object.assign(b,aim(3,1))
      }
      assert.equal(cast(g,id,aim(2)),true)
      const h = g.hero
      assert.ok(['Slash1','Slash2','Slash3','Dodge','Cast'].includes(h.action))
      assert.equal(h.actionStart, 0)
      assert.ok(h.actionEnd >= skill(id).windup && h.busyUntil >= skill(id).windup)
      assert.equal(remaining(g,id),skill(id).cd)
      assert.equal(basic(g,b),false)
      advance(g,skill(id).windup-.005)
      assert.equal(g.hits.length,0)
      for (let i=0;i<45;i++) advance(g,.04)
      assert.equal(new Set(g.hits.filter(hit => hit.source === id).map(hit => hit.target)).size,2)
      assert.ok(a.hp < 1000 && b.hp < 1000)
      assert.equal(cast(g,id,aim(2)),false)
      assert.ok(g.effects.some(f => f.id===id && f.school===school && f.duration>0 &&
        Number.isFinite(f.x+f.y+f.start)))
      assert.equal(h.action,null)
    })
  }
}

test('施法拒绝异派、未装备、低等级和未冷却，死亡时不能出招', () => {
  const g = scene('sword',1)
  assert.equal(cast(g,'s4',aim(1)),false)
  assert.equal(cast(g,'t0',aim(1)),false)
  assert.equal(cast(g,'missing',aim(1)),false)
  g.p.level = 30
  assert.equal(cast(g,'s9',aim(1)),false)
  g.hero.hp = 0
  assert.equal(cast(g,'s0',aim(2)),false)
  assert.equal(basic(g,aim(1)),false)
  assert.equal(dodge(g,aim(1)),false)
  assert.equal(remaining(g,'s0'),0)
  assert.equal(g.effects.length,0)
})

test('s1、s8、t2 缺少有效资源时不放招，不扣冷却，不锁动作', () => {
  for (const id of ['s1','s8','t2']) {
    const g = scene(skill(id).school)
    equip(g,id)
    g.time = 8
    g.hero.marks.push({x:2,y:0,until:8})
    wolf(g,2,0,{shock:3,shockUntil:6})
    assert.equal(cast(g,id,aim(2)),false)
    assert.equal(remaining(g,id),0)
    assert.ok(!g.hero.action)
    assert.deepEqual(g.effects,[])
  }
})

test('s0 裂空剑气按直线贯穿，印记取最远实际命中，穿河不穿墙，基础伤害不重复乘 power', () => {
  const g = scene()
  g.walkable = x => x < 1.5 || x > 2
  g.visible = (a,b) => (a.x < 5) === (b.x < 5)
  const blocked = wolf(g,6), last = wolf(g,4), off = wolf(g,3,2), near = wolf(g,1)
  const aimPoint = aim(4)
  assert.equal(cast(g,'s0',aimPoint),true)
  aimPoint.x = 0
  aimPoint.y = 1
  advance(g,skill('s0').windup)
  assert.deepEqual(g.hits.map(h => h.target),[near.id,last.id])
  assert.equal(g.hits[0].base,32)
  assert.equal(blocked.hp,1000)
  assert.equal(off.hp,1000)
  assert.deepEqual(g.hero.marks,[{x:4,y:0,until:g.time+8}])
  advance(g,8)
  assert.deepEqual(g.hero.marks,[])
  assert.equal(remaining(g,'s0'),0)
})

test('s1 归剑从每枚剑印往回穿敌，穿云增幅后段，听雷引只乘一次，墙后印不消耗', () => {
  const g = scene()
  g.visible = (a,b) => (a.x < 5) === (b.x < 5)
  g.p.equipment.sword = {pierce:true}
  g.stats.recall = 1.45
  const near = wolf(g,1), far = wolf(g,3)
  g.hero.marks = [4,3.5,6].map(x=>({x,y:0,until:8}))
  perform(g,'s1')
  assert.deepEqual(g.hits.map(h=>h.target),[far.id,near.id,far.id,near.id])
  assert.deepEqual(g.hits.map(h=>Math.round(h.base*10)/10),[29,37.7,29,37.7])
  assert.deepEqual(g.hero.marks,[{x:6,y:0,until:8}])
  advance(g,2)
  assert.equal(cast(g,'s1',aim(2)),false)
  assert.equal(remaining(g,'s1'),0)
})

test('普攻三连斩按命中推进，雷纹穗每次三段只留一印，最多三印', () => {
  const g = scene()
  g.p.equipment.tassel = 'thunder'
  const target = wolf(g,1.5)
  wolf(g,1.8)
  for (let i=1;i<=12;i++) {
    assert.equal(basic(g,target),true)
    assert.equal(g.hero.action,'Slash'+((i-1)%3+1))
    advance(g,.05)
    assert.equal(g.hits.length,(i-1)*2)
    advance(g,.4)
    assert.equal(g.hero.marks.length,Math.min(3,Math.floor(i/3)))
  }
  assert.equal(g.hits[0].base,16)
  assert.ok(g.hits.every(h=>h.source==='basic'))
  assert.ok(g.hero.marks[0].until > 10)
  advance(g,1)
  assert.equal(basic(g,target),true)
  assert.equal(g.hero.action,'Slash1')
})

test('近战不能越过窄河，远程可正常命中对岸目标', () => {
  const g = scene()
  g.walkable = x=> x < .6 || x > .9
  const target = wolf(g,1.5)
  basic(g,target)
  advance(g,.6)
  assert.equal(target.hp,1000)
  perform(g,'s0',target)
  assert.ok(target.hp < 1000)
})

test('踏风在 75–225 毫秒精准闪避，回风穗和回响各留一次印，剑气冷却缩短两秒', () => {
  const g = scene()
  g.p.equipment = {tassel:'wind',sword:{echo:true}}
  const target = wolf(g,4)
  perform(g,'s0',target)
  advance(g,.5)
  g.hero.marks = []
  assert.equal(dodge(g,aim(8)),true)
  assert.equal(g.hero.action,'Dodge')
  advance(g,.05)
  assert.equal(evade(g,'wolf'),false)
  advance(g,.05)
  const before = remaining(g,'s0')
  assert.equal(evade(g,'wolf'),true)
  assert.equal(evade(g,'wolf'),true)
  assert.ok(Math.abs(remaining(g,'s0')-(before-2)) < .001)
  assert.equal(g.hero.marks.length,1)
  assert.equal(g.hero.riposteUntil,g.time+2.4)
  advance(g,.14)
  assert.equal(evade(g,'wolf'),false)
  advance(g,.1)
  assert.ok(Math.abs(g.hero.x-2.96) < .001)
  assert.equal(dodge(g,aim(8)),false)
  for (let i=0;i<2;i++) {
    assert.equal(basic(g,target),true)
    advance(g,.5)
    assert.equal(g.hero.marks.length,2)
  }
})

test('未引气的空闪不触发回风穗、回响或反击，根缚中不能踏风', () => {
  const g = scene()
  g.p.chapter.qi = false
  g.p.equipment = {tassel:'wind',sword:{echo:true}}
  g.hero.rootUntil = 2
  assert.equal(dodge(g,aim(2)),false)
  advance(g,2)
  assert.equal(dodge(g,aim(2)),true)
  advance(g,.4)
  assert.deepEqual(g.hero.marks,[])
  assert.ok(!g.hero.riposteUntil)
  assert.ok(!g.hero.echoReady)
})

test('切派和切图都能取消前摇、持续阵与旧派特效，冷却按世界时间保留', () => {
  const g = scene('thunder')
  wolf(g,3)
  assert.equal(cast(g,'t1',aim(3)),true)
  assert.equal(switchSchool(g,'sword'),true)
  advance(g,.6)
  assert.equal(g.hits.length,0)
  assert.equal(remaining(g,'t1'),skill('t1').cd-.6)
  assert.equal(switchSchool(g,'thunder'),true)
  advance(g,6)
  perform(g,'t1',aim(3))
  advance(g,.1)
  const count = g.hits.length
  assert.ok(count>0)
  g.effects.push({kind:'loot'})
  clearSpells(g)
  assert.deepEqual(g.effects,[{kind:'loot'}])
  advance(g,3)
  assert.equal(g.hits.length,count)
  assert.ok(remaining(g,'t1')>0)
})

test('引雷法器要求三名不同敌人，第一次追加落雷，冷却期间不能重复触发', () => {
  const g = scene()
  g.p.relics.push('thunder')
  const targets = [1,2,3].map(x=>wolf(g,x))
  for (let i=0;i<2;i++) {
    g.hero.marks = [{x:4,y:0,until:g.time+8}]
    perform(g,'s1')
    assert.equal(g.hits.length,targets.length*(i+1)+1)
    advance(g,2)
  }
  assert.equal(g.effects.filter(f => f.kind==='bolt').length,1)
})

test('s2 月轮斩可打到背后，三人时在身后留印，不跨河', () => {
  const g = scene()
  g.walkable = x=>x<1.3
  wolf(g,-1)
  wolf(g,0,1)
  wolf(g,0,-1)
  const blocked = wolf(g,1.5)
  perform(g,'s2',aim(1))
  assert.equal(g.hits.length,3)
  assert.equal(blocked.hp,1000)
  assert.equal(g.hero.marks.length,1)
  assert.ok(g.hero.marks[0].x<0)
})

test('s3 护身剑罡仅挡第一支飞箭，护盾到时消失', () => {
  const g = scene()
  perform(g,'s3')
  assert.ok(g.hero.shield>0)
  assert.equal(evade(g,'wolf'),false)
  assert.equal(evade(g,'archer'),true)
  assert.equal(evade(g,'arrow'),false)
  advance(g,4)
  assert.equal(g.hero.shield,0)
})

test('t3 雷罡解除已有普通减速并在四秒内免疫，不解除缠绕或挡箭', () => {
  const g = scene('thunder')
  g.hero.rootUntil = 1
  g.hero.slowUntil = 2
  perform(g,'t3')
  assert.equal(g.hero.slowUntil,0)
  assert.equal(g.hero.slowImmuneUntil,4)
  assert.equal(g.hero.rootUntil,1)
  assert.equal(evade(g,'arrow'),false)
  assert.ok(g.hero.shield>0)
  advance(g,4)
  assert.equal(g.hero.shield,0)
})

test('s4 追星刺锁定瞄准目标，突进只伤一人并在其脚下留印', () => {
  const g = scene()
  wolf(g,2)
  const target = wolf(g,4)
  perform(g,'s4',target)
  assert.deepEqual(g.hits.map(h=>h.target),[target.id])
  assert.ok(g.hero.x>2 && g.hero.x<4)
  assert.equal(g.hero.marks[0].x,4)
})

test('s4 追星刺不能跳过河道、墙和缠绕，未命中不浪费冷却', () => {
  const g = scene()
  const target = wolf(g,4)
  g.walkable = x=>x<2 || x>3
  assert.equal(cast(g,'s4',target),false)
  g.walkable = ()=>true
  g.visible = ()=>false
  assert.equal(cast(g,'s4',target),false)
  g.visible = ()=>true
  g.hero.rootUntil = 2
  assert.equal(cast(g,'s4',target),false)
  advance(g,2)
  assert.equal(cast(g,'s4',aim(0,4)),false)
  assert.equal(remaining(g,'s4'),0)
  assert.equal(g.hero.x,0)
})

test('s5 揽月式只拉拢扇面内轻型敌人，位移不能过河', () => {
  const g = scene()
  const light = wolf(g,3,1), elite = wolf(g,3,-1,{elite:true}), back = wolf(g,-1)
  perform(g,'s5',aim(3))
  assert.ok(light.x<3 && light.y<1)
  assert.equal(elite.x,3)
  assert.equal(back.hp,1000)
  assert.ok(elite.hp<1000)
})

test('s7 点破山只刺一人，打断并破甲，对首领破绽增伤', () => {
  const stab = exposedUntil=>{
    const g = scene()
    wolf(g,1)
    const boss = wolf(g,2,0,{boss:true,exposedUntil})
    perform(g,'s7',boss)
    assert.ok(boss.stunUntil>g.time && boss.armorBreakUntil>g.time)
    assert.equal(g.hits.length,1)
    assert.equal(g.hits[0].target,boss.id)
    return g.hits[0].base
  }
  assert.ok(stab(1)>stab(0))
})

test('s6 飞燕双回沿两翼去而复返，每个方向只伤一次，中心不受伤', () => {
  const g = scene()
  const left = wolf(g,3,2), right = wolf(g,3,-2), center = wolf(g,3)
  perform(g,'s6',aim(6))
  advance(g,.45)
  assert.deepEqual(g.hits.map(h=>h.target).sort(),[left.id,right.id])
  advance(g,.8)
  assert.deepEqual(g.hits.map(h=>h.target).sort(),[left.id,left.id,right.id,right.id])
  assert.equal(center.hp,1000)
})

test('s8 移形换影跳到最近可达剑印，在原地留一印，不穿墙过河', () => {
  const g = scene()
  g.walkable = x=>x<.5 || x>1.5
  g.hero.marks = [aim(2),aim(0,4),aim(-3)].map(m=>({...m,until:6}))
  perform(g,'s8')
  assert.equal(g.hero.x,-3)
  assert.deepEqual(g.hero.marks.map(m=>m.x),[2,0,0])
  assert.equal(g.hero.marks[2].y,0)
  assert.equal(g.hero.marks[2].until,8)
  assert.equal(g.hero.action,'Dodge')
  assert.equal(evade(g,'wolf'),true)
})

test('s8 唯一剑印在墙后或根缚中时，不能位移和消耗剑印', () => {
  const g = scene()
  equip(g,'s8')
  g.hero.marks = [{x:3,y:0,until:6}]
  g.visible = ()=>false
  assert.equal(cast(g,'s8',aim(3)),false)
  g.visible = ()=>true
  g.hero.rootUntil = 1
  assert.equal(cast(g,'s8',aim(3)),false)
  assert.equal(remaining(g,'s8'),0)
  assert.equal(g.hero.marks[0].x,3)
})

test('s9 四象剑阵交叉点不重复计伤，离开剑路停止受伤，后进入者也受减速', () => {
  const g = scene()
  const center = wolf(g,4), away = wolf(g,4,2.7)
  perform(g,'s9',aim(4))
  assert.deepEqual(g.hits.map(h=>h.target),[center.id])
  assert.ok(center.slowUntil>g.time)
  center.x = 9
  away.y = 1
  away.x = 3
  advance(g,4.5)
  assert.equal(g.hits.filter(h=>h.target===center.id).length,1)
  assert.equal(g.hits.filter(h=>h.target===away.id).length,4)
  assert.ok(away.slowUntil>0)
})

test('s10 游龙过隙在第一处不可走路面前停止，斩过沿途，终点留印', () => {
  const g = scene()
  g.walkable = x=>x<3 || x>4
  const near = wolf(g,1), far = wolf(g,5)
  perform(g,'s10',aim(6))
  assert.ok(g.hero.x>2.8 && g.hero.x<3)
  assert.ok(near.hp<1000)
  assert.equal(far.hp,1000)
  assert.equal(g.hero.marks[0].x,g.hero.x)
})

test('s11 万剑朝宗只伤扇面内的可见敌人，命中才在左右端各留一印', () => {
  const g = scene()
  const back = wolf(g,-1)
  perform(g,'s11')
  assert.equal(g.hero.marks.length,0)
  advance(g,12)
  wolf(g,3,1)
  perform(g,'s11')
  assert.equal(g.hero.marks.length,2)
  assert.ok(g.hero.marks[0].y*g.hero.marks[1].y < 0)
  assert.equal(back.hp,1000)
})

test('t0 掌心连雷只跳五个不同目标，后续跳电才受旧剑穿云加成', () => {
  const g = scene('thunder')
  g.p.equipment.sword = {pierce:true}
  const enemies = [1,3,5,7,9,11].map(x=>wolf(g,x))
  perform(g,'t0',enemies[0])
  assert.deepEqual(g.hits.map(h=>h.target),[0,1,2,3,4])
  assert.ok(Math.abs(g.hits[1].base/g.hits[0].base-1.3)<.001)
  assert.deepEqual(enemies.map(e=>e.shock||0),[1,1,1,1,1,0])
  assert.equal(g.effects.filter(f=>f.kind==='chain').length,5)
})

test('t0 每一跳独立查视线，被墙阻断的相邻敌人即便对施法者可见也不能串联', () => {
  const g = scene('thunder')
  const a = wolf(g,2), b = wolf(g,3), c = wolf(g,5)
  g.visible = (from,to)=>from.x===0 || to.x===0 || (from.x<2.5)===(to.x<2.5)
  perform(g,'t0',a)
  assert.equal(g.hits.length,1)
  assert.equal(a.shock,1)
  assert.equal(b.hp,1000)
  assert.equal(c.hp,1000)
})

test('t0、t1、t2 目标在墙后时不扣冷却，地面落雷不能超出射程', () => {
  const g = scene('thunder')
  const e = wolf(g,4,0,{shock:2,shockUntil:6})
  g.visible = ()=>false
  for (const id of ['t0','t1','t2']) {
    assert.equal(cast(g,id,e),false)
    assert.equal(remaining(g,id),0)
  }
  assert.equal(e.shock,2)
  g.visible = ()=>true
  assert.equal(cast(g,'t1',aim(11)),false)
})

test('t1 落雷阵以施法位置为准，按绝对时间脉冲，区域内有墙也不能隔墙伤人', () => {
  const g = scene('thunder')
  const center = wolf(g,4), blocked = wolf(g,5.5)
  g.visible = (a,b)=>(a.x<5)===(b.x<5)
  perform(g,'t1',center)
  assert.equal(g.hits.length,1)
  center.x = 7.5
  const newcomer = wolf(g,3)
  advance(g,3.5)
  assert.equal(g.hits.filter(h=>h.target===newcomer.id).length,4)
  assert.equal(blocked.hp,1000)
})

test('t2 引爆只消耗范围内可见的感电，未感电者可被波及，每人最多受三环', () => {
  const g = scene('thunder')
  const enemies = [1,1.2,1.4,1.6,1.8,2].map(x=>wolf(g,x,0,{shock:3,shockUntil:6}))
  const uncharged = wolf(g,2.1)
  const hidden = wolf(g,2.3,0,{shock:1,shockUntil:6})
  const distant = wolf(g,-12,0,{shock:2,shockUntil:6})
  g.visible = (a,b)=>(a.x<2.2)===(b.x<2.2)
  perform(g,'t2')
  for (const e of [...enemies,uncharged]) {
    assert.equal(g.hits.filter(h=>h.target===e.id).length,3)
  }
  assert.ok(enemies.every(e=>e.shock===0))
  assert.equal(hidden.shock,1)
  assert.equal(distant.shock,2)
  assert.equal(hidden.hp,1000)
})

test('t2 感电层数和听雷引作用于引爆伤害，两者分别生效', () => {
  function damage(stacks,recall) {
    const g = scene('thunder')
    g.stats.recall = recall
    wolf(g,2,0,{shock:stacks,shockUntil:6})
    perform(g,'t2')
    return g.hits[0].base
  }
  assert.ok(damage(3,1)>damage(1,1))
  assert.equal(damage(2,1.45),damage(2,1)*1.45)
})

test('t4 惊雷指打断一个目标，两次叠满三层并刷新六秒时限', () => {
  const g = scene('thunder')
  wolf(g,1)
  const target = wolf(g,3)
  perform(g,'t4',target)
  assert.deepEqual(g.hits.map(h=>h.target),[target.id])
  assert.equal(target.shock,2)
  assert.ok(target.stunUntil>g.time)
  advance(g,4)
  perform(g,'t4',target)
  assert.equal(target.shock,3)
  assert.equal(target.shockUntil,g.time+6)
  advance(g,5.99)
  assert.equal(target.shock,3)
  advance(g,.02)
  assert.equal(target.shock,0)
})

test('t9 引雷幡持续五次打击，最多三层感电，清场后不会继续攻击', () => {
  const g = scene('thunder')
  const target = wolf(g,4)
  perform(g,'t9',target)
  advance(g,4.8)
  assert.equal(g.hits.length,5)
  assert.equal(target.shock,3)
  advance(g,6)
  assert.equal(target.shock,0)
  perform(g,'t9',target)
  clearSpells(g)
  advance(g,3)
  assert.equal(g.hits.length,6)
  assert.equal(target.shock,0)
})

test('雷修剑穗与回响触发时给最近可见敌人感电，墙后敌人不会被选中', () => {
  const g = scene('thunder')
  g.p.equipment = {tassel:'wind',sword:{echo:true}}
  g.visible = (a,b)=> (a.y<.25)===(b.y<.25)
  const hidden = wolf(g,1,.5)
  const target = wolf(g,4)
  wolf(g,4.5)
  assert.equal(dodge(g,aim(5)),true)
  advance(g,.1)
  assert.equal(evade(g,'archer'),true)
  assert.equal(target.shock,1)
  advance(g,.3)
  g.p.equipment.tassel = 'thunder'
  for (let i=0;i<3;i++) {
    assert.equal(basic(g,target),true)
    advance(g,.45)
    assert.equal(target.shock,i===2 ? 3 : 2)
  }
  assert.deepEqual(g.hero.marks,[])
  assert.equal(hidden.hp,1000)
})

test('t5 缚雷牢打击多个目标，只定身普通敌人', () => {
  const g = scene('thunder')
  const light = wolf(g,3), elite = wolf(g,2,0,{elite:true}), boss = wolf(g,4,0,{boss:true})
  perform(g,'t5',aim(3))
  assert.equal(g.hits.length,3)
  assert.equal(light.rootUntil,g.time+2)
  assert.ok(!elite.rootUntil && !boss.rootUntil)
})

test('t6 震地雷由近及远，贴身小怪只受一次击退，精英不退', () => {
  const g = scene('thunder')
  const near = wolf(g,1), elite = wolf(g,0,1,{elite:true}), far = wolf(g,-3.6)
  perform(g,'t6')
  advance(g,.1)
  assert.ok(near.x>1)
  assert.equal(elite.y,1)
  assert.equal(far.hp,1000)
  advance(g,.5)
  assert.ok(far.hp<1000)
  assert.equal(far.x,-3.6)
  assert.equal(g.hits.length,3)
})

test('t7 破霄枪只伤瞄准目标，感电增伤但不消耗', () => {
  function damage(shock) {
    const g = scene('thunder')
    wolf(g,2)
    const target = wolf(g,4,0,{shock,shockUntil:6})
    perform(g,'t7',target)
    assert.deepEqual(g.hits.map(h=>h.target),[target.id])
    assert.equal(target.shock,shock)
    return g.hits[0].base
  }
  assert.ok(damage(3)>damage(1) && damage(1)>damage(0))
})

test('t8 电光遁仅在能落地时解缚，不能越过中途的墙或河道', () => {
  const g = scene('thunder')
  equip(g,'t8')
  g.hero.rootUntil = 3
  g.walkable = x=>x<1 || x>2
  assert.equal(cast(g,'t8',aim(4)),false)
  g.walkable = ()=>true
  g.visible = (a,b)=>b.x<2.5
  assert.equal(cast(g,'t8',aim(4)),false)
  assert.equal(g.hero.rootUntil,3)
  assert.equal(remaining(g,'t8'),0)
  assert.equal(g.hero.x,0)
  assert.equal(cast(g,'t8',aim(0,6)),true)
  assert.equal(g.hero.rootUntil,0)
  assert.equal(g.hero.y,5)
  assert.equal(g.hero.action,'Dodge')
  assert.equal(evade(g,'wolf'),true)
  advance(g,.5)
  assert.equal(evade(g,'wolf'),false)
})

test('t10 雷龙巡天先后掠过两群，所经之处每人一次，墙后不受伤', () => {
  const g = scene('thunder')
  const front = wolf(g,1), rear = wolf(g,8), hidden = wolf(g,10)
  g.visible = (a,b)=>(a.x<9)===(b.x<9)
  perform(g,'t10',aim(8))
  advance(g,.15)
  assert.ok(front.hp<1000)
  assert.equal(rear.hp,1000)
  advance(g,1.5)
  assert.equal(g.hits.length,4)
  assert.equal(new Set(g.hits.map(h=>h.target)).size,2)
  assert.ok(rear.hp<1000)
  assert.equal(hidden.hp,1000)
})

test('t11 九霄天罚多处落雷，重叠只追加有限伤害，不会按人数无限叠加', () => {
  const g = scene('thunder')
  const dense = Array.from({length:18},(_,i)=>wolf(g,3+i*.05))
  perform(g,'t11',aim(3))
  assert.ok(g.effects.filter(f=>f.kind==='bolt').length>1)
  assert.ok(dense.every(e=>e.hp<1000))
  assert.ok(dense.every(e=>g.hits.filter(h=>h.target===e.id).length<=3))
  const other = scene('thunder')
  const isolated = wolf(other,3)
  perform(other,'t11',isolated)
  assert.ok(dense[0].hp<isolated.hp)
  assert.ok(1000-dense[0].hp <= 2*(1000-isolated.hp))
})

test('斜向擦过浅水格角时按完整地面路径判定，不能用落点采样绕过', () => {
  const g = scene('thunder')
  g.straight = (a,b) => b.x<.5 || b.y<.5
  const e = wolf(g,1,1)
  basic(g,e)
  advance(g,.5)
  assert.equal(e.hp,1000)
  equip(g,'t8')
  assert.equal(cast(g,'t8',e),false)
  perform(g,'t0',e)
  assert.ok(e.hp<1000)
})

for (const id of ['s8','t8']) {
  test('瞬移 '+id+' 实际移动失败或只移动一部分，保留原处、资源、动作与冷却', () => {
    for (const partial of [false,true]) {
      const g = scene(skill(id).school)
      equip(g,id)
      g.hero.marks = [{x:2,y:1,until:5}]
      if (id==='t8') g.hero.rootUntil = 2
      g.move = actor => {
        if (partial) actor.x += .3
        return partial
      }
      assert.equal(cast(g,id,aim(2,1)),false)
      assert.equal(g.hero.x,0)
      assert.equal(g.hero.dir,0)
      assert.equal(g.hero.marks[0].x,2)
      if (id==='t8') assert.equal(g.hero.rootUntil,2)
      assert.equal(remaining(g,id),0)
      assert.ok(!g.hero.action)
      assert.deepEqual(g.effects,[])
    }
  })
}

for (const id of ['s1','t2','t1','s9']) {
  test('前摇中新出现的障碍截断 '+id+'，不让伤害越墙或白扣资源', () => {
    const g = scene(skill(id).school)
    equip(g,id)
    const target = wolf(g,2,0,{shock:2,shockUntil:6})
    g.hero.marks = [{x:2,y:0,until:6}]
    assert.equal(cast(g,id,target),true)
    g.visible = (a,b)=>(a.x<1)===(b.x<1)
    advance(g,1)
    assert.equal(target.hp,1000)
    assert.equal(g.hero.marks.length,1)
    assert.equal(target.shock,2)
    assert.equal(remaining(g,id),0)
  })
}

test('施法中剑印或感电到时失效，不扣冷却也不施放', () => {
  for (const id of ['s1','t2']) {
    const g = scene(skill(id).school)
    equip(g,id)
    const target = wolf(g,2,0,{shock:2,shockUntil:.05})
    g.hero.marks = [{x:2,y:0,until:.05}]
    cast(g,id,target)
    advance(g,.06)
    advance(g,.1)
    assert.equal(remaining(g,id),0)
    assert.equal(g.hits.length,0)
  }
})

test('锁定目标在前摇中阵亡时不转打旁人，不扣冷却', () => {
  for (const id of ['s4','s7','t0','t4','t7']) {
    const g = scene(skill(id).school)
    equip(g,id)
    const target = wolf(g,2)
    const other = wolf(g,2.1)
    assert.equal(cast(g,id,target),true)
    target.hp = 0
    advance(g,1)
    assert.equal(remaining(g,id),0)
    assert.equal(other.hp,1000)
  }
})

test('重叠目标受到震地雷击退时保留有效坐标', () => {
  const g = scene('thunder')
  const overlap = wolf(g,0)
  perform(g,'t6')
  assert.ok(Number.isFinite(overlap.x) && Number.isFinite(overlap.y))
  assert.ok(Math.hypot(overlap.x,overlap.y)>0)
})

test('无效瞄准坐标不能写入角色或触发招式', () => {
  const g = scene()
  const invalid = {x:NaN,y:3}
  assert.equal(cast(g,'s0',invalid),false)
  assert.equal(dodge(g,invalid),false)
  assert.equal(basic(g,invalid),false)
  assert.equal(g.hero.dir,0)
})

test('归剑召回仍在寿命内的所有可见剑印，连续位移后仍可回收', () => {
  const g = scene()
  g.hero.marks = [{x:38,y:0,until:.6}]
  wolf(g,34)
  perform(g,'s1')
  assert.equal(g.hits.length,1)
  assert.deepEqual(g.hero.marks,[])
})

test('天罚前摇内目标离开射程或被墙遮挡时不隔墙追击，不白占冷却', () => {
  const g = scene('thunder')
  const e = wolf(g,7)
  equip(g,'t11')
  assert.equal(cast(g,'t11',e),true)
  e.x = 10
  advance(g,.6)
  assert.equal(g.hits.length,0)
  assert.equal(remaining(g,'t11'),0)
})

test('踏风在非零时刻结束后立即普攻不会被上次位移拖回', () => {
  const g = scene()
  advance(g,2)
  assert.equal(dodge(g,aim(5)),true)
  advance(g,.3)
  const x = g.hero.x
  const target = wolf(g,4)
  assert.equal(basic(g,target),true)
  advance(g,.17)
  assert.equal(g.hero.x,x)
  assert.ok(target.hp<1000)
})

for (const step of [0,.3]) {
  test('追星刺动态碰撞只前进 '+step+' 米时回到原位，退冷却且无虚假冲刺', () => {
    const g = scene()
    const target = wolf(g,4.2)
    g.move = actor => {
      actor.x += step
      return step>0
    }
    perform(g,'s4',target)
    assert.equal(g.hero.x,0)
    assert.equal(g.hero.y,0)
    assert.equal(remaining(g,'s4'),0)
    assert.equal(target.hp,1000)
    assert.deepEqual(g.hero.marks,[])
    assert.deepEqual(g.effects,[])
  })
}

test('追星刺动态碰撞后已进入攻击范围，按实际落点画冲刺并命中留印', () => {
  const g = scene()
  const target = wolf(g,4.2)
  g.move = actor => {
    actor.x = 2.8
    return true
  }
  perform(g,'s4',target)
  const dash = g.effects.find(f=>f.kind==='dash')
  assert.equal(dash.x,0)
  assert.equal(dash.tx,2.8)
  assert.equal(g.hero.x,2.8)
  assert.ok(remaining(g,'s4')>0)
  assert.ok(target.hp<1000)
  assert.equal(g.hero.marks[0].x,4.2)
})

for (const id of ['s6','t10']) {
  test('窄通道 '+id+' 所有轨迹均被拦截时不消耗冷却', () => {
    const g = scene(skill(id).school)
    const target = wolf(g,4)
    equip(g,id)
    g.visible = (a,b) => Math.abs(a.y)<.6 && Math.abs(b.y)<.6
    assert.equal(cast(g,id,target),false)
    assert.equal(remaining(g,id),0)
    assert.ok(!g.hero.action)
    advance(g,2)
    assert.equal(target.hp,1000)
    assert.deepEqual(g.effects,[])
  })

  test('窄通道 '+id+' 前摇中封住全部轨迹时退还冷却', () => {
    const g = scene(skill(id).school)
    const target = wolf(g,4)
    equip(g,id)
    assert.equal(cast(g,id,target),true)
    g.visible = (a,b) => Math.abs(a.y)<.6 && Math.abs(b.y)<.6
    advance(g,skill(id).windup)
    assert.equal(remaining(g,id),0)
    advance(g,2)
    assert.equal(target.hp,1000)
    assert.deepEqual(g.effects,[])
  })
}
