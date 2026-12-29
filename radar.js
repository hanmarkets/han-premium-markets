const $ = (s) => document.querySelector(s),
  clock = (t) => new Date(t).toISOString().slice(11, 19);
const pct = (v, n = 2) => (v == null ? "Unavailable" : v.toFixed(n) + "%");
let data,
  hours = 6,
  side = "All";
function render() {
  if (!data) return;
  const { now, points, list, stress } = data,
    start = now - hours * 3600000;
  const trades = list?.filter(
    (r) => r.t >= start && (side === "All" || r.side === side.toLowerCase()),
  );
  const closes = points.filter((r) => r.t + 300000 >= start);
  const chart = $("#chart");
  chart.textContent = "Matching closes unavailable";
  if (closes.length > 1) {
    const values = closes.map((r) => r.p),
      lo = Math.min(...values),
      hi = Math.max(...values);
    const x = (t) => (1000 * (t - start)) / (now - start),
      y = (v) => 183 - (166 * (v - lo)) / (hi - lo || 1);
    const path = closes
      .map(
        ({ t, p }, i) =>
          (i && t - closes[i - 1].t === 300000 ? "L" : "M") +
          x(t + 300000) +
          " " +
          y(p),
      )
      .join(" ");
    const dots = (trades || [])
      .map((r) => {
        const c = closes.find((p) => p.t === Math.floor(r.t / 300000) * 300000);
        return c
          ? '<circle cx="' +
              x(r.t) +
              '" cy="' +
              y(c.p) +
              '" r="' +
              Math.min(11, 3 + Math.sqrt(r.size) / 3) +
              '" fill="' +
              (r.side === "long" ? "#be3849" : "#0047a0") +
              '" opacity=".78"><title>' +
              clock(r.t) +
              " UTC · " +
              r.side +
              " · " +
              r.size.toFixed(2) +
              " SOL · " +
              pct(c.p) +
              "</title></circle>"
          : "";
      })
      .join("");
    chart.innerHTML =
      "<small>High " +
      pct(hi) +
      "　 Low " +
      pct(lo) +
      '</small><svg role="img" aria-label="SOL premium and sampled liquidation events" viewBox="0 0 1000 200" preserveAspectRatio="none"><path d="M0 17H1000 M0 100H1000 M0 183H1000" stroke="#deded9"/><path d="' +
      path +
      '" stroke="#203655" stroke-width="2" fill="none" vector-effect="non-scaling-stroke"/>' +
      dots +
      '</svg><div class="line"><small>' +
      clock(start) +
      " UTC</small><small>" +
      clock(now) +
      " UTC</small></div>";
  }
  $("#stress").textContent = stress;
  $("#coverage").textContent = trades
    ? trades.length +
      (trades.length === 1 ? " record · " : " records · ") +
      trades.reduce((s, r) => s + r.size, 0).toFixed(2) +
      " SOL · OKX sample only, latest 100 records across both sides"
    : "Liquidation feed unavailable";
  $("tbody").innerHTML = (trades || [])
    .map(
      (r) =>
        "<tr><td>" +
        clock(r.t) +
        '</td><td class="' +
        r.side +
        '">' +
        r.side +
        "</td><td>" +
        r.size.toFixed(3) +
        "</td><td>" +
        (r.delta == null
          ? "—"
          : (r.delta > 0 ? "+" : "") + r.delta.toFixed(3)) +
        "</td></tr>",
    )
    .join("");
}
for (const btn of document.querySelectorAll("section button"))
  btn.onclick = () => {
    if (btn.dataset.hours) hours = Number(btn.dataset.hours);
    else side = btn.textContent;
    for (const b of btn.parentElement.children)
      b.setAttribute("aria-pressed", String(b === btn));
    $("#scroll").scrollTop = 0;
    render();
  };
let timer;
async function refresh() {
  clearTimeout(timer);
  $("#refresh").disabled = true;
  try {
    const res = await fetch("/api/liquidations", {
      signal: AbortSignal.timeout(11000),
    });
    if (!res.ok) throw Error();
    data = await res.json();
    if (Date.now() - data.now > 45000) throw Error();
    $("#status").textContent =
      "Updated " +
      clock(data.now) +
      " UTC · Every 15s · FX " +
      (data.fx || "unavailable");
    $("#metrics").innerHTML = [
      ["Spot premium", pct(data.premium)],
      ["Spot vs perpetual", pct(data.gap)],
      ["OKX funding", pct(data.funding, 4)],
      [
        "Open interest",
        data.oi == null
          ? "Unavailable"
          : "$" + (data.oi / 1e6).toFixed(2) + "M",
      ],
    ]
      .map(([label, v]) => "<div>" + label + "<strong>" + v + "</strong></div>")
      .join("");
    render();
  } catch {
    data = null;
    for (const s of ["#metrics", "#chart", "#stress", "#coverage", "tbody"])
      $(s).replaceChildren();
    $("#status").textContent = "Market data unavailable · Retrying in 15s";
  } finally {
    $("#refresh").disabled = false;
    timer = setTimeout(refresh, 15000);
  }
}
$("#refresh").onclick = refresh;
refresh();
