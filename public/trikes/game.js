import {levels,courseFor,changeLane,turnTime} from './circuit.js'
import {driveControl,canHonk} from './controls.js?v=7'
import {personal,dashboard,elapsedTime as time,place as ordinal} from './cup.js'
import {simulate,bots,planBots,clamp,qualified,orderOf,standings} from './physics.js?v=7'
import {colors,colorNames,portrait,wardrobe,prepare,render,camera,reset,pulse} from './view.js?v=7'
import {sfx,unlock,stop,roll,toggle,isMuted,music} from './sound.js?v=9'
import {RoomVoice} from './voice.js?v=9'

const $=id=>document.getElementById(id),txt=(id,str)=>{if($(id).textContent!==str)$(id).textContent=str}
const id=()=>crypto.randomUUID()
const read=(key,backup='')=>{try{return localStorage['tt'+key]??backup}catch{return backup}}
const write=(key,val)=>{try{localStorage['tt'+key]=val}catch{}}
const profile={name:read('nick',''),style:read('style')==='1'?1:0,color:Math.floor(clamp(+read('color')||0,0,9))}
const query=new URLSearchParams(location.search).get('room'),linkOK=s=>s&&/^[a-f0-9-]{36}$/.test(s)
const base=location.origin+location.pathname,link=()=>base+'?room='+online.room
const icon=id=>'<svg><use href="#'+id+'"/></svg>'
const button=(id,name,style='big')=>'<button id="'+id+'" class="'+style+'">'+name+'</button>'
const closeButton='<button class="close" id="back" aria-label="Back">×</button>'

