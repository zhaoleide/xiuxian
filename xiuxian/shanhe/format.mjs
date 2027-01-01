import {skill} from './skills.mjs'
import {swordName,enchantment} from '../src/gear.mjs'
export const $=id=>document.getElementById(id)
export const hudScale=(w,h)=>Math.max(.38,Math.min(1.45,w/1200,h/690))
export const schools={sword:'剑修',thunder:'雷修'}
export const keys=['K','Q','E','R','2','3']
export const fmt=v=>Number(v||0).toLocaleString('zh-CN')
export const escapeText=v=>String(v).replace(/[<>&"']/g,s=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'})[s])
export const asTime=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join('′')+'″'
export const timeLeft=t=>t>=60?Math.floor(t/60)+'分'+Math.ceil(t%60)+'秒':Math.max(0,Math.ceil(t))+' 秒'
export function sprite(id){
  const s=skill(id)
  if(!s)return ''
  const n=Number(id.slice(1))+(s.school==='thunder'?12:0)
  return 'background-position:'+n%6*20+'% '+Math.floor(n/6)*100/3+'%'
}
export const icon=id=>'<i class="icon '+(id?'':'empty')+'" style="'+sprite(id)+'">'+(id?'':'空')+'</i>'
export function assign(id,html){
  const node=$(id)
  if(node._html===html)return
  node.innerHTML=html
  node._html=html
}
export const weapon=s=>s?.id==='caravan-blade'?'地品 · 破甲剑':swordName(s)
export function bonus(s,school){
  if(!s)return '无附加词条'
  const thunder=school==='thunder',extra=enchantment(s)
  const all=[]
  if(s.pierce)all.push(thunder?'穿云 · 后续跳电增伤':'穿云 · 归剑穿透增伤')
  if(s.echo)all.push(thunder?'回响 · 闪避后普攻附感电':'回响 · 闪避后普攻留印')
  if(s.id==='caravan-blade')all.push('对举盾敌人增伤')
  if(extra){
    const labels={hp:'气血',power:'伤害',recall:thunder?'引爆':'归剑',guard:'减伤',crit:'暴击'}
    all.push(labels[extra.key]+' +'+(extra.key==='hp'?extra.value:Math.round(extra.value*100)+'%'))
  }
  return all.join('　')
}
export function tassel(t,school){
  if(!t)return '暂未佩戴'
  return (t==='thunder'?'雷纹穗 · 普攻第三击':'回风穗 · 精准闪避')+(school==='sword'?'留印':'附感电')
}
