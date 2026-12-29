import {VoiceEncoder} from './voice-codec.js?v=9'
class VoiceSamples extends AudioWorkletProcessor{
 constructor(){
  super()
  this.encoder=new VoiceEncoder(sampleRate,frame=>this.port.postMessage(frame,[frame.buffer]))
 }
 process(inputs){
  if(inputs[0]?.[0])this.encoder.feed(inputs[0][0])
  return true
 }
}
registerProcessor('binky-voice',VoiceSamples)
