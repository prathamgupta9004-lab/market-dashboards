/* "Build your own index" (Sector Rotation › Valuation). Loaded by index.html after its main script; uses the page's
   globals (D, vst, vSave, SDV, LS, SS, hap, esc, capOK, capActive, badges, REDUCED) and the PK kit.
   Data: valhist.js (window.SDVH, built by sd_valuation.py), lazy-loaded the first time this view opens.
   Per stock and week: adjusted price (ln x200, 1-char deltas), market cap (price + share-count steps), TTM profit to
   owners (steps, losses negative, null = unusable), equity (steps). Educational only, not investment advice. */
(function () {
  "use strict";
  if (typeof D === "undefined") return;
  const PKok = () => !!(window.PK && typeof window.PK === "object");
  const $ = s => document.querySelector(s);
  const H = (k, f) => { try { return f(); } catch (e) { return k; } };
  const hp = k => { try { hap(k); } catch (e) {} };
  const E = s => H(String(s), () => esc(s));
  const css = `
#val-bx .bx-srch{position:relative;flex:1 1 240px;min-width:0}#val-bx .bx-srch input{width:100%}
#val-bx .bx-sugg{position:absolute;left:0;right:0;top:100%;z-index:30;margin-top:4px;background:#08130F;border:1px solid var(--line2);border-radius:12px;box-shadow:0 18px 40px -12px rgba(0,0,0,.7);max-height:300px;overflow:auto;display:none}
#val-bx .bx-sugg div{padding:10px 12px;cursor:pointer;display:flex;justify-content:space-between;gap:10px;font-size:13px;border-bottom:1px solid var(--line)}
#val-bx .bx-sugg div:hover,#val-bx .bx-sugg div.on{background:rgba(47,227,181,.08)}#val-bx .bx-sugg small{color:var(--dim);white-space:nowrap}
#val-bx .bx-chips{display:flex;flex-wrap:wrap;gap:6px;max-height:170px;overflow:auto;margin-top:4px}
#val-bx .bx-chips span{display:inline-flex;align-items:center;gap:2px;font-size:12px;border:1px solid var(--line2);border-radius:999px;padding:0 2px 0 10px;background:rgba(3,8,6,.5)}
#val-bx .bx-chips span.nd{opacity:.5}#val-bx .bx-chips button{border:0;background:none;padding:0 8px;min-height:30px;min-width:30px;color:var(--dim);font-size:15px;line-height:1;box-shadow:none}
#val-bx .bx-chips button:hover{color:var(--dn);transform:none}
#val-bx .bx-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin:8px 0 12px}
#val-bx .bx-kpis .v small{font-size:13px;color:var(--muted);font-weight:500}
#val-bx button:disabled{opacity:.35;cursor:not-allowed;transform:none}
#val-bx select{max-width:100%}#val-bx .bx-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:8px}
@media (max-width:760px){#val-bx .bx-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}#val-bx .bx-kpis .pk:last-child{grid-column:span 2}
 #val-bx .bx-row select{flex:1 1 100%}#bx-name{flex:1 1 130px;min-width:0}}`;
  const sty = document.createElement("style"); sty.textContent = css; document.head.appendChild(sty);

  const WINS = [["0.5", "6M"], ["1", "1Y"], ["3", "3Y"], ["5", "5Y"], ["7", "7Y"], ["10", "10Y"], ["0", "Max"]];
  const RM = { pe: "P/E", pb: "P/B" };
  const MAXN = 1000;
  const x1 = v => v == null || !isFinite(v) ? "–" : v.toFixed(1) + "×";
  const x2 = v => v == null || !isFinite(v) ? "–" : v.toFixed(2) + "×";
  const fx = (v, m) => m === "pb" ? x2(v) : x1(v);
  const pc = (v, d = 1) => v == null || !isFinite(v) ? "–" : v.toFixed(d) + "%";
  const ord = v => { if (v == null) return "–"; const s = ["th", "st", "nd", "rd"], m = v % 100; return v + (s[(m - 20) % 10] || s[m] || s[0]); };
  const cr = v => v == null || !isFinite(v) ? "–" : "₹" + Math.round(v).toLocaleString("en-IN") + " Cr";
  const mon = d => { if (!d) return "–"; const x = new Date(d + "T00:00:00"); return x.getDate() + " " + x.toLocaleString("en-GB", { month: "short" }) + " " + x.getFullYear(); };
  const qt = (s, p) => { if (!s.length) return null; const i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
  const nameOf = s => (D.stocks[s] && D.stocks[s].n) || (VH && VH.names && VH.names[s]) || s;

  // ------------------------------------------------------------------ state
  const B = Object.assign({ name: "", syms: [], w: "cap", m: "pe", h: "5" }, H(null, () => LS("bx")) || {});
  const saveB = () => H(0, () => SS("bx", B));
  const savedAll = () => H({}, () => LS("bx_saved") || {}) || {};
  let VH = null, vhP = null, CACHE = {};
  function loadVH() {
    if (VH) return Promise.resolve(VH);
    if (vhP) return vhP;
    return vhP = new Promise((ok, fail) => {
      const sc = document.createElement("script"); sc.src = "valhist.js?v=" + encodeURIComponent(D.built);
      sc.onload = () => { VH = window.SDVH; VH ? ok(VH) : fail(); };
      sc.onerror = () => { vhP = null; fail(); }; document.body.appendChild(sc);
    });
  }
  // ------------------------------------------------------------------ decode one stock (cached)
  // Two shards on one weekly axis: valhist_old.js (older years, lazy) + valhist.js (recent). WK() = combined weeks.
  let OLD = null, oldP = null;
  const WK = () => OLD ? OLD.weeks.concat(VH.weeks) : VH.weeks;
  function loadOld() {
    if (OLD || !VH.old) return Promise.resolve(OLD);
    if (oldP) return oldP;
    return oldP = new Promise((ok, fail) => {
      const sc = document.createElement("script"); sc.src = VH.old.file + "?v=" + encodeURIComponent(VH.built);
      sc.onload = () => { if (!window.SDVH_OLD) return fail(); OLD = window.SDVH_OLD; CACHE = {}; ok(OLD); };
      sc.onerror = () => { oldP = null; fail(); }; document.body.appendChild(sc);
    });
  }
  function decRec(r, off, end0, o) {   // fill o.{a,mc,ttm,eq} from record r starting at week offset `off`
    const A = VH.alph, sc = VH.scale;
    let i = off + r[0], cur = r[1]; o.a[i] = cur;
    const str = r[2];
    for (let k = 0; k < str.length; k++) {
      let d; const c = str[k];
      if (c === "(") { const e = str.indexOf(")", k); d = parseInt(str.slice(k + 1, e), 10); k = e; } else d = A.indexOf(c) - 31;
      cur += d; o.a[++i] = cur;
    }
    const end = i;
    const steps = (flat, out, f) => { for (let k = 0; k < flat.length; k += 2) { const from = off + flat[k], to = k + 2 < flat.length ? off + flat[k + 2] : end + 1, v = flat[k + 1];
      for (let j = from; j < to && j <= end; j++) out[j] = f(v, j); } };
    steps(r[3], o.mc, (x, j) => o.a[j] == null ? null : Math.exp((o.a[j] + x) / sc));
    steps(r[4], o.ttm, (v, j) => { if (v === false) { o.one[j] = 1; return null; } return v == null ? null : v / 100; });   // false = one-off gain excluded
    steps(r[5], o.eq, v => v == null ? null : v / 10);
    (r[6] || []).forEach(j => o.jw.push(off + j));
    if (r[4].some((v, k) => k % 2 && v != null)) o.hasPE = true;
    return end;
  }
  function dec(s) {
    if (CACHE[s] !== undefined) return CACHE[s];
    const r = VH.s[s], ro = OLD && OLD.s[s]; if (!r && !ro) return CACHE[s] = null;
    const wk = WK(), W = wk.length, n0 = OLD ? OLD.weeks.length : 0, sc = VH.scale;
    const o = { a: new Array(W).fill(null), mc: new Array(W).fill(null), ttm: new Array(W).fill(null), eq: new Array(W).fill(null), one: new Array(W).fill(0), jw: [], hasPE: false };
    let end = -1;
    if (ro) end = decRec(ro, 0, 0, o);
    if (r) end = decRec(r, n0, 0, o);
    const px = o.a.map(v => v == null ? null : Math.exp(v / sc));
    return CACHE[s] = { px, mc: o.mc, ttm: o.ttm, eq: o.eq, one: o.one, end, jumps: o.jw.map(j => wk[j]), hasPE: o.hasPE };
  }
  // ------------------------------------------------------------------ basket maths
  function compute() {
    const W = WK().length, mem = B.syms.map(s => [s, dec(s)]).filter(x => x[1]);
    const pe = { cap: [], eq: [] }, pb = { cap: [], eq: [] }, med = [], npe = [], npb = [];
    for (let i = 0; i < W; i++) {
      let sM = 0, sT = 0, sEP = 0, n = 0, sMb = 0, sB = 0, sBP = 0, nb = 0; const ps = [];
      for (const [, d] of mem) {
        const m = d.mc[i]; if (!m) continue;
        const t = d.ttm[i]; if (t != null) { sM += m; sT += t; sEP += t / m; n++; if (t > 0) ps.push(m / t); }
        const e = d.eq[i]; if (e != null && e > 0) { sMb += m; sB += e; sBP += e / m; nb++; }
      }
      npe.push(n); npb.push(nb);
      pe.cap.push(n && sT > 0 ? sM / sT : null); pe.eq.push(n && sEP > 0 ? n / sEP : null);
      pb.cap.push(nb && sB > 0 ? sMb / sB : null); pb.eq.push(nb && sBP > 0 ? nb / sBP : null);
      ps.sort((x, y) => x - y); med.push(ps.length ? qt(ps, .5) : null);
    }
    // a week counts only when >= 60% of today's usable members had numbers that week
    const L = W - 1, gate = (arr, cnt) => { const need = Math.max(1, Math.ceil(0.6 * cnt[L])); return arr.map((v, i) => cnt[i] >= need ? v : null); };
    for (const w of ["cap", "eq"]) { pe[w] = gate(pe[w], npe); pb[w] = gate(pb[w], npb); }
    const medG = gate(med, npe);
    // weekly price index (rebalanced every week), cap weights = last week's market cap
    const lv = { cap: new Array(W).fill(null), eq: new Array(W).fill(null) };
    for (const w of ["cap", "eq"]) {
      let level = null;
      for (let i = 1; i < W; i++) {
        let sw = 0, sr = 0;
        for (const [, d] of mem) {
          const p0 = d.px[i - 1], p1 = d.px[i]; if (!p0 || !p1) continue;
          const wt = w === "eq" ? 1 : d.mc[i - 1]; if (!wt) continue;
          sw += wt; sr += wt * Math.max(-0.4, Math.min(0.4, p1 / p0 - 1));
        }
        if (!sw) { if (level != null) lv[w][i] = level; continue; }
        if (level == null) { level = 100; lv[w][i - 1] = 100; }
        level *= 1 + sr / sw; lv[w][i] = level;
      }
    }
    return { mem, pe, pb, med: medG, npe, npb, lv, missing: B.syms.filter(s => !VH.s[s]) };
  }
  function stats(arr, yrs) {
    const wk = WK(), asof = wk[wk.length - 1];
    const cut = +yrs ? new Date(Date.parse(asof) - yrs * 365.25 * 864e5).toISOString().slice(0, 10) : "0";
    const vals = [], dates = [];
    arr.forEach((v, i) => { if (v != null && wk[i] >= cut) { vals.push(v); dates.push(wk[i]); } });
    const s = vals.slice().sort((a, b) => a - b), now = arr[arr.length - 1];
    let pct = null;
    if (vals.length >= 20 && now != null) { let lo = 0, eq = 0; for (const h of vals) { if (h < now) lo++; else if (h === now) eq++; } pct = Math.round((lo + eq / 2) / vals.length * 100); }
    return { now, med: qt(s, .5), p20: qt(s, .2), p80: qt(s, .8), pct, n: vals.length, vals, dates, from: dates[0] };
  }
  const firstDate = arr => { const i = arr.findIndex(v => v != null); return i < 0 ? null : WK()[i]; };

  // ------------------------------------------------------------------ presets
  function presets() {
    const par = {};
    for (const s of D.sectors) (par[s.parent] = par[s.parent] || []).push(...s.members);
    const g = [];
    g.push(["Sector groups (all their sub-sectors combined)", Object.keys(par).sort().map(p => ["p:" + p, p + " (" + par[p].length + ")", par[p]])]);
    g.push(["Custom sub-sectors", D.sectors.slice().sort((a, b) => a.name.localeCompare(b.name)).map(s => ["s:" + s.name, s.name + " (" + s.members.length + ")", s.members])]);
    if (VH.idx && VH.idx.length) g.push(["NSE indices (current constituents)", VH.idx.map(x => ["i:" + x.name, x.name + " (" + x.s.length + ")", x.s])]);
    return g;
  }
  let PRE = null;
  const presetById = id => { for (const [, items] of PRE) for (const it of items) if (it[0] === id) return it; return null; };

  // ------------------------------------------------------------------ markup
  function shell() {
    const el = $("#val-bx"); if (el.dataset.ready) return;
    el.dataset.ready = "1";
    el.innerHTML = `
    <details class="how"><summary>How to read this</summary>
      <p>Pick any NSE stocks (or start from a sector group, a custom sub-sector or an NSE index list, then add or remove stocks) and see how the basket is valued today against <b>its own weekly history</b>. Market cap comes from NSE's daily market-cap files (Feb 2024 onwards; earlier weeks use shares = profit ÷ basic EPS from the company's own filings × NSE close). Profit = trailing 12 months (latest four quarters filed by that week, profit attributable to owners, NSE XBRL results). Book value = equity in the latest half-yearly balance sheet filed by that week.</p>
      <p><b>Market-cap weighted</b> (NSE's method): P/E = total market cap ÷ total TTM profit; P/B = total market cap ÷ total equity. Big companies dominate. Loss-makers stay in: their losses cut total profit and push the P/E up, as in NSE's own index P/E. If total profit is zero or negative the P/E is "n/m" (not meaningful).
      <b>Equal weighted</b>: every stock counts the same. P/E = 1 ÷ average earnings yield (E/P), a harmonic mean, so a loss-maker adds a negative yield instead of breaking the average, and one stock with a tiny profit (P/E 900) cannot dominate. P/B works the same way with B/P. <b>Median P/E</b> = the middle profitable stock (loss-makers left out), for reference.</p>
      <p>Left out of the ratios for a week: stocks with a zero or missing quarter among the last four, fewer than four quarters, or no results. A week counts in the history only when at least 60% of today's usable members had numbers that week. Percentile = share of weeks in the chosen window when the ratio was lower than today; 20+ weekly readings needed. Today's members are used for every past week (survivorship), so treat it as a rough guide. Educational only, not investment advice.</p></details>
    <div class="box" style="margin-top:10px">
      <div class="bx-row"><span class="lbl">Start from</span><select id="bx-preset" aria-label="Start from a preset"></select>
        <span class="lbl">Saved</span><select id="bx-saved" aria-label="My saved baskets"></select></div>
      <div class="bx-row"><div class="bx-srch"><input type="search" id="bx-q" placeholder="Add a stock: name or symbol…" autocomplete="off" aria-label="Search NSE stocks to add"><div id="bx-sugg" class="bx-sugg" role="listbox"></div></div></div>
      <div class="bx-row"><input id="bx-name" placeholder="Basket name" maxlength="40" aria-label="Basket name"><button id="bx-save">Save</button><button id="bx-del">Delete</button><button id="bx-share">Share link</button><button id="bx-clear">Clear</button></div>
      <div class="note" id="bx-count"></div>
      <div id="bx-chips" class="bx-chips"></div>
      <div class="note" id="bx-msg" style="margin-top:6px;min-height:1em"></div>
    </div>
    <div class="bar" style="margin-top:12px">
      <div class="grp"><span class="lbl">Weighting</span><button data-bxw="cap">Market cap</button><button data-bxw="eq">Equal</button></div>
      <div class="grp"><span class="lbl">Ratio</span><button data-bxm="pe">P/E</button><button data-bxm="pb">P/B</button></div>
      <div class="grp" id="bx-hist"></div>
    </div>
    <div class="note" id="bx-histnote" style="margin:-4px 0 6px"></div>
    <div class="bx-kpis" id="bx-kpis"></div>
    <div class="note" style="margin:-4px 0 10px"><b>Loss-makers:</b> cap-weighted and equal-weighted P/E net their losses in (negative profit / negative E/P); the median P/E and each stock's own P/E use profitable stocks only. A TTM with one quarter over 10× the other three (e.g. a demerger gain) is left out that week (⚠ one-off).</div>
    <div class="box"><h4 class="verdict" id="bxc-verdict"></h4><div class="sub" id="bxc-sub"></div>
      <div id="bxc-chart" style="height:300px;position:relative"></div>
      <div class="note" style="margin-top:6px">Mint = basket ratio · dashed white = its median · dashed amber = 20th and 80th percentile of the chosen window · blue = NSE's official Nifty 500 ratio. Long-press the chart to read any week.</div></div>
    <div class="box" style="margin-top:14px"><h4 class="verdict" id="bxp-verdict"></h4><div class="sub" id="bxp-sub"></div>
      <div id="bxp-chart" style="height:260px;position:relative"></div>
      <div class="note" style="margin-top:6px">Basket price index (split/bonus-adjusted weekly closes, same weighting as above, rebalanced weekly) vs the Nifty 500 index, both rebased to 100 at the start of the window. Price only, no dividends.</div></div>
    <div class="box" style="margin-top:14px"><h4 class="verdict" id="bxt-verdict"></h4><div class="sub" id="bxt-sub"></div>
      <div id="bxt-table"></div></div>`;
    // controls
    el.querySelectorAll("[data-bxw]").forEach(b => b.onclick = () => { hp("select"); B.w = b.dataset.bxw; saveB(); draw(); });
    el.querySelectorAll("[data-bxm]").forEach(b => b.onclick = () => { hp("select"); B.m = b.dataset.bxm; saveB(); draw(); });
    const sel = $("#bx-preset");
    sel.innerHTML = '<option value="">Choose a preset…</option>' + PRE.map(([g, items]) => `<optgroup label="${E(g)}">${items.map(it => `<option value="${E(it[0])}">${E(it[1])}</option>`).join("")}</optgroup>`).join("");
    sel.onchange = () => { const it = presetById(sel.value); if (!it) return; hp("select");
      B.syms = [...new Set(it[2])].slice(0, MAXN); B.name = it[1].replace(/ \(\d+\)$/, ""); saveB(); sel.value = ""; edited(); };
    $("#bx-saved").onchange = () => { const nm = $("#bx-saved").value, sv = savedAll()[nm]; if (!sv) return; hp("select");
      B.syms = sv.syms.slice(); B.w = sv.w || B.w; B.name = nm; saveB(); edited(); };
    $("#bx-name").oninput = () => { B.name = $("#bx-name").value.trim(); saveB(); };
    $("#bx-save").onclick = () => { const nm = ($("#bx-name").value || "").trim() || "My basket"; if (!B.syms.length) return msg("Add some stocks first.");
      const all = savedAll(); all[nm] = { syms: B.syms.slice(), w: B.w }; H(0, () => SS("bx_saved", all)); B.name = nm; saveB(); hp("success"); fillSaved(); msg(`Saved "${E(nm)}" in this browser (${B.syms.length} stocks).`); };
    $("#bx-del").onclick = () => { const nm = $("#bx-saved").value || B.name, all = savedAll(); if (!all[nm]) return msg("Pick a saved basket to delete.");
      delete all[nm]; H(0, () => SS("bx_saved", all)); hp("warn"); fillSaved(); msg(`Deleted "${E(nm)}" from this browser.`); };
    $("#bx-clear").onclick = () => { hp("tap"); B.syms = []; B.name = ""; saveB(); edited(); };
    $("#bx-share").onclick = () => {
      const url = location.origin + location.pathname + shareHash();
      H(0, () => history.replaceState(null, "", shareHash()));
      const done = () => { hp("success"); msg(`Link copied: anyone opening it sees this basket (${B.syms.length} stocks).`); };
      try { if (PKok() && PK.copy) { PK.copy(url); done(); } else navigator.clipboard.writeText(url).then(done, () => msg("Copy this link: " + E(url))); } catch (e) { msg("Copy this link: " + E(url)); }
    };
    // search
    const q = $("#bx-q"), sg = $("#bx-sugg"); let hits = [], hi = 0;
    const idx = Object.keys(VH.s).map(s => [s, nameOf(s), s.toLowerCase(), nameOf(s).toLowerCase()]);
    const showS = () => { sg.innerHTML = hits.map((h, k) => `<div role="option" data-s="${E(h[0])}" class="${k === hi ? "on" : ""}"><span><b>${E(h[1])}</b> <small>${E(h[0])}</small></span><small>${B.syms.includes(h[0]) ? "added" : capTxt(h[0])}</small></div>`).join("") || '<div style="cursor:default"><small>No NSE stock with price data matches</small></div>';
      sg.style.display = q.value.trim() ? "block" : "none";
      sg.querySelectorAll("[data-s]").forEach(d => d.onmousedown = ev => { ev.preventDefault(); add(d.dataset.s); }); };
    q.oninput = () => { const t = q.value.trim().toLowerCase(); hi = 0;
      if (!t) { hits = []; sg.style.display = "none"; return; }
      const a = [], b = [], c = [];
      for (const r of idx) { if (r[2] === t) a.push(r); else if (r[2].startsWith(t) || r[3].startsWith(t)) b.push(r); else if (r[3].includes(t) || r[2].includes(t)) c.push(r); }
      const mc = s => -((D.stocks[s] && D.stocks[s].mc) || 0); b.sort((x, y) => mc(x[0]) - mc(y[0])); c.sort((x, y) => mc(x[0]) - mc(y[0]));
      hits = a.concat(b, c).slice(0, 8); showS(); };
    q.onkeydown = ev => { if (ev.key === "ArrowDown") { hi = Math.min(hits.length - 1, hi + 1); showS(); ev.preventDefault(); }
      else if (ev.key === "ArrowUp") { hi = Math.max(0, hi - 1); showS(); ev.preventDefault(); }
      else if (ev.key === "Enter" && hits[hi]) { add(hits[hi][0]); ev.preventDefault(); } else if (ev.key === "Escape") { sg.style.display = "none"; } };
    q.onblur = () => setTimeout(() => sg.style.display = "none", 150);
    function add(s) { if (!B.syms.includes(s)) { if (B.syms.length >= MAXN) return msg(`A basket can hold up to ${MAXN} stocks.`); B.syms.push(s); hp("select"); saveB(); edited(); msg(`Added ${E(nameOf(s))}.`); }
      q.value = ""; hits = []; sg.style.display = "none"; q.focus(); }
    $("#bx-chips").onclick = ev => { const b = ev.target.closest("button[data-rm]"); if (!b) return; hp("tap"); B.syms = B.syms.filter(s => s !== b.dataset.rm); saveB(); edited(); };
  }
  const capTxt = s => { const i = H(null, () => PKok() && PK.capInfo ? PK.capInfo(s) : null); const m = i ? i.mcap : (D.stocks[s] || {}).mc; return m ? cr(m) : ""; };
  const msg = h => { const m = $("#bx-msg"); if (m) m.innerHTML = h; };
  const shareHash = () => "#bx=" + B.syms.map(encodeURIComponent).join(",") + "|w=" + B.w + "|n=" + encodeURIComponent(B.name || "");
  function fillSaved() {
    const all = savedAll(), ks = Object.keys(all).sort();
    $("#bx-saved").innerHTML = `<option value="">${ks.length ? "My baskets (" + ks.length + ")…" : "No saved baskets yet"}</option>` + ks.map(k => `<option value="${E(k)}"${k === B.name ? " selected" : ""}>${E(k)} (${all[k].syms.length})</option>`).join("");
  }
  function chips() {
    $("#bx-name").value = B.name || "";
    const nd = B.syms.filter(s => !VH.s[s]).length;
    $("#bx-count").innerHTML = B.syms.length ? `<b>${B.syms.length}</b> stock${B.syms.length > 1 ? "s" : ""} in the basket${nd ? ` · ${nd} without NSE price/results data (greyed, left out)` : ""} · tap × to remove` : "Empty basket: pick a preset above or search for a stock.";
    const ord_ = B.syms.slice().sort((a, b) => ((D.stocks[b] || {}).mc || 0) - ((D.stocks[a] || {}).mc || 0));
    $("#bx-chips").innerHTML = ord_.map(s => `<span class="${VH.s[s] ? "" : "nd"}" title="${E(nameOf(s))}${VH.s[s] ? "" : " · no data"}">${E(s)}<button data-rm="${E(s)}" aria-label="Remove ${E(s)}">×</button></span>`).join("");
  }
  function edited() { fillSaved(); chips(); draw(); }

  // ------------------------------------------------------------------ charts
  const charts = {};
  function lineChart(id, height, lines, fmt) {
    const el = $("#" + id);
    if (charts[id]) { try { charts[id].remove(); } catch (e) {} charts[id] = null; }
    if (!(PKok() && PK.chart && PK.lineSeries)) { el.innerHTML = '<div class="empty">Chart library unavailable.</div>'; return; }
    el.innerHTML = "";
    PK.chart(el, { height }).then(ch => {
      charts[id] = ch;
      const L = [];
      for (const l of lines) { if (!l.data.length) continue;
        const s = PK.lineSeries(ch, l.data, { color: l.color, width: l.width || 2, area: !!l.area, dashed: !!l.dashed, title: l.title, lastValue: l.lastValue !== false });
        L.push({ series: s, label: l.title, color: l.lc || l.color }); }
      if (PK.legend) PK.legend(el, ch, L, v => v == null ? "–" : fmt(v));
      ch.timeScale().fitContent();
    }).catch(() => { el.innerHTML = '<div class="empty">Chart could not load (check your connection).</div>'; });
  }
  function n500() {
    const it = typeof SDV !== "undefined" && SDV && SDV.idx ? SDV.idx.items.find(x => x.name === "NIFTY 500") : null;
    return it && it.d ? it : null;
  }

  // ------------------------------------------------------------------ main render
  let lastC = null;
  function draw() {
    const C = lastC = compute(), m = B.m, w = B.w;
    $("#val-bx").querySelectorAll("[data-bxw]").forEach(b => b.classList.toggle("on", b.dataset.bxw === w));
    $("#val-bx").querySelectorAll("[data-bxm]").forEach(b => b.classList.toggle("on", b.dataset.bxm === m));
    const series = C[m][w], from = firstDate(series), asof = VH.asof;
    const pxFrom = firstDate(C.lv[w]), pbFrom = firstDate(C.pb[w]), peFrom = firstDate(C.pe[w]);
    // older years sit in valhist_old.js: offered when a basket member has data there, loaded when a long window is picked
    const oldPending = VH.old && !OLD && B.syms.some(s => VH.old.syms.includes(s));
    const ytrs = d => d ? (Date.parse(asof) - Date.parse(d)) / (365.25 * 864e5) : 0;
    const span = oldPending && VH.pe_from && VH.pe_from < VH.weeks[0] ? Math.max(ytrs(from), ytrs(VH.pe_from)) : ytrs(from);   // ratios may reach into the old shard only if results do
    const okW = h => h === "0" || span + 21 / 365.25 >= +h;
    if (!WINS.some(x => x[0] === B.h) || !okW(B.h)) B.h = "0";
    const needOld = oldPending && (B.h === "0" || +B.h > ytrs(VH.weeks[0]));
    $("#bx-hist").innerHTML = '<span class="lbl">History</span>' + WINS.map(([h, l]) => `<button data-win="${h}"${h === B.h ? ' class="on"' : ""}${okW(h) ? "" : ` disabled title="${RM[m]} history starts ${E(mon(from))}"`}>${l}</button>`).join("");
    $("#bx-hist").querySelectorAll("button").forEach(b => b.onclick = () => { if (b.disabled) return; hp("select"); B.h = b.dataset.win; saveB(); draw(); });
    if (needOld) { $("#bx-histnote").innerHTML = "Loading older years…"; loadOld().then(draw, () => { VH.old = null; draw(); }); return; }
    const greyed = WINS.filter(([h]) => !okW(h)).map(x => x[1]);
    $("#bx-histnote").innerHTML = from || pxFrom ? `Price index from <b>${E(mon(pxFrom))}</b> · P/E from <b>${E(mon(peFrom))}</b> · P/B from <b>${E(mon(pbFrom))}</b> (weekly; P/E and P/B need four filed quarters, so they start later than prices)${greyed.length ? ` · ${greyed.join(", ")} greyed out: not enough ${RM[m]} history yet — older results are being back-filled and the history lengthens automatically` : ""}.` : "";
    const S = stats(series, B.h), Sb = stats(C.pb[w], B.h), Se = stats(C.pe[w], B.h);
    const L = WK().length - 1, peNow = C.pe[w][L], pbNow = C.pb[w][L], medNow = C.med[L];
    const wl = (WINS.find(x => x[0] === B.h) || [])[1], wtxt = B.h === "0" ? "full history" : wl + " history";
    const wName = w === "cap" ? "market-cap weighted" : "equal weighted";
    const nm = B.name || "Your basket";
    // KPIs
    const loss = C.mem.length && C.npe[L] && peNow == null;
    const vd = S.pct == null ? ["", ""] : S.pct <= 20 ? ["cheap end", "up"] : S.pct >= 80 ? ["expensive end", "dn"] : ["mid-range", ""];
    const kp = [
      ["P/E · " + (w === "cap" ? "cap wt" : "equal wt"), loss ? "n/m" : x1(peNow), `${C.npe[L]} of ${C.mem.length} with usable profit`],
      ["P/B · " + (w === "cap" ? "cap wt" : "equal wt"), x2(pbNow), `${C.npb[L]} with book value`],
      ["Earnings yield", peNow ? pc(100 / peNow, 2) : "–", "1 ÷ P/E"],
      [RM[m] + " percentile", S.pct == null ? "–" : ord(S.pct), S.n ? `of ${S.n} weeks · ${wl}` : "no history"],
      [RM[m] + " median (" + wl + ")", fx(S.med, m), `Median stock P/E ${x1(medNow)}`]];
    $("#bx-kpis").innerHTML = kp.map((k, i) => `<div class="pk" style="animation-delay:${i * 45}ms"><div class="l">${E(k[0])}</div><div class="v">${k[1]}</div><div class="s">${E(k[2])}</div></div>`).join("");
    // ratio chart
    const now = series[L];
    $("#bxc-verdict").innerHTML = !C.mem.length ? "Add stocks to build an index" : now == null ? `${E(nm)}: ${RM[m]} not available${m === "pe" && loss ? " (total profit is negative, so P/E is not meaningful)" : ""}` :
      S.pct == null ? `${E(nm)} ${RM[m]} ${fx(now, m)} (${wName}) · history since ${E(mon(from))} is too short for a percentile (20+ weeks needed)` :
      `${E(nm)} ${RM[m]} ${fx(now, m)} (${wName}) is at the <b>${ord(S.pct)} percentile</b> of its ${wtxt} — <span class="${vd[1]}">${vd[0]}</span>`;
    $("#bxc-sub").textContent = S.n ? `Median ${fx(S.med, m)} · 20th ${fx(S.p20, m)} · 80th ${fx(S.p80, m)} · ${S.n} weekly readings since ${mon(S.from)} · ${w === "cap" ? "Σ market cap ÷ Σ " + (m === "pe" ? "TTM profit" : "equity") : "1 ÷ average " + (m === "pe" ? "E/P" : "B/P")}` : "";
    if (S.n) {
      const d = S.dates.map((t, i) => ({ time: t, value: S.vals[i] })), f = v => v == null ? [] : [{ time: S.dates[0], value: v }, { time: S.dates[S.dates.length - 1], value: v }];
      const N5 = n500(), ex = [];
      if (N5) N5.d.forEach((t, i) => { const v = N5[m][i]; if (v != null && t >= S.dates[0]) ex.push({ time: t, value: v }); });
      lineChart("bxc-chart", 300, [
        { data: d, color: "#2FE3B5", area: true, title: RM[m] },
        { data: f(S.med), color: "rgba(238,245,242,.75)", lc: "#EEF5F2", width: 1, dashed: true, title: "Median", lastValue: false },
        { data: f(S.p20), color: "#E0A64A", width: 1, dashed: true, title: "20th", lastValue: false },
        { data: f(S.p80), color: "#E0A64A", width: 1, dashed: true, title: "80th", lastValue: false },
        { data: ex, color: "#5AA9F0", width: 1.5, title: "Nifty 500 (NSE)", lastValue: false }], v => m === "pb" ? v.toFixed(2) : v.toFixed(1));
    } else { if (charts["bxc-chart"]) { try { charts["bxc-chart"].remove(); } catch (e) {} charts["bxc-chart"] = null; } $("#bxc-chart").innerHTML = `<div class="empty">${C.mem.length ? "No " + RM[m] + " history for this basket yet." : "Pick a preset or add stocks."}</div>`; }
    drawPrice(C, w, nm);
    drawTable(C, w, nm);
    const src = $("#val-src");
    if (src) src.innerHTML = `Source: NSE daily market-cap files and bhavcopy closes, NSE XBRL quarterly results (Earnings Centre, ${E(VH.res_asof || "")}), NSE index constituent lists (nsearchives), NSE Indices official Nifty 500 P/E and P/B · weekly, as of ${E(VH.asof)} · built ${E(VH.built)}`;
  }
  function drawPrice(C, w, nm) {
    const wk = WK(), asof = wk[wk.length - 1], lv = C.lv[w];
    const cut = +B.h ? new Date(Date.parse(asof) - B.h * 365.25 * 864e5).toISOString().slice(0, 10) : "0";
    const bm = {}; if (D.bench && D.bench.v) D.dates.forEach((d, i) => { if (D.bench.v[i] != null) bm[d] = D.bench.v[i]; });
    let i0 = wk.findIndex((d, i) => d >= cut && lv[i] != null);
    if (i0 < 0) { $("#bxp-verdict").textContent = "No price history for this basket"; $("#bxp-sub").textContent = ""; $("#bxp-chart").innerHTML = ""; return; }
    const b0i = wk.findIndex((d, i) => i >= i0 && bm[d] != null);
    const a = [], b = [];
    for (let i = i0; i < wk.length; i++) { if (lv[i] != null) a.push({ time: wk[i], value: lv[i] / lv[i0] * 100 }); }
    if (b0i >= 0) { const base = bm[wk[b0i]], k = lv[b0i] != null ? lv[b0i] / lv[i0] * 100 : 100; for (let i = b0i; i < wk.length; i++) if (bm[wk[i]] != null) b.push({ time: wk[i], value: bm[wk[i]] / base * k }); }
    const ra = a.length ? a[a.length - 1].value - 100 : null, rb = b.length ? b[b.length - 1].value / b[0].value * (b[0].value) - 100 : null;
    const rbb = b.length ? (b[b.length - 1].value / b[0].value - 1) * 100 : null, raa = a.length && b.length ? (a[a.length - 1].value / (a.find(p => p.time === b[0].time) || a[0]).value - 1) * 100 : ra;
    const diff = raa != null && rbb != null ? raa - rbb : null;
    $("#bxp-verdict").innerHTML = ra == null ? "" : `${E(nm)} (${w === "cap" ? "cap" : "equal"} weighted) ${raa >= 0 ? "rose" : "fell"} <b>${Math.abs(raa).toFixed(1)}%</b> since ${E(mon(b.length ? b[0].time : a[0].time))}${diff != null ? ` — <span class="${diff >= 0 ? "up" : "dn"}">${diff >= 0 ? "ahead of" : "behind"} the Nifty 500 by ${Math.abs(diff).toFixed(1)} points</span>` : ""}`;
    $("#bxp-sub").textContent = (b.length ? `Nifty 500 ${rbb >= 0 ? "+" : ""}${rbb.toFixed(1)}% over the same weeks (Nifty 500 series here starts ${mon(b[0].time)})` : "Nifty 500 data unavailable for this window") + ` · basket price index from ${mon(a[0].time)} · weekly closes`;
    void rb;
    lineChart("bxp-chart", 260, [{ data: a, color: "#2FE3B5", area: true, title: "Basket" }, { data: b, color: "#5AA9F0", width: 1.5, title: "Nifty 500" }], v => v.toFixed(1));
  }
  function drawTable(C, w, nm) {
    const L = WK().length - 1;
    const live = C.mem.filter(([, d]) => d.mc[L]);
    const sM = live.reduce((a, [, d]) => a + d.mc[L], 0);
    const sT = live.reduce((a, [, d]) => a + (d.ttm[L] != null ? d.ttm[L] : 0), 0);
    const sEP = live.reduce((a, [, d]) => a + (d.ttm[L] != null ? d.ttm[L] / d.mc[L] : 0), 0);
    const nEq = live.length;
    const rows = C.mem.map(([s, d]) => {
      const m = d.mc[L], t = d.ttm[L], e = d.eq[L];
      const why = !m ? "no recent market cap" : t == null ? (d.one[L] ? "⚠ one-off gain excluded" : d.hasPE ? "zero/missing quarter" : "no 4-quarter results") : t <= 0 ? "loss-making" : "";
      return { s, n: nameOf(s), pe: m && t > 0 ? m / t : null, pb: m && e > 0 ? m / e : null, mc: m, ttm: t,
        wt: !m ? null : w === "cap" ? m / sM * 100 : 100 / nEq,
        ct: !m || t == null ? null : w === "cap" ? (sT ? t / sT * 100 : null) : (sEP ? (t / m) / sEP * 100 : null),
        why, jump: d.jumps.length ? d.jumps[d.jumps.length - 1] : null };
    });
    const top = rows.filter(r => r.ct != null).sort((a, b) => b.ct - a.ct)[0];
    const big = rows.filter(r => r.wt != null).sort((a, b) => b.wt - a.wt)[0];
    $("#bxt-verdict").innerHTML = !rows.length ? "No stocks yet" : `${big ? `<b>${E(big.n)}</b> is the biggest weight (${pc(big.wt)})` : ""}${top ? ` · <b>${E(top.n)}</b> contributes most of the earnings (${pc(top.ct)})` : ""}`;
    const nl = rows.filter(r => r.why === "loss-making").length, nx = rows.filter(r => r.why && r.why !== "loss-making").length;
    $("#bxt-sub").innerHTML = `${rows.length} stocks with data${nl ? ` · ${nl} loss-making (kept in the ratios as negative profit)` : ""}${nx ? ` · ${nx} left out of the P/E (see Status)` : ""} · contribution = share of the basket's ${w === "cap" ? "total TTM profit" : "summed earnings yield"}${H(false, () => capActive()) ? ` · list filtered to ${E(PK.capSummary ? PK.capSummary() : "cap filter")} — basket figures use all members` : " · basket figures use all members, the market-cap filter only narrows this list"}`;
    const el = $("#bxt-table");
    if (el._t && el._t.destroy) { try { el._t.destroy(); } catch (e) {} el._t = null; }
    const cols = [
      { key: "s", label: "Stock", align: "l", fmt: (v, r) => `<a href="../stock/#${encodeURIComponent(v)}" style="color:inherit"><b>${E(r.n)}</b></a> <span class="note">${E(v)}</span> ${H("", () => badges(v))}${r.jump ? ` <span title="Share count changed sharply around ${E(r.jump)} (split, bonus, merger or a filing quirk): check the history around that date" style="color:#E0A64A">⚠</span>` : ""}` },
      { key: "pe", label: "P/E", num: true, fmt: (v, r) => v == null ? (r.why === "loss-making" ? '<span class="dn">loss</span>' : "–") : x1(v) },
      { key: "pb", label: "P/B", num: true, fmt: v => x2(v) },
      { key: "mc", label: "Market cap", num: true, fmt: v => cr(v) },
      { key: "wt", label: "Weight", num: true, fmt: v => pc(v) },
      { key: "ct", label: "Contribution", num: true, fmt: v => v == null ? "–" : `<span class="${v < 0 ? "dn" : ""}">${pc(v)}</span>`, title: "Share of the basket's earnings" },
      { key: "ttm", label: "TTM profit", num: true, fmt: v => v == null ? "–" : `<span class="${v < 0 ? "dn" : ""}">${cr(v)}</span>` },
      { key: "why", label: "Status", align: "l", fmt: v => v ? `<span class="note">${E(v)}</span>` : "" }];
    if (PKok() && PK.table) { el.innerHTML = ""; el._t = PK.table(el, { columns: cols, rows, sortKey: "wt", sortDir: "desc", search: rows.length > 12, placeholder: "Stock…", csvName: "basket_" + (nm || "index").replace(/\W+/g, "_").toLowerCase(), tvExport: true, symbolKey: "s", capKey: "s", countLabel: "stocks", pageSize: 100 }); }
    else el.innerHTML = `<div class="tablewrap"><table><thead><tr>${cols.map(c => `<th>${c.label}</th>`).join("")}</tr></thead><tbody>${rows.filter(r => H(true, () => capOK(r.s))).map(r => `<tr>${cols.map(c => `<td>${c.fmt(r[c.key], r)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }

  // ------------------------------------------------------------------ entry
  function render() {
    const el = $("#val-bx"); el.style.display = "";
    if (!VH) {
      if (!el.dataset.ready) el.innerHTML = '<div class="skel" style="height:120px"></div><div class="skel" style="height:300px;margin-top:12px"></div>';
      loadVH().then(render, () => { el.innerHTML = '<div class="empty">Could not load the basket history (valhist.js). Check your connection and reload.</div>'; });
      return;
    }
    if (!PRE) PRE = presets();
    if (!B.syms.length && !B.init) { const it = presetById("p:Textiles & Apparel") || (PRE[0] && PRE[0][1][0]); if (it) { B.syms = it[2].slice(); B.name = it[1].replace(/ \(\d+\)$/, ""); } B.init = 1; saveB(); }
    shell(); fillSaved(); chips(); draw();
  }
  // shared link: #bx=SYM1,SYM2|w=cap|n=Name
  function fromHash() {
    const h = location.hash; if (!h.startsWith("#bx=")) return false;
    try {
      const parts = h.slice(4).split("|"), syms = parts[0].split(",").map(decodeURIComponent).filter(Boolean).slice(0, MAXN);
      for (const p of parts.slice(1)) { if (p.startsWith("w=")) B.w = p.slice(2) === "eq" ? "eq" : "cap"; if (p.startsWith("n=")) B.name = decodeURIComponent(p.slice(2)); }
      if (syms.length) { B.syms = [...new Set(syms)]; B.init = 1; saveB(); }
    } catch (e) { return false; }
    return true;
  }
  window.IDXB = { render, compute: () => lastC, state: B, dec: s => VH ? dec(s) : null, load: loadVH };
  document.addEventListener("pk:cap", () => { if (VH && lastC && $("#val-bx").style.display !== "none") drawTable(lastC, B.w, B.name || "Your basket"); });
  const want = fromHash() || H(null, () => (LS("val") || {}).v) === "bx";
  if (want && typeof vst !== "undefined") {
    vst.v = "bx"; H(0, () => vSave());
    const tb = document.querySelector('[data-tab="valuation"]');
    if (location.hash.startsWith("#bx=") && tb && !tb.classList.contains("on")) tb.click();
    else if (tb && tb.classList.contains("on") && typeof renderValuation === "function" && typeof SDV !== "undefined" && SDV) renderValuation();
  }
})();
