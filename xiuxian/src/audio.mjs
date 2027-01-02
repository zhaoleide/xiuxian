let muted=false
export function toggleMute(){muted=!muted;return muted}
let ctx,noise,windBuf,bus
const clampPan=v=>Math.max(-1,Math.min(1,Number.isFinite(v)?v:0))

export function unlock(){
  if(!window.AudioContext)return
  if(!ctx){
    ctx=new AudioContext()
    const len=Math.floor(ctx.sampleRate*1.2)
    noise=ctx.createBuffer(1,len,ctx.sampleRate)
    const ns=noise.getChannelData(0)
    for(let i=0;i<len;i++)ns[i]=Math.random()*2-1
    // Soft pinkish/low-passed wind noise buffer for organic gales & thunder rumbles
    windBuf=ctx.createBuffer(1,len,ctx.sampleRate)
    const ws=windBuf.getChannelData(0)
    let b0=0,b1=0,b2=0
    for(let i=0;i<len;i++){
      const w=ns[i]
      b0=.99765*b0+w*.099046
      b1=.963*b1+w*.2965164
      b2=.57*b2+w*1.0526913
      ws[i]=Math.max(-1,Math.min(1,(b0+b1+b2+w*.1848)*.22))
    }
    const gain=ctx.createGain()
    gain.gain.value=.92
    if(typeof ctx.createDynamicsCompressor==='function'){
      const comp=ctx.createDynamicsCompressor()
      comp.threshold.value=-10
      comp.knee.value=12
      comp.ratio.value=8
      comp.attack.value=.003
      comp.release.value=.14
      comp.connect(gain)
      gain.connect(ctx.destination)
      bus=comp
    }else{
      gain.connect(ctx.destination)
      bus=gain
    }
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
}

// Keep exact exported signature sound(kind, x = 0). All nodes are finite-duration
// so OfflineAudioContext windows never bleed energy into subsequent muted slots.
export function sound(kind,x=0){
  if(muted||!ctx||ctx.state!=='running')return
  const start=ctx.currentTime,out=bus||ctx.destination
  const basePan=clampPan(x)

  function connectPan(node,panOff=0){
    const pan=ctx.createStereoPanner()
    pan.pan.value=clampPan(basePan+panOff)
    node.connect(pan).connect(out)
    return pan
  }
  function pulse(freq,end,dur,vol,type='noise',delay=0,q=1.3,panOff=0){
    const t=start+delay,g=ctx.createGain()
    const isNoise=type==='noise'||type==='wind'
    const s=isNoise?ctx.createBufferSource():ctx.createOscillator()
    let f
    if(isNoise){
      const filter=ctx.createBiquadFilter()
      filter.type=type==='wind'?'bandpass':'bandpass'
      filter.Q.value=q
      s.buffer=type==='wind'?windBuf:noise
      f=filter.frequency
      s.connect(filter).connect(g)
    }else{
      s.type=type;f=s.frequency;s.connect(g)
    }
    f.setValueAtTime(Math.max(20,freq),t)
    f.exponentialRampToValueAtTime(Math.max(20,end),t+dur)
    g.gain.setValueAtTime(.0001,t)
    g.gain.exponentialRampToValueAtTime(Math.max(.0002,vol),t+Math.min(.012,dur*.25))
    g.gain.exponentialRampToValueAtTime(.0001,t+dur)
    connectPan(g,panOff)
    s.start(t);s.stop(t+dur+.005)
  }
  // Finite valley reflection taps (never feedback loops)
  function echoPulse(freq,end,dur,vol,type='noise',delay=0,q=1.3,panOff=0,wet=.24){
    pulse(freq,end,dur,vol,type,delay,q,panOff)
    pulse(freq*.92,end*.9,dur*.85,vol*wet,type,delay+.055,Math.max(.7,q*.8),clampPan(panOff-.22))
    pulse(freq*.86,end*.84,dur*.8,vol*wet*.58,type,delay+.105,Math.max(.6,q*.7),clampPan(panOff+.24))
  }
  // Real steel/bronze modal synthesis: fundamental + 2.756x + 5.404x inharmonic partials
  function metallic(baseFreq,dur,vol,delay=0,panOff=0,drift=1){
    const partials=[[1,1,1],[2.756,.42,.62],[5.404,.18,.38]]
    for(const [ratio,gainMul,durMul] of partials){
      const f0=baseFreq*ratio
      pulse(f0,f0*drift,dur*durMul,vol*gainMul,'sine',delay,1.3,panOff)
    }
  }
  // Snappy high-voltage electric arc crackle
  function crack(f0,f1,dur,vol,delay=0,panOff=0){
    const t=start+delay,g=ctx.createGain()
    const s=ctx.createBufferSource(),hp=ctx.createBiquadFilter()
    s.buffer=noise;hp.type='highpass';hp.Q.value=.9
    hp.frequency.setValueAtTime(Math.max(400,f0),t)
    hp.frequency.exponentialRampToValueAtTime(Math.max(200,f1),t+dur)
    g.gain.setValueAtTime(.0001,t)
    g.gain.exponentialRampToValueAtTime(Math.max(.0002,vol),t+.004)
    g.gain.exponentialRampToValueAtTime(.0001,t+dur)
    s.connect(hp).connect(g);connectPan(g,panOff)
    s.start(t);s.stop(t+dur+.005)
    pulse(f0*.22,f1*.12,dur*.85,vol*.22,'sawtooth',delay,1.3,panOff)
  }
  // Chest-thumping sub-bass pitch drop + low-passed rolling wind thunder
  function subBoom(f0,f1,dur,vol,delay=0,panOff=0){
    pulse(f0,f1,dur,vol,'sine',delay,1.3,panOff)
    const t=start+delay,g=ctx.createGain()
    const s=ctx.createBufferSource(),lp=ctx.createBiquadFilter()
    s.buffer=windBuf;lp.type='lowpass';lp.Q.value=.8
    lp.frequency.setValueAtTime(Math.max(120,f0*4.8),t)
    lp.frequency.exponentialRampToValueAtTime(Math.max(55,f1*2.2),t+dur)
    g.gain.setValueAtTime(.0001,t)
    g.gain.exponentialRampToValueAtTime(Math.max(.0002,vol*.68),t+.016)
    g.gain.exponentialRampToValueAtTime(.0001,t+dur)
    s.connect(lp).connect(g);connectPan(g,panOff)
    s.start(t);s.stop(t+dur+.005)
  }
  // Chinese pentatonic crystalline jade-bell arpeggio (D5/E5/A5/B5/D6)
  function chime(freqs,dur,vol,step=.045,delay=0,panOff=0){
    freqs.forEach((f,i)=>{
      const p=clampPan(panOff+(i-(freqs.length-1)*.5)*.14)
      pulse(f,f*1.003,dur,vol*(1-i*.06),'sine',delay+i*step,1.3,p)
      pulse(f*2.004,f*2,dur*.52,vol*.28,'sine',delay+i*step,1.3,p)
    })
  }
  // Thunder Dragon harmonic formant roar
  function roar(dur,vol,delay=0,panOff=0){
    const t=start+delay
    const g=ctx.createGain(),bp=ctx.createBiquadFilter(),s=ctx.createOscillator()
    s.type='sawtooth';bp.type='bandpass';bp.Q.value=2.8
    s.frequency.setValueAtTime(210,t)
    s.frequency.exponentialRampToValueAtTime(340,t+dur*.22)
    s.frequency.exponentialRampToValueAtTime(92,t+dur)
    bp.frequency.setValueAtTime(560,t)
    bp.frequency.exponentialRampToValueAtTime(1180,t+dur*.24)
    bp.frequency.exponentialRampToValueAtTime(260,t+dur)
    g.gain.setValueAtTime(.0001,t)
    g.gain.exponentialRampToValueAtTime(vol*.52,t+.045)
    g.gain.exponentialRampToValueAtTime(.0001,t+dur)
    s.connect(bp).connect(g);connectPan(g,panOff)
    s.start(t);s.stop(t+dur+.005)
    subBoom(135,38,dur*.95,vol*.5,delay,panOff)
    crack(3200,720,dur*.55,vol*.36,delay+.02,panOff)
    pulse(920,240,dur*.85,vol*.32,'wind',delay+.03,1.1,panOff)
  }

  switch(kind){
    // ---- Legacy & world cues ----
    case 'step':pulse(620,210,.12,.14,'wind');break
    case 'swing':
    case 'swing1':
      pulse(2950,190,.27,.52,'noise',0,1.2)
      metallic(1480,.14,.09,.01,.05,.96)
      break
    case 'swing2':
      pulse(3600,290,.25,.52,'noise',0,1.35,-.06)
      metallic(1840,.15,.095,.01,-.05,1.03)
      break
    case 'swing3':
      pulse(2600,120,.34,.32,'wind',0,1.1)
      metallic(980,.28,.085,.02,0,.92)
      subBoom(175,44,.28,.22,.02)
      break
    case 'dodge':pulse(1280,105,.3,.29,'wind',0,1.15);pulse(2400,520,.18,.12,'noise',.01,1.6);break
    case 'evade':
      pulse(720,3900,.24,.18,'wind',0,1.4)
      chime([1174.7,1760],.34,.085,.035)
      break
    case 'hurt':pulse(170,39,.3,.28,'triangle');pulse(1500,95,.3,.42);break
    case 'hammer':metallic(1240,.58,.14,0,0,.995);pulse(4500,1850,.2,.22);break
    case 'windup':pulse(220,96,.55,.13,'triangle');break
    case 'flight':pulse(950,3600,.39,.19,'wind');pulse(1540,530,.42,.065,'sine');break
    case 'heal':chime([587.3,659.3,880,1174.7],.46,.07,.045);pulse(420,960,.36,.08,'wind');break
    case 'breakthrough':
      chime([587.3,659.3,880,987.8,1174.7],.88,.11,.065)
      metallic(587.3,.92,.09,.06,0,1.005)
      subBoom(108,34,.85,.28,.12)
      crack(4200,950,.24,.16,.14)
      break

    // ---- Upgraded contact hits (all strictly < 0.54s for contact_audio.py) ----
    case 'hit':
      pulse(260,44,.22,.46,'sine')
      pulse(4800,250,.21,.64,'noise',0,1.3)
      break
    case 'edgeHit':
      pulse(390,74,.21,.4,'triangle')
      pulse(7200,1050,.13,.66,'noise',0,1.6)
      metallic(2450,.18,.14,.005,0,.93)
      break
    case 'boltHit':
      crack(8200,1180,.12,.55)
      pulse(4200,420,.2,.42,'noise',.048,1.2)
      subBoom(172,42,.44,.29,.016)
      pulse(680,115,.44,.34,'wind',.024,1.1)
      break
    case 'finisher':
      subBoom(245,40,.35,.32)
      pulse(3400,145,.25,.54,'noise',0,1.2)
      metallic(1320,.31,.11,.015,0,.94)
      break
    case 'critical':
      subBoom(310,38,.36,.42)
      pulse(6200,380,.28,.56,'noise',0,1.35)
      metallic(1760,.4,.17,.012,0,.98)
      pulse(880,310,.26,.11,'triangle',.038)
      break

    // ---- Generic legacy fallbacks ----
    case 'qiSlash':
      pulse(780,4900,.18,.3,'wind');pulse(4600,360,.44,.38,'noise',.045)
      subBoom(205,54,.36,.2,.035);metallic(1640,.42,.08,.05)
      break
    case 'thunder':
      crack(5800,620,.24,.45);subBoom(95,31,.82,.28,.01);pulse(650,68,.78,.5,'wind',.02,1.1)
      break

    // ---- 12 Sword School Skills ----
    case 's0': // 裂空剑气
      metallic(2120,.44,.12,0,0,.94)
      echoPulse(820,4400,.2,.26,'wind',0,1.25,0,.2)
      pulse(4200,420,.42,.3,'wind',.05,1.15)
      break
    case 's1': // 归剑
      for(const [d,p,f] of [[0,-.32,1680],[.055,.32,1920],[.11,0,2240]]){
        pulse(f*1.8,f*.42,.18,.18,'wind',d,1.8,p)
        metallic(f,.26,.08,d,p,1.04)
      }
      chime([1174.7,1760],.26,.065,.03,.12)
      break
    case 's2': // 月轮斩
      pulse(950,3600,.18,.28,'wind',0,1.2,-.45)
      pulse(3400,460,.3,.3,'wind',.12,1.15,.45)
      metallic(1460,.36,.12,.01,-.35,1.02)
      metallic(1960,.32,.09,.1,.35,.96)
      break
    case 's3': // 护身剑罡
      chime([587.3,659.3,880,987.8,1174.7],.52,.09,.042)
      pulse(420,980,.46,.11,'wind',.02,1.5)
      metallic(1318,.48,.06,.08,0,1.01)
      break
    case 's4': // 追星刺
      pulse(4800,320,.16,.34,'noise',0,1.8)
      pulse(680,2200,.1,.22,'wind')
      metallic(2480,.22,.12,.02,0,.95)
      break
    case 's5': // 揽月式
      pulse(260,1900,.34,.3,'wind',0,1.25)
      metallic(1180,.28,.09,.06,-.28,1.06)
      metallic(1520,.26,.08,.1,.28,.96)
      break
    case 's6': // 飞燕双回
      pulse(2800,900,.24,.22,'wind',0,1.6,-.48)
      pulse(3100,1050,.24,.22,'wind',.02,1.6,.48)
      metallic(1860,.26,.085,0,-.45,1.03)
      metallic(2040,.26,.085,.02,.45,1.03)
      break
    case 's6_return':
      pulse(1400,3400,.2,.18,'wind',0,1.8,-.35)
      pulse(1550,3600,.2,.18,'wind',.03,1.8,.35)
      metallic(2280,.22,.075,.02,0,.97)
      break
    case 's7': // 点破山
      metallic(2600,.28,.13,0,0,.92)
      pulse(5200,360,.2,.36,'noise',.01,1.3)
      subBoom(195,38,.48,.38,.02)
      echoPulse(680,140,.42,.26,'wind',.02,1.1,0,.25)
      break
    case 's8': // 移形换影
      pulse(2200,260,.16,.24,'wind',0,1.4)
      chime([880,1318.5,1760],.3,.08,.025,.02)
      break
    case 's9_charge': // 四象剑阵蓄力
      chime([587.3,659.3,880,1174.7],.32,.075,.055)
      pulse(260,820,.32,.14,'wind',0,1.4)
      break
    case 's9_release':
      metallic(587.3,.7,.16,0,0,.995)
      subBoom(145,42,.42,.28)
      for(let i=0;i<4;i++){
        const p=(i%2?1:-1)*.38
        metallic(1480+i*180,.22,.075,i*.045,p,.93)
        pulse(3600,480,.14,.16,'noise',i*.045,1.4,p)
      }
      break
    case 's9_pulse':
      metallic(1760,.26,.065,0,-.22,.98)
      metallic(2349,.22,.055,.03,.22,.97)
      pulse(2800,620,.16,.12,'wind',0,1.6)
      break
    case 's10': // 游龙过隙
      pulse(3800,240,.34,.34,'wind',0,1.2)
      metallic(1960,.38,.12,.01,0,.88)
      subBoom(180,58,.24,.2,.02)
      break
    case 's11_charge': // 万剑朝宗蓄力
      chime([587.3,659.3,880,987.8,1174.7,1318.5],.44,.085,.048)
      pulse(280,1480,.43,.18,'wind',0,1.5)
      metallic(1174.7,.42,.085,.06,0,1.03)
      break
    case 's11_release':
      // 6-blade cascading steel rain chorus + colossal great-sword gong & boom
      for(let i=0;i<6;i++){
        const pan=(i/5-.5)*.92
        const d=i*.042
        metallic(1580+i*210,.36,.09,d,pan,.94)
        pulse(4200,460,.18,.18,'noise',d,1.45,pan)
      }
      echoPulse(1280,220,.56,.34,'wind',.02,1.1,0,.24)
      metallic(440,.78,.17,.05,0,.99)
      subBoom(160,36,.68,.42,.04)
      break

    // ---- 12 Thunder School Skills ----
    case 't0': // 掌心连雷
      crack(6400,1200,.14,.32,0,-.28)
      crack(5600,980,.13,.28,.065,.28)
      crack(7200,1400,.12,.25,.12,0)
      break
    case 't1_charge': // 落雷阵蓄力
      pulse(180,560,.3,.18,'wind',0,1.2)
      pulse(72,112,.3,.16,'triangle')
      break
    case 't1_release':
      subBoom(125,42,.48,.28)
      pulse(480,190,.42,.22,'wind',0,1.05)
      break
    case 't1_pulse':
      crack(5800,760,.18,.38)
      subBoom(118,36,.44,.28,.01)
      break
    case 't2': // 引雷爆
      pulse(980,120,.14,.28,'sine')
      crack(6800,620,.2,.42,.02)
      subBoom(165,38,.42,.34,.02)
      break
    case 't3': // 雷罡护体
      pulse(110,165,.48,.16,'sawtooth',0,1.3)
      chime([659.3,880,1318.5],.46,.075,.045)
      crack(4800,1600,.24,.18,.04)
      break
    case 't4': // 惊雷指
      crack(9200,1800,.09,.44)
      metallic(2960,.18,.085,0,0,.9)
      break
    case 't5': // 缚雷牢
      for(let i=0;i<6;i++){
        crack(3600+i*620,900,.09,.22,i*.035,(i/5-.5)*.8)
      }
      pulse(220,110,.36,.16,'sawtooth',.06)
      break
    case 't6': // 震地雷
      subBoom(175,32,.56,.44)
      crack(4600,480,.28,.38,.01)
      echoPulse(680,95,.46,.3,'wind',.02,.95,0,.22)
      break
    case 't7_charge': // 破霄枪蓄力
      pulse(180,1520,.54,.18,'sawtooth')
      pulse(360,2100,.52,.14,'wind',0,1.8)
      for(let i=0;i<4;i++)crack(4200+i*900,1400,.06,.14,.1+i*.11)
      break
    case 't7_release':
      crack(9400,640,.22,.52)
      for(let i=0;i<3;i++)pulse(4800,620,.08,.28,'noise',i*.032,1.8)
      subBoom(195,34,.58,.44,.01)
      break
    case 't8': // 电光遁
      crack(7800,1200,.14,.34)
      pulse(2400,320,.18,.22,'wind')
      break
    case 't9_charge': // 引雷幡蓄力
      chime([587.3,880,1174.7],.32,.07,.05)
      crack(3800,1200,.16,.14,.1)
      break
    case 't9_release':
      subBoom(160,48,.34,.32)
      metallic(659.3,.54,.13,.01,0,.99)
      crack(5200,980,.18,.28,.02)
      break
    case 't9_pulse':
      crack(4400,980,.14,.22)
      pulse(240,120,.2,.12,'sine')
      break
    case 't10_charge': // 雷龙巡天蓄力
      pulse(140,420,.3,.18,'wind',0,1.1)
      pulse(95,180,.3,.18,'sawtooth')
      crack(3600,1400,.14,.16,.1)
      break
    case 't10_release':
      roar(.72,.52)
      crack(6200,820,.26,.34,.04)
      break
    case 't11_charge': // 九霄天罚蓄力
      subBoom(62,118,.48,.22)
      pulse(240,980,.48,.2,'wind',0,1.2)
      for(let i=0;i<4;i++)crack(3200+i*850,900,.08,.16,.08+i*.1)
      break
    case 't11_release':
      crack(9200,480,.28,.58)
      echoPulse(920,110,.64,.38,'wind',.02,.95,0,.28)
      subBoom(145,28,.82,.48,.01)
      for(let i=0;i<3;i++)crack(6400-i*900,620,.16,.32,.07+i*.075,(i-1)*.45)
      break

    // ---- Loot & multikill dopamine cues ----
    case 'orbPickup':{
      const notes=[1174.7,1318.5,1568,1760]
      const f=notes[Math.floor(start*13)%notes.length]
      pulse(f,f*1.04,.13,.13,'sine')
      pulse(f*2,f*2.02,.08,.055,'sine',.01)
      break
    }
    case 'lootRare':
      chime([880,1174.7,1318.5,1760],.55,.095,.05)
      metallic(1318.5,.48,.07,.04,0,1.004)
      pulse(640,1420,.32,.09,'wind',.02,1.6)
      break
    case 'lootMythic':
      metallic(587.3,.85,.14,0,0,1.003)
      chime([587.3,880,1174.7,1318.5,1760],.78,.115,.055,.02)
      subBoom(128,44,.52,.22,.03)
      break
    case 'multikill':
      subBoom(130,36,.45,.36)
      metallic(880,.55,.11,.02,0,.996)
      break
  }
}
