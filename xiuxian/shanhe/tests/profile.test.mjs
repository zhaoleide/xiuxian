import test from 'node:test'
import assert from 'node:assert/strict'
import {
  newProfile,parseProfile,encodeProfile,needXP,gainXP,advanceRealm,updateStats,
  awardSword,dropSword,inventoryLimit,destroySword,takeOverflow
} from '../profile.mjs'
import {readProfile,writeProfile,readSlot,writeSlot,acquire,owns,release} from '../storage.mjs'
import {switchSchool} from '../skills.mjs'
import {challenge,reward} from '../../src/trial.mjs'
import {decode,encode} from '../../src/save.mjs'
import {createGame,startTrial} from '../game.mjs'
import {enter} from '../travel.mjs'

const key='tingleidu.v3'
class Storage {
  data=new Map()
  getItem(k){return this.data.get(k)??null}
  setItem(k,v){
    if(this.full)throw Error('QuotaExceededError')
    this.data.set(k,String(v))
  }
  removeItem(k){this.data.delete(k)}
}
const sword=(id,tier=0)=>({id,pierce:true,echo:false,tier,affix:1,roll:2})
function legacy(version=2){
  const ancient={id:'sword-1',pierce:false,echo:true}
  return {version,round:2,hp:37.25,potions:1,checkpoint:'forge',handlerDead:true,cleared:true,
    inventory:[ancient,sword('drop-2-wolf')],pendingSword:sword('sword-2',3),
    equipment:{sword:ancient,tassel:'wind'},defeated:['grey','hunter'],
    chapter:{accepted:true,rescued:true,qi:true,thunder:true,wind:true,returned:true},
    ...(version===2?{cultivation:{rank:3,art:2,essence:88,floors:4}}:{})}
}
function game(p=newProfile()){
  return {p,hero:{hp:p.hp},rng:()=>.1,time:0,lastFight:-10,enemies:[],effects:[]}
}

test('首次运行不写档，两个角色的药品、装备、探索与配招互不影响',()=>{
  const store=new Storage(),a=newProfile(),b=newProfile()
  assert.equal(readProfile(store),null)
  assert.equal(readSlot(store,1),null)
  assert.equal(store.data.size,0)
  a.potions--;a.inventory.push(sword('test'));a.builds.sword.slots.reverse();a.explored.push('city')
  assert.equal(b.name,'陆青舟')
  assert.equal(b.potions,2)
  assert.equal(b.level,1)
  assert.equal(b.school,'sword')
  assert.equal(b.lastSafe,'village')
  assert.deepEqual(b.inventory,[])
  assert.deepEqual(b.explored,['village'])
  assert.deepEqual(b.builds.sword.slots,['s1','s0','s2','s3',null,null])
  assert.deepEqual(b.builds.thunder.slots,['t2','t0','t1','t3',null,null])
  assert.deepEqual(b.config,{radius:30,threshold:45,salvage:false,difficulty:0,avoidBoss:true})
})

for(const v of [1,2])test('只读迁移 V'+v+'，古剑、待领取奖励、剑穗、试炼、周目和伤药完整保留',()=>{
  const s=new Storage(),data=legacy(v),old='tingleidu.v'+v,raw=JSON.stringify(data)
  s.setItem(old,raw)
  const p=readProfile(s)
  assert.equal(s.data.size,1)
  for(const k of ['equipment','chapter','defeated','handlerDead','cleared','hp','round','pendingSword','inventory','potions']){
    assert.deepEqual(p[k],data[k],k)
  }
  assert.equal(p.lastSafe,'forge')
  assert.deepEqual(p.cultivation,data.cultivation??{rank:0,art:0,essence:0,floors:0})
  assert.equal(p.builds.sword.art,v===2?2:0)
  assert.equal(p.school,'sword')
  assert.equal(p.level,v===1?5:22)
  assert.ok(switchSchool(game(p),'thunder'))
  assert.equal(awardSword({p},p.pendingSword,true),'duplicate')
  const pending=p.pendingSword
  p.pendingSword=null
  assert.equal(awardSword({p},pending,true),'kept')
  writeProfile(s,p)
  const restored=readProfile(s)
  assert.equal(restored.school,'thunder')
  assert.equal(restored.pendingSword,null)
  assert.equal(awardSword({p:restored},pending,true),'duplicate')
  assert.equal(restored.inventory.length,3)
  assert.equal(s.getItem(old),raw)
})

