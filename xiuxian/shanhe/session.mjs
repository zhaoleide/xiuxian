import {acquire,owns,release,readProfile,readSlot,writeProfile,writeSlot} from './storage.mjs'

// One running writer. Web Locks grants an atomic claim between tabs; the
// renewable record also covers browsers lacking that API. A thawed tab must
// never write a pre-freeze copy over a newer session's progress.
export function journal(storage,owner,locks,now=Date.now){
  const key='tingleidu.v3'
  let active=false,unlock,lockRequest,latest,renewAt=0
  function begin(){
    if(!acquire(storage,owner,now()))return false
    try{
      const saved=storage.getItem(key)
      // The recovery prompt releases its lease. A later confirmation only
      // applies to the very same damaged save, never to a newer writer's data.
      if(latest!==undefined&&saved!==latest)return false
      latest=saved
      renewAt=now()+4000
      return active=true
    }finally{
      if(!active)release(storage,owner)
    }
  }
  async function start(){
    if(active)return true
    if(!locks)return begin()
    return new Promise((resolve,reject)=>{
      lockRequest=locks.request(key+'.session',{ifAvailable:true},async token=>{
        if(!token||!begin()){resolve(false);return}
        resolve(true)
        await new Promise(done=>unlock=done)
      }).catch(reject)
    })
  }
  function check(force=false){
    if(!active)return false
    const n=now()
    if(!force&&n<renewAt)return true
    if(storage.getItem(key)!==latest||(!owns(storage,owner,n)&&n<renewAt))return active=false
    if(!acquire(storage,owner,n))return active=false
    renewAt=n+4000
    return true
  }
  function save(p,i){
    if(!check(true))throw Error('当前进度已交给另一个标签页，请重新载入')
    if(i)writeSlot(storage,i,p,owner,now())
    else{
      writeProfile(storage,p,owner,now())
      latest=storage.getItem(key)
    }
  }
  return {start,check,save,read:i=>i?readSlot(storage,i):readProfile(storage),
    release(){
      try{release(storage,owner)}
      finally{active=false;unlock?.();unlock=null}
      return lockRequest
    }}
}

export class Clock{
  constructor(now){this.reset(now)}
  reset(now){this.last=now;this.bank=0}
  advance(now,background){
    const dt=now-this.last
    this.last=now
    if(dt<0||dt>(background?1600:500)){this.bank=0;return 0}
    this.bank+=dt*30
    const ticks=Math.floor(this.bank/1000)
    this.bank-=ticks*1000
    return ticks
  }
}

// Explicit fallback for browsers that deny storage. Run the same validation,
// slot and export paths, without ever touching the denied or damaged record.
export function temporarySession(){
  const files=new Map()
  const memory={
    getItem:key=>files.get(key)??null,
    setItem:(key,value)=>files.set(key,value),
    removeItem:key=>files.delete(key)
  }
  return {...journal(memory,'guest'),temporary:true}
}
