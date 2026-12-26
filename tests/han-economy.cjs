const { test } = require('node:test');
const assert = require('node:assert/strict');
const policy = { standardBps:50, discountedBps:25, reserveBps:5000 };
test('first deposit stays refundable in full', async()=>{
  const { quote } = await import('../han-economy.mjs');
  assert.equal(quote(50000000n,false,false,policy).fee,0n);
});
test('matching fees conserve USDC down to a single micro-unit', async()=>{
  const { quote } = await import('../han-economy.mjs');
  for(const amount of [1n, 1000n, 51100000n, 999000000000n]) {
    for(const eligible of [true,false]){
      const {fee,reserve,reward,total} = quote(amount,eligible,true,policy);
      assert.equal(reserve+reward,fee);
      assert.equal(total,amount+fee);
      assert.equal(fee,amount/(eligible?400n:200n));
    }
  }
});
test('reject invalid lock owner, mismatched mint, insufficient escrow and wrong duration', async()=>{
  const { readLock, WEEK } = await import('../han-economy.mjs');
  const data=new Uint8Array(256), vault=new Uint8Array(165);
  const wallet=new Uint8Array(32).fill(1), mint=new Uint8Array(32).fill(2), escrow=new Uint8Array(32).fill(3);
  data.set([244,119,183,4,73,116,135,195]);
  data.set(wallet,8); data.set(wallet,72); data.set(mint,40);
  vault.set(mint);vault.set(escrow,32);vault[108]=1;
  const fields=new DataView(data.buffer);
  fields.setBigUint64(152,BigInt(WEEK),true);
  fields.setBigUint64(176,1n,true);
  fields.setBigUint64(168,50000000000n,true);
  const inspect=()=>readLock(data,vault,wallet,escrow,mint,()=>escrow);
  assert.throws(inspect);
  new DataView(vault.buffer).setBigUint64(64,50000000000n,true);
  assert.equal(inspect().remaining,50000000000n);
  for(const offset of [8,40,72,152]){
    data[offset]^=1;
    assert.throws(inspect);
    data[offset]^=1;
  }
});
