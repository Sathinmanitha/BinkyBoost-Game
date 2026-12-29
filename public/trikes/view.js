import {laneWidth,roadX,heading} from './circuit.js'
import {PI,R,clamp,mix,smooth} from './physics.js?v=7'
export const colors=['#ee3338','#ffae0d','#0bb5b0','#9255ec','#eb4387','#2864ea','#70c536','#f37225','#274358','#0da266']
export const colorNames=['Cherry','Mango','Turquoise','Grape','Rose','Ocean','Lime','Tangerine','Navy','Palm']
const frac=x=>x-Math.floor(x),{sin,cos,min,max,floor}=Math
const image=file=>{const i=new Image();i.src='/trikes/'+file+'.webp';return i}
const coasts={coast:image('coast')}
let sheets=[],rearSheets=[],day=0
export function wardrobe(n=1){
 if(day!==n){
  day=n
  const pair=view=>[0,1].map(i=>image('outfits/'+day+'-'+view+i))
  sheets=pair('racer');rearSheets=pair('rear');cache.clear()
 }
 return Promise.allSettled([...sheets,...rearSheets].map(i=>i.decode()))
}
let coast=coasts.coast,course
const cache=new Map(),ink='#0b294b'
export function sprite(p,frame,large=false,rear=false){
 const id=(rear?20000:0)+(large?10000:0)+p.style*1000+p.color*100+frame
 if(cache.has(id))return cache.get(id)
 let img=(rear?rearSheets:sheets)[p.style]

 if(!img.naturalWidth)return null
 const w=large?320:160,c=document.createElement('canvas');c.width=c.height=w
 const g=c.getContext('2d',{willReadFrequently:true})
 g.drawImage(img,256*(frame%8),256*floor(frame/8),256,256,0,0,w,w)
 if(p.color!==0){
  const b=g.getImageData(0,0,w,w),data=b.data,hue=parseInt(colors[p.color].slice(1),16),rgb=[hue>>16,(hue>>8)&255,hue&255]
  for(let i=0;i<data.length;i+=4){
   const r=data[i],a=data[i+1],z=data[i+2]
   if(data[i+3]<10||r-a<24||a-z>=22||r<45)continue
   const amt=clamp((r-a-24)/46)*clamp((22-a+z)/18),light=(r-a)/177,gloss=max(0,a-light*42)
   for(let j=0;j<3;j++)data[i+j]=mix(data[i+j],rgb[j]*light+gloss,amt)
  }
  g.putImageData(b,0,0)
 }
 if(cache.size>165)cache.delete(cache.keys().next().value)
 cache.set(id,c);return c
}
export async function portrait(canvas,p){
 try{await sheets[p.style].decode()}catch{}
 const g=canvas.getContext('2d'),c=sprite(p,40,true)
 if(!c)return
 g.clearRect(0,0,212,188);g.drawImage(c,-2,-8,208,208)
}
let gl=null,view=0,people=[],me=0,canvas,fx,ctx,W,H,dpr,t0=0,shake=0,ready=false
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
export async function prepare(){
 canvas=document.getElementById('world');fx=document.getElementById('fx');ctx=fx.getContext('2d')
 try{
  const context=canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'high-performance'})
  if(context){
   gl=(await import('./track.js?v=7')).makeWorld(canvas,context)
   canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();useSide()})
  }
 }catch(e){console.warn(e);useSide()}
 ready=true
}
function useSide(){gl=null;canvas.hidden=true;view=0}
export function reset(p,i,c){
 if(day!==c.id)wardrobe(c.id)
 course=c;coast=coasts[c.art]??=image(c.art)
 me=i;people=p;view=0;t0=0;W=0
 if(gl)try{gl.setup(p,i,c)}catch(e){console.warn(e);useSide()}
}
export function camera(){
 view=(view+1)%(gl?4:3)
 return (gl?['Race camera','Chase camera','Front camera','Side camera']:['Track view','Close view','Wide view'])[view]
}
export function pulse(){shake=reduced?0:1}
function oval(x,y,r,b,color){
 ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,r,b,0,0,PI*2);ctx.fill()
}
function polygon(points,c){
 ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(...points[0])
 for(let i=1;i<points.length;i++)ctx.lineTo(...points[i])
 ctx.closePath();ctx.fill()
}
function shadow(x,y,w){
 ctx.save();ctx.translate(x,y);ctx.scale(w,w*.234)
 let grad=ctx.createRadialGradient(0,0,0,0,0,1);grad.addColorStop(0,'#4e1c2199');grad.addColorStop(.55,'#4e1c214d');grad.addColorStop(1,'#60222000')
 oval(0,0,1,1,grad);ctx.restore()
}
function bubble(x,y,r){
 const grad=ctx.createRadialGradient(x-.18*r,y-.1*r,r*.14,x,y,r)
 grad.addColorStop(0,'#e7fcff06');grad.addColorStop(.67,'#53d9f82b');grad.addColorStop(.91,'#a4f9ff8c');grad.addColorStop(1,'#e5ffffeb')
 oval(x,y,r,r,grad)
 ctx.strokeStyle='#faffff';ctx.lineWidth=2;ctx.stroke()
 ctx.lineWidth=max(2,r*.069);ctx.beginPath();ctx.arc(x,y,r*.86,3.64,4.32);ctx.stroke()
 oval(x+r*.53,y+r*.54,r*.1,r*.061,'#fff9')
}
// Perspective chase camera for devices without WebGL. The exact same course
// coordinates and replay data are used in the mesh renderer and this camera.
function chase(runs,t,zoom){
 const c=course,meRun=runs[me],mid=(c.lanes-1)/2,d=meRun.d
 const horizon=.265*H,depth=4.25/zoom,size=min(.275*H,.345*W)*zoom*(1-meRun.lift*.1)
 const early=1-meRun.u
 const eye=(meRun.lane-mid)*laneWidth,focus=eye-clamp(eye*.28*(1-early),-.19*W/size,.19*W/size)-.22*early
 const offset=roadX(c,d),slope=Math.tan(heading(c,d)),span=H*.477
 const project=(z,x=0)=>{
  const dz=z-d,f=depth/max(.75,depth+dz),k=size*f
  const bend=offset-roadX(c,z)+slope*clamp(dz,-4,5)*.76
  return {x:W*.5+(x-focus+bend)*k,y:horizon+span*f,k}
 }
 const img=coast.naturalWidth?coast:coasts.coast
 const width=max(W*1.22,H*1.22),height=width*img.naturalHeight/(img.naturalWidth||3)
 if(img.naturalWidth)ctx.drawImage(img,-(width-W)*(.5-.21*slope+.028*eye),horizon+H*.106-height,width,height)
 const far=d+38,near=d-depth*.55,w=c.width*.5
 const sky=ctx.createLinearGradient(0,horizon,0,horizon+H*.16)
 sky.addColorStop(0,'#ffffff00');sky.addColorStop(1,c.edge)
 ctx.fillStyle=c.edge;ctx.fillRect(0,horizon+H*.106,W,H)
 ctx.fillStyle=sky;ctx.fillRect(0,horizon,W,H*.16)
 const strip=(lo,hi,x1,x2,color)=>{
  const a=project(lo,x1),b=project(lo,x2),e=project(hi,x2),f=project(hi,x1)
  polygon([[a.x,a.y+.9],[b.x,b.y+.9],[e.x,e.y-.5],[f.x,f.y-.5]],color)
 }
 for(let j=floor(far*2);j>near*2-1;j--){
  const z=j/2,a=project(z),b=project(z+.5)
  strip(z,z+.5,-w,w,c.road)
  if(j%2===0)strip(z,z+.5,-w,w,'#ffffff07')
  for(let sign of [-1,1]){
   strip(z,z+.5,sign*w,sign*(w+.24),floor(z)%2?'#fff5ed':'#ed4234')
   if(j%8===0){
    const x=project(z,sign*(w+.38)).x,k=a.k
    ctx.fillStyle='#182e49';ctx.fillRect(x-k*.022,a.y-k*1.76,k*.044,k*1.77)
    polygon([[x,a.y-k*1.75],[x,a.y-k*1.23],[x+sign*k*.72,a.y-k*1.53]],colors[Math.abs(j/8)%6])
   }
  }
  for(let lane=0;lane<=c.lanes;lane++){
   const center=(lane-mid-.5)*laneWidth
   if(lane===0||lane===c.lanes||j%3!==0)strip(z,z+.5,center-.022,center+.022,'#fff5dcbb')
  }
  for(const bend of c.bends)if(Math.abs(z-bend)<.259){
   for(let sign of [-1,1]){
    const x=project(z,sign*(w-.35)).x,k=a.k*.23
    polygon([[x-sign*k,a.y],[x+sign*k,a.y-k*.6],[x+sign*k,a.y+k*.6]],'#ffe32b')
   }
  }
 }
 for(let j=0;j<85;j++){
  const z=d+frac(j*.689-d/16)*16-1.8
  const a=project(z,(frac(j*.31524)-.5)*c.width)
  ctx.fillStyle=j%2?'#5a183522':'#fffbe42b';ctx.fillRect(a.x,a.y,.026*a.k,.009*a.k)
 }
 if(c.length<far){
  const count=c.lanes*4
  for(let y=0;y<3;y++)for(let i=0;i<count;i++)strip(c.length+.22*y,c.length+.22*(y+1),-w+i*c.width/count,-w+(i+1)*c.width/count,(i+y)%2?ink:'#fff')
  const gate=project(c.length)
  for(const side of [-1,1]){ctx.fillStyle=ink;ctx.fillRect(gate.x+side*w*gate.k,gate.y-2.73*gate.k,.085*gate.k,2.73*gate.k)}
  ctx.fillStyle=ink;ctx.fillRect(gate.x-w*gate.k,gate.y-2.73*gate.k,2*w*gate.k,.66*gate.k)
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ffdf27';ctx.font=(gate.k*.55)+'px Lilita';ctx.fillText('FINISH',gate.x,gate.y-2.4*gate.k)
 }
 const entries=[],tags=[]
 for(const gate of course.gates){
  if(gate.d<near||gate.d>far)continue
  const cx=(gate.boost-mid)*laneWidth
  strip(gate.d-.62,gate.d+.62,cx-.52,cx+.52,'#f59c15')
  strip(gate.d-.54,gate.d+.54,cx-.46,cx+.46,'#ffec36')
  for(let q of [-.25,.12]){
   const a=project(gate.d+q-.1,cx),b=project(gate.d+q+.16,cx)
   const h=a.k*.31
   polygon([[a.x-h,a.y],[b.x,b.y],[a.x+h,a.y],[a.x+h,a.y+h*.19],[b.x,b.y+h*.23],[a.x-h,a.y+h*.19]],ink)
  }
  for(const lane of gate.blocked)entries.push({z:gate.d,cone:lane})
 }
 runs.forEach((s,i)=>{
  if(s.phase===0&&c.crawl>near-.6)entries.push({z:c.crawl,i,parked:true})
  if(s.d>near-.76&&s.d<far)entries.push({z:s.d,i})
 })
 entries.sort((a,b)=>b.z-a.z||(a.i===me?1:-1))
 for(const e of entries){
  if(e.cone!=null){
   const {x,y,k}=project(e.z,(e.cone-mid)*laneWidth)
   shadow(x,y,k*.37)
   polygon([[x-.25*k,y],[x-.19*k,y-.066*k],[x+.19*k,y-.066*k],[x+.25*k,y]],'#bd4822')
   oval(x,y-.05*k,.19*k,.034*k,'#fe541a')
   polygon([[x-.19*k,y-.05*k],[x-.04*k,y-.56*k],[x+.04*k,y-.56*k],[x+.19*k,y-.05*k]],'#ff5f20')
   for(let a of [.14,.34]){
    const h=(.20-.28*a)*k
    polygon([[x-h,y-a*k],[x+h,y-a*k],[x+h-.024*k,y-(a+.087)*k],[x-h+.024*k,y-(a+.087)*k]],'#fffae7')
   }
   continue
  }
  const i=e.i,p=people[i],s=runs[i],hero=i===me
  const a=project(e.z,(s.lane-mid)*laneWidth-s.x)
  const k=a.k,x=a.x,y=a.y,jump=k*(s.bump*.08+(s.effect==='cone'?.055*sin(PI*s.fade):0))
  if(x<-k||x>W+k)continue
  if(!hero&&e.z<d-.25&&Math.abs(x-W*.5)<k*.74)continue
  shadow(x-(s.phase===0&&!e.parked?.398*k:0),y+.025*k,k*.43)
  const blit=(idx,alt,tilt)=>{
   let rear=rearSheets[p.style].naturalWidth>0
   const src=sprite(p,idx,hero||k>198,rear)
   if(!src)return
   ctx.save();ctx.translate(x,y-alt-.32*k-jump);ctx.rotate(tilt)
   ctx.drawImage(src,-.655*k,-.74*k,1.21*k,1.21*k);ctx.restore()
  }
  if(e.parked){
   blit(64,0,0)
   if(hero&&s.d<c.crawl-.85)tags.push({i,x,y:y-.72*k,parked:true,k,ground:y})
   continue
  }
  if(s.phase!==2){
   const idx=s.phase===0?floor(16*frac((s.d-c.crawl)/.438)):16+min(23,floor(24*s.u))
   blit(idx,0,0)
   tags.push({x:x-.398*(1-s.u)*k,y:y-(.76+.28*s.u)*k,ground:y,k,i})
   continue
  }
  if(s.lift>0){
   blit(64,k*s.lift*.17,s.roll)
   blit(65,k*s.lift*.62,0)
   bubble(x,y-jump-k*(.62+.62*s.lift),k*.5*min(1,s.lift*3))
  }else{
   if(s.fade&&s.effect==='boost')for(let sign of [-1,1]){
    const dx=x+sign*.18*k
    polygon([[dx-.06*k,y],[dx+.06*k,y],[dx+sign*.14*k,y+.43*k*s.fade]],'#ffe03cae')
   }
   blit(40+floor(24*frac((s.d-course.crawl)/(PI*2*R))),0,s.roll+.19*s.steer+.16*s.turn*s.bump)
  }
  tags.push({x,y:y-(1+.62*s.lift)*k-jump,ground:y,k,i})
 }
 return tags
}
function tears(x,y,amount){
 const r=clamp(min(W,H)*.046,17,36)
 y=max(100,y-1.12*r);x=clamp(x,r*1.4,W-r*1.4)
 ctx.save();ctx.globalAlpha=min(1,amount*4);ctx.lineCap='round'
 oval(x,y,r,r,'#ffd045');ctx.lineWidth=r*.09;ctx.strokeStyle=ink;ctx.stroke()
 for(let s of [-1,1]){
  const dx=x+s*.37*r
  ctx.beginPath();ctx.moveTo(dx-.13*r,y-.12*r);ctx.lineTo(dx,y-.22*r);ctx.lineTo(dx+.13*r,y-.12*r);ctx.stroke()
  oval(dx+s*.1*r,y+r*(.12+.19*(1-amount)),.13*r,.21*r,'#37c7fa')
 }
 oval(x,y+.4*r,.24*r,.17*r,ink)
 ctx.restore()
}

