import * as T from '../three.module.min.js'
import {PI,R,C,mix,clamp,smooth} from './physics.js?v=7'
export const hues=[0xee3338,0xffae0d,0x0bb5b0,0x9255ec,0xeb4387,0x2864ea,0x70c536,0xf37225,0x274358,0x0da266]
const {sin,cos,sqrt}=Math,half=PI/2
const norm=a=>{let k=Math.hypot(...a)||1;return a.map(x=>x/k)},add=(a,b)=>a.map((x,i)=>x+b[i]),diff=(a,b)=>a.map((x,i)=>x-b[i]),lerp=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t))
function joint(a,b,pole,l1,l2){
 let v=diff(b,a),dir=norm(v),p=dir.reduce((m,x,i)=>m+x*pole[i],0)
 const side=norm(pole.map((v,i)=>v-p*dir[i])),d=Math.max(.001,Math.hypot(...v)),l=clamp((d*d+l1*l1-l2*l2)/(2*d),0,l1),bend=sqrt(Math.max(0,l1*l1-l*l))
 return a.map((v,i)=>v+l*dir[i]+bend*side[i])
}
export const stride=.438
function step(t){
 t-=Math.floor(t);let len=stride*.27
 if(t<.54)return [len-t*stride,0]
 const f=(t-.54)/.46
 return [mix(-len,len,smooth(f)),sin(f*PI)**2]
}
export function pose(s,t,i=0){
 let {u,d}=s,crawl=s.crawl??C,spin=Math.max(0,d-crawl)/R,r=(a,b)=>smooth((u-a)/(b-a)),up=r(0,.48),sit=r(.44,.91),slide=r(.25,.85),cycle=(d-crawl)/stride+.244,rad=2*PI*cycle
 const effort=clamp(s.v/.4),lean=mix(1.464,.082,up)+sit*(.08+.06*effort)
 const hip=[mix(.398+.012*sin(rad),.01*sin(spin)*effort,slide),mix(.216-.014*cos(rad*2)+.004*sin(t*3+i),.373,up)+.051*sin(PI*slide)-.009*sit+.005*sin(2*spin)*sit*effort,-.08*sin(PI*up)+slide*.01]
 const sh=add(hip,[.008*sin(rad)*(1-up),.211*cos(lean)+.003*sin(t*3+i),.211*sin(lean)])
 const head=add(sh,[0,mix(.128,.172,up),mix(.162,.034,up)])
 const limbs=[-1,1].map(side=>{
  const ph=side===1?0:.5,[h,lift]=step(cycle+ph),[k,bend]=step(cycle+ph+.5)
  const angle=spin+ph*2*PI,pedal=[side*.114,R+.064*cos(angle),.238+.064*sin(angle)]
  const shoulder=add(sh,[side*.099,0,.021*cos(rad)*side*(1-up)])
  const reach=r(.06,side===1?.72:.38)
  let hand=lerp([hip[0]+side*.116,.028+.071*lift,.245+h],[side===1?.147:mix(.135,-.147,r(.38,.82)),.514,.214],reach)
  hand[1]+=.08*sin(PI*reach)
  let distance=Math.hypot(...diff(hand,shoulder))
  if(distance>.27)hand=lerp(shoulder,hand,.27/distance)
  const elbow=joint(shoulder,hand,[side*.68,-.35,-1],.14,.131)
  const socket=add(hip,[side*.062,0,-.011*side*cos(rad)*(1-up)])
  const knee0=[hip[0]+side*.08,.05+.047*bend,k]
  const kneel=r(0,.36),over=r(side===-1?.28:.38,side===-1?.84:1)
  const plant=lerp([hip[0]+side*.093,.072+.06*bend,k-.163],[.398+side*.10,.055,side===1?0:.047],kneel)
  plant[1]+=.052*sin(PI*kneel)
  let ankle=lerp(plant,add(pedal,[0,.055,-.028]),over)
  ankle[1]+=sin(PI*over)*(side===-1?.31:.08)
  distance=Math.hypot(...diff(ankle,socket))
  if(distance>.365)ankle=lerp(socket,ankle,.365/distance)
  const knee=lerp(knee0,joint(socket,ankle,[side*.27,.24,1],.185,.181),r(.16,.343))
  return {shoulder,elbow,hand,socket,knee,ankle,pedal,side,reach,sole:mix(2.77,.025,kneel)+.065*sin(angle)*over}
 })
 return {limbs,spin,hip,sh,head,lean,tilt:mix(.22,-.053,up)+.034*cos(rad*2)*(1-up)}
}
export function group(parent,x=0,y=0,z=0){const obj=new T.Group();parent.add(obj);obj.position.set(x,y,z);return obj}
const boxG=new T.BoxGeometry(),ball=new T.SphereGeometry(.5,16,12),tiny=new T.SphereGeometry(.5,9,6),pole=new T.CylinderGeometry(.5,.5,1,12),hatG=new T.SphereGeometry(.5,24,12,0,PI*2,0,1.83),ringG=new T.TorusGeometry(.417,.083,9,32),rimG=new T.TorusGeometry(.47,.03,6,32),coneG=new T.CylinderGeometry(.01,.5,1,12)
let mats=new Map()
function make(g){return (p,c,x,y,z,w,h=w,b=w)=>{
 if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.6}))
 const o=new T.Mesh(g,mats.get(c));p.add(o);o.position.set(x,y,z);o.scale.set(w,h,b);return o
}}
export const egg=make(ball),dot=make(tiny),cyl=make(pole),box=make(boxG),cone=make(coneG)
const hat=make(hatG),tire=make(ringG),rim=make(rimG),upV=new T.Vector3(0,1,0),v=new T.Vector3(),w=new T.Vector3()
export function align(o,a,b){
 v.fromArray(a);w.fromArray(b);o.position.lerpVectors(v,w,.5);w.sub(v)
 o.scale.y=Math.max(.00001,w.length());o.quaternion.setFromUnitVectors(upV,w.normalize());return o
}
const bar=(p,c,a,b,r)=>align(cyl(p,c,0,0,0,r,1,r),a,b),set=(o,xyz)=>o.position.fromArray(xyz)
const ink=0x1d2c45,cream=0xfff6df,hair=0x281b24,steel=0xb2c5d1,gold=0xffc51e
function trike(p,color){
 const wheels=[],pedals=[]
 function wheel(x,z,r){
  const wheel=group(p,x,r,z);wheels.push(wheel)
  tire(wheel,ink,0,0,0,2*r).rotation.y=half;rim(wheel,cream,0,0,0,1.41*r).rotation.y=half
  cyl(wheel,color,0,0,0,.055,.08,.055).rotation.z=half
  for(let i=0;i<5;i++){let f=group(wheel);f.rotation.x=i*PI*.4;box(f,cream,0,.37*r,0,.024,.7*r,.011)}
 }
 wheel(0,.238,R)
 bar(p,steel,[-.202,.11,-.156],[.202,.11,-.156],.027)
 bar(p,color,[0,.11,-.156],[0,.166,.202],.054)
 bar(p,color,[0,.14,0],[0,.306,0],.036)
 bar(p,color,[0,.166,.202],[0,.41,.193],.043)
 bar(p,steel,[0,.41,.193],[0,.496,.207],.021)
 egg(p,ink,0,.292,0,.218,.067,.225)
 egg(p,color,0,.274,-.01,.216,.045,.236)
 egg(p,color,0,.384,-.125,.236,.222,.06)
 egg(p,cream,0,.393,-.152,.157,.11,.025)
 for(const side of [-1,1]){
  dot(p,ink,side*.031,.397,-.167,.014,.019,.009)
  egg(p,cream,side*.061,.432,-.154,.047,.045,.024)
 }
 egg(p,ink,0,.376,-.168,.024,.014,.009)
 box(p,color,0,.166,-.139,.367,.061,.098)
 for(let side of [-1,1]){
  wheel(.18*side,-.156,.11)
  dot(p,cream,.121*side,.184,-.191,.048,.029,.014)
  bar(p,steel,[side*.044,R,.238],[side*.044,.358,.195],.02)
  bar(p,color,[side*.044,.358,.195],[0,.371,.195],.024)
  bar(p,steel,[0,.496,.207],[side*.159,.514,.214],.017)
  bar(p,color,[side*.107,.514,.214],[side*.191,.514,.214],.036)
  dot(p,cream,side*.191,.514,.214,.036)
  bar(p,steel,[0,R,.238],[side*.072,R,.238],.023)
  let crank=cyl(p,steel,0,0,0,.014,1,.014),pedal=group(p)
  box(pedal,ink,0,0,0,.084,.024,.061)
  box(pedal,gold,side*.043,0,0,.003,.012,.043)
  pedals.push({crank,pedal})
 }
 const duck=group(p,.061,.526,.212)
 egg(duck,gold,0,.012,0,.056,.045,.059);egg(duck,gold,0,.042,.015,.05)
 egg(duck,0xff6213,0,.039,.041,.04,.014,.021)
 for(let s of [-1,1])dot(duck,hair,s*.014,.047,.033,.008)
 return (d,horn)=>{
  wheels[0].rotation.x=d.spin;wheels[1].rotation.x=wheels[2].rotation.x=d.spin*R/.11
  pedals.forEach(({crank,pedal},i)=>{let {pedal:a,side}=d.limbs[i],x=side*.072;set(pedal,a);align(crank,[x,R,.238],[x,a[1],a[2]])})
  duck.rotation.z=.15*sin(d.spin)+horn*.46;duck.scale.setScalar(1+horn*.65)
 }
}
function headParts(p,color,skin,style){
 const eyes=[]
 egg(p,skin,0,0,0,.33,.309,.301)
 egg(p,skin,0,-.044,.044,.326,.221,.251)
 egg(p,hair,0,.034,-.036,.333,.265,.257)
 for(let s of [-1,1]){
  egg(p,skin,s*.153,-.02,.008,.058,.073,.051)
  dot(p,0xe07a57,s*.166,-.026,.027,.029,.036,.012)
  const eye=group(p,s*.065,.001,.149);eye.rotation.y=.33*s;eyes.push(eye)
  egg(eye,0xfffcf9,0,0,0,.076,.079,.035);egg(eye,0x643420,0,.002,.013,.067,.073,.028)
  egg(eye,0x201825,-s*.001,.004,.019,.055,.063,.024)
  dot(eye,0xffffff,-.011,.017,.032,.018);dot(eye,cream,.011,-.009,.032,.009)
  egg(p,hair,s*.064,.049,.13,.052,.011,.016).rotation.z=-.2*s
  egg(p,skin,s*.097,-.049,.111,.106,.09,.08).rotation.y=s*.48
  egg(p,0xfa906f,s*.108,-.046,.15,.047,.025,.012).rotation.y=s*.64
  for(let j=0;j<2;j++)dot(p,0xffb488,s*(.098+.009*j),-.044,.159-.004*j,.005)
  // Soft animal ears, visible even from the chase camera.
  egg(p,color,s*.126,.182,-.027,.09,.09,.056)
  for(const back of [-1,1])egg(p,cream,s*.126,.184,-.027+back*.025,.055,.054,.016)
  if(!style)egg(p,hair,s*.114,.046,.114,.048,.062,.057)
  bar(p,ink,[.154*s,.052,.043],[.088*s,-.123,.083],.014)
  bar(p,ink,[.088*s,-.123,.083],[0,-.151,.066],.014)
  if(style){dot(p,color,s*.137,.014,-.079,.06);egg(p,hair,s*.162,.001,-.11,.078,.093,.087)}
 }
 egg(p,skin,0,-.034,.167,.039,.031,.03)
 egg(p,0x632431,0,-.081,.159,.082,.047,.019)
 egg(p,0xff8c85,0,-.091,.168,.054,.022,.012)
 for(let j=-2;j<3;j++)egg(p,hair,.034*j,.071+.008*cos(j*2),.138-.004*j*j,.057,.055,.048)
 for(const s of [-1,1])dot(p,0x632431,s*.031,-.071,.164,.015)
 egg(p,cream,0,-.069,.17,.024,.012,.005)
 if(style){
  const bow=group(p,.118,.164,-.141);bow.rotation.z=-.39
  for(const s of [-1,1])egg(bow,0xff5c9e,s*.038,0,0,.078,.08,.05).rotation.z=.23*s
  dot(bow,0xffde5a,0,0,-.014,.052)
 }else{
  for(let j=-2;j<=2;j++)egg(p,hair,.04*j,.027,-.144+.006*j*j,.071,.073,.052)
 }
 // A tiny duck crest on the back of each helmet.
 egg(p,gold,0,.105,-.207,.066,.064,.02)
 for(let s of [-1,1])dot(p,ink,s*.013,.107,-.217,.007)
 egg(p,0xff8022,0,.098,-.218,.023,.012,.009)
 hat(p,color,0,.082,-.011,.376,.288,.389)
 egg(p,color,0,.081,.104,.337,.034,.204)
 for(let s of [-1,1]){
  for(let j=0;j<=18;j++){
   const a=j*PI/18
   box(p,cream,s*.024,.082+.143*sin(a),-.011+.194*cos(a),.016,.005,.035).rotation.x=half-a
  }
  for(let a of [.9,1.99]){
   let vent=egg(p,ink,s*.089,.082+.128*sin(a),-.011+.171*cos(a),.028,.009,.069)
   vent.rotation.x=half-a;vent.rotation.z=-s*.44
  }
 }
 return t=>{for(let eye of eyes)eye.scale.y=(t%3.4)<.11?.11:1}
}
// Day-specific tops and overalls. The helmet and frame always keep the racer color.
const closet=[
 [0xfff5ca,0x2874d9,0xffc435],[0xffdf68,0x1ea69a,0xfff9e6],
 [0x92eddf,0x4746aa,0xffc947],[0xffbd77,0x315677,0x6df5e3],
 [0xa7dfff,0x8750cd,0xffed77],[0x7dd4bc,0xffaa38,0x203475],
 [0xf7efda,0x019aaf,0xffc32d],[0xfcdb67,0x358445,0xe8fbfa],
 [0xfbc382,0x6157c9,0x82f5e3],[0xfef3c3,0x263861,0xffca10]
]
export function racer(root,person,day=1){
 const shade=hues[person.color],skin=[0xbc7448,0xa65c39,0x935137,0xbf734b,0xa45c33,0xaf6948][person.color%6]
 const p=group(root),bike=group(p),body=group(p),chest=group(body),head=group(body),updateBike=trike(bike,shade)
 const blink=headParts(head,shade,skin,person.style)
 const [top,pants,buttons]=closet[day-1],romper=day%2===0
 head.scale.setScalar(1.055)
 if(romper){
  egg(chest,pants,0,.078,0,.26,.219,.224)
  for(let k=0;k<2;k++)egg(chest,buttons,0,.14+k*.035,0,.247-k*.02,.021,.192-k*.01)
 }
 // Embroidered patches on front and back.
 for(const front of [-1,1]){
  const badge=group(chest,0,.152,front*.101)
  if(day%3===0){
   for(let i=0;i<5;i++)dot(badge,buttons,.026*sin(i*2*PI/5),.026*cos(i*2*PI/5),0,.031,.031,.016)
   egg(badge,cream,0,0,front*.009,.033,.033,.012)
  }else if(day%3===1){
   egg(badge,buttons,0,0,0,.067,.057,.014)
   for(let s of [-1,1]){
    dot(badge,buttons,s*.023,.025,0,.024)
    dot(badge,ink,s*.013,.005,front*.008,.007)
   }
   dot(badge,ink,0,-.005,front*.01,.009)
  }else{
   for(let s of [-1,1])egg(badge,buttons,s*.012,0,0,.041,.064,.016).rotation.z=-s*.66
  }
 }
 egg(chest,top,0,.139,0,.232,.214,.186)
 egg(chest,pants,0,.058,.003,.249,.235,.224)
 egg(chest,pants,0,.14,.075,.176,.109,.047)
 egg(chest,skin,0,.221,0,.123,.139,.132)
 for(let s of [-1,1]){
  if(!romper)bar(chest,pants,[s*.063,.109,.078],[s*.062,.233,.043],.029)
  if(!romper)bar(chest,pants,[s*.062,.233,.043],[s*.061,.228,-.047],.029)
  if(!romper)bar(chest,pants,[s*.061,.228,-.047],[0,.11,-.093],.028)
  dot(chest,buttons,s*.066,.175,.084,.024)
 }
 let arms=[-1,1].map(side=>{
  const limb=(c,r)=>cyl(body,c,0,0,0,r,1,r)
  let thigh=limb(skin,.108),shorts=limb(pants,romper?.139:.132),knee=egg(body,skin,0,0,0,.11),shin=limb(skin,.086),sock=limb(cream,.092)
  let shoe=group(body)
  egg(shoe,cream,0,-.008,.024,.089,.07,.133)
  egg(shoe,ink,0,-.035,.024,.09,.018,.135)
  egg(shoe,shade,0,.003,.024,.092,.032,.039)
  let upper=limb(skin,.079),elbow=egg(body,skin,0,0,0,.08),fore=limb(skin,.07),sleeve=limb(top,.102),cap=egg(body,top,0,0,0,.108),hand=group(body)
  egg(hand,skin,0,0,0,.069,.053,.083)
  for(let j=-1;j<=2;j++)dot(hand,skin,j*.013-.006,.001,.035,.017,.038,.038)
  dot(hand,skin,-side*.03,.002,.016,.026,.03,.051)
  return l=>{
   let {knee:k,ankle:a,socket:v,shoulder:sh,hand:h,elbow:e}=l
   align(thigh,v,k);align(shorts,v,lerp(v,k,.63));set(knee,k);align(shin,k,a);align(sock,lerp(k,a,.7),a)
   set(shoe,a);shoe.rotation.x=l.sole
   align(upper,sh,e);set(elbow,e);align(fore,e,h);set(cap,sh);align(sleeve,sh,lerp(sh,e,romper?.72:.46))
   set(hand,h);hand.rotation.x=l.reach*.83
  }
 })
 return {p,bike,body,update(s,t,horn=0){
  let d=pose(s,t)
  set(chest,d.hip);chest.rotation.x=d.lean;set(head,d.head)
  head.rotation.set(d.tilt,.125*sin(t*2.6+person.color),.024*cos(4*t))
  blink(t+person.color*.64);arms.forEach((update,i)=>update(d.limbs[i]));updateBike(d,horn)
  return d
 }}
}
