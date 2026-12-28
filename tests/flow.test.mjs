import test from "node:test";
import assert from "node:assert/strict";
import { venue, pressure } from "../flow.mjs";
const book = {
  bids: [
    [10, 1],
    [9, 1],
    [8, 4],
  ],
  asks: [[11, 2]],
};
test("Coinbase maker sell is aggressive buy, ignore expired fills", () => {
  const v = venue(
    book,
    [
      { time: new Date(90000), side: "sell", size: "2" },
      { time: new Date(1), side: "buy", size: "5" },
    ],
    false,
    100000,
  );
  assert.equal(v.flow, 100);
  assert.equal(v.imbalance, 50);
  assert.deepEqual(v.bid.walls, [[8, 4]]);
});
test("Upbit ASK is aggressive sell and empty windows have no signal", () => {
  assert.equal(
    venue(
      book,
      [{ timestamp: 100, ask_bid: "ASK", trade_volume: 2 }],
      true,
      110,
    ).flow,
    -100,
  );
  assert.equal(venue(book, [], true, 110).flow, null);
  assert.equal(pressure(null, 100), "Insufficient trades");
  assert.equal(pressure(20, -20), "Expansion pressure");
  assert.equal(pressure(-20, 20), "Compression pressure");
  assert.equal(pressure(-20, -20), "Mixed flow");
});
