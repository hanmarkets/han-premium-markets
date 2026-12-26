import { HAN, quote } from './han-economy.mjs';
import { createLockClient } from './han-lock.js';
import { cash, payout } from './exit-math.js';
import { usdc } from './spread-vaults.js';
import { phantom, connectWallet } from './wallet.js';

const policy = { standardBps:50, discountedBps:25, reserveBps:5000, threshold:50000n, reserve:'ATxfT4eeAWAmoUAQkH945udZAUptNqtwT7HY2HG8aNU' };
const units = policy.threshold * 1000000n;
const active = Boolean(policy.reserve);
const get = id => document.getElementById('han-' + id);
const format = amount => usdc(amount).replace('USDC','HAN');

export function mountRewards({rpc,account,token,associated,mint,ata,createAta,send}) {
  const {PublicKey,TransactionInstruction} = solanaWeb3;
  const lock = createLockClient({rpc,account,token,associated});
  const han = new PublicKey(HAN);
  const status = get('status');
  if (location.hash === '#han-rewards') {
    get('rewards').scrollIntoView({block:'start'});
  }
  const storage = wallet => 'han-escrow:' + wallet;
  let round, position, timer;
  let alignPanel = location.hash === '#han-rewards';
  const eligible = pos => pos?.remaining >= units && pos.now >= pos.start && pos.now < pos.unlock;
  get('policy').textContent = (active ? 'Matching fee' : 'Preview only · Trading remains free. Proposed matching fee') +
    ' ' + policy.standardBps/100 + '% of collateral, or ' + policy.discountedBps/100 + '% with ' +
    format(units) + ' locked for seven days. The first deposit is fee-free.';
  get('revenue').textContent = 'On matches submitted through Han, the first side receives ' + (100-policy.reserveBps/100) +
    '% of the matching fee. The other '+ policy.reserveBps/100 + '% funds wallet-approved HAN buybacks and burns.' +
    (active ? ' Reserve wallet: '+policy.reserve : ' Waiting for reserve configuration.');
  get('swap').href = 'https://jup.ag/swap/'+mint+'-'+HAN;
  function display(id, rows) {
    get(id).replaceChildren(...rows.map(([label,value])=>{
      const item=document.createElement('div');
      const title=document.createElement('dt'), description=document.createElement('dd');
      title.textContent=label;
      description.textContent=value;
      item.append(title,description);
      return item;
    }));
  }
  function render() {
    get('insights').hidden = !eligible(position) || !round;
    get('admin').hidden = !active || phantom?.publicKey?.toBase58() !== policy.reserve;
    get('lock').hidden = !active || !position || !!position.remaining;
    get('release').hidden = !position?.remaining || position.now < position.unlock;
    if (!round) return;
    const long = round.funded !== 1;
    const amount = payout(round.strike,round.contracts,long);
    const normal = quote(amount,false,true,policy);
    const discounted = quote(amount,true,true,policy);
    display('breakdown',[[round.pair+' · Example '+(long?'long':'short')+' match',usdc(amount)],
      ['Standard fee',usdc(normal.fee)],['Staker fee',usdc(discounted.fee)],
      ['Provider · standard',usdc(normal.reward)],['Buyback reserve · standard',usdc(normal.reserve)]]);
    if (eligible(position)) {
      display('scenarios',[-100,-50,0,50,100].map(move=>{
        const tick=Math.max(-500,Math.min(500,round.strike+move));
        const delta=payout(tick,round.contracts,true)-payout(round.strike,round.contracts,true);
        return [(tick/100).toFixed(2)+' pp', (delta<0n?'−':'+')+usdc(delta<0n?-delta:delta)];
      }));
    } else get('scenarios').replaceChildren();
  }
  window.addEventListener('seoul-market-inspected', e=>{round=e.detail;render();if(alignPanel){alignPanel=false;get('rewards').scrollIntoView({block:'start'})}});
  window.addEventListener('seoul-market-unavailable',()=>{round=null;get('breakdown').replaceChildren();render()});
  function clear(){
    position=null;
    clearTimeout(timer);
    get('address').value='';
    status.textContent='Check wallet to refresh eligibility.';
    render();
  }
  phantom?.on('accountChanged',clear);
  phantom?.on('disconnect',clear);
  get('address').oninput=()=>{position=null;render()};
  async function check(owner) {
    const address=get('address').value.trim() || localStorage.getItem(storage(owner));
    const pos=await lock.read(owner,address);
    if(!phantom?.publicKey?.equals(owner))throw Error('Wallet changed. Check again.');
    if(address){
      get('address').value=address;
      localStorage.setItem(storage(owner),address);
    }
    position=pos;
    clearTimeout(timer);
    if(eligible(pos)) timer=setTimeout(clear,(pos.unlock-pos.now)*1000);
    status.textContent=format(pos.available)+' available'+(pos.remaining?' · '+format(pos.remaining)+' locked until '+new Date(pos.unlock*1000).toUTCString():'');
    render();
    return pos;
  }
  for(const id of ['check','lock','release','burn']) get(id).onclick=async()=>{
    const controls=get('rewards').querySelectorAll('button');
    controls.forEach(b=>b.disabled=true);
    try{
      const wallet=await connectWallet(),payer=wallet.publicKey;
      const pending=localStorage.getItem('han-last-review:'+payer);
      if(id==='check' && pending && !get('address').value && confirm('Check previously reviewed escrow '+pending+'?')){
        get('address').value=pending;
      }
      const pos=await check(payer);
      if(id==='check')return;
      let plan,text;
      if(id==='burn'){
        if(!active || String(payer)!==policy.reserve)throw Error('Reserve signer required.');
        const quantity=cash(get('burn-amount').value);
        if(!quantity || quantity>pos.available)throw Error('Enter a valid purchased HAN amount.');
        const source=PublicKey.findProgramAddressSync([payer.toBytes(),token.toBytes(),han.toBytes()],associated)[0];
        const data=new Uint8Array(10);
        data[0]=15;data[9]=6;
        new DataView(data.buffer).setBigUint64(1,quantity,true);
        plan={instructions:[new TransactionInstruction({programId:token,keys:[account(source,true),account(han,true),account(payer,false,true)],data})]};
        text='Permanently burn '+format(quantity)+' from the reserve wallet.';
      }else if(id==='release'){
        if(!pos.remaining || pos.now<pos.unlock)throw Error('Lock has not matured.');
        plan=lock.plan(payer,pos);
        text='Withdraw '+format(pos.remaining)+' to '+payer;
      }else{
        if(!active || pos.remaining || pos.available<units)throw Error('A new lock requires 50,000 available HAN and no outstanding position.');
        plan=lock.plan(payer,{now:pos.now},units);
        text='Lock '+format(units)+' for seven days. No early withdrawal. Save escrow '+plan.escrow;
      }
      if (plan.escrow && id==='lock') {
        status.textContent='Save the escrow address before signing: '+plan.escrow;
        localStorage.setItem('han-last-review:'+payer,String(plan.escrow));
      }
      if(await send(wallet,[plan],{payer,text,statusElement:status})){
        if(plan.escrow){
          get('address').value=String(plan.escrow);
          localStorage.setItem(storage(payer),String(plan.escrow));
          localStorage.removeItem('han-last-review:'+payer);
        }
        await check(payer);
      }
    }catch(error){status.textContent=error.message}
    finally{controls.forEach(b=>b.disabled=false)}
  };
  return async function matchingFee(terms,code,payer,cap,instructions) {
    if(!active || ![1,2].includes(terms.funded))return '';
    const address=localStorage.getItem(storage(payer));
    const pos=address?await lock.read(payer,address):null;
    const amount=payout(terms.strike,terms.contracts,code===1);
    const fees=quote(amount,eligible(pos),true,policy);
    if(cap!=null && fees.total>cash(cap))throw Error('Collateral and fee exceed the USDC cap.');
    const provider=new PublicKey(terms.funded===1?terms.long:terms.short);
    for(const [owner,value] of [[provider,fees.reward],[new PublicKey(policy.reserve),fees.reserve]]){
      if(!value)continue;
      const data=new Uint8Array(10);
      data[0]=12;data[9]=6;
      new DataView(data.buffer).setBigUint64(1,value,true);
      instructions.push(createAta(payer,owner),new TransactionInstruction({programId:token,data,
        keys:[account(ata(payer),true),account(mint),account(ata(owner),true),account(payer,false,true)]}));
    }
    return 'Collateral '+usdc(amount)+' + matching fee '+usdc(fees.fee)+' = '+usdc(fees.total)+
      '. Provider '+provider+' receives '+usdc(fees.reward)+'. Reserve '+policy.reserve+' receives '+usdc(fees.reserve)+'. Associated account rent may apply.';
  };
}
