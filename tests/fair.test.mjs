import test from "node:test";
import assert from "node:assert/strict";
import { fairValue } from "../fair.mjs";
import { hour, weights } from "../korea5.mjs";
const now = 200 * hour + 1000;
const market = {
  time: now,
  rate: 1000,
  fxDate: "2026-12-31",
  prices: Object.fromEntries(
    Object.keys(weights).map((s) => [
      s,
      { krw: s === "SOL" ? 1030 : 1020, usd: 1 },
    ]),
  ),
};
const rows = Array.from({ length: 168 }, (_, i) => ({
  time: (33 + i) * hour,
  parts: Object.keys(weights).map((symbol) => ({
    symbol,
    premium: symbol === "SOL" ? 2 + [1, 0, -1, 0][i % 4] : 2,
  })),
}));
const run = (data = rows, m = market) => fairValue(data, m, "SOL", now);
test("excludes target from benchmark, normalizes FX, counts next-hour hits", () => {
  const { current, chart, hits, matches } = run();
  assert(Math.abs(current.fair - 2) < 1e-8);
  assert(Math.abs(current.gap - 1) < 1e-8);
  assert.equal(chart.length, 120);
  assert.equal(matches.length, 30);
  assert.equal(hits, 30);
});
test("future data cannot affect earlier estimates", () => {
  const changed = structuredClone(rows);
  changed.at(-1).parts[2].premium = 10;
  assert.deepEqual(run().chart.slice(0, -1), run(changed).chart.slice(0, -1));
});
test("rejects stale quotes, missing or incomplete last windows", () => {
  assert.equal(run(rows, { ...market, stale: true }), null);
  assert.equal(run(rows, { ...market, time: now - 61000 }), null);
  assert.equal(run(rows.filter((_, i) => i !== 150)), null);
  assert.equal(run(rows.slice(0, -1)), null);
});
test("constant history has no standardized signal", () => {
  const { current, matches } = run(
    rows.map((r) => ({ ...r, parts: rows[0].parts })),
  );
  assert.equal(current.z, null);
  assert.equal(matches.length, 0);
});
