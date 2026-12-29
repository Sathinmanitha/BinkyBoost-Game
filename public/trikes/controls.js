import {LIMIT,M,ride} from './physics.js?v=7'

// A single button drives both parts of the race. Each press works immediately.
// Continued pressure produces ordinary strokes on the same clock for all racers.
const STEADY=400,MIN_GAP=160
export function driveControl(beats,onStroke,stateAt=ms=>ride(beats,ms)){
 const held=new Set()
 let next=0
 function stroke(ms){
  if(ms<0||ms>=LIMIT)return
  const last=beats.at(-1)??-Infinity
  if(ms-last<MIN_GAP){next=last+STEADY;return}
  const state=stateAt(ms)
  if(state.finish){next=Infinity;return}
  // Fingers can stay down during the climb, even if it starts mid-stroke.
  if(state.phase===1){next=Math.ceil(state.m+M);return}
  beats.push(ms)
  next=ms+STEADY
  onStroke(state,ms)
 }
 return {
  get active(){return held.size>0},
  press(key,ms){
   if(held.has(key))return
   held.add(key)
   if(held.size===1){next=0;stroke(Math.round(ms))}
  },
  release(key){held.delete(key)},
  cancel(){held.clear()},
  tap(ms){if(!held.size)stroke(Math.round(ms))},
  update(ms){
   if(!held.size||ms<0||ms>=LIMIT)return
   if(ms-next>1000)next=Math.floor(ms)
   while(next<=ms)stroke(next)
  }
 }
}
// Check the event time as well as the current pose so late packets cannot
// replay a honk from before a rival had climbed on.
export function canHonk(state,ms){
 return state.phase===2&&ms>=state.m+M&&ms<LIMIT&&(!state.finish||ms<state.finish)
}
