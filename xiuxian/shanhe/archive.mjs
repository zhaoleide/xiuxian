import {encodeProfile,parseProfile} from './profile.mjs'
import {toSave} from './game.mjs'
import {realm} from '../src/growth.mjs'
import {stations} from './map-panel.mjs'
import {escapeText,schools,$} from './format.mjs'
import {panel,choice,button,confirm,row} from './panel.mjs'

const describe=p=>escapeText(p.name)+' · '+p.level+' 级 '+schools[p.school]+' · '+realm(p)+' · '+(stations[p.lastSafe]||'听雷渡')+
  '　周目 '+p.round+'　试炼 '+p.cultivation.floors+' 重'
const describeSafe=p=>'<p>'+describe(p)+'</p>'
export function archive(g,journal){
  let rows=''
  for(let i=1;i<=3;i++){
    let desc='空白',read=false,used=false
    try{
      const data=journal.read(i)
      if(data){desc=describe(data);used=read=true}
    }catch(error){desc=escapeText(error.message);used=true}
    rows+=row('第 '+i+' 卷',desc,
      choice('写入',used?'overwrite':'write',i)+choice('读取','read',i,false,!read))
  }
  const notice=journal.temporary?'临时试玩的自动档和三卷仅保留在本页。请在关页前导出，下次用「导入文件」继续。':
    '自动保存角色进度和已入账奖励。重新载入回到安全点，挂机默认关闭。旧版与新版各用独立存档。'
  panel('江湖行记',journal.temporary?'临时试玩':'本地存档','<p>当前 · '+describe(g.p)+'</p><div class="boxed">'+rows+
    '</div><p class="muted">'+notice+'</p>',
    button('导出当前进度','download','primary')+button('导入文件','upload')+button('返回','close'))
}
export function exportGame(g){
  const file=new Blob([encodeProfile(toSave(g))],{type:'application/json'})
  const a=document.createElement('a')
  a.href=URL.createObjectURL(file)
  a.download='山河篇-'+g.p.level+'级-'+Date.now()+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
export async function readFile(file){
  if(!file)return null
  return parseProfile(await file.text())
}
export function verifyRead(p){
  confirm('续写行程',describeSafe(p)+'<p>载入会替换当前自动档。手动存档和旧版进度都会保留。</p>','restore','records')
}
