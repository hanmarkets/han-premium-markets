if(location.pathname==='/trade'){
 const find=s=>document.querySelector(s), grid=document.createElement('div');
 grid.className='han-grid';
 const chart=find('#terminal');
 chart.before(find('.desk'),grid);
 grid.innerHTML='<aside class="pair-list"><b>Spreads</b></aside><aside class="order"><h2>Order ticket</h2></aside>';
 const pairs=grid.firstChild,order=grid.lastChild;
 for(const key of ['BTC','ETH','XRP','DOGE','ETH-BTC','XRP-BTC','DOGE-BTC']){
 const a=document.createElement('a');
 a.href='/trade?pair='+key;
 a.textContent=key.includes('-')?key.replace('-',' / '):'SOL / '+key;
 if(key===(new URLSearchParams(location.search).get('pair')||'BTC'))a.setAttribute('aria-current','page');
 pairs.append(a);
 }
 order.before(chart);
 const claim=find('[data-action=claim]');
 order.append(find('#market').parentElement,find('[data-action=inspect]'),find('#proof'),find('#summary'),find('[data-action=long]'),find('[data-action=short]'),claim,find('#trade-status'),claim.nextElementSibling);
}
window.addEventListener('seoul-market-inspected',({detail})=>{
 for (const [side,mask] of [['long',1],['short',2]]) {
 const button=document.querySelector('[data-action='+side+']');
 if(button)button.hidden=Date.now()>=detail.expiry*1000||Boolean(detail.funded&mask);
 }
});
