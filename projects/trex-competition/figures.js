/* Interactive figures for "Where our binder designs came from".
   Data: window.TREX_DATA (data.js, built from the report CSVs and gallery PDFs) plus the
   small tables below, copied from the report text. Every chart is drawn at the container's
   pixel width and redrawn on resize. */
(() => {
"use strict";
const D = window.TREX_DATA;
const NS = "http://www.w3.org/2000/svg";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const C = {
  ink: "#1d2725", muted: "#55635e", faint: "#8b9894", rule: "#d8dfdc", grid: "#e7ecea",
  su: "#00908a", goals: "#c4521f", pass: "#116467", fail: "#e5e8e8", deep: "#174f55",
  hot: "#ff8c26", peach: "#e9a160", purple: "#8f6db8", gold: "#e8a621", mut: "#cf3b33",
  binder: "#1457b5", wine: "#8b0000", gray: "#b8c2bf",
};
function S(tag, attrs, parent, text) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
  if (text !== undefined) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}
function H(tag, attrs, parent, html) {
  const e = document.createElement(tag);
  for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
  if (html !== undefined) e.innerHTML = html;
  if (parent) parent.appendChild(e);
  return e;
}
const f = (v, d = 2) => (v === null || v === undefined || Number.isNaN(v)) ? "—" : Number(v).toFixed(d);
const pct = (a, b) => (100 * a / b).toFixed(1) + "%";
const nf = (n) => n.toLocaleString("en-US");
function wrap(text, maxc) {
  const lines = []; let cur = "";
  text.split(" ").forEach((w) => { if (cur && (cur + " " + w).length > maxc) { lines.push(cur); cur = w; } else cur = cur ? cur + " " + w : w; });
  lines.push(cur); return lines;
}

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
function tip(el, fn, onEnter, onLeave) {
  el.addEventListener("mouseenter", (e) => { showTip(fn(), e); onEnter && onEnter(); });
  el.addEventListener("mousemove", moveTip);
  el.addEventListener("mouseleave", () => { hideTip(); onLeave && onLeave(); });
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
function svgRoot(el, W, Hh, label) {
  return S("svg", { width: W, height: Hh, viewBox: `0 0 ${W} ${Hh}`, role: "img", "aria-label": label || "" }, el);
}
function T(svg, x, y, text, o = {}) {
  return S("text", Object.assign({ x, y, "font-size": 12.5, fill: C.ink }, o), svg, text);
}

/* ---------- glossary terms ---------- */
const TERMS = {
  planner: "<b>Planner</b> — the LLM role that reads completed-job results, proposes the next jobs and explains why each is worth running.",
  controller: "<b>Controller</b> — deterministic code that checks proposals against fixed rules, enforces resource limits and schedules jobs on GPUs.",
  supervisor: "<b>Supervisor</b> — the LLM role that ranks the valid jobs. In the original T-REX, the Supervisor assigns each valid job to one of three priorities: Rescue, Explore or eXploit. The same LLM played Planner and Supervisor in each run.",
  route: "<b>Route</b> — generation or redesign jobs that use one particular method and configuration.",
  plddt: "<b>pLDDT</b> — the predictor's confidence in the binder's own structure, 0–100. Qualification needs ≥ 90.",
  ipae: "<b>iPAE</b> — predicted alignment error across the binding interface, in Å. Lower is better; qualification needs ≤ 7 Å.",
  rmsd: "<b>RMSD</b> — how far corresponding atoms lie apart after alignment, in Å. Pose RMSD aligns the targets first; binder-aligned RMSD aligns the binders. Qualification needs &lt; 1.5 Å.",
  su: "<b>SU, structurally unique hit</b> — one Foldseek cluster (TM-score cutoff 0.6) of qualified designs. Ten qualified designs in one cluster are one SU.",
  throughput: "<b>Hit throughput</b> — the number of SUs per worker GPU-hour.",
  gpuh: "<b>Worker GPU-hour</b> — one hour of work on a single GPU.",
  pka: "<b>pK<sub>a</sub></b> — the pH at which a group carries a proton half the time. Below it, the group is protonated more often.",
  hotspot: "<b>Hotspots</b> — target residues we asked the generators to contact.",
  nearmiss: "<b>Near miss</b> — failed strict AF2 qualification. At least two scores had to pass or miss their cutoffs by at most one margin (5 pLDDT points, 1.55 Å for iPAE or 0.3 Å for RMSD). The third score could miss by up to ten times its margin.",
  iptm: "<b>ipTM</b> — interface predicted TM-score, 0–1. Higher means more confidence in the interface.",
  ipsae: "<b>ipSAE</b> — an interface-confidence score derived from predicted alignment errors, 0–1. Higher is better.",
  parent: "<b>Parent</b> — the starting sequence that a redesign (a <i>variant</i>) was made from.",
  crop: "<b>Crop</b> — the short receptor segment used during design, here a short extracellular region of the receptor.",
};
$$(".t").forEach((el) => {
  const html = TERMS[el.dataset.t];
  if (!html) return;
  el.tabIndex = 0;
  tip(el, () => html);
  el.addEventListener("focus", () => tipAt(el, html));
  el.addEventListener("blur", hideTip);
});

/* ---------- citations ---------- */
const doi = (d) => ` <a href="https://doi.org/${d}">doi:${d}</a>`;
const REFS = {
  jeon: "Jeon M, Song J, Kim J, Zhong ED. Agentic campaign control for high-throughput de novo binder design. <i>bioRxiv</i> (2026).",
  complexa: "Didi K, Zhang Z, Zhou G, et al. Scaling atomistic protein binder design with generative pretraining and test-time compute. <i>ICLR</i> (2026).",
  bindcraft: "Pacesa M, Nickel L, Schellhaas C, et al. One-shot design of functional protein binders with BindCraft. <i>Nature</i> 646, 483–492 (2025)." + doi("10.1038/s41586-025-09429-6"),
  boltzgen: "Stark H, Faltings F, Choi M, et al. BoltzGen: toward universal binder design. <i>bioRxiv</i> (2025).",
  mpnn: "Dauparas J, Anishchenko I, Bennett N, et al. Robust deep learning–based protein sequence design using ProteinMPNN. <i>Science</i> 378, 49–56 (2022)." + doi("10.1126/science.add2187"),
  pxdesign: "Protenix Team, Ren M, Sun J, et al. PXDesign: fast, modular, and accurate de novo design of protein binders. <i>bioRxiv</i> (2025).",
  rfd4: "Corley N, Didi K, Kazman MW, et al. Biomolecular design through latent reasoning with RFD4-Proteina. <i>bioRxiv</i> (2026).",
  arcrefine: "Osumi K. ArcRefine improves de novo binder designs while preserving binding modes.",
  anthropic: 'Anthropic. Autonomous de novo protein binder design with Claude. Technical report (2026). <a href="https://assets.claude.com/30bf50e22a01388bb29bf077ee3f244531594b7a.pdf">PDF</a>',
  adaptyv: 'Adaptyv Bio. Construct and tag design. Documentation, accessed November 2026. <a href="https://docs.adaptyvbio.com/wiki/technologies/construct-tag-design">Link</a>',
  grimsley: "Grimsley GR, Scholtz JM, Pace CN. A summary of the measured pK values of the ionizable groups in folded proteins. <i>Protein Science</i> 18, 247–251 (2009).",
  fitch: "Fitch CA, Platzer G, Okon M, García-Moreno B, McIntosh LP. Arginine: its pK<sub>a</sub> value revisited. <i>Protein Science</i> 24, 752–761 (2015).",
  proton: "Jacobsen CP, Deweid L, Birnbaum F, et al. pH-sensitive binder design with Proton-PottsMPNN. <i>bioRxiv</i> (2026).",
  liu: 'Liu X, Tian X, Hao X, et al. A cross-reactive pH-dependent EGFR antibody with improved tumor selectivity and penetration obtained by structure-guided engineering. <i>Molecular Therapy – Oncolytics</i> 27, 256–269 (2022). <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC9703009/">PMC9703009</a>',
  bindcraft2: 'PacesaLab. BindCraft2. Software (2026). <a href="https://github.com/PacesaLab/BindCraft2">GitHub</a>',
  rfd3: "Butcher J, Krishna R, Mitra R, et al. De novo design of all-atom biomolecular interactions with RFdiffusion3. <i>bioRxiv</i> (2025).",
  esm: "Candido S, Hayes T, Derry A, et al. Language modeling materializes a world model of protein biology. <i>bioRxiv</i> (2026).",
  ahn: "Ahn G, Coventry B, Haefner E, et al. Computational design of pH-sensitive binders. <i>bioRxiv</i> (2025).",
  runge: "Runge S, Thøgersen H, Madsen K, Lau J, Rudolph R. Crystal structure of the ligand-bound glucagon-like peptide-1 receptor extracellular domain. <i>J. Biol. Chem.</i> 283, 11340–11347 (2008)." + doi("10.1074/jbc.M708740200"),
  koole: "Koole C, Reynolds CA, Mobarec JC, et al. Genetically encoded photocross-linkers determine the biological binding site of exendin-4 peptide in the N-terminal domain of the intact human glucagon-like peptide-1 receptor (GLP-1R). <i>J. Biol. Chem.</i> 292, 7131–7144 (2017).",
  lebron: "Lebrón JA, Bennett MJ, Vaughn DE, et al. Crystal structure of the hemochromatosis protein HFE and characterization of its interaction with transferrin receptor. <i>Cell</i> 93, 111–123 (1998)." + doi("10.1016/S0092-8674(00)81151-4"),
  prodigy: "Xue LC, Rodrigues JPGLM, Kastritis PL, Bonvin AMJJ, Vangone A. PRODIGY: a web server for predicting the binding affinity of protein–protein complexes. <i>Bioinformatics</i> 32, 3676–3678 (2016)." + doi("10.1093/bioinformatics/btw514"),
};
(() => {
  const order = [];
  $$("a.cite").forEach((a) => {
    const k = a.dataset.k;
    if (!REFS[k]) return;
    if (!order.includes(k)) order.push(k);
    const n = order.indexOf(k) + 1;
    a.textContent = "[" + n + "]";
    a.href = "#ref-" + k;
    tip(a, () => `<span class="k">[${n}]</span> ${REFS[k].replace(/<a [^>]*>[^<]*<\/a>/g, "")}`);
  });
  const ol = $("#refs");
  order.forEach((k) => H("li", { id: "ref-" + k }, ol, REFS[k]));
})();

/* ---------- contents bar: active section + progress ---------- */
(() => {
  const links = $$(".toc a");
  const secs = links.map((a) => $(a.getAttribute("href"))).filter(Boolean);
  const bar = $("#progress");
  function onScroll() {
    const y = 140;
    let cur = null;
    for (const s of secs) if (s.getBoundingClientRect().top <= y) cur = s;
    links.forEach((a) => a.classList.toggle("on", cur && a.getAttribute("href") === "#" + cur.id));
    const on = links.find((a) => a.classList.contains("on"));
    if (on) { const p = on.parentElement; const l = on.offsetLeft - p.clientWidth / 2 + on.clientWidth / 2; if (Math.abs(p.scrollLeft - l) > 40) p.scrollTo({ left: l, behavior: "smooth" }); }
    const h = document.documentElement.scrollHeight - innerHeight;
    bar.style.width = (h > 0 ? 100 * scrollY / h : 0) + "%";
  }
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
})();

/* ================= Figure 1: campaign loop ================= */
(() => {
  const box = $("#loop"); if (!box) return;
  const steps = [
    ["Set the task", "Choose a target and objectives", "team",
      "We choose a target and identify the <strong>hotspots</strong>, the target residues we ask generators to contact. In <em>goals</em> mode, the Planner prompt also lists the competition requirements."],
    ["Plan the next jobs", "Propose tests and prioritize jobs", "T-REX",
      "The <strong>Planner</strong> reads results from completed jobs, proposes the next jobs and explains why each is worth running. The <strong>controller</strong> checks each proposal against deterministic rules. The <strong>Supervisor</strong> ranks the valid jobs. In early competition runs, it also proposed how to divide compute among Rescue, Explore and eXploit; in later TNF runs, it could approve a proposed job with a compute budget, extend or stop it, or request evaluations of more outputs."],
    ["Run the jobs", "Generate or redesign binders", "T-REX",
      "The controller schedules approved jobs on the available GPUs and enforces resource limits. Jobs generate binders (for example Complexa, BindCraft or RFD4-Proteina), redesign sequences (ProteinMPNN) or evaluate structures."],
    ["Evaluate structures", "Count qualified designs and SUs", "T-REX",
      "AF2 predicts outputs of each job bound to the target (in the GLP1R, TfR1 and pMHC campaigns, at first eight outputs per generation job; the Supervisor could ask for more). Designs with pLDDT ≥ 90, iPAE ≤ 7 Å and RMSD &lt; 1.5 Å are <strong>qualified</strong>; Foldseek clustering turns them into <strong>SUs</strong>. These results feed the next planning round (dashed arrow)."],
    ["Review candidates", "Check poses with other models", "team",
      "After each campaign, our team re-predicted candidates with other models (Boltz-2, Protenix, ESMFold2), checked whether the binding pose held, applied target-specific checks such as pH and mouse predictions, and redesigned some sequences."],
    ["Submit a ranked list", "Order candidates for testing", "team",
      "We used the structure predictions and the target-specific scores to rank 39–40 designs per target. The organizers test up to 20 per team, taking the highest-ranked designs that pass their filters."],
  ];
  const gridOrder = [0, 1, 2, 5, 4, 3];
  const btns = [];
  gridOrder.forEach((i) => {
    const s = steps[i];
    const b = H("button", { type: "button", "aria-pressed": "false" }, box,
      `<span class="who">${i + 1} · ${s[2] === "team" ? "our team" : "T-REX"}</span><b>${s[0]}</b><span>${s[1]}</span>`);
    b.dataset.i = i; b.style.setProperty("--o", i); btns[i] = b;
    b.addEventListener("click", () => select(i));
  });
  const det = $("#loop-detail");
  function select(i) {
    btns.forEach((b, j) => b.setAttribute("aria-pressed", String(j === i)));
    det.innerHTML = `<h5>${i + 1}. ${steps[i][0]}</h5><p>${steps[i][3]}</p>`;
  }
  select(1);
  const svg = S("svg", { "aria-hidden": "true" }, box);
  function arrows() {
    svg.innerHTML = "";
    const R = box.getBoundingClientRect();
    if (getComputedStyle(svg).display === "none") return;
    S("defs", {}, svg).innerHTML = `<marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#5b6d69"/></marker>`;
    const r = (i) => { const b = btns[i].getBoundingClientRect(); return { l: b.left - R.left, r: b.right - R.left, t: b.top - R.top, b: b.bottom - R.top, cx: (b.left + b.right) / 2 - R.left, cy: (b.top + b.bottom) / 2 - R.top }; };
    const line = (x1, y1, x2, y2, dash) => S("path", { d: `M${x1} ${y1}L${x2} ${y2}`, stroke: "#5b6d69", "stroke-width": 1.6, fill: "none", "marker-end": "url(#ah)", "stroke-dasharray": dash || "" }, svg);
    const a = r(0), b = r(1), c = r(2), d = r(3), e = r(4), g = r(5);
    line(a.r + 4, a.cy, b.l - 4, b.cy); line(b.r + 4, b.cy, c.l - 4, c.cy);
    line(c.cx, c.b + 4, d.cx, d.t - 4);
    line(d.l - 4, d.cy, e.r + 4, e.cy); line(e.l - 4, e.cy, g.r + 4, g.cy);
    const midY = (b.b + e.t) / 2;
    S("path", { d: `M${(d.l + d.cx) / 2} ${d.t - 4}V${midY}H${b.cx}V${b.b + 4}`, stroke: "#5b6d69", "stroke-width": 1.4, fill: "none", "stroke-dasharray": "5 4", "marker-end": "url(#ah)" }, svg);
    T(svg, (b.cx + (d.l + d.cx) / 2) / 2, midY - 6, "Campaign evidence guides planning", { "text-anchor": "middle", "font-size": 12, fill: C.muted });
  }
  arrows();
  addEventListener("resize", () => setTimeout(arrows, 160));
})();

/* ================= Figure 3: qualification + SU toy ================= */
(() => {
  const ids = ["plddt", "ipae", "rmsd"];
  const inp = Object.fromEntries(ids.map((k) => [k, $("#q-" + k)]));
  if (!inp.plddt) return;
  const out = $("#q-verdicts");
  function render() {
    const v = Object.fromEntries(ids.map((k) => [k, parseFloat(inp[k].value)]));
    $("#q-plddt-o").textContent = v.plddt.toFixed(1);
    $("#q-ipae-o").textContent = v.ipae.toFixed(2) + " Å";
    $("#q-rmsd-o").textContent = v.rmsd.toFixed(2) + " Å";
    const sets = [
      ["Strict campaign cutoffs → qualified design", [["pLDDT ≥ 90", v.plddt >= 90], ["iPAE ≤ 7 Å", v.ipae <= 7], ["RMSD < 1.5 Å", v.rmsd < 1.5]]],
      ["Relaxed cutoffs, EGFR and TNF-α final selection", [["pLDDT ≥ 80", v.plddt >= 80], ["iPAE ≤ 10.85 Å", v.ipae <= 10.85], ["pose RMSD < 3.5 Å", v.rmsd < 3.5]]],
    ];
    out.innerHTML = sets.map(([name, cs]) => {
      const ok = cs.every((c) => c[1]);
      return `<div class="verdict"><h5><span>${name}</span><span class="${ok ? "ok" : "no"}">${ok ? "✓ passes" : "✗ fails"}</span></h5><ul>${cs.map((c) => `<li class="${c[1] ? "p" : ""}">${c[1] ? "✓" : "✗"} ${c[0]}</li>`).join("")}</ul></div>`;
    }).join("");
  }
  ids.forEach((k) => inp[k].addEventListener("input", render));
  render();

  // toy: 12 qualified designs, 4 folds (illustrative)
  const piles = $("#piles");
  const folds = [0, 1, 2, 3, 0, 1, 0, 2, 3, 1, 0, 2];
  const cols = ["#257de0", "#f47230", "#00b894", "#6a4ce2"];
  const squares = folds.map(() => H("i", {}, piles));
  squares.forEach((q, i) => { q.style.background = cols[folds[i]]; });
  const labs = [0, 1, 2, 3].map((k) => H("span", { class: "lab" }, piles, "SU " + (k + 1)));
  let grouped = false;
  function place() {
    const W = piles.clientWidth;
    if (!grouped) {
      squares.forEach((q, i) => { q.style.left = (6 + i * (W - 36) / 11) + "px"; q.style.top = (i % 2 ? 34 : 14) + (i % 3) * 6 + "px"; });
    } else {
      const cnt = [0, 0, 0, 0], per = W / 4 >= 104 ? 3 : 2;
      squares.forEach((q, i) => {
        const k = folds[i], j = cnt[k]++;
        const cx = W * (k * 2 + 1) / 8;
        q.style.left = (cx - per * 15 + (j % per) * 30 + 3) + "px"; q.style.top = (8 + Math.floor(j / per) * 28) + "px";
      });
      labs.forEach((l, k) => { l.style.left = W * (k * 2 + 1) / 8 + "px"; });
    }
    piles.classList.toggle("grouped", grouped);
  }
  place();
  addEventListener("resize", place);
  const btn = $("#su-btn"), eq = $("#su-eq");
  btn.addEventListener("click", () => {
    grouped = !grouped; place();
    btn.textContent = grouped ? "Show as individual designs" : "Cluster with Foldseek (TM-score 0.6)";
    eq.innerHTML = grouped ? "12 qualified designs → <b style='color:#116467'>4 clusters = 4 SUs</b>" : "12 qualified designs";
  });
})();

/* ================= Figure 4: tag construct ================= */
chart($("#tagfig"), (el, W) => {
  // coordinates in cm (y up) from the report figure; 1 cm = 100 units
  const Hc = 6.45, X = (x) => x * 100 + 20, Y = (y) => (Hc - y) * 100, vbH = 690;
  const label = "Two binder orientations on the sensor: C-terminus away from the binding face lets the target reach it; C-terminus at the binding face blocks it.";
  // wide screens: both panels side by side; narrow screens: one panel per row
  const views = W >= 620 ? [[0, 1400]] : [[0, 750], [760, 740]];
  views.forEach(([x0, vw], k) => {
    const w = W, fs = Math.min(views.length > 1 ? 30 : 99, Math.max(15, 12.5 * vw / w));
    const svg = S("svg", { viewBox: `${x0} 0 ${vw} ${vbH}`, width: w, height: w * vbH / vw, role: "img", "aria-label": k ? "" : label, style: "overflow:hidden;margin-bottom:6px" }, el);
    const zig = (x, y1, y2) => { let d = `M${X(x)} ${Y(y1)}`; const n = 8; for (let i = 1; i <= n; i++) d += `L${X(x + (i % 2 ? 0.05 : -0.05))} ${Y(y1 + (y2 - y1) * i / n)}`; return S("path", { d, stroke: "#6d7774", "stroke-width": 2, fill: "none" }, svg); };
    const lab = (x, y, t, o = {}) => T(svg, X(x), Y(y), t, Object.assign({ "font-size": fs, "dominant-baseline": "middle" }, o));
    const ln = fs * 1.2 / 100; // one text line, in cm
    [[0, true], [7, false]].forEach(([dx, good]) => {
      const cx = 3.3 + dx;
      lab(cx, 6.15, good ? "C-terminus away from the binding face" : "C-terminus at the binding face", { "text-anchor": "middle", "font-weight": 700, fill: "#3a4441" });
      lab(cx, 6.15 - Math.max(0.43, ln), good ? "✓  Target can reach the binding face" : "✗  Binding face blocked by the tag", { "text-anchor": "middle", "font-weight": 700, fill: good ? C.pass : C.mut });
      S("rect", { x: X(0.4 + dx), y: Y(0.32), width: 580, height: 32, rx: 2, fill: "#9da5a3" }, svg);
      S("circle", { cx: X(cx), cy: Y(0.52), r: 16, fill: "#d8dcdb", stroke: "#9aa29f" }, svg);
      S("circle", { cx: X(cx), cy: Y(0.86), r: 16, fill: "#d8dcdb", stroke: "#9aa29f" }, svg);
      zig(cx, 1.02, 1.42);
      S("rect", { x: X(cx - 0.27), y: Y(1.82), width: 54, height: 40, rx: 3, fill: "#eceeed", stroke: "#9aa29f" }, svg);
      zig(cx, 1.82, 2.22);
      S("ellipse", { cx: X(cx), cy: Y(2.95), rx: 95, ry: 72, fill: "#dbe5f5", stroke: C.binder, "stroke-width": 2 }, svg);
      S("ellipse", { cx: X(cx), cy: Y(good ? 3.62 : 2.28), rx: 55, ry: 11, fill: C.binder }, svg);
      lab(cx, 2.95, "binder", { "text-anchor": "middle", fill: C.binder });
      S("circle", { cx: X(cx), cy: Y(2.23), r: 5, fill: "#111" }, svg);
      S("ellipse", { cx: X(cx), cy: Y(4.70), rx: 125, ry: 50, fill: "#eef0ef", stroke: "#a2aaa7", "stroke-width": 1.5 }, svg);
      lab(cx, 4.70, "target", { "text-anchor": "middle", fill: "#4b5552" });
      if (good) {
        S("path", { d: `M${X(cx)} ${Y(4.18)}L${X(cx)} ${Y(3.80)}`, stroke: C.pass, "stroke-width": 3 }, svg);
        S("path", { d: `M${X(cx) - 7} ${Y(3.88)}L${X(cx)} ${Y(3.74)}L${X(cx) + 7} ${Y(3.88)}z`, fill: C.pass }, svg);
      } else {
        S("path", { d: `M${X(cx)} ${Y(4.18)}L${X(cx)} ${Y(4.02)}`, stroke: C.mut, "stroke-width": 2.5, "stroke-dasharray": "4 3" }, svg);
        S("path", { d: `M${X(cx) - 12} ${Y(3.88) - 12}l24 24M${X(cx) - 12} ${Y(3.88) + 12}l24 -24`, stroke: C.mut, "stroke-width": 3, "stroke-linecap": "round" }, svg);
      }
      lab(0.5 + dx, 0.16, "Strep-Tactin sensor", { fill: "#fff", "font-size": Math.min(fs, 26) });
    });
    const lead = (y1, y2, t) => { S("path", { d: `M${X(3.55)} ${Y(y1)}L${X(4.45)} ${Y(y2)}`, stroke: "#a8b0ad", "stroke-width": 1 }, svg); lab(4.5, y2, t); };
    const ys = [0.69, 1.22, 1.62, 1.98, 2.36];
    for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + ln);
    lead(0.69, ys[0], "Twin-Strep-tag"); lead(1.22, ys[1], "linker"); lead(1.62, ys[2], "split-GFP11"); lead(1.98, ys[3], "linker"); lead(2.30, ys[4], "binder C-terminus");
    S("path", { d: `M${X(3.0)} ${Y(2.2)}H${X(2.9)}V${Y(0.4)}H${X(3.0)}`, stroke: "#5e6865", "stroke-width": 1.3, fill: "none" }, svg);
    lab(2.84, 1.30 + ln / 2, "64-residue tag", { "text-anchor": "end" }); lab(2.84, 1.30 - ln / 2, "added by Adaptyv", { "text-anchor": "end" });
    lab(1.95, 4.70, "in solution", { "text-anchor": "end", fill: C.muted });
    lab(4.35, 3.62, "binding face", { fill: C.binder });
    lab(11.35, 2.36, "binding face", { fill: C.binder });
    lab(11.35, 2.36 - ln, "points at the tag,", { fill: C.mut }); lab(11.35, 2.36 - 2 * ln, "away from the target", { fill: C.mut });
  });
});

/* ================= Figure 5: pKa ladder + pH switches ================= */
(() => {
  const sl = $("#ph-slider"); if (!sl) return;
  const groups = [
    ["C-terminus", 3.3, 0.8, "acid"], ["Asp", 3.5, 1.2, "acid"], ["Glu", 4.2, 0.9, "acid"], ["His", 6.6, 1.0, "base"],
    ["Cys", 6.8, 2.7, "acid"], ["N-terminus", 7.7, 0.5, "base"], ["Tyr", 10.3, 1.2, "acid"], ["Lys", 10.5, 1.1, "base"], ["Arg", 13.8, null, "base"],
  ];
  const ACID = "#12676b", BASE = "#b34d21";
  const hisPos = (ph) => 1 / (1 + Math.pow(10, ph - 6.6));
  let pH = parseFloat(sl.value);
  const draw = chart($("#pka-chart"), (el, W) => {
    const L = 96, R = 24, top = 26, rowH = 25, two = W < 520, Hh = top + rowH * groups.length + (two ? 62 : 44);
    const svg = svgRoot(el, W, Hh, "Measured pKa values of ionizable groups with the test pH band from 6.0 to 7.4");
    const x = (v) => L + (v - 2) / 12 * (W - L - R);
    S("rect", { x: x(6.0), y: 8, width: x(7.4) - x(6.0), height: Hh - 52, fill: "#eceeed" }, svg);
    T(svg, (x(6.0) + x(7.4)) / 2, 19, "test pH 6.0–7.4", { "text-anchor": "middle", "font-size": 11.5, fill: C.muted, "font-weight": 650 });
    groups.forEach(([n, m, sd, kind], i) => {
      const y = top + rowH * i + rowH / 2, col = kind === "acid" ? ACID : BASE;
      if (n === "His") S("rect", { x: L - 92, y: y - rowH / 2 + 1, width: W - L + 92 - R + 10, height: rowH - 2, fill: "#fbefe9", rx: 3 }, svg);
      S("line", { x1: L, x2: W - R, y1: y, y2: y, stroke: C.grid }, svg);
      T(svg, L - 10, y + 4, n, { "text-anchor": "end", fill: col, "font-weight": n === "His" ? 750 : 500 });
      if (sd) S("line", { x1: x(m - sd), x2: x(m + sd), y1: y, y2: y, stroke: col, "stroke-opacity": 0.42, "stroke-width": 6, "stroke-linecap": "round" }, svg);
      S("circle", { cx: x(m), cy: y, r: 5, fill: col, stroke: "#fff", "stroke-width": 1.5 }, svg);
      T(svg, x(m) + 8, y - 6, m.toFixed(1), { "font-size": 11, fill: col, "font-weight": n === "His" ? 700 : 500 });
      const hit = S("rect", { x: L - 92, y: y - rowH / 2, width: W - L + 92 - R, height: rowH, fill: "transparent" }, svg);
      tip(hit, () => {
        const frac = kind === "acid" ? 1 / (1 + Math.pow(10, m - pH)) : 1 / (1 + Math.pow(10, pH - m));
        return `<b>${n}</b> · ${kind === "acid" ? "acidic group" : "basic group"}<hr>pK<sub>a</sub> ${m.toFixed(1)}${sd ? " ± " + sd.toFixed(1) : ""}<br>At pH ${pH.toFixed(2)}: about <b>${Math.round(frac * 100)}%</b> ${kind === "acid" ? "negative" : "positive"}<br><span class="k">average value; nearby charges and burial in an interface can shift it</span>`;
      });
    });
    const yb = top + rowH * groups.length + 6;
    S("line", { x1: L, x2: W - R, y1: yb, y2: yb, stroke: "#7f8c88" }, svg);
    for (let v = 2; v <= 14; v += 2) { S("line", { x1: x(v), x2: x(v), y1: yb, y2: yb + 4, stroke: "#7f8c88" }, svg); T(svg, x(v), yb + 17, v, { "text-anchor": "middle", "font-size": 11.5, fill: C.muted }); }
    T(svg, W - R, yb + 34, "pKa", { "text-anchor": "end", "font-size": 12, fill: C.muted });
    S("line", { x1: x(pH), x2: x(pH), y1: 6, y2: yb, stroke: C.wine, "stroke-width": 2 }, svg);
    T(svg, x(pH) + (pH > 12 ? -6 : 6), yb - 6, "pH " + pH.toFixed(2), { "font-size": 12, fill: C.wine, "font-weight": 700, "text-anchor": pH > 12 ? "end" : "start" });
    T(svg, L - 88, yb + 34, "● acidic: negative above pKa", { "font-size": 11.5, fill: ACID });
    T(svg, two ? L - 88 : L + 120, yb + (two ? 52 : 34), "● basic: positive below pKa", { "font-size": 11.5, fill: BASE });
  });

  function panel(el, cfg) {
    const fr = hisPos(pH), on = fr >= 0.5;
    el.innerHTML = `<h5>${cfg.title}</h5><p>${cfg.sub}</p>`;
    const W = 420, Hh = 168;
    const svg = S("svg", { viewBox: `0 0 ${W} ${Hh}`, width: "100%", role: "img", "aria-label": cfg.title }, el);
    S("path", { d: "M14 30H50C66 56 48 74 62 96C74 118 54 132 50 150H14Z", fill: "#e9ecec", stroke: "#b9c1bf" }, svg);
    S("rect", { x: 366, y: 34, width: 40, height: 110, rx: 14, fill: "#e9ecec", stroke: "#b9c1bf" }, svg);
    T(svg, 32, 164, cfg.left, { "text-anchor": "middle", "font-size": 11, fill: C.muted });
    T(svg, 386, 164, "Binder", { "text-anchor": "middle", "font-size": 11, fill: C.muted });
    const res = (cx, name, isHis, charge) => {
      const fill = charge === "+" ? "#f3dfd6" : charge === "-" ? "#d9ebeb" : "#fff";
      if (isHis) {
        const pts = [...Array(5)].map((_, k) => { const a = -Math.PI / 2 + k * 2 * Math.PI / 5; return `${cx + 30 * Math.cos(a)},${88 + 30 * Math.sin(a)}`; }).join(" ");
        S("polygon", { points: pts, fill, stroke: "#222", "stroke-width": 2 }, svg);
      } else S("circle", { cx, cy: 88, r: 28, fill, stroke: "#8f9996", "stroke-width": 1.5 }, svg);
      T(svg, cx, 92, name, { "text-anchor": "middle", "font-size": 12.5, "font-weight": 700 });
      if (charge !== "0") {
        S("circle", { cx: cx + 24, cy: 60, r: 10, fill: charge === "+" ? "#b34d21" : "#12676b" }, svg);
        T(svg, cx + 24, 64.5, charge === "+" ? "+" : "−", { "text-anchor": "middle", "font-size": 14, fill: "#fff", "font-weight": 700 });
      }
    };
    S("line", { x1: 62, y1: 88, x2: 96, y2: 88, stroke: "#9aa29f", "stroke-width": 5, "stroke-linecap": "round" }, svg);
    S("line", { x1: 366, y1: 88, x2: 334, y2: 88, stroke: "#9aa29f", "stroke-width": 5, "stroke-linecap": "round" }, svg);
    res(128, cfg.lname, cfg.lhis, cfg.lcharge(on));
    res(302, cfg.rname, cfg.rhis, cfg.rcharge(on));
    const link = cfg.link(on);
    if (link === "bridge") { S("line", { x1: 160, x2: 270, y1: 88, y2: 88, stroke: "#111", "stroke-width": 3, "stroke-dasharray": "7 5" }, svg); T(svg, 215, 116, "salt bridge", { "text-anchor": "middle", "font-size": 12, "font-weight": 700 }); }
    else if (link === "repel") { S("path", { d: "M205 88H166M225 88H264", stroke: C.goals, "stroke-width": 3 }, svg); S("path", { d: "M170 81L160 88L170 95zM260 81L270 88L260 95z", fill: C.goals }, svg); T(svg, 215, 116, "repulsion", { "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: C.goals }); }
    else { S("line", { x1: 160, x2: 270, y1: 88, y2: 88, stroke: "#9aa29f", "stroke-width": 1.5, "stroke-dasharray": "2 4" }, svg); T(svg, 215, 116, link === "weak" ? "weak pairing" : "packed", { "text-anchor": "middle", "font-size": 12, fill: C.muted }); }
    S("rect", { x: 150, y: 128, width: 120, height: 8, rx: 3, fill: "#e4e8e7" }, svg);
    S("rect", { x: 150, y: 128, width: 120 * fr, height: 8, rx: 3, fill: "#b34d21" }, svg);
    T(svg, 276, 136, Math.round(fr * 100) + "% His charged", { "font-size": 11.5, "font-weight": 700 });
    T(svg, 215, 158, cfg.out(on), { "text-anchor": "middle", "font-size": 13.5, "font-weight": 700, fill: on === cfg.goodWhenOn ? C.pass : C.ink });
  }
  const egfr = { title: "EGFR: histidine on the target, Asp/Glu on the binder", sub: "Wanted: stronger binding at pH 6.5 than at 7.4.", left: "EGFR", lname: "His", lhis: true, lcharge: (on) => on ? "+" : "0", rname: "Asp/Glu", rhis: false, rcharge: () => "-", link: (on) => on ? "bridge" : "weak", out: (on) => on ? "Binding strengthens" : "Weak binding", goodWhenOn: true };
  const tnf = { title: "TNF-α and TfR1: histidine on the binder, Lys/Arg on the target", sub: "Wanted: binding at pH 7.4 that is lost at pH 6.0.", left: "Target", lname: "Lys/Arg", lhis: false, lcharge: () => "+", rname: "His", rhis: true, rcharge: (on) => on ? "+" : "0", link: (on) => on ? "repel" : "packed", out: (on) => on ? "Binder releases" : "Binds", goodWhenOn: true };
  function update() {
    pH = parseFloat(sl.value);
    $("#ph-out").textContent = "pH " + pH.toFixed(2);
    draw();
    panel($("#sw-egfr"), egfr); panel($("#sw-tnf"), tnf);
  }
  sl.addEventListener("input", update);
  update();
})();

/* ================= hotspot structure overlays ================= */
function hotspot(el, cfg) {
  chart(el, (el, W) => {
    const Hc = cfg.w * cfg.aspect;
    const X = (x) => x * 100, Y = (y) => (Hc - y) * 100;
    // narrow screens: text labels do not fit beside the image, so number the dots and list the labels below
    const narrow = W < 420 && cfg.callouts.some((c) => !c.num);
    const vb = narrow ? [0, 0, cfg.w * 100, Hc * 100] : cfg.vb;
    const [vx, vy, vw, vh] = vb;
    const svg = S("svg", { viewBox: vb.join(" "), width: W, height: W * vh / vw, role: "img", "aria-label": cfg.label }, el);
    S("image", { href: cfg.src, x: 0, y: 0, width: cfg.w * 100, height: Hc * 100 }, svg);
    const fs = 12.5 * vw / W;
    if (narrow) {
      const u = vw / W, key = H("div", { class: "hs-key" }, el);
      cfg.callouts.forEach((c, k) => {
        const [x, y] = c.path[0], bx = X(x) + 13 * u, by = Y(y) - 13 * u;
        S("circle", { cx: X(x), cy: Y(y), r: 3.2 * u, fill: c.color }, svg);
        S("circle", { cx: bx, cy: by, r: 9 * u, fill: c.color, stroke: "#fff", "stroke-width": 1.2 * u }, svg);
        T(svg, bx, by + 3.8 * u, k + 1, { "text-anchor": "middle", "font-size": 10.5 * u, fill: "#fff", "font-weight": 700 });
        H("p", {}, key, `<span class="n" style="background:${c.color}">${k + 1}</span>${c.text.join(" ")}`);
      });
      return;
    }
    cfg.callouts.forEach((c) => {
      const pts = c.path.map(([x, y]) => `${X(x)} ${Y(y)}`).join("L");
      S("path", { d: "M" + pts, stroke: c.color, "stroke-width": 1.4 * vw / W, fill: "none" }, svg);
      if (c.dot !== false) S("circle", { cx: X(c.path[0][0]), cy: Y(c.path[0][1]), r: 3.2 * vw / W, fill: c.color }, svg);
      const [ex, ey] = c.path[c.path.length - 1];
      if (c.num) {
        S("circle", { cx: X(ex) + (c.anchor === "end" ? -11 : 11) * vw / W, cy: Y(ey), r: 10.5 * vw / W, fill: c.color, stroke: "#fff", "stroke-width": 1.2 * vw / W }, svg);
        T(svg, X(ex) + (c.anchor === "end" ? -11 : 11) * vw / W, Y(ey) + 4.2 * vw / W, c.num, { "text-anchor": "middle", "font-size": 11 * vw / W, fill: "#fff", "font-weight": 700 });
        return;
      }
      c.text.forEach((line, k) => T(svg, X(ex) + (c.anchor === "end" ? -6 : 6) * vw / W, Y(ey) + (k - (c.text.length - 1) / 2) * fs * 1.2 + fs * 0.35, line,
        { "text-anchor": c.anchor || "start", "font-size": fs, fill: c.color, "font-weight": 700 }));
    });
    (cfg.notes || []).forEach((n) => T(svg, X(n.x), Y(n.y), n.t, { "text-anchor": "end", "font-size": fs * 0.9, fill: C.muted, "font-style": "italic" }));
  });
}
hotspot($("#hs-egfr"), { src: "img/hotspots-egfr.jpg", w: 7.77, aspect: 592 / 1000, vb: [0, 0, 1070, 460], label: "EGFR ectodomain with hotspot histidines H370, H433 and H358", callouts: [
  { path: [[5.13, 3.38], [7.97, 3.85], [8.12, 3.85]], color: C.hot, text: ["H433"] },
  { path: [[4.87, 2.80], [7.97, 3.41], [8.12, 3.41]], color: C.hot, text: ["H370"] },
  { path: [[5.38, 2.72], [7.97, 2.97], [8.12, 2.97]], color: "#5f6765", text: ["domain III (darker)"] },
  { path: [[4.17, 2.36], [7.97, 2.36], [8.12, 2.36]], color: "#d0823c", text: ["H358"] },
] });
hotspot($("#hs-tnf"), { src: "img/hotspots-tnf.jpg", w: 6.02, aspect: 863 / 1000, vb: [-330, 0, 940, 520], label: "TNF-alpha trimer with the five hotspots in the receptor-binding cleft", callouts: [
  { path: [[1.75, 3.85], [-0.20, 3.85], [-0.35, 3.85]], color: "#d26b0c", text: ["Y87, K90, V91", "(subunit C)"], anchor: "end" },
  { path: [[1.70, 2.84], [-0.20, 2.84], [-0.35, 2.84]], color: "#d26b0c", text: ["R32, A33", "(subunit A)"], anchor: "end" },
] });
hotspot($("#hs-tfr"), { src: "img/hotspots-tfr.jpg", w: 5.54, aspect: 903 / 1000, vb: [0, 0, 830, 500], label: "TfR1 ectodomain with the apical and helical hotspot sites", callouts: [
  { path: [[3.70, 4.26], [5.74, 4.26], [5.89, 4.26]], color: "#d26b0c", text: ["Apical site", "L209, V210, Y211"] },
  { path: [[2.80, 0.91], [5.74, 0.91], [5.89, 0.91]], color: C.purple, text: ["Helical site", "F650, R651, S654"] },
] });
hotspot($("#hs-pmhc"), { src: "img/hotspots-pmhc.jpg", w: 5.06, aspect: 1027 / 1000, vb: [-90, 0, 860, 520], label: "KRAS G12D peptide in the HLA-A*11:01 groove viewed from above", callouts: [
  { path: [[2.65, 2.64], [5.26, 3.23], [5.41, 3.23]], color: C.mut, text: ["P6 Asp (G12D)"] },
  { path: [[3.32, 2.62], [5.26, 2.62], [5.41, 2.62]], color: "#5f6765", text: ["P10"] },
  { path: [[1.59, 2.62], [-0.20, 2.62], [-0.35, 2.62]], color: "#5f6765", text: ["P1"], anchor: "end" },
] });
hotspot($("#hs-glp"), { src: "img/glp1r-6x18-cutaway.jpg", w: 5.21, aspect: 2047 / 1300, vb: [-90, 0, 700, 822], label: "GLP-1 bound to GLP1R, cryo-EM structure 6X18, with numbered callouts", callouts: [
  { path: [[3.30, 5.60], [5.55, 5.85]], color: C.hot, num: "1" },
  { path: [[2.53, 3.48], [-0.34, 3.03]], color: "#b19cd2", num: "2", anchor: "end", dot: false },
  { path: [[3.17, 4.99], [5.55, 4.64]], color: "#64646c", num: "3" },
  { path: [[2.67, 3.55], [-0.34, 3.90]], color: "#1e1e22", num: "4", anchor: "end" },
], notes: [{ x: 5.16, y: 3.53, t: "membrane" }] });

/* ---------- KRAS peptide hotspot sets ---------- */
(() => {
  const g = $("#pepgrid"); if (!g) return;
  const aa = "VVVGADGVGK".split("");
  H("span", {}, g, "");
  aa.forEach((_, i) => H("span", { class: "h" }, g, "P" + (i + 1)));
  H("span", { class: "rl" }, g, "Peptide");
  aa.forEach((a, i) => H("span", { class: "aa" + (i === 5 ? " d" : "") }, g, a));
  [["Set 1 (P4–P8)", [4, 5, 6, 7, 8], "s1"], ["Set 2 (P4, P5, P7–P9)", [4, 5, 7, 8, 9], "s2"], ["Differs from WT", [6], "s3"]].forEach(([lab, set, cls]) => {
    H("span", { class: "rl" }, g, lab);
    aa.forEach((_, i) => H("span", { class: "c" + (set.includes(i + 1) ? " " + cls : "") }, g));
  });
})();

/* ================= rates (dumbbell) charts ================= */
function rates(el, target, xmax, ticks, digits) {
  const rows = D.rates.filter((r) => r.target === target);
  const groups = [...new Set(rows.map((r) => r.group))];
  chart(el, (el, W) => {
    const L = 62, R = 12, rowH = 30, gap = 22, axisH = 22, titleH = groups.length > 1 ? 24 : 6;
    // panels side by side when each gets at least 170 px, otherwise stacked
    const stack = groups.length > 1 && (W - L - R - gap * (groups.length - 1)) / groups.length < 170;
    const pw = stack ? W - L - R : (W - L - R - gap * (groups.length - 1)) / groups.length;
    const blockH = titleH + rowH * 3 + axisH;
    const Hh = (stack ? blockH * groups.length + 10 * (groups.length - 1) : blockH) + 22;
    const svg = svgRoot(el, W, Hh, `${target} structurally unique hits per worker GPU-hour by LLM and planning mode`);
    groups.forEach((g, gi) => {
      const x0 = stack ? L : L + gi * (pw + gap), yt = stack ? gi * (blockH + 10) : 0, top = yt + titleH;
      const xs = (v) => x0 + 6 + v / xmax * (pw - 12);
      if (gi === 0 || stack) ["Opus", "Sonnet", "Qwen"].forEach((l, i) => T(svg, L - 12, top + rowH * i + rowH / 2 + 4, l, { "text-anchor": "end" }));
      if (groups.length > 1) T(svg, x0 + pw / 2, yt + 16, g, { "text-anchor": "middle", "font-size": 13, "font-weight": 650, fill: C.deep });
      ticks.forEach((t) => { S("line", { x1: xs(t), x2: xs(t), y1: top - 4, y2: top + rowH * 3, stroke: C.grid }, svg); T(svg, xs(t), top + rowH * 3 + 16, t, { "text-anchor": "middle", "font-size": 11.5, fill: C.muted }); });
      S("line", { x1: x0, x2: x0 + pw, y1: top + rowH * 3, y2: top + rowH * 3, stroke: "#8a9893" }, svg);
      rows.filter((r) => r.group === g).forEach((r, i) => {
        const y = top + rowH * i + rowH / 2, a = xs(r.su_only), b = xs(r.goals);
        S("line", { x1: a, x2: b, y1: y + 4, y2: y - 4, stroke: "#a6b6b9", "stroke-width": 1.6 }, svg);
        S("circle", { cx: a, cy: y + 4, r: 5.5, fill: "#fff", stroke: C.su, "stroke-width": 2.3 }, svg);
        S("rect", { x: b - 5.5, y: y - 9.5, width: 11, height: 11, rx: 1.5, fill: C.goals, stroke: "#fff", "stroke-width": 1.5 }, svg);
        const hit = S("rect", { x: Math.min(a, b) - 12, y: y - rowH / 2, width: Math.abs(b - a) + 24, height: rowH, fill: "transparent" }, svg);
        tip(hit, () => `<b>${r.llm}</b>${groups.length > 1 ? " · " + g : ""}<hr><div class="row"><span>○ SU-only</span><b>${f(r.su_only, digits)}</b></div><div class="row"><span>■ goals</span><b>${f(r.goals, digits)}</b></div><span class="k">SUs per worker GPU-hour</span>`);
      });
    });
    T(svg, L + (W - L - R) / 2, Hh - 6, "Structurally unique hits per worker GPU-hour", { "text-anchor": "middle", "font-size": 12, fill: C.muted });
  });
}
rates($("#rates-tnf"), "tnf", 0.15, [0, 0.05, 0.1, 0.15], 3);
rates($("#rates-glp1r"), "glp1r", 18, [0, 5, 10, 15], 2);
rates($("#rates-tfr1"), "tfr1", 3, [0, 1, 2, 3], 2);
rates($("#rates-pmhc"), "pmhc", 4, [0, 1, 2, 3, 4], 2);

/* ---------- generic horizontal bars ---------- */
function hbars(el, rows, o) {
  chart(el, (el, W) => {
    const L = o.L || 150, R = o.R || 130, rowH = o.rowH || 34, top = o.top || 8, bottom = 34;
    const Hh = top + rowH * rows.length + bottom;
    const svg = svgRoot(el, W, Hh, o.label);
    const xs = (v) => L + v / o.max * (W - L - R);
    const gaps = o.ticks.length - 1; let tstep = 1; // phone: thin the ticks so labels stay at least 30 px apart
    while (tstep < gaps && ((W - L - R) / gaps * tstep < 30 || gaps % tstep)) tstep++;
    o.ticks.filter((_, i) => i % tstep === 0).forEach((t) => { S("line", { x1: xs(t), x2: xs(t), y1: top, y2: top + rowH * rows.length, stroke: C.grid }, svg); T(svg, xs(t), top + rowH * rows.length + 15, o.tickfmt ? o.tickfmt(t) : t, { "text-anchor": "middle", "font-size": 11.5, fill: C.muted }); });
    rows.forEach((r, i) => {
      const y = top + rowH * i, h = rowH - 14;
      T(svg, L - 10, y + rowH / 2 + 4, r.label, { "text-anchor": "end" });
      let x = L;
      r.segs.forEach((s) => { const w = xs(s.v) - L; if (w > 0) S("rect", { x: x, y: y + 7, width: Math.max(0, w - (s.gap ? 2 : 0)), height: h, rx: 2, fill: s.c }, svg); x += w; });
      if (r.text) T(svg, x + 8, y + rowH / 2 + 4, r.text, { "font-size": 12 });
      const hit = S("rect", { x: 0, y, width: W, height: rowH, fill: "transparent" }, svg);
      tip(hit, () => r.tip);
    });
    if (o.xtitle) T(svg, L + (W - L - R) / 2, Hh - 4, o.xtitle, { "text-anchor": "middle", "font-size": 12, fill: C.muted });
  });
}
hbars($("#egfr-near"), [["Opus", 1.66, 11], ["Sonnet", 1.39, 0], ["Qwen", 0.59, 21]].map(([l, v, n]) => ({
  label: l, segs: [{ v, c: C.deep }], text: `${f(v)}   ·   ${n} final-list entries`,
  tip: `<b>${l}</b> on EGFR<hr><div class="row"><span>Near misses per GPU-hour</span><b>${f(v)}</b></div><div class="row"><span>SUs</span><b>0</b></div><div class="row"><span>Final-list entries from its proposals</span><b>${n}</b></div>`,
})), { label: "EGFR near misses per worker GPU-hour by LLM", max: 1.8, ticks: [0, 0.5, 1, 1.5], L: 70, R: 190, xtitle: "Near misses per worker GPU-hour" });

hbars($("#tnf-gen"), [["Complexa beam search", 455, 128], ["Complexa FK steering", 123, 30], ["Complexa MCTS", 43, 7], ["PXDesign", 42, 28], ["Complexa best-of-N", 12, 1]].map(([l, a, b]) => ({
  label: l, segs: [{ v: b, c: C.pass, gap: true }, { v: a - b, c: "#c9d6d3" }], text: `${b} / ${a}`,
  tip: `<b>${l}</b><hr><div class="row"><span>Passed AF2</span><b>${a}</b></div><div class="row"><span>Also passed all three others</span><b>${b}</b></div><div class="row"><span>Share</span><b>${pct(b, a)}</b></div>`,
})), { label: "TNF-alpha sequences passing AF2 and the three other predictors by generator", max: 470, ticks: [0, 100, 200, 300, 400], L: 170, R: 80, xtitle: "Distinct sequences" });

/* ================= funnels ================= */
const FUNNELS = {
  egfr: [["Distinct sequences collected", 72446, "m"], ["With comparable AF2 scores", 10640, "m"], ["Relaxed AF2 cutoffs; supported by AF2 and ESMFold2 Full", 118, "m"], ["Starting designs for pH redesign", 20, "m"], ["The 118 plus 89 pH variants and 19 ArcRefine designs", 226, "a"], ["Submitted: 24 pH variants, 15 unchanged", 39, "f"]],
  tnf: [["Qualifying records from the TNF campaigns", 1490, "m"], ["Parents: one per near-identical group, plus other candidates", 150, "m", "not a strict subset of the step above"], ["pH variants made from 108 parents", 845, "a"], ["Met sequence, pH-response and human TNF criteria", 111, "m"], ["Largest set below 95% identity between every pair", 42, "m"], ["Submitted", 40, "f"]],
  glp1r: [["Campaign records passing AF2 on the receptor segment", 28786, "m"], ["Sequences merged at 95% identity", 23034, "m"], ["AF2 poses that fit the receptor structure", 7265, "m"], ["Prescreen, novelty and peptide-fragment checks", 3568, "m"], ["Group representatives plus activation-pocket candidates, predicted with Boltz-2", 1567, "a"], ["Geometry and unpaired-cysteine checks", 626, "m"], ["Campaign designs meeting the contact and ipSAE criteria", 312, "m"], ["Ranked list: 39 groove, 1 activation pocket", 40, "f", "the activation-pocket design at rank 19 was judged separately, by its predicted pocket contacts"]],
  tfr1: [["AF2-qualified apical-site records (955 + 2,182)", 3137, "m"], ["Distinct apical sequences at the intended site", 2841, "m"], ["Histidine variants screened", 611, "a"], ["Sequences selected for follow-up", 336, "m", "the 336 follow-up sequences combine histidine variants, original campaign sequences and ProteinMPNN redesigns from both sites"], ["Passed novelty screening", 209, "m"], ["Ranked list: 30 helical-site, 10 apical-site", 40, "f"]],
  pmhc: [["Distinct campaign sequences with AF2 poses", 6681, "m"], ["Intended-site contact, room for the tag, confidence, novelty and sequence checks", 1113, "m"], ["Predicted with Protenix and Boltz-2 on all three targets", 441, "m"], ["Passed the pose, site and peptide-free checks", 239, "m"], ["Ranked list: 40 distinct folds", 40, "f"]],
};
Object.entries(FUNNELS).forEach(([t, rows]) => {
  let scale = "log";
  const max = Math.max(...rows.map((r) => r[1]));
  const draw = chart($("#funnel-" + t), (el, W) => {
    // wide: labels left of the bars; narrow: wrapped labels above each bar
    const narrow = W < 640, L = narrow ? 0 : Math.min(400, W * 0.44), R = 70, h = narrow ? 16 : 22;
    const labs = rows.map(([lab]) => wrap(lab, narrow ? Math.floor(W / 6.6) : Math.min(52, Math.floor((L - 16) / 6.8))));
    const hs = labs.map((ls) => narrow ? ls.length * 14 + h + 14 : Math.max(34, ls.length * 14 + 8));
    const Hh = hs.reduce((a, b) => a + b, 0) + 6;
    const svg = svgRoot(el, W, Hh, `How the ${t} list was built`);
    const bw = (n) => (scale === "log" ? Math.log10(n) / Math.log10(max) : n / max) * (W - L - R);
    let y0 = 4;
    rows.forEach(([lab, n, k, note], i) => {
      const col = k === "f" ? C.pass : k === "a" ? "#b9c3c1" : "#6fa3a4", ls = labs[i];
      const yb = narrow ? y0 + ls.length * 14 + 2 : y0 + (hs[i] - h) / 2;
      const tstyle = { "font-size": narrow ? 12 : 12.5, fill: k === "f" ? C.pass : C.ink, "font-weight": k === "f" ? 700 : 400 };
      if (narrow) ls.forEach((ln, j) => T(svg, 0, y0 + 11 + j * 14, ln, tstyle));
      else ls.forEach((ln, j) => T(svg, L - 12, yb + h / 2 + 4 + (j - (ls.length - 1) / 2) * 14, ln, Object.assign({ "text-anchor": "end" }, tstyle)));
      const r = S("rect", { x: L, y: yb, width: Math.max(2, bw(n)), height: h, rx: 2, fill: col }, svg);
      r.style.transition = "width .5s";
      T(svg, L + Math.max(2, bw(n)) + 8, yb + h / 2 + 4.5, nf(n), { "font-size": 13, "font-weight": 700 });
      const hit = S("rect", { x: 0, y: y0, width: W, height: hs[i], fill: "transparent" }, svg);
      const prev = i ? rows[i - 1][1] : null;
      tip(hit, () => `<b>${nf(n)}</b> ${k === "a" ? "<span class='k'>(this step adds candidates)</span>" : ""}<br>${lab}${note ? `<hr><span class="k">${note}</span>` : prev && k !== "a" && n <= prev ? `<hr><span class="k">${pct(n, prev)} of the previous step</span>` : ""}`);
      y0 += hs[i];
    });
  });
  const seg = $(`[data-funnel-scale="${t}"]`);
  seg && $$("button", seg).forEach((b) => b.addEventListener("click", () => {
    scale = b.dataset.v; $$("button", seg).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); draw();
  }));
});

/* ================= check matrices ================= */
const SEQ = (u) => { // light teal -> deep teal
  const a = [0xdc, 0xeb, 0xeb], b = [0x11, 0x64, 0x67];
  return "rgb(" + a.map((v, i) => Math.round(v + (b[i] - v) * u)).join(",") + ")";
};
const MX = {
  egfr: {
    keys: [["pH variant", "1", "Proton-PottsMPNN redesign", "bin", 1], ["Favours pH 6.5", "1", "Predicted by the pH redesign", "bin", 2], ["Mouse binding", "2", "AF2 mouse signal", "bin", 3], ["Entry type", "list rule", "", "cat:all rules=#7d8b8e,binding=#b9c3c5,relaxed=#e5e8e8", 0]],
    checks: [["Human", "AF2", "AF2 score + contact checks"], ["Human", "Boltz-2", "ipTM + contact recall"], ["Human", "ESMFold2 Full", "Scores + contact overlap"], ["Human", "ESMFold2 Fast", "Scores + contact overlap"]],
  },
  tnf: {
    keys: [["Switch histidines", "1", "2, 3 or 4 on the binder", "cat:2=#a9cccc,3=#5f9a9b,4=#116467", 0], ["Loss at pH 6.0", "1", "Weakening", "seqlog", 2], ["Mouse binding", "2", "Mouse evidence", "bin", 1]],
    checks: [["Human", "AF2", "Strict cutoffs"], ["Human", "All four", "Relaxed cutoffs"], ["Mouse", "AF2 + Boltz-2", "Relaxed cutoffs"], ["Mouse", "AF2 + Boltz-2", "Cutoffs + parent check"]],
  },
  glp1r: {
    keys: [["Consensus score", "1", "Consensus", "seq", 1], ["Binding site", "2", "", "cat:groove=#ff8c26,pocket=#8f6db8", 0]],
    checks: ["Boltz-2", "Protenix", "ESMFold2 Full", "ESMFold2 Fast"].map((m) => ["Full receptor", m, "Both seeds pass"]),
  },
  tfr1: {
    keys: [["His evidence", "1", "Same His in both models", "bin", 1], ["Binding site", "2", "", "cat:helical=#8f6db8,apical=#ff8c26", 0]],
    checks: [["Human crop", "ESMFold2 Fast", "Both seeds pass"], ["Human crop", "Boltz-2", "Both seeds pass"], ["Mouse crop", "ESMFold2 Fast", "Both seeds pass"], ["Mouse crop", "Boltz-2", "Both seeds pass"]],
  },
  pmhc: {
    keys: [["Priority group", "1", "P6 contact, peptide share", "bin", 0], ["G12D confidence", "3", "2-model average", "seq", 1], ["Reserved slot", "list rule", "Sequence not direct from RFD4", "bin", 2]],
    checks: [["Wild type", "Protenix", "ipSAE gap > 0.10"], ["Wild type", "Boltz-2", "ipSAE gap > 0.10"], ["Peptide-free", "Protenix", "ipSAE gap > 0"], ["Peptide-free", "Boltz-2", "ipSAE gap > 0"]],
  },
};
function keyText(kind, label, v) {
  if (v === "") return label === "Favours pH 6.5" ? "– (unchanged design)" : label === "Consensus score" ? "assessed separately" : "–";
  if (kind === "bin") return v === "1" ? "yes" : "no";
  if (kind === "seqlog") return v + "×";
  if (kind === "seq") return Number(v).toFixed(2);
  return v;
}
function matrix(t) {
  const el = $("#mx-" + t); if (!el) return;
  const spec = MX[t], rows = D.checks[t], keys = D.keys[t], n = rows.length;
  chart(el, (el, Wc) => {
    // narrow screens: each row label sits on its own line above the row, so the cells span the full width
    // (no sideways scrolling), and criterion details move into a legend below
    const narrow = Wc < 700, notes = [];
    const W = narrow ? Wc : Math.max(780, Wc), LW = narrow ? 0 : Math.min(470, W * 0.45), RW = narrow ? 58 : 62, rowH = narrow ? 15 : 20, lh = narrow ? 15 : 0, pitch = rowH + lh, cw = (W - LW - RW) / n;
    const SUF = { "Human": " · human", "Mouse": " · mouse", "Full receptor": "", "Human crop": " · human", "Mouse crop": " · mouse", "Wild type": " vs WT", "Peptide-free": " vs no peptide" };
    const nk = spec.keys.length, top = 44;
    const y0 = top, yC = top + nk * pitch + 32, yEnd = yC + 4 * pitch;
    const ky = (i) => y0 + i * pitch + lh, cy = (i) => yC + i * pitch + lh; // top of each row's cells
    const Hh = yEnd + 40;
    const svg = S("svg", { width: W, height: Hh, viewBox: `0 0 ${W} ${Hh}`, class: "mx", role: "img", "aria-label": `${t} ranking keys and predictor checks for each of ${n} submitted designs` }, el);
    const cx = [6, LW * 0.3, LW * 0.44], cxC = [6, LW * 0.24, LW * 0.47];
    const head = (y, labels) => labels.forEach(([x, s, a]) => T(svg, x, y, s, { class: "hd", "text-anchor": a || "start" }));
    if (narrow) {
      head(y0 - 26, [[6, "Ranked by"], [W - RW / 2, "Count", "middle"]]);
      head(yC - 8, [[6, "Predictor check"], [W - RW / 2, "Passed", "middle"]]);
    } else {
      head(y0 - 26, [[cx[0], "Ranked by"], [cx[1], "Criterion"], [cx[2], "Description"], [LW, "Submitted designs"], [W - RW / 2, "Count", "middle"]]);
      head(yC - 8, [[cxC[0], "Condition"], [cxC[1], "Predictor"], [cxC[2], "Pass criterion"], [W - RW / 2, "Passed", "middle"]]);
    }
    // key rows: labels
    const seqRange = {};
    spec.keys.forEach(([lab, crit, desc, kind, col], i) => {
      const y = ky(i) + rowH / 2 + 4;
      T(svg, cx[0], narrow ? ky(i) - 3 : y, lab, { class: "lbl" });
      if (!narrow) T(svg, cx[1], y, crit, { class: crit === "list rule" ? "" : "crit", "font-style": crit === "list rule" ? "italic" : "normal", fill: crit === "list rule" ? C.muted : C.deep });
      const vals = keys.map((k) => k[col]);
      const critTxt = crit === "list rule" ? "list rule" : "criterion " + crit;
      if (narrow && kind.startsWith("cat:")) {
        notes.push(`<span><b>${lab}</b> · ${critTxt}: ${kind.slice(4).split(",").map((p) => { const [nm, c] = p.split("="); return `<i style="background:${c}"></i>${nm}`; }).join(" ")}</span>`);
        const cats = kind.slice(4).split(",").map((p) => p.split("=")[0]);
        T(svg, W - RW / 2, y, cats.map((c) => vals.filter((v) => v === c).length).join(" / "), { "text-anchor": "middle" });
      } else if (narrow && kind.startsWith("seq")) {
        const nums = vals.filter((v) => v !== "").map(Number), tr = kind === "seqlog" ? Math.log : (v) => v;
        seqRange[i] = [Math.min(...nums.map(tr)), Math.max(...nums.map(tr))];
        const fm = (v) => kind === "seqlog" ? (v < 10 ? v.toFixed(1) : v.toFixed(0)) + "×" : v.toFixed(2);
        notes.push(`<span><b>${lab}</b> · ${critTxt} · ${desc}: ${fm(Math.min(...nums))} <i style="width:34px;background:linear-gradient(90deg,${SEQ(0)},${SEQ(1)})"></i> ${fm(Math.max(...nums))}</span>`);
        T(svg, W - RW / 2, y, `${nums.length} / ${n}`, { "text-anchor": "middle" });
      } else if (narrow) {
        notes.push(`<span><b>${lab}</b> · ${critTxt}${desc ? " · " + desc : ""}: <i style="background:${C.pass}"></i>yes</span>`);
        T(svg, W - RW / 2, y, `${vals.filter((v) => v === "1").length} / ${n}`, { "text-anchor": "middle" });
      } else if (kind.startsWith("cat:")) {
        let x = cx[2];
        kind.slice(4).split(",").forEach((p) => { const [name, c] = p.split("="); S("rect", { x, y: y - 9, width: 10, height: 10, rx: 2, fill: c, stroke: "#9aa5a7", "stroke-width": 0.5 }, svg); const tx = T(svg, x + 14, y, name, { "font-size": 11.5 }); x += 14 + name.length * 6.6 + 12; });
        const cats = kind.slice(4).split(",").map((p) => p.split("=")[0]);
        T(svg, W - RW / 2, y, cats.map((c) => vals.filter((v) => v === c).length).join(" / "), { "text-anchor": "middle" });
      } else if (kind.startsWith("seq")) {
        const nums = vals.filter((v) => v !== "").map(Number), tr = kind === "seqlog" ? Math.log : (v) => v;
        seqRange[i] = [Math.min(...nums.map(tr)), Math.max(...nums.map(tr))];
        const lo = Math.min(...nums), hi = Math.max(...nums), fm = (v) => kind === "seqlog" ? (v < 10 ? v.toFixed(1) : v.toFixed(0)) + "×" : v.toFixed(2);
        const tx = T(svg, cx[2], y, desc); let x = cx[2] + desc.length * 6.4 + 8;
        T(svg, x, y, fm(lo), { "font-size": 11, fill: C.muted }); x += fm(lo).length * 6.3 + 4;
        for (let k = 0; k < 6; k++) S("rect", { x: x + k * 7, y: y - 9, width: 7, height: 10, fill: SEQ(k / 5) }, svg);
        T(svg, x + 46, y, fm(hi), { "font-size": 11, fill: C.muted });
        T(svg, W - RW / 2, y, `${nums.length} / ${n}`, { "text-anchor": "middle" });
      } else {
        T(svg, cx[2], y, desc);
        T(svg, W - RW / 2, y, `${vals.filter((v) => v === "1").length} / ${n}`, { "text-anchor": "middle" });
      }
    });
    spec.checks.forEach((c, i) => {
      const y = cy(i) + rowH / 2 + 4;
      if (narrow) T(svg, 6, cy(i) - 3, c[1] + SUF[c[0]]);
      else c.forEach((s, j) => T(svg, cxC[j], y, s));
      T(svg, W - RW / 2, y, `${rows.filter((r) => r[2 + i] === 1).length} / ${n}`, { "text-anchor": "middle" });
    });
    // columns
    rows.forEach((r, j) => {
      const rank = r[0], x = LW + j * cw;
      const g = S("g", { class: "col" }, svg);
      spec.keys.forEach(([lab, crit, desc, kind, col], i) => {
        const v = keys[j][col]; let fill = "#fff", mark = false;
        if (v === "") mark = true;
        else if (kind === "bin") fill = v === "1" ? C.pass : C.fail;
        else if (kind.startsWith("cat:")) fill = Object.fromEntries(kind.slice(4).split(",").map((p) => p.split("=")))[v];
        else { const [lo, hi] = seqRange[i]; const tv = kind === "seqlog" ? Math.log(Number(v)) : Number(v); fill = SEQ(hi > lo ? (tv - lo) / (hi - lo) : 1); }
        S("rect", { class: "cell", x, y: ky(i), width: cw, height: rowH, fill }, g);
        if (mark) T(g, x + cw / 2, ky(i) + rowH / 2 + 4, "–", { "text-anchor": "middle", "font-size": 11, style: narrow ? "font-size:8px" : "", fill: "#5b6764" });
      });
      for (let i = 0; i < 4; i++) S("rect", { class: "cell", x, y: cy(i), width: cw, height: rowH, fill: r[2 + i] ? C.pass : C.fail }, g);
      S("rect", { x, y: y0, width: cw, height: yEnd - y0, fill: "transparent" }, g);
      tip(g, () => {
        const kl = spec.keys.map(([lab, , , kind, col]) => `<div class="row"><span>${lab}</span><b>${keyText(kind, lab, keys[j][col])}</b></div>`).join("");
        const cl = spec.checks.map((c, i) => `<div class="row"><span>${c[0]} · ${c[1]}</span><b>${r[2 + i] ? "✓ pass" : "✗ no pass"}</b></div>`).join("");
        return `<b>Rank ${rank}</b> · ${r[1]} aa${rank <= 20 ? " · tested if it passes filters" : " · backup"}<hr>${kl}<hr>${cl}${rank <= 16 ? '<hr><span class="k">Click to view the structure</span>' : ""}`;
      });
      if (rank <= 16) g.addEventListener("click", () => { hideTip(); openLB(t, rank); });
      else g.style.cursor = "default";
    });
    // top-20 divider + axis
    const xd = LW + 20 * cw;
    const segs = narrow ? [...spec.keys.map((_, i) => [ky(i), ky(i) + rowH]), ...[0, 1, 2, 3].map((i) => [cy(i), cy(i) + rowH])] : [[y0, y0 + nk * rowH], [yC, yC + 4 * rowH]];
    segs.forEach(([a, b]) => S("line", { x1: xd, x2: xd, y1: a - (narrow ? 1 : 3), y2: b + (narrow ? 1 : 3), stroke: "#3b4a4d", "stroke-width": 1.4, "stroke-dasharray": "3 2.5" }, svg));
    T(svg, xd - 6, y0 - 6, "← top 20", { "text-anchor": "end", "font-size": 11, "font-style": "italic", fill: "#3b4a4d" });
    T(svg, xd + 6, y0 - 6, "backups →", { "font-size": 11, "font-style": "italic", fill: "#3b4a4d" });
    [1, 5, 10, 15, 20, 25, 30, 35, n].forEach((k) => T(svg, LW + (k - 0.5) * cw, yEnd + 15, k, { "text-anchor": "middle", "font-size": 11, fill: C.muted }));
    T(svg, LW + (W - LW - RW) / 2, yEnd + 33, "Final rank (1 = highest priority)", { "text-anchor": "middle", "font-size": 12, fill: C.muted });
    if (narrow) {
      H("div", { class: "legend mx-notes" }, el, notes.join("") + `<span>Checks: <i style="background:${C.pass}"></i>pass <i style="background:${C.fail}"></i>no pass</span>`);
      notes.length && (el.parentElement.scrollLeft = 0);
    }
  });
}

/* ================= galleries + lightbox ================= */
const TNAME = { egfr: "EGFR", tnf: "TNF-α", glp1r: "GLP1R", tfr1: "TfR1", pmhc: "KRAS G12D pMHC" };
const RMSDNAME = { "target-frame pose": "pose RMSD (targets aligned)", "binder-aligned scRMSD": "binder-aligned RMSD", unavailable: "RMSD" };
const pad2 = (n) => String(n).padStart(2, "0");
const CTX = { "campaign crop": "the receptor segment used during design", "extracellular crop": "the short receptor segment used during design", "human final panel": "final evaluation on the human target", "human final panel, seed 0": "final evaluation on the human target (seed 0)", "mutant peptide complex": "the mutant peptide–MHC complex", "no exact-sequence AF2": "no AF2 prediction of this exact sequence", "redesign, site iPAE": "redesign; iPAE over the binding site" };
function scoreLines(t, e) {
  const out = [];
  if (e.boltz) out.push(`Boltz-2 ${e.boltz[0].toFixed(1)} / ${e.boltz[1].toFixed(2)}`);
  if (e.af2) out.push(`AF2${e.af2_context === "redesign, site iPAE" ? "*" : ""} ${f(e.af2[0], 1)} / ${f(e.af2[1])} / ${f(e.af2[2])}`);
  else out.push("AF2 unavailable");
  return out;
}
function gallery(t) {
  const el = $("#gal-" + t); if (!el) return;
  D.gallery[t].forEach((e) => {
    const b = H("button", { class: "tile", type: "button", "aria-label": `${TNAME[t]} rank ${e.rank}, ${e.aa} amino acids. Open larger view.` }, el,
      `<div class="hd"><b>Rank ${pad2(e.rank)}</b><span>${e.aa} aa</span></div>
       <div class="im"><img loading="lazy" src="img/tiles/${t}-${pad2(e.rank)}.jpg" alt="Predicted structure of the rank ${e.rank} ${TNAME[t]} binder"></div>
       <div class="sc">${scoreLines(t, e).join("<br>")}</div><div class="cd">${e.cond.replace(/\s+\/\s+/g, " · ")}</div>`);
    b.addEventListener("click", () => openLB(t, e.rank));
  });
}
const lb = $("#lb");
let lbState = null;
function openLB(t, rank) {
  const e = D.gallery[t][rank - 1]; if (!e) return;
  lbState = { t, rank };
  $("img", lb).src = `img/tiles/${t}-${pad2(rank)}-lg.jpg`;
  $("img", lb).alt = `Predicted structure of the rank ${rank} ${TNAME[t]} binder`;
  const spec = MX[t], r = D.checks[t][rank - 1], k = D.keys[t][rank - 1];
  const af = e.af2 ? [["AF2 binder pLDDT", f(e.af2[0], 1)], ["AF2 iPAE" + (e.af2_context === "redesign, site iPAE" ? " (binding site)" : ""), f(e.af2[1]) + " Å"], ["AF2 " + (RMSDNAME[e.rmsd_def] || "RMSD"), e.af2[2] === null ? "—" : f(e.af2[2]) + " Å"]] : [["AF2", "no prediction of this exact sequence"]];
  const bz = e.boltz ? [["Boltz-2 binder pLDDT", e.boltz[0].toFixed(1)], ["Boltz-2 ipSAE", e.boltz[1].toFixed(2)]] : [];
  $(".info", lb).innerHTML = `<h5>${TNAME[t]} · Rank ${rank}</h5><div class="meta">${e.aa} amino acids · ${rank <= 20 ? "top 20" : "backup"} · AF2 scores from ${CTX[e.af2_context] || e.af2_context}</div>
    <table><tbody>${[...bz, ...af].map(([a, b]) => `<tr><th>${a}</th><td class="n">${b}</td></tr>`).join("")}<tr><th>Target checks</th><td class="n">${e.cond.replace(/\s+\/\s+/g, " · ")}</td></tr></tbody></table>
    <h4 class="sub" style="margin:16px 0 6px">Ranking keys</h4>
    <table><tbody>${spec.keys.map(([lab, , , kind, col]) => `<tr><th>${lab}</th><td class="n">${keyText(kind, lab, k[col])}</td></tr>`).join("")}</tbody></table>
    <h4 class="sub" style="margin:16px 0 6px">Predictor checks</h4>
    <div>${spec.checks.map((c, i) => `<div style="display:flex;justify-content:space-between;gap:8px;margin:3px 0"><span>${c[0]} · ${c[1]}</span><span class="pill ${r[2 + i] ? "p" : ""}">${r[2 + i] ? "pass" : "no pass"}</span></div>`).join("")}</div>
    <div class="nav"><button class="btn" type="button" data-d="-1" ${rank === 1 ? "disabled" : ""}>← Rank ${rank - 1 || ""}</button><button class="btn" type="button" data-d="1" ${rank === 16 ? "disabled" : ""}>Rank ${rank < 16 ? rank + 1 : ""} →</button></div>`;
  $$(".nav button", lb).forEach((b) => b.addEventListener("click", () => step(+b.dataset.d)));
  lb.classList.add("on");
  $(".x", lb).focus();
}
function step(d) { if (!lbState) return; const r = lbState.rank + d; if (r >= 1 && r <= 16) openLB(lbState.t, r); }
function closeLB() { lb.classList.remove("on"); lbState = null; }
$(".x", lb).addEventListener("click", closeLB);
lb.addEventListener("click", (e) => { if (e.target === lb) closeLB(); });
addEventListener("keydown", (e) => {
  if (!lb.classList.contains("on")) return;
  if (e.key === "Escape") closeLB();
  if (e.key === "ArrowRight") step(1);
  if (e.key === "ArrowLeft") step(-1);
});
["egfr", "tnf", "glp1r", "tfr1", "pmhc"].forEach((t) => { matrix(t); gallery(t); });

/* ================= GLP1R activation contacts ================= */
chart($("#glp-contacts"), (el, W) => {
  const rows = [["GLP-1(7-36)", "activates", [20, 20, 20], C.purple], ["Exendin-4", "activates", [20, 19, 20], C.purple], ["Exendin(9-39)", "blocks", [7, 8, 5], "#5c6563"], ["Rank 19", "our design", [17, 17, 16], C.binder]];
  const narrow = W < 520; // phone: "cut: 14" on its own line, axis title on two lines
  const L = 120, R = 20, top = narrow ? 46 : 30, rowH = 44, Hh = top + rowH * rows.length + (narrow ? 54 : 40);
  const svg = svgRoot(el, W, Hh, "Activation-pocket contacts of known peptides and the rank 19 design");
  const xs = (v) => L + v / 21 * (W - L - R);
  S("rect", { x: xs(14), y: top - 6, width: xs(21) - xs(14), height: rowH * rows.length + 6, fill: "#f2edf8" }, svg);
  S("line", { x1: xs(14), x2: xs(14), y1: top - 12, y2: top + rowH * rows.length, stroke: C.purple, "stroke-width": 1.5, "stroke-dasharray": "5 3" }, svg);
  T(svg, xs(14), top - (narrow ? 32 : 16), "cut: 14", { "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: C.purple });
  T(svg, (xs(0) + xs(14)) / 2, top - 16, "blocker-like", { "text-anchor": "middle", "font-size": 12, "font-style": "italic", fill: C.muted });
  T(svg, narrow ? xs(14) + 6 : (xs(14) + xs(21)) / 2 + 20, top - 16, "activator-like", { "text-anchor": narrow ? "start" : "middle", "font-size": 12, "font-style": "italic", fill: C.purple });
  for (let v = 0; v <= 21; v += 3) { S("line", { x1: xs(v), x2: xs(v), y1: top, y2: top + rowH * rows.length, stroke: C.grid }, svg); T(svg, xs(v), top + rowH * rows.length + 16, v, { "text-anchor": "middle", "font-size": 11.5, fill: C.muted }); }
  rows.forEach(([name, role, vals, c], i) => {
    const y = top + rowH * i + rowH / 2;
    T(svg, L - 12, y - 2, name, { "text-anchor": "end", "font-weight": 700 });
    T(svg, L - 12, y + 13, role, { "text-anchor": "end", "font-size": 11.5, fill: C.muted });
    const seen = {};
    vals.forEach((v, k) => {
      const dup = seen[v] = (seen[v] || 0) + 1, cnt = vals.filter((x) => x === v).length;
      const dy = cnt === 1 ? 0 : (dup - (cnt + 1) / 2) * 9;
      const dot = S("circle", { cx: xs(v), cy: y + dy, r: 6, fill: c, stroke: "#fff", "stroke-width": 2 }, svg);
      tip(dot, () => `<b>${name}</b> · Boltz-2 prediction ${k + 1}<hr>${v} of 21 pocket residues contacted<br><span class="k">${v >= 14 ? "above" : "below"} the 14-contact cut</span>`);
    });
  });
  (narrow ? ["Contacts with the 21 activation-pocket residues", "(three Boltz-2 predictions each)"] : ["Contacts with the 21 activation-pocket residues (three Boltz-2 predictions each)"])
    .forEach((s, i, a) => T(svg, narrow ? W / 2 : L + (W - L - R) / 2, Hh - 4 - (a.length - 1 - i) * 15, s, { "text-anchor": "middle", "font-size": 12, fill: C.muted }));
});

/* ================= TfR1 conservation + earlier vs final ================= */
hbars($("#tfr-cons"), [
  { label: "Apical site", segs: [{ v: 56, c: C.hot }], text: "56% (9 of 16)", tip: "<b>Apical site</b> (L209, V210, Y211)<hr>9 of 16 exposed residues within 8 Å differ in mouse" },
  { label: "Helical site", segs: [{ v: 8, c: C.purple }], text: "0–8%", tip: "<b>Helical site</b> (F650, R651, S654)<hr>0–8% of exposed residues within 8 Å differ in mouse" },
  { label: "Apical domain", segs: [{ v: 50, c: "#b3bcba" }], text: "50%", tip: "<b>Apical domain</b>, whole-domain reference<hr>median over surface patches: 50%" },
  { label: "Protease-like", segs: [{ v: 33, c: "#b3bcba" }], text: "33%", tip: "<b>Protease-like domain</b>, whole-domain reference<hr>median over surface patches: 33%" },
  { label: "Helical domain", segs: [{ v: 18, c: "#b3bcba" }], text: "18%", tip: "<b>Helical domain</b>, whole-domain reference<hr>median over surface patches: 18%" },
], { label: "Share of exposed residues that differ between human and mouse TfR1", max: 70, ticks: [0, 20, 40, 60], tickfmt: (t) => t + "%", L: 104, R: 92, rowH: 30, xtitle: "Exposed residues that differ (lower is better)" });

chart($("#tfr-compare"), (el, W) => {
  const rows = [["Human crop", 16, 20], ["Mouse crop", 10, 14], ["Full receptor, human", 8, 20], ["Full receptor, mouse", 6, 11], ["Experiment's tag attached", 12, 16], ["Recurring histidine evidence", 11, 18], ["Helical-site designs", 13, 18]];
  const L = 200, R = 40, top = 26, rowH = 30, Hh = top + rowH * rows.length + 44;
  const svg = svgRoot(el, W, Hh, "Designs in the TfR1 top 20 meeting each check, earlier list versus final list");
  const xs = (v) => L + v / 20 * (W - L - R);
  T(svg, 4, 14, "Repeated structural support", { "font-size": 12, "font-weight": 700, fill: C.deep });
  const vstep = xs(5) - xs(0) < 24 ? 10 : 5; // phone: fewer ticks so labels do not touch
  for (let v = 0; v <= 20; v += vstep) { S("line", { x1: xs(v), x2: xs(v), y1: top - 4, y2: top + rowH * rows.length + 4, stroke: C.grid }, svg); T(svg, xs(v), top + rowH * rows.length + 20, v, { "text-anchor": "middle", "font-size": 11.5, fill: C.muted }); }
  S("line", { x1: 0, x2: W, y1: top + rowH * 5 + 4, y2: top + rowH * 5 + 4, stroke: C.rule }, svg);
  rows.forEach(([lab, a, b], i) => {
    const y = top + rowH * i + rowH / 2 + (i >= 5 ? 8 : 0);
    T(svg, L - 12, y + 4, lab, { "text-anchor": "end" });
    S("line", { x1: xs(a) + 6, x2: xs(b) - 7, y1: y, y2: y, stroke: "#7fb0b1", "stroke-width": 3 }, svg);
    S("circle", { cx: xs(a), cy: y, r: 5.5, fill: "#a9b4b1", stroke: "#fff", "stroke-width": 1.5 }, svg);
    S("circle", { cx: xs(b), cy: y, r: 6.5, fill: C.pass, stroke: "#fff", "stroke-width": 1.5 }, svg);
    T(svg, xs(a) - 10, y + 4, a, { "text-anchor": "end", "font-size": 11.5, fill: C.muted });
    T(svg, xs(b) + 11, y + 4, b, { "font-size": 12, "font-weight": 700, fill: C.pass });
    const hit = S("rect", { x: 0, y: y - rowH / 2, width: W, height: rowH, fill: "transparent" }, svg);
    tip(hit, () => `<b>${lab}</b><hr><div class="row"><span>Earlier list (1 Nov)</span><b>${a} / 20</b></div><div class="row"><span>Final list</span><b>${b} / 20</b></div>`);
  });
  T(svg, L + (W - L - R) / 2, Hh - 4, "Designs in the top 20", { "text-anchor": "middle", "font-size": 12, fill: C.muted });
});

/* ================= pMHC states slope chart ================= */
chart($("#pmhc-states"), (el, W) => {
  // Boltz-2 ipSAE for the 40 submitted designs (G12D, wild type, no peptide), from the report figure.
  const L40 = [[0.943,0.930,0.080],[0.942,0.901,0.532],[0.945,0.908,0.540],[0.927,0.918,0.000],[0.922,0.914,0.659],[0.883,0.758,0.000],[0.887,0.887,0.450],[0.908,0.875,0.002],[0.945,0.929,0.151],[0.893,0.878,0.516],[0.886,0.739,0.002],[0.904,0.913,0.097],[0.865,0.857,0.000],[0.907,0.899,0.000],[0.906,0.893,0.189],[0.917,0.862,0.162],[0.914,0.907,0.000],[0.929,0.830,0.002],[0.912,0.760,0.290],[0.830,0.528,0.673],[0.909,0.602,0.494],[0.911,0.870,0.009],[0.899,0.544,0.016],[0.920,0.885,0.633],[0.890,0.888,0.000],[0.900,0.894,0.800],[0.846,0.883,0.254],[0.919,0.913,0.132],[0.911,0.902,0.000],[0.905,0.864,0.075],[0.863,0.873,0.615],[0.908,0.908,0.849],[0.908,0.880,0.361],[0.910,0.845,0.427],[0.901,0.899,0.062],[0.910,0.895,0.546],[0.916,0.910,0.548],[0.846,0.445,0.000],[0.829,0.823,0.573],[0.847,0.777,0.771]];
  const TCR = [0.928, 0.937, 0.543];
  const narrow = W < 520; // phone: column and top labels on two lines, narrower right margin
  const L = 64, R = narrow ? 92 : 130, top = narrow ? 58 : 30, Hh = narrow ? 370 : 330, bottom = narrow ? 48 : 36, ph = Hh - top - bottom;
  const svg = svgRoot(el, W, Hh, "Boltz-2 ipSAE for submitted pMHC designs with mutant, wild-type and no peptide");
  const xs = [L + 20, (L + W - R) / 2, W - R - 20], ys = (v) => top + (1 - v) * ph;
  const lines2 = (x, yLast, parts, o) => parts.forEach((s, i) => T(svg, x, yLast - (parts.length - 1 - i) * 14, s, o));
  [0, 0.25, 0.5, 0.75, 1].forEach((v) => { S("line", { x1: L, x2: W - R, y1: ys(v), y2: ys(v), stroke: C.grid }, svg); T(svg, L - 8, ys(v) + 4, v, { "text-anchor": "end", "font-size": 11.5, fill: C.muted }); });
  [["G12D", "peptide"], ["wild-type", "peptide"], ["no", "peptide"]].forEach((s, i) => { S("line", { x1: xs[i], x2: xs[i], y1: top - 6, y2: top + ph, stroke: "#cfd8d5" }, svg); lines2(xs[i], Hh - 12, narrow ? s : [s.join(" ")], { "text-anchor": "middle", "font-size": 12.5, "font-weight": 650 }); });
  lines2((xs[0] + xs[1]) / 2, top - 12, narrow ? ["little", "change"] : ["little change"], { "text-anchor": "middle", "font-size": 12, fill: C.muted });
  lines2((xs[1] + xs[2]) / 2, top - 12, narrow ? ["most", "designs", "drop"] : ["most designs drop"], { "text-anchor": "middle", "font-size": 12, fill: C.muted });
  S("text", { transform: `translate(14 ${top + ph / 2}) rotate(-90)`, "text-anchor": "middle", "font-size": 12, fill: C.muted }, svg, "Boltz-2 ipSAE (higher = more confident)");
  const pts = (v) => v.map((y, i) => `${xs[i]},${ys(y)}`).join(" ");
  const lines = L40.map((v) => S("polyline", { points: pts(v), fill: "none", stroke: C.binder, "stroke-opacity": 0.32, "stroke-width": 1.2 }, svg));
  L40.forEach((v) => v.forEach((y, i) => S("circle", { cx: xs[i], cy: ys(y), r: 2.4, fill: C.binder, "fill-opacity": 0.7 }, svg)));
  S("polyline", { points: pts(TCR), fill: "none", stroke: "#3c4643", "stroke-width": 2.6 }, svg);
  TCR.forEach((y, i) => S("rect", { x: xs[i] - 6, y: ys(y) - 6, width: 12, height: 12, transform: `rotate(45 ${xs[i]} ${ys(y)})`, fill: "#3c4643", stroke: "#fff", "stroke-width": 1.2 }, svg));
  lines2(xs[2] + 14, ys(TCR[2]) + 4 + (narrow ? 14 : 0), narrow ? ["7OW6 T-cell", "receptor"] : ["7OW6 T-cell receptor"], { "font-size": 12, "font-weight": 700, fill: "#3c4643" });
  T(svg, xs[2] + 14, ys(0.08) + 4, "40 submitted", { "font-size": 12, "font-weight": 700, fill: C.binder });
  T(svg, xs[2] + 14, ys(0.08) + 19, "designs", { "font-size": 12, "font-weight": 700, fill: C.binder });
  L40.forEach((v, k) => {
    const hit = S("polyline", { points: pts(v), fill: "none", stroke: "transparent", "stroke-width": 9 }, svg);
    tip(hit, () => `<b>One submitted design</b><hr><div class="row"><span>G12D peptide</span><b>${v[0].toFixed(2)}</b></div><div class="row"><span>wild-type peptide</span><b>${v[1].toFixed(2)}</b></div><div class="row"><span>no peptide</span><b>${v[2].toFixed(2)}</b></div>`,
      () => { lines[k].setAttribute("stroke-opacity", 1); lines[k].setAttribute("stroke-width", 2.6); },
      () => { lines[k].setAttribute("stroke-opacity", 0.32); lines[k].setAttribute("stroke-width", 1.2); });
  });
  const th = S("polyline", { points: pts(TCR), fill: "none", stroke: "transparent", "stroke-width": 10 }, svg);
  tip(th, () => `<b>7OW6 T-cell receptor</b> (prefers the mutant)<hr><div class="row"><span>G12D peptide</span><b>0.928</b></div><div class="row"><span>wild-type peptide</span><b>0.937</b></div><div class="row"><span>no peptide</span><b>${TCR[2].toFixed(2)}</b></div>`);
});

/* ================= origins ================= */
(() => {
  const el = $("#origins-chart"); if (!el) return;
  const TARGETS = [["EGFR", 39], ["TNF-α", 40], ["GLP1R", 40], ["TfR1", 40], ["pMHC", 40]];
  const VIEWS = {
    tool: {
      cats: [["RFD4-Proteina", "#257de0"], ["Complexa", "#f47230"], ["PXDesign", "#00b894"], ["ESMFold2-design", "#6a4ce2"], ["BindCraft", "#f2a600"]],
      data: { EGFR: { Complexa: [25, "24 beam search, 1 FK steering"], "ESMFold2-design": [11], BindCraft: [3] },
        "TNF-α": { Complexa: [29, "28 beam search, 1 MCTS"], PXDesign: [11] },
        GLP1R: { "RFD4-Proteina": [23, "includes the activation-pocket design from the selection stage"], Complexa: [17, "17 beam search"] },
        TfR1: { "RFD4-Proteina": [35], PXDesign: [5] }, pMHC: { "RFD4-Proteina": [40] } },
    },
    llm: {
      cats: [["Opus", "#257de0"], ["Sonnet", "#f47230"], ["Qwen", "#00b894"], ["No LLM proposal", C.gray]],
      data: { EGFR: { Opus: [11], Qwen: [21], "No LLM proposal": [7, "jobs specified in the campaign script before the run began"] },
        "TNF-α": { Opus: [35], Sonnet: [4], "No LLM proposal": [1, "a job launched without an LLM"] },
        GLP1R: { Opus: [21], Sonnet: [15], Qwen: [3], "No LLM proposal": [1, "the activation-pocket design, generated during selection"] },
        TfR1: { Opus: [18], Sonnet: [17], Qwen: [5] }, pMHC: { Opus: [21], Sonnet: [14], Qwen: [5] } },
    },
  };
  let view = "tool";
  const leg = $("#origins-legend");
  const draw = chart(el, (el, W) => {
    const V = VIEWS[view], L = 70, R = 70, rowH = 40, top = 6, Hh = top + rowH * TARGETS.length + 30;
    const svg = svgRoot(el, W, Hh, "Starting tools and LLMs behind the 199 submitted binders");
    const xs = (v) => L + v / 40 * (W - L - R);
    [0, 10, 20, 30, 40].forEach((t) => { S("line", { x1: xs(t), x2: xs(t), y1: top, y2: top + rowH * TARGETS.length, stroke: C.grid }, svg); T(svg, xs(t), top + rowH * TARGETS.length + 15, t, { "text-anchor": "middle", "font-size": 11.5, fill: C.muted }); });
    TARGETS.forEach(([tn, n], i) => {
      const y = top + rowH * i + 8, h = rowH - 16;
      T(svg, L - 10, y + h / 2 + 4, tn, { "text-anchor": "end", "font-weight": 650 });
      let x = 0;
      V.cats.forEach(([cat, col]) => {
        const d = V.data[tn][cat]; if (!d) return;
        const x1 = xs(x), x2 = xs(x + d[0]);
        const r = S("rect", { x: x1, y, width: Math.max(1, x2 - x1 - 2), height: h, rx: 2, fill: col }, svg);
        if (x2 - x1 > 24) T(svg, (x1 + x2 - 2) / 2, y + h / 2 + 4.5, d[0], { "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: "#fff" });
        tip(r, () => `<b>${tn}</b> · ${cat}<hr>${d[0]} of ${n} submitted binders${d[1] ? `<br><span class="k">${d[1]}</span>` : ""}`);
        x += d[0];
      });
      T(svg, xs(n) + 8, y + h / 2 + 4, view === "llm" ? `${n - (V.data[tn]["No LLM proposal"] || [0])[0]}/${n} LLM` : `${n}`, { "font-size": 12, fill: C.muted });
    });
    leg.innerHTML = V.cats.map(([c, col]) => `<span><i style="background:${col}"></i>${c}</span>`).join("");
  });
  $$("#origin-mode button").forEach((b) => b.addEventListener("click", () => {
    view = b.dataset.v; $$("#origin-mode button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); draw();
  }));
})();

/* ================= lessons: goals vs SU-only ================= */
chart($("#modes-chart"), (el, W) => {
  const rows = [
    ["TfR1", "Human and mouse predictions both met the confidence cutoffs, without RFD4-Proteina", [47, 398], [9, 557]],
    ["TfR1", "Also within 5 Å of the intended site in AF2, without RFD4-Proteina", [13, 398], [7, 557]],
    ["TfR1", "Human and mouse predictions both met the confidence cutoffs, with RFD4-Proteina", [20, 761], [40, 1410]],
    ["TNF-α", "Both pH scoring methods predicted weaker binding at pH 6.0 than at 7.4 in both human TNF structures", [28, 30], [29, 30]],
    ["GLP1R", "Median predicted K_D on the extracellular receptor segment", "47.3 nM", "46.7 nM"],
    ["GLP1R", "Binder contacted at least 14 activation-pocket residues in the full receptor prediction", [17, 421], [13, 404]],
    ["pMHC", "Both predictors favoured the mutant over both the wild-type and peptide-free controls", [1, 58], [6, 85]],
  ];
  const narrow = W < 700, L = narrow ? 0 : Math.min(380, W * 0.42), R = 96, top = 4;
  const labs = rows.map(([tg, lab]) => narrow ? wrap(tg + " · " + lab.replace("K_D", "KD"), Math.floor(W / 6.2)) : wrap(lab.replace("K_D", "KD"), 46));
  const hs = labs.map((ls) => narrow ? ls.length * 14 + 46 : Math.max(46, ls.length * 14 + 12));
  const ys = hs.map((_, i) => top + hs.slice(0, i).reduce((a, b) => a + b, 0));
  const total = hs.reduce((a, b) => a + b, 0);
  const Hh = top + total + 30;
  const svg = svgRoot(el, W, Hh, "Target-specific predictions by planning mode");
  const xs = (v) => L + v * (W - L - R);
  [0, 0.25, 0.5, 0.75, 1].forEach((v) => { S("line", { x1: xs(v), x2: xs(v), y1: top, y2: top + total, stroke: C.grid }, svg); T(svg, xs(v), top + total + 15, (v * 100) + "%", { "text-anchor": "middle", "font-size": 11.5, fill: C.muted }); });
  rows.forEach(([tg, lab, g, s], i) => {
    const yr = ys[i], ls = labs[i], y = narrow ? yr + ls.length * 14 : yr;
    if (i && rows[i - 1][0] !== tg) S("line", { x1: 0, x2: W, y1: yr - 1, y2: yr - 1, stroke: C.rule }, svg);
    if (narrow) ls.forEach((ln, j) => T(svg, 0, yr + 12 + j * 14, ln, { "font-size": 11.5, fill: "#34413d" }));
    else {
      T(svg, 0, y + 15, tg, { "font-weight": 700, "font-size": 12.5 });
      ls.forEach((ln, j) => T(svg, 54, y + 15 + j * 14, ln, { "font-size": 11.5, fill: "#34413d" }));
    }
    if (typeof g === "string") {
      T(svg, L, y + 15, `goals ${g}`, { "font-size": 12.5, "font-weight": 700, fill: C.goals });
      T(svg, L, y + 31, `SU-only ${s}`, { "font-size": 12.5, "font-weight": 700, fill: C.su });
      return;
    }
    [[g, C.goals, "goals", 6], [s, C.su, "SU-only", 22]].forEach(([[a, b], col, name, dy]) => {
      const v = a / b;
      S("rect", { x: L, y: y + dy, width: Math.max(2, xs(v) - L), height: 11, rx: 2, fill: col }, svg);
      T(svg, xs(v) + 6, y + dy + 10, `${a}/${nf(b)} (${pct(a, b)})`, { "font-size": 11.5 });
    });
    const hit = S("rect", { x: 0, y: yr, width: W, height: hs[i], fill: "transparent" }, svg);
    tip(hit, () => `<b>${tg}</b><br>${lab.replace("K_D", "K<sub>D</sub>")}<hr><div class="row"><span>goals</span><b>${g[0]} / ${nf(g[1])} = ${pct(g[0], g[1])}</b></div><div class="row"><span>SU-only</span><b>${s[0]} / ${nf(s[1])} = ${pct(s[0], s[1])}</b></div>`);
  });
});
})();
