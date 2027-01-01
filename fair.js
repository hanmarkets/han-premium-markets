import { weights, hour } from "./korea5.mjs";
import { fairValue } from "./fair.mjs";
const $ = (id) => document.getElementById(id),
  fmt = (n) => n.toFixed(3),
  pct = (n) => fmt(n) + "%",
  clock = (t) =>
    new Date(t).toISOString().slice(5, 16).replace("T", " ") + " UTC";
let asset = "SOL",
  archive,
  market,
  busy = false;
for (const symbol of Object.keys(weights)) {
  const el = document.createElement("button");
  el.textContent = symbol;
  el.onclick = () => {
    asset = symbol;
    draw();
  };
  $("assets").append(el);
}
function graph(rows) {
  const ys = rows.flatMap((r) => [
    r.premium,
    r.fair - 2 * r.scale,
    r.fair + 2 * r.scale,
  ]);
  const lo = Math.min(...ys),
    hi = Math.max(...ys);
  const x = (r) =>
    5 +
    (990 * (r.time - rows[0].time)) / (rows.at(-1).time - rows[0].time || 1);
  const y = (v) => 249 - (235 * (v - lo)) / (hi - lo || 1);
  const points = (a, f) => a.map((r) => x(r) + "," + y(f(r))).join(" ");
  const groups = [];
  for (const r of rows) {
    if (groups.at(-1)?.at(-1).time !== r.time - hour) groups.push([]);
    groups.at(-1).push(r);
  }
  $("chart").innerHTML =
    '<svg viewBox="0 0 1000 265" preserveAspectRatio="none" role="img" aria-label="Hourly market premium and fair value with deviation band">' +
    groups
      .map(
        (a) =>
          `<polygon fill="#0047a015" points="${points(a, (r) => r.fair + 2 * r.scale)} ${points([...a].reverse(), (r) => r.fair - 2 * r.scale)}"/><polyline fill="none" stroke="#0047a0" stroke-width="3" points="${points(a, (r) => r.fair)}"/><polyline fill="none" stroke="#ac3041" stroke-width="2" points="${points(a, (r) => r.premium)}"/>`,
      )
      .join("") +
    '<path id="cursor" stroke="#777" stroke-dasharray="4 5"/></svg>';
  const svg = $("chart").firstChild;
  function inspect(r) {
    $("cursor").setAttribute("d", "M" + x(r) + " 0v265");
    $("readout").textContent =
      clock(r.time) +
      "　 /　 Market " +
      pct(r.premium) +
      "　 /　 Fair " +
      pct(r.fair) +
      "　 /　 Gap " +
      fmt(r.gap) +
      " pp";
  }
  const slider = $("hour");
  slider.max = rows.length - 1;
  slider.value = slider.max;
  slider.oninput = () => inspect(rows[slider.value]);
  svg.onpointermove = (e) => {
    const b = svg.getBoundingClientRect(),
      pos = ((e.clientX - b.left) * 1000) / b.width;
    slider.value = rows.reduce(
      (j, r, i) => (Math.abs(x(r) - pos) < Math.abs(x(rows[j]) - pos) ? i : j),
      0,
    );
    slider.oninput();
  };
  slider.oninput();
}
function draw() {
  for (const b of $("assets").children)
    b.setAttribute("aria-pressed", b.textContent === asset);
  const result =
    !archive?.stale &&
    fairValue(archive?.forecastRows, market, asset, Date.now());
  $("output").replaceChildren();
  if (!result) {
    $("status").textContent =
      "Waiting for fresh prices and 49 consecutive hourly closes. Retrying automatically.";
    return;
  }
  const { current: r, chart, matches, hits } = result,
    n = matches.length;
  const signal =
    r.z === null
      ? "Flat baseline"
      : r.z > 2
        ? "Overvalued"
        : r.z < -2
          ? "Undervalued"
          : "Inside band";
  $("status").textContent =
    asset +
    " · " +
    clock(market.time) +
    " · USD/KRW " +
    market.rate.toFixed(2) +
    " · FX " +
    market.fxDate;
  $("output").innerHTML = `<div id="metrics">${[
    ["Market premium", pct(r.premium)],
    ["Model fair value", pct(r.fair)],
    ["Gap", (r.gap > 0 ? "+" : "") + fmt(r.gap) + " pp"],
    ["Relative valuation", signal],
  ]
    .map(
      ([k, v]) =>
        "<div><small>" + k + "</small><strong>" + v + "</strong></div>",
    )
    .join("")}</div>
<section><div class="line"><h2>Where does ${asset} usually trade?</h2><small>Current band　${r.z === null ? "Unavailable" : pct(r.fair - 2 * r.scale) + " to " + pct(r.fair + 2 * r.scale)}</small></div>
<p>Peer premium ${pct(r.peer)}　 ${r.center < 0 ? "−" : "+"}　usual gap ${fmt(Math.abs(r.center))} pp　 =　 ${pct(r.fair)}</p>
<div class="line"><small><span class="long">● Market</span>　 <span class="short">● Fair value</span>　 Shaded ±2 deviations</small><small>Hourly closes · ${pct(Math.min(...chart.map((a) => a.premium)))} low / ${pct(Math.max(...chart.map((a) => a.premium)))} high</small></div>
<div id="chart"></div><input id="hour" style="width:100%;accent-color:#173359" aria-label="Inspect hourly close" type="range" min="0"><p id="readout"></p></section>
<section><h2>How often did the gap halve in one hour?</h2>
<p class="big">${n >= 10 ? ((100 * hits) / n).toFixed(1) + "%" : "Insufficient history"}</p>
<p>${r.z === null || Math.abs(r.z) < 0.25 ? "No material deviation to compare." : hits + " of " + n + " comparable closes converged." + (n < 10 ? " At least 10 matches required." : "")}</p>
<small>${chart.length} historical estimates · Spot updates every 30 seconds · pp = percentage points</small></section>`;
  graph(chart);
}
async function refresh() {
  if (busy) return;
  busy = true;
  $("refresh").disabled = true;
  try {
    const get = async (path) => {
      const res = await fetch("/api/" + path, {
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) throw Error();
      return res.json();
    };
    [archive, market] = await Promise.all([get("korea-5"), get("market")]);
  } catch {
    market = null;
  } finally {
    busy = false;
    $("refresh").disabled = false;
    draw();
  }
}
$("refresh").onclick = refresh;
refresh();
setInterval(refresh, 30000);