function side(runs,ms,t,zoom){
 const hero=runs[me],n=people.length,edge=max(.32*H,min(.45*H,.54*W)),ground=H*.731,span=ground-edge
 const scale=min(.54*W,H*.342)*zoom*(1-.14*hero.lift),width=max(1.24*W,(edge+H*.045)*3)
 const py=a=>edge+span*(.11+.89*a),k=a=>scale*(.55+.45*a)
 const px=(a,d)=>.328*W+(d-hero.d)*k(a)*.92+(1-a)*min(.47*W,scale*1.69)
 if(coast.naturalWidth)ctx.drawImage(coast,-(width-W)*(.36+.43*hero.d/course.length),edge-width/3,width,width/3)
 const gradient=ctx.createLinearGradient(0,edge,0,H);gradient.addColorStop(0,'#c77d60');gradient.addColorStop(.53,'#efa976');gradient.addColorStop(1,'#b85636')
 ctx.fillStyle=gradient;ctx.fillRect(0,edge,W,H-edge)
 let offset=hero.d*scale*.46,wide=scale*.5,line=H*.024
 for(let i=-2;i<W/wide+2;i++){
  let x=(i-2*frac(offset/(wide*2)))*wide
  ctx.fillStyle=i%2?'#eb4738':'#fffbeb';ctx.fillRect(x,edge-line,wide+.7,line)
 }
 ctx.fillStyle='#5f232933';ctx.fillRect(0,edge-line*.56,W,line*.77)
 ctx.fillStyle='#fff9';ctx.fillRect(0,edge-line,W,2)
 for(let i=0;i<150;i++){
  const a=frac(i*.618)*1.98-.12,x=frac(i*.71341593-hero.d*k(a)*.92/W)*W
  ctx.fillStyle=i%2?'#fff6c736':'#88351a27';ctx.fillRect(x,py(a),k(a)*.035+min(16,hero.v*3.5),1.9)
 }
 for(let i=0;i<=n;i++){
  const d=(i-.5)/(n-1),y=py(d)
  ctx.fillStyle='#ffedd899';ctx.fillRect(0,y,W,1.2+d*1.6)
  if(i===n)for(let p=floor(hero.d)-12;p<hero.d+20;p++){
   const x=px(d,p);ctx.fillStyle='#fff7d2';ctx.fillRect(x,y,k(d)*.48,3.2+d*1.7)
  }
 }
 for(let d of [-.72,course.length]){
  if(Math.abs(hero.d-d)>W/scale*3)continue
  for(let row=0;row<20;row++)for(let col=0;col<3;col++){
   const a=-.145+row*.104,b=a+.105,p=d+.125*col
   polygon([[px(a,p),py(a)],[px(a,p+.127),py(a)],[px(b,p+.127),py(b)],[px(b,p),py(b)]],(row+col)%2?ink:'#fff7dc')
  }
 }
 for(let d of course.bends){
  if(Math.abs(hero.d-d)>W/scale*3)continue
  for(let a of [.02,1.24]){
   let x=px(a,d),y=py(a),s=k(a)*.14,sign=a===.02?1:-1
   for(let j=0;j<2;j++){
    let h=y+j*sign*s*.27
    polygon([[x-s,h],[x,h+.24*s*sign],[x+s,h],[x+s,h+.14*s*sign],[x,h+.39*s*sign],[x-s,h+.14*s*sign]],'#ffe348')
   }
  }
 }
 const cord=i=>.007*H+.065*H*Math.sin(.9+i*.36),step=clamp(W*.054,25,68)
 ctx.lineWidth=1.5;ctx.strokeStyle='#6c4637'
 for(let i=-3;i<W/step+3;i++){
  let x=(i-frac(hero.d*.63))*step,y=cord(i+floor(hero.d*.63)),z=cord(i+floor(hero.d*.63)+1)
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+step,z);ctx.stroke()
  polygon([[x,y],[x+step*.74,mix(y,z,.74)],[x+step*.29+sin(i+t*5)*3,y+step*.86]],colors[(i+floor(hero.d*.63)+20)%5])
 }
 const tags=[]
 let order=runs.map((_,i)=>i).filter(i=>i!==me)
 const partner=me%2?me-1:me+1
 if(order.includes(partner))order.push(...order.splice(order.indexOf(partner),1))
 order.push(me)
 order.forEach((i,j)=>{
  const p=people[i],s=runs[i],depth=n===2?.63+.37*j:j/(n-1),meter=k(depth),size=1.21*meter,high=i===me||size>245
  let x=px(depth,s.d),y=py(depth)
  const sign=j===n-1?1:-1
  const sliding=s.bump>0&&s.kind==='Side skid!'
  const approaching=s.neighbor===me||i===me&&s.neighbor!==undefined
  if(approaching||s.hit>=0&&(i===me||s.buddy===me)){
   const close=s.hit>=0?1-smooth((s.impact-.02)/.48):clamp(Math.abs(s.x)/.635)
   if(i!==me){
    x=mix(x,px(1,s.d)+meter*.21,.97*close)
    y=mix(y,py(1)-meter*.105,close)
   }else x+=meter*.041*close
   x-=sign*meter*(sliding?.43:.19)*s.bump
   y+=sign*meter*(sliding?.128:.075)*s.bump
  }else{
   x-=s.x*meter*.18;y+=s.x*meter*.12
  }
  const blit=(idx,a,b,ang=0,pivot=.34)=>{
   if(a+size<0||a-size>W)return
   const c=sprite(p,idx,high)
   if(!c)return
   ctx.save();ctx.translate(a,b-pivot*meter);ctx.rotate(ang);ctx.drawImage(c,-.541*size,pivot*meter-.877*size,size,size);ctx.restore()
  }
  if(s.phase===0){
   let bx=x+(course.crawl-s.d)*.92*meter
   shadow(bx,y,meter*.42);blit(64,bx,y)
  }
  if(x>W+size*.5||x<-size*.6)return
  let cx=x+(s.phase===0?.31*meter:0),cy=y-(s.phase===0?.63:s.phase===1?.64+.42*s.u:1.02)*meter
  shadow(x+(s.phase===0?.22:0)*meter,y+.025*meter,meter*.49)
  if(s.lift>0){
   blit(64,x,y-s.lift*.205*meter,s.roll,.255)
   blit(65,x,y-s.lift*.58*meter)
   cy-=s.lift*.58*meter
   bubble(x,y-(.60+.58*s.lift)*meter,.506*meter*min(1,s.lift*4))
  }else{
   const frame=s.phase===0?floor(16*frac((s.d-course.crawl)/.438)):s.phase===1?16+min(23,floor(24*s.u)):40+floor(24*frac((s.d-course.crawl)/(PI*2*R)))
   blit(frame,x,y-s.bump*.04*meter,sliding?s.roll:0)
  }
  if(s.v>1.78||s.bump>0){
   for(let k=0;k<4;k++){
    const a=frac(t*3+k*.25)
    oval(x-(.19+.39*a)*meter,y-(.012+.097*a)*meter,(.07*a+.014)*meter,(.048*a+.008)*meter,'rgba(255,237,205,'+.58*(1-a)+')')
   }
  }
  tags.push({x:cx,y:cy,i,k:meter,ground:y})
 })
 return tags
}
function tag(text,x,y,color,sz,outline=ink){
 ctx.font=sz+'px Lilita,system-ui';ctx.textAlign='center';ctx.textBaseline='middle'
 let width=ctx.measureText(text).width+sz*1.2,h=sz*1.55
 x=clamp(x,width*.5+5,W-width*.5-5)
 ctx.beginPath();ctx.roundRect(x-width*.5,y-h*.5,width,h,h*.47);ctx.fillStyle=color;ctx.fill()
 ctx.strokeStyle=outline;ctx.lineWidth=2;ctx.stroke()
 ctx.fillStyle=color===ink?'white':ink;ctx.fillText(text,x,y+sz*.04)
 return width
}
export function render(runs,ms,honks,win){
 if(!ready)return
 const now=performance.now(),dt=clamp((now-t0)*.001,0,.078),t=now*.001;t0=now
 if(W!==fx.clientWidth||H!==fx.clientHeight){
  W=fx.clientWidth;H=fx.clientHeight;dpr=min(1.8,devicePixelRatio||1)
  fx.width=W*dpr;fx.height=H*dpr
  if(gl)gl.resize(W,H,dpr)
 }
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H)
 shake=max(0,shake-dt*3.5)
 if(!gl)ctx.translate(shake*sin(t*80)*4,shake*cos(t*64)*4)
 let tags
 if(gl){
  try{tags=gl.draw(runs,t,dt,honks,view,shake)}catch(e){console.warn(e);useSide()}
 }
 if(!gl)tags=(view===1&&runs[me].phase!==2?side(runs,ms,t,1.05):chase(runs,t,[1,1.14,.78][view]))
 const sz=clamp(min(W,H)*.023,13,22),boxes=[]
 for(let {x,y,k,ground,i,parked} of tags.sort((a,b)=>(b.i===me)-(a.i===me))){
  const p=people[i],s=runs[i],a=honks[i],hero=i===me
  if(parked){
   const ypos=max(y-22,sz*5.2)
   tag('Your trike  •  '+(course.crawl-s.d).toFixed(1)+' m',x,ypos,'#ffea66',sz)
   polygon([[x-9,ypos+sz*.73],[x+9,ypos+sz*.73],[x,ypos+sz*1.25]],ink)
   boxes.push([x,ypos,sz*9])
   continue
  }
  if(s.bump>0){
   if(!s.lift){
    ctx.save();ctx.globalAlpha=s.bump;ctx.lineCap='round'
    for(const sign of [-1,1]){
     const dx=x+sign*.15*k
     ctx.beginPath();ctx.moveTo(dx,ground);ctx.quadraticCurveTo(dx+s.turn*k*.25,ground+.15*k,dx+s.crash.sign*k*.56,ground+.36*k)
     ctx.strokeStyle='#3617348c';ctx.lineWidth=k*.033;ctx.stroke()
     for(let j=0;j<6;j++){
      const a=frac(t*1.7+j/6)
      oval(dx+sign*a*.21*k,ground-.2*a*k,k*a*.12,k*a*.094,'rgba(255,247,225,'+(.75-.74*a)+')')
     }
    }
    ctx.restore()
   }
   for(let n=0;n<9;n++){
    const f=frac(n*.13+t*1.5),theta=n*.74
    let r=k*(.23+.55*f),xx=x+cos(theta)*r,yy=ground-k*.46+sin(theta)*r*.6,l=k*.047*(1-f)
    polygon([[xx,yy-2*l],[xx+l*.3,yy-l*.32],[xx+l*1.4,yy],[xx+l*.3,yy+l*.32],[xx,yy+2*l],[xx-l*.3,yy+l*.32],[xx-l*1.4,yy],[xx-l*.3,yy-l*.32]],n%2?'#ffec2b':'#fff')
   }
  }
  if(hero&&(s.bump>.1||s.effect==='cone'&&s.fade>.16)){tears(x,y,s.bump||s.fade);continue}
  if(y<10||y>H*.83||x<0||x>W)continue
  if(a>.01){
   ctx.save();ctx.translate(clamp(x,66,W-66),max(80,y-28+sin(14*t)*3));ctx.rotate(-.1)
   tag(hero?'HONK!':p.name+' • HONK!',0,0,'#ffdf27',sz*1.17)
   ctx.restore()
  }else if(hero){
   const r=sz*.73,b=y-8+sin(t*5)*3
   polygon([[x-1.35*r,b-r*1.5],[x+1.35*r,b-r*1.5],[x,b+r*.22]],ink)
   polygon([[x-.83*r,b-r*1.23],[x+.83*r,b-r*1.23],[x,b-r*.18]],'#ffdf2e')
   boxes.push([x,b,sz*3])
  }else if(!p.gone&&y>sz*2){
   const w=sz*(p.name.length*.62+1.5)
   if(boxes.some(([mx,my,mw])=>Math.abs(mx-x)<.56*(mw+w)&&Math.abs(my-y)<sz*1.7))continue
   const used=tag(p.name,x,y-9,ink,sz,colors[p.color])
   boxes.push([x,y,used])
  }
 }
 if(win&&!reduced){
  for(let j=0;j<94;j++){
   ctx.save();ctx.translate(W*frac(j*.441+sin(t+j)*.046),H*frac(j*.991+t*(.46+.14*sin(j))))
   ctx.rotate(t*6+j);ctx.fillStyle=colors[j%8];ctx.fillRect(-3,-5,7,12);ctx.restore()
  }
 }
}
