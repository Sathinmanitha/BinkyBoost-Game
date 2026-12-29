import {env} from 'cloudflare:workers'
import {turn} from './game'
export async function POST(req:Request){
const data=await req.json() as any, {id,key,op}=data
const reply=(v:any)=>Response.json(v,{headers:{'Cache-Control':'no-store'}})
if(!/^[a-f0-9-]{36}$/.test(id)||!/^[a-f0-9-]{36}$/.test(key))return reply({error:'Invalid room link'})
const db=env.DB!
for(let i=0;i<10;i++){
const row=await db.prepare('SELECT * FROM rooms WHERE id=? AND expires>?').bind(id,Date.now()).first<any>()
if(!row&&op!=='create')return reply({error:'Room expired. Create a new room.'})
const game=row?JSON.parse(row.state):{phase:'lobby',players:[],round:0}
const view=turn(game,data,Date.now())
if(view.error)return reply(view)
const state=JSON.stringify(game)
if(row?.state===state)return reply(view)
const expires=Date.now()+7200000
if(!row)await db.prepare('DELETE FROM rooms WHERE expires<=?').bind(Date.now()).run()
const result=await (row?db.prepare('UPDATE rooms SET state=?, rev=rev+1, expires=? WHERE id=? AND rev=?').bind(state,expires,id,row.rev):db.prepare('INSERT OR IGNORE INTO rooms VALUES(?,?,0,?)').bind(id,state,expires)).run()
if(result.meta.changes)return reply(view)
}
return reply({error:'Room busy. Try again.'})
}
