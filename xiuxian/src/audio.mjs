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
    case 'swing':case 'dodge':pulse(3100,180,.29,.25);break
    case 'hit':case 'hurt':pulse(270,45,.24,.28,'sine');pulse(4900,260,.23,.53);break
    case 'hammer':pulse(1240,1235,.62,.065,'sine');pulse(4500,1900,.22,.2);break
    case 'windup':pulse(220,90,.62,.13,'triangle');break
    case 'thunder':pulse(93,31,.92,.24,'sine');pulse(650,65,.94,.65);break
    case 'flight':pulse(950,3600,.41,.19);pulse(1540,530,.44,.065,'sine');break
    case 'heal':pulse(640,1050,.46,.08,'sine')
  }
}
