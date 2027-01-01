import {encode,decode,save} from './save.mjs'
import {panel} from './hud.mjs'
import {realm} from './growth.mjs'
import {maps} from './terrain.mjs'

const slot=i=>'tingleidu.v2.manual.'+i
const describe=d=>realm(d)+' · '+maps[d.checkpoint][0]+' · 周目 '+d.round+' · 藏剑 '+(d.inventory.length+1)+' · 试炼 '+d.cultivation.floors
let pending=null

export function records(w,key){
  function show(message=''){
    pending=null
    let rows=''
    for(let i=1;i<=3;i++){
      let info='空白',valid=false,used=true
      try{
        const raw=localStorage.getItem(slot(i))
        used=raw!==null
        if(used){info=describe(decode(raw));valid=true}
      }catch{info='无法读取'}
      rows+='<div class="record"><b>卷 '+i+'</b><span>'+info+'</span><button data-act="'+(used?'replace':'write')+i+'">写入</button>'+
        (valid?'<button data-act="read'+i+'">读取</button>':'')+'</div>'
    }
    panel('江湖行记','<p>自动存档随进度更新。另存的三卷可独立读取，均从最近的休息点出发。试炼只保留已通关的层数。</p>'+rows+'<p role="status">'+message+'</p>',
      [['download','导出当前进度'],['upload','导入文件'],['close','返回']],'本 机 存 档')
  }
  function confirm(raw){
    pending=decode(raw)
    panel('续写行程','<p>'+describe(pending)+'</p>读取后将覆盖当前自动存档。手动存档不会改变。',[['restore','确认读取'],['records','取消']])
  }
  try{
    const i=Number(key.at(-1))
    if(/^replace[123]$/.test(key)){
      panel('覆盖第 '+i+' 卷','原有的这份手动存档将被当前进度替换。',[['write'+i,'确认覆盖'],['records','取消']])
    }else if(/^write[123]$/.test(key)){
      localStorage.setItem(slot(i),encode(w))
      show('已写入第 '+i+' 卷')
    }else if(/^read[123]$/.test(key)){
      confirm(localStorage.getItem(slot(i)))
    }else if(key==='restore'&&pending){
      save({...pending,hero:{hp:pending.hp}},localStorage)
      location.reload()
    }else if(key==='download'){
      const link=document.createElement('a')
      link.href=URL.createObjectURL(new Blob([encode(w)],{type:'application/json'}))
      link.download='听雷渡-'+Date.now()+'.json'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    }else if(key==='upload'){
      const input=document.createElement('input')
      input.type='file';input.accept='.json,application/json'
      input.onchange=async()=>{
        const file=input.files[0]
        if(!file)return
        try{
          const raw=await file.text()
          if(document.querySelector('#panel[open] .record'))confirm(raw)
        }catch{show('文件无效或版本不兼容，进度未变。')}
      }
      input.click()
    }else show()
  }catch{show('存取失败，请检查浏览器存储权限、空间及记录是否完好。')}
}
