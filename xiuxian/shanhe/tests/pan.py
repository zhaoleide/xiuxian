"""A slow camera move should carry both edges by fractions of one pixel."""
from surface import blank,surface

with surface() as (browser,url):
    page=browser.new_page()
    blank(page,url)
    edges=page.evaluate("""async()=>{
      const {backdrop}=await import('./backdrop.mjs')
      const {blit}=await import('./cells.mjs')
      const tile=width=>Object.assign(document.createElement('canvas'),{width,height:width})
      const src=tile(32),paper=tile(120)
      const brush=src.getContext('2d'),ctx=paper.getContext('2d',{willReadFrequently:true})
      brush.fillStyle='white';brush.fillRect(8,0,20,32)
      const background=backdrop((c,cam)=>{
        c.fillStyle='black';c.fillRect(0,0,cam.w,cam.h)
        c.drawImage(src,cam.ox+40,cam.oy+10)
        return []
      },{},()=>{},new Set())
      const m={mode:'field',props:[]}
      const white=y=>ctx.getImageData(48,y,1,1).data[0]
      const samples=[]
      for(const ox of [0,.25,.5,.75,1]){
        background(ctx,{w:120,h:120,ox,oy:0,m,u:28},{})
        blit(ctx,'test',src,0,0,32,40+ox,60,32)
        samples.push([white(20),white(70)])
      }
      return samples
    }""")
    print(edges)
    for ground,actor in edges:
        assert abs(ground-actor)<4
    for column in zip(*edges):
        assert all(a-b>20 for a,b in zip(column,column[1:])),column
