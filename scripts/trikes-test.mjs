// Run with a recent Node version that supports TS type stripping.
import assert from 'node:assert/strict'
import {change,seal,view,valid,validTurns} from '../app/api/trikes/room.ts'
import {C,D,LIMIT,R,PI,ride,simulate,standings,qualified} from '../public/trikes/physics.js'
import {pose,racer} from '../public/trikes/model.js'
import {Group} from '../public/three.module.min.js'
const now=1000000,g={start:0,round:0,players:[]}
const args=i=>({key:'k'+i,op:i===0?'create':'join',name:'Nilu',color:0,style:i%2,round:0})
const players=Array.from({length:10},(_,i)=>args(i))
for(let b of players)assert.equal(change(g,b,now),undefined)
assert.equal(g.players.length,10)
assert.equal(new Set(g.players.map(p=>p.color)).size,10)
assert.equal(new Set(g.players.map(p=>p.name)).size,10)
assert.match(change(g,args(10),now),/10/)
change(g,{...args(2),op:'start'},now);assert.equal(g.start,0)
change(g,{...args(0),op:'start'},now);assert.equal(g.start,now+5200)
assert.equal(view(g,args(4),now).self,4)
for(const b of players)assert.equal(view(g,b,now).start,now+5200)
assert.equal(valid([200,300,400],500,160),false)
assert.equal(valid([100,401,720],500,160),true)
assert.equal(valid([300,1180],1200,850),true)
assert.equal(valid([300,970],1200,850),false)
assert.equal(valid([5500],200,850),false)
console.log('PASS • 10 distinct racers, cap, shared start, host check and horn limits')
const beatList=(lag=0,pace=400)=>Array.from({length:180},(_,i)=>i*pace+lag)
const a=beatList(),b=beatList(70),r=ride(a,LIMIT)
assert.ok(r.finish<30000);assert.equal(r.d,D)
assert.equal(ride([],LIMIT).d,0)
assert.equal(ride(a,1200).phase,0)
assert.equal(ride(a,r.m+120).phase,1)
assert.equal(ride(a,r.m+1900).phase,2)
const {courseFor,changeLane,steeringAt,levels}=await import('../public/trikes/circuit.js')
const clear={...courseFor(1,2),gates:[]}
const pair=[{beats:a},{beats:b}],samples=[]
for(let ms=6000;ms<25500;ms+=40){
 const [one,two]=simulate(pair,ms,clear)
 assert.equal(one.hit,two.hit)
 if(one.hit===ms){
  assert.equal(one.kind,two.kind)
  assert.ok(one.x*two.x<0)
  samples.push(one.kind)
  const middle=simulate(pair,ms+790,clear)[0]
  if(one.kind==='Bubble roll!')assert.ok(middle.lift>.9&&Math.abs(middle.roll)>2)
  else assert.ok(Math.abs(middle.x)>.5&&middle.lift===0)
  assert.equal(simulate(pair,ms+1650,clear)[0].hit,-1)
  ms+=1640
 }
}
assert.deepEqual(samples,['Bubble roll!','Side skid!'])
assert.equal(simulate([{beats:a},{beats:beatList(1500)}],26000,clear)[0].collisions,0)
const straight={...courseFor(1,3),gates:[],bends:[]}
const oneTurns=[],threeTurns=[]
changeLane(oneTurns,7200,1,straight.first,straight)
changeLane(threeTurns,7200,-1,straight.first+2,straight)
const three=[{beats:a,turns:oneTurns},{beats:[]},{beats:a,turns:threeTurns}]
const impact=simulate(three,7950,straight)
assert.equal(impact[0].buddy,2)
assert.equal(impact[0].kind,'Side skid!')
assert.ok(impact[0].v<ride(a,7950,straight).v)
assert.equal(impact[1].collisions,0)
const slowNetwork=[{beats:a,turns:oneTurns},{beats:[]},{beats:a,turns:[]}]
simulate(slowNetwork,7900,straight)
slowNetwork[2].turns=threeTurns
assert.deepEqual(simulate(slowNetwork,7950,straight),impact)
console.log('PASS • crawl, climb, pedal, clean pass, recovery and',samples.join(' '))
for(let i=0;i<180;i++){
 const d=C+i*2*PI*R/180
 const body=pose({d,u:1,v:2.3},1)
 for(const l of body.limbs){
  assert.ok(Math.abs(l.hand[2]-.214)<.002)
  assert.ok(Math.abs(l.ankle[2]+.028-l.pedal[2])<.003)
  assert.ok(Math.abs(l.ankle[1]-.055-l.pedal[1])<.003)
 }
}
let scene=new Group()
const models=g.players.map(p=>racer(scene,p))
const group=g.players.map((p,i)=>({...p,beats:beatList(i*50,308+i*14)}))
for(let ms=0;ms<30000;ms+=150){
 const frames=simulate(group,ms)
 models.forEach((m,i)=>m.update(frames[i],ms/1000,0))
 scene.updateMatrixWorld(true)
 scene.traverse(o=>{if(o.isMesh)assert.ok(o.matrixWorld.elements.every(Number.isFinite))})
}
console.log('PASS • hands, feet, crank alignment at 180 angles and ten animated 3D rigs')
for(let b of players)change(g,{...b,op:'sync'},now+27000)
change(g,{...args(0),op:'leave'},now+29000)
assert.equal(view(g,args(1),now+30000).host,1)
seal(g,group.map((p,i)=>({...p,gone:i===0})),g.start+34000)
const nextHost=view(g,args(1),now+40000).host
change(g,{...args(nextHost),round:1,op:'again'},now+46000)
assert.ok(!g.start&&g.players.length===9)
console.log('PASS • host transfer and rematch')

