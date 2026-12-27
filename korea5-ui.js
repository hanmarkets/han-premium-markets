import { mountRelativeSpreads } from "./relative-spreads.js";
import { benchmark, reference, hour, weights } from "./korea5.mjs";
const $ = (s) => document.querySelector(s),
  text = (s, v) => ($(s).textContent = v);
const fmt = (n) => (n >= 0 ? "+" : "") + n.toFixed(3);
const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Seoul",
  month: "short",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});
const chart = $("canvas"),
  ctx = chart.getContext("2d");
let live,
  rows = [],
  hours = 24,
  cursor = null,
  archiveStale = false;
async function get(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(11000) });
  if (!res.ok) throw Error("Feed unavailable");
  return res.json();
}
function basket(r) {
  $("tbody").replaceChildren();
  if (!r) {
    text("#basket-time", "Waiting for all five prices");
    text("#leader", "");
    text("#fx", "");
    return;
  }
  text(
    "#basket-time",
    clock.format(r.time) +
      " KST · " +
      (cursor === null ? "Spot" : "Hourly close"),
  );
  const max = Math.max(
    0.000001,
    ...r.parts.map((p) => Math.abs(p.contribution)),
  );
  for (const part of r.parts) {
    const tr = $("tbody").insertRow();
    const th = document.createElement("th");
    th.textContent = part.symbol;
    tr.append(th);
    tr.insertCell().textContent = part.weight + "%";
    tr.insertCell().textContent = fmt(part.premium) + "%";
    const cell = tr.insertCell();
    cell.textContent = fmt(part.contribution) + " pp";
    const bar = document.createElement("div");
    bar.className = "contribution";
    bar.style.width = (Math.abs(part.contribution) / max) * 100 + "%";
    if (part.contribution < 0) bar.style.background = "#23568b";
    cell.append(bar);
  }
  const lead = r.parts.reduce((a, b) =>
    Math.abs(a.contribution) >= Math.abs(b.contribution) ? a : b,
  );
  text(
    "#leader",
    "Largest contribution · " +
      lead.symbol +
      " " +
      fmt(lead.contribution) +
      " pp",
  );
  text(
    "#fx",
    "USD/KRW " + r.rate.toLocaleString("en-US") + " · FX date " + r.fxDate,
  );
}
const relative = mountRelativeSpreads(get, fmt, clock);
async function refresh() {
  try {
    const data = await get("/api/market");
    const result = benchmark(data);
    if (!result || Math.abs(Date.now() - result.time) > 45000) throw Error();
    live = result;
  } catch {
    live = null;
  }
  text(
    "#status",
    live
      ? "Live · " + clock.format(live.time) + " KST"
      : "Spot unavailable · Retrying",
  );
  text("#level", live ? fmt(live.value) + "%" : "—");
  text("#tone", live?.tone ?? "Awaiting fresh quotes");
  const last = rows.find(
    (r) => r.time === Math.floor(Date.now() / hour) * hour,
  );
  text(
    "#signal",
    live
      ? live.above +
          " of 5 assets trade above parity." +
          (last
            ? " Index change since the last hourly close: " +
              fmt(live.value - last.value) +
              " pp."
            : "")
      : "",
  );
  if (cursor === null) basket(live);
  relative.spot(live);
  setTimeout(refresh, 15000);
}
let timeAt;
function draw() {
  const w = chart.clientWidth,
    h = chart.clientHeight,
    d = devicePixelRatio || 1;
  chart.width = w * d;
  chart.height = h * d;
  ctx.scale(d, d);
  const end = Math.floor(Date.now() / hour) * hour,
    start = end - (hours - 1) * hour;
  const data = rows.filter((r) => r.time >= start && r.time <= end);
  text(
    "#coverage",
    (archiveStale ? "Delayed · " : "") +
      data.length +
      " / " +
      hours +
      " hourly closes · KST",
  );
  if (!data.length) {
    text("#inspect", "Hourly data unavailable. Retrying automatically.");
    timeAt = null;
    return;
  }
  const lo = Math.min(...data.map((r) => r.value)),
    hi = Math.max(...data.map((r) => r.value)),
    pad = Math.max(0.025, (hi - lo) * 0.1);
  const x = (t) => ((t - start) / (end - start)) * (w - 68) + 5,
    y = (v) => 10 + ((h - 40) * (hi + pad - v)) / (hi - lo + 2 * pad);
  timeAt = (px) =>
    start + Math.round(((px - 5) / (w - 68)) * (hours - 1)) * hour;
  ctx.font = "12px Han, sans-serif";
  ctx.fillStyle = "#535b69";
  for (let j = 0; j <= 4; j++) {
    const v = lo - pad + ((hi - lo + 2 * pad) * j) / 4;
    ctx.strokeStyle = "#e7e4de";
    ctx.beginPath();
    ctx.moveTo(5, y(v));
    ctx.lineTo(w - 63, y(v));
    ctx.stroke();
    ctx.fillText(v.toFixed(2) + "%", w - 57, y(v) + 4);
  }
  for (let j = 0; j < 3; j++) {
    const t = start + ((end - start) * j) / 2;
    ctx.textAlign = ["left", "center", "right"][j];
    ctx.fillText(
      clock
        .format(t)
        .replace(",", "")
        .slice(hours === 24 ? -5 : 0, hours === 24 ? undefined : 6),
      x(t),
      h - 6,
    );
  }
  ctx.strokeStyle = "#a92942";
  ctx.lineWidth = 2;
  ctx.beginPath();
  let prev;
  for (const r of data) {
    if (prev && r.time - prev === hour) ctx.lineTo(x(r.time), y(r.value));
    else ctx.moveTo(x(r.time), y(r.value));
    prev = r.time;
  }
  ctx.stroke();
  ctx.fillStyle = "#a92942";
  for (const r of data) {
    ctx.beginPath();
    ctx.arc(x(r.time), y(r.value), hours === 24 ? 2.5 : 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  const r = cursor === null ? data.at(-1) : data.find((r) => r.time === cursor);
  if (r) {
    ctx.beginPath();
    ctx.arc(x(r.time), y(r.value), 5, 0, Math.PI * 2);
    ctx.fill();
    text(
      "#inspect",
      "Hourly close · " + clock.format(r.time) + " KST · " + fmt(r.value) + "%",
    );
  } else text("#inspect", "No complete reading at this hour");
  if (cursor !== null) basket(r);
}
function select(t) {
  cursor = t;
  draw();
  if (t === null) basket(live);
}
chart.onpointermove = (e) => {
  if (timeAt)
    select(timeAt(Math.max(5, Math.min(chart.clientWidth - 63, e.offsetX))));
};
chart.onpointerdown = chart.onpointermove;
chart.onpointerleave = chart.onblur = () => select(null);
chart.onkeydown = (e) => {
  if (e.key === "Escape") return select(null);
  if (!["ArrowLeft", "ArrowRight"].includes(e.key) || !timeAt) return;
  e.preventDefault();
  const end = Math.floor(Date.now() / hour) * hour;
  select(
    Math.max(
      end - (hours - 1) * hour,
      Math.min(end, (cursor ?? end) + (e.key === "ArrowLeft" ? -hour : hour)),
    ),
  );
};
document.querySelectorAll("[data-hours]").forEach(
  (b) =>
    (b.onclick = () => {
      hours = Number(b.dataset.hours);
      document
        .querySelectorAll("[data-hours]")
        .forEach((el) => el.setAttribute("aria-pressed", String(b === el)));
      select(null);
    }),
);
new ResizeObserver(draw).observe(chart);
const expiry = $("#expiry");
expiry.onchange = () => {
  const ref = reference(rows, Number(expiry.value));
  text(
    "#contract",
    ref === null
      ? "Three consecutive closes required"
      : fmt(ref) + "% · 3-hour mean",
  );
};
async function load() {
  try {
    const result = await get("/api/korea-5");
    rows = result.rows;
    archiveStale = !!result.stale;
  } catch {
    archiveStale = true;
  }
  relative.history(rows);
  const old = expiry.value;
  expiry.replaceChildren(
    ...rows
      .slice()
      .reverse()
      .map((r) => new Option(clock.format(r.time), r.time)),
  );
  if (old && rows.some((r) => String(r.time) === old)) expiry.value = old;
  expiry.disabled = $("#csv").disabled = !rows.length;
  expiry.onchange();
  select(null);
  setTimeout(load, 120000);
}
$("#csv").onclick = () => {
  const csv = [
    [
      "close_utc",
      "fx_date",
      "USD_KRW",
      "index_pct",
      ...Object.keys(weights).flatMap((s) => [s + "_pct", s + "_pp"]),
    ],
    ...rows.map((r) => [
      new Date(r.time).toISOString(),
      r.fxDate,
      r.rate,
      r.value,
      ...r.parts.flatMap((p) => [p.premium, p.contribution]),
    ]),
  ];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([csv.map((r) => r.join(",")).join("\n")], { type: "text/csv" }),
  );
  a.download = "han-korea-5.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
load();
refresh();
