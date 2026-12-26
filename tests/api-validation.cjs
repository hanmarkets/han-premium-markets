const assert = require('node:assert/strict');
const http = require('node:http');
const { test } = require('node:test');

test('public endpoints reject malformed inputs before requesting upstream data', async (t) => {
  process.env.VERCEL = '1';
  const { default: handler } = await import('../server.mjs');
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const base = 'http://127.0.0.1:' + server.address().port;
  for (const [path, error] of [
    ['/api/scout-pro?wallet=invalid', 'Invalid Solana wallet address.'],
    ['/api/settlement-review?market=invalid', 'Invalid market address.'],
    ['/api/settlement-replay?read=history&key=invalid', 'Invalid settlement lookup'],
    ['/api/settlement-replay?read=constructor&key=invalid', 'Invalid settlement lookup'],
  ]) {
    await t.test(path, async () => {
      const response = await fetch(base + path);
      assert.equal(response.status, 400);
      assert.deepEqual(await response.json(), { error });
    });
  }
});