// The same finger can start before GO and stay down across the climb.
const {driveControl,canHonk}=await import('../public/trikes/controls.js')
const {M}=await import('../public/trikes/physics.js')
const holdRace=step=>{
 const strokes=[],events=[]
 const input=driveControl(strokes,(s,t)=>events.push([s.phase,t]))
 input.press('finger',-1100)
 input.update(-10)
 assert.equal(strokes.length,0)
 input.press('finger',-300)
 for(let t=0;t<31000;t+=step)input.update(t)
 const end=ride(strokes,31000),seated=Math.ceil(end.m+M)
 assert.ok(end.finish>0&&end.finish<30000)
 assert.deepEqual(events.map(([phase])=>phase).filter(x=>x===1),[])
 assert.ok(events.some(([phase])=>phase===0))
 assert.ok(events.some(([phase])=>phase===2))
 assert.equal(canHonk(ride(strokes,50),50),false)
 assert.equal(canHonk(ride(strokes,end.m+900),end.m+900),false)
 assert.equal(canHonk(ride(strokes,seated-1),seated-1),false)
 assert.equal(canHonk(ride(strokes,seated),seated),true)
 assert.equal(canHonk(ride(strokes,seated+500),seated-3),false)
 assert.equal(canHonk(end,end.finish),false)
 assert.ok(valid(strokes,31000,160))
 assert.equal(input.active,true)
 input.release('finger')
 assert.equal(input.active,false)
 return end.finish
}
const steady=holdRace(17)
for(const step of [8,34,65,171])assert.equal(holdRace(step),steady)
const single=[],button=driveControl(single,()=>{})
button.press(3,0)
button.release(3)
button.update(1600)
assert.deepEqual(single,[0])
button.press('space',1800);button.update(2201);button.cancel()
button.update(5200)
assert.deepEqual(single,[0,1800,2200])
const quick=[],tapper=driveControl(quick,()=>{})
for(let t=0;t<30000;t+=310)tapper.tap(t)
assert.ok(ride(quick,30000).finish<steady)
console.log('PASS • one control at five frame rates, tap boost, continuous climb, release, cancelled hold and mounted-only horn')

