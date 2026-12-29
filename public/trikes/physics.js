import {courseFor,steeringAt,changeLane,laneWidth,maxTime} from './circuit.js'
export const C=3.6,M=1750,D=48,R=.168,LIMIT=maxTime,PI=Math.PI
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b)),smooth=x=>(x=clamp(x),x*x*(3-2*x)),mix=(a,b,u)=>a+(b-a)*u
const basic=courseFor()
export const bends=basic.bends
function initial(c,i){
 return {d:0,t:0,v:0,peak:0,m:-1,finish:0,combo:0,best:0,last:-1000,beat:0,cross:[],gates:[],bonus:0,bumps:0,
  fxAt:-5000,effect:'',home:c.first+i,crawl:c.crawl,collisions:0,skids:0,rolls:0,crash:null}
}
// Travel up to the next action. Compute the exact time we reach a trike,
// cone, boost pad or finish even when the screen skips a frame.
function travel(r,end,c,turns){
 while(end>r.t&&!r.finish){
  const up=r.m>=0
  if(up&&r.t<r.m+M){r.t=Math.min(end,r.m+M);continue}
  const tau=up?1110:630,range=r.v*tau/1000,decay=Math.exp((r.t-end)/tau),step=range*(1-decay)
  const gate=c.gates[r.gates.length],boundary=up?gate?.d??c.length:c.crawl
  const reach=x=>r.t-tau*Math.log(Math.max(1e-12,1-(x-r.d)/range))
  while(r.cross.length<c.bends.length&&Math.min(r.d+step,boundary)>=c.bends[r.cross.length])r.cross.push(reach(c.bends[r.cross.length]))
  if(r.d+step<boundary){r.d+=step;r.v*=decay;r.t=end;break}
  const at=reach(boundary)
  r.v*=Math.exp((r.t-at)/tau);r.d=boundary;r.t=at
  if(!up){r.m=at;r.last=-1000;r.combo=0;r.v=0;continue}
  if(!gate){r.finish=Math.round(at);r.v=0;break}
  const slot=Math.round(steeringAt(turns,at,r.home).lane)
  r.gates.push(at)
  if(gate.blocked.includes(slot)){
   r.v*=.12;r.combo=0;r.last=-1000;r.bumps++;r.fxAt=at;r.effect='cone'
  }else if(slot===gate.boost){
   r.v+=1.72;r.bonus++;r.fxAt=at;r.effect='boost';r.peak=Math.max(r.v,r.peak)
  }
 }
}
function move(r,p,ms,c){
 while(!r.finish&&r.beat<p.beats.length&&p.beats[r.beat]<=ms){
  const beat=p.beats[r.beat++]
  travel(r,beat,c,p.turns)
  if(r.finish||r.m>=0&&beat<r.m+M)continue
  const gap=beat-r.last
  if(gap<160)continue
  r.combo=gap>=245&&gap<=440?r.combo+1:0
  r.best=Math.max(r.best,r.combo)
  const power=Math.min(6,r.combo),f=gap<245?.57:1+power*.045
  const recovery=r.crash&&beat-r.crash.at<r.crash.slow?.26:1
  r.v=r.m<0?Math.min(1.13+power*.037,r.v+.53*f):Math.min(2.24+power*.085+(r.effect==='boost'&&beat-r.fxAt<920?1.18:0),r.v+.72*f*recovery)
  r.peak=Math.max(r.peak,r.v);r.last=beat
 }
 travel(r,ms,c,p.turns)
}
const duration=1580,step=40
// Lanes converge at signed bends. A bike can also hit any other bike on a
// straight, during overtaking, or from behind, irrespective of roster order.
function position(r,p,ms,c){
 const move=steeringAt(p.turns,r.finish||ms,r.home)
 let j=r.cross.length
 if(j>0&&Math.abs(r.d-c.bends[j-1])<Math.abs(r.d-(c.bends[j]??Infinity)))j--
 const f=smooth(1-Math.abs(r.d-(c.bends[j]??Infinity))/2.55)
 const k=Math.round(move.lane),sign=(k-c.first+j)%2===0?1:-1
 const pinch=k+sign>=0&&k+sign<c.lanes?sign*.46*f*(1-Math.abs(move.steer)):0
 return {...move,x:-pinch,across:move.lane*laneWidth+pinch}
}
function contact(runs,players,ms,c){
 const here=runs.map((r,i)=>r.finish||r.m<0||ms<r.m+M||r.crash&&ms-r.crash.at<duration+900?null:position(r,players[i],ms,c))
 for(let i=0;i<runs.length;i++){
  const a=here[i],A=runs[i]
  if(!a)continue
  for(let j=i+1;j<runs.length;j++){
   const b=here[j],B=runs[j]
   if(!b||Math.abs(A.d-B.d)>.68||Math.max(A.v,B.v)<.35)continue
   const dx=b.across-a.across,dz=B.d-A.d
   if((dx/.56)**2+(dz/.68)**2>1)continue
   const same=A.crash?.buddy===j&&B.crash?.buddy===i
   if(same&&ms-A.crash.at<3900)continue
   const sign=Math.sign(dx)||Math.sign(a.steer-b.steer)||1
   // Glancing side contact skids. Square hits or a large closing speed roll.
   const roll=same?!A.crash.roll:Math.abs(A.v-B.v)>1.45||(Math.abs(a.steer)+Math.abs(b.steer)<.28&&Math.abs(dz)<.39)
   for(const id of [i,j]){
    const r=runs[id],o=id===i?j:i
    r.collisions++;r[roll?'rolls':'skids']++
    r.crash={at:ms,sign:id===i?sign:-sign,roll,buddy:o,from:here[id].x,slow:(roll?820:520)+(r.d<runs[o].d||r.d===runs[o].d&&id===j?230:0)}
    r.v*=roll?.24:.47;r.combo=0;r.last=-1000
   }
   here[i]=here[j]=null
   break
  }
 }
}
function poseAt(r,p,ms,c){
 const m=position(r,p,ms,c),fade=clamp(1-(ms-r.fxAt)/930),kick=r.effect==='cone'?Math.sin(PI*fade):0
 const s={...r,...m,combo:ms-r.last>720?0:r.combo,phase:r.m<0?0:ms<r.m+M?1:2,u:r.m<0?0:clamp((ms-r.m)/M),fade,
  turn:-.61*m.steer+.28*kick*Math.sin(PI*fade*3),roll:0,lift:0,bump:0,hit:-1}
 const e=r.crash
 if(e&&ms-e.at<duration){
  const q=(ms-e.at)/duration,pulse=Math.sin(q*PI),side=e.sign
  s.hit=e.at;s.buddy=e.buddy;s.bump=pulse;s.impact=q;s.kind=e.roll?'Bubble roll!':'Side skid!'
  const away=side*(e.roll?.50:.81)
  s.x=mix(mix(e.from,away,smooth(q/.35)),m.x,smooth((q-.43)/.57))
  s.x=clamp(s.x,(m.lane-c.lanes+1)*laneWidth-.31,m.lane*laneWidth+.31)
  s.turn+=-side*pulse*(e.roll?.52:1.24)*Math.sin(PI*q*2+.31)
  s.roll=e.roll?side*2*PI*smooth((q-.09)/.82):side*.32*Math.sin(q*PI*3)*pulse
  s.lift=e.roll?Math.min(1,pulse*1.38):0
 }
 return s
}
export function ride(beats,ms,c=basic,turns=[],index=0){
 const r=initial(c,index),p={beats,turns}
 ms=clamp(ms,0,c.limit);move(r,p,ms,c)
 return poseAt(r,p,ms,c)
}
// Stable 40 ms contact checks. Keep the most recent completed tick, replaying
// from the start only when a remote player's earlier input arrives.
const timelines=new WeakMap()
function invalidate(sim,players,ms,c){
 if(!sim||sim.t>ms||sim.id!==c||sim.runs.length!==players.length)return true
 return players.some(({beats,turns},i)=>{
  const [n,k]=sim.counts[i]
  return beats.length<n||(turns?.length||0)<k||beats[n]<=sim.t||Math.floor(turns?.[k]/16)<=sim.t
 })
}
export function simulate(players,ms,course){
 const c=course||courseFor(1,players.length)
 ms=clamp(ms,0,c.limit)
 let sim=timelines.get(players)
 if(invalidate(sim,players,ms,c)){
  sim={t:0,id:c,runs:players.map((_,i)=>initial(c,i))}
  timelines.set(players,sim)
 }
 while(sim.t+step<=ms){
  sim.t+=step
  for(let i=0;i<players.length;i++)move(sim.runs[i],players[i],sim.t,c)
  if(sim.t>4000)contact(sim.runs,players,sim.t,c)
 }
 sim.counts=players.map(p=>[p.beats.length,p.turns?.length||0])
 return sim.runs.map((base,i)=>{
  const r={...base,cross:base.cross.slice(),gates:base.gates.slice()}
  move(r,players[i],ms,c)
  return poseAt(r,players[i],ms,c)
 })
}
export const orderOf=runs=>runs.map((_,i)=>i).sort((a,b)=>(runs[a].finish||Infinity)-(runs[b].finish||Infinity)||runs[b].d-runs[a].d||a-b)
export const qualified=(record)=>!!record?.finish&&record.rank<=3
export function standings(players,ms,c,start){
 const runs=simulate(players,ms,c),order=orderOf(runs)
 return runs.map((s,i)=>{
  const p=players[i],end=s.finish||ms
  return {name:p.name,color:p.color,rank:order.indexOf(i)+1,finish:s.finish,end:s.finish?Math.round(start+s.finish):0,
   distance:Math.round(s.d*10)/10,peak:+(s.peak*3.6).toFixed(1),crawl:Math.max(0,Math.round(s.m)),streak:s.best,
   turns:p.turns?.filter(v=>Math.floor(v/16)<=end).length||0,horns:p.horns?.filter(v=>v<=end).length||0,
   crashes:s.collisions,skids:s.skids,rolls:s.rolls,cones:s.bumps,boosts:s.bonus}
 })
}
export function bots(level=1){
 return ['Kavi','Dinu','Nila','Amal'].map((name,i)=>{
  let beats=[],t=i===0&&level===1?1350:225+Math.random()*180
  const deadline=courseFor(level).limit;while(t<deadline){beats.push(Math.round(t));t+=[350,381,428,478][i]-Math.min(61,(level-1)*9)+(Math.random()-.5)*86+(Math.random()<.018?530:0)}
  return {name,beats,style:i%2,horns:[8500+i*3240,22900+i*2200],turns:[],bot:true}
 })
}
export function planBots(players,course){
 players.forEach((p,i)=>{
  if(!p.bot)return
  for(let k=0;k<course.gates.length;k++){
   const gate=course.gates[k],arrival=ride(p.beats,LIMIT,course,p.turns,i).gates[k]
   if(!arrival)break
   const home=course.first+i,slot=steeringAt(p.turns,arrival,home).target
   if(Math.random()>.36+.047*course.id)continue
   let dir=Math.sign(gate.boost-slot)
   if(!dir)continue
   if(gate.blocked.includes(slot+dir)&&slot-dir>=0&&slot-dir<course.lanes&&!gate.blocked.includes(slot-dir))dir*=-1
   if(gate.blocked.includes(slot)||slot+dir===gate.boost||course.id>2)changeLane(p.turns,arrival-1080,dir,home,course)
  }
 })
}
