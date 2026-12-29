import {courseFor,levels} from './circuit.js'
import {qualified,M} from './physics.js?v=7'
export function elapsedTime(ms){
 const t=Math.round(ms/10)
 return (t>=6000?Math.floor(t/6000)+'m ':'')+((t%6000)/100).toFixed(2)+'s'
}
export const place=n=>String(n)+(['th','st','nd','rd'][n]||'th')
export function personal(stage,color){
 const row=stage.rows.find(r=>r.color===color)
 return row&&{...row,attempt:stage.attempt,level:stage.level,field:stage.rows.length}
}
export function totals(rows){
 const records=rows.filter(r=>r&&qualified(r))
 const sum=key=>records.reduce((total,r)=>total+r[key],0)
 return {total:sum('finish'),wins:records.filter(r=>r.rank===1).length,km:sum('distance')/1000,
  top:Math.max(0,...records.map(r=>r.peak)),races:records.length,horns:sum('horns'),turns:sum('turns'),
  skids:sum('skids'),rolls:sum('rolls'),boosts:sum('boosts'),cones:sum('cones'),attempts:sum('attempt'),
  streak:Math.max(0,...records.map(r=>r.streak)),crawl:sum('crawl')}
}
const safe=v=>String(v).replace(/[&<>"']/g,ch=>'&#'+ch.charCodeAt(0)+';')
function endTime(t){
 return new Date(t).toLocaleString(undefined,{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'})
}
export function dashboard(book){
 const {rows,mode}=book,tot=totals(rows),final=rows.find(r=>r?.level===levels.length)
 const metric=(label,value)=>'<div><b>'+safe(value)+'</b><small>'+label+'</small></div>'
 const list=levels.map((spec,i)=>{
  const r=rows.find(x=>x?.level===i+1)
  const c=courseFor(i+1)
  const label='<img alt="" src="/trikes/'+c.art+'.webp"><div>'+c.name+'<small>Day '+c.id+' • '+c.length+' m</small></div>'
  if(!r)return '<div class="leg missing">'+label+'<small>Earlier version</small></div>'
  return '<details><summary class="leg">'+label+'<span class="place'+r.rank+'">'+place(r.rank)+'</span><b>'+elapsedTime(r.finish)+'</b></summary>'+
   '<div class="splits"><b>Finished '+endTime(r.end)+'</b><br>'+place(r.rank)+' of '+r.field+' • '+r.attempt+' '+(r.attempt===1?'attempt':'attempts')+
   '<br>Crawl '+c.crawl+' m in '+elapsedTime(r.crawl)+' • Climb '+elapsedTime(M)+'<br>Ride '+(c.length-c.crawl).toFixed(1)+' m in '+elapsedTime(Math.max(0,r.finish-r.crawl-M))+
   '<br>Top '+r.peak.toFixed(1)+' km/h • '+r.turns+' turns • '+r.streak+' best streak<br>'+r.boosts+' boosts • '+r.cones+' cones • '+r.horns+' honks<br>'+r.crashes+' crashes • '+r.skids+' skids • '+r.rolls+' rolls</div></details>'
 }).join('')
 return '<div class="cupReport"><div class="goldline">'+safe(mode)+' • '+safe(final.name||'You')+'</div>'+
  '<div class="finishTime">Finished '+endTime(final.end)+'</div><div class="metrics">'+
  metric('Race time',elapsedTime(tot.total))+metric('Top speed',tot.top.toFixed(1)+' km/h')+metric('Distance',Math.round(tot.km*1000)+' m')+
  metric('Wins',tot.wins)+metric('Attempts',tot.attempts)+metric('Best streak',tot.streak)+'</div>'+
  '<div class="runs">'+tot.boosts+' boosts • '+tot.cones+' cones • '+tot.horns+' honks<br>'+tot.turns+' turns • '+(tot.skids+tot.rolls)+' crashes<br>'+tot.skids+' skids • '+tot.rolls+' rolls</div>'+
  (tot.races<levels.length?'<p>Totals include the '+tot.races+' races saved after this update.</p>':'')+
  '<h3>Race by race</h3><small>Tap a track for times and stats</small><div class="legs">'+list+'</div></div>'
}
