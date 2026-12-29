import {env} from 'cloudflare:workers'
import {step} from './world'
export async function POST(req:Request){
const b=await req.json() as any
if(![b.room,b.key].every(s=>typeof s==='string'&&/^[a-f0-9-]{36}$/.test(s)))return Response.json({error:true},{status:400})
const db=env.DB!,id='bay:'+b.room
for(let i=0;i<8;i++){
const row=await db.prepare('SELECT * FROM rooms WHERE id=?').bind(id).first<any>()
const now=Date.now(),g=row&&row.expires>now?JSON.parse(row.state):{players:[],mask:0}
const view=step(g,b,now)
if(view.full)return Response.json(view)
const state=JSON.stringify(g),end=now+7200000
if(!row)await db.prepare('DELETE FROM rooms WHERE expires<?').bind(now).run()
const result=await (row?db.prepare('UPDATE rooms SET state=?, rev=rev+1, expires=? WHERE id=? AND rev=?').bind(state,end,id,row.rev):db.prepare('INSERT OR IGNORE INTO rooms VALUES(?,?,0,?)').bind(id,state,end)).run()
if(result.meta.changes)return Response.json(view)
}
return Response.json({retry:true})
}