const secure=s=>String(s).replace(/[&<>"']/g,ch=>'&#'+ch.charCodeAt(0)+';')

let mode='menu',game=null,online=null,noticeTimer
const voice=new RoomVoice({notice:toast,notify:()=>{
 if(!online)return
 if(online.busy)online.voiceDirty=true
 else{clearTimeout(online.poll);sync()}
}})
let fired=0
const drive=$('drive'),horn=$('horn')
let saved=Math.trunc(clamp(+read('level',1)||1,1,levels.length))
const turnKeys={ArrowLeft:-1,KeyA:-1,ArrowRight:1,KeyD:1}
let steering=null,drag=null,queuedTurn=0
const videoReady=prepare()
function recover(key,fallback){
 try{return JSON.parse(read(key))??fallback}catch{return fallback}
}
let book=recover('cup',[]),lastCup=recover('lastCup',null),attempts=recover('tries',{})
function showBadge(){
 wardrobe(saved)
 portrait($('myBaby').querySelector('canvas'),profile)
 $('previous').hidden=!lastCup
}
function newCup(){
 book=[];attempts={};saved=1
 write('cup','[]');write('tries','{}');write('level',1)
}
$('previous').onclick=()=>{
 if(!lastCup)return
 modal('recap','Cup summary',dashboard(lastCup)+button('done','Main menu'),home)
 $('done').onclick=home
}
$('myBaby').onclick=()=>form(null,true)
function menuLevel(){
 showBadge()
 txt('goLabel',saved>1?'Continue • '+saved:'Quick race')
 $('resumeLevel').hidden=saved===1
 txt('resumeLevel',levels[saved-1].name+' • '+levels[saved-1].length+' m')
}
menuLevel()
function toast(str,duration=1900){
 clearTimeout(noticeTimer);txt('notice',str);$('notice').hidden=false
 noticeTimer=setTimeout(()=>$('notice').hidden=true,duration)
}
function setupSound(){
 const desc=isMuted()?'Turn game sound on':'Mute game sound'
 $('mute').innerHTML=icon(isMuted()?'quiet':'sound')
 $('mute').title=desc+' (M)';$('mute').setAttribute('aria-label',desc);$('mute').setAttribute('aria-pressed',String(isMuted()))
}
setupSound()
$('mute').onclick=()=>{const muted=toggle();setupSound();toast(muted?'Game sound off':'Game sound on',900)}
document.addEventListener('pointerdown',unlock,{passive:true})
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(b&&!['drive','horn','mute','turnLeft','turnRight'].includes(b.id)){unlock();sfx('tap',.72)}
},true)
function screen(next){
 mode=next
 const racing=['race','results','quit'].includes(next)
 $('menu').hidden=racing;$('track').hidden=!racing;$('how').hidden=next!=='menu'
 $('camera').hidden=$('exit').hidden=next!=='race'
 $('myBaby').hidden=next!=='menu'
 $('previous').hidden=next!=='menu'||!lastCup
 $('card').classList.toggle('wide',next==='recap')
 $('shade').hidden=['menu','race'].includes(next)
 $('controls').hidden=next!=='race'
 if(next!=='race'){releaseDrive();setHorn(false)}
 if(next==='menu')menuLevel()
 if($('shade').hidden)$('card').innerHTML=''
 voice.show(next)
}
function modal(name,heading,content,back){
 screen(name)
 $('card').innerHTML=(back?closeButton:'')+'<h2 id="heading">'+heading+'</h2>'+content
 if(online&&['lobby','results','quit'].includes(name))voice.panel()
 $('card').scrollTop=0
 if(back)$('back').onclick=back
}
function home(){
 voice.close()
 if(online){
  const {room,key,poll}=online
  clearTimeout(poll)
  fetch('/api/trikes',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({room,key,op:'leave'}),keepalive:true}).catch(()=>{})
 }
 online=null;game=null;stop();screen('menu')
 if(location.search)history.replaceState(null,'',location.pathname)
}
$('how').onclick=()=>{
 modal('help','How to race','<ol><li>Follow the marker to your tricycle. Hold the gold button to crawl, climb on and pedal. Tap to go faster.</li><li>Once seated, drag your finger sideways on the pedal or use the arrow buttons. Hold an arrow to cross several lanes.</li><li>Aim for the yellow boosts and steer around cones. The green diamond shows your lane.</li><li>Finish in the top 3 to advance. Each day brings a new outfit and a longer crawl. Quick race progress is saved on this device.</li></ol><p>Space to pedal, ← / → or A / D to steer, H to honk, C for camera and M for game sound.</p><p>Race friends • Press V or tap the mic to talk. You can listen with your mic off. Use the home button during a race for voice settings.</p>'+button('got','Got it'),home)
 $('got').onclick=home
}
$('exit').onclick=()=>{
 if(!game)return
 modal('quit','Leave race?','<p>The clock keeps running while you decide.</p>'+button('resume','Keep racing')+button('out','Leave race','link'),()=>screen('race'))
 $('resume').onclick=()=>screen('race');$('out').onclick=home
}
$('camera').onclick=()=>toast(camera(),1150)
$('quick').onclick=()=>quick(saved)
$('friends').onclick=()=>form(null)
async function quick(level=saved){
 if(online||$('quick').disabled)return
 $('quick').disabled=true
 const from=mode
 await Promise.all([videoReady,wardrobe(level)])
 $('quick').disabled=false
 if(online||mode!==from)return
 if(level===1&&book.some(r=>r?.level===levels.length))newCup()
 const list=bots(level).map((p,i)=>({...p,color:(profile.color+[2,1,3,4][i])%10}))
 list.splice(1,0,{...profile,name:profile.name||'You',beats:[],horns:[],turns:[]})
 planBots(list,courseFor(level,list.length))
 start(list,1,Date.now()+3150,level)
}
function form(invite,local=false){
 const snapshot={...profile}
 const back=()=>{Object.assign(profile,snapshot);home()}
 wardrobe(local?saved:1)
 const title=local?'Choose baby':invite?'Join race':'Race friends'
 modal('form',title,'<p>'+(local?'Choose your racer and helmet color.':invite?'You’ve got a spot on the starting grid.':'Invite up to 9 friends with one link.')+'</p><label for="nick">Racer name</label><input id="nick" maxlength="14" autocomplete="nickname" placeholder="Your nickname" value="'+secure(profile.name)+'"><div class="row">'+[0,1].map(i=>'<button class="choice" id="look'+i+'"><canvas width="212" height="188"></canvas>'+(i?'Baby girl':'Baby boy')+'</button>').join('')+'</div><div class="row colors">'+colors.map((c,i)=>'<button id="swatch'+i+'" aria-label="'+colorNames[i]+'" title="'+colorNames[i]+'" style="background:'+c+'"></button>').join('')+'</div>'+(local?'':'<div class="voice-invite"><label><input type="checkbox" id="hearAtJoin" checked>Hear friends</label><small>Mic starts off. Voice can share your IP address with other racers. Invite only friends.</small></div>')+button('submit',local?'Save baby':invite?'Join room':'Create room'),back)
 const update=()=>{
  colors.forEach((_,i)=>{const b=$('swatch'+i);b.setAttribute('aria-pressed',String(i===profile.color));b.textContent=i===profile.color?'✓':''})
  for(let i=0;i<2;i++){
   const b=$('look'+i);b.setAttribute('aria-pressed',String(i===profile.style));portrait(b.querySelector('canvas'),{...profile,style:i})
  }
 }
 for(let i=0;i<2;i++)$('look'+i).onclick=()=>{profile.style=i;update()}
 colors.forEach((_,i)=>$('swatch'+i).onclick=()=>{profile.color=i;update()});update()
 $('nick').onkeydown=e=>{if(e.key==='Enter')$('submit').click()}
 $('submit').onclick=()=>{
  if(online)return
  profile.name=$('nick').value.trim()||(local?'':'Racer')
  write('nick',profile.name);write('color',profile.color);write('style',profile.style)
  if(local){home();return}
  const room=invite||id()
  let key=id()
  try{key=sessionStorage['ttKey'+room]||key;sessionStorage['ttKey'+room]=key}catch{}
  $('submit').disabled=true;txt('submit','Connecting…')
  online={key,room,round:0,self:-1,host:-1,offset:0,lag:Infinity,stamp:0,roster:[],pending:invite?'join':'create',busy:false}
  voice.open(room,key,$('hearAtJoin').checked)
  sync()
 }
}
function request(op){
 if(!online)return
 online.pending=op;clearTimeout(online.poll);sync()
}
async function sync(){
 const net=online
 if(!net||net.busy)return
 net.busy=true
 const op=net.pending||(game?.canScore&&!net.result?'score':'sync'),p=game?.list[game.me]
 net.pending='';net.voiceDirty=false
 const sent=Date.now(),ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),8000)
 try{
  const res=await fetch('/api/trikes',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({room:net.room,key:net.key,round:net.round,...profile,op,voice:voice.state(),beats:p?.beats,horns:p?.horns,turns:p?.turns}),signal:ctrl.signal})
  if(!res.ok)throw Error('Network')
  const data=await res.json(),recv=Date.now()
  if(net!==online)return
  if(data.error){
   if(game?.over&&net.result&&data.error.includes('top 3')){
    voice.close();online=null;game=null;stop()
    modal('out','Race complete','<p>Your friends moved to the next track. Only the top 3 advance.</p>'+button('done','Main menu'))
    $('done').onclick=home
    return
   }
   if(mode==='form'||op==='sync'||op==='score'){
    voice.close();online=null
    if(mode==='form'){$('submit').disabled=false;txt('submit','Try again')}
    else home()
   }
   toast(data.error,3600);return
  }
  if(data.retry){net.pending=op;return}
  if(!game&&recv-sent<=net.lag){
   net.offset=data.now-(recv+sent)*.5;net.lag=recv-sent
  }
  net.result=data.result;net.history=data.history
  net.fails=0;net.level=data.level||1;net.host=data.host;net.self=data.self;net.round=data.round;net.roster=data.players
  try{voice.sync(data.players,data.self)}
  catch{voice.close();toast('Voice paused. You can keep racing.',3000)}
  if(data.start){
   if(!game||game.round!==data.round){
    await Promise.all([videoReady,wardrobe(net.level)])
    if(net!==online)return
    start(data.players,data.self,data.start-net.offset,net.level)
   }else{
    for(let i=0;i<data.players.length;i++){
     let fresh=data.players[i]
     if(i!==net.self)game.list[i]=fresh
     else{
      const me=game.list[i]
      if(fresh.beats.length>me.beats.length)me.beats.splice(0,me.beats.length,...fresh.beats)
      if(fresh.horns.length>me.horns.length)me.horns=fresh.horns
      if(fresh.turns?.length>me.turns.length)me.turns=fresh.turns
     }
    }
   }
  }else{
   if(game){stop();game=null}
   if(online.outfit!==net.level){online.outfit=net.level;wardrobe(net.level)}
   lobby()
  }
 }catch(e){
  if(net!==online)return
  if(mode==='form'){
   voice.close();online=null;$('submit').disabled=false;txt('submit','Try again');toast('Couldn’t connect. Check your connection and try again.',3500)
  }else{
   if(op!=='sync'&&op!=='score'&&!net.pending)net.pending=op
   net.fails=(net.fails||0)+1
   if(net.fails===2||net.fails%6===0)toast('Connection interrupted. Reconnecting…',2700)
  }
 }finally{
  clearTimeout(timer);net.busy=false
  if(net===online){
   const interval=net.fails?1300:net.pending||net.voiceDirty?0:game?(game.over?875:Math.max(65,345-(Date.now()-sent))):950
   net.poll=setTimeout(sync,interval)
  }
 }
}
function player(p,i,me,note,rank=''){
 const mic=online?.roster[i]?.voice?.live?'<svg class="hot-mic" aria-label="Mic on"><use href="#micLive"/></svg>':''
 return '<div class="rider '+(i===me?'mine':'')+'">'+rank+'<i style="--hue:'+colors[p.color]+'"></i><strong>'+secure(p.name)+(i===me?' (you)':'')+'</strong>'+mic+'<span>'+note+'</span></div>'
}
function lobby(){
 const {roster,self,host}=online
 const mine=host===self
 if(mode!=='lobby'||online.wasHost!==mine){
  online.wasHost=mine
  history.replaceState(null,'',link())
  modal('lobby','Starting grid','<div id="trackName"></div><div id="cupRule"></div><p id="joined"></p><div id="racers" class="people"></div><div class="row">'+button('share','Invite friends','big mint')+button('copy','Copy link','big mint')+'</div><div id="manual"></div>'+(mine?button('launch','Start race'):'<p>Waiting for the host to start…</p>')+button('leave','Leave room','link'))
  $('leave').onclick=home
  if(mine)$('launch').onclick=()=>{$('launch').disabled=true;request('start')}
  $('copy').onclick=copy
  $('share').onclick=async()=>{
   if(!navigator.share)return copy()
   try{await navigator.share({title:'BinkyBoost',text:'Join my BinkyBoost tricycle race!',url:link()})}
   catch(e){if(e.name!=='AbortError')copy()}
  }
 }
 txt('trackName','Level '+online.level+' • '+levels[online.level-1].name+' • '+levels[online.level-1].length+' m')
 txt('cupRule',online.level===1?'Only the top 3 advance':'Top 3 only • Qualified racers')
 txt('joined',roster.length+' / 10 racers  •  '+(roster.length<2&&online.level===1?'Invite a friend to start':'Ready to race'))
 const html=roster.map((p,i)=>player(p,i,self,i===host?'Host':'Ready')).join('')
 if(online.rosterHTML!==html||!$('racers').childElementCount){$('racers').innerHTML=html;online.rosterHTML=html}
 $('share').parentNode.hidden=online.level>1
 if(mine)$('launch').disabled=online.level===1&&roster.length<2
}
async function copy(){
 const url=link()
 try{await navigator.clipboard.writeText(url);toast('Invite link copied!')}
 catch{if($('manual')){$('manual').innerHTML='<input aria-label="Invite link" readonly value="'+url+'">';$('manual').firstChild.select();toast('Select and copy your race link.')}}
}
function start(list,me,startAt,level=1){
 stop();releaseDrive();setHorn(false);fired=0
 const course=courseFor(level,list.length)
 for(const player of list)player.turns??=[]
 const g=game={list,me,startAt,course,round:online?.round||0,phase:-1,hornAt:list.map(()=>-3000),heard:list.map(()=>-1),
  hits:new Set(),lastChain:0,finish:0,over:false,lastStatus:-1,best:0}
 g.control=driveControl(list[me].beats,(s,ms)=>{
  sfx(s.phase===0?'pat':'click',1,list[me].beats.length%2?.95:1.05)
  if(!online&&level===1)paceKavi(g,s,ms)
 },ms=>simulate(list,ms,course)[me])
 txt('level','Level '+level+' • '+course.name+' • '+course.length+' m')
 $('speedo').hidden=true
 if(!online){attempts[level]=(attempts[level]||0)+1;write('tries',JSON.stringify(attempts))}
 $('lanes').innerHTML='<i></i>'.repeat(course.lanes)
 music(true)
 screen('race')
 reset(list,me,course)
 for(const id of ['count','combo','feedback'])txt(id,'')
 frame()
}
function elapsed(){return Date.now()-game.startAt}
function setHorn(show){
 horn.hidden=horn.disabled=!show
 $('steering').hidden=$('navigator').hidden=!show
 if(!show){clearTimeout(horn.timer);horn.classList.remove('hoot')}
}
function showDrive(state,ms){
 const active=game.control.active
 const climb=state.phase===1
 const seated=state.phase===2
 const pressing=active&&ms-game.pressedAt>135
 const label=climb?'Climbing on':pressing?(ms<0?'Ready!':seated?'Pedalling':'Crawling'):seated?'Hold to pedal':'Hold to crawl'
 let tip=pressing?'Steady pace':matchMedia('(pointer:coarse)').matches?'Or tap to go faster':'Or hold Space'
 if(climb||ms<0&&active)tip=active?'Keep holding':'Hold to get ready'
 else if(ms>0&&(!pressing||ms>2000))tip=state.combo>=4&&!active?'Great rhythm!':'Tap to go faster'
 if(seated&&state.d<12)tip=matchMedia('(pointer:coarse)').matches?'Drag to steer':'←  Steer  →'
 txt('driveLabel',label);txt('tip',tip)
 drive.classList.toggle('held',active)
}
// The first bot follows a novice through the opening stretch before setting its own pace.
function paceKavi(g,s,ms){
 if(s.d>6||g.paced)return
 const bot=g.list[0],user=g.list[g.me].beats
 const next=ms+195
 bot.beats=bot.beats.filter(t=>t<ms)
 if(next-(bot.beats.at(-1)??-1000)>=160)bot.beats.push(next)
 const interval=clamp(ms-(user.at(-2)??(ms-340)),260,480)
 let t=next
 while(t<g.course.limit){
  t+=Math.round((t<ms+1800?interval:347)+(Math.random()-.5)*52)
  if(t<g.course.limit)bot.beats.push(t)
 }
 if(s.d>5.6)g.paced=true
}
function honk(){
 if(!game||mode!=='race'||game.finish||horn.disabled)return
 const g=game,ms=Math.round(elapsed()),rider=g.list[g.me],arr=rider.horns
 if(!canHonk(simulate(g.list,ms,g.course)[g.me],ms)||ms-(arr.at(-1)??-9999)<850)return
 arr.push(ms);playHorn(g,g.me,ms,ms)
 if(online&&!online.busy){clearTimeout(online.poll);sync()}
}
function playHorn(g,i,stamp,ms){
 g.heard[i]=stamp;g.hornAt[i]=ms
 sfx('honk',i===g.me?1:.49,i===g.me?1:.84+(i%6)*.061)
 if(i===g.me){horn.classList.add('hoot');clearTimeout(horn.timer);horn.timer=setTimeout(()=>horn.classList.remove('hoot'),550)}
}
function steer(dir){
 const g=game
 if(!g||g.phase!==2||g.finish||mode!=='race')return false
 const me=g.list[g.me],ms=elapsed()
 if(!changeLane(me.turns,ms,dir,g.course.first+g.me,g.course))return false
 sfx('steer')
 const side=$(dir<0?'turnLeft':'turnRight')
 side.classList.add('pushed');clearTimeout(side.timer);side.timer=setTimeout(()=>side.classList.remove('pushed'),160)
 if(online&&!online.busy){clearTimeout(online.poll);sync()}
 return true
}
function steerDown(key,dir){
 if(!game||game.phase!==2||mode!=='race')return
 steering={key,dir,repeat:elapsed()+turnTime+45}
 // Accept a quick second tap even while the first lane change is animating.
 queuedTurn=steer(dir)?0:dir
}
function steerUp(key){if(steering?.key===key)steering=null}
for(const dir of [-1,1]){
 const b=$(dir===-1?'turnLeft':'turnRight')
 b.addEventListener('pointerdown',e=>{
  if(e.button!==0)return
  e.preventDefault();b.setPointerCapture(e.pointerId);steerDown(e.pointerId,dir)
 })
 b.addEventListener('click',e=>{if(!e.detail)steer(dir)})
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,e=>steerUp(e.pointerId))
 b.addEventListener('contextmenu',e=>e.preventDefault())
}
function laneGuide(g,s){
 const c=g.course,gate=c.gates[s.gates.length],lane=s.target
 $('turnLeft').classList.toggle('edge',lane===0)
 $('turnRight').classList.toggle('edge',lane===c.lanes-1)
 const code=s.gates.length+'-'+lane
 if(g.guide!==code){
  g.guide=code
  for(const [i,el] of Array.from($('lanes').children).entries()){
   el.className=(i===gate?.boost?'turbo':gate?.blocked.includes(i)?'cone':'')+(i===lane?' here':'')
  }
 }
 const label=!gate?'Finish':gate.blocked.includes(lane)?'Dodge cones':gate.boost===lane?'Boost ahead':gate.boost<lane?'← Boost':'Boost →'
 txt('guidance',label+' • '+Math.max(0,Math.ceil((gate?.d??c.length)-s.d))+' m')
}
function pressDrive(key){
 if(!game||mode!=='race'||game.finish)return
 if(!game.control.active)game.pressedAt=elapsed()
 game.control.press(key,elapsed())
}
function releaseDrive(){
 steering=drag=null;queuedTurn=0;game?.control.cancel()
 drive.classList.remove('held')
}
drive.addEventListener('pointerdown',e=>{
 if(e.button!==0)return
 e.preventDefault();unlock();drive.setPointerCapture(e.pointerId);pressDrive(e.pointerId)
 drag={key:e.pointerId,x:e.clientX,at:e.clientX}
})
function dragStep(){
 if(!drag)return
 if(game?.phase!==2||game.finish){drag.at=drag.x;return}
 const step=clamp(drive.clientWidth*.19,26,54),dx=drag.x-drag.at
 if(Math.abs(dx)<step)return
 const dir=Math.sign(dx),last=game.list[game.me].turns.at(-1)
 const target=(last==null?game.course.first+game.me:last%16)+dir
 queuedTurn=0
 if(target<0||target>=game.course.lanes)drag.at=drag.x
 else if(steer(dir))drag.at+=step*dir
}
function trackDrag(e){
 if(drag?.key!==e.pointerId)return
 drag.x=e.clientX
 dragStep()
}
// A flick may start and end between two animation frames on a phone.
drive.addEventListener('pointermove',trackDrag)
drive.addEventListener('pointerup',trackDrag)
for(const name of ['pointerup','pointercancel','lostpointercapture']){
 drive.addEventListener(name,e=>{game?.control.release(e.pointerId);if(drag?.key===e.pointerId)drag=null})
}
drive.addEventListener('contextmenu',e=>e.preventDefault())
// Keyboard and accessibility tools can generate a click without a pointer.
drive.addEventListener('click',e=>{
 if(!e.detail&&mode==='race'&&game&&!game.finish){unlock();game.control.tap(elapsed())}
})
// A second finger can honk while the first continues to hold the pedal.
horn.addEventListener('pointerdown',e=>{
 if(e.button!==0)return
 e.preventDefault();unlock();honk()
})
horn.addEventListener('click',e=>{if(!e.detail){unlock();honk()}})
window.addEventListener('keydown',e=>{
 if(e.target?.tagName==='INPUT')return
 const k=e.code
 if(k==='KeyM'&&!e.repeat)$('mute').click()
 if(k==='KeyV'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&online&&['lobby','race','results','quit'].includes(mode)){
  e.preventDefault();voice.toggle();return
 }
 if(k==='Escape'){
  if(mode==='race')$('exit').click()
  else $('back')?.click()
  return
 }
 if(mode!=='race')return
 if(turnKeys[k]||k==='Space'||k==='KeyH'||k==='KeyC')e.preventDefault()
 if(e.repeat)return
 unlock()
 if(turnKeys[k])steerDown(k,turnKeys[k])
 else if(k==='KeyH')honk()
 else if(k==='KeyC')$('camera').click()
 else if(k==='Space')pressDrive('space')
})
window.addEventListener('keyup',e=>{steerUp(e.code);if(e.code==='Space')game?.control.release('space')})
window.addEventListener('blur',releaseDrive)
document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseDrive()})
function recordCup(g,stage){
 const c=g.course,mine=stage.rows[g.me]
 if(!qualified(mine))return
 let rows
 if(online){
  rows=[...(online.history||[]),stage].map(s=>personal(s,mine.color)).filter(Boolean)
 }else{
  book=book.filter(r=>r.level!==c.id)
  book.push({...mine,level:c.id,attempt:attempts[c.id],field:g.list.length})
  write('cup',JSON.stringify(book))
  saved=c.id===levels.length?1:Math.max(c.id+1,saved)
  write('level',saved)
  rows=book
 }
 if(c.id===levels.length){
  lastCup={mode:online?'Race friends':'Quick race',rows}
  write('lastCup',JSON.stringify(lastCup))
  $('card').classList.add('wide')
  $('dashboard').innerHTML=dashboard(lastCup)
 }
}
function results(g,runs,ms,order){
 const c=g.course,final=c.id===levels.length,next=final?1:c.id+1
 if(!g.over){
  g.over=true;roll(0);music(false)
  modal('results','Finish','<div id="cupTag"></div><p id="summary"></p><div id="dashboard"></div><div id="board" class="people"></div>'+
   button('next',final?'Start a new cup':'Next level')+button('again','Race again')+button('done','Main menu','link'))
  $('next').onclick=()=>{
   if(!qualified(g.stage?.rows[g.me]))return
   if(online){$('again').disabled=$('next').disabled=true;request('next')}
   else quick(next)
  }
  $('again').onclick=()=>{
   if(online){$('again').disabled=$('next').disabled=true;request('again')}
   else quick(c.id)
  }
  $('done').onclick=home
 }
 const stage=online?online.result:(g.stage||{level:c.id,rows:standings(g.list,ms,c,g.startAt)})
 if(stage&&!g.stage){g.stage=stage;recordCup(g,stage)}
 const rows=stage?.rows,own=rows?.[g.me],pass=qualified(own),mine=!online||online.host===g.me
 const finish=own?.finish??runs[g.me].finish,rank=own?.rank??order.indexOf(g.me)+1
 txt('heading',final&&pass?'Cup complete!':!finish?'Time’s up!':ordinal(rank)+' place!')
 let note=!stage?'Waiting for final results':!pass?'Top 3 required • Level '+c.id:final?'Day 10 • '+ordinal(rank)+' place':('Up next • '+levels[next-1].name+' • '+levels[next-1].length+' m')
 if(online&&stage&&!mine)note+=pass?' • Qualified':' • Out of the cup'
 txt('cupTag',note)
 const h=own?.horns??g.list[g.me].horns.length
 txt('summary',finish?time(finish)+' • '+(own?.peak??+(runs[g.me].peak*3.6).toFixed(1))+' km/h peak • Best streak '+(own?.streak??g.best)+' • '+h+(h===1?' honk':' honks'):'The '+c.limit/1000+'-second race is over.')
 const ranks=rows?orderOf(rows.map(r=>({...r,d:r.distance}))):order
 const board=ranks.map((i,j)=>{
  const r=rows?.[i]||runs[i]
  return player(g.list[i],i,g.me,r.finish?time(r.finish):g.list[i].gone?'Left':ms>=c.limit?'DNF':Math.floor(r.d??r.distance)+' m',r.finish?ordinal(j+1):'–')
 }).join('')
 if(board!==g.board){$('board').innerHTML=board;g.board=board}
 const locked=!!online&&(!stage||!mine||!!online.pending)
 $('next').hidden=!pass||!mine
 $('next').disabled=locked
 $('again').classList.toggle('secondary',!$('next').hidden)
 $('again').disabled=locked
 txt('again',!stage?'Waiting for racers…':mine?'Race again':'Waiting for host…')
}
function frame(){
 const g=game;if(!g)return
 const ms=elapsed()
 if(mode==='race'&&!g.finish&&ms<g.course.limit)g.control.update(ms)
 if(queuedTurn&&ms-Math.floor((g.list[g.me].turns.at(-1)??0)/16)>=turnTime){
  if(steer(queuedTurn)&&steering)steering.repeat=ms+turnTime+15
  queuedTurn=0
 }
 if(steering&&ms>=steering.repeat){steer(steering.dir);steering.repeat=ms+turnTime+15}
 dragStep()
 const runs=simulate(g.list,ms,g.course),s=runs[g.me],order=orderOf(runs)
 if(online){
  g.canScore=ms>=g.course.limit||runs.every((r,i)=>r.finish||g.list[i].gone)
  // A late rival input can add a collision just before the finish line.
  if(g.finish&&!s.finish&&!online.result&&ms<g.course.limit){
   g.finish=0;g.over=false;g.board=null;screen('race');music(true)
  }
 }
 if(g.over){
  if(online)results(g,runs,ms,order)
  return
 }
 const numbers=ms<0?Math.ceil(-ms/1000):ms<670?0:-1
 if(g.count!==numbers){
  g.count=numbers
  txt('count',numbers>3?'Ready':numbers>0?String(numbers):numbers===0?'GO!':'')
  $('count').classList.remove('flash');void $('count').offsetWidth;$('count').classList.add('flash')
  if(numbers>=0&&numbers<=3)sfx(numbers?'ready':'go')
 }
 if(s.phase!==g.phase){
  g.phase=s.phase
  if(s.phase===1)sfx('climb')
  if(s.phase===2)sfx('mount')
 }
 g.best=Math.max(g.best,s.combo)
 if(performance.now()-fired>100){
  fired=performance.now();roll(s.phase===2&&!g.finish?s.v:0)
 }
 if(s.fxAt>0&&s.fxAt!==g.lastEffect){
  g.lastEffect=s.fxAt
  if(s.fade>0){sfx(s.effect==='boost'?'boost':'skid');if(s.effect==='cone')pulse()}
 }
 if(s.phase===2&&s.d-g.lastChain>.25){sfx('chain');g.lastChain=s.d}
 runs.forEach((r,i)=>{
  const p=g.list[i],stamp=p.horns.findLast(t=>t<=ms)
  if(stamp!=null&&stamp>g.heard[i]&&ms-stamp<1650&&canHonk(r,stamp))playHorn(g,i,stamp,ms)
  if(r.hit!==-1){
   const pair=r.hit+'-'+Math.min(i,r.buddy)
   if(!g.hits.has(pair)){
    const involved=i===g.me||r.buddy===g.me
    g.hits.add(pair)
    if(involved)pulse()
    if(involved||Math.abs(s.d-r.d)<3.4)sfx(r.kind==='Bubble roll!'?'boing':'skid',involved?1:.4,.94+Math.random()*.13)
   }
  }
 })
 if(!g.finish&&(s.finish||ms>=g.course.limit)){
  g.finish=ms;roll(0);music(false);sfx('finish');$('controls').hidden=true;releaseDrive()
 }
 const enableHorn=mode==='race'&&!g.finish&&canHonk(s,ms)
 if(enableHorn!==(!horn.hidden))setHorn(enableHorn)
 const horns=g.hornAt.map(t=>ms<0?0:clamp(1-(ms-t)/950))
 render(runs,ms,horns,!!s.finish)
 if(ms-g.lastStatus>=45||ms<0||g.finish||s.phase!==g.prevPhase){
  g.lastStatus=ms;g.prevPhase=s.phase
  const place=ms<=0?'–':ordinal(order.indexOf(g.me)+1)
  txt('place',place)
  txt('stage',g.finish?'Finish':s.phase===0?'Crawl':s.phase===1?'Climb':'Pedal')
  txt('clock',Math.max(0,Math.min(s.finish||ms,g.course.limit)*.001).toFixed(1)+'s')
  document.querySelector('#progress i').style.width=(100*s.d/g.course.length)+'%'
  txt('combo',s.combo>1&&!g.finish?'×'+s.combo+' STREAK':'')
  txt('feedback',g.finish?(s.finish?place+' place!':'Time’s up!'):s.hit>=0?s.kind:s.fade>0?(s.effect==='boost'?'Turbo!':'Cone bump!'):s.phase===1?'Hop on!':s.phase===2&&ms-s.m<2450?'Pedal!':'')
  $('speedo').hidden=!enableHorn
  if(enableHorn){
   laneGuide(g,s)
   const speed=s.v*3.6,ratio=clamp(speed/16)
   txt('speedValue',speed.toFixed(1))
   $('arc').setAttribute('stroke-dasharray',(100*ratio)+' 100')
   $('needle').setAttribute('transform','rotate('+(-109+218*ratio)+' 20 22)')
  }
  if(mode==='race'&&!g.finish)showDrive(s,ms)
 }
 if(g.finish&&ms-g.finish>1450)results(g,runs,ms,order)
}
function animate(now){
 if(game&&(!game.over||online&&now-(game.lastDraw??0)>350)){
  game.lastDraw=now;frame()
 }
 requestAnimationFrame(animate)
}
requestAnimationFrame(animate)
if(linkOK(query))form(query)
else if(query)toast('Invalid room link. Create a room to race friends.')
