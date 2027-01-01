import { clearSpells } from './spell-state.mjs'

// 每行依次是招名、类型、有效距离（米）、冷却与前摇（秒）、招式谱说明。
const levels = [1,1,1,1,3,5,8,12,16,20,25,30]
const sword = [
  ['裂空剑气','群攻',7.2,5,.22,'剑气贯穿前方，在最远命中的敌人脚下留印。'],
  ['归剑','群攻',32,2,.1,'召回视线内的剑印，每把飞剑贯穿回程上的敌人。'],
  ['月轮斩','群攻',2.8,4,.17,'环斩近身敌人，命中三人时在身后留印。'],
  ['护身剑罡','防护',0,10,0,'剑罡护身四秒，吸收伤害并挡下第一支飞箭。'],
  ['追星刺','单体',5,4,.16,'突刺至敌人身前，命中后在其脚下留印。'],
  ['揽月式','群攻',4.6,6,.24,'横扫前方，拉拢扇面内的轻型敌人。'],
  ['飞燕双回','群攻',7,7,.2,'双剑沿左右两翼飞出，再循弧线回击。'],
  ['点破山','单体',2.6,5,.2,'近身一刺，破甲并打断蓄力。首领露出破绽时增伤。'],
  ['移形换影','身法',12,6,0,'闪向最近可达的剑印，在原地留下一印。'],
  ['四象剑阵','群攻',8,10,.35,'立四剑交叉成阵，持续四秒伤敌并减速。'],
  ['游龙过隙','群攻',6,7,.12,'向前疾行，斩过沿途敌人，遇障即停，终点留印。'],
  ['万剑朝宗','群攻',8,12,.45,'剑雨覆盖前方扇面，命中后在两翼各留一印。']
]
const thunder = [
  ['掌心连雷','群攻',8,3,.18,'电弧最多跳向五名不同的敌人，逐个附加感电。'],
  ['落雷阵','群攻',8,6,.3,'在指定位置落下三秒雷雨，持续打击阵内敌人。'],
  ['引雷爆','群攻',9,3,.12,'引爆周围的感电，电环波及附近敌人，每人最多受三环。'],
  ['雷罡护体','防护',0,10,0,'雷罡护身四秒，吸收伤害，免疫普通减速。'],
  ['惊雷指','单体',8,4,.08,'以迅雷打断一名敌人施法，附加两层感电。'],
  ['缚雷牢','群攻',7,7,.25,'电网合拢，打击圈内敌人，将普通敌人束缚两秒。'],
  ['震地雷','群攻',4,6,.16,'向四面放出扩张的雷环，击退贴身小怪。'],
  ['破霄枪','单体',9,5,.55,'蓄力贯击一人，目标的感电层数越高伤害越大。'],
  ['电光遁','身法',5,6,0,'解除缠绕，向指定方向闪身，无法穿越障碍。'],
  ['引雷幡','群攻',8,10,.35,'立幡五秒，逐次脉冲打击周围敌人并附感电。'],
  ['雷龙巡天','群攻',11,9,.3,'放出雷龙，扫过沿途相邻的敌群。'],
  ['九霄天罚','群攻',9,12,.5,'在多名敌人脚下分别降下重雷，雷区重叠时追加伤害。']
]

function catalog(school, rows) {
  return rows.map(([name,type,range,cd,windup,description],i) =>
    ({id:school[0]+i,school,name,level:levels[i],type,description,range,cd,windup}))
}
export const skills = [...catalog('sword',sword), ...catalog('thunder',thunder)]
const byId = new Map(skills.map(s => [s.id,s]))
export const skill = id => byId.get(id)

export function makeBuilds(level) {
  const preset = order => ({
    slots:order.map(id => skill(id).level <= level ? id : null), priority:[0,1,2,3,4,5], art:0
  })
  return {
    sword:preset(['s1','s0','s2','s3','s4','s5']),
    thunder:preset(['t2','t0','t1','t3','t4','t5'])
  }
}

export function learn({p}) {
  for (const s of skills) {
    if (s.level > p.level) continue
    const {slots} = p.builds[s.school]
    const empty = slots.indexOf(null)
    if (empty >= 0 && !slots.includes(s.id)) slots[empty] = s.id
  }
}

export function setSlot({p},slot,id) {
  const s = skill(id)
  if (!s || s.school !== p.school || s.level > p.level ||
      !Number.isInteger(slot) || slot < 0 || slot >= 6) return false
  const {slots} = p.builds[p.school]
  const old = slots.indexOf(id)
  if (old >= 0) slots[old] = slots[slot]
  slots[slot] = id
  return true
}

export function switchSchool(g,school) {
  const {p} = g
  if (!['sword','thunder'].includes(school) || school === p.school || g.auto?.active ||
      g.time - g.lastFight < 5 || g.enemies.some(e => e.hp > 0 && e.aggro)) return false
  clearSpells(g)
  p.builds[p.school].art = p.cultivation.art
  p.school = school
  p.cultivation.art = p.builds[school].art
  return true
}
