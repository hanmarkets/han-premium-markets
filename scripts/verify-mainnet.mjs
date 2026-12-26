import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
const config = JSON.parse(await readFile(new URL('../mainnet.json', import.meta.url)));
const snapshot = JSON.parse(await readFile(new URL('../docs/mainnet-evidence.json', import.meta.url)));
const addresses = [config.programId, ...snapshot.markets.map(({ address }) => address)];
assert.equal(snapshot.program, config.programId);

const response = await fetch(rpcUrl, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    jsonrpc: '2.0', id: 1, method: 'getMultipleAccounts',
    params: [addresses, { commitment: 'finalized', encoding: 'base64', minContextSlot: snapshot.slot }],
  }),
  signal: AbortSignal.timeout(15000),
});
if (!response.ok) throw new Error('RPC HTTP ' + response.status);
const { result, error } = await response.json();
if (error) throw new Error(error.message);
const [program, ...markets] = result.value;
assert.equal(program?.executable, true, 'Program must be executable');
for (const [index, account] of markets.entries()) {
  const { pair, expiry } = snapshot.markets[index];
  assert.equal(account?.owner, config.programId, pair + ' program owner');
  assert.equal(account.executable, false, pair + ' is a data account');
  const bytes = Buffer.from(account.data[0], 'base64');
  assert.equal(bytes.length, 100, pair + ' account size');
  assert.equal(Number(bytes.readBigInt64LE(4)), Date.parse(expiry) / 1000, pair + ' round expiry');
}
console.log('Verified the executable program and ' + markets.length + ' market accounts at finalized slot ' + result.context.slot);
