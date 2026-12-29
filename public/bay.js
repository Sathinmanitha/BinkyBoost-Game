import * as T from './three.module.min.js'
const $=id=>document.getElementById(id), S=new T.Scene(), cam=new T.PerspectiveCamera(62,1,.06,160),R=new T.WebGLRenderer({antialias:true})
document.body.prepend(R.domElement)
function resize(){cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();R.setPixelRatio(Math.min(devicePixelRatio,1.65));R.setSize(innerWidth,innerHeight)}
resize();window.onresize=resize
S.background=new T.Color(0x8cdbff);S.fog=new T.FogExp2(0xa0e7ff,.014)
S.add(new T.HemisphereLight(0xfff9ed,0xffdbc4,1.8))
let sun=new T.DirectionalLight(0xfff4d4,2.15);sun.position.set(8,14,5);S.add(sun)
const block=new T.BoxGeometry(),ball=new T.SphereGeometry(.5,16,12),tube=new T.CylinderGeometry(.5,.5,1,16),mats={},walls=[],PI=Math.PI
function put(o,p,x,y,z){p.add(o);o.position.set(x,y,z);return o}
function group(p,x=0,y=0,z=0){return put(new T.Group(),p,x,y,z)}
function mesh(p,geo,c,x,y,z,w,h,l){let o=put(new T.Mesh(geo,mats[c]??=new T.MeshStandardMaterial({color:c,roughness:.82})),p,x,y,z);o.scale.set(w,h,l);return o}
function box(p,...a){return mesh(p,block,...a)}
function oval(p,...a){return mesh(p,ball,...a)}
function cyl(p,...a){return mesh(p,tube,...a)}
function label(p,t,x,y,z,w,color='#11384b'){
let c=document.createElement('canvas');c.width=512;c.height=116;let ctx=c.getContext('2d')
ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(0,0,512,116,36);ctx.fill();ctx.font='bold 65px sans-serif';ctx.textAlign='center';ctx.fillStyle='white';ctx.fillText(t,256,81,468)
let map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
let a=put(new T.Sprite(new T.SpriteMaterial({map})),p,x,y,z);a.scale.set(w,w*.227,1);return a}
const staticWorld=group(S),B=staticWorld
function wall(x,z,w,h){walls.push([x,z,w/2+.3,h/2+.3])}
const sea=box(B,0x11b9cb,0,-.62,0,200,1,200)
box(B,0xffdb94,0,-.51,0,44,1,52)
box(B,0x94c96c,-3,-.49,0,31,1,45)
box(B,0xd9a679,0,.016,0,6,.02,46)
box(B,0xd9a679,0,.018,-3,35,.02,5)
for(let i=0;i<27;i++){let x=Math.sin(i*42)*60,z=Math.cos(i*42)*60;oval(B,0x398b73,x,-3,z,26,10+i%8,18);oval(B,0xffffff,x,12+i%6,z,14,3,7)}
for(let i=0;i<80;i++)box(B,0x96f5ec,(i%2?1:-1)*(22+Math.random()*16),-.096,Math.random()*65-33,.15,.015,Math.random()*4+1)
function palm(x,z){
let p=group(B,x,0,z);wall(x,z,.35,.35)
for(let i=0;i<9;i++)cyl(p,i%2?0x985735:0xac7045,.007*i*i,i*.54+.26,0,.43-i*.018,.58,.43-i*.018)
for(let i=0;i<9;i++){let f=group(p,.54,4.9,0);f.rotation.y=i*2.4;f.rotation.x=(i%3)*.29-.19
oval(f,i%2?0x267b3a:0x49a73b,0,.17,1.2,1.03,.26,2.9);oval(f,0x328039,0,-.17,2.24,.68,.2,1.7).rotation.x=.63}
for(let i=0;i<3;i++)oval(p,0xe19423,.23+i*.31,4.43,.2,.45,.58,.45)
}
for(let i=-20;i<=20;i+=8){palm(18,i);palm(-18,i+1)}
;[[-4,4],[5,13],[8,-9],[-11,-17],[-3,19],[5,1],[-5,-11]].forEach(v=>palm(...v))
function house(x,z,col,text,angle=0){
let p=group(B,x,0,z);p.rotation.y=angle;wall(x,z,6,6)
box(p,col,0,1.65,0,6,3.3,6)
for(let i of [-1,1]){
box(p,0xb73929,0,3.98,i*1.72,7,.22,3.85).rotation.x=i*.38
box(p,0x214956,i*2,1.72,3.04,1.23,1.45,.1)
for(let j=-1;j<=1;j++)box(p,0xfffcda,i*2+j*.63,1.72,3.13,.08,1.53,.13)
}
box(p,0x794831,0,1.19,3.04,1.5,2.4,.1)
for(let j=-4;j<=4;j++)box(p,j%2?0xf95c38:0xffebbb,j*.72,2.78,3.6,.72,.13,1.26).rotation.x=.25
label(p,text,0,3.52,3.37,4.4,'#8d3521')
}
house(-9,-10,0xffce5a,'KOTTU •  කොත්තු')
house(-10,11,0x7bddd2,'LANKA TEA',PI/2)
house(9,6,0xff9672,'SHORT EATS',-PI/2)
house(9,-17,0xffe6ab,'GALLE  01')
house(-9,19,0xf6bd6b,'ROTI',PI)
let tower=group(B,-14,0,-20);wall(-14,-20,3,3)
mesh(tower,new T.CylinderGeometry(1.02,1.9,12,24),0xfff8df,0,6,0,1,1,1)
for(let h of [11,12,14])cyl(tower,0x263d49,0,h,0,3.1,.22,3.1)
cyl(tower,0xffce62,0,13,0,1.9,2,1.9)
mesh(tower,new T.ConeGeometry(1.6,1.3,18),0xcf3c24,0,14.7,0,1,1,1)
function tuk(x,z,c){
let p=group(B,x,0,z);wall(x,z,1.75,3)
box(p,c,0,.68,0,1.7,.52,2.8);box(p,0x1b343e,0,2.02,-.14,1.9,.24,2.8)
box(p,c,0,1.2,-1.32,1.68,1.4,.14);box(p,0x294454,0,1.13,-.86,1.54,.55,.32)
box(p,0x285670,0,1.5,1.04,1.6,.92,.12).rotation.x=-.24
for(let s of [-1,1]){box(p,c,.79*s,1.4,.95,.1,1.1,.1);cyl(p,0x1e2430,.84*s,.37,-.87,.72,.24,.72).rotation.z=PI/2;oval(p,0xffeaba,.55*s,.82,1.41,.29,.28,.12)}
cyl(p,0x172339,0,.34,1.32,.7,.3,.7).rotation.z=PI/2
}
tuk(-3.8,-4,0xe63029);tuk(6,16,0x0b995f)
for(let i of [-1,1]){let p=group(B,14,0,i*7);wall(14,i*7,.4,.4);cyl(p,0x89482c,0,1.4,0,.13,2.8,.13);mesh(p,new T.ConeGeometry(2.3,1,10),i>0?0xff5739:0xffce18,0,3,0,1,1,1)}
B.updateMatrixWorld(true)
let batches=new Map()
B.traverse(o=>{if(o.isMesh){let k=o.geometry.uuid+o.material.uuid;if(!batches.has(k))batches.set(k,[]);batches.get(k).push(o)}})
for(let ar of batches.values()){let inst=new T.InstancedMesh(ar[0].geometry,ar[0].material,ar.length);ar.forEach((o,i)=>{inst.setMatrixAt(i,o.matrixWorld);o.removeFromParent()});S.add(inst)}
const colors=[0xffbf1a,0x009f9c,0xfe6437,0xe03563,0x1471cd,0x9947de],names=['Kavi','Nethmi','Dilan','Tharu','Ravi','Nila']
function person(n,name,x,z){
let p=group(S,x,0,z),body=group(p),skin=[0xad613b,0x9f5532,0xbb7145,0xc57a4c,0x85442c,0xb96a40][n],top=colors[n],hair=0x20191f,legs=[],arms=[]
oval(p,0x927b55,0,.037,0,.93,.018,.58)
oval(body,top,0,1.04,0,.78,.94,.53)
let head=group(body,0,1.71,0)
oval(head,skin,0,0,0,.84,.89,.79)
oval(head,hair,0,.24,-.075,.92,.66,.79)
if(n%2)oval(head,hair,0,-.08,-.29,.91,1.15,.5)
if(n===1)oval(head,hair,0,.14,-.58,.55,.88,.53)
if(n===4)oval(head,hair,0,-.24,.13,.69,.48,.46)
for(let i=-2;i<=2;i++)oval(head,hair,i*.154,.325-.022*i*i,.19,.31,.29,.26)
for(let s of [-1,1]){
oval(head,skin,s*.4,-.04,0,.16,.23,.15)
if(n%2)oval(head,0xffda50,s*.415,-.15,.06,.08,.1,.08)
oval(head,0xfffcf0,s*.156,0,.353,.163,.19,.08)
oval(head,hair,s*.156,0,.39,.093,.14,.04)
oval(head,0xffffff,s*.156+.019,.038,.415,.035,.04,.025)
oval(head,hair,s*.156,.136,.345,.17,.048,.065)
if(n===2)mesh(head,new T.TorusGeometry(.128,.015,6,18),hair,s*.155,0,.408,1,1,1)
let l=group(body,s*.161,.77,0),a=group(body,s*.36,1.28,0)
legs.push(l);arms.push(a)
cyl(l,0x243859,0,-.29,0,.264,.64,.26)
oval(l,0xfffcdf,0,-.625,.056,.304,.205,.44)
oval(a,top,s*.045,-.11,0,.25,.38,.32)
cyl(a,skin,s*.052,-.36,0,.178,.41,.18)
oval(a,skin,s*.05,-.565,0,.215,.24,.22)
}
oval(head,skin,0,-.087,.399,.114,.102,.104)
oval(head,0x532531,0,-.205,.353,.217,.112,.055)
oval(head,0xffffff,0,-.18,.38,.165,.052,.025)
let tag=label(p,name,0,2.54,0,1.72)
function animate(t,w,d,j){
body.position.y=j+(d?.155*Math.abs(Math.sin(t*6)):w?.07*Math.abs(Math.sin(t*10)):.019*Math.sin(3*t))
body.rotation.z=d?.24*Math.sin(t*9):0;head.rotation.y=.12*Math.sin(t*2)
for(let i=0;i<2;i++){
let side=i?1:-1,v=side*(w?.74*Math.sin(t*11):0)
legs[i].rotation.x=j>.1?side*.51:v
arms[i].rotation.x=-v
arms[i].rotation.z=side*(d?2.26+.72*Math.sin(t*8):j>.1?1.7:.16)
}
tag.position.y=body.position.y+2.56
}
return {p,animate,tag}
}
let spots=[[-6,6],[9,-5],[-14,-14],[15,13],[1,-20]].map(([x,z],i)=>person(i+1,names[i+1],x,z))
let room=new URLSearchParams(location.search).get('bay'),key=crypto.randomUUID(),skin=0,me,mask=0,yaw=0,pitch=.29,joy=[0,0],keys={},lift=0,vy=0,walking=false,dance=false,remotes=new Map(),name,online=false,alertTimer
if(!/^[a-f0-9-]{36}$/.test(room||''))room=crypto.randomUUID();else $('go').textContent='Join friends'
function tell(t){clearTimeout(alertTimer);$('message').textContent=t;$('message').hidden=false;alertTimer=setTimeout(()=>$('message').hidden=true,2300)}
for(let i=0;i<6;i++){let im=document.createElement('img');im.src='/actor'+i+'.webp';im.alt=names[i];im.className=i?'':'on';im.onclick=()=>{skin=i;for(let e of $('cast').children)e.className=e===im?'on':''};$('cast').append(im)}
$('status').textContent='Choose your character • 1–10 players'
$('go').disabled=false
$('go').onclick=()=>{
name=$('nick').value.trim()||names[skin]
me=person(skin,'You',(Math.random()-.5)*2,11);me.p.rotation.y=PI;me.tag.visible=false
$('intro').hidden=true;$('hud').hidden=false
history.replaceState(null,'','?bay='+room);sync()
}
$('again').onclick=()=>location.assign('/village.html')
$('share').onclick=async()=>{
try{if(navigator.share)await navigator.share({title:'Galle Bay 3D',text:'Find me in Galle!',url:location.href})
else{await navigator.clipboard.writeText(location.href);tell('Room link copied!')}}catch(e){if(e.name!=='AbortError')prompt('Copy your room link',location.href)}
}
function found(bits){
let more=bits&~mask;mask|=bits
if(more)tell('අහු වුණා! Found '+names[1+Math.floor(Math.log2(more))])
$('score').textContent=spots.filter((s,i)=>mask&(1<<i)).length+'/5'
if(mask===31){$('guide').innerHTML='<b>Everyone found!</b> Keep exploring';$('again').hidden=false}
}
async function sync(){
let p=me.p
try{
let res=await fetch('/api/bay',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({room,key,name,skin,x:p.position.x,z:p.position.z,a:p.rotation.y,y:lift,w:walking,d:dance}),signal:AbortSignal.timeout(5500)})
if(!res.ok)throw Error()
let v=await res.json()
if(v.full){$('count').textContent='Room full';$('again').hidden=false;return}
if(!v.players)throw Error()
online=true;$('count').textContent=v.players.length+'/10 online';found(v.mask)
for(let q of v.players)if(q.id!==v.me){
if(!remotes.has(q.id))remotes.set(q.id,person(q.skin,q.name,q.x,q.z))
remotes.get(q.id).goal=q}
for(let [id,r] of remotes)if(!v.players.some(q=>q.id===id)){S.remove(r.p);remotes.delete(id)}
}catch{online=false;$('count').textContent='Retrying…'}
setTimeout(sync,document.hidden?6000:online?480+Math.random()*170:1800)
}
function jump(){if(lift===0){vy=5.9;dance=false}}
$('jump').onpointerdown=jump;$('dance').onclick=()=>dance=!dance
onkeydown=e=>{if(!me)return;keys[e.code]=1;if(e.code==='Space'){e.preventDefault();jump()}}
onkeyup=e=>keys[e.code]=0
onblur=()=>{keys={};joy=[0,0];$('stick').style.transform='none'}
let pad=$('pad'),jID,look,lastX,lastY
function movePad(e){if(jID!==e.pointerId)return
let r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,d=Math.max(35,Math.hypot(x,y));joy=[x/d,y/d];$('stick').style.transform='translate('+35*joy[0]+'px,'+35*joy[1]+'px)'}
pad.onpointerdown=e=>{jID=e.pointerId;pad.setPointerCapture(jID);movePad(e)}
pad.onpointermove=movePad;pad.onlostpointercapture=()=>{jID=null;joy=[0,0];$('stick').style.transform='none'}
let cv=R.domElement
cv.onpointerdown=e=>{lastX=e.clientX;lastY=e.clientY;look=e.pointerId;cv.setPointerCapture(look)}
cv.onpointermove=e=>{if(look===e.pointerId){yaw-=(e.clientX-lastX)*.007;pitch=Math.min(1.1,Math.max(.05,pitch+(e.clientY-lastY)*.006));lastX=e.clientX;lastY=e.clientY}}
cv.onlostpointercapture=()=>look=null
function clear(x,z){return !walls.some(([a,b,w,h])=>Math.abs(x-a)<w&&Math.abs(z-b)<h)}
let prev=performance.now()
function frame(ms){
let dt=Math.min(.05,(ms-prev)/1000),t=ms/1000;prev=ms
if(me){
let x=joy[0]+(keys.KeyD||keys.ArrowRight||0)-(keys.KeyA||keys.ArrowLeft||0),z=joy[1]+(keys.KeyS||keys.ArrowDown||0)-(keys.KeyW||keys.ArrowUp||0),l=Math.max(1,Math.hypot(x,z))
let pos=me.p.position,dx=(x*Math.cos(yaw)+z*Math.sin(yaw))/l,dz=(z*Math.cos(yaw)-x*Math.sin(yaw))/l
walking=Math.hypot(x,z)>.05
if(walking){
dance=false;me.p.rotation.y=Math.atan2(dx,dz)
let a=pos.x+dx*dt*6.3,b=pos.z+dz*dt*6.3
if(Math.abs(a)<21&&clear(a,pos.z))pos.x=a
if(Math.abs(b)<25&&clear(pos.x,b))pos.z=b
}
vy-=13*dt;lift=Math.max(0,lift+vy*dt);if(!lift)vy=0
me.animate(t,walking,dance,lift)
let dist=100,angle=0,target=''
spots.forEach((s,i)=>{
let u=s.p.position.x-pos.x,v=s.p.position.z-pos.z,d=Math.hypot(u,v)
s.p.rotation.y=Math.atan2(-u,-v)
if(!(mask&(1<<i))&&d<2.35)found(1<<i)
let got=!!(mask&(1<<i));s.animate(t+i,false,got,0);s.tag.visible=d<13
if(!got&&d<dist){dist=d;angle=Math.atan2(u,-v)+yaw;target=names[i+1]}
})
if(target)$('guide').innerHTML='<b id="arrow" style="transform:rotate('+angle.toFixed(2)+'rad)">↑</b>'+target+' · '+Math.ceil(dist)+' m'
for(let r of remotes.values()){let q=r.goal;r.p.position.lerp(new T.Vector3(q.x,0,q.z),1-Math.exp(-6*dt));r.p.rotation.y=q.a;r.animate(t,q.w,q.d,q.y)}
let d=cam.aspect<.85?6.6:5.25,sx=Math.sin(yaw)*Math.cos(pitch),sz=Math.cos(yaw)*Math.cos(pitch)
for(let j=.3;j<d;j+=.17)if(!clear(pos.x+sx*j,pos.z+sz*j)){d=Math.max(.2,j-.12);break}
cam.position.set(pos.x+sx*d,1.47+lift*.75+d*Math.sin(pitch),pos.z+sz*d)
me.p.visible=d>1.25;cam.lookAt(pos.x,1.25+lift*.75,pos.z)
}else{cam.position.set(Math.sin(t*.16)*15,8,Math.cos(t*.16)*15);cam.lookAt(0,1,0)}
R.render(S,cam);requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
