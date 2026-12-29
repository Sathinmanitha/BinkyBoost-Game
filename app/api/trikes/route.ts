import {env} from 'cloudflare:workers'
import {courseFor} from "../../../public/trikes/circuit.js"
import {change,seal,view,valid,validTurns,type Lobby,type Input} from './room'
const reply=(v:unknown)=>Response.json(v,{headers:{'Cache-Control':'no-store'}})
const fail=(error:string)=>reply({error})
export async function POST(req:Request){
 const body=await req.text()
 if(body.length>16000)return fail('Invalid request.')
 let b:Input
 try{b=JSON.parse(body)}catch{return fail('Invalid request.')}
 if(!b||![b.key,b.room].every(s=>typeof s==='string'&&/^[a-f0-9-]{36}$/.test(s)))return fail('Invalid race link.')
 const db=env.DB!,id='trike:'+b.room
 for(let i=0;i<8;i++){
  const row=await db.prepare('SELECT state,rev,expires FROM rooms WHERE id=?').bind(id).first<{state:string,rev:number,expires:number}>()
  const now=Date.now()
  if((!row||row.expires<=now)&&b.op!=='create')return fail('Room expired. Create another room.')
  const g:Lobby=row&&row.expires>now?JSON.parse(row.state):{players:[],start:0,round:0}
  const was=g.players.find(p=>p.key===b.key)?.voice
  const previous=was&&{...was}
  const error=change(g,b,now)
  if(error)return fail(error)
  const state=JSON.stringify(g),end=now+7200000
  if(!row)await db.prepare("DELETE FROM rooms WHERE id LIKE 'trike:%' AND expires < ?").bind(now).run()
  let rev=row?.rev??0
  if(row?.state!==state){
   const result=await (row?db.prepare('UPDATE rooms SET state=?,rev=rev+1,expires=? WHERE id=? AND rev=?').bind(state,end,id,row.rev):
    db.prepare('INSERT OR IGNORE INTO rooms(id,state,rev,expires) VALUES(?,?,0,?)').bind(id,state,end)).run()
   if(!result.meta.changes)continue
   if(row)rev++
  }
  const v=view(g,b,now)
  // Clear a stopped speaker's encrypted jitter buffer. Old slots also expire
  // independently, including after an interrupted connection.
  const current=v.players[v.self]?.voice
  if(previous&&(previous.id!==current?.id||previous.live&&!current?.live)){
   const prefix=id+':audio:'+previous.id+':'
   await db.prepare('DELETE FROM rooms WHERE id>=? AND id<?').bind(prefix,prefix+'z').run()
  }
  if(row&&row.state!==state&&previous){
   await db.prepare('DELETE FROM rooms WHERE id>=? AND id<? AND expires<=?').bind(id+':',id+';',now).run()
  }
  if(!g.start||b.op==='leave')return reply(v)
  const limit=courseFor(g.level??1,g.players.length).limit
  const prefix=id+'/'+g.round+'/',queries=[]
  for(const [kind,a,gap] of [['b',b.beats,160],['h',b.horns,850],['t',b.turns,440]] as const){
   if(!g.result&&b.round===g.round&&a?.length&&(kind==='t'?validTurns(a,now-g.start,g.players.length,v.self,limit):valid(a,now-g.start,gap,limit))){
    queries.push(db.prepare('INSERT INTO rooms(id,state,rev,expires) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET state=excluded.state,rev=excluded.rev WHERE rooms.rev<excluded.rev AND substr(excluded.state,1,length(rooms.state)-1)=substr(rooms.state,1,length(rooms.state)-1)').bind(prefix+kind+v.self,JSON.stringify(a),a.length,end))
   }
  }
  queries.push(db.prepare('SELECT id,state FROM rooms WHERE id>=? AND id<?').bind(prefix,prefix+'z'))
  const data=await db.batch<{id:string,state:string}>(queries)
  const players=v.players.map(p=>({...p,beats:[],horns:[],turns:[]}))
  for(const r of data[data.length-1].results)players[Number(r.id.slice(-1))][r.id.at(-2)==='b'?'beats':r.id.at(-2)==='t'?'turns':'horns']=JSON.parse(r.state)
  if(b.op==='score'&&b.round===g.round&&seal(g,players,now)){
   const saved=await db.prepare('UPDATE rooms SET state=?,rev=rev+1,expires=? WHERE id=? AND rev=?').bind(JSON.stringify(g),end,id,rev).run()
   if(!saved.meta.changes)continue
   return reply({...view(g,b,now),players})
  }
  return reply({...v,players})
 }
 return reply({retry:true})
}
