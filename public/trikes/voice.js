import {VoiceLink} from './voice-link.js?v=9'
import {SpeechRelay} from './voice-relay.js?v=9'
import {unlock,talking,meter,voiceContext} from './sound.js?v=9'

const el=id=>document.getElementById(id)
const svg=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const text=(node,s)=>{if(node&&node.textContent!==s)node.textContent=s}
const capture=()=>navigator.mediaDevices.getUserMedia({
 audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1},
 video:false
})
function stopStream(stream){
 for(const t of stream?.getTracks()||[]){t.enabled=false;t.stop()}
}
function micError(e){
 if(e.name==='NotAllowedError'||e.name==='SecurityError')
  return 'Mic blocked. Allow microphone access for this site in your browser, then tap the mic again.'
 if(e.name==='NotFoundError'||e.name==='OverconstrainedError')return 'No microphone found. Connect a mic and try again.'
 if(e.name==='NotReadableError'||e.name==='AbortError')return 'Mic busy. Close other calls and try again.'
 return 'Couldn’t start your mic. You can still listen and race.'
}
function micButton(b,state){
 if(!b||b.dataset.mic===state)return
 const live=state==='on',pending=state==='wait'
 b.dataset.mic=state
 b.title=(live?'Turn microphone off':pending?'Cancel microphone request':'Turn microphone on')+' (V)'
 b.setAttribute('aria-label',b.title.split(' (')[0])
 b.setAttribute('aria-pressed',String(live))
 b.innerHTML=svg(live?'micLive':pending?'micWait':'micOff')+(b.id==='raceMic'?'':pending?'Cancel':live?'Mic on':'Mic off')
}
export class RoomVoice{
 constructor({notice,notify,getStream=capture,linkOptions={}}){
  this.notice=notice;this.notify=notify;this.getStream=getStream;this.linkOptions=linkOptions
  this.remotes=new Map();this.names=new Map()
  this.ticket=0
  el('raceMic').onclick=()=>this.toggle()
  const resume=()=>{
   if(!this.link||document.hidden)return
   for(const r of this.remotes.values())if(r.blocked)this.play(r)
  }
  document.addEventListener('pointerdown',resume,{passive:true})
  document.addEventListener('keydown',resume)
  document.addEventListener('visibilitychange',()=>{
   if(!this.link)return
   if(document.hidden)this.suspend()
   else{
    this.last=Date.now()
    if(this.paused){this.notice('Mic off while away. Tap the mic to talk again.',3200);this.paused=false}
    this.notify()
   }
  })
  window.addEventListener('pagehide',()=>this.suspend())
 }
 open(room,key,listen=true){
  this.close()
  this.supported=typeof RTCPeerConnection!=='undefined'||!!crypto.subtle
  this.listen=listen;this.id='';this.last=Date.now();this.waiting=false
  if(!this.supported)return
  this.link=new VoiceLink({room,key,remote:(id,s)=>this.remote(id,s),
   changed:()=>this.draw(),...this.linkOptions})
  if(crypto.subtle)this.relay=new SpeechRelay(room,key,(id,s)=>this.remote(id,s))
  this.timer=setInterval(()=>this.measure(),130)
 }
 state(){
  const via=this.link?[...this.link.peers.values()].filter(p=>p.relay).map(p=>p.id):[]
  return this.link?{id:this.id,pub:this.relay?.pub,via,live:!!this.stream&&!document.hidden,listen:this.listen&&!document.hidden}:null
 }
 sync(players,self){
  if(!this.link)return
  const own=players[self]?.voice
  if(!own||this.id&&own.id!==this.id){
   this.close();this.notice('Voice disconnected. Rejoin the room to reconnect.',3200);return
  }
  this.id=own.id;this.last=Date.now()
  this.names=new Map(players.filter(p=>p.voice&&!p.gone).map(p=>[p.voice.id,p.name]))
  this.link.roster(document.hidden?null:own,players,this.listen)
  this.relay?.roster(voiceContext(),document.hidden?null:own,players,this.link.peers,this.stream,this.listen)
  if(this.relay)for(const [id,r] of this.relay.peers){
   if(r.key)this.link.useRelay(id)
  }
  this.draw()
 }
 show(mode){
  const race=mode==='race'
  el('raceMic').hidden=!race||!this.link
  this.inRace=race
  this.draw()
 }
 panel(){
  const card=el('card')
  const box=document.createElement('div')
  box.className='voice-panel'
  if(!this.link){
   box.textContent='Voice unavailable here. Try Safari or Chrome.'
  }else{
   box.innerHTML='<div class="voice-buttons"><button id="roomMic" aria-keyshortcuts="V"></button><button id="listen" aria-label="Hear friends"></button></div><div id="voiceHint"></div>'
   box.querySelector('#roomMic').onclick=()=>this.toggle()
   box.querySelector('#listen').onclick=()=>this.hear(!this.listen)
  }
  const anchor=el('cupRule')||el('summary')||el('heading')
  if(card.contains(anchor))anchor.after(box)
  this.draw()
 }
 async toggle(){
  if(!this.link||!this.id||document.hidden)return
  if(this.stream||this.waiting){
   this.off()
   this.notice('Mic off',1050);this.notify();return
  }
  if(!isSecureContext||!navigator.mediaDevices?.getUserMedia){
   this.notice('Open the secure game link in Safari or Chrome to use the mic.',3800);return
  }
  const policy=document.permissionsPolicy||document.featurePolicy
  if(policy?.allowsFeature&&!policy.allowsFeature('microphone')){
   this.notice('Microphone access is blocked here. Open the game directly in your browser.',4300);return
  }
  unlock()
  const n=++this.ticket
  this.waiting=true;this.draw()
  // getUserMedia must run on the actual tap, never on join or reconnect.
  try{
   const stream=await this.getStream()
   if(n!==this.ticket||!this.link||document.hidden){stopStream(stream);return}
   const t=stream.getAudioTracks()[0]
   if(!t||t.readyState!=='live'){stopStream(stream);throw {name:'NotFoundError'}}
   this.stream=stream;this.localMeter=meter(stream)
   t.onended=()=>{
    if(this.stream!==stream)return
    this.off();this.notify();this.notice('Microphone disconnected. Tap to reconnect.',3000)
   }
   this.link.setTrack(t)
   this.notice('Mic on • Speaking to this room',1850)
  }catch(e){
   if(n===this.ticket){this.off();this.notice(micError(e),4800)}
  }finally{
   if(n===this.ticket){this.waiting=false;this.draw();this.notify()}
  }
 }
 off(){
  ++this.ticket
  this.waiting=false
  this.relay?.stopInput()
  stopStream(this.stream);this.stream=null
  this.localMeter?.close();this.localMeter=null
  this.link?.setTrack(null)
  this.localUntil=0
  this.draw()
 }
 hear(on){
  this.listen=on;unlock()
  for(const r of this.remotes.values()){
   r.audio.muted=!on
   if(on)this.play(r)
   else {r.audio.pause();r.blocked=false;r.until=0}
  }
  if(!on)talking(false)
  this.draw();this.notify()
  this.notice(on?'Friends’ voices on':this.stream?'Friends muted • Your mic is still on':'Friends’ voices off',1900)
 }
 play(r){
  if(!this.listen||document.hidden||!r.audio.srcObject)return
  r.blocked=false
  r.audio.play().catch(e=>{
   if(e.name==='NotAllowedError'&&r.audio.srcObject&&this.listen){
    r.blocked=true;this.notice('Tap the screen to hear your friends.',3300)
   }
  })
 }
 remote(id,stream){
  const old=this.remotes.get(id)
  if(old){
   old.meter?.close()
   old.audio.pause();old.audio.srcObject=null;old.audio.remove()
   this.remotes.delete(id)
  }
  if(!stream)return
  const audio=document.createElement('audio')
  audio.setAttribute('playsinline','');audio.hidden=true
  audio.muted=!this.listen;audio.srcObject=stream
  document.body.appendChild(audio)
  const r={audio,meter:meter(stream),until:0,blocked:false}
  this.remotes.set(id,r)
  this.play(r)
 }
 measure(){
  const now=Date.now()
  if(!this.link||document.hidden)return
  if(now-this.last>18000){
   if(this.stream||this.waiting||this.link.peers.size){
    this.suspend();this.notice('Voice paused. Check your connection before turning the mic back on.',3700)
   }
   return
  }
  if(this.localMeter?.sample()>.025)this.localUntil=now+400
  const speakers=[]
  if(this.listen)for(const [id,r] of this.remotes){
   if(!r.audio.paused&&r.meter?.sample()>.022)r.until=now+470
   const who=id.replace(/^relay-/,'')
   if(r.until>now&&this.names.has(who))speakers.push(this.names.get(who))
  }
  talking(speakers.length>0)
  this.speaker=speakers.length?speakers[0]+(speakers.length>1?' +'+(speakers.length-1):''):''
  this.draw()
 }
 draw(){
  const state=this.waiting?'wait':this.stream?'on':'off'
  for(const b of [el('raceMic'),el('roomMic')]){
   if(!b)continue
   micButton(b,state)
   b.classList.toggle('voicing',!!this.stream&&this.localUntil>Date.now())
   b.disabled=!this.link
  }
  const hear=el('listen')
  if(hear&&hear.getAttribute('aria-pressed')!==String(this.listen)){
   hear.setAttribute('aria-pressed',String(this.listen))
   hear.innerHTML=svg(this.listen?'headset':'headsetOff')+(this.listen?'Friends on':'Friends off')
   hear.title=this.listen?'Mute friends’ voices':'Hear friends’ voices'
  }
  const {slow,total,ready}=this.link?.count()||{}
  const lost=slow||this.relay?.error&&this.relay.peers.size>0
  const hint=!this.link?'Voice unavailable':this.waiting?'Allow microphone access in your browser':
   this.speaker?this.speaker+' talking':lost?'Voice reconnecting…':ready<total?'Connecting voice…':
   this.stream?total?'Mic live • Voice shared with this room':'Mic live • Waiting for listeners':
   this.listen?'Tap the mic to talk to this room':'Room voice is off'
  text(el('voiceHint'),hint)
  const name=this.speaker||(lost?'Reconnecting…':'')
  el('talking').hidden=!this.link||!this.inRace||!name
  text(el('talker'),name)
 }
 suspend(){
  if(!this.link)return
  this.paused=this.paused||!!(this.stream||this.waiting)
  this.off();this.link.clear();this.relay?.clear()
  this.speaker='';talking(false)
  this.notify()
 }
 close(){
  clearInterval(this.timer)
  this.link?.close();this.link=null
  this.relay?.close();this.relay=null
  this.off();this.id='';this.paused=false;this.speaker=''
  this.names.clear();talking(false)
  this.show('')
 }
}
