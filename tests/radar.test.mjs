import test from "node:test";
import assert from "node:assert/strict";
import { history, events, stress, radar } from "../radar.mjs";
const t = Date.UTC(2026, 0, 1),
  step = 300000;
test("only matching completed candles contribute", () => {
  const kr = [0, 1, 2].map((i) => ({
    market: "KRW-SOL",
    trade_price: 101,
    candle_date_time_utc: new Date(t + i * step).toISOString().slice(0, 19),
  }));
  const points = history(
    kr,
    [
      [t / 1000, 0, 0, 0, 100],
      [t / 1000 + 600, 0, 0, 0, 100],
    ],
    1,
    t + 2 * step + 1,
  );
  assert.equal(points.length, 1);
  assert.equal(points[0].p.toFixed(2), "1.00");
});
test("convert contracts and compare adjacent closes without filling gaps", () => {
  const rows = [{ ts: t + 1, sz: "30", posSide: "long" }],
    inst = { ctValCcy: "SOL", ctVal: 0.1, ctMult: 1 };
  const points = [
    { t: t - step, p: 1 },
    { t: t + step, p: 1.5 },
  ];
  assert.equal(events(rows, inst, points, t + 2 * step)[0].delta, 0.5);
  assert.equal(events(rows, inst, points.slice(0, 1), t + step)[0].delta, null);
  assert.equal(events(rows, inst, [], t + 5)[0].size, 3);
  assert.equal(events(rows, null, [], t + 5), null);
});
test("pressure requires three recent prints and 75% of volume", () => {
  const a = { t, side: "long", size: 1 },
    b = { t, side: "short", size: 6 };
  assert.equal(stress([a, b], t), "Limited sample");
  assert.equal(stress([a, a, b], t), "Short squeeze pressure");
  assert.equal(stress([a, a, a], t), "Long squeeze pressure");
  assert.equal(stress([a, a, a, b], t), "Mixed pressure");
  assert.equal(stress([a, a, b], t + 900001), "Limited sample");
});
test("unavailable sources produce nulls, never zero liquidations", async () => {
  const down = async () => {
    throw Error();
  };
  const r = await radar(down, down);
  for (const key of ["list", "oi", "funding", "gap", "premium"])
    assert.equal(r[key], null);
  assert.equal(r.stress, "Feed unavailable");
});
