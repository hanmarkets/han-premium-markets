import { hour, relativeSpread, weights } from "./korea5.mjs";
import { payout } from "./exit-math.js";

export function mountRelativeSpreads(get, fmt, clock) {
  const find = (id) => document.getElementById("relative-" + id);
  const asset = find("asset"),
    chart = find("chart"),
    ctx = chart.getContext("2d");
  const threshold = find("threshold"),
    watch = find("alert");
  const pairs = [
    ["SOL", "BTC"],
    ["SOL", "ETH"],
    ["SOL", "XRP"],
    ["SOL", "DOGE"],
    ["ETH", "BTC"],
    ["XRP", "BTC"],
    ["DOGE", "BTC"],
  ];
  const series = ["premium", "peer", "spread"];
  let live,
    rows = [],
    cursor = 23,
    region,
    queue;
  for (const symbol of Object.keys(weights)) asset.add(new Option(symbol));
  asset.value = "SOL";

  function renderRounds() {
    const peers = pairs
      .filter((pair) => pair.includes(asset.value))
      .sort(
        (a, b) =>
          weights[b.find((s) => s !== asset.value)] -
          weights[a.find((s) => s !== asset.value)],
      );
    find("rounds").replaceChildren(
      ...peers.map(([base, quote]) => {
        const key = base === "SOL" ? quote : base + "-" + quote;
        const round = queue?.[key]?.active;
        const item = document.createElement("li");
        const link = document.createElement("a");
        link.href =
          "/trade?pair=" +
          key +
          (round ? "&market=" + encodeURIComponent(round.address) : "");
        link.textContent = base + " − " + quote;
        let status = queue ? "No active round" : "Round data unavailable";
        if (round && round.expiry > Date.now() / 1000) {
          status = [true, false]
            .map((long) => {
              const funded = round.funded & (long ? 1 : 2);
              const needed =
                Number(payout(round.strike, round.contracts, long)) / 1e6;
              return (
                (long ? "Long" : "Short") +
                (funded
                  ? " funded"
                  : " open · " + needed.toFixed(2) + " USDC required")
              );
            })
            .join(" / ");
        }
        item.append(link, " · " + status);
        return item;
      }),
    );
  }

  function draw() {
    const w = chart.clientWidth,
      h = chart.clientHeight,
      margin = 52;
    if (w <= margin * 2 || !h) return;
    const d = devicePixelRatio || 1;
    chart.width = w * d;
    chart.height = h * d;
    ctx.scale(d, d);
    const latest = Math.floor(Date.now() / hour) * hour;
    const byTime = new Map(rows.map((row) => [row.time, row]));
    const samples = Array.from({ length: 24 }, (_, i) =>
      relativeSpread(byTime.get(latest - (23 - i) * hour), asset.value),
    );
    const values = samples.flatMap((row) =>
      row ? series.map((key) => row[key]) : [],
    );
    const sample = samples[cursor];
    find("reading").textContent =
      clock.format(latest - (23 - cursor) * hour) +
      " KST · " +
      (sample
        ? fmt(sample.premium) +
          "% asset / " +
          fmt(sample.peer) +
          "% peers / " +
          fmt(sample.spread) +
          " pp spread"
        : "No complete reading at this hour");
    if (!values.length) return;
    const lo = Math.min(0, ...values),
      hi = Math.max(0.01, ...values);
    const x = (i) => 5 + (i * (w - margin - 5)) / 23,
      y = (v) => 12 + ((hi - v) * (h - 30)) / (hi - lo);
    ctx.font = "12px sans-serif";
    for (let i = 0; i <= 4; i++) {
      const value = lo + (i * (hi - lo)) / 4;
      ctx.strokeStyle = "#e7e4de";
      ctx.beginPath();
      ctx.moveTo(5, y(value));
      ctx.lineTo(w - margin, y(value));
      ctx.stroke();
      ctx.fillStyle = "#535b69";
      ctx.fillText(value.toFixed(2), w - margin + 4, y(value) + 4);
    }
    series.forEach((key, k) => {
      ctx.strokeStyle = ["#a92942", "#23568b", "#65656a"][k];
      ctx.lineWidth = 2;
      ctx.beginPath();
      samples.forEach((row, i) => {
        if (row)
          (i && samples[i - 1] ? ctx.lineTo : ctx.moveTo).call(
            ctx,
            x(i),
            y(row[key]),
          );
      });
      ctx.stroke();
      if (sample) {
        ctx.fillStyle = ctx.strokeStyle;
        ctx.beginPath();
        ctx.arc(x(cursor), y(sample[key]), 4, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  function readSpot() {
    const r = relativeSpread(live, asset.value);
    find("live").textContent = r
      ? asset.value +
        " " +
        fmt(r.premium) +
        "% · Peers " +
        fmt(r.peer) +
        "% · Gap " +
        fmt(r.spread) +
        " pp"
      : "Live quotes unavailable";
    if (!watch.checked || !threshold.validity.valid || !r) {
      region = undefined;
      return;
    }
    const next =
      Math.abs(r.spread) >= threshold.valueAsNumber ? Math.sign(r.spread) : 0;
    if (region !== undefined && region !== next)
      find("notice").textContent =
        clock.format(live.time) +
        " KST · " +
        asset.value +
        (next
          ? " crossed the gap threshold at "
          : " returned inside the threshold at ") +
        fmt(r.spread) +
        " pp";
    region = next;
  }
  function resetAlert() {
    region = undefined;
    find("notice").textContent = "";
    readSpot();
  }
  watch.onchange = threshold.oninput = resetAlert;
  asset.onchange = () => {
    resetAlert();
    renderRounds();
    draw();
  };
  chart.onpointermove = (e) => {
    cursor = Math.max(
      0,
      Math.min(
        23,
        Math.round(((e.offsetX - 5) / (chart.clientWidth - 57)) * 23),
      ),
    );
    draw();
  };
  chart.onkeydown = (e) => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    cursor = Math.max(
      0,
      Math.min(23, cursor + (e.key === "ArrowLeft" ? -1 : 1)),
    );
    draw();
  };
  new ResizeObserver(draw).observe(chart);
  async function loadRounds() {
    try {
      queue = await get("/api/round-queue");
    } catch {
      queue = null;
    }
    renderRounds();
    setTimeout(loadRounds, 60000);
  }
  loadRounds();
  return {
    spot(row) {
      live = row;
      readSpot();
    },
    history(data) {
      rows = data;
      draw();
    },
  };
}