test('V2 优先于 V1，保留自定义姓名，凡人到渡劫一一换算并填充两派招式',()=>{
  const s=new Storage(),old=legacy()
  s.setItem('tingleidu.v1',JSON.stringify(legacy(1)))
  old.name='南枝'
  old.cultivation.floors=18
  for(const [i,level] of [1,5,10,16,22,28,34,40,46,52].entries()){
    old.chapter.qi=i>0
    old.cultivation.rank=Math.max(0,i-1)
    s.setItem('tingleidu.v2',JSON.stringify(old))
    const p=readProfile(s)
    assert.equal(p.name,'南枝')
    assert.equal(p.level,level)
    assert.equal(p.builds.thunder.slots.filter(Boolean).length,i?6:4)
  }
})

test('V3 文件只保留永久数据，恢复两套栏位、优先级、心法、安全点与在线计时',()=>{
  const p=parseProfile(JSON.stringify(legacy()))
  p.builds.sword.slots[2]='s9'
  p.builds.sword.priority=[1,0,3,4,5,2]
  p.builds.thunder.art=1
  assert.ok(switchSchool(game(p),'thunder'))
  p.builds.thunder.slots[0]='t8'
  p.builds.thunder.priority=[5,2,1,3,4,0]
  p.explored.push('post-sha','retreat-ze','story-flag')
  Object.assign(p,{xp:43,lastSafe:'retreat-ze',elapsed:182.562,serial:11,materials:28,locked:['sword-1'],
    relics:['grain','blueprint','blade-forged','thunder','cold','antidote'],
    config:{radius:50,threshold:60,salvage:true,difficulty:2,avoidBoss:false},
    timers:{'he-0':33.1,'he-3-2':44,'event-xue':600,'he-road-8':150}})
  const raw=encodeProfile({...p,auto:{active:true},hero:{hp:0},enemies:[{}],time:200})
  assert.equal(JSON.parse(raw).version,3)
  const restored=parseProfile(raw)
  assert.deepEqual(restored,p)
  assert.ok(switchSchool(game(restored),'sword'))
  assert.equal(restored.cultivation.art,2)
  assert.equal(restored.builds.thunder.art,1)
})

test('损坏、版本不支持、错派、越级、重复招式、非法进度或兵器在写入前拒绝',()=>{
  const raw=encodeProfile(newProfile())
  for(const bad of ['{','null','[]','{"version":9}'])assert.throws(()=>parseProfile(bad),/存档/)
  for(const edit of [
    p=>p.level=61,p=>p.xp=-1,p=>p.xp=99999,p=>p.hp=null,p=>p.potions=-1,p=>p.timers={x:-1},
    p=>p.lastSafe='boss-he',p=>p.relics.push('grain','grain'),p=>p.serial=-1,p=>p.elapsed=-1,
    p=>p.school='water',p=>p.builds.sword.slots[1]='t1',p=>p.builds.sword.slots[1]='s11',
    p=>p.builds.sword.slots[1]='s1',p=>p.builds.thunder.priority[1]=0,p=>p.builds.sword.art=9,
    p=>p.config.radius=500,p=>p.config.threshold=-1,p=>p.config.difficulty=3,p=>p.config.salvage='yes',
    p=>p.inventory.push(sword('one'),sword('one')),p=>p.locked=['lost'],
    p=>p.equipment.sword=sword('lost'),p=>p.overflow=[{id:'broken'}],
    p=>{p.inventory.push(sword('a'));p.overflow.push(sword('a'))},
    p=>{p.cleared=true;p.pendingSword=sword('sword-1');p.overflow.push(p.pendingSword)}
  ]){
    const data=JSON.parse(raw)
    edit(data)
    assert.throws(()=>parseProfile(JSON.stringify(data)),undefined,edit.toString())
  }
})

test('三卷沿用 V2 旧卷，写入 V3 三卷互不覆盖，也不改自动档',()=>{
  const s=new Storage(),p=newProfile(),old=JSON.stringify(legacy())
  s.setItem('tingleidu.v2.manual.3',old)
  assert.equal(readSlot(s,3).pendingSword.id,'sword-2')
  writeProfile(s,p)
  for(const i of [1,2,3]){
    p.potions=i
    writeSlot(s,i,p)
  }
  assert.equal(readProfile(s).potions,2)
  for(const i of [1,2,3])assert.equal(readSlot(s,i).potions,i)
  assert.equal(s.getItem('tingleidu.v2.manual.3'),old)
  for(const i of [0,1.5,4]){
    assert.throws(()=>readSlot(s,i))
    assert.throws(()=>writeSlot(s,i,p))
  }
})

