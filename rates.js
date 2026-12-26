(()=>{
 const host=document.querySelector('.front #guide')||document.querySelector('html:not([data-page]) #terminal .hero');
 if(!host)return;
 const panel=document.createElement('section');
 panel.className='rates';panel.id='rates';
 panel.innerHTML=`<div class="eyeline">KRW / USD　·　Implied rates</div>
 <h2>What does a dollar cost?</h2>
 <p>Divide the Upbit price in won by the Coinbase price in dollars. Choose an asset to see how its implied rate compares with the daily FX reference.</p>
 <div class="ranking"></div><div class="calc">
 <label>Amount in USD<input type="number" min="0" max="1000000000" step="any" value="1000"></label>
 <div><small>FX reference</small><strong id="refWon">—</strong></div>
 <div><small id="basisName">Asset rate</small><strong id="assetWon">—</strong></div>
 <div><small>Difference</small><strong id="gapWon" aria-live="polite">—</strong></div></div>
 <p class="fine">Waiting for market data</p>`;
 if(host.id==='guide')host.before(panel);else host.append(panel);
 let chosen='SOL',snapshot;
 const $=s=>panel.querySelector(s),won=x=>'₩'+x.toLocaleString('en-US',{maximumFractionDigits:2});
 function calc(){
 const input=$('input'),n=input.valueAsNumber;
 const q=snapshot?.prices[chosen],valid=q&&input.validity.valid&&Number.isFinite(n);
 $('#basisName').textContent=chosen+' implied';
 $('#refWon').textContent=valid?won(n*snapshot.rate):'—';
 $('#assetWon').textContent=valid?won(n*q.krw/q.usd):'—';
 $('#gapWon').textContent=valid?won(n*(q.krw/q.usd-snapshot.rate)):'—';
 }
 $('input').oninput=calc;
 function render(data){
 snapshot=data;
 if(!data){$('.fine').textContent='Rates unavailable. Retrying…';$('.ranking').replaceChildren();calc();return}
 const rows=Object.entries(data.prices).sort((a,b)=>b[1].premium-a[1].premium);
 const peak=Math.max(.01,...rows.map(([,q])=>Math.abs(q.premium)));
 for(const [k,q] of rows){
 let btn=$('[data-coin="'+k+'"]');
 if(!btn){btn=document.createElement('button');btn.type='button';btn.dataset.coin=k;btn.onclick=()=>{chosen=k;render(snapshot)};$('.ranking').append(btn)}
 btn.style.order=rows.findIndex(([s])=>s===k);
 btn.setAttribute('aria-pressed',chosen===k);
 btn.innerHTML='<b>'+k+'</b><span>'+won(q.krw/q.usd)+'</span><i><em></em></i><b>'+(q.premium>0?'+':'')+q.premium.toFixed(3)+'%</b>';
 const bar=btn.querySelector('em');bar.style.width=49*Math.abs(q.premium)/peak+'%';bar.style[q.premium>=0?'left':'right']='50%';if(q.premium<0)bar.style.background='#0047a0';
 }
 $('.fine').textContent=(data.stale?'Delayed · ':'')+'FX '+won(data.rate)+' · '+data.fxDate+' · Indicative only, before fees.';
 calc();
 }
 window.addEventListener('hanquotes',e=>render(e.detail));
})();
