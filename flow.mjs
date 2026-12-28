export function venue(book, trades, korean, now) {
  const mid = (book.bids[0][0] + book.asks[0][0]) / 2;
  let buy = 0,
    sell = 0,
    count = 0;
  for (const t of trades) {
    const age = now - (korean ? t.timestamp : Date.parse(t.time));
    if (!(age >= 0 && age <= 60000)) continue;
    const side = korean ? t.ask_bid : t.side,
      amount = Number(korean ? t.trade_volume : t.size);
    if (
      !(Number.isFinite(amount) && amount > 0) ||
      !(korean ? ["BID", "ASK"] : ["buy", "sell"]).includes(side)
    )
      throw Error("Invalid trade");
    if (side === (korean ? "BID" : "sell")) buy += amount;
    else sell += amount;
    count++;
  }
  function depth(levels) {
    const rows = levels.slice(0, 15),
      total = rows.reduce((s, [, v]) => s + v, 0);
    const median = rows.map((r) => r[1]).sort((a, b) => a - b)[
      Math.floor(rows.length / 2)
    ];
    return {
      total,
      walls: rows
        .filter((r) => r[1] >= median * 3)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2),
    };
  }
  const bid = depth(book.bids),
    ask = depth(book.asks);
  return {
    mid,
    bid,
    ask,
    buy,
    sell,
    count,
    imbalance: (100 * (bid.total - ask.total)) / (bid.total + ask.total),
    flow: count ? (100 * (buy - sell)) / (buy + sell) : null,
  };
}
export function pressure(a, b) {
  if (a == null || b == null) return "Insufficient trades";
  return a >= 20 && b <= -20
    ? "Expansion pressure"
    : a <= -20 && b >= 20
      ? "Compression pressure"
      : "Mixed flow";
}
