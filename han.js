const list=['SOL','BTC','ETH','XRP','DOGE'];
const signed=n=>(n>0?'+':'')+n.toFixed(2);
const fmt=(n,places)=>n.toLocaleString('en-US',{maximumFractionDigits:places});
const target=document.getElementById('feed');
function display(prices={}){
 const rows=list.map((s,i)=>{
 const q=prices[s],link='/trade?pair='+(i===0?'BTC':i===1?'BTC':s+'-BTC');
 const asset='<a class="asset" href="'+link+'"><i>'+['≋','₿','♦','Ⅹ','Ð'][i]+'</i>'+s+'</a>';
 const premium=q?'<b class="'+(q.premium>=0?'positive':'negative')+'">'+signed(q.premium)+'%</b>':'—';
 const spread=q&&prices.BTC&&s!=='BTC'?'<a href="'+link+'">'+signed(q.premium-prices.BTC.premium)+' pp</a>':'—';
 return ['<div>'+asset+premium+'</div>','<tr><td>'+asset+'</td><td>'+(q?'₩'+fmt(q.krw,3):'—')+'</td><td>'+(q?'$'+fmt(q.usd,5):'—')+'</td><td>'+premium+'</td><td>'+spread+'</td></tr>']
 });

 document.querySelector('tbody').innerHTML=rows.map(r=>r[1]).join('');
}
display();
async function refreshHan(){
 try{
 const res=await fetch('/api/market',{cache:'no-store'});
 if(!res.ok)throw Error();
 const {prices,time,rate,fxDate,stale}=await res.json();
 display(prices);window.dispatchEvent(new CustomEvent('hanquotes',{detail:{prices,rate,fxDate,stale}}));
 target.textContent=(stale?'Delayed · ':'As of ')+new Date(time).toLocaleTimeString('en-GB',{timeZone:'Asia/Seoul'})+' KST · USD/KRW '+fmt(rate,2)+' · FX reference '+fxDate;
 }catch{display();window.dispatchEvent(new CustomEvent('hanquotes'));target.textContent='Quotes unavailable. Retrying automatically.'}
 setTimeout(refreshHan,15000);
}
const el=s=>document.querySelector(s),stage=el('.folio'),canvas=el('#figure'),c=canvas.getContext('2d');
const titles=['Price formation','Premium by asset','Exchange orbits','Relative spreads','Market atlas'];
const routes=[['Fair value','/fair-value'],['Liquidation radar','/liquidations'],['Order flow','/order-flow'],['HAN Korea 5','/korea-5'],['$HAN Economic Flywheel','/trade#han-rewards'],['Markets','/markets'],['Trade','/trade'],['Positions','/markets#positions'],['Rates','/#rates'],['Research','/markets#research'],['Settlement','/settlement'],['Replay','/settlement-replay'],['Launchpad · GIWA testnet','/launchpad'],['X · @han_markets','https://x.com/han_markets'],['GitHub','https://github.com/hanmarkets/han-premium-markets']];
const dialog=document.createElement('dialog');
document.body.append(dialog);
function openPanel(search){
 dialog.className=search?'finder':'directory';
 dialog.innerHTML=(search?'<input aria-label="Find a page" placeholder="hanmarkets/" autocomplete="off">':'<img src="/han.svg" width="32" alt=""><button aria-label="Close">×</button>')+'<nav></nav>';
 const nav=dialog.querySelector('nav');
 function filter(q=''){
 nav.replaceChildren();
 for(const [name,url] of routes.filter(([name])=>name.toLowerCase().includes(q.toLowerCase()))){
 const a=document.createElement('a');a.href=url;if(url.startsWith('https://')){a.target='_blank';a.rel='noopener noreferrer'}a.textContent=name;a.onclick=()=>dialog.close();
 if(search){const path=document.createElement('small');path.textContent=a.target?new URL(url).hostname:url;a.append(path)}
 nav.append(a)
 }
 if(!nav.children.length)nav.textContent='No matching pages';
 }
 filter();dialog.showModal();
 if(search){const field=dialog.querySelector('input');field.oninput=()=>filter(field.value);field.onkeydown=e=>{if(e.key==='Enter')nav.querySelector('a')?.click()}}
 else dialog.querySelector('button').onclick=()=>dialog.close();
}
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
el('.mkey').onclick=()=>openPanel(false);el('.fkey').onclick=()=>openPanel(true);
let page=0,t=0,quotes,frame=0;
const speed=el('.speed input');
if(matchMedia('(prefers-reduced-motion: reduce)').matches)speed.value=0;
function choose(i){
 page=i;t=0;
 el('.speed').hidden=i!==0;
 el('#caption').textContent=titles[i]+' ↗';
 el('#caption').href=['/markets','/#rates','/#prices','/trade','/markets#research'][i];
 [...el('.pages').children].forEach((b,j)=>{b.textContent=j===i?'[ ]':'['+(j+1)+']';b.setAttribute('aria-current',j===i?'true':'false')});
}
titles.forEach((label,i)=>{const b=document.createElement('button');b.ariaLabel=label;b.onclick=()=>choose(i);el('.pages').append(b)});
choose(0);
document.addEventListener('keydown',e=>{
 if(dialog.open||e.metaKey||e.ctrlKey||e.altKey||e.target.matches('input,textarea,select'))return;
 const key=e.key.toLowerCase();
 if(['m','f'].includes(key)){e.preventDefault();openPanel(key==='f')}
 if(scrollY<100){if(/^[1-5]$/.test(key))choose(+key-1);if(key==='arrowright'||key==='arrowleft')choose((page+(key==='arrowright'?1:4))%5)}
});
let wheel=0,sy,sx;
stage.onwheel=e=>{
 if(stage.clientWidth<=850||scrollY>0||dialog.open||e.ctrlKey||!e.deltaY)return;
 const now=Date.now();
 if(now-wheel<450){e.preventDefault();return}
 if(page===4&&e.deltaY>0||page===0&&e.deltaY<0)return;
 e.preventDefault();if(Math.abs(e.deltaY)>4){choose(Math.max(0,page+Math.sign(e.deltaY)));wheel=now}
};
stage.ontouchstart=e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY};
stage.ontouchend=e=>{const dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>55&&Math.abs(e.changedTouches[0].clientY-sy)<45&&!e.target.matches('input'))choose((page+(dx<0?1:4))%5)};
window.addEventListener('hanquotes',e=>{quotes=e.detail;el('#readings').textContent=quotes?(quotes.stale?'Delayed':'Upbit × Coinbase')+' · FX '+quotes.fxDate:'Feed unavailable'});
refreshHan();
function line(...points){c.beginPath();points.forEach(([x,y])=>c.lineTo(x,y));c.stroke()}
function label(str,x,y,size=12){c.font=size+'px Plex,monospace';const half=canvas.clientWidth/2-16;
 const edge=Math.max(0,half-c.measureText(str).width/2);
 c.fillText(str,Math.max(-edge,Math.min(edge,x)),y,half*2)}
