// The same course geometry drives the two renderers, the bots and race scoring.
export const levels=[
 {name:'Galle Fort',length:48,art:'coast',road:'#d98962',edge:'#ffdb96',amp:1.4,period:36,interval:12,sky:0xfff0dd,sun:0xffefd5},
 {name:'Mirissa Sunset',length:64,art:'mirissa',road:'#cb7460',edge:'#f8b77c',amp:2.2,period:33,interval:10,sky:0xffc293,sun:0xffcd8c},
 {name:'Ella Express',length:82,art:'ella',road:'#8b948d',edge:'#a6d85a',amp:2.9,period:30,interval:9,sky:0xe8f9f7,sun:0xfdfae1},
 {name:'Sigiriya Sprint',length:102,art:'rock',road:'#bc774a',edge:'#9bd145',amp:3.4,period:30,interval:8,sky:0xffe8be,sun:0xffe2a6},
 {name:'Colombo Lights',length:124,art:'city',road:'#515571',edge:'#8874ae',amp:3.65,period:28,interval:7,sky:0x8989c6,sun:0xffcce6},
 {name:'Kandy Lake',length:140,art:'kandy',road:'#ba806e',edge:'#99bd68',amp:3.9,period:30,interval:6.9,sky:0xf7cbcc,sun:0xffd4b5},
 {name:'Jaffna Fort',length:156,art:'jaffna',road:'#d6966a',edge:'#f5c887',amp:4.1,period:31,interval:6.7,sky:0xbcf2ff,sun:0xfff5ce},
 {name:'Nuwara Eliya',length:172,art:'tea',road:'#80978e',edge:'#90cf41',amp:4.3,period:29,interval:6.5,sky:0xe1f6fa,sun:0xfff6da},
 {name:'Trinco Bay',length:188,art:'trinco',road:'#ad666a',edge:'#ffa86c',amp:4.45,period:29,interval:6.3,sky:0xffbead,sun:0xffcfad},
 {name:'Bentota Finale',length:205,art:'bentota',road:'#50507d',edge:'#825490',amp:4.6,period:29,interval:6.1,sky:0x67599f,sun:0xffcfe6}
]
export const maxTime=160000
export const laneWidth=1.32,turnTime=440
export function courseFor(level=1,count=5){
 const id=Math.max(1,Math.min(levels.length,Math.trunc(level)||1))
 const spec=levels[id-1],lanes=Math.max(5,count+2),first=Math.floor((lanes-count)/2)
 const crawl=+(3.6+(id-1)*.5).toFixed(1),limit=90000+Math.max(0,id-5)*14000
 const bends=id===1?[7.7,17.5,28.5,40]:[]
 if(id!==1)for(let d=crawl+4.3;d<spec.length-4;d+=spec.interval)bends.push(d)
 const gates=[]
 for(let d=id===1?13:crawl+4.3+spec.interval/2;d<spec.length-3;d+=spec.interval){
  const k=gates.length,n=Math.min(lanes-2,Math.ceil(lanes*[0,.14,.24,.35,.46,.55,.565,.575,.59,.6,.615][id]))
  const blocked=[],start=(first+1+k*(id%2+2))%lanes
  for(let j=0;j<n;j++){
   let pick=(start+j*2)%lanes
   while(blocked.includes(pick))pick=(pick+1)%lanes
   blocked.push(pick)
  }
  let boost=(start+(k%2?lanes-1:1))%lanes
  while(blocked.includes(boost))boost=(boost+1)%lanes
  gates.push({d,blocked,boost})
 }
 return {...spec,id,limit,crawl,first,lanes,bends,gates,width:laneWidth*lanes+.62}
}
export const laneX=(course,lane)=>((course.lanes-1)/2-lane)*laneWidth
export function roadX(c,d){
 const u=Math.max(0,d-c.crawl-1.6),a=u*2*Math.PI/c.period
 return c.amp*(Math.cos(a)-1+.23*(Math.cos(a*1.68)-1))
}
export function heading(c,d){return Math.atan((roadX(c,d+.06)-roadX(c,d-.06))/.12)}
// Input is an append-only timeline of packed [time, destination lane] events.
export function steeringAt(turns,ms,home){
 let l=0,r=turns?.length||0
 while(l<r){
  const k=(l+r)>>1
  if(Math.floor(turns[k]/16)<=ms)l=k+1
  else r=k
 }
 if(!l)return {lane:home,steer:0,target:home}
 const packed=turns[l-1],target=packed%16,start=l>1?turns[l-2]%16:home
 const t=Math.min(1,(ms-Math.floor(packed/16))/turnTime)
 return {lane:start+(target-start)*t*t*(3-2*t),steer:(target-start)*Math.sin(t*Math.PI),target}
}
export function changeLane(turns,ms,dir,home,c){
 ms=Math.round(ms)
 const prev=turns.at(-1),target=(prev==null?home:prev%16)+dir
 if((dir!==1&&dir!==-1)||target<0||target>=c.lanes||ms<0||ms>=c.limit||prev!=null&&ms-Math.floor(prev/16)<turnTime)return false
 turns.push(ms*16+target)
 return true
}
