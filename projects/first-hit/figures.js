/* Interactive figures for "Do more hits mean fewer empty shortlists?".
   Numbers: summary.json (fixed comparison) and counts.csv (Figure 5), copied below. */
(() => {
"use strict";
const NS = "http://www.w3.org/2000/svg";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const C = {
  ink: "#1d2725", muted: "#55635e", faint: "#8b9894", rule: "#d8dfdc", grid: "#e7ecea",
  pass: "#116467", fail: "#e5e8e8", deep: "#174f55", goals: "#c4521f", gray: "#b8c2bf", soft: "#f4f6f4",
};
function S(tag, attrs, parent, text) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
  if (text !== undefined) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}
const nf = (n) => n.toLocaleString("en-US");
const sg = (v, d) => (v < 0 ? "−" : "+") + Math.abs(v).toFixed(d);

/* ---------- tooltip ---------- */
const tt = $("#tt");
function moveTip(ev) {
  const pad = 14, r = tt.getBoundingClientRect();
  let x = ev.clientX + pad, y = ev.clientY + pad;
  if (x + r.width > innerWidth - 8) x = ev.clientX - r.width - pad;
  if (y + r.height > innerHeight - 8) y = ev.clientY - r.height - pad;
  tt.style.left = Math.max(6, x) + "px"; tt.style.top = Math.max(6, y) + "px";
}
function showTip(html, ev) { tt.innerHTML = html; tt.classList.add("on"); moveTip(ev); }
function hideTip() { tt.classList.remove("on"); }
function tip(el, fn) {
  el.addEventListener("mouseenter", (e) => showTip(fn(), e));
  el.addEventListener("mousemove", moveTip);
  el.addEventListener("mouseleave", hideTip);
}
function tipAt(el, html) {
  const r = el.getBoundingClientRect();
  showTip(html, { clientX: r.left + r.width / 2, clientY: r.bottom });
}

/* ---------- responsive chart registry ---------- */
const redraws = [];
function chart(el, draw) {
  if (!el) return () => {};
  const run = () => { el.innerHTML = ""; draw(el, Math.max(280, Math.floor(el.clientWidth))); };
  redraws.push(run); run();
  return run;
}
let rt;
addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => redraws.forEach((r) => r()), 140); });
const svgRoot = (el, W, Hh, label) => S("svg", { width: W, height: Hh, viewBox: `0 0 ${W} ${Hh}`, role: "img", "aria-label": label || "" }, el);
const T = (svg, x, y, text, o = {}) => S("text", Object.assign({ x, y, "font-size": 12.5, fill: C.ink }, o), svg, text);

/* ---------- glossary terms ---------- */
const TERMS = {
  ipsae: "<b>ipSAE</b> — an interface confidence score computed from a structure predictor’s predicted alignment errors. Higher means more confidence in the predicted interface. It does not decide hits here; only the recorded assay does.",
};
$$(".t").forEach((el) => {
  const html = TERMS[el.dataset.t];
  if (!html) return;
  el.tabIndex = 0;
  tip(el, () => html);
  el.addEventListener("focus", () => tipAt(el, html));
  el.addEventListener("blur", hideTip);
});

/* ---------- contents bar: active section + progress ---------- */
(() => {
  const links = $$(".toc a");
  const secs = links.map((a) => $(a.getAttribute("href"))).filter(Boolean);
  const bar = $("#progress");
  function onScroll() {
    let cur = null;
    for (const s of secs) if (s.getBoundingClientRect().top <= 140) cur = s;
    links.forEach((a) => a.classList.toggle("on", !!cur && a.getAttribute("href") === "#" + cur.id));
    const on = links.find((a) => a.classList.contains("on"));
    if (on) { const p = on.parentElement; const l = on.offsetLeft - p.clientWidth / 2 + on.clientWidth / 2; if (Math.abs(p.scrollLeft - l) > 40) p.scrollTo({ left: l, behavior: "smooth" }); }
    const h = document.documentElement.scrollHeight - innerHeight;
    bar.style.width = (h > 0 ? 100 * scrollY / h : 0) + "%";
  }
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
})();

