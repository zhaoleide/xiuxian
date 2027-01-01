import {pixelCache} from './cells.mjs'

// Use reference-size glyphs so the short squash and rebound never add a new
// entry to the cache. Limit total area even when damage spans many digits.
const tiles=pixelCache(2_000_000)

function seal(c,x){
  c.save()
  c.translate(x,1)
  const ink=c.createLinearGradient(0,-13,0,12)
  ink.addColorStop(0,'#fb5a1c')
  ink.addColorStop(.44,'#c61f0a')
  ink.addColorStop(1,'#770a08')
  const mark=new Path2D('M-33 -8L-10 -13L-17 -14L24 -13L19 -8L27 -9L22 2L27 1L20 11L-21 15L-12 11L-31 11L-22 6L-37 7L-25 3L-29 1L-17 -3L-32 -2L-22 -6Z')
  c.lineWidth=2.7
  c.strokeStyle='#48140a'
  c.stroke(mark)
  c.fillStyle=ink
  c.fill(mark)
  c.fillStyle='#ffd175'
  c.fill(new Path2D('M-34 -10L9 -14L-7 -12ZM-31 14L17 10L-9 14ZM-39 -3L-32 -5L-34 -2Z'))
  c.font='900 19px "Noto Serif CJK SC","Songti SC",SimSun,serif'
  c.lineWidth=2.3
  c.strokeStyle='#91210a'
  c.strokeText('暴击',-1,7)
  c.fillStyle='#fffbc0'
  c.fillText('暴击',-1,7)
  c.restore()
}

function makeTile(text,crit,hurt){
  const tile=document.createElement('canvas'),c=tile.getContext('2d')
  const font='900 40px "Arial Black","DejaVu Sans",Arial,sans-serif'
  c.font=font
  const width=Math.ceil(c.measureText(text).width)
  tile.width=(width+(crit?84:18))*2
  tile.height=(crit?64:50)*2
  c.translate(tile.width/2,tile.height/2)
  c.scale(2,2)
  c.transform(1,crit?-.066:0,crit?-.19:-.095,1,crit?25:0,0)
  c.textAlign='center'
  c.lineJoin='round'
  if(crit)seal(c,-width/2-25)
  const color=c.createLinearGradient(0,-16,0,17)
  color.addColorStop(0,hurt?'#ffebca':'#ffffff')
  color.addColorStop(.43,crit?'#fffaba':hurt?'#ff9683':'#fffff9')
  color.addColorStop(.53,crit?'#ffcc39':hurt?'#ff7566':'#fff7e5')
  color.addColorStop(1,crit?'#ff8712':hurt?'#fb3e30':'#ffe1a9')
  c.font=font
  c.lineWidth=crit?7:6
  c.strokeStyle=crit?'#39140a':hurt?'#471017':'#1a140f'
  c.strokeText(text,0,crit?18:16)
  c.strokeText(text,0,14)
  if(crit){
    c.lineWidth=3
    c.strokeStyle='#ac370b'
    c.strokeText(text,0,16)
  }
  c.fillStyle=color
  c.fillText(text,0,14)
  if(crit){
    c.translate(width*.5,-16)
    c.fillStyle='#ffcc36'
    c.fill(new Path2D('M-13 0L-2 -2L0 -11L2 -2L13 0L2 2L0 11L-2 2Z'))
    c.fillStyle='#ffffed'
    c.fill(new Path2D('M-10 0L-1 -1L0 -9L1 -1L10 0L1 1L0 9L-1 1Z'))
  }
  return tile
}

export function damageNumber(f,size,age,compact){
  const hurt=f.kind==='hurt',crit=!!f.crit
  const text=(hurt?'−':'')+f.amount
  const tile=tiles((crit?'crit/':hurt?'hurt/':'hit/')+text,()=>makeTile(text,crit,hurt))
  const em=size*(crit?(compact?2.06:2.53):hurt?1.41:compact?1.14:1.35)
  const t=Math.min(1,age/(crit?.067:.045))
  const settle=1-Math.min(1,Math.max(0,(age-(crit?.067:.045))/(crit?.165:.11)))
  const scale=1+(crit?.25:.14)*settle**2-(crit?.57:.37)*(1-t)**2
  const width=tile.width*em/80
  return {tile,w:width*scale,h:tile.height*em/80*scale,
    half:width*(crit?.52:.53),height:em*(crit?1.27:1.14)}
}
