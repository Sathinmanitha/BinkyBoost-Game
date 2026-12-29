import type {Lobby,VoiceState} from './room'
const id=(x:unknown)=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x)
export type AudioPost={room:string,key:string,id:string,seq:number,send:Record<string,string>,read:string[],after?:Record<string,number>}
export function validAudio(b:AudioPost){
 return !!b&&id(b.room)&&id(b.key)&&id(b.id)&&Number.isSafeInteger(b.seq)&&b.seq>=0&&
  !!b.send&&!Array.isArray(b.send)&&typeof b.send==='object'&&Object.keys(b.send).length<=9&&
  Object.entries(b.send).every(([to,x])=>id(to)&&typeof x==='string'&&x.length===3880&&/^[A-Za-z0-9+/]+={0,2}$/.test(x))&&
  Array.isArray(b.read)&&b.read.length<=9&&b.read.every(id)
}
export function speechAccess(g:Lobby,b:AudioPost,now:number){
 const active=g.players.filter(p=>p.voice?.pub&&p.last&&now-p.last<25000)
 const me=active.find(p=>p.key===b.key&&p.voice!.id===b.id)
 if(!me)return null
 const out:Record<string,string>={},hear=new Set<string>()
 for(const p of active){
  if(p===me)continue
  const v=p.voice as VoiceState
  if(me.voice!.live&&v.listen&&b.send[v.id])out[v.id]=b.send[v.id]
  if(me.voice!.listen&&v.live&&b.read.includes(v.id))hear.add(v.id)
 }
 return {out,hear}
}
