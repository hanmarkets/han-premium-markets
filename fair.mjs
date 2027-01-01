import { hour, relativeSpread, benchmark } from "./korea5.mjs";
function median(xs) {
  const a = [...xs].sort((a, b) => a - b);
  return (a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2;
}
function estimate(row, history) {
  const center = median(history),
    scale = 1.4826 * median(history.map((x) => Math.abs(x - center)));
  const gap = row.spread - center;
  return {
    ...row,
    center,
    scale,
    gap,
    fair: row.peer + center,
    z: scale > 1e-8 ? gap / scale : null,
  };
}
export function fairValue(rows, snapshot, asset, now) {
  if (
    !Array.isArray(rows) ||
    !snapshot ||
    now - snapshot.time > 60000 ||
    snapshot.time > now + 5000
  )
    return null;
  const live = relativeSpread(benchmark(snapshot), asset);
  const end = Math.floor(now / hour) * hour;
  if (!live || rows.at(-1)?.time !== end) return null;
  const series = [];
  for (const r of rows.slice(-168)) {
    const point = relativeSpread(r, asset);
    if (
      !point ||
      !Number.isFinite(point.spread) ||
      r.time % hour !== 0 ||
      series.at(-1)?.time >= r.time
    )
      return null;
    series.push({ ...point, time: r.time });
  }
  const values = series.map((r) => r.spread);
  const chart = [];
  for (let i = 48; i < series.length; i++) {
    if (series[i].time - series[i - 48].time === 48 * hour)
      chart.push(estimate(series[i], values.slice(i - 48, i)));
  }
  if (chart.at(-1)?.time !== end) return null;
  const current = estimate(live, values.slice(-48));
  const matches = [];
  if (current.z !== null && Math.abs(current.z) >= 0.25) {
    for (let i = 0; i < chart.length - 1; i++) {
      const a = chart[i],
        b = chart[i + 1];
      if (
        b.time - a.time !== hour ||
        a.z === null ||
        a.z * current.z <= 0 ||
        Math.abs(a.z - current.z) > 0.75
      )
        continue;
      matches.push({
        time: a.time,
        hit: Math.abs(b.spread - a.center) <= Math.abs(a.gap) / 2,
      });
    }
  }
  return { current, chart, matches, hits: matches.filter((x) => x.hit).length };
}
