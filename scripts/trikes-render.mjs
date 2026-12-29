// Bake the animated 3D riders to transparent sprite sheets for devices without WebGL.
import {spawnSync} from 'node:child_process'
import * as T from '../public/three.module.min.js'
import {racer,stride} from '../public/trikes/model.js'
import {C,R} from '../public/trikes/physics.js'
const width=256,H=width*2,size=H*H,scale=H/1.21,half=H*.5,cols=8
const data=Buffer.alloc(width**2*72*4)
const depth=new Float32Array(size),rgb=new Uint8ClampedArray(size*4)
const vec=new T.Vector3(),nor=new T.Vector3(),normal=new T.Matrix3(),model=new T.Matrix4()
const rear=process.argv.includes("--rear")
const rot=new T.Matrix4().makeRotationX(rear?.33:.16).multiply(new T.Matrix4().makeRotationY(rear?-Math.PI:-.86))
function draw(m){
 model.multiplyMatrices(rot,m.matrixWorld);normal.getNormalMatrix(model)
 const {position,normal:N}=m.geometry.attributes,indices=m.geometry.index.array
 const points=new Float32Array(position.count*6)
 let c=m.material.color,gloss=c.getHex()===0xee3338?.36:.14
 for(let i=0;i<position.count;i++){
  vec.fromBufferAttribute(position,i).applyMatrix4(model);nor.fromBufferAttribute(N,i).applyNormalMatrix(normal)
  const j=i*6
  points[j]=half+(.05+(rear?vec.x:-vec.x))*scale;points[j+1]=.877*H-vec.y*scale;points[j+2]=vec.z
  const light=.52+.62*Math.max(0,-.47*nor.x+.77*nor.y+.44*nor.z)+.17*nor.z
  const spec=gloss*Math.pow(Math.max(0,-.28*nor.x+.46*nor.y+.841*nor.z),32)+.09*Math.pow(1-Math.abs(nor.z),4)
  points[j+3]=255*Math.sqrt(c.r*light+spec);points[j+4]=255*Math.sqrt(c.g*light+spec);points[j+5]=255*Math.sqrt(c.b*light+spec)
 }
 for(let i=0;i<indices.length;i+=3){
  const a=indices[i]*6,b=indices[i+1]*6,d=indices[i+2]*6
  let x0=points[a],y0=points[a+1],x1=points[b],y1=points[b+1],x2=points[d],y2=points[d+1]
  const minx=Math.max(0,Math.ceil(Math.min(x0,x1,x2))),maxx=Math.min(H-1,Math.max(x0,x1,x2))
  const miny=Math.max(0,Math.ceil(Math.min(y0,y1,y2))),maxy=Math.min(H-1,Math.max(y0,y1,y2))
  let det=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
  if(det<.01)continue
  for(let y=miny;y<=maxy;y++)for(let x=minx;x<=maxx;x++){
   let u=((x-x0)*(y2-y0)-(x2-x0)*(y-y0))/det
   if(u<0||u>1)continue
   let v=((x1-x0)*(y-y0)-(x-x0)*(y1-y0))/det
   if(v<0||u+v>1)continue
   const w=1-u-v,k=y*H+x,z=points[a+2]*w+points[b+2]*u+points[d+2]*v
   if(z<=depth[k])continue
   depth[k]=z
   for(let h=0;h<3;h++)rgb[k*4+h]=points[a+3+h]*w+points[b+3+h]*u+points[d+3+h]*v
   rgb[k*4+3]=255
  }
 }
}
const sample=Array.from({length:24},(_,i)=>{let r=4+i*.9;return Math.round(r*Math.cos(2.4*i))*H+Math.round(r*Math.sin(2.4*i))})
function resolve(frame){
 let row=Math.floor(frame/cols),col=frame%cols
 for(let y=0;y<H;y+=2)for(let x=0;x<H;x+=2){
  let a=0,r=0,g=0,b=0
  const p=y*H+x,idx=4*((row*width+y/2)*width*cols+col*width+x/2)
  for(let k of [p,p+1,p+H,p+H+1]){
   if(rgb[k*4+3]===0)continue
   let oc=0
   for(let j=0;j<sample.length;j++){let diff=depth[k+sample[j]]-depth[k];if(diff>.014&&diff<.21)oc++}
   let light=1-oc*.016
   a++;r+=rgb[k*4]*light;g+=rgb[k*4+1]*light;b+=rgb[k*4+2]*light
  }
  if(a){data[idx]=r/a;data[idx+1]=g/a;data[idx+2]=b/a;data[idx+3]=Math.round(a*255/4)}
 }
}
const day=Number(process.argv.find(a=>a.startsWith('day='))?.split('=')[1]||1)
for(let style=0;style<2;style++){
 const root=new T.Group(),model=racer(root,{style,color:0},day)
 data.fill(0)
 for(let i=0;i<67;i++){
  depth.fill(-9);rgb.fill(0)
  const d=C+(i<16?(i/16-1)*stride:i<40?0:i<64?(i-40)*Math.PI*2*R/24:0)
  const u=i<16?0:i<40?(i-16)/24:1
  model.update({d,v:i<16?.85:i<40?0:2.15,u},i===65?.4:1.2,i===66?1:0)
  root.updateMatrixWorld(true)
  if(i>=16&&i!==65)model.bike.traverse(o=>{if(o.isMesh)draw(o)})
  if(i!==64)model.body.traverse(o=>{if(o.isMesh)draw(o)})
  resolve(i)
 }
 let r=spawnSync('convert',['-size','2048x2304','-depth','8','rgba:-','-quality','89','public/trikes/outfits/'+day+'-'+(rear?'rear':'racer')+style+'.webp'],{input:data})
 if(r.status!==0)throw Error(String(r.stderr))
}