const firstRace=courseFor(1,5),moves=[],home=firstRace.first+1
assert.ok(changeLane(moves,6900,1,home,firstRace))
assert.equal(steeringAt(moves,6899,home).lane,home)
assert.equal(steeringAt(moves,7120,home).lane,home+.5)
assert.equal(steeringAt(moves,7340,home).lane,home+1)
assert.ok(!changeLane(moves,7300,1,home,firstRace))
assert.ok(validTurns(moves,7200,5,1))
assert.ok(!validTurns([6900*16+home+2],7200,5,1))
assert.ok(!validTurns([...moves,7000*16+home],7200,5,1))
assert.ok(!validTurns([1000*16+home+1],7200,5,1))
assert.ok(!changeLane([],7400,-1,0,firstRace))
assert.ok(!changeLane([],7400,1,firstRace.lanes-1,firstRace))
const stuck=ride(a,13300,firstRace,[],1),fast=ride(a,13300,firstRace,moves,1)
assert.equal(stuck.bumps,1);assert.equal(fast.bonus,1)
assert.ok(fast.d>stuck.d&&fast.bumps===0)
assert.ok(changeLane(moves,13600,-1,home,firstRace))
assert.equal(steeringAt(moves,14100,home).lane,home)
assert.ok(validTurns(moves,14100,5,1))
const escape=[],beforeMerge=ride(a,LIMIT,clear).cross[0]
changeLane(escape,6500,-1,clear.first,clear)
assert.equal(simulate([{beats:a,turns:escape},{beats:b}],beforeMerge+850,clear)[0].hit,-1)
console.log('PASS • steer both ways, enforce track edges and turn timing, skip a crash and collect the boost')
let previous=0,obstacles=0
for(let i=1;i<=levels.length;i++){
 const c=courseFor(i,5),beats=[],sample=ms=>ride(beats,ms,c,[],1),control=driveControl(beats,()=>{},sample)
 assert.ok(c.length>previous&&c.gates.length>obstacles&&c.crawl===3.6+.5*(i-1))
 previous=c.length;obstacles=c.gates.length
 for(const size of [2,5,10]){
  const test=courseFor(i,size)
  for(const gate of test.gates)assert.ok(!gate.blocked.includes(gate.boost)&&gate.boost>=0&&gate.boost<test.lanes)
 }
 control.press(1,-10)
 for(let ms=0;ms<LIMIT;ms+=33)control.update(ms)
 const result=sample(LIMIT)
 assert.ok(result.finish&&result.finish<LIMIT&&result.d===c.length)
 console.log('PASS •',c.name,c.length+'m,',c.gates.length,'gates • steady pace',result.finish/1000+'s')
}
const {personal,totals,dashboard}=await import('../public/trikes/cup.js')
const cup={players:[],round:0,start:0}
for(let i=0;i<5;i++)change(cup,args(i),now)
const log=[];let nextStamp=now
for(let i=0;i<=levels.length;i++){
 const stamp=nextStamp,stage=Math.max(i,1),packet=(n,op,round=i+1)=>({...args(n),op,round})
 const host=i<=1?0:1
 change(cup,packet(host,'start',i),stamp)
 assert.equal(cup.round,i+1)
 assert.match(change(cup,packet(host,'next'),stamp+25000),/results/)
 const c=courseFor(stage,cup.players.length),at=cup.start+c.limit
 nextStamp=at+3200
 const logs=cup.players.map(p=>({...p,beats:Array.from({length:405},(_,j)=>j*400+([9000,0,5000,2700,12500][p.color])),horns:[11000],turns:[]}))
 for(const p of logs)change(cup,{...p,op:'sync'},at-5000)
 assert.ok(seal(cup,logs,at))
 const rows=cup.result.rows
 assert.equal(rows.filter(qualified).length,3)
 if(i<=1){
  assert.equal(rows[0].rank,4)
  assert.ok(!qualified(rows[0])&&!qualified(rows[4]))
  assert.equal(view(cup,args(1),at).host,1)
  assert.match(change(cup,packet(0,'next'),at),/host/)
 }
 assert.match(change(cup,packet(2,'next'),at),/host/)
 if(i>0)log.push(personal(cup.result,1))
 if(i===10)assert.equal(view(cup,args(1),at).history.length,9)
 assert.equal(change(cup,packet(1,i===0?'again':'next'),at+100),undefined)
 assert.equal(cup.start,0)
 if(i===1)assert.match(change(cup,args(0),at+220),/top 3/)
 for(const n of [1,2,3]){
  const state=view(cup,args(n),at+200)
  assert.equal(state.players.length,i===0?5:3)
  assert.equal(state.level,i===0?stage:stage%levels.length+1)
 }
}
assert.equal(totals(log).races,10)
assert.equal(totals(log).attempts,11)
assert.equal(totals(log).horns,10)
assert.ok(!qualified({finish:0,rank:1}))
const report=dashboard({rows:log,mode:'Race friends'})
assert.ok(report.includes('Bentota Finale')&&report.includes('Galle Fort'))
assert.equal(report.match(/<details>/g).length,10)
assert.ok(!/NaN|undefined/.test(report))
console.log('PASS • 4th-place host transfer, replay, podium-only entry, all ten levels, saved race times and dashboard')