test('坏档不回退到其他版本，恢复写入前原文另存，已有备份不覆盖',()=>{
  const s=new Storage(),p=newProfile()
  s.setItem('tingleidu.v2',JSON.stringify(legacy()))
  s.setItem(key,'{broken')
  s.setItem(key+'.corrupt','old')
  assert.throws(()=>readProfile(s),/存档/)
  assert.equal(s.getItem(key),'{broken')
  writeProfile(s,p)
  assert.equal(s.getItem(key+'.corrupt'),'old')
  assert.ok([...s.data.values()].includes('{broken'))
  assert.deepEqual(readProfile(s),p)
  const legacyBad=new Storage()
  legacyBad.setItem('tingleidu.v2','{')
  assert.throws(()=>readProfile(legacyBad),/存档/)
  assert.equal(legacyBad.data.size,1)
  assert.equal(legacyBad.getItem('tingleidu.v2'),'{')
})

test('空间耗尽、坏档无法备份、数据无效或权限受限保留原进度和导出机会',()=>{
  const s=new Storage(),p=newProfile()
  writeProfile(s,p)
  p.potions=0
  s.full=true
  assert.throws(()=>writeProfile(s,p),/保存失败/)
  assert.equal(readProfile(s).potions,2)
  assert.equal(parseProfile(encodeProfile(p)).potions,0)
  s.full=false
  assert.throws(()=>writeProfile(s,{...p,level:-1}))
  assert.equal(readProfile(s).potions,2)
  s.setItem(key,'bad')
  s.full=true
  assert.throws(()=>writeProfile(s,p),/备份/)
  assert.equal(s.getItem(key),'bad')
  const denied={getItem(){throw Error('SecurityError')}}
  assert.throws(()=>readProfile(denied),/读取/)
  assert.throws(()=>writeProfile(denied,p),/读取|保存/)
  assert.throws(()=>acquire(denied,'a',10),/读取|权限/)
})

test('同一租约可刷新；过期接管后原标签无法再落盘、释放他人租约',()=>{
  const s=new Storage(),p=newProfile()
  assert.ok(acquire(s,'a',0))
  assert.ok(acquire(s,'a',4000))
  assert.equal(acquire(s,'b',15999),false)
  assert.ok(owns(s,'a',15999))
  assert.equal(owns(s,'a',16000),false)
  assert.ok(acquire(s,'b',16000))
  writeProfile(s,p,'b',16001)
  p.potions=0
  assert.throws(()=>writeProfile(s,p,'a',16002),/标签/)
  assert.throws(()=>writeSlot(s,1,p,'a',16002),/标签/)
  assert.equal(readProfile(s).potions,2)
  assert.equal(readSlot(s,1),null)
  release(s,'a')
  assert.ok(owns(s,'b',16003))
  release(s,'b')
  assert.ok(acquire(s,'a',16004))
})

test('经验跨级、地区衰减、满级溢出按实际获得量结算，学招保留手动位置',()=>{
  const g=game()
  assert.equal(needXP(1),130)
  g.p.builds.sword.slots[0]='s0'
  g.p.builds.sword.slots[1]='s1'
  assert.equal(gainXP(g,1960,15),1960)
  assert.equal(g.p.level,8)
  assert.equal(g.p.xp,0)
  assert.deepEqual(g.p.builds.sword.slots,['s0','s1','s2','s3','s4','s5'])
  assert.deepEqual(g.p.builds.thunder.slots,['t2','t0','t1','t3','t4','t5'])
  assert.equal(g.hero.maxHp,107)
  for(const [level,xp] of [[15,20],[16,10],[20,10],[21,2]]){
    g.p.level=level
    assert.equal(gainXP(g,20,15),xp)
  }
  g.p.level=59
  g.p.xp=needXP(59)-3
  assert.equal(gainXP(g,20,60),3)
  assert.equal(g.p.level,60)
  assert.equal(g.p.xp,0)
  assert.equal(gainXP(g,100,60),0)
  assert.equal(g.p.cultivation.essence,0)
  assert.ok(!g.p.chapter.qi)
})

test('加级低于大境界增益，突破受引气、灵气与问心台共同限制，心法切换不能刷血',()=>{
  const g=game(),{p,hero}=g
  p.level=11
  p.cultivation.essence=170
  updateStats(g)
  assert.equal(hero.maxHp,110)
  assert.equal(g.stats.power,1.1)
  assert.equal(advanceRealm(g),false)
  p.chapter.qi=true
  assert.ok(advanceRealm(g))
  assert.equal(hero.hp,126)
  assert.equal(p.cultivation.essence,105)
  assert.equal(advanceRealm(g),false)
  p.cultivation.floors=1
  assert.ok(advanceRealm(g))
  assert.equal(p.cultivation.essence,0)
  p.cultivation.floors=3
  assert.equal(advanceRealm(g),false)
  p.cultivation.art=2
  hero.hp=60
  updateStats(g)
  assert.equal(hero.maxHp,174)
  assert.equal(hero.hp,60)
  assert.equal(g.stats.guard,.12)
  p.cultivation.art=1
  p.equipment={sword:{id:'sword-1',pierce:false,echo:true},tassel:'wind'}
  updateStats(g)
  assert.equal(hero.hp,60)
  assert.equal(hero.maxHp,142)
  assert.ok(Math.abs(g.stats.recall-1.63)<1e-9)
  assert.equal(g.stats.guard,.04)
})