const ink='#142e56',red='#c63647',blue='#0047a0',muted='#64748b';
const palette=[red,muted,blue];
function draw(now){
 requestAnimationFrame(draw);
 if(now-frame<32||scrollY>innerHeight){return}
 t+=Math.min(now-frame,80)/1000*speed.value/48;frame=now;
 const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio,2);
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
 c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);const mobile=w<=850, room=h-198;
 const center=page===0?186:page===4?h/2-30:h/2-12;
 c.translate(w/2,mobile?center:h*.49);
 c.textAlign='center';c.strokeStyle=ink;c.lineWidth=1;c.fillStyle=ink;
 if(!quotes){label(el('#readings').textContent||'Reading markets…',0,0);return}
 const {prices:p,rate}=quotes;
 const vals=list.map(k=>p[k].premium),max=Math.max(.001,...vals.map(Math.abs));
 const r=mobile?Math.min((w-44)/2.1,(room-42)/2.1):Math.min(w*.38,h*.32);
 if(page===0){
 const k=list[Math.floor(t/6)%5],q=p[k],a=Math.min(1,(t%6)/3);
 const entries=[['Upbit','₩'+fmt(q.krw,4)],['USD/KRW',fmt(rate,2)],['Coinbase','$'+fmt(q.usd,5)]];
 const span=Math.min(232,w*.30);
 entries.forEach(([name,v],i)=>{
 const x=(i-1)*span;c.strokeStyle=c.fillStyle=palette[i];c.lineWidth=1.4;
 label(name,x,-75,11);label(v,x,-52,w<720?Math.min(13,w*.035):16);
 c.beginPath();c.moveTo(x,-36);c.bezierCurveTo(x,15,0,-15,0,42);c.stroke();
 const b=(a+i*.14)%1;c.fillRect(x*(1-3*b*b+2*b*b*b)-2,-38+105*b-135*b*b+108*b*b*b,4,4)
 });
 c.fillStyle=ink;c.font=(w<720?Math.min(27,w*.073):38)+'px Reader,serif';c.fillText(k+' premium   '+signed(q.premium)+'%',0,88,w-40);
 }else if(page===1){
 const step=r*.42;
 vals.forEach((v,i)=>{c.strokeStyle=i%2?blue:red;const x=(i-2)*step,y=-v/max*r*.8*(.95+.05*Math.cos(t+i));
 line([x-step*.3,0],[x-step*.3,y],[x,y-step*.13],[x+step*.3,y],[x+step*.3,0],[x,step*.13],[x-step*.3,0]);line([x,step*.13],[x,y+step*.13],[x-step*.3,y]);line([x,y+step*.13],[x+step*.3,y]);label(list[i],x,r*.96);label(signed(v)+'%',x,r*.96+19,w<720?10:12)})
 }else if(page===2){
 c.setLineDash([1,3]);
 vals.forEach((v,i)=>{c.strokeStyle=i%2?blue:red;const angle=i*.62+t*.09;c.beginPath();c.ellipse(0,0,r,r*(.22+.15*i),angle,0,Math.PI*2);c.stroke();
 const u=t*.32+i*1.25,x=r*Math.cos(u),y=r*(.22+.15*i)*Math.sin(u),X=x*Math.cos(angle)-y*Math.sin(angle),Y=y*Math.cos(angle)+x*Math.sin(angle);c.fillRect(X-2,Y-2,4,4);label(list[i]+' '+signed(v)+'%',Math.max(47-w/2,Math.min(w/2-47,X)),Y-9,10)})
 }else if(page===3){
 const dif=vals.map(v=>v-vals[1]),peak=Math.max(.001,...dif.map(Math.abs));
 line([0,-r],[0,r]);dif.forEach((v,i)=>{c.strokeStyle=c.fillStyle=v>0?red:v<0?blue:ink;const y=(i-2)*r*.4,x=r*v/peak;line([0,y],[x,y]);c.fillRect(x-3,y-3,6,6);label(list[i]+' − BTC  '+signed(v)+' pp',x*.49,y-12,11)})
 }else{
 const z=r*1.05;
 vals.forEach((v,i)=>{for(let j=0;j<64;j++){c.fillStyle=(i%2?'rgba(0,71,160,':'rgba(198,54,71,')+(.1+.78*Math.abs(v)/max*(.5+.5*Math.sin(j*.15+i+t)))+')';c.fillRect(-z+i*z*.4,-z+j*z/32,z*.4-2,z/32)}c.fillStyle=ink;label(list[i],(i-2)*z*.4,z+22);label(signed(v)+'%',(i-2)*z*.4,z+39,10)})
 }
}
requestAnimationFrame(draw);
