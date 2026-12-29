// Run with Node 24. No microphone, external service, or production data is used.
import assert from 'node:assert/strict'
import {change,view} from '../app/api/trikes/room.ts'
import {validExchange,partners} from '../app/api/trikes/signaling.ts'
import {validAudio,speechAccess} from '../app/api/trikes/speech.ts'
import {VoiceEncoder,decodeVoice,frameLength} from '../public/trikes/voice-codec.js'
import {peerKey,sessionKeys,sealFrame,openFrame} from '../public/trikes/voice-relay.js'
import {VoiceLink} from '../public/trikes/voice-link.js'

const uid=()=>crypto.randomUUID(),room=uid(),now=1_000_000
const g={start:0,round:0,players:[]}
const keys=await Promise.all(Array.from({length:10},sessionKeys))
const users=keys.map(({pub},i)=>({key:uid(),op:i?'join':'create',room,round:0,
 name:'Player '+i,style:0,color:i,voice:{id:uid(),pub,listen:true,live:true}}))
for(const u of users){
 assert.equal(change(g,u,now),undefined)
 // An unsolicited live flag and ID on a join are ignored.
 const v=view(g,u,now),own=v.players[v.self].voice
 assert.equal(own.live,false);assert.notEqual(u.voice.id,own.id)
 u.voice={...own};u.op='sync'
 assert.ok(v.players.every(p=>!('key' in p)))
}
assert.equal(new Set(users.map(u=>u.voice.id)).size,10)
const me=users[0],id=me.voice.id,others=users.slice(1).map(u=>u.voice.id)
const update=(i,v)=>{Object.assign(users[i].voice,v);assert.equal(change(g,users[i],now+1),undefined)}
const exchange={id,room,key:me.key,out:[],ack:[]}
assert.equal(partners(g,exchange,now).size,0)
assert.equal(partners(g,{...exchange,key:uid()},now),null)
assert.equal(partners(g,{...exchange,id:others[0]},now),null)
assert.equal(partners(g,exchange,now+26000),null)
console.log('PASS • ten distinct voice sessions, mic off on join and stale/private session checks')

update(0,{live:true,via:[others[0],uid()]})
assert.deepEqual(g.players[0].voice.via,[others[0]])
assert.equal(partners(g,exchange,now).size,9)
const header='v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\na=fingerprint:sha-256 test\r\na=ice-ufrag:abcd\r\n'
const p={to:others[0],sdp:header,call:uid(),ice:['candidate:1 1 UDP 1 127.0.0.1 1234 typ host']}
assert.ok(validExchange({...exchange,out:others.map(to=>({...p,to}))}))
for(const bad of [{sdp:header+'m=video 9'},{sdp:'bad'},{to:id},{ice:['not a candidate']},{sdp:header+'m=application 9'}]){
 assert.equal(validExchange({...exchange,out:[{...p,...bad}]}),false)
}
assert.equal(validExchange({...exchange,out:[p,p]}),false)
console.log('PASS • only bounded audio negotiation for eligible listeners')

let first
for(const rate of [16000,44100,48000]){
 const frames=[],enc=new VoiceEncoder(rate,data=>frames.push(data))
 const signal=Float32Array.from({length:rate*.9},(_,i)=>.15*Math.sin(i*2*Math.PI*282/rate))
 for(let i=0;i<signal.length;i+=128)enc.feed(signal.subarray(i,i+128))
 assert.equal(frames.length,5)
 const decoded=decodeVoice(frames[0])
 assert.equal(decoded.length,frameLength);assert.ok(Math.max(...decoded)>.14)
 first=frames[0]
}
const silent=[]
new VoiceEncoder(48000,data=>silent.push(data)).feed(new Float32Array(48000))
assert.equal(silent.length,0)
console.log('PASS • microphone resampling, frame timing, playback decoding and silence suppression')

const secret=await peerKey(keys[0].privateKey,keys[1].pub)
const other=await peerKey(keys[1].privateKey,keys[0].pub)
const label=[room,id,others[0],1].join('/')
const packet=await sealFrame(secret,first,label)
assert.deepEqual(await openFrame(other,packet,label),first)
await assert.rejects(openFrame(other,packet,label+'x'))
const post={room,id,key:me.key,seq:1,send:Object.fromEntries(others.map(to=>[to,packet])),read:others}
assert.ok(validAudio(post));assert.ok(JSON.stringify(post).length<40000)
assert.equal(validAudio({...post,send:{[id]:'broken'}}),false)
assert.equal(validAudio({...post,read:[...others,id]}),false)
assert.equal(speechAccess(g,{...post,key:uid()},now),null)
assert.equal(Object.keys(speechAccess(g,post,now).out).length,9)
update(1,{listen:false});assert.equal(Object.keys(speechAccess(g,post,now).out).length,8)
update(2,{live:true});assert.deepEqual([...speechAccess(g,post,now).hear],[others[1]])
update(0,{live:false});assert.equal(Object.keys(speechAccess(g,post,now).out).length,0)
console.log('PASS • encrypted frame round trip, room binding, listener opt-out and microphone off')

const mesh=new VoiceLink({room,key:me.key,changed(){},remote(){}})
const current=()=>view(g,me,now+3).players
mesh.roster(current()[0].voice,current(),true)
assert.equal(mesh.peers.size,1)
mesh.setTrack({kind:'audio'})
update(0,{live:true});mesh.roster(current()[0].voice,current(),true)
assert.equal(mesh.peers.size,8)
change(g,{...users[2],op:'leave'},now+2)
mesh.roster(current()[0].voice,current(),true)
assert.equal(mesh.peers.size,7)
assert.ok(!mesh.peers.has(others[1]))
mesh.close()
assert.equal(mesh.peers.size,0);assert.equal(mesh.track,null)
console.log('PASS • active peer selection, no self-audio, disconnect and shutdown')

const rejoin={...me,op:'join'}
change(g,rejoin,now+2)
assert.equal(partners(g,exchange,now+3),null)
assert.equal(speechAccess(g,post,now+3),null)
assert.equal(current()[0].voice.live,false)
console.log('PASS • rejoining invalidates the previous voice session and requires a new mic tap')
