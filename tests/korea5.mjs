import { test } from "node:test";
import assert from "node:assert/strict";
import { benchmark, weights, hourly, reference, hour } from "../korea5.mjs";

const time = Date.UTC(2026, 11, 27, 9);
const prices = Object.fromEntries(
  Object.keys(weights).map((s) => [
    s,
    { krw: s === "BTC" ? 980 : 1010, usd: 1 },
  ]),
);
const snapshot = { prices, rate: 1000, time, fxDate: "2026-12-24" };
test("basket sums individual contributions independently of breadth", () => {
  assert.equal(
    Object.values(weights).reduce((a, b) => a + b),
    100,
  );
  const row = benchmark(snapshot);
  assert.ok(Math.abs(row.value - 0.1) < 1e-10);
  assert.equal(row.above, 4);
  assert.equal(row.tone, "Broad premium");
  assert.equal(benchmark({ ...snapshot, rate: 1200 }).tone, "Broad discount");
});
test("no silent reweighting or stale spot quotes", () => {
  assert.equal(benchmark({ ...snapshot, stale: true }), null);
  for (const symbol of Object.keys(weights))
    assert.equal(
      benchmark({ ...snapshot, prices: { ...prices, [symbol]: null } }),
      null,
    );
  assert.equal(benchmark({ ...snapshot, rate: 0 }), null);
});
test("only matched closed hours with prior FX reference qualify", () => {
  const pairs = Object.keys(weights).map((s) => [
    s,
    [time - hour, time].map((t) => ({
      candle_date_time_utc: new Date(t).toISOString().slice(0, 19),
      trade_price: 1010,
    })),
    [time - hour, time].map((t) => [t / 1000, 0, 0, 0, 1]),
  ]);
  const rates = { "2026-12-24": { KRW: 1000 }, "2026-12-28": { KRW: 800 } };
  const rows = hourly(pairs, rates, time + 1);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].time, time);
  assert.equal(rows[0].fxDate, "2026-12-24");
  pairs[1][2].shift();
  assert.deepEqual(hourly(pairs, rates, time + 1), []);
});
test("preview excludes future readings and rejects missing hours", () => {
  const rows = [1, 2, 3, 4].map((value) => ({ time: hour * value, value }));
  assert.equal(reference(rows, 3 * hour), 2);
  assert.equal(reference(rows.slice(1), 3 * hour), null);
});
