// One two-way audio connection per active pair. The lower public ID always
// offers, even when it is only listening. Both sides can swap their microphone
// into that one audio transceiver without interrupting the other direction.
const stun=[{urls:'stun:stun.cloudflare.com:3478'}]
const send=async body=>{
 const res=await fetch('/api/trikes/voice',{method:'POST',headers:{'content-type':'application/json'},
  body:JSON.stringify(body),signal:AbortSignal.timeout(6000)})
 if(!res.ok)throw Error('Voice connection unavailable')
 return res.json()
}
export class VoiceLink{
 constructor({room,key,remote,changed,exchange=send,servers=null}){
  this.room=room;this.key=key
  this.remote=remote;this.changed=changed;this.exchange=exchange
  this.peers=new Map();this.acks=new Map()
  this.servers=servers;this.refresh=Infinity
  this.track=null;this.me='';this.closed=false
 }
 setTrack(track){
  this.track=track
  for(const p of this.peers.values())if(p.sender)this.swap(p)
 }
 async swap(p){
  try{await p.sender.replaceTrack(p.listening?this.track:null)}
  catch{this.retry(p)}
 }
 count(){
  let ready=0,slow=false
  for(const p of this.peers.values()){
   if(p.up||p.relay)ready++
   else if(p.tries||Date.now()-p.since>8000)slow=true
  }
  return {ready,slow,total:this.peers.size}
 }
 // Use the confirmed server roster, never peers suggested by an incoming packet.
 roster(own,players,listen){
  if(this.closed)return
  if(this.me&&own?.id!==this.me)this.clear()
  this.me=own?.id||''
  const want=new Set(),listeners=new Set()
  if(own)for(const {voice:v,gone} of players){
   if(!v||v.id===this.me||gone)continue
   if(v.listen)listeners.add(v.id)
   if((own.live&&this.track&&v.listen)||(own.listen&&listen&&v.live))want.add(v.id)
  }
  for(const p of this.peers.values())if(!want.has(p.id))this.drop(p)
  for(const id of want)if(!this.peers.has(id))this.add(id)
  for(const p of this.peers.values()){
   if(p.listening!==listeners.has(p.id)){
    p.listening=listeners.has(p.id)
    if(p.sender)this.swap(p)
   }
  }
  if(this.peers.size&&this.refresh<Date.now()&&!this.busy){
   this.servers=null;this.refresh=Infinity
  }
  if(this.needed()&&!this.timer)this.wake(0)
 }
 add(id,tries=0){
  const p={id,offerer:this.me<id,tries,since:Date.now(),up:false,pc:null,sender:null,
   call:'',sdp:'',ice:[],seen:0,dirty:false,ready:false}
  this.peers.set(id,p)
  return p
 }
 valid(p){return !this.closed&&this.peers.get(p.id)===p}
 drop(p){
  if(this.peers.get(p.id)!==p)return
  this.peers.delete(p.id)
  clearTimeout(p.retryTimer);clearTimeout(p.deadline)
  if(p.pc){p.pc.ontrack=p.pc.onicecandidate=p.pc.onconnectionstatechange=p.pc.oniceconnectionstatechange=null;p.pc.close()}
  this.remote(p.id,null)
 }
 useRelay(id){
  const p=this.peers.get(id)
  if(!p||p.relay)return
  this.drop(p)
  const alt=this.add(id,1)
  alt.relay=true
  if(p.call)this.acks.set(id,p.call)
 }
 retry(p){
  if(!this.valid(p)||p.retryTimer)return
  p.up=false
  clearTimeout(p.deadline)
  p.retryTimer=setTimeout(()=>{
   if(!this.valid(p))return
   this.drop(p);this.add(p.id,p.tries+1).listening=p.listening;this.wake(0)
  },Math.min(10000,650*(1+p.tries)))
  this.changed()
 }
 build(p){
  const pc=p.pc=new RTCPeerConnection({iceServers:this.servers,bundlePolicy:'max-bundle'})
  p.deadline=setTimeout(()=>this.retry(p),14000)
  pc.ontrack=e=>{
   if(this.valid(p)&&e.track.kind==='audio')this.remote(p.id,new MediaStream([e.track]))
  }
  pc.onicecandidate=e=>{
   const line=e.candidate?.candidate
   if(line&&this.valid(p)&&!p.up&&p.ice.length<28&&line.length<=512){
    p.ice.push(line);p.dirty=true;this.wake(50)
   }
  }
  const state=()=>{
   if(!this.valid(p))return
   const status=pc.connectionState||pc.iceConnectionState
   if(status==='connected'||status==='completed'){
    clearTimeout(p.deadline);clearTimeout(p.retryTimer);p.retryTimer=null
    p.tries=0
    if(!p.up){
     p.up=true
     this.acks.set(p.id,p.call);this.wake(80);this.changed()
    }
   }else if(status==='failed'||status==='closed')this.retry(p)
   else if(status==='disconnected'&&p.up){
    p.up=false;p.since=Date.now()
    p.deadline=setTimeout(()=>this.retry(p),4500)
    this.wake(250);this.changed()
   }
  }
  pc.onconnectionstatechange=pc.oniceconnectionstatechange=state
  return pc
 }
 async describe(p,offer){
  const pc=p.pc
  const desc=offer?await pc.createOffer():await pc.createAnswer()
  await pc.setLocalDescription(desc)
  if(!this.valid(p))return
  // Trickle candidates separately so a slow STUN response never delays a LAN call.
  p.sdp=desc.sdp;p.dirty=true;this.wake(20)
 }
 async start(p){
  if(p.relay||!p.offerer||p.pc||!this.valid(p))return
  try{
   p.call=crypto.randomUUID()
   const pc=this.build(p)
   p.sender=pc.addTransceiver('audio',{direction:'sendrecv'}).sender
   await this.swap(p)
   if(this.valid(p))await this.describe(p,true)
  }catch{this.retry(p)}
 }
 async receive(m){
  let p=this.peers.get(m.from)
  if(!p||p.relay||p.up&&p.call===m.call)return
  if(p.offerer&&(!p.sdp||m.call!==p.call))return
  try{
   if(!p.offerer&&p.call!==m.call){
    if(p.pc){const hear=p.listening;this.drop(p);p=this.add(p.id);p.listening=hear}
    p.call=m.call
    const pc=this.build(p)
    await pc.setRemoteDescription({type:'offer',sdp:m.sdp})
    if(!this.valid(p))return
    const t=pc.getTransceivers().find(t=>t.receiver.track.kind==='audio')
    t.direction='sendrecv';p.sender=t.sender
    await this.swap(p)
    if(!this.valid(p))return
    await this.describe(p,false)
    p.ready=true
   }else if(p.offerer&&!p.ready){
    await p.pc.setRemoteDescription({type:'answer',sdp:m.sdp});p.ready=true
   }
   if(!p.ready)return
   while(this.valid(p)&&p.seen<m.ice.length){
    const candidate=m.ice[p.seen++]
    try{await p.pc.addIceCandidate({sdpMLineIndex:0,candidate})}catch{}
   }
  }catch{this.retry(p)}
 }
 needed(){
  return !!(this.me&&(this.acks.size||[...this.peers.values()].some(p=>!p.relay&&(!p.up||p.dirty))))
 }
 wake(ms){
  if(this.closed||!this.me)return
  if(this.busy){this.soon=true;return}
  clearTimeout(this.timer)
  this.timer=setTimeout(()=>{this.timer=null;this.pump()},ms)
 }
 async pump(){
  if(this.busy||this.closed||!this.needed())return
  this.busy=true;this.soon=false
  const id=this.me,ack=Array.from(this.acks,([from,call])=>({from,call})),out=[]
  for(const p of this.peers.values()){
   if(p.dirty&&p.sdp)out.push({to:p.id,call:p.call,sdp:p.sdp,ice:p.ice.slice()})
  }
  let delay=410
  try{
   const data=await this.exchange({room:this.room,key:this.key,id,out,ack,config:!this.servers})
   if(this.closed||id!==this.me)return
   this.errors=0
   if(!this.servers){
    this.servers=data.iceServers?.length?data.iceServers:stun
    this.refresh=Date.now()+3000000
   }
   for(const a of ack)if(this.acks.get(a.from)===a.call)this.acks.delete(a.from)
   for(const a of out){
    const p=this.peers.get(a.to)
    if(p?.call===a.call&&p.ice.length===a.ice.length&&data.sent.includes(a.to))p.dirty=false
   }
   for(const p of this.peers.values())if(p.offerer&&!p.pc)this.start(p)
   await Promise.all(data.inbox.map(m=>this.receive(m)))
  }catch{
   this.errors=(this.errors||0)+1
   delay=Math.min(4000,500*this.errors)
  }finally{
   this.busy=false
   if(!this.closed&&this.needed())this.wake(this.soon?35:delay)
  }
 }
 clear(){
  for(const p of this.peers.values())this.drop(p)
  this.acks.clear();clearTimeout(this.timer);this.timer=null
 }
 close(){this.closed=true;this.track=null;this.clear()}
}
