import {env} from 'cloudflare:workers'
import {validAudio,speechAccess,type AudioPost} from '../speech'
import type {Lobby} from '../room'

const reply=(v:unknown,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store'}})
// If direct WebRTC is unavailable, forward opaque, recipient-encrypted frames.
// Use three replaceable slots per speaker (~540 ms), with no replay API.
// The server has no decryption keys. Recheck current membership on every call.
export async function POST(req:Request){
 const raw=await req.text()
 if(raw.length>40000)return reply({invalid:true},400)
 let b:AudioPost
 try{b=JSON.parse(raw)}catch{return reply({invalid:true},400)}
 if(!validAudio(b))return reply({invalid:true},400)
 const db=env.DB!,now=Date.now(),room='trike:'+b.room
 const row=await db.prepare('SELECT state FROM rooms WHERE id=? AND expires>?').bind(room,now).first<{state:string}>()
 const access=row&&speechAccess(JSON.parse(row.state) as Lobby,b,now)
 if(!access)return reply({expired:true},403)
 const {out,hear}=access,base=room+':audio:',ops=[]
 if(Object.keys(out).length){
  ops.push(db.prepare('INSERT INTO rooms (id,state,rev,expires) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET state=excluded.state,rev=excluded.rev,expires=excluded.expires WHERE rooms.rev<excluded.rev')
   .bind(base+b.id+':'+(b.seq%3),JSON.stringify(out),b.seq,now+1250))
 }
 // Extract only the caller's own encrypted stream for each authorized speaker.
 if(hear.size){
  const keys=[...hear].flatMap(id=>[0,1,2].map(n=>base+id+':'+n))
  ops.push(db.prepare('SELECT id,rev,json_extract(state,?) AS packet FROM rooms WHERE id IN ('+keys.map(()=>'?').join(',')+') AND expires>? ORDER BY rev')
   .bind('$."'+b.id+'"',...keys,now))
 }
 if(!ops.length)return reply({frames:[]})
 const result=await db.batch<{id:string,rev:number,packet:string|null}>(ops)
 const frames=[]
 if(hear.size)for(const item of result[result.length-1].results){
  const from=item.id.slice(base.length,-2),after=b.after?.[from]
  if(item.packet&&!(typeof after==='number'&&item.rev<=after))frames.push({from,seq:item.rev,data:item.packet})
 }
 return reply({frames})
}
