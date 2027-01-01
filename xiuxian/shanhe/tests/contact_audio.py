"""Render real contact sounds in Chromium, including the muted path."""
from surface import surface, blank

with surface() as (browser, url):
    page = browser.new_page()
    blank(page, url)
    stats = page.evaluate("""async () => {
      const kinds=['hit','edgeHit','boltHit','finisher','critical','muted']
      const rate=48000, step=rate*.65
      const audio=new OfflineAudioContext(2,step*kinds.length,rate)
      let now=0
      // Keep the real filters, envelopes and oscillators. Only replace the
      // wall clock, so different sounds occupy separate windows in the mix.
      Object.defineProperties(audio,{
        currentTime:{configurable:true,get:()=>now},
        state:{configurable:true,get:()=>'running'}
      })
      window.AudioContext=class {constructor(){return audio}}
      const {sound,unlock,toggleMute}=await import('../src/audio.mjs')
      const {rng}=await import('./world.mjs')
      Math.random=rng(327)
      unlock()
      kinds.forEach((kind,i)=>{
        now=i*.65
        if(kind==='muted')toggleMute()
        sound(kind==='muted'?'critical':kind)
      })
      delete audio.state
      delete audio.currentTime
      const data=(await audio.startRendering()).getChannelData(0)
      return Object.fromEntries(kinds.map((kind,i)=>{
        const samples=data.subarray(i*step,(i+1)*step)
        let peak=0,power=0,tail=0
        for(let j=0;j<step;j++){
          const s=samples[j]
          peak=Math.max(peak,Math.abs(s))
          power+=s*s
          if(j>rate*.06)tail+=s*s
        }
        return [kind,[peak,power,tail]]
      }))
    }""")
    print(stats)
    assert stats.pop('muted') == [0,0,0]
    assert all(.12 < peak < 1 and power > 10 for peak,power,_ in stats.values())
    assert len({round(v[1]) for v in stats.values()}) == len(stats)
    assert stats['critical'][1] > stats['hit'][1]
    assert stats['boltHit'][2] > stats['edgeHit'][2]
