// One output bus for the track, controls, local sounds and remote players.
let ctx,bus,noise,wheel,rumble,muted=false
try{muted=localStorage.ttSilent==='yes'}catch{}
const decoded={},playing=new Set()
// Game sound and room voices are separate. Lower only the game mix while
// another person is speaking, restoring it gradually when they pause.
let ducked=false
const volume=()=>muted?0:ducked?.25:.84
export function talking(active){
 if(active===ducked)return
 ducked=active
 if(bus)bus.gain.setTargetAtTime(volume(),ctx.currentTime,active?.045:.22)
}
export const voiceContext=()=>ctx
export function meter(stream){
 if(!ctx)return null
 try{
  const input=ctx.createMediaStreamSource(stream),node=ctx.createAnalyser()
  node.fftSize=512
  input.connect(node) // no local microphone monitoring or feedback
  const values=new Float32Array(node.fftSize)
  return {sample(){
   node.getFloatTimeDomainData(values)
   let sum=0
   for(const v of values)sum+=v*v
   return Math.sqrt(sum/values.length)
  },close(){input.disconnect();node.disconnect()}}
 }catch{return null}
}
let musicWanted=false,musicNode=null
export function music(enabled){
 musicWanted=enabled
 const active=enabled&&!muted&&!document.hidden&&decoded.music
 if(!active){
  if(musicNode){musicNode.stop();musicNode.disconnect();musicNode=null}
  return
 }
 if(musicNode)return
 const n=musicNode=ctx.createBufferSource(),gain=ctx.createGain()
 n.buffer=decoded.music;n.loop=true;gain.gain.value=.25
 n.connect(gain);gain.connect(bus);n.start()
}

export const isMuted=()=>muted
export function toggle(){
 muted=!muted
 try{localStorage.ttSilent=muted?'yes':'no'}catch{}
 unlock()
 if(bus)bus.gain.setTargetAtTime(volume(),ctx.currentTime,.008)
 if(muted)stop(true)
 else {music(musicWanted);sfx('tap')}
 return muted
}
export function unlock(){
 try{
  if(!ctx){
   ctx=new (window.AudioContext||window.webkitAudioContext)()
   bus=ctx.createGain();bus.gain.value=volume()
   const limit=ctx.createDynamicsCompressor();limit.threshold.value=-10;limit.ratio.value=6;limit.attack.value=.003
   bus.connect(limit);limit.connect(ctx.destination)
   for(const id of ['honk','boing','cheer'])fetch('/trikes/'+id+'.wav').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(b=>decoded[id]=b).catch(()=>{})
   fetch('/trikes/bay.mp3').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(b=>{decoded.music=b;music(musicWanted)}).catch(()=>{})
   noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
   let samples=noise.getChannelData(0)
   for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
   const n=ctx.createBufferSource();n.buffer=noise;n.loop=true
   rumble=ctx.createBiquadFilter();rumble.type='bandpass';rumble.frequency.value=310
   wheel=ctx.createGain();wheel.gain.value=0
   n.connect(rumble);rumble.connect(wheel);wheel.connect(bus);n.start()
  }
  if(ctx.state!=='running')ctx.resume().catch(()=>{})
 }catch{}
}
function fade(node,output,start,dur,amp){
 const g=ctx.createGain()
 g.gain.setValueAtTime(.0001,start)
 g.gain.linearRampToValueAtTime(amp,start+Math.min(.013,dur*.16))
 g.gain.exponentialRampToValueAtTime(.0001,start+dur)
 output.connect(g);g.connect(bus)
 playing.add(node);node.onended=()=>playing.delete(node)
 node.start(start);node.stop(start+dur+.01)
}
function sweep(a,b,dur,amp,delay=0,type='sine'){
 let start=ctx.currentTime+delay,n=ctx.createOscillator()
 n.type=type;n.frequency.setValueAtTime(a,start);n.frequency.exponentialRampToValueAtTime(b,start+dur)
 fade(n,n,start,dur,amp)
}
function thud(f,dur,amp,delay=0){
 let n=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
 filter.type='bandpass';filter.frequency.value=f
 n.buffer=noise;n.connect(filter)
 fade(n,filter,ctx.currentTime+delay,dur,amp)
}
function sample(id,amp,pitch){
 if(!decoded[id])return false
 let n=ctx.createBufferSource(),g=ctx.createGain()
 n.buffer=decoded[id];n.playbackRate.value=pitch;g.gain.value=amp
 n.connect(g);g.connect(bus);playing.add(n);n.onended=()=>playing.delete(n);n.start()
 return true
}
export function stop(preserve=false){
 music(preserve&&musicWanted)
 if(wheel)wheel.gain.setTargetAtTime(0,ctx.currentTime,.012)
 for(const n of playing)try{n.stop()}catch{}
 playing.clear()
}
export function roll(v){
 if(!wheel)return
 const speed=muted?0:Math.min(1,v/2.5)
 wheel.gain.setTargetAtTime(.073*speed,ctx.currentTime,.08)
 rumble.frequency.setTargetAtTime(155+360*speed,ctx.currentTime,.075)
}
export function sfx(id,amp=1,pitch=1){
 if(!ctx||!bus||muted||document.hidden)return
 switch(id){
 case 'tap':sweep(460,860,.097,.12*amp);break
 case 'ready':sweep(515,512,.165,.22*amp);break
 case 'go':sweep(860,1030,.4,.24*amp);thud(1040,.45,.16*amp);break
 case 'pat':thud(640,.125,.32*amp);sweep(195*pitch,76,.125,.2*amp);thud(2800,.09,.09*amp,.04);break
 case 'click':thud(1450,.06,.16*amp);sweep(515*pitch,240,.06,.095*amp,0,'triangle');break
 case 'chain':thud(3170,.034,.053*amp);thud(2380,.029,.03*amp,.034);break
 case 'climb':sweep(260,620,.27,.14*amp);thud(380,.18,.32*amp,.05);thud(1020,.12,.28*amp,.58);break
 case 'mount':thud(500,.22,.25*amp);sweep(1570,1560,.38,.15*amp);sweep(1980,1950,.32,.09*amp,.05);break
 case 'honk':if(!sample(id,amp*1.12,pitch)){for(let d of [0,.19]){sweep(670*pitch,365*pitch,.18,.18*amp,d,'sawtooth');sweep(682*pitch,395*pitch,.2,.1*amp,d,'triangle')}}break
 case 'boing':thud(250,.22,.45*amp);if(!sample(id,.9*amp,pitch))sweep(112,710,.58,.28*amp);break
 case 'skid':thud(1590,.8,.43*amp);sweep(980,234,.57,.16*amp,0,'triangle');thud(350,.23,.42*amp);break
 case 'boost':sweep(260,1160,.46,.16*amp,0,'triangle');thud(2300,.3,.13*amp);break
 case 'steer':thud(810,.16,.12*amp);break
 case 'finish':sample('cheer',.92*amp,pitch);sweep(630,1920,.7,.16*amp);thud(790,.44,.2*amp);break
 }
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop(true);else if(ctx){unlock();music(musicWanted)}})
