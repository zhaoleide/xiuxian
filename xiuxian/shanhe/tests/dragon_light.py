"""Inspect the thunder dragon at gameplay scale on real Chromium canvases."""
from surface import blank, screenshots, surface


with surface() as (browser, url):
    page = browser.new_page(viewport={'width': 960, 'height': 660})
    blank(page, url)
    page.evaluate("""async () => {
      const {drawDragon} = await import('./dragon-light.mjs')
      document.body.style = 'margin:0'
      const sheet = document.body.appendChild(document.createElement('canvas'))
      sheet.width = 960
      sheet.height = 660
      const gallery = sheet.getContext('2d')
      const tile = document.createElement('canvas')
      tile.width = 480
      tile.height = 220
      const c = tile.getContext('2d', {willReadFrequently:true})
      const straight = [60,110,160,210,260,310,360,410].map(x => ({x,y:110}))
      const curve = [0,21,21,0,-21,-21,0,21].map((y,i) => ({x:60+i*49,y:110+y}))
      const diagonal = [0,1,2,3,4,5,6,7].map(i => ({x:60+i*45,y:175-i*18}))
      const short = [{x:212,y:110},{x:268,y:110}]
      function check(ok, reason) {
        if (!ok) throw Error(reason)
      }
      function state() {
        return JSON.stringify([c.getTransform(),c.globalAlpha,c.globalCompositeOperation,
          c.lineCap,c.lineJoin,c.lineWidth,c.strokeStyle,c.fillStyle,c.shadowBlur,c.imageSmoothingQuality])
      }
      function draw(points,time=1.1,alpha=1,facing) {
        c.clearRect(0,0,tile.width,tile.height)
        c.beginPath()
        c.rect(10,10,8,8)
        const before = state()
        drawDragon(c,points,50,time,alpha,facing)
        check(before===state(),'Leaked drawing state')
        check(c.isPointInPath(12,12),'Lost the caller’s current path')
        return c.getImageData(0,0,tile.width,tile.height).data
      }
      function count(data,x,y,w,h,accept=(r,g,b,a)=>a>160) {
        let n=0
        for(let j=y;j<y+h;j++) for(let i=x;i<x+w;i++) {
          const k=4*(j*tile.width+i)
          if(accept(data[k],data[k+1],data[k+2],data[k+3])) n++
        }
        return n
      }
      const solid = draw(straight)
      const again = draw(straight)
      check(solid.every((v,i)=>v===again[i]),'Changed while paused')
      const later = draw(straight,1.4)
      check(solid.some((v,i)=>i/4%480<260&&v!==later[i]),'Static lightning')
      check(!draw(straight,1.1,0).some(Boolean),'Invisible phase painted pixels')
      const fade = draw(straight,1.1,.25)
      check(!fade.some((v,i)=>i%4===3&&v>65),'Layers accumulated opacity during fade')
      check(count(fade,225,90,30,40,(r,g,b,a)=>a>50)>450,'Body disappeared during fade')
      check(!draw([short[0],short[0]]).some(Boolean),'Zero travel painted pixels')
      for (let x=80;x<=340;x+=2)
        check(count(solid,x,106,1,8)>1,'Disconnected spine at '+x)
      check(count(solid,230,80,25,60) > 1.55*count(solid,85,80,25,60),'Missing taper')
      check(count(solid,60,90,5,40)<25,'Blunt tail tip')
      const light = (r,g,b,a)=>a>140 && g>200 && b>210
      const gold = (r,g,b,a)=>a>140 && r>180 && g>120 && b<r*.82
      const dark = (r,g,b,a)=>a>160 && r<80 && g<80 && b>r
      check(count(solid,120,65,180,90,light)>100,'Body lacks luminous edges')
      for(const [data,x] of [[solid,310],[draw(straight.toReversed()),60]]) {
        check(count(data,x,55,105,110,light)>150,'Missing bright head')
        check(count(data,x,55,105,110,dark)>150,'Missing face contrast')
        check(count(data,x,50,105,42,gold)>10,'Horns absent or upside down')
      }
      const slant = draw(diagonal)
      for(const p of diagonal.slice(1,-1))
        check(count(slant,p.x-5,p.y-5,10,10)>25,'Lost diagonal path')
      check(count(slant,300,15,80,90,light)>100,'Missing diagonal head')
      const stop = draw(short)
      check(count(stop,212,85,56,50,light)>30,'Missing short cast')
      check(!count(stop,274,0,206,220),'Strike beyond path end')
      // A vertical cast can weave either side of its starting x position.
      for(const x of [198,282]) {
        const sweep = [{x,y:12},{x:235,y:50},{x:240,y:95},{x:240,y:145},{x:240,y:190}]
        check(count(draw(sweep,1.1,1,1),255,85,50,90,gold)>10,'Right profile flipped during vertical flight')
        check(count(draw(sweep,1.1,1,-1),175,85,50,90,gold)>10,'Left profile flipped during vertical flight')
      }

      for(const [i,points] of [straight,straight.toReversed(),diagonal,short,curve,curve.toReversed()].entries()){
        const x=i%2*480, y=Math.floor(i/2)*220
        gallery.fillStyle=i%2?'#ccbe9d':'#162736'
        gallery.fillRect(x,y,480,220)
        draw(points,1.1+i*.13)
        gallery.drawImage(tile,x,y)
      }
    }""")
    out = screenshots() / 'dragon-light.png'
    page.screenshot(path=out)
    print(out)
