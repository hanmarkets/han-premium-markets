const el = (id) => document.getElementById(id),
  num = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 3 }),
  pct = (n) => (n == null ? "—" : (n > 0 ? "+" : "") + n.toFixed(2) + "%"),
  clock = (t) => new Date(t).toLocaleTimeString();
let alerts = false,
  last = "",
  samples = [];
try {
  samples = JSON.parse(localStorage.hanFlow || "[]").filter((s) =>
    [s.time, s.a, s.b].every((v) => v === null || Number.isFinite(v)),
  );
} catch {}
el("alerts").onclick = () => {
  alerts = !alerts;
  el("alerts").setAttribute("aria-pressed", alerts);
  el("alerts").textContent = alerts
    ? "Disable divergence alerts"
    : "Enable divergence alerts";
  last = "";
  el("notice").textContent = "";
};
function meter(title, left, right, score) {
  return (
    '<p class="line"><b>' +
    title +
    "</b>" +
    pct(score) +
    '</p><div class="bar"><div style="width:' +
    ((score ?? 0) + 100) / 2 +
    '%"></div></div><div class="line">' +
    left +
    "<span>" +
    right +
    "</span></div>"
  );
}
function panel(name, c, v) {
  return (
    '<article><div class="line"><h2>' +
    name +
    "</h2>" +
    c +
    num(v.mid) +
    "</div>" +
    meter(
      "Depth · SOL",
      "Bid " + num(v.bid.total),
      "Ask " + num(v.ask.total),
      v.imbalance,
    ) +
    meter(
      "Aggressive trades · SOL",
      "Buy " + num(v.buy),
      "Sell " + num(v.sell),
      v.flow,
    ) +
    "<small>" +
    v.count +
    " fills sampled · 60s</small><p><b>Liquidity walls</b></p>" +
    ["bid", "ask"]
      .map(
        (side) =>
          '<div class="line">' +
          side.toUpperCase() +
          "<span>" +
          (v[side].walls
            .map(([price, size]) => num(size) + " SOL @ " + c + num(price))
            .join("<br>") || "—") +
          "</span></div>",
      )
      .join("") +
    "</article>"
  );
}
function historyView(now) {
  const end = Math.floor(now / 10000);
  samples = samples.filter((s) => s.time > now - 610000).slice(-65);
  try {
    localStorage.hanFlow = JSON.stringify(samples);
  } catch {}
  el("history").innerHTML = ["a", "b"]
    .map(
      (k) =>
        "<p>" +
        (k === "a" ? "Upbit" : "Coinbase") +
        '</p><div class="heat">' +
        Array.from({ length: 60 }, (_, i) => {
          const s = samples.findLast(
              (v) => Math.floor(v.time / 10000) === end - 59 + i,
            ),
            v = s?.[k];
          return (
            '<i title="' +
            clock(s?.time ?? (end - 59 + i) * 10000) +
            " · " +
            pct(v) +
            '" style="background:' +
            (v > 0 ? "#0047a0" : "#be3849") +
            ";opacity:" +
            Math.abs(v || 0) / 100 +
            '"></i>'
          );
        }).join("") +
        "</div>",
    )
    .join("");
}
async function refresh() {
  try {
    const r = await fetch("/api/order-flow", {
      signal: AbortSignal.timeout(9500),
    });
    if (!r.ok) throw Error();
    const s = await r.json();
    if (Date.now() - s.time > 30000) throw Error();
    el("signal").textContent = pct(s.premium) + " · " + s.signal;
    el("status").textContent =
      "Updated " + clock(s.time) + " · Every 10 seconds · FX reference " + s.fx;
    el("venues").innerHTML =
      panel("Upbit", "₩", s.a) + panel("Coinbase", "$", s.b);
    if (alerts && last !== s.signal)
      el("notice").textContent = s.signal.endsWith("pressure")
        ? clock(s.time) + " · Divergence detected · " + s.signal
        : "";
    last = s.signal;
    samples.push({ time: s.time, a: s.a.flow, b: s.b.flow });
    historyView(s.time);
  } catch {
    el("signal").textContent = "Flow unavailable";
    el("status").textContent = "Retrying in 10 seconds";
    el("venues").replaceChildren();
    el("notice").textContent = "";
    last = "";
    historyView(Date.now());
  } finally {
    setTimeout(refresh, 10000);
  }
}
refresh();
