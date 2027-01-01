let muted=false
export function toggleMute(){ muted=!muted;return muted }
let ctx,noise
export function unlock(){
  if(!window.AudioContext)return
  if(!ctx){
    ctx=new AudioContext()
    noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
    const samples=noise.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
}
export function sound(kind,x=0){
  if(muted||!ctx||ctx.state!=='running')return
  const start=ctx.currentTime
  function pulse(freq,end,dur,vol,type='noise',delay=0){
    const t=start+delay,g=ctx.createGain(),pan=ctx.createStereoPanner()
    const isNoise=type==='noise',s=isNoise?ctx.createBufferSource():ctx.createOscillator()
    let f
    if(isNoise){
      const filter=ctx.createBiquadFilter()
      filter.type='bandpass';filter.Q.value=1.3;s.buffer=noise
      f=filter.frequency;s.connect(filter).connect(g)
    }else{s.type=type;f=s.frequency;s.connect(g)}
    f.setValueAtTime(freq,t);f.exponentialRampToValueAtTime(end,t+dur)
    pan.pan.value=Math.max(-1,Math.min(1,x))
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.01)
    g.gain.exponentialRampToValueAtTime(.0001,t+dur)
    g.connect(pan).connect(ctx.destination);s.start(t);s.stop(t+dur)
  }
  switch(kind){
    case 'step':pulse(650,220,.13,.15);break
    case 'swing':pulse(3100,180,.29,.25);break
    case 'dodge':pulse(1150,95,.33,.31);break
    case 'evade':pulse(720,3800,.28,.19);pulse(1650,1840,.35,.05,'sine');break
    case 'hit':pulse(270,45,.24,.28,'sine');pulse(4900,260,.23,.53);break
    case 'edgeHit':
      pulse(380,72,.26,.24,'triangle');pulse(7200,970,.16,.63)
      pulse(3330,2170,.29,.067,'sine',.008)
      break
    case 'boltHit':
      pulse(8200,1220,.11,.61);pulse(4800,490,.16,.45,'noise',.053)
      pulse(177,42,.38,.24,'sine',.017);pulse(720,120,.41,.33,'noise',.021)
      break
    case 'finisher':
      pulse(254,41,.37,.31,'sine');pulse(3480,150,.26,.57)
      pulse(1590,840,.31,.067,'triangle',.032)
      break
    case 'hurt':pulse(170,39,.32,.31,'triangle');pulse(1500,95,.32,.47);break
    case 'critical':
      pulse(320,40,.29,.36,'sine');pulse(6100,390,.32,.56)
      pulse(2400,1640,.44,.085,'sine',.015);pulse(880,310,.27,.09,'triangle',.045)
      break
    case 'qiSlash':
      pulse(780,4900,.18,.32);pulse(4600,360,.48,.42,'noise',.045)
      pulse(210,56,.42,.22,'sine',.04);pulse(1920,920,.61,.053,'sine',.065)
      break
    case 'hammer':pulse(1240,1235,.62,.065,'sine');pulse(4500,1900,.22,.2);break
    case 'windup':pulse(220,90,.62,.13,'triangle');break
    case 'thunder':pulse(93,31,.92,.24,'sine');pulse(650,65,.94,.65);break
    case 'flight':pulse(950,3600,.41,.19);pulse(1540,530,.44,.065,'sine');break
    case 'heal':pulse(640,1050,.46,.08,'sine')
  }
}
