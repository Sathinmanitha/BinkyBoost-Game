import {VoiceEncoder,decodeVoice,frameLength} from './voice-codec.js?v=9'

const curve={name:'ECDH',namedCurve:'P-256'}
const pack=b=>btoa(String.fromCharCode(...new Uint8Array(b)))
const unpack=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const extra=s=>new TextEncoder().encode(s)
export async function sessionKeys(){
 const pair=await crypto.subtle.generateKey(curve,false,['deriveKey'])
 return {privateKey:pair.privateKey,pub:pack(await crypto.subtle.exportKey('raw',pair.publicKey))}
}
export async function peerKey(privateKey,pub){
 const publicKey=await crypto.subtle.importKey('raw',unpack(pub),curve,false,[])
 return crypto.subtle.deriveKey({name:'ECDH',public:publicKey},privateKey,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
export async function sealFrame(key,pcm,label){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:extra(label)},key,pcm)
 const result=new Uint8Array(12+data.byteLength)
 result.set(iv);result.set(new Uint8Array(data),12)
 return pack(result)
}
export async function openFrame(key,encoded,label){
 const data=unpack(encoded)
 const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.subarray(0,12),additionalData:extra(label)},key,data.subarray(12))
 return new Uint8Array(raw)
}

const loaded=new WeakMap()
async function capture(ctx,stream,emit){
 let tap
 if(ctx.audioWorklet)try{
  if(!loaded.has(ctx))loaded.set(ctx,ctx.audioWorklet.addModule('/trikes/voice-samples.js?v=9'))
  await loaded.get(ctx)
  tap=new AudioWorkletNode(ctx,'binky-voice',{numberOfInputs:1,numberOfOutputs:1,channelCount:1})
  tap.port.onmessage=e=>emit(e.data)
 }catch{}
 if(!tap){
  const encoder=new VoiceEncoder(ctx.sampleRate,emit)
  tap=ctx.createScriptProcessor(2048,1,1)
  tap.onaudioprocess=e=>encoder.feed(e.inputBuffer.getChannelData(0))
 }
 const input=ctx.createMediaStreamSource(stream),silent=ctx.createGain()
 silent.gain.value=0
 input.connect(tap);tap.connect(silent);silent.connect(ctx.destination)
 return ()=>{
  input.disconnect();tap.disconnect();silent.disconnect()
  if(tap.port){tap.port.onmessage=null;tap.port.close()}
  else tap.onaudioprocess=null
 }
}