test('掉落沿用旧品质表；普通有概率，精英、首领必出，生成时不入账，重载后编号不复用',()=>{
  const g=game()
  g.rng=()=>.28
  assert.equal(dropSword(g,'wolf'),null)
  g.rng=()=>.27
  const first=dropSword(g,'wolf')
  assert.ok(first)
  assert.equal(g.p.inventory.length,0)
  assert.equal(awardSword(g,first),'kept')
  g.p=parseProfile(encodeProfile(g.p))
  const next=dropSword(g,'wolf')
  assert.notEqual(next.id,first.id)
  g.rng=()=>.999
  assert.ok(dropSword(g,'elite').tier>=1)
  const boss=dropSword(g,'boss')
  assert.ok(boss.tier>=2)
  assert.notEqual(boss.id,'sword-1')
  assert.equal(g.p.inventory.length,1)
})

test('只自动分解新掉落凡灵品，已有、玄品及以上、锁定、穿戴、任务与试炼剑均安全',()=>{
  const g=game(),{p}=g
  for(const id of ['worn','lock','old'])assert.equal(awardSword(g,sword(id)),'kept')
  p.equipment.sword=p.inventory[0]
  p.locked.push('lock')
  p.config.salvage=true
  assert.equal(awardSword(g,sword('old')),'duplicate')
  assert.equal(awardSword(g,sword('new')),'salvaged')
  assert.equal(awardSword(g,sword('spirit',1)),'salvaged')
  assert.equal(p.materials,3)
  assert.equal(awardSword(g,sword('forged'),true),'kept')
  assert.equal(awardSword(g,sword('rare',2)),'kept')
  for(const id of ['sword-3','trial-2','caravan-blade'])assert.equal(awardSword(g,sword(id)),'kept')
  for(const id of ['sword-3','trial-2','caravan-blade','worn','lock','missing'])assert.equal(destroySword(p,id),0)
  assert.equal(p.inventory.length,8)
  assert.equal(destroySword(p,'old'),1)
  assert.equal(p.materials,4)
  assert.ok(!p.inventory.some(s=>s.id==='old'))
})

test('满包后当批战利品入暂存，读档与腾位收回均不复制或丢失',()=>{
  const g=game()
  assert.ok(inventoryLimit>=1500)
  for(let i=0;i<inventoryLimit;i++)g.p.inventory.push(sword('old-'+i))
  assert.equal(awardSword(g,sword('sword-1',5),true),'overflow')
  assert.equal(awardSword(g,sword('trial-1',4),true),'overflow')
  g.p=parseProfile(encodeProfile(g.p))
  assert.equal(awardSword(g,sword('trial-1',4),true),'duplicate')
  assert.equal(takeOverflow(g.p),0)
  destroySword(g.p,'old-0')
  assert.equal(takeOverflow(g.p),1)
  assert.equal(g.p.inventory.length,inventoryLimit)
  assert.equal(g.p.inventory.at(-1).id,'sword-1')
  assert.deepEqual(g.p.overflow,[sword('trial-1',4)])
})

test('V2 第十九重的奖励与记录可经自动档、手动卷和文件迁入，山河篇仍止于十八重',()=>{
  const old=legacy(),s=new Storage()
  old.hero={hp:old.hp}
  old.cultivation.floors=0
  for(let i=1;i<=19;i++){
    old.trial=challenge(i)
    old.trial.done=true
    assert.equal(reward(old,()=>.27).item.id,'trial-'+i)
  }
  const raw=encode(old),record=decode(raw)
  assert.equal(record.cultivation.floors,19)
  s.setItem('tingleidu.v2',raw)
  s.setItem('tingleidu.v2.manual.3',raw)
  for(const p of [readProfile(s),readSlot(s,3),parseProfile(raw)]){
    const copy=parseProfile(encodeProfile(p))
    assert.deepEqual(copy.cultivation,record.cultivation)
    assert.deepEqual(copy.inventory,record.inventory)
    const g=createGame(copy)
    assert.ok(enter(g,'he','trial'))
    assert.equal(startTrial(g),false)
    assert.equal(g.p.cultivation.floors,19)
  }
  assert.equal(s.getItem('tingleidu.v2'),raw)
  assert.equal(s.getItem('tingleidu.v2.manual.3'),raw)
})

