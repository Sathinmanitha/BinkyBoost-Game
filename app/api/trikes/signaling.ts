import type {Lobby,VoiceState} from './room'

export type Packet={to:string,call:string,sdp:string,ice:string[]}
export type Exchange={room:string,key:string,id:string,out:Packet[],ack:{from:string,call:string}[],config?:boolean}
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/
export function validExchange(b:Exchange){
 const id=(v:unknown)=>typeof v==='string'&&uuid.test(v)
 if(!b||!id(b.room)||!id(b.key)||!id(b.id)||!Array.isArray(b.out)||b.out.length>9||
    !Array.isArray(b.ack)||b.ack.length>9||!b.ack.every(a=>a&&id(a.from)&&id(a.call)))return false
 const unique=new Set<string>()
 for(const p of b.out){
  if(!p||!id(p.to)||!id(p.call)||p.to===b.id||unique.has(p.to))return false
  // One audio transceiver. This mailbox never accepts an audio recording, a
  // video offer or a data channel. Keep ICE candidates bounded per pair.
  if(typeof p.sdp!=='string'||p.sdp.length>8192||!p.sdp.startsWith('v=0')||
    !/^m=audio /m.test(p.sdp)||p.sdp.match(/^m=/gm)?.length!==1||
    !/^a=fingerprint:/m.test(p.sdp)||!/^a=ice-ufrag:/m.test(p.sdp))return false
  if(!Array.isArray(p.ice)||p.ice.length>28||
    p.ice.some(c=>typeof c!=='string'||c.length>512||!/^candidate:[^\r\n]+$/.test(c)))return false
  unique.add(p.to)
 }
 return true
}
// The server authenticates the sender using the private racer key and the
// latest session ID. Room links and public peer IDs alone aren't credentials.
export function partners(g:Lobby,b:Exchange,now:number){
 const active=g.players.filter(p=>p.voice&&p.last&&now-p.last<25000)
 const me=active.find(p=>p.key===b.key&&p.voice!.id===b.id)
 if(!me)return null
 const src=me.voice!,peers=new Set<string>()
 for(const other of active){
  const dst=other.voice as VoiceState
  if(other!==me&&((src.live&&dst.listen)||(dst.live&&src.listen)))peers.add(dst.id)
 }
 return peers
}