// Only peers that cannot establish WebRTC use this transport. Keys are
// ephemeral per browser session and private keys are never exported.
export class SpeechRelay{
 constructor(room,key,remote){
  this.room=room;this.key=key;this.remote=remote
  this.peers=new Map();this.seq=0;this.epoch=0;this.busy=0;this.lastPull=0
  this.frames=[];this.pending=new Set()
  sessionKeys().then(k=>{if(!this.closed)this.keys=k}).catch(()=>{})
 }
 get pub(){return this.keys?.pub}
 roster(ctx,me,players,links,stream,listen){
  if(!this.keys||!me||!ctx){this.clear();return}
  this.ctx=ctx;this.id=me.id
  const active=new Set()
  for(const {voice:v,gone} of players){
   if(!v||!v.pub||gone)continue
   const p=links.get(v.id)
   if(!p)continue
   const requested=v.via?.includes(me.id)
   const blocked=p.pc?.iceGatheringState==='complete'&&!p.ice.length
   if(!requested&&!p.relay&&(p.up||(!blocked&&!p.tries&&Date.now()-p.since<4500)))continue
   const send=!!stream&&me.live&&v.listen,receive=listen&&me.listen&&v.live
   if(!send&&!receive)continue
   active.add(v.id)
   let r=this.peers.get(v.id)
   if(!r){
    r={id:v.id,last:-1,at:0,play:new Set()}
    this.peers.set(v.id,r)
    peerKey(this.keys.privateKey,v.pub).then(key=>{
     if(this.peers.get(v.id)!==r)return
     r.key=key;this.schedule()
    }).catch(()=>{this.drop(r)})
   }
   r.send=send;r.receive=receive
   if(!receive)this.quiet(r)
  }
  for(const r of this.peers.values())if(!active.has(r.id))this.drop(r)
  const input=[...this.peers.values()].some(p=>p.send)?stream:null
  if(input!==this.input){
   this.stopInput(true)
   if(input){
    this.input=input
    const epoch=this.epoch
    capture(ctx,input,pcm=>{
     if(epoch!==this.epoch||this.closed||this.input!==input)return
     this.frames.push({pcm,seq:++this.seq,at:Date.now()})
     if(this.frames.length>2)this.frames.shift()
     this.schedule(0)
    }).then(dispose=>{
     if(epoch===this.epoch&&this.input===input)this.dispose=dispose
     else dispose()
    }).catch(()=>{if(this.input===input){this.input=null;this.error=true}})
   }
  }
  this.schedule()
 }
 schedule(ms=0){
  if(this.closed||!this.peers.size)return
  if(!this.frames.length&&![...this.peers.values()].some(r=>r.receive&&r.key))return
  clearTimeout(this.timer)
  const delay=this.frames.length?ms:Math.max(ms,155-(Date.now()-this.lastPull))
  this.timer=setTimeout(()=>this.pump(),delay)
 }
 async pump(){
  if(this.closed||this.busy>=2)return
  const clients=Array.from(this.peers.values()).filter(r=>r.key)
  const frame=this.frames.shift(),read=clients.filter(r=>r.receive).map(r=>r.id)
  if(!read.length&&!frame)return
  const seq=frame?.seq||0,send={},epoch=this.epoch
  const after=Object.fromEntries(clients.map(r=>[r.id,r.last]))
  const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),2300)
  this.busy++;this.pending.add(ctrl);this.lastPull=Date.now()
  if(read.length&&this.busy<2)this.schedule(155)
  try{
   if(frame&&Date.now()-frame.at<500){
    await Promise.all(clients.filter(r=>r.send).map(async r=>{
     const packet=await sealFrame(r.key,frame.pcm,[this.room,this.id,r.id,seq].join('/'))
     if(this.peers.get(r.id)===r&&r.send)send[r.id]=packet
    }))
   }
   if(this.closed||epoch!==this.epoch||!read.length&&!Object.keys(send).length)return
   const res=await fetch('/api/trikes/speak',{method:'POST',headers:{'content-type':'application/json'},signal:ctrl.signal,
    body:JSON.stringify({room:this.room,key:this.key,id:this.id,read,seq,send,after})})
   if(!res.ok)throw Error('Voice relay unavailable')
   const reply=await res.json()
   if(epoch!==this.epoch||this.closed)return
   this.error=false
   for(const f of reply.frames){
    const r=this.peers.get(f.from)
    if(!r?.key||!r.receive||r.last>=f.seq)continue
    try{
     const pcm=await openFrame(r.key,f.data,[this.room,r.id,this.id,f.seq].join('/'))
     if(!this.closed&&r.receive&&this.peers.get(r.id)===r&&f.seq>r.last){
      r.last=f.seq;this.play(r,pcm)
     }
    }catch{}
   }
  }catch{
   if(!this.closed&&epoch===this.epoch)this.error=true
  }finally{
   clearTimeout(timeout);this.pending.delete(ctrl);this.busy--
   this.schedule(this.error?750:0)
  }
 }
 play(r,pcm){
  const ctx=this.ctx
  if(!r.output){
   r.output=ctx.createMediaStreamDestination()
   this.remote('relay-'+r.id,r.output.stream)
  }
  if(r.at-ctx.currentTime>.52)return
  const buffer=ctx.createBuffer(1,frameLength,16000)
  buffer.copyToChannel(decodeVoice(pcm),0)
  const node=ctx.createBufferSource()
  node.buffer=buffer;node.connect(r.output)
  if(r.at<ctx.currentTime)r.at=ctx.currentTime+.105
  node.start(r.at);r.at+=buffer.duration
  r.play.add(node);node.onended=()=>{r.play.delete(node);node.disconnect()}
 }
 quiet(r){
  if(!r.output)return
  this.remote('relay-'+r.id,null)
  for(const n of r.play){try{n.stop()}catch{}n.disconnect()}
  r.play.clear();r.at=0
  for(const t of r.output.stream.getTracks())t.stop()
  r.output.disconnect();r.output=null
 }
 drop(r){
  this.quiet(r)
  if(this.peers.get(r.id)===r)this.peers.delete(r.id)
 }
 stopInput(preserve=false){
  this.epoch++;this.input=null;this.frames.length=0
  this.dispose?.();this.dispose=null
  for(const ctrl of this.pending)ctrl.abort()
  if(!preserve)for(const r of this.peers.values())r.send=false
 }
 clear(){
  if(!this.peers.size&&!this.input)return
  this.stopInput();clearTimeout(this.timer)
  for(const r of this.peers.values())this.drop(r)
 }
 close(){
  this.closed=true;this.clear();this.keys=null
 }
}
