import {$,escapeText} from './format.mjs'
export function button(label,action,cls='',disabled=false){
  return '<button class="btn '+cls+'" data-action="'+action+'"'+(disabled?' disabled':'')+'>'+label+'</button>'
}
export function choice(text,key,value,selected=false,disabled=false,style=''){
  return '<button data-'+key+'="'+escapeText(value)+'" class="btn '+style+(selected?' selected':'')+'"'+(disabled?' disabled':'')+'>'+text+'</button>'
}
export function row(title,body,buttons=''){
  return '<div class="row"><span>'+title+(body?'<small>'+body+'</small>':'')+'</span>'+buttons+'</div>'
}
export const actions=(...buttons)=>'<div class="actions">'+buttons.join('')+'</div>'
export function panel(title,tag,body,foot='',size=''){
  const node=$('panel')
  node.className=size
  node.innerHTML='<header><b id="panelTitle">'+title+'</b><small>'+tag+'</small><button data-action="close" aria-label="关闭">×</button></header>'+
    '<div class="body">'+body+'<div role="status" class="message"></div></div>'+(foot?'<footer>'+foot+'</footer>':'')
  // A held combat key must never land on a default action, including confirmations.
  node.focus({preventScroll:true})
}
export function message(text){
  const node=$('panel').querySelector('.message')
  if(node){
    node.textContent=text
    node.scrollIntoView({block:'nearest'})
  }
}
export function confirm(title,body,action,cancel){
  panel(title,'请确认',body,button('返回',cancel)+button('确认',action,'danger'),'compact')
}