/* ================= Figure 1: two illustrative changes ================= */
chart($("#sketch"), (el, W) => {
  const cases = [
    { title: "Finding the first hit", before: 0, note: "One fewer empty shortlist" },
    { title: "Finding one more hit", before: 8, note: "No change in empty shortlists" },
  ];
  const two = W >= 640, pw = two ? (W - 30) / 2 : W;
  const r = Math.min(8, (pw - 70) / 44), gap = (pw - 70) / 20;
  const ph = 132, Hh = two ? ph : ph * 2 + 16;
  const svg = svgRoot(el, W, Hh, "Two illustrative changes, each adding one hit to a shortlist of 20");
  cases.forEach((c, k) => {
    const x0 = two ? k * (pw + 30) : 0, y0 = two ? 0 : k * (ph + 16);
    T(svg, x0, y0 + 16, c.title, { "font-size": 15, "font-weight": 650 });
    [["Before", c.before, false], ["After", c.before + 1, true]].forEach(([lab, n, after], j) => {
      const y = y0 + 44 + j * 30;
      const g = S("g", {}, svg);
      T(g, x0, y + 4.5, lab, { "font-size": 12.5, fill: C.muted });
      for (let i = 0; i < 20; i++) {
        const hit = i < n, added = after && i === n - 1;
        S("circle", { cx: x0 + 52 + i * gap + gap / 2, cy: y, r, fill: added ? C.goals : hit ? C.pass : "#fff", stroke: hit ? "none" : C.gray, "stroke-width": 1.5 }, g);
      }
      T(g, x0 + pw - 4, y + 5, String(n), { "text-anchor": "end", "font-size": 15, "font-weight": 700 });
      S("rect", { x: x0, y: y - 13, width: pw, height: 26, fill: "transparent" }, g);
      tip(g, () => `<b>${lab}: ${n} hit${n === 1 ? "" : "s"}</b> among 20 selections${after ? "<br><span class='k'>The orange circle is the added hit.</span>" : ""}`);
    });
    T(svg, x0, y0 + 122, c.note, { "font-size": 13, fill: k === 0 ? C.goals : C.muted, "font-weight": 600 });
  });
});

/* ================= Figure 3: decomposition of the mean gain ================= */
chart($("#decomp"), (el, W) => {
  const first = 0.00262821, extra = 0.1525641, tot = first + extra;
  const L = 0, R = 0, bw = W - L - R, h = 34, y = 40;
  const svg = svgRoot(el, W, 132, "Of the +0.155 change in mean hits, 1.7 percent came from the first hit and 98.3 percent from additional hits");
  T(svg, 0, 18, W < 480 ? "Mean change: +0.155 hits per shortlist" : "Change in mean count: +0.15519 hits per shortlist", { "font-size": 13.5, "font-weight": 650 });
  const w1 = Math.max(3, bw * first / tot);
  const segs = [
    { x: L, w: w1, fill: C.goals, html: "<b>First hit: +0.00263</b> (1.7%)<br>P(<i>H</i> ≥ 1): 84.263% → 84.526%<br><span class='k'>0.263 percentage points, 0.00263 in count units</span>" },
    { x: L + w1 + 2, w: bw - w1 - 2, fill: C.pass, html: "<b>Additional hits: +0.15256</b> (98.3%)<br>E[max(<i>H</i> − 1, 0)]: 4.09199 → 4.24455 per 20" },
  ];
  segs.forEach((s) => { const r = S("rect", { x: s.x, y, width: s.w, height: h, rx: 3, fill: s.fill }, svg); tip(r, () => s.html); });
  T(svg, L + w1 + 12, y + h / 2 + 5, "98.3% · additional hits · +0.15256", { fill: "#fff", "font-size": 13.5, "font-weight": 650 });
  S("path", { d: `M${L + w1 / 2} ${y + h + 2}V${y + h + 22}H${L + 16}`, stroke: C.goals, fill: "none", "stroke-width": 1.4 }, svg);
  T(svg, L + 20, y + h + 26, "1.7% · first hit · +0.00263", { fill: C.goals, "font-size": 13, "font-weight": 650 });
});

