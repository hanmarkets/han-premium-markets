const {PublicKey,Transaction,TransactionInstruction,SystemProgram,Keypair}=solanaWeb3;
const el=id=>document.getElementById(id),say=s=>el('progress').textContent=s;
const commitment='confirmed',enc=new TextEncoder(),encode=b=>btoa(String.fromCharCode(...b));
async function read(path,opts){const r=await fetch(path,{cache:'no-store',...opts}),v=await r.json();if(!r.ok||v.error)throw Error(v.error?.message||v.error||path);return v}
async function rpc(method,params){return (await read('/deploy-rpc',{method:'POST',body:JSON.stringify({method,params})})).result}
function account(pubkey,isWritable=false,isSigner=false){return {pubkey,isWritable,isSigner}}
const mint = new PublicKey('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v');
const token = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const ata = owner => PublicKey.findProgramAddressSync([owner.toBytes(), token.toBytes(), mint.toBytes()], associated)[0];
function createAta(payer, owner) {
  return new TransactionInstruction({ programId: associated, data: Uint8Array.of(1), keys: [
    account(payer, true, true), account(ata(owner), true), account(owner), account(mint),
    account(SystemProgram.programId), account(token),
  ] });
}

function instruction(programId, action, keys, values = []) {
  const data = new Uint8Array(1 + values.length * 8);
  data[0] = action;
  values.forEach((value, index) => new DataView(data.buffer).setBigInt64(1 + index * 8, BigInt(value), true));
  return new TransactionInstruction({ programId, keys, data });
}
const associated = new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');
async function prepare(){
 say('Checking open rounds and rent…');
 const [cfg,queue,snap,rent,vaultRent]=await Promise.all([read('/mainnet.json'),read('/api/round-queue'),read('/api/market'),rpc('getMinimumBalanceForRentExemption',[100]),rpc('getMinimumBalanceForRentExemption',[165])]);
 const payer=new PublicKey(cfg.deploymentAuthority),programId=new PublicKey(cfg.programId);
 if(snap.stale||cfg.cluster!=='mainnet-beta')throw Error('Fresh mainnet prices required.');
 const expiry=new Date(snap.time);expiry.setUTCHours(16,0,0,0);expiry.setUTCDate(expiry.getUTCDate()+(12-expiry.getUTCDay())%7);if(+expiry<=snap.time)expiry.setUTCDate(expiry.getUTCDate()+7);
 const rows=['BTC','ETH','XRP','DOGE','ETH-BTC','XRP-BTC','DOGE-BTC'].filter(k=>!queue[k]?.active&&!queue[k]?.upcoming?.length).map(k=>{
 const pair=k.includes('-')?k:'SOL-'+k,[a,b]=pair.split('-'),strike=Math.round(Number((snap.prices[a].premium-snap.prices[b].premium).toFixed(2))*100);
 if(!Number.isInteger(strike)||Math.abs(strike)>499)throw Error('Spread outside allowed range');
 const signer=Keypair.generate(),market=signer.publicKey,owner=PublicKey.findProgramAddressSync([enc.encode('vault'),market.toBytes()],programId)[0];
 const ix=[SystemProgram.createAccount({fromPubkey:payer,newAccountPubkey:market,lamports:rent,space:100,programId}),instruction(programId,0,[account(payer,false,true),account(market,true,true)],[+expiry/1000,strike,1]),createAta(payer,owner),new TransactionInstruction({programId:new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'),keys:[account(payer,false,true)],data:enc.encode('seoul-basis:round:v1:'+k+':'+market)})];
 return {pair,k,strike,market,signer,ix}
 });
 if(!rows.length)return say('All pairs already have rounds.');
 el('terms').textContent=['Authority '+payer,'Expiry '+expiry.toISOString(),'Rent '+((rent+vaultRent)*rows.length/1e9)+' SOL + network fees','',...rows.map(r=>r.pair.padEnd(12)+(r.strike/100).toFixed(2)+' pp   '+r.market)].join('\n');
 const build=async()=>{const {value}=await rpc('getLatestBlockhash',[{commitment}]);return rows.map(r=>{const tx=new Transaction({feePayer:payer,...value}).add(...r.ix);tx.partialSign(r.signer);return tx})};
 const draft=await build();
 for(const [i,tx] of draft.entries()){
 say('Simulating '+rows[i].pair+' on mainnet…');
 const {value}=await rpc('simulateTransaction',[encode(tx.serialize({requireAllSignatures:false})),{encoding:'base64',sigVerify:false,commitment}]);
 if(value.err)throw Error(rows[i].pair+' failed '+JSON.stringify(value.err));
 }
 say('All '+rows.length+' simulations passed. Select the authority account ending RpFr.');
 el('sign').disabled=false;
 el('sign').onclick=async()=>{
 el('sign').disabled=true;
 try{
 const wallet=window.phantom?.solana;if(!wallet)throw Error('Open in a browser with Phantom installed.');
 const result=await wallet.connect();if(result.publicKey.toBase58()!==payer.toBase58())throw Error('Switch to authority wallet ending RpFr and refresh.');
 const latest=await read('/api/round-queue');
 if(rows.some(r=>latest[r.k]?.active||latest[r.k]?.upcoming?.length)||Date.now()-snap.time>300000)throw Error('Refresh quotes before signing.');
 const txs=await build(),expected=txs.map(x=>encode(x.serializeMessage()));
 say('Check the batch in Phantom.');
 const signed=await wallet.signAllTransactions(txs);
 if(signed.length!==rows.length||signed.some((x,i)=>encode(x.serializeMessage())!==expected[i]||!x.verifySignatures()))throw Error('Transaction mismatch. Nothing sent.');
 const wire=signed.map(x=>encode(x.serialize()));
 const ids=[];
 for(const [i,payload] of wire.entries()){
 say('Submitting '+rows[i].pair);
 const sig=await rpc('sendTransaction',[payload,{encoding:'base64',preflightCommitment:commitment}]);ids.push(sig);
 const a=document.createElement('a');a.href='https://explorer.solana.com/tx/'+sig;a.textContent=rows[i].pair+' · Explorer';a.target='_blank';el('links').append(a,document.createElement('br'));
 }
 for(let n=0;n<25;n++){
 const {value}=await rpc('getSignatureStatuses',[ids]);
 if(value.some(x=>x?.err))throw Error('One or more transactions failed. Inspect receipts before retrying.');
 if(value.every(x=>['confirmed','finalized'].includes(x?.confirmationStatus)))return say('All transactions confirmed. Allow the queue to refresh.');
 await new Promise(r=>setTimeout(r,1800))
 }
 say('Confirmation pending. Check Explorer before retrying.');
 }catch(e){say(e.message)}
 }
}
prepare().catch(e=>say(e.message))
