(()=>{
const panel=document.querySelector('#panel'), toast=document.querySelector('#toast')
let id=new URLSearchParams(location.search).get('room'),key=sessionStorage.broKey ||=crypto.randomUUID(),g,busy=false,until=0,prev='',timer
const button=(op,t,c='')=>'<button class="'+c+'" data-op="'+op+'">'+t+'</button>'
const cast=['Kavi','Nethmi','Dilan','Tharu','Ravi','Nila']
let actor=Number(localStorage.galleActor)||0
const portrait=n=>'<img class="face" alt="'+cast[n]+'" src="/actor'+n+'.webp">'
const face=i=>portrait(g.players[i].actor)
const places=['Red tuk','Palm','Thambili','Fishing boat','Tea shop','Umbrella','Banana tree','Red bus','Baskets','Lighthouse','Green tuk','Cottage','Crates','Flowers','Ice cream','Beach hut']
function msg(t){toast.textContent=t;clearTimeout(timer);timer=setTimeout(()=>toast.textContent='',2700)}
function home(){
panel.innerHTML='<h1>Galle Hideout</h1><p>හැංගිමුත්තං • Hide and seek by the sea</p><small>Choose your character</small><div class="cast">'+cast.map((n,i)=>'<button data-actor="'+i+'" aria-pressed="'+(actor===i)+'">'+portrait(i)+n+'</button>').join('')+'</div><input maxlength="14" id="nick" placeholder="Your nickname" aria-label="Your nickname">'+(id?button('join','Join friends →')+button('exit','Back to home','link'):button('create','Create a room →')+button('solo','Try solo with 5 bots','blue'))+'<small>2–10 players • 45 seconds</small><a href="/trikes.html" style="display:block;margin-top:12px;color:#a5290e">BinkyBoost • 3D Racing</a><a href="/village.html" style="display:block;margin-top:13px;color:#057474">Explore Galle Bay in 3D ↗</a>'
document.querySelector('#nick').value=localStorage.broName||''
}
const bush=i=>'<img alt="" class="prop" style="animation-delay:-'+(i*.41)+'s" src="/spot'+i+'.webp">'
function render(){
const {players:ps,phase,host,you,solo,taps,done,row}=g,me=ps[you],lobby=phase==='lobby',end=phase==='results'
document.querySelector('main').className='play'
let html=''
if(lobby||end){
let list=end?[...ps].sort((a,b)=>b.score-a.score):ps
html='<h1>'+(end?(list[0].score===me.score?'You’re on top!':list[0].name+' leads!'):'Island lobby')+'</h1><p>'+(end?'One point for each friend found.':ps.length+'/10 players • '+(host?'Invite friends before starting.':'Waiting for the host to start.'))+'</p>'
if(lobby&&!solo)html+=button('share','Share room link ↗')+button('copy','Copy invitation link','link')
html+='<div class="list">'+list.map(p=>'<div class="person">'+face(p.i)+p.name+(p.i===you?' (you)':'')+'<span>'+(end?p.score+' found · #'+(p.spot+1):p.i===0?'Host':'Ready')+'</span></div>').join('')+'</div>'
if(host)html+=end?button('again','Back to lobby','blue'):ps.length>1?button('start','Start round →','blue'):'<p>One more player needed</p>'
else if(end)html+='<p>Waiting for the next round…</p>'
}else{
let hide=phase==='hide'
html='<div class="stats"><span>Round '+g.round+'</span><b id="clock"></b><span>'+(hide?ps.filter(p=>p.ready).length+'/'+ps.length+' hidden':me.score+'/'+(ps.length-1)+' found')+'</span></div><h1>'+(hide?(me.ready?'You’re hidden!':'Pick a hiding spot'):done?'Search complete!':'Find your friends')+'</h1><p>'+(hide?(me.ready?'Waiting for everyone to hide…':'Tap one place to hide. Friends can share it.'):done?'Waiting for the others…':((me.called?14:12)-taps.length)+' taps left • '+(row>=0?'Check the outlined row!':'Tap a place to search.'))+'</p><div class="grid">'
for(let i=0;i<16;i++){
let f=ps.filter(p=>p.spot===i&&p.i!==you),hit=f.length>0,seen=taps.includes(i),own=me.spot===i
html+='<button aria-label="'+places[i]+'" data-tile="'+i+'" class="tile '+(hit||hide&&own?'hit':!seen&&Math.floor(i/4)===row?'hint':'')+'">'+(hit?face(f[0].i)+'<em>'+f[0].name+(f.length>1?' +'+(f.length-1):'')+'</em>':hide&&own?face(you)+'<em>You</em>':seen?'×':bush(i)+'<em>'+(own?'You':places[i])+'</em>')+'</button>'
}
html+='</div>'
if(!hide){
const calls=ps.filter(p=>p.shout>=0)
if(calls.length)html+='<div class="call">'+calls.map(p=>p.name+' • අඩෝ! Row '+(p.shout+1)).join(' / ')+'</div>'
if(!me.called&&!done)html+=button('call','Ado!  +2 taps','risk')+'<div class="note">Everyone sees your row for 6 seconds.</div>'
}
html+='<small>'+(solo?'Practice':'Live room')+' • '+me.name+'</small>'
}
panel.innerHTML=html+button('exit','Leave room','link');clock()
}
function clock(){let c=document.querySelector('#clock');if(c)c.textContent=Math.max(0,Math.ceil((until-Date.now())/1000))+'s'}
async function send(op,tile){
if(busy)return
busy=true
try{
let name=document.querySelector('#nick')?.value.trim()
if(name)localStorage.broName=name
let res=await fetch('/api/play',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:op==='solo'?'create':op,id,key,tile,name,actor,solo:op==='solo'})})
if(!res.ok)throw Error()
let v=await res.json()
if(v.error){msg(v.error);if(op==='poll'){g=null;home()}return}
if(!g)history.replaceState(null,'','/?room='+id)
if(op==='call'&&v.players[v.you].called)msg('අඩෝ! Two extra taps!')
if(op==='tap'&&v.taps.includes(tile)){
let caught=v.players.filter(p=>p.i!==v.you&&p.spot===tile)
if(caught.length&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
const rect=panel.querySelector('[data-tile="'+tile+'"]')?.getBoundingClientRect()
if(rect){
const a=document.createElement('div');a.className='reveal';a.innerHTML=portrait(caught[0].actor)+'<strong>අහු වුණා!</strong>'
document.body.appendChild(a)
let x=rect.left+rect.width/2-innerWidth/2,y=rect.top+rect.height/2-innerHeight/2
a.animate([{transform:'translate('+x+'px,'+y+'px) scale(.25)',opacity:0},{offset:.32,transform:'translateY(-14px) scale(1.12) rotate(-7deg)',opacity:1},{offset:.72,transform:'rotate(4deg)',opacity:1},{transform:'translateY(-70px) scale(.84)',opacity:0}],{duration:930,easing:'ease-out',fill:'forwards'}).onfinish=()=>a.remove()
}}
msg(caught.length?'Found '+caught.map(p=>p.name).join(', ')+'!':['අයියෝ! Just a coconut!','Wrong stop, machan!','Only my slippers!'][tile%3])
}
g=v;until=Date.now()+v.left
let token=JSON.stringify({...v,left:0})
if(token!==prev){prev=token;render()
if(op==='tap'&&v.phase==='seek'&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
let card=panel.querySelector('[data-tile="'+tile+'"]')
card?.animate([{transform:'scale(.72) rotate(-9deg)'},{transform:'scale(1.15) rotate(5deg)'},{transform:'none'}],{duration:430})
}}
}catch{msg('Connection interrupted. Please retry.')}finally{busy=false}
}
panel.onclick=async e=>{
const b=e.target.closest('button');if(!b)return
if(b.dataset.actor!==undefined){actor=+b.dataset.actor;localStorage.galleActor=actor;panel.querySelectorAll('[data-actor]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));return}
let {op,tile}=b.dataset
if(op==='exit'){if(g)await fetch('/api/play',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'leave',id,key})}).catch(()=>{});location.assign('/');return}
if(op==='share'||op==='copy'){
try{if(op==='share'&&navigator.share)await navigator.share({title:'Trust Me Bro!',text:'Come find me on Peekaboo Island!',url:location.href})
else{await navigator.clipboard.writeText(location.href);msg('Link copied! Send it to your friends.')}}catch(err){if(err.name!=='AbortError')prompt('Copy this room link',location.href)}return}
if(busy){if(op||tile!==undefined)setTimeout(()=>{if(b.isConnected)b.click()},90);return}
if(tile!==undefined){if(g.phase==='hide'&&!g.players[g.you].ready)send('hide',+tile);else if(g.phase==='seek'&&!g.done&&!g.taps.includes(+tile))send('tap',+tile);return}
if(op==='solo'||op==='create')id=crypto.randomUUID()
send(op)
}
home();setInterval(clock,200);setInterval(()=>{if(g&&!document.hidden&&(!g.solo||g.phase==='seek'||g.phase==='hide'))send('poll')},1300)
})()