/* ================= Figure 4: paired bootstrap intervals ================= */
chart($("#intervals"), (el, W) => {
  const panels = [
    { title: "Mean hit count", unit: "Change in hits per 20", lo: 0.02978449, hi: 0.28121706, est: 0.15519231, dom: [-0.1, 0.35], ticks: [-0.1, 0, 0.1, 0.2, 0.3], d: 3, good: "favors review →", goodRight: true },
    { title: "Complete-miss risk", unit: "Change in percentage points", lo: -1.10766265, hi: 0.14220918, est: -0.34100091, up: 0.09236989, dom: [-1.4, 0.4], ticks: [-1.2, -0.8, -0.4, 0, 0.4], d: 3, good: "← favors review", goodRight: false },
  ];
  const two = W >= 640, pw = two ? (W - 40) / 2 : W, ph = 150;
  const svg = svgRoot(el, W, two ? ph : ph * 2 + 20, "Mean gain +0.155 with 95% interval +0.030 to +0.281; risk change −0.341 points with 95% interval −1.108 to +0.142");
  panels.forEach((p, k) => {
    const x0 = two ? k * (pw + 40) : 0, y0 = two ? 0 : k * (ph + 20);
    const sx = (v) => x0 + 10 + (pw - 20) * (v - p.dom[0]) / (p.dom[1] - p.dom[0]);
    T(svg, x0, y0 + 16, p.title, { "font-size": 15, "font-weight": 650 });
    T(svg, x0, y0 + 34, p.unit, { "font-size": 12.5, fill: C.muted });
    const yb = y0 + 88;
    S("line", { x1: sx(p.dom[0]), x2: sx(p.dom[1]), y1: yb + 26, y2: yb + 26, stroke: C.rule }, svg);
    p.ticks.forEach((t) => {
      S("line", { x1: sx(t), x2: sx(t), y1: yb + 26, y2: yb + 31, stroke: C.faint }, svg);
      T(svg, sx(t), yb + 45, (t > 0 ? "+" : t < 0 ? "−" : "") + Math.abs(t).toFixed(1).replace(/\.0$/, ""), { "text-anchor": "middle", "font-size": 12, fill: C.muted });
    });
    S("line", { x1: sx(0), x2: sx(0), y1: y0 + 62, y2: yb + 26, stroke: C.faint, "stroke-dasharray": "4 4" }, svg);
    T(svg, p.goodRight ? sx(p.dom[1]) : sx(p.dom[0]), y0 + 56, p.good, { "text-anchor": p.goodRight ? "end" : "start", "font-size": 12, fill: C.pass, "font-weight": 600 });
    const g = S("g", {}, svg);
    S("line", { x1: sx(p.lo), x2: sx(p.hi), y1: yb, y2: yb, stroke: C.pass, "stroke-width": 4, "stroke-linecap": "round" }, g);
    [p.lo, p.hi].forEach((v) => S("line", { x1: sx(v), x2: sx(v), y1: yb - 8, y2: yb + 8, stroke: C.pass, "stroke-width": 2.5 }, g));
    S("circle", { cx: sx(p.est), cy: yb, r: 7, fill: C.deep, stroke: "#fff", "stroke-width": 2 }, g);
    T(g, sx(p.est), yb - 15, sg(p.est, p.d), { "text-anchor": "middle", "font-size": 15, "font-weight": 700 });
    T(g, sx(p.lo), yb + 20, sg(p.lo, p.d), { "text-anchor": "middle", "font-size": 11.5, fill: C.muted });
    T(g, sx(p.hi), yb + 20, sg(p.hi, p.d), { "text-anchor": "middle", "font-size": 11.5, fill: C.muted });
    if (p.up !== undefined) {
      S("path", { d: `M${sx(p.up)} ${y0 + 61}V${yb - 10}`, stroke: C.goals, "stroke-width": 1.6 }, g);
      T(g, x0 + pw, y0 + 56, "one-sided upper 95%: " + sg(p.up, 3), { "font-size": 11.5, fill: C.goals, "text-anchor": "end" });
    }
    S("rect", { x: x0, y: yb - 36, width: pw, height: 62, fill: "transparent" }, g);
    tip(g, () => `<b>${p.title}</b><br>Estimate ${sg(p.est, p.d)}<br>95% interval ${sg(p.lo, p.d)} to ${sg(p.hi, p.d)}${p.up !== undefined ? `<br>One-sided 95% upper limit ${sg(p.up, p.d)}` : ""}<hr><span class='k'>Review minus single score; ${p.unit.toLowerCase()}</span>`);
  });
});

