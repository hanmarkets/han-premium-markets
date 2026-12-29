import {forecast,adjusted} from './predict.mjs'
const $=id=>document.getElementById(id),pct=x=>(100*x).toFixed(1)+'%',range=c=>c.map(pct).join(' – '),clock=t=>new Date(t).toISOString().slice(5,16).replace('T',' ')+' UTC'
let archive,book
function draw(){
 const now=Date.now(),s=$('asset').value,rows=archive?.forecastRows
 const f=rows&&!archive.stale&&forecast(rows,s,now)
 $('output').replaceChildren()
 if(!f){$('status').textContent='Forecast unavailable. Waiting for a current close and 48 complete historical examples.';return}
 const {point:{time,x},p,ci,hits,tests,up,accuracyCI}=f
 $('status').textContent=s+' · '+clock(time)+' to '+clock(time+3600000)+' · FX reference '+rows.at(-1).fxDate
 const q=adjusted(p,book,now),n=tests.length
 $('output').innerHTML=`<div class="grid">${[p,1-p].map((v,i)=>`<article><div class="line"><h2>${i?'Compression':'Expansion'}</h2><span class="big">${pct(v)}</span></div><div class="bar" style="background:#dedede"><div style="width:${v*100}%;background:${i?'#be3849':'#0047a0'}"></div></div><small>95% interval　${range(i?[1-ci[1],1-ci[0]]:ci)}</small></article>`).join('')}</div>
<section><h2>What matched?</h2><p>The premium rose in ${up} of 30 similar hours and fell in ${30-up}.</p>
<p>Premium ${x[0].toFixed(3)}%　 /　 Hourly move ${x[1].toFixed(3)} pp　 /　 6h volatility ${x[3].toFixed(3)} pp　 /　 6h FX change ${x[4].toFixed(3)}%</p></section>
${s==='SOL'?`<section><h2>Live depth adjustment</h2><p>${q===null?'Fresh order books unavailable. Showing historical estimates only.':pct(q)+' expansion · '+pct(1-q)+' compression'}</p><small>${q===null?'': 'Upbit '+book.a.imbalance.toFixed(1)+'% · Coinbase '+book.b.imbalance.toFixed(1)+'% imbalance · '}Experimental · Excluded from historical accuracy</small></section>`:''}
<section><h2>Walk-forward accuracy</h2>${n>=30?`<p class="big">${pct(hits/n)}　<small>${hits} of ${n} directional calls</small></p><p>95% interval　${range(accuracyCI)}</p><div class="heat">${tests.map(t=>`<i style="flex:1;background:${t.correct?'#0047a0':'#be3849'}" title="${clock(t.time)} · ${pct(t.p)} expansion · actual ${t.y?'rise':'fall'}"></i>`).join('')}</div><small>Blue correct · Red incorrect · Oldest to newest · Historical model only</small>`:`<p>${n} of 30 required calls available.</p>`}</section>`
}
async function get(url){try{const res=await fetch('/api/'+url,{signal:AbortSignal.timeout(9000)});if(res.ok)return await res.json()}catch{}}
let busy=false
async function refresh(){
 if(busy)return
 busy=true
 try{[archive,book]=await Promise.all([get('korea-5'),get('order-flow')]);draw()}finally{busy=false}
}
$('asset').onchange=draw;$('refresh').onclick=refresh
refresh()
setInterval(()=>{if(!document.hidden)refresh()},20000)
setInterval(()=>{if(book&&Date.now()-book.time>=30000){book=null;draw()}else if(archive?.forecastRows?.at(-1)?.time<Math.floor(Date.now()/3600000)*3600000&&$('output').children.length)draw()},1000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden){draw();refresh()}})
