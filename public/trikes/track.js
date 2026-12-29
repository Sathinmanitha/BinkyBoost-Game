import {roadX,laneX,heading} from './circuit.js'
import * as T from '../three.module.min.js'
import {hues,racer,group,egg,dot,cyl,box,cone,align} from './model.js?v=7'
import {PI,clamp,smooth,mix} from './physics.js?v=7'

const {sin,cos,abs,exp,min,max}=Math
const navy=0x123053,white=0xfff5d9,red=0xe44130,lemon=0xffcb17

const lit=new T.MeshStandardMaterial({roughness:.67})
// Turn hundreds of separate joints, wheels and props into a few GPU draws.
function instances(root,scene){
 const map=new Map(),sets=[]
 root.traverse(o=>{
  if(!o.isMesh)return
  if(!map.has(o.geometry))map.set(o.geometry,[])
  map.get(o.geometry).push(o)
 })
 for(const [geo,items] of map){
  const group=new T.InstancedMesh(geo,lit,items.length)
  group.frustumCulled=false
  items.forEach((o,i)=>group.setColorAt(i,o.material.color))
  scene.add(group);sets.push({group,items})
 }
 return ()=>{
  root.updateMatrixWorld(true)
  for(const {group,items} of sets){
   items.forEach((m,i)=>group.setMatrixAt(i,m.matrixWorld))
   group.instanceMatrix.needsUpdate=true
  }
 }
}
function painted(width,height,paint){
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height
 paint(canvas.getContext('2d'),width,height)
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return tex
}
function plane(scene,w,h,x,y,z,map,rot=-PI*.5){
 const g=new T.PlaneGeometry(w,h),mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide})
 const m=new T.Mesh(g,mat);m.position.set(x,y,z);m.rotation.x=rot;scene.add(m)
 return m
}
function palm(obj,x,z,height){
 const p=group(obj,x,0,z),s=Math.sign(x),top=height
 const trunk=cyl(p,0xa36840,0,top/2,0,.195,top,.195)
 trunk.rotation.z=s*.089
 for(let i=1;i<9;i++)cyl(p,0x875537,-s*.089*top*i/9,top*i/9,0,.21,.055,.21).rotation.z=trunk.rotation.z
 const fronds=group(p,-s*top*.089,top)
 for(let i=0;i<9;i++){
  let a=i*PI*2/9,part=group(fronds)
  part.rotation.y=a;part.rotation.x=.26*sin(i*3.5)
  const tint=[0x28a958,0x63bc37,0x218347][i%3]
  dot(part,tint,0,.18,.62,.54,.15,1.38).rotation.x=-.32
  dot(part,tint,0,.13,1.34,.44,.105,.96).rotation.x=.54
  if(i%3===0)dot(part,0xe5911a,.12*sin(a),-.13,.13*cos(a),.26,.31,.25)
 }
}
function fans(obj,x,z,j){
 const m=group(obj,x,0,z),s=Math.sign(x);m.rotation.y=-s*1.55
 const color=hues[j%10],skin=[0xa86440,0xb7774d,0x865032][j%3],hair=0x342331
 for(let a of [-1,1]){
  cyl(m,navy,.108*a,.37,0,.16,.72,.16)
  dot(m,white,.108*a,.071,.042,.195,.15,.3)
  align(cyl(m,skin,0,0,0,.105,1,.105),[.19*a,1.13,0],[.39*a,1.39+sin(j)*.14,.13])
  dot(m,skin,.39*a,1.39+sin(j)*.14,.13,.137)
 }
 egg(m,color,0,.96,0,.52,.73,.333)
 if(j%2){cone(m,color,0,.61,0,.63,.82,.56);egg(m,hair,0,1.42,-.13,.45,.57,.34)}
 egg(m,skin,0,1.508,0,.395,.439,.389)
 egg(m,hair,0,1.62,-.04,.414,.279,.395)
 for(let a of [-1,1])dot(m,hair,.08*a,1.503,.18,.038,.055,.035)
 dot(m,white,0,1.42,.17,.12,.043,.031)
}
function backdrop(scene,c){
 const root=new T.Group(),width=c.width,wall=width*.5,length=c.length+24
 let seed=562
 const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 const road=painted(1024,2048,(g,w,h)=>{
  g.fillStyle=c.road;g.fillRect(0,0,w,h)
  for(let j=0;j<18000;j++){g.fillStyle=j%2?'#ffe6bf35':'#802d1e1c';g.fillRect(rand()*w,rand()*h,rand()*2+1,rand()*2+1)}
  for(let i=0;i<=c.lanes;i++){
   const x=w*(.5+laneX(c,i-.5)/width)
   g.fillStyle='#ffedcf';if(i===0||i===c.lanes)g.fillRect(x-2,0,4,h)
   else for(let k=0;k<8;k++)g.fillRect(x-2,k*h/8,4,h*.076)
  }
 })
 road.wrapT=T.RepeatWrapping;road.repeat.y=length/12
 function ribbon(w,height,mat){
  const geo=new T.PlaneGeometry(w,length,1,length*4)
  geo.rotateX(-PI*.5);geo.translate(0,height,c.length/2)
  const pos=geo.attributes.position
  for(let j=0;j<pos.count;j++)pos.setX(j,pos.getX(j)+roadX(c,pos.getZ(j)))
  scene.add(new T.Mesh(geo,mat))
 }
 ribbon(width,0,new T.MeshBasicMaterial({map:road}))
 ribbon(width+6,-.023,new T.MeshBasicMaterial({color:c.edge}))
 box(root,[3,4,6,8].includes(c.id)?0x5a9f4f:c.id===5||c.id===10?0x323960:0x19bec3,0,-.28,c.length/2,width+96,.32,length)
 const line=(z,x)=>roadX(c,z)+x
 for(const z of c.bends)for(const sign of [-1,1]){
  for(let i=0;i<3;i++)for(let a of [-1,1]){
   const d=z-.39*i
   box(root,lemon,line(d,sign*(wall-.36)+a*.114),.009,d,.07,.013,.34).rotation.y=heading(c,d)-a*.81
  }
 }
 for(const g of c.gates){
  const d=g.d
  for(const slot of g.blocked){
   const x=line(d,laneX(c,slot)),p=group(root,x,0,d)
   box(p,0x803023,0,.025,0,.46,.046,.46)
   cone(p,0xf95311,0,.31,0,.38,.57,.38)
   cyl(p,white,0,.22,0,.272,.06,.272);cyl(p,white,0,.39,0,.16,.056,.16)
  }
  const pad=group(root,line(d,laneX(c,g.boost)),0,d)
  pad.rotation.y=heading(c,d)
  box(pad,0xffac00,0,.014,0,1.0,.024,1.30)
  box(pad,0xffee38,0,.031,0,.93,.018,1.22)
  for(const side of [-1,1])for(let z of [-.32,.08,.45])box(pad,navy,side*.151,.046,z,.099,.015,.39).rotation.y=-side*.98
 }
 for(let s of [-1,1]){
  for(let j=-7;j<c.length+9;j++){
   const tangent=heading(c,j),x=line(j,s*wall)
   box(root,j%2?white:red,x,.1,j,.22,.23,1.025/cos(tangent)).rotation.y=tangent
   if(j%3===0)cyl(root,white,x+s*.42,.342,j,.07,.68,.07)
   box(root,white,x+s*.42,.64,j,.09,.088,1.03/cos(tangent)).rotation.y=tangent
  }
  for(let j=0;j<(c.length+12)/6;j++){
   const z=-4+j*6+s*1.25
   if(c.id===5||c.id===10){
    const x=line(z,s*(wall+1.6))
    cyl(root,navy,x,1.73,z,.13,3.46,.13)
    egg(root,j%2?0x36fff4:0xff78e4,x,3.51,z,.52)
   }else palm(root,line(z,s*(wall+1.72)),z,3.5+rand()*1.7)
   if(j%3===0||j===9)for(let l=0;l<3;l++){
    const zz=z+.99+l*.82
    fans(root,line(zz,s*(wall+1.06)),zz,j+l+(s>0?4:0))
   }
   if(s>0&&j%3===1){
    const stand=group(root,line(z+2.9,s*(wall+2.7)),0,z+2.9)
    stand.rotation.y=heading(c,z+2.9)
    box(stand,0xffdf9b,0,.56,0,1.55,1.12,3.65)
    for(let a=0;a<8;a++)box(stand,a%2?white:hues[j%10],-.2,2.17,(a-3.5)*.48,2.32,.105,.48).rotation.z=.124
    for(let k of [-1,1])cyl(stand,0x885535,-.25,1.58,k*1.7,.079,1.17,.079)
   }
  }
 }
 for(let z of [-.76,c.length]){
  const squares=Math.round(width/.23)
  for(let i=0;i<squares;i++)for(let j=0;j<3;j++){
   const d=z+.21*j
   box(root,(i+j)%2?navy:white,line(d,(i+.5)*width/squares-wall),.012,d,width/squares+.002,.012,.21)
  }
 }
 for(let z of [-2,...c.bends.filter(z=>z<c.length-6),c.length+.2]){
  const x=roadX(c,z)
  for(let sign of [-1,1])cyl(root,navy,x+sign*wall,1.72,z,.082,3.44,.082)
  box(root,navy,x,3.43,z,width,.03,.026)
  if(z>c.length){
   const map=painted(1024,128,(g,w,h)=>{
    g.fillStyle='#0b294b';g.fillRect(0,0,w,h)
    g.fillStyle='#ffdf22';g.font='94px Lilita, sans-serif';g.textAlign='center';g.fillText('FINISH',512,99)
    for(let x=0;x<32;x++)for(let y=0;y<4;y++)if((x+y)%2&&(x<9||x>=23)){g.fillStyle='white';g.fillRect(x*32,y*32,32,32)}
   })
   const arch=plane(scene,width,.82,x,3.04,z,map,0);arch.rotation.y=PI
  }else{
   for(let i=0;i<width/.48;i++)cone(root,hues[i%6],x-wall+.25+i*.48,3.21,z,.37,.46,.07).rotation.z=PI
  }
 }
 if(c.id===1){
  const light=group(root,-wall-8,0,36)
  cyl(light,white,0,3,0,1.88,6,1.88);cyl(light,navy,0,6.03,0,2.32,.18,2.32)
  cyl(light,0xffd73c,0,6.6,0,1.24,1.1,1.24);cone(light,white,0,7.55,0,1.91,.96,1.91)
  for(let j=0;j<7;j++)box(light,navy,.66*sin(j*.897),6.64,.66*cos(j*.897),.081,1.1,.081)
 }
 instances(root,scene)()
}
const vec=new T.Vector3()
export function makeWorld(canvas,context){
 const renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:true})
 const camera=new T.PerspectiveCamera(49,1,.045,95)
 let background,course
 const shadow=painted(96,96,(g,w,h)=>{
  const grd=g.createRadialGradient(48,48,0,48,48,48);grd.addColorStop(0,'#36142ac9');grd.addColorStop(.54,'#4f1c2971');grd.addColorStop(1,'#42181600')
  g.fillStyle=grd;g.fillRect(0,0,w,h)
 })
 const sphere=new T.SphereGeometry(.488,28,18),glaze=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:'varying vec3 n;void main(){n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 n;void main(){float f=1.-abs(n.z);float g=pow(max(0.,dot(n,normalize(vec3(-.46,.58,.67)))),78.); gl_FragColor=vec4(mix(vec3(.35,.9,1.),vec3(1.),g+.45*f), .13+.83*f*f+.8*g);}'
 })
 let scene,actors,update,me,n,W=1,H=1,az=1.07,chosen=-1,sign=-1
 function setup(people,i,c){
  course=c;background?.dispose();background=new T.TextureLoader().load('/trikes/'+course.art+'.webp');background.colorSpace=T.SRGBColorSpace
  if(scene)scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();else if(o.isMesh&&o.geometry!==sphere){o.geometry.dispose();if(o.material.map!==shadow)o.material.map?.dispose();o.material.dispose()}})
  scene=new T.Scene();scene.background=background;scene.fog=new T.FogExp2(course.sky,.037)
  scene.add(new T.HemisphereLight(0xfffaff,0xffccaf,1.77))
  let sun=new T.DirectionalLight(course.sun,2.18);sun.position.set(-4,7,3);scene.add(sun)
  let rim=new T.DirectionalLight(0xc3eaff,1.25);rim.position.set(3,2,-4);scene.add(rim)
  me=i;n=people.length;sign=me<n/2?-1:1;az=1.07;chosen=-1
  backdrop(scene,course)
  const root=new T.Group()
  actors=people.map(p=>{
   const obj=racer(root,p,course.id)
   obj.shadow=plane(scene,.78,1.03,0,.029,0,shadow)
   obj.extra=plane(scene,.63,.94,0,.028,0,shadow)
   obj.bubble=new T.Mesh(sphere,glaze);scene.add(obj.bubble)
   return obj
  })
  update=instances(root,scene)
 }
 function resize(w,h,dpr){
  W=w;H=h
  renderer.setPixelRatio(min(1.65,dpr,Math.sqrt(2350000/(w*h))));renderer.setSize(w,h,false)
  camera.aspect=w/h;camera.fov=w<h?61:49;camera.updateProjectionMatrix()
  const r=w/h
  background.repeat.set(min(1,r/2.16),min(.9,2.16/r*.9))
 }
 function draw(runs,t,dt,horns,view,shake){
  const s=runs[me]
  const chase=smooth((s.u-.7)/.3)
  // Look along the track from the first frame. Swing around the side for
  // the climb, then slot back into the chase position as the pedals engage.
  const sweep=smooth((s.u-.05)/.39)*(1-smooth((s.u-.61)/.39))
  let target=[PI-.14*(1-chase)-1.15*sweep,2.965,.295,1.36][view]
  if(chosen<0)az=target
  chosen=view;az=mix(az,target,1-exp(-dt*5))
  const locs=actors.map((o,i)=>{
   const r=runs[i],x=laneX(course,r.lane)+roadX(course,r.d)+r.x
   o.p.position.set(x,0,r.d);o.p.rotation.y=r.turn+heading(course,r.d);o.body.rotation.z=.13*r.steer
   o.bike.position.set(.245*sin(r.roll),.248*(1-cos(r.roll))+.145*r.lift+.069*r.bump,max(0,course.crawl-r.d));o.bike.rotation.z=r.roll
   o.body.position.y=r.lift*.72+r.bump*.069+(r.effect==='cone'?.047*sin(PI*r.fade):0)
   let d=o.update(r,t,horns[i])
   o.bubble.visible=r.lift>.04
   o.bubble.position.set(x,.604+o.body.position.y,r.d+.086)
   o.bubble.scale.setScalar(min(1,r.lift*3.6))
   o.extra.visible=r.u<.72;o.extra.position.set(x+d.hip[0],.028,r.d+.034)
   o.shadow.position.set(x,.026,max(course.crawl,r.d)+.051)
   o.shadow.rotation.y=o.p.rotation.y;o.shadow.material.opacity=1-.63*r.lift
   return {x:x+d.hip[0],z:r.d+.085+.178*(1-r.u),head:d.head[1]+.26+o.body.position.y}
  })
  update()
  const aim=locs[me],zoom=W<H?.38:0,radius=(view===0?2.45-.5*sweep:1.50+s.u*.42)+chase*(view===0?.59:1.12)+zoom+s.bump*.68
  const angle=heading(course,s.d)*chase
  const x=aim.x+.36*s.steer,y=.302+.177*s.u+.318*s.lift+.066*chase,z=aim.z-.035
  const lift=(view===0?1.55-.48*sweep:.58+.34*s.u)+(view===0?.37:1.0)*chase+.4*s.lift
  camera.position.set(x+sin(sign*az+angle)*radius+.032*shake*sin(78*t),lift+.018*sin(t*4)+.027*shake*cos(55*t),z+cos(sign*az+angle)*radius)
  camera.lookAt(x,y,z+.61*chase+(view===0?1.18*(1-s.u):0))
  background.offset.x=(1-background.repeat.x)*(.50+sign*.19*cos(az)+.23*angle)
  background.offset.y=(1-background.repeat.y)*.6
  renderer.render(scene,camera)
  const tags=[]
  if(s.phase===0&&s.d<course.crawl-.85&&(view===0||view===1)){
   vec.set(laneX(course,s.lane),.69,course.crawl).project(camera)
   if(vec.z<1&&Math.abs(vec.x)<.94)tags.push({i:me,x:W*(1+vec.x)/2,y:H*(1-vec.y)/2,parked:true})
  }
  for(let i=0;i<n;i++){
   let o=locs[i]
   vec.set(o.x,0,o.z).project(camera)
   if(vec.z>1||vec.z<0||abs(vec.x)>1.1)continue
   const ground=H*(1-vec.y)/2
   vec.set(o.x,o.head,o.z).project(camera)
   let px=W*(1+vec.x)/2,py=H*(1-vec.y)/2
   tags.push({i,x:px,y:py,ground,k:clamp((ground-py)/o.head,4,H)})
  }
  return tags
 }
 return {setup,resize,draw}
}
