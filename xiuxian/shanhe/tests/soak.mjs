import {strict as assert} from 'node:assert'
import {createGame,toggleAuto,step,startSecret,changeSchool,toSave} from '../game.mjs'
import {newProfile,encodeProfile,parseProfile} from '../profile.mjs'
import {location,regions,rng} from '../world.mjs'
import {makeBuilds} from '../skills.mjs'

export function traveller(i,school,seed){
  const p=newProfile(),r=regions[i]
  p.lastSafe=r.start
  p.level=r.min
  if(i){
    p.chapter={accepted:true,qi:true,thunder:true,wind:true,rescued:true,returned:true}
    p.cultivation.rank=[0,2,3,5,7][i]
    p.cultivation.floors=[0,1,3,7,12][i]
    p.cleared=true
    p.equipment.tassel='thunder'
    p.inventory.push({id:'trial-1',echo:false,pierce:true,tier:2,affix:1,roll:3})
    p.equipment.sword=p.inventory[0]
  }
  p.builds=makeBuilds(p.level)
  const g=createGame(p,rng(seed))
  if(school!=='sword')assert.ok(changeSchool(g,school))
  g.hero.hp=g.hero.maxHp
  return g
}
export function run({i=0,school='sword',secret=false,seconds=600,seed=810,trace=false}={}){
  const g=traveller(i,school,seed)
  const m=g.map
  const camp=m.camps[i?1:6]
  assert.ok(!camp.elite&&!camp.dense&&camp.count>=8&&camp.count<=14)
  const start=secret?location(m,m.secret):camp
  g.hero.x=start.x;g.hero.y=start.y
  if(secret)assert.ok(startSecret(g,0))
  assert.ok(toggleAuto(g))
  let max=0,minimum=1,death=0,prev=false,longest=0,inactive=0,defeated=0
  const a=g.auto
  for(let t=0;t<seconds*30;t++){
    step(g,1/30)
    if(g.hero.roll||g.hero.action==='Dodge')assert.fail('挂机不应触发踏风或传送身法')
    max=Math.max(g.enemies.length,max)
    minimum=Math.min(minimum,g.hero.hp/g.hero.maxHp)
    if(!prev&&g.respawn)death++
    prev=!!g.respawn
    if(defeated===a.kills)inactive++
    else{inactive=0;defeated=a.kills}
    longest=Math.max(longest,inactive)
    if(trace&&t%900===0)console.log('t',t/30,'hp',Math.round(g.hero.hp),'pots',g.p.potions,'kills',a.kills,'pos',Math.round(g.hero.x),Math.round(g.hero.y),'live',g.enemies.length,g.secret?.wave)
    if(!a.active)break
  }
  const copy=parseProfile(encodeProfile(toSave(g)))
  assert.equal(copy.inventory.length,g.p.inventory.length)
  assert.equal(copy.level,g.p.level)
  assert.ok(max<=40)
  assert.equal(copy.inventory.length+copy.overflow.length,a.items+(i?1:0))
  return {id:m.id,school,mode:secret?'secret':'wild',xp:a.xp,level:g.p.level,items:a.items,kills:a.kills,
    waves:g.secret?(g.secret.round-1)*10+g.secret.completed:0,minHp:Math.round(minimum*100),peak:max,
    longest:Math.round(longest/30),death,used:a.potions,active:a.active,reason:a.reason,secs:Math.round(g.time)}
}
const median=arr=>arr.sort((a,b)=>a-b)[Math.floor(arr.length/2)]
if(process.argv[1]?.endsWith('soak.mjs')){
  const quick=process.argv.includes('--quick'),debug=process.argv.includes('--trace')
  const runs=quick?1:3
  const schools=process.argv.includes('--sword')?['sword']:process.argv.includes('--thunder')?['thunder']:['sword','thunder']
  for(const school of schools){
    for(const [i,r] of regions.entries()){
      const rates=[]
      for(const secret of [false,true]){
        const values=[]
        for(let j=0;j<runs;j++){
          const test=run({i,school,secret,seed:810+j*37,trace:debug})
          console.log(JSON.stringify(test))
          assert.ok(test.active&&test.secs===600&&test.kills&&test.longest<30,JSON.stringify(test))
          // 旧目标是十分钟解锁前七招。加快刷新后仍需达到目标，
          // 同时不能跳过整个听雷郡的推荐等级。
          if(!i&&secret)assert.ok(test.level>=8&&test.level<=r.max,JSON.stringify(test))
          values.push(test.xp/10)
        }
        rates.push(median(values))
      }
      const ratio=rates[1]/rates[0]
      console.log('COMPARE',r.name,school,...rates,ratio.toFixed(3))
      if(!quick)assert.ok(ratio>=2&&ratio<=3,r.name+' experience ratio '+ratio)
    }
    if(!quick)for(const secret of [false,true]){
      const long=run({school,secret,seconds:3600})
      console.log('HOUR',JSON.stringify(long))
      assert.ok(long.active&&long.kills>250&&long.longest<30&&long.secs===3600)
    }
  }
}
