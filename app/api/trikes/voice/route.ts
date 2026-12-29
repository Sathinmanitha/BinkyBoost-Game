import {env} from 'cloudflare:workers'
import {partners,validExchange,type Exchange} from '../signaling'
import type {Lobby} from '../room'

const reply=(v:unknown,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store'}})

// Optional relay for networks which prohibit direct calls. Issue expiring
// client credentials only. Provider secrets never enter the game or its ZIP.
async function relay(db:D1Database,who:string,now:number){
 const {TURN_KEY_ID:key,TURN_KEY_API_TOKEN:secret}=env
 if(!key||!secret)return []
 try{
  const permit=await db.prepare('INSERT OR IGNORE INTO rooms(id,state,rev,expires) VALUES(?,?,0,?)')
   .bind('trike:relay:'+who,'{}',now+60000).run()
  if(!permit.meta.changes)return []
  const r=await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/'+encodeURIComponent(key)+'/credentials/generate-ice-servers',{
   method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+secret},
   body:JSON.stringify({ttl:3600}),signal:AbortSignal.timeout(3200)
  })
  if(r.ok){
   const v=await r.json() as {iceServers?:RTCIceServer[]}
   return Array.isArray(v.iceServers)?v.iceServers:[]
  }
 }catch{}
 return []
}

export async function POST(req:Request){
 const raw=await req.text()
 if(raw.length>148000)return reply({invalid:true},400)
 let b:Exchange
 try{b=JSON.parse(raw)}catch{return reply({invalid:true},400)}
 if(!validExchange(b))return reply({invalid:true},400)
 const db=env.DB!,now=Date.now(),room='trike:'+b.room
 const row=await db.prepare('SELECT state FROM rooms WHERE id=? AND expires>?').bind(room,now).first<{state:string}>()
 const peers=row&&partners(JSON.parse(row.state) as Lobby,b,now)
 if(!peers)return reply({expired:true},403)

 // Separate from the race's input log: one replaceable message per pair.
 // Race sync and the audio connection never wait for each other.
 const base=room+':voice:',prefix=base+b.id+':',queries=[],sent:string[]=[]
 for(const {to,call,sdp,ice} of b.out){
  if(!peers.has(to))continue
  sent.push(to)
  queries.push(db.prepare('INSERT OR REPLACE INTO rooms(id,state,rev,expires) VALUES(?,?,0,?)')
   .bind(base+to+':'+b.id,JSON.stringify({call,sdp,ice}),now+30000))
 }
 for(const {from,call} of b.ack){
  queries.push(db.prepare("DELETE FROM rooms WHERE id=? AND json_extract(state,'$.call')=?").bind(prefix+from,call))
 }
 if(b.out.length||b.ack.length){
  queries.push(db.prepare('DELETE FROM rooms WHERE id>=? AND id<? AND expires<=?').bind(base,base+'z',now))
 }
 queries.push(db.prepare('SELECT id,state FROM rooms WHERE id>=? AND id<? AND expires>?').bind(prefix,prefix+'z',now))
 const data=await db.batch<{id:string,state:string}>(queries)
 const inbox=[]
 for(const row of data[data.length-1].results){
  const from=row.id.slice(prefix.length)
  if(peers.has(from))inbox.push({...JSON.parse(row.state),from})
 }
 const iceServers=b.config&&peers.size?await relay(db,b.id,now):undefined
 return reply({inbox,sent,iceServers})
}
