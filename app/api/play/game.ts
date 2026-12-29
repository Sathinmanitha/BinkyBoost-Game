type P={key:string,name:string,actor?:number,call?:number,spot:number,taps:number[],bot:boolean}
type G={players:P[],phase:string,end:number,round:number}
export function turn(g:G,d:any,now:number):any{
let ps=g.players,me=ps.find(p=>p.key===d.key)
const rand=()=>Math.floor(Math.random()*16)
if(!me){
if(!['create','join'].includes(d.op))return {error:'Join the room again.'}
if(g.phase!=='lobby'||ps.length>=10||ps.some(p=>p.bot))return {error:'Room full or in play. Ask the host for a new link.'}
let name=String(d.name||'').replace(/[^\p{L}\p{M}\p{N} _-]/gu,'').trim().slice(0,14)||'Bro '+(ps.length+1)
if(ps.some(p=>p.name===name))return {error:'Name taken. Pick another.'}
me={key:d.key,name,actor:Number.isInteger(d.actor)&&d.actor>=0&&d.actor<6?d.actor:0,spot:-1,taps:[],bot:false};ps.push(me)
if(d.op==='create'&&d.solo&&ps.length===1)for(let name of ['Kavi','Dinu','Amal','Ravi','Nila'])ps.push({key:'',name,spot:-1,taps:[],bot:true,actor:((me.actor||0)+ps.length)%6})
}
if(d.op==='leave'){ps.splice(ps.indexOf(me),1);if(ps.length<2)g.phase='lobby';return {leftRoom:true}}
const host=ps[0]===me,valid=Number.isInteger(d.tile)&&d.tile>=0&&d.tile<16
if(host&&((d.op==='start'&&g.phase==='lobby')||(d.op==='create'&&d.solo&&g.round===0))&&ps.length>1){
g.phase='hide';g.round++;g.end=now+15000
for(let p of ps){p.spot=p.bot?rand():-1;p.call=0;p.taps=[]}
}
if(g.phase==='hide'){
if(d.op==='hide'&&valid&&now<g.end&&me.spot<0)me.spot=d.tile
if(now>=g.end||ps.every(p=>p.spot>=0)){
for(let p of ps)if(p.spot<0)p.spot=rand()
g.phase='seek';g.end=now+30000
}}
const found=(p:P)=>ps.filter(q=>p!==q&&p.taps.includes(q.spot))
const done=(p:P)=>p.taps.length>=(p.call?14:12)||found(p).length===ps.length-1
if(g.phase==='seek'){
if(now<g.end&&d.op==="call"&&!me.call&&!done(me))me.call=now
if(now<g.end&&d.op==='tap'&&valid&&!done(me)&&!me.taps.includes(d.tile))me.taps.push(d.tile)
for(const p of ps)if(p.bot)while(!done(p)&&p.taps.length<Math.floor((30000+now-g.end)/2300)){
let choices=Array.from({length:16},(_,i)=>i).filter(i=>!p.taps.includes(i))
p.taps.push(choices[Math.floor(Math.random()*choices.length)])}
if(now>=g.end||ps.filter(p=>!p.bot).every(done))g.phase='results'
}
if(g.phase==='results'&&host&&d.op==='again'){g.phase='lobby';for(let p of ps){p.spot=-1;p.call=0;p.taps=[]}}
const hint=g.phase==="seek"&&me.taps.length>=3?ps.find(p=>p!==me&&!me.taps.includes(p.spot))?.spot:undefined;return {row:hint===undefined?-1:Math.floor(hint/4),phase:g.phase,round:g.round,host,solo:ps.some(p=>p.bot),left:Math.max(0,(g.end||0)-now),you:ps.indexOf(me),taps:me.taps,done:done(me),players:ps.map((p,i)=>({name:p.name,i,actor:p.actor??i%6,called:!!p.call,shout:p.call&&now-p.call<6000&&g.phase==="seek"?Math.floor(p.spot/4):-1,ready:p.spot>=0,score:found(p).length,spot:p===me||me.taps.includes(p.spot)||g.phase==='results'?p.spot:-1}))}
}
