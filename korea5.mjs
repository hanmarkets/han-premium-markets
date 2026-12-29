export const weights = Object.freeze({
  BTC: 30,
  ETH: 25,
  SOL: 20,
  XRP: 15,
  DOGE: 10,
});
export const hour = 3600000;
const positive = (x) => Number.isFinite(x) && x > 0;

export function benchmark({ prices, rate, time, fxDate, stale }) {
  if (stale || !positive(rate) || !positive(time) || !fxDate) return null;
  const parts = [];
  for (const [symbol, weight] of Object.entries(weights)) {
    const { krw, usd } = prices?.[symbol] ?? {};
    if (!positive(krw) || !positive(usd)) return null;
    const premium = (krw / (usd * rate) - 1) * 100;
    if (!Number.isFinite(premium)) return null;
    parts.push({
      symbol,
      weight,
      premium,
      contribution: (premium * weight) / 100,
    });
  }
  const value = parts.reduce((sum, p) => sum + p.contribution, 0);
  const above = parts.filter((p) => p.premium > 0).length;
  const below = parts.filter((p) => p.premium < 0).length;
  const tone =
    above >= 4
      ? "Broad premium"
      : below >= 4
        ? "Broad discount"
        : "Mixed or flat";
  return { time, rate, fxDate, value, parts, above, tone };
}

// Use closed UTC buckets only. Missing markets leave holes, never reweight the basket.
export function hourly(pairs, rates, now, lagDays = 0) {
  const last = Math.floor(now / hour) * hour;
  const dates = Object.keys(rates)
    .filter((d) => positive(rates[d]?.KRW))
    .sort();
  const books = pairs.map(([symbol, kr, us]) => [
    symbol,
    new Map(
      kr.map((c) => [Date.parse(c.candle_date_time_utc + "Z"), c.trade_price]),
    ),
    new Map(us.map((c) => [c[0] * 1000, c[4]])),
  ]);
  const result = [];
  for (let time = last - 167 * hour; time <= last; time += hour) {
    const start = time - hour;
    const day = new Date(start - lagDays * 24 * hour).toISOString().slice(0, 10);
    const fxDate = dates.findLast((d) => d <= day);
    if (!fxDate || start - Date.parse(fxDate) > 8 * 24 * hour) continue;
    const prices = Object.fromEntries(
      books.map(([s, k, u]) => [s, { krw: k.get(start), usd: u.get(start) }]),
    );
    const row = benchmark({ time, prices, rate: rates[fxDate].KRW, fxDate });
    if (row) result.push(row);
  }
  return result;
}

export function reference(rows, close) {
  const samples = rows.filter(
    (r) => r.time > close - 3 * hour && r.time <= close,
  );
  if (
    samples.length !== 3 ||
    samples.some((r, i) => r.time !== close - (2 - i) * hour)
  )
    return null;
  return samples.reduce((n, r) => n + r.value, 0) / 3;
}

export function relativeSpread(row, asset) {
  if (!Object.hasOwn(weights, asset)) return null;
  const premiums = new Map(
    row?.parts?.map((part) => [part.symbol, part.premium]),
  );
  if (
    !Object.keys(weights).every((symbol) =>
      Number.isFinite(premiums.get(symbol)),
    )
  )
    return null;
  const peer =
    Object.entries(weights).reduce(
      (sum, [symbol, weight]) =>
        symbol === asset ? sum : sum + premiums.get(symbol) * weight,
      0,
    ) /
    (100 - weights[asset]);
  const premium = premiums.get(asset);
  return { premium, peer, spread: premium - peer };
}
