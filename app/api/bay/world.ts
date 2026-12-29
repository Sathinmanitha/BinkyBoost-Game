type Member={secret:string,id:string,name:string,skin:number,x:number,z:number,y:number,a:number,w:boolean,d:boolean,last:number}
type Game={players:Member[],mask:number}
export function step(game:Game,b:any,now:number){
game.players=game.players.filter(p=>now-p.last<20000)
let me=game.players.find(p=>p.secret===b.key)
if(!me){
if(game.players.length>=10)return {full:true}
me={secret:b.key,id:crypto.randomUUID(),name:String(b.name||'').replace(/[^\p{L}\p{M}\p{N} _-]/gu,'').trim().slice(0,14)||'Guest',skin:Number.isInteger(b.skin)&&b.skin>=0&&b.skin<6?b.skin:0,x:0,z:0,y:0,a:0,w:false,d:false,last:now}
game.players.push(me)
}
const num=(v:number)=>Number.isFinite(v)?Math.max(-50,Math.min(50,v)):0
Object.assign(me,{x:num(b.x),z:num(b.z),a:num(b.a),y:num(b.y),w:!!b.w,d:!!b.d,last:now})
const spots=[[-6,6],[9,-5],[-14,-14],[15,13],[1,-20]]
spots.forEach(([x,z],i)=>{if(Math.hypot(x-me!.x,z-me!.z)<2.4)game.mask|=1<<i})
return {mask:game.mask,me:me.id,players:game.players.map(({secret,last,...p})=>p)}
}
