// Fallback speech only. 180 ms of mono voice at 16 kHz, logarithmically
// companded to one byte per sample. Keep all resampling state across blocks.
const log=Math.log(256)
export const frameLength=2880
export class VoiceEncoder{
 constructor(rate,emit){
  this.emit=emit;this.rate=rate;this.phase=0;this.sum=0;this.n=0
  this.part=new Uint8Array(frameLength);this.i=0;this.tail=0
 }
 feed(block){
  for(let j=0;j<block.length;j++){
   this.sum+=block[j];this.n++
   this.phase+=16000
   if(this.phase<this.rate)continue
   this.phase-=this.rate
   const x=Math.min(1,Math.max(-1,this.sum/this.n))
   this.sum=0;this.n=0
   if(Math.abs(x)>.006)this.tail=3
   this.part[this.i++]=128+Math.round(Math.sign(x)*127*Math.log1p(255*Math.abs(x))/log)
   if(this.i===frameLength){
    if(this.tail>0){this.tail--;this.emit(this.part);this.part=new Uint8Array(frameLength)}
    this.i=0
   }
  }
 }
}
const table=Float32Array.from({length:256},(_,i)=>Math.sign(i-128)*Math.expm1(Math.abs(i-128)*log/127)/255)
export function decodeVoice(bytes){
 if(bytes.length!==frameLength)throw Error('Invalid audio frame')
 return Float32Array.from(bytes,v=>table[v])
}
