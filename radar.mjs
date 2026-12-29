const step = 300000,
  id = "SOL-USDT-SWAP";
const positive = (x) => Number.isFinite(+x) && +x > 0;
const fresh = (t, now, ttl = 60000) =>
  positive(t) && now - t <= ttl && t - now <= 5000;
export function history(kr, us, rate, now) {
  if (!Array.isArray(kr) || !Array.isArray(us) || !positive(rate)) return [];
  const prices = new Map(us.map((row) => [row[0] * 1000, row[4]]));
  return kr
    .filter((r) => r.market === "KRW-SOL")
    .flatMap((r) => {
      const t = Date.parse(r.candle_date_time_utc + "Z"),
        usd = prices.get(t);
      return t + step <= now &&
        t >= now - 6 * 3600000 &&
        positive(usd) &&
        positive(r.trade_price)
        ? [{ t, p: 100 * (r.trade_price / rate / usd - 1) }]
        : [];
    })
    .sort((a, b) => a.t - b.t);
}
export function events(rows, instrument, points, now) {
  if (
    !Array.isArray(rows) ||
    instrument?.ctValCcy !== "SOL" ||
    !positive(instrument.ctVal) ||
    +instrument.ctMult !== 1
  )
    return null;
  const prices = new Map(points.map((r) => [r.t, r.p]));
  const out = [];
  for (const r of rows) {
    const t = +r.ts,
      start = Math.floor(t / step) * step;
    if (
      !positive(t) ||
      !positive(r.sz) ||
      !["long", "short"].includes(r.posSide)
    )
      return null;
    if (t > now || now - t > 6 * 3600000) continue;
    const before = prices.get(start - step),
      after = prices.get(start + step);
    out.push({
      t,
      side: r.posSide,
      size: r.sz * instrument.ctVal,
      delta: before != null && after != null ? after - before : null,
    });
  }
  return out.sort((a, b) => b.t - a.t);
}
export function stress(list, now) {
  if (!list) return "Feed unavailable";
  const recent = list.filter((e) => now - e.t <= 900000);
  if (recent.length < 3) return "Limited sample";
  const total = recent.reduce((s, e) => s + e.size, 0);
  const share =
    recent.reduce((s, e) => s + (e.side === "short" ? e.size : 0), 0) / total;
  return share >= 0.75
    ? "Short squeeze pressure"
    : share <= 0.25
      ? "Long squeeze pressure"
      : "Mixed pressure";
}
export async function radar(json, books) {
  const ok = async (path) => {
    const res = await json("https://www.okx.com/api/v5/" + path);
    if (res.code !== "0" || !Array.isArray(res.data))
      throw Error("OKX feed invalid");
    return res.data.find((r) => r.instId === id);
  };
  const cb = "https://api.exchange.coinbase.com/products/";
  const [spot, oi, fund, ticker, liq, inst, fx, kr, us] = await Promise.all(
    [
      books(),
      ok("public/open-interest?instType=SWAP&instId=" + id),
      ok("public/funding-rate?instId=" + id),
      ok("market/ticker?instId=" + id),
      ok(
        "public/liquidation-orders?instType=SWAP&instFamily=SOL-USDT&state=filled&limit=100",
      ),
      ok("public/instruments?instType=SWAP&instId=" + id),
      json(cb + "USDT-USD/ticker"),
      json(
        "https://api.upbit.com/v1/candles/minutes/5?market=KRW-SOL&count=100",
      ),
      json(cb + "SOL-USD/candles?granularity=300"),
    ].map((p) => p.catch(() => null)),
  );
  const now = Date.now(),
    points = history(kr, us, spot?.rate, now),
    list = events(liq?.details, inst, points, now);
  const mid = (b) => (b.asks[0][0] + b.bids[0][0]) / 2;
  const korean = spot ? mid(spot.upbit) / spot.rate : null;
  const perp =
    fresh(ticker?.ts, now) &&
    positive(ticker.last) &&
    fresh(Date.parse(fx?.time), now, 180000) &&
    positive(fx.price)
      ? ticker.last * fx.price
      : null;
  return {
    now,
    points,
    list,
    stress: stress(list, now),
    fx: spot?.fxDate,
    premium: spot ? 100 * (korean / mid(spot.coinbase) - 1) : null,
    gap: perp && korean ? 100 * (korean / perp - 1) : null,
    oi: fresh(oi?.ts, now) && positive(oi.oiUsd) ? +oi.oiUsd : null,
    funding:
      fresh(fund?.ts, now, 300000) &&
      fund.fundingRate?.trim() &&
      Number.isFinite(+fund.fundingRate)
        ? 100 * fund.fundingRate
        : null,
  };
}
