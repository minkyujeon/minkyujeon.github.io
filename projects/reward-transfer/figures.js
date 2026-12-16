/* Interactive figures for "Do protein design gains transfer across models?".
   Data: window.RT_DATA (data.js, generated from the CSV files in this folder). */
(() => {
"use strict";
const D = window.RT_DATA;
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
const sg = (v, d) => (v < 0 ? "−" : "+") + Math.abs(v).toFixed(d);
const fx = (v, d) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(d);
const pct = (a, b) => (100 * a / b).toFixed(1) + "%";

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
function axis(svg, sx, ticks, y, fmt) {
  S("line", { x1: sx(ticks[0]), x2: sx(ticks[ticks.length - 1]), y1: y, y2: y, stroke: C.rule }, svg);
  ticks.forEach((t) => {
    S("line", { x1: sx(t), x2: sx(t), y1: y, y2: y + 5, stroke: C.faint }, svg);
    T(svg, sx(t), y + 18, fmt(t), { "text-anchor": "middle", "font-size": 11.5, fill: C.muted });
  });
}
const tickFmt = (d) => (t) => (t > 0 ? "+" : t < 0 ? "−" : "") + Math.abs(t).toFixed(d);

/* ---------- glossary terms ---------- */
const TERMS = {
  loss: "<b>Loss</b> — BindCraft 2’s AF2-based combination of several penalties. Lower is better.",
  plddt: "<b>pLDDT</b> — a predictor’s local confidence in the binder, 0–100. Higher is better.",
  rmsd: "<b>RMSD</b> — root-mean-square deviation between corresponding binder backbone positions, in Å. Align the binders for fold (shape), the targets for pose (placement). Lower means closer agreement.",
  iptm: "<b>ipTM</b> — confidence in how the protein chains fit together, 0–1. Higher is better.",
  ap: "<b>Average precision (AP)</b> — the mean of the precision values at each binder’s rank. 1 means every binder ranked above every non-binder.",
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

const TNAME = { CrSAS6: "CrSAS6", DerF7: "Der f 7", DerF21: "Der f 21", TrkA: "TrkA", Insulin: "insulin receptor" };
const GNAME = { af2: "AF2", boltz2: "Boltz-2", esm_fast: "ESMFold2-Fast" };

/* ================= Figure 1: logged vs fixed loss change, per search ================= */
chart($("#rescore"), (el, W) => {
  const OUT = { held: ["held up under fixed AF2", C.pass], reversed: ["scored worse on recheck", C.goals], tied: ["tied in the log and on recheck", C.gray] };
  const rows = D.loss.map(([t, ls, le, fs, fe]) => {
    const dl = le - ls, df = fe - fs;
    return { t, ls, le, fs, fe, dl, df, k: Math.abs(dl) < 1e-12 ? "tied" : df < 0 ? "held" : "reversed" };
  });
  const order = { held: 0, reversed: 1, tied: 2 };
  const groups = ["TrkA", "CrSAS6"].map((t) => ({ t, rows: rows.filter((r) => r.t === t).sort((a, b) => order[a.k] - order[b.k] || a.dl - b.dl) }));
  const lo = Math.min(...rows.map((r) => Math.min(r.dl, r.df))), hi = Math.max(...rows.map((r) => Math.max(r.dl, r.df)));
  const dom = [Math.floor(lo * 4) / 4, Math.max(0.25, Math.ceil(hi * 4) / 4)];
  const narrow = W < 560, L = narrow ? 84 : 150, R = 16, rh = 19, top = 34;
  const sx = (v) => L + (W - L - R) * (v - dom[0]) / (dom[1] - dom[0]);
  const nrows = rows.length + groups.length;
  const Hh = top + nrows * rh + 46;
  const svg = svgRoot(el, W, Hh, "Change in logged and fixed AF2 loss for 19 BindCraft 2 searches: 5 held up, 10 scored worse on recheck, 4 tied");
  T(svg, sx(dom[0]), 14, "← loss fell (better)", { "font-size": 12, fill: C.pass, "font-weight": 600 });
  T(svg, sx(dom[1]), 14, "loss rose →", { "font-size": 12, fill: C.goals, "font-weight": 600, "text-anchor": "end" });
  S("line", { x1: sx(0), x2: sx(0), y1: 22, y2: top + nrows * rh, stroke: C.faint, "stroke-dasharray": "4 4" }, svg);
  let y = top;
  groups.forEach((g) => {
    T(svg, 0, y + 13, `${g.t} · ${g.rows.length} searches`, { "font-size": 12.5, "font-weight": 700 });
    y += rh;
    g.rows.forEach((r, i) => {
      const yc = y + rh / 2, col = OUT[r.k][1];
      const grp = S("g", {}, svg);
      T(grp, narrow ? 8 : 14, yc + 4, narrow ? `#${i + 1}` : `search ${i + 1}`, { "font-size": 11.5, fill: C.muted });
      if (r.k !== "tied") S("line", { x1: sx(r.dl), x2: sx(r.df), y1: yc, y2: yc, stroke: col, "stroke-width": 1.6, opacity: 0.6 }, grp);
      S("circle", { cx: sx(r.dl), cy: yc, r: 5, fill: "#fff", stroke: C.muted, "stroke-width": 1.8 }, grp);
      S("circle", { cx: sx(r.df), cy: yc, r: 5, fill: col }, grp);
      S("rect", { x: 0, y, width: W, height: rh, fill: "transparent" }, grp);
      tip(grp, () => `<b>${r.t}, search ${i + 1}</b>: ${OUT[r.k][0]}<br>Logged loss ${r.ls.toFixed(3)} → ${r.le.toFixed(3)} (${sg(r.dl, 3)})<br>Fixed AF2 loss ${r.fs.toFixed(3)} → ${r.fe.toFixed(3)} (${sg(r.df, 3)})<hr><span class='k'>Start = entering the mutation stage; end = after 14 proposed mutations</span>`);
      y += rh;
    });
  });
  const step = narrow ? 1 : 0.5, ticks = [];
  for (let t = Math.ceil(dom[0] / step) * step; t <= dom[1] + 1e-9; t += step) ticks.push(+t.toFixed(2));
  axis(svg, sx, ticks, y + 6, tickFmt(narrow ? 0 : 1));
  T(svg, (sx(dom[0]) + sx(dom[1])) / 2, y + 40, "End minus start, loss units", { "text-anchor": "middle", "font-size": 12, fill: C.muted });
});

/* ================= Figure 3: score-guided minus random acceptance, CD45 step 30 ================= */
chart($("#contrast"), (el, W) => {
  const panels = [
    { m: "binder_pLDDT", title: "Binder confidence · pLDDT points", dom: [-20, 20], ticks: [-20, -10, 0, 10, 20], d: 2, note: "negative = lower confidence" },
    { m: "self_rmsd", title: "Fold RMSD · Å", dom: [-5, 5], ticks: [-5, -2.5, 0, 2.5, 5], d: 2, note: "positive = harder to reproduce the shape" },
    { m: "pose_rmsd", title: "Pose RMSD · Å", dom: [-10, 10], ticks: [-10, -5, 0, 5, 10], d: 2, note: "positive = placement further from the design" },
  ];
  const models = [["esm_fast", "ESMFold2-Fast", C.pass], ["boltz2", "Boltz-2", C.goals]];
  const narrow = W < 560, L = narrow ? 0 : 130, R = 130, ph = narrow ? 144 : 104;
  const svg = svgRoot(el, W, panels.length * ph + 6, "Score-based minus random acceptance on CD45 at step 30, with 95% bootstrap intervals");
  panels.forEach((p, k) => {
    const y0 = k * ph, sx = (v) => L + (W - L - R) * (v - p.dom[0]) / (p.dom[1] - p.dom[0]);
    T(svg, 0, y0 + 16, p.title, { "font-size": 13.5, "font-weight": 650 });
    if (narrow) T(svg, 0, y0 + 33, p.note, { "font-size": 11.5, fill: C.muted });
    else T(svg, W, y0 + 16, p.note, { "font-size": 11.5, fill: C.muted, "text-anchor": "end" });
    const rows0 = y0 + (narrow ? 58 : 32);
    S("line", { x1: sx(0), x2: sx(0), y1: rows0 - 8, y2: rows0 + 2 * 22 + 2, stroke: C.faint, "stroke-dasharray": "4 4" }, svg);
    models.forEach(([key, name, col], j) => {
      const r = D.contrasts.find((c) => c[0] === key && c[1] === p.m);
      if (!r) return;
      const [, , guided, random, est, lo, hi] = r;
      const yc = rows0 + j * 22 + 8, g = S("g", {}, svg);
      if (narrow) T(g, sx(p.dom[0]), yc - 8, name, { "font-size": 11, fill: C.muted });
      else T(g, L - 10, yc + 4, name, { "text-anchor": "end", "font-size": 12, fill: C.muted });
      S("line", { x1: sx(lo), x2: sx(hi), y1: yc, y2: yc, stroke: col, "stroke-width": 3, "stroke-linecap": "round" }, g);
      S("circle", { cx: sx(est), cy: yc, r: 6, fill: col, stroke: "#fff", "stroke-width": 2 }, g);
      T(g, W - R + 10, yc + 4, `${sg(est, 2)} [${sg(lo, 2)}, ${sg(hi, 2)}]`, { "font-size": 11.5 });
      S("rect", { x: 0, y: yc - 11, width: W, height: 22, fill: "transparent" }, g);
      tip(g, () => `<b>${name}: ${p.title.split(" · ")[0].toLowerCase()}</b><br>Score-based acceptance ${fx(guided, 2)} · random acceptance ${fx(random, 2)}<br>Difference ${sg(est, 2)}, 95% interval ${sg(lo, 2)} to ${sg(hi, 2)}<hr><span class='k'>Change from the start to step 30. The difference is the median of within-seed differences (seeds 0, 102, 103), so it need not equal the gap between the two arms.</span>`);
    });
    axis(svg, sx, p.ticks, rows0 + 2 * 22 + 4, tickFmt(p.d === 2 && p.dom[1] === 5 ? 1 : 0));
  });
});

/* ================= Figure 4: guide exchange ================= */
(() => {
  const el = $("#exchange-chart"); if (!el) return;
  let mode = "all", target = "TrkA", margin = 0;
  const sel = () => D.guides.filter(([t]) => mode === "all" || (mode === "only" ? t === target : t !== target));
  const draw = chart(el, (box, W) => {
    const rows = sel();
    const vals = Object.keys(GNAME).map((g) => {
      const grp = rows.filter((r) => r[1] === g), n = grp.length;
      return { g, n, dG: grp.reduce((a, r) => a + r[2], 0) / n, dA: grp.reduce((a, r) => a + r[3], 0) / n };
    });
    const lo = Math.min(-0.1, ...vals.map((v) => Math.min(v.dG, v.dA))), hi = Math.max(0.3, ...vals.map((v) => Math.max(v.dG, v.dA)));
    const narrow = W < 560, L = narrow ? 0 : 120, R = 64, bh = 14, gh = narrow ? 64 : 50;
    const sx = (v) => L + (W - L - R) * (v - lo) / (hi - lo);
    const svg = svgRoot(box, W, vals.length * gh + 34, "Mean change in guide ipTM and OpenFold3 ipTM for each guide");
    S("line", { x1: sx(0), x2: sx(0), y1: 0, y2: vals.length * gh, stroke: C.faint, "stroke-dasharray": "4 4" }, svg);
    vals.forEach((v, i) => {
      const y0 = i * gh + (narrow ? 18 : 8);
      if (narrow) T(svg, 0, y0 - 4, GNAME[v.g], { "font-size": 12.5, "font-weight": 650 });
      else T(svg, L - 10, y0 + bh + 4, GNAME[v.g], { "text-anchor": "end", "font-size": 13, "font-weight": 650 });
      [["dG", C.pass, "guide’s own ipTM (ΔG)"], ["dA", C.goals, "OpenFold3 ipTM (ΔA)"]].forEach(([k, col, lab], j) => {
        const val = v[k], y = y0 + j * (bh + 3);
        const r = S("rect", { x: Math.min(sx(0), sx(val)), y, width: Math.max(1.5, Math.abs(sx(val) - sx(0))), height: bh, rx: 2, fill: col }, svg);
        T(svg, (val >= 0 ? sx(Math.max(val, 0)) + 6 : sx(0) + 6), y + bh - 2.5, sg(val, 4), { "font-size": 11.5 });
        tip(r, () => `<b>${GNAME[v.g]}-guided: ${lab}</b><br>mean ${sg(val, 4)} over ${v.n} starts`);
      });
    });
    const ticks = []; for (let t = Math.ceil(lo * 10) / 10; t <= hi + 1e-9; t += 0.1) ticks.push(+t.toFixed(1));
    axis(svg, sx, ticks, vals.length * gh + 4, tickFmt(1));
    // table
    Object.keys(GNAME).forEach((g) => {
      const grp = rows.filter((r) => r[1] === g), gains = grp.filter((r) => r[2] > margin);
      const cells = $(`[data-guide="${g}"]`).cells;
      const ratio = (n) => gains.length ? `${n} / ${gains.length}` : "—";
      cells[1].textContent = `${gains.length} / ${grp.length}`;
      cells[2].textContent = ratio(gains.filter((r) => r[3] > margin).length);
      cells[3].textContent = ratio(gains.filter((r) => r[3] < -margin).length);
    });
    $("#ex-count").textContent = (rows.length / 3) + " starts per guide" + (mode === "all" ? "" : mode === "omit" ? ` (without ${TNAME[target]})` : ` (${TNAME[target]} only)`);
  });
  const bind = (id, set) => $$(`#${id} button`).forEach((b) => b.addEventListener("click", () => {
    set(b.dataset.v);
    $$(`#${id} button`).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    $("#ex-target").hidden = mode === "all";
    draw();
  }));
  bind("ex-mode", (v) => { mode = v; });
  bind("ex-target", (v) => { target = v; });
  bind("ex-margin", (v) => { margin = Number(v); });
})();

/* ================= Figure 5: two auditors on the same 158 Boltz-2 gains ================= */
chart($("#agree"), (el, W) => {
  const pts = D.cycles.filter(([g]) => g > 0).map(([g, f, a]) => ({ g, f, a, k: a > 0 && f > 0 ? "up" : a < 0 && f < 0 ? "down" : "mixed" }));
  const ext = Math.max(...pts.map((p) => Math.max(Math.abs(p.a), Math.abs(p.f))));
  const tstep = ext >= 0.5 ? 0.2 : 0.1, m = +(Math.ceil(ext / tstep) * tstep).toFixed(1);
  const side = Math.min(W, 520), L = 46, B = 40, P = side - L - 10;
  const sx = (v) => L + P * (v + m) / (2 * m), sy = (v) => 10 + P * (m - v) / (2 * m);
  const svg = svgRoot(el, side, P + 10 + B, "Changes in AF2 ipTM (horizontal) and ESMFold2-Fast ipTM (vertical) for 158 paths with a Boltz-2 gain");
  S("rect", { x: sx(0), y: sy(m), width: sx(m) - sx(0), height: sy(0) - sy(m), fill: "#e8f1f0" }, svg);
  S("rect", { x: sx(-m), y: sy(0), width: sx(0) - sx(-m), height: sy(-m) - sy(0), fill: "#f8ece6" }, svg);
  const ticks = []; for (let k = -Math.round(m / tstep); k <= Math.round(m / tstep); k++) ticks.push(+(k * tstep).toFixed(1));
  ticks.forEach((t) => {
    S("line", { x1: sx(t), x2: sx(t), y1: sy(m), y2: sy(-m), stroke: t === 0 ? C.faint : C.grid, "stroke-dasharray": t === 0 ? "4 4" : "" }, svg);
    S("line", { x1: sx(-m), x2: sx(m), y1: sy(t), y2: sy(t), stroke: t === 0 ? C.faint : C.grid, "stroke-dasharray": t === 0 ? "4 4" : "" }, svg);
    T(svg, sx(t), sy(-m) + 16, tickFmt(1)(t), { "text-anchor": "middle", "font-size": 11, fill: C.muted });
    T(svg, L - 6, sy(t) + 4, tickFmt(1)(t), { "text-anchor": "end", "font-size": 11, fill: C.muted });
  });
  T(svg, sx(0), sy(-m) + 34, "Change in AF2 ipTM, cycle 1 → 7", { "text-anchor": "middle", "font-size": 12, fill: C.muted });
  const yl = T(svg, 12, sy(0), "Change in ESMFold2-Fast ipTM", { "text-anchor": "middle", "font-size": 12, fill: C.muted });
  yl.setAttribute("transform", `rotate(-90 12 ${sy(0)})`);
  const col = { up: C.pass, down: C.goals, mixed: "#9aa6a2" };
  pts.forEach((p) => {
    const c = S("circle", { cx: sx(p.a), cy: sy(p.f), r: 4.2, fill: col[p.k], "fill-opacity": 0.8, stroke: "#fff", "stroke-width": 0.8 }, svg);
    tip(c, () => `<b>${p.k === "up" ? "Both auditors rose" : p.k === "down" ? "Both auditors fell" : "One rose, one fell"}</b><br>Boltz-2 (guide) ${sg(p.g, 3)}<br>AF2 ${sg(p.a, 3)} · ESMFold2-Fast ${sg(p.f, 3)}`);
  });
  const n = (k) => pts.filter((p) => p.k === k).length;
  const nA = pts.filter((p) => p.k === "mixed" && p.a > 0).length, nF = pts.filter((p) => p.k === "mixed" && p.f > 0).length;
  if (side < 460) return; // narrow screens: counts are in the legend below
  const lab = (x, y, t, anchor, c) => T(svg, x, y, t, { "text-anchor": anchor, "font-size": 12.5, "font-weight": 700, fill: c });
  lab(sx(m) - 6, sy(m) + 16, `${n("up")} both rose`, "end", C.pass);
  lab(sx(-m) + 6, sy(-m) - 8, `${n("down")} both fell`, "start", C.goals);
  lab(sx(m) - 6, sy(-m) - 8, `${nA} AF2 only`, "end", C.muted);
  lab(sx(-m) + 6, sy(m) + 16, `${nF} ESMFold2-Fast only`, "start", C.muted);
});

/* ================= Figure 6: agreement by window ================= */
chart($("#windows"), (el, W) => {
  const order = [["1", "5"], ["5", "7"], ["1", "7"]];
  const rows = order.map(([s, e]) => D.windows.find((w) => w[0] === s && w[1] === e));
  const h = 30, gh = 64, svg = svgRoot(el, W, rows.length * gh + 4, "Share of Boltz-2 gains confirmed by both auditors in each window");
  rows.forEach(([s, e, n, up, down], i) => {
    const mixed = n - up - down, y = i * gh + 22;
    T(svg, 0, y - 7, `Cycles ${s} → ${e}`, { "font-size": 13, "font-weight": 650 });
    T(svg, W, y - 7, `${up}/${n} both up · ${pct(up, n)}`, { "font-size": 12.5, fill: C.muted, "text-anchor": "end" });
    let x = 0;
    [[up, C.pass, "both auditors up", "#fff"], [mixed, "#b8c2bf", "mixed or tied", C.ink], [down, C.goals, "both auditors down", "#fff"]].forEach(([v, c, lab, tc]) => {
      const w = W * v / n;
      const r = S("rect", { x: x + (x ? 1 : 0), y, width: Math.max(1, w - (x ? 1 : 0)), height: h, rx: 2, fill: c }, svg);
      if (w > 28) T(svg, x + w / 2, y + h / 2 + 4.5, String(v), { "text-anchor": "middle", "font-size": 12.5, "font-weight": 650, fill: tc });
      tip(r, () => `<b>${v} of ${n}</b> paths with a Boltz-2 gain (${pct(v, n)})<br>${lab}, cycles ${s} → ${e}`);
      x += w;
    });
  });
});

/* ================= Figure 7: AP toy ================= */
(() => {
  const el = $("#ap-toy"); if (!el) return;
  const binders = new Set([1, 4]);
  const draw = chart(el, (box, W) => {
    const n = 8, cw = Math.min(70, (W - 4) / n), sz = cw - 8, x0 = (W - cw * n) / 2;
    const svg = svgRoot(box, W, sz + 64, "Eight ranked designs; click to mark binders");
    let found = 0; const precs = [];
    for (let r = 1; r <= n; r++) {
      const isB = binders.has(r), x = x0 + (r - 1) * cw + 4;
      if (isB) { found++; precs.push(found / r); }
      const g = S("g", { style: "cursor:pointer", tabindex: 0, role: "button", "aria-label": `rank ${r}${isB ? ", binder" : ""}` }, svg);
      S("rect", { x, y: 18, width: sz, height: sz, rx: 6, fill: isB ? C.pass : "#fff", stroke: isB ? C.pass : C.gray, "stroke-width": 1.5 }, g);
      T(g, x + sz / 2, 12, `rank ${r}`, { "text-anchor": "middle", "font-size": 11, fill: C.muted });
      if (sz >= 46) T(g, x + sz / 2, 18 + sz / 2 + 5, isB ? "binder" : "—", { "text-anchor": "middle", "font-size": 12, fill: isB ? "#fff" : C.faint, "font-weight": isB ? 650 : 400 });
      if (isB) T(g, x + sz / 2, 18 + sz + 18, `${found}/${r}`, { "text-anchor": "middle", "font-size": 12.5, "font-weight": 700, fill: C.pass });
      const toggle = () => { binders.has(r) ? binders.delete(r) : binders.add(r); draw(); };
      g.addEventListener("click", toggle);
      g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
    }
    T(svg, x0, 18 + sz + 38, "precision at each binder", { "font-size": 11, fill: C.muted });
    const out = $("#ap-out");
    if (!precs.length) out.innerHTML = "Mark at least one binder to compute AP.";
    else {
      const ap = precs.reduce((a, b) => a + b, 0) / precs.length;
      out.innerHTML = `AP = (${precs.map((p) => +p.toFixed(3)).join(" + ")}) / ${precs.length} = <b>${ap.toFixed(3).replace(/0+$/, "").replace(/\.$/, "")}</b>`;
    }
  });
})();
})();
