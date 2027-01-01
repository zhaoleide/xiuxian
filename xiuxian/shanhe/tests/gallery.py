"""Contact sheet of production actors. No game state or local saves needed."""
from pathlib import Path
import sys
from surface import surface,blank

out=Path(sys.argv[1]) if len(sys.argv)>1 else Path('/workspace/scratch/shanhe/beasts.png')
out.parent.mkdir(parents=True,exist_ok=True)
with surface() as (browser,url):
    page=browser.new_page(viewport={'width':1560,'height':1030})
    blank(page,url)
    page.evaluate("""async()=>{
      document.body.innerHTML='<canvas width="1560" height="1030"></canvas>'
      document.body.style='margin:0;background:black;overflow:hidden'
      const {bestiary}=await import('./bestiary.mjs')
      const {actor}=await import('./actors.mjs')
      const {poses}=await import('./poses.mjs')
      const {loadImage}=await import('./atlas.mjs')
      const images=new Map(await Promise.all(bestiary.map(async e=>[e.kind,await loadImage('assets/'+e.kind+'.webp')])))
      const ctx=document.querySelector('canvas').getContext('2d')
      function text(s,x,y,size,color,align='center'){
        ctx.textAlign=align
        ctx.font='bold '+size+'px "Noto Serif CJK SC",serif'
        ctx.fillStyle=color
        ctx.fillText(s,x,y)
      }
      function line(x,y,w,h=1,col='#bb966662'){
        ctx.fillStyle=col
        ctx.fillRect(x,y,w,h)
      }
      line(0,0,1560,1030,'#0d1c22')
      text('山 河 异 兽 志',38,62,38,'#fce3ac','left')
      text('凡尘问道   /   山河篇',1520,55,23,'#bda678','right')
      line(36,84,1488)
      const regions=['听雷郡','赤砂道','青冥泽','朔雪原','沧海诸屿']
      const colors=['#a2d8bc','#e7ad76','#c2d589','#abceef','#8adadf']
      text('地 界',98,125,20,'#c6b792')
      text('山 野 妖 邪',650,125,20,'#c6b792')
      text('精 英',1258,125,20,'#efc474')
      text('首 领',1430,125,20,'#efa188')
      for(let row=0;row<5;row++){
        const y=146+row*171
        line(36,y,1488)
        const c=colors[row]
        const bg=ctx.createLinearGradient(36,y,1510,y)
        bg.addColorStop(0,c+'0b')
        bg.addColorStop(1,c+'22')
        ctx.fillStyle=bg;ctx.fillRect(36,y,1488,170)
        text(regions[row],102,y+91,23,c)
        for(let col=0;col<8;col++){
          const a=bestiary[row*8+col],x=235+col*171
          const glow=ctx.createRadialGradient(x,y+76,0,x,y+76,81)
          glow.addColorStop(0,c+'44');glow.addColorStop(1,c+'00')
          ctx.fillStyle=glow;ctx.fillRect(x-81,y,162,160)
          ctx.fillStyle='#09141f66';ctx.beginPath();ctx.ellipse(x,y+103,38,10,0,0,Math.PI*2);ctx.fill()
          const u=(a.boss?185:166)/poses[a.kind].span
          actor(ctx,{u},{...a,dir:Math.PI*(a.kind==="hydra"?.5:.25),moving:true},x,y+99,images,{time:.17})
          text(a.name,x,y+151,20,a.boss?'#ffc3a1':a.elite?'#ffda8a':'#efe6d4')
        }
      }
      line(36,1001,1488)
      line(1173,98,1,903)
    }""")
    page.screenshot(path=out)
    print(out)
