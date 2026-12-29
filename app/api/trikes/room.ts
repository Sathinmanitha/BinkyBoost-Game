import {levels,courseFor,maxTime,turnTime} from '../../../public/trikes/circuit.js'
import {standings,qualified} from '../../../public/trikes/physics.js'
export type VoiceState={id:string,live:boolean,listen:boolean,pub?:string,via?:string[]}
type Rider={key:string,name:string,last:number,color:number,style:number,voice?:VoiceState}
type Board=ReturnType<typeof standings>
type Stage={level:number,attempt:number,rows:Board}
export type Lobby={players:Rider[], start:number, round:number, level?:number, attempt?:number, history?:Stage[], result?:Stage}
export type Input={key:string,room:string,op:string,name:string,color:number,style:number,round:number,beats:number[],horns:number[],turns?:number[],voice?:VoiceState|null}
// Only this short-lived public ID is used to address a peer. Never publish a player key.
export function currentVoice(p:Rider,now:number){
 return p.last&&now-p.last<25000?p.voice:undefined
}
function host(g:Lobby,now:number){
 if(!g.start)return 0
 const active=(p:Rider)=>!!p.last&&now-p.last<35000
 const next=g.players.findIndex((p,i)=>active(p)&&qualified(g.result?.rows[i]))
 return next<0?g.players.findIndex(active):next
}
export function change(g:Lobby,b:Input,now:number){
 const lobby=!g.start
 if(lobby)g.players=g.players.filter(p=>now-p.last<50000||p.key===b.key)
 let me=g.players.find(p=>p.key===b.key)
 if(!me){
  if((g.level??1)>1)return 'Only the top 3 from the last race can join this level.'
  if(!['create','join'].includes(b.op))return 'Join this room again.'
  if(!lobby)return 'Race in progress. Join when the host opens a rematch.'
  if(g.players.length>=10)return 'All 10 places are taken.'
  const raw=String(b.name||'').normalize().replace(/[^\p{L}\p{N}\p{M} _-]/gu,'').trim().slice(0,14)||'Racer'
  let name=raw,index=1
  while(g.players.some(p=>p.name===name))name=raw.slice(0,11)+' '+(++index)
  let color=Number.isInteger(b.color)&&b.color>=0&&b.color<10?b.color:0
  while(g.players.some(p=>p.color===color))color=(color+1)%10
  me={key:b.key,name,last:now,color,style:b.style===1?1:0}
  g.players.push(me)
 }
 if(b.op==='leave'){
  delete me.voice
  if(lobby)g.players.splice(g.players.indexOf(me),1)
  else me.last=0
  return
 }
 if(b.op==='create'||b.op==='join'){
  delete me.voice
  if(b.voice)me.voice={id:crypto.randomUUID(),live:false,listen:b.voice.listen===true}
 }else if(me.voice&&b.voice?.id===me.voice.id){
  me.voice.live=b.voice.live===true
  me.voice.listen=b.voice.listen===true
  const via=b.voice.via
  if(Array.isArray(via)&&via.length&&via.length<10)
   me.voice.via=g.players.flatMap(p=>p!==me&&p.voice&&via.includes(p.voice.id)?[p.voice.id]:[])
  else delete me.voice.via
 }
 if(me.voice&&!me.voice.pub&&b.voice&&(b.voice.id===me.voice.id||b.op==='join'||b.op==='create')&&
    typeof b.voice.pub==='string'&&/^[a-zA-Z0-9+/]{87}=$/.test(b.voice.pub))me.voice.pub=b.voice.pub
 if(now-me.last>10000)me.last=now
 if(b.op==='start'&&lobby&&g.players[0]===me&&b.round===g.round){
  if(g.players.length<2&&(g.level??1)===1)return 'Invite at least one friend to start.'
  g.start=now+5200;g.round++
  for(const r of g.players)r.last=now
 }
 if((b.op==='again'||b.op==='next')&&g.start&&b.round===g.round){
  if(!g.result)return 'Waiting for the final results.'
  if(g.players[host(g,now)]!==me)return 'Waiting for the host.'
  const level=g.level??1,advance=b.op==='next',reset=advance&&level===levels.length
  const rows=g.result.rows
  if(advance&&!qualified(rows[g.players.indexOf(me)]))return 'Finish in the top 3 to advance.'
  if(advance){
   g.history=reset?[]:[...(g.history??[]),g.result]
   g.level=reset?1:level+1
   g.attempt=1
  }else g.attempt=(g.attempt??1)+1
  g.players=g.players.filter((p,i)=>p.last>0&&now-p.last<35000&&(!advance||reset||qualified(rows[i])))
  g.start=0
  delete g.result
  for(const r of g.players)r.last=now
 }
}
// Only the server may seal a round. Replay the input logs using the exact same
// deterministic course, contact checks and clock as the game, never client ranks.
export function seal(g:Lobby,players:{name:string,color:number,gone:boolean,beats:number[],horns:number[],turns:number[]}[],now:number){
 if(!g.start||g.result||players.length!==g.players.length)return false
 const level=g.level??1,c=courseFor(level,players.length),elapsed=now-g.start
 if(elapsed<10000)return false
 const rows=standings(players,Math.min(c.limit,elapsed),c,g.start)
 if(elapsed<c.limit&&rows.some((r:{finish:number},i:number)=>!r.finish&&!players[i].gone))return false
 g.result={level,attempt:g.attempt??1,rows}
 return true
}
export function view(g:Lobby,b:Input,now:number){
 const self=g.players.findIndex(r=>r.key===b.key)
 return {now,level:g.level??1,round:g.round,start:g.start,self,host:host(g,now),result:g.result,
  history:g.result&&g.level===levels.length?g.history:undefined,
  players:g.players.map(p=>({name:p.name,color:p.color,style:p.style,gone:!p.last,voice:currentVoice(p,now)}))}
}
export function valid(a:number[],elapsed:number,gap:number,limit=maxTime){
 if(!Array.isArray(a)||a.length>1+limit/gap)return false
 let last=-2000
 for(const t of a){
  if(!Number.isInteger(t)||t<0||t-last<gap||t>Math.min(elapsed+750,limit))return false
  last=t
 }
 return true
}
export function validTurns(a:number[],elapsed:number,count:number,index:number,limit=maxTime){
 if(!Array.isArray(a)||a.length>1+limit/turnTime)return false
 const lanes=Math.max(5,count+2)
 let lane=Math.floor((lanes-count)/2)+index,previous=0
 for(const packed of a){
  if(!Number.isSafeInteger(packed)||packed<0)return false
  const time=Math.floor(packed/16),to=packed%16
  if(time<4000||time-previous<turnTime||time>Math.min(elapsed+750,limit)||to>=lanes||Math.abs(to-lane)!==1)return false
  previous=time;lane=to
 }
 return true
}