test('导入不可达的药品数量、非法试炼层数与未知收藏时拒绝加载，旧档原文保留',()=>{
  for(const data of [legacy(),JSON.parse(encodeProfile(newProfile()))]){
    const s=new Storage(),k='tingleidu.v'+data.version
    for(const bad of [{...data,potions:4},{...data,cultivation:{...data.cultivation,floors:19.5}}]){
      const raw=JSON.stringify(bad)
      s.setItem(k,raw)
      assert.throws(()=>readProfile(s),/存档/)
      assert.equal(s.getItem(k),raw)
    }
  }
  assert.throws(()=>encodeProfile({...newProfile(),relics:['imaginary']}),/存档/)
})

test('掉落序号在安全整数边界后仍可存档，并避开已有剑号',()=>{
  const g=game()
  g.p.serial=Number.MAX_SAFE_INTEGER
  g.p.inventory.push(sword('shanhe-1'))
  const item=dropSword(g,'elite')
  assert.notEqual(item.id,'shanhe-1')
  assert.equal(awardSword(g,item),'kept')
  assert.equal(parseProfile(encodeProfile(g.p)).inventory.length,2)
})

test('过期的标签不能写出坏档备份；合法持有者恢复手动卷时保留损坏原文',()=>{
  const s=new Storage(),p=newProfile(),slot=key+'.manual.2'
  s.setItem(slot,'broken')
  s.setItem('tingleidu.v2.manual.2',JSON.stringify(legacy()))
  assert.throws(()=>readSlot(s,2),/存档/)
  assert.ok(acquire(s,'a',0))
  assert.ok(acquire(s,'b',12000))
  assert.throws(()=>writeSlot(s,2,p,'a',12001),/标签/)
  assert.equal(s.getItem(slot+'.corrupt'),null)
  writeSlot(s,2,p,'b',12002)
  assert.deepEqual(readSlot(s,2),p)
  assert.equal(s.getItem(slot+'.corrupt'),'broken')
})

function mislabeled(version){
  const p=Object.assign(newProfile(),{school:'thunder',level:30,materials:57,relics:['thunder'],timers:{'event-xue':42}})
  return JSON.stringify({...JSON.parse(encodeProfile(p)),version})
}
for(const suffix of ['','.manual.2']){
  const title=suffix?'手动卷':'自动档'
  const read=s=>suffix?readSlot(s,2):readProfile(s)
  const write=(s,p)=>suffix?writeSlot(s,2,p):writeProfile(s,p)
  test(title+'必须与存储键版本一致，错误版本不能降级读取或回退',()=>{
    for(const [expected,raw] of [[3,mislabeled(2)],[3,JSON.stringify(legacy(2))],
      [2,JSON.stringify(legacy(1))],[1,JSON.stringify(legacy(2))]]){
      const s=new Storage(),k='tingleidu.v'+expected+suffix
      s.setItem(k,raw)
      if(expected===3)s.setItem('tingleidu.v2'+suffix,JSON.stringify(legacy()))
      assert.throws(()=>read(s),/存档/,k)
      assert.equal(s.getItem(k),raw)
    }
  })
  test(title+'覆盖版本矛盾的原档前先原样备份，包括可独立导入的旧版内容',()=>{
    const s=new Storage(),p=newProfile(),k=key+suffix
    write(s,p)
    for(const [i,raw] of [mislabeled(1),mislabeled(2),JSON.stringify(legacy())].entries()){
      s.setItem(k,raw)
      write(s,p)
      assert.equal(s.getItem(k+'.corrupt'+(i?'.'+i:'')),raw)
      assert.deepEqual(read(s),p)
    }
  })
}
for(const v of [1,2])test('文件可直接导入真正的 V'+v+' 角色，拒绝带山河进度的矛盾版本',()=>{
  const data={...legacy(v),name:'南枝'}
  const p=parseProfile(JSON.stringify(data))
  assert.equal(p.name,'南枝')
  assert.equal(p.level,v===1?5:22)
  assert.deepEqual(p.pendingSword,data.pendingSword)
  assert.throws(()=>parseProfile(mislabeled(v)),/存档/)
  for(const field of ['builds','school','level','xp','materials','relics','timers','lastSafe','explored','config','locked','overflow','serial','elapsed']){
    assert.throws(()=>parseProfile(JSON.stringify({...data,[field]:newProfile()[field]})),/存档/,field)
  }
})