/* ================= Figure 5: 105 pairs ================= */
(() => {
  const el = $("#pairs-chart"); if (!el) return;
  // counts.csv: [comparisons meeting the cutoff, lower miss risk, higher miss risk, extra share >= 90%]
  const counts = {
    combined: { non_tied: [105, 78, 27, 78], at_least_005: [87, 67, 20, 68], at_least_010: [73, 60, 13, 56], at_least_020: [63, 60, 3, 46] },
    Anthropic: { non_tied: [105, 63, 42, 84], at_least_005: [92, 57, 35, 74], at_least_010: [79, 46, 33, 68], at_least_020: [61, 40, 21, 55] },
    Overath: { non_tied: [105, 72, 33, 87], at_least_005: [84, 56, 28, 78], at_least_010: [75, 52, 23, 72], at_least_020: [64, 44, 20, 63] },
    VHH: { non_tied: [105, 83, 22, 41], at_least_005: [91, 77, 14, 32], at_least_010: [74, 65, 9, 20], at_least_020: [60, 57, 3, 9] },
  };
  const GAP = { non_tied: "any nonzero gap", at_least_005: "a gap of at least 0.05 hits", at_least_010: "a gap of at least 0.10 hits", at_least_020: "a gap of at least 0.20 hits" };
  const ARCH = { combined: "all three archives", Anthropic: "Anthropic", Overath: "Overath", VHH: "BenchBench VHH" };
  let arch = "combined", gap = "at_least_010";
  const draw = chart(el, (box, W) => {
    const [n, lower, higher, extra] = counts[arch][gap];
    $("#pair-n").textContent = n;
    $("#pair-extra").textContent = extra + " of " + n;
    const cols = W >= 560 ? 21 : 15, rows = Math.ceil(105 / cols);
    const cell = Math.min(30, Math.floor(W / cols)), sz = cell - 4;
    const svg = svgRoot(box, cols * cell, rows * cell + 4, `${n} of 105 pairs meet the cutoff; ${lower} lower risk, ${higher} higher risk`);
    for (let i = 0; i < 105; i++) {
      const kind = i < lower ? 0 : i < n ? 1 : 2;
      const r = S("rect", { x: (i % cols) * cell + 2, y: Math.floor(i / cols) * cell + 2, width: sz, height: sz, rx: 3, fill: [C.pass, C.goals, C.fail][kind] }, svg);
      const msg = [
        `<b>${lower} of ${n}</b> comparisons: the method with more hits also had a lower miss risk`,
        `<b>${higher} of ${n}</b> comparisons: the method with more hits had a higher miss risk`,
        `<b>${105 - n} of 105</b> pairs: mean gap below the cutoff`,
      ][kind];
      tip(r, () => `${msg}<hr><span class='k'>${ARCH[arch]}, ${GAP[gap]}</span>`);
    }
  });
  [["#pair-archive", (v) => { arch = v; }], ["#pair-gap", (v) => { gap = v; }]].forEach(([sel, set]) => {
    $$(sel + " button").forEach((b) => b.addEventListener("click", () => {
      set(b.dataset.v);
      $$(sel + " button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      draw();
    }));
  });
})();

/* ================= Figure 6: hidden reversals ================= */
(() => {
  const input = $("#lost"); if (!input) return;
  const before = 497, after = 456, eligible = 13642;
  const draw = chart($("#flows"), (el, W) => {
    const harm = Number(input.value), rescue = harm + (before - after), still = before - rescue;
    const narrow = W < 560, L = narrow ? 0 : 175, R = 10, bw = W - L - R, sx = (v) => bw * v / before;
    const h = 28, y1 = 22, y2 = y1 + h + (narrow ? 44 : 34);
    const svg = svgRoot(el, W, y2 + h + (narrow ? 46 : 30), `Single score ${before} complete misses, review ${after}; ${harm} new misses and ${rescue} rescued draws in this pairing`);
    const lab = (y, t) => narrow ? T(svg, 0, y - 6, t, { "font-size": 12.5, fill: C.muted }) : T(svg, L - 10, y + h / 2 + 4.5, t, { "text-anchor": "end", "font-size": 12.5, fill: C.muted });
    if (narrow) S("path", { d: `M${L} ${y1 + h}L${L + sx(still)} ${y1 + h}L${L + sx(still)} ${y2 - 22}L${L} ${y2 - 22}Z`, fill: C.fail, opacity: 0.8 }, svg);
    else S("path", { d: `M${L} ${y1 + h}L${L + sx(still)} ${y1 + h}L${L + sx(still)} ${y2}L${L} ${y2}Z`, fill: C.fail, opacity: 0.8 }, svg);
    lab(y1, `Single score · ${before} misses`);
    lab(y2, `Review · ${after} misses`);
    const seg = (x, y, w, fill, html, txt, txtFill) => {
      if (w <= 0) return;
      const r = S("rect", { x, y, width: Math.max(1.5, w), height: h, rx: 2, fill }, svg);
      tip(r, () => html);
      if (txt && w > 46) T(svg, x + w / 2, y + h / 2 + 4.5, txt, { "text-anchor": "middle", "font-size": 12.5, "font-weight": 650, fill: txtFill || "#fff" });
      else if (txt && fill !== "#7d8b8e") T(svg, x + Math.max(1.5, w), y - 5, txt, { "text-anchor": "end", "font-size": 12.5, "font-weight": 650, fill: C.ink });
    };
    seg(L, y1, sx(still) - 1, "#7d8b8e", `<b>${nf(still)}</b> draws missed by both methods`, nf(still));
    seg(L + sx(still) + 1, y1, sx(rescue) - 1, C.pass, `<b>${nf(rescue)}</b> draws rescued by review<br><span class='k'>single score missed every hit; review found one or more</span>`, nf(rescue));
    seg(L, y2, sx(still) - 1, "#7d8b8e", `<b>${nf(still)}</b> draws missed by both methods`, nf(still));
    seg(L + sx(still) + 1, y2, sx(harm) - 1, C.goals, `<b>${nf(harm)}</b> new complete misses<br><span class='k'>single score found a hit; review missed every hit</span>`, nf(harm));
    const net = `Net change: ${nf(after)} − ${nf(before)} = −${before - after} misses out of ${nf(eligible)} eligible draws, whatever the pairing`;
    if (narrow) { T(svg, L, y2 + h + 20, net.split(" out of")[0], { "font-size": 12.5, fill: C.muted }); T(svg, L, y2 + h + 36, "out of" + net.split(" out of")[1], { "font-size": 12.5, fill: C.muted }); }
    else T(svg, 0, y2 + h + 20, net, { "font-size": 12.5, fill: C.muted });
  });
  function table() {
    const harm = Number(input.value);
    $("#loss").textContent = nf(harm);
    $("#rescue").textContent = nf(harm + (before - after));
    $("#stable").textContent = nf(eligible - before - harm);
    $("#still").textContent = nf(after - harm);
  }
  input.addEventListener("input", () => { table(); draw(); });
  table();
})();
})();
