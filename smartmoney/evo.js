/* Smart Money · Portfolio evolution: one scheme, month vs previous month, every holding with its move.
   Data: data.js (schemes, stocks), f/<n>.js (SM_F per-scheme qty on latest share basis + % NAV by month),
   cash.js (SM_CASH). Shares are adjusted with NSE split/bonus factors, so a split never reads as a buy. */
(function () {
  "use strict";
  var sel = null, sq = "";
  function pc(v, d) { return v == null || !isFinite(v) ? "–" : v.toFixed(d == null ? 2 : d) + "%"; }
  function crs(v) { return v == null || !isFinite(v) ? "–" : "₹" + cr(v); }
  function need(src, test) { if (test()) return Promise.resolve(); return loadScript(src).catch(function () { }); }
  function ids() {
    var amc = st.amc === "" ? -1 : +st.amc, out = [];
    D.schemes.forEach(function (s, i) { if ((amc < 0 || s[0] === amc) && st.cats.has(s[2]) && (s[3][st.mi] != null || s[3][st.mi - 1] != null)) out.push(i); });
    return out.sort(function (a, z) { return (D.schemes[z][3][st.mi] || 0) - (D.schemes[a][3][st.mi] || 0); });
  }
  function cashP(i, k) {
    var r = window.SM_CASH && SM_CASH.sc[i] && SM_CASH.sc[i][k]; if (!r || !r[0]) return null;
    var c = 0, any = false; for (var j = 1; j < 6; j++) if (r[j] != null) { c += r[j]; if (j < 5) any = true; }
    return any ? c / r[0] * 100 : null;
  }
  function metrics(H, k, na) {
    var V = window.SM_VAL && SM_VAL.s, w = 0, ey = 0, wE = 0, by = 0, wB = 0, g1 = 0, g0 = 0, cap = [0, 0, 0, 0], ps = [];
    H.forEach(function (h) {
      var p = h[2][k] || 0, q = h[1][k] || 0; if (p <= 0 || q <= 0) return; w += p; ps.push(p);
      var r = V && V[h[0]] && V[h[0]][k]; if (!r) { cap[3] += p; return; }
      cap[r[4]] += p;
      if (r[1] != null) { ey += p * r[1] / r[0]; wE += p; if (r[2] != null) { g1 += p * r[1] / r[0]; g0 += p * r[2] / r[0]; } }
      if (r[3] != null) { by += p * r[3] / r[0]; wB += p; }
    });
    if (!w) return null;
    ps.sort(function (a, z) { return z - a; });
    var t10 = ps.slice(0, 10).reduce(function (t, x) { return t + x; }, 0);
    return { n: ps.length, eq: w, pe: ey > 0 ? wE / ey : null, peC: wE / w * 100, pb: by > 0 ? wB / by : null, pbC: wB / w * 100,
      roe: ey > 0 && by > 0 ? (ey / wE) / (by / wB) * 100 : null, gr: g0 > 0 ? (g1 / g0 - 1) * 100 : null,
      L: cap[0] / w * 100, Mi: cap[1] / w * 100, S: cap[2] / w * 100, U: cap[3] / w * 100, t10: t10 / w * 100, na: na };
  }
  function metricBox(m0, m1, turn) {
    var f = function (v, d, suf) { return v == null || !isFinite(v) ? "–" : v.toFixed(d) + (suf || ""); };
    var R = [["Stocks with % NAV", "n", 0, ""], ["Listed equity % NAV", "eq", 1, "%"], ["P/E (trailing)", "pe", 1, "×"], ["P/B", "pb", 1, "×"], ["ROE (earnings ÷ book)", "roe", 1, "%"],
      ["Earnings growth, TTM YoY", "gr", 1, "%"], ["Large cap % of equity", "L", 1, "%"], ["Mid cap %", "Mi", 1, "%"], ["Small cap %", "S", 1, "%"], ["Top 10 % of equity", "t10", 1, "%"]];
    var body = R.map(function (r) {
      var a = m0 && m0[r[1]], b = m1 && m1[r[1]], d = a != null && b != null ? b - a : null;
      return '<tr><td class="l">' + r[0] + "</td><td>" + f(a, r[2], r[3]) + "</td><td><b>" + f(b, r[2], r[3]) + '</b></td><td class="' + (d > 0 ? "up" : d < 0 ? "dn" : "") + '">' + (d == null || Math.abs(d) < 0.05 ? "–" : (d > 0 ? "+" : "") + d.toFixed(r[2] ? 1 : 0)) + "</td></tr>";
    }).join("") + (turn ? '<tr><td class="l">Est. bought / sold this month</td><td colspan="3"><b class="up">₹' + cr(turn.b) + '</b> / <b class="dn">₹' + cr(turn.s) + '</b></td></tr><tr><td class="l">Turnover <small class="note">(lower of the two ÷ NAV)</small></td><td></td><td><b>' + f(turn.t, 1, "%") + "</b></td><td></td></tr>" : "");
    var cov = m1 ? "P/E covers " + f(m1.peC, 0, "%") + " and P/B " + f(m1.pbC, 0, "%") + " of the equity book" + (m1.U > 1 ? "; " + f(m1.U, 1, "%") + " is in stocks with no NSE market cap (unlisted, SME or foreign)" : "") + "." : "";
    return '<h4 style="margin:4px 0">Portfolio metrics <small>weighted by % NAV</small></h4><table style="font-size:12.5px"><thead><tr><th class="l"></th><th>' + ml(M[st.mi - 1]) + "</th><th>" + ml(M[st.mi]) + "</th><th>Δ</th></tr></thead><tbody>" + body + "</tbody></table>" +
      '<div class="note" style="margin-top:4px">' + cov + " P/E = total weight ÷ weighted earnings yield (losses count), market cap from NSE month-end, profit = last 4 filed quarters (NSE XBRL). Cap class by market-cap rank (1–100 large, 101–250 mid), as AMFI does. Not a recommendation.</div>";
  }
  function allocBar(lbl, eq, cash) {
    var oth = eq == null ? null : Math.max(0, 100 - eq - (cash || 0));
    var seg = function (v, col, t) { return v > 0.05 ? '<div title="' + t + " " + pc(v, 1) + '" style="width:' + v + "%;background:" + col + ';height:100%;display:flex;align-items:center;justify-content:center;font-size:10.5px;color:#06120e;font-weight:600;overflow:hidden;white-space:nowrap">' + (v > 6 ? pc(v, 1) : "") + "</div>" : ""; };
    return '<div style="display:flex;align-items:center;gap:8px;margin:4px 0"><span class="note" style="width:44px">' + lbl + '</span><div style="flex:1;display:flex;height:18px;border-radius:6px;overflow:hidden;background:var(--line)">' +
      (eq == null ? "" : seg(eq, "#2FE3B5", "Listed equity") + seg(cash, "#5AA9F0", "Cash & equivalents") + seg(oth, "#8A9690", "Other (debt, foreign, REITs, units, derivatives, net current assets)")) + "</div></div>";
  }
  function render() {
    var el = $("#t-evo"), L = ids();
    if (!L.length && (sel == null || sel < 0)) { el.innerHTML = '<div class="box"><div class="empty">No scheme in this filter.</div></div>'; return; }
    if (sel == null || sel < 0 || !D.schemes[sel]) sel = L[0]; else if (L.indexOf(sel) < 0) L.unshift(sel);   // a fund opened from elsewhere is shown even if the filter excludes it
    var i = sel, s = D.schemes[i], cur = st.mi, prv = st.mi - 1;
    Promise.all([need("f/" + (i % D.nshard) + ".js", function () { return window.SM_F && SM_F[i]; }), need("cash.js", function () { return !!window.SM_CASH; }), need("val.js", function () { return !!window.SM_VAL; })]).then(function () {
      var H = (window.SM_F && SM_F[i]) || [], have1 = s[3][cur] != null, have0 = s[3][prv] != null, na1 = s[3][cur], na0 = s[3][prv];
      var rows = H.map(function (h) {
        var q1 = h[1][cur], q0 = h[1][prv], p1 = h[2][cur] || 0, p0 = h[2][prv] || 0;
        var thr = s[4] ? Math.max(0.03, 0.01 / Math.max(Math.min(p0, p1), 0.01)) : 0.005,  // factsheet: shares estimated from rounded % NAV
            stt = !have1 || !have0 ? "n/a" : q0 <= 0 && q1 > 0 ? "New" : q0 > 0 && q1 <= 0 ? "Exit" : q1 > q0 * (1 + thr) ? "Inc" : q1 < q0 * (1 - thr) ? "Dec" : q1 > 0 ? "Hold" : "";
        return { si: h[0], q1: Math.max(q1, 0), q0: Math.max(q0, 0), p1: p1, p0: p0, st: stt };
      }).filter(function (r) { return r.q1 > 0 || r.q0 > 0; });
      var ord = { New: 0, Inc: 1, Dec: 2, Exit: 3, Hold: 4, "n/a": 5 };
      rows.sort(function (a, z) { return (ord[a.st] - ord[z.st]) || (z.p1 - a.p1) || (z.p0 - a.p0); });
      var n = { New: 0, Exit: 0, Inc: 0, Dec: 0, Hold: 0 }; rows.forEach(function (r) { if (n[r.st] != null) n[r.st]++; });
      var eq1 = have1 ? rows.reduce(function (t, r) { return t + r.p1; }, 0) : null, eq0 = have0 ? rows.reduce(function (t, r) { return t + r.p0; }, 0) : null;
      var m1 = have1 ? metrics(H, cur, na1) : null, m0 = have0 ? metrics(H, prv, na0) : null, turn = null;
      if (have1 && have0 && na1) { var buy = 0, sell = 0; rows.forEach(function (r) { var px = r.q1 > 0 ? r.p1 * na1 / 100 / r.q1 : r.q0 > 0 ? r.p0 * na0 / 100 / r.q0 : 0, v = (r.q1 - r.q0) * px; if (v > 0) buy += v; else sell -= v; }); turn = { t: Math.min(buy, sell) / ((na0 + na1) / 2) * 100, b: buy, s: sell }; }
      var col = { New: "up", Inc: "up", Dec: "dn", Exit: "dn" };
      var body = rows.map(function (r, k) {
        var stk = D.stocks[r.si], dq = r.q1 - r.q0, dpc = r.q0 > 0 ? dq / r.q0 * 100 : null;
        var cell = function (p, na) { return p ? pc(p) + ' <small class="note">(' + crs(na ? p * na / 100 : null) + ")</small>" : "–"; };
        return '<tr data-si="' + r.si + '" style="cursor:pointer"><td>' + (k + 1) + '</td><td class="l">' + esc(stk[1] || stk[0]) + ' <small class="note">' + esc(stk[0]) + '</small></td><td class="l" style="font-size:11.5px">' + esc(stk[2]) + '</td><td class="l ' + (col[r.st] || "") + '"><b>' + r.st + "</b></td>" +
          '<td class="' + (dq > 0 ? "up" : dq < 0 ? "dn" : "") + '">' + (r.st === "n/a" ? "–" : (dq > 0 ? "+" : dq < 0 ? "−" : "") + inr(Math.abs(dq)) + (dpc != null && dq ? ' <small>(' + (dpc > 0 ? "+" : "") + dpc.toFixed(1) + "%)</small>" : "")) + "</td>" +
          "<td>" + cell(r.p0, na0) + "</td><td>" + cell(r.p1, na1) + "</td></tr>";
      }).join("");
      var sec = {}; rows.forEach(function (r) { var p = D.stocks[r.si][3]; sec[p] = sec[p] || [0, 0]; sec[p][0] += r.p1; sec[p][1] += r.p0; });
      var secs = Object.keys(sec).sort(function (a, z) { return sec[z][0] - sec[a][0]; }).slice(0, 8);
      var mx = secs.length ? sec[secs[0]][0] || 1 : 1;
      var secHtml = secs.map(function (k) { var d = sec[k][0] - sec[k][1]; return '<div style="display:flex;align-items:center;gap:8px;margin:3px 0;font-size:12px"><span style="width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(k) + '</span><div style="flex:1;height:8px;background:var(--line);border-radius:4px"><div style="width:' + (sec[k][0] / mx * 100) + '%;height:100%;background:#2FE3B5;border-radius:4px"></div></div><span style="width:52px;text-align:right">' + pc(sec[k][0], 1) + '</span><span class="' + (d > 0 ? "up" : d < 0 ? "dn" : "") + '" style="width:56px;text-align:right">' + (d > 0 ? "+" : "") + d.toFixed(2) + "</span></div>"; }).join("");
      var opts = L.slice(0, 600).filter(function (j) { return !sq || (D.schemes[j][1] + " " + D.amcs[D.schemes[j][0]]).toLowerCase().indexOf(sq) >= 0; })
        .map(function (j) { var x = D.schemes[j]; return '<option value="' + j + '"' + (j === i ? " selected" : "") + ">" + esc(x[1]) + " · " + esc(D.amcs[x[0]]) + "</option>"; }).join("");
      var kp = [["Total", rows.filter(function (r) { return r.q1 > 0; }).length, ""], ["Fresh buys", n.New, "up"], ["Exits", n.Exit, "dn"], ["Increased", n.Inc, "up"], ["Decreased", n.Dec, "dn"], ["Hold", n.Hold, ""]];
      el.innerHTML = '<div class="bar" style="gap:8px;flex-wrap:wrap"><input type="search" id="evoQ" placeholder="Find a fund… e.g. HDFC Small Cap, Helios Flexi" value="' + esc(sq) + '" style="min-width:260px"><select id="evoS" style="max-width:460px">' + opts + '</select><span class="note">' + L.length + " schemes in the filter · AMC, fund type and month come from the bar above</span></div>" +
        '<div class="box" style="margin-top:8px"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap"><div><h3 style="margin:0">' + esc(s[1]) + '</h3><div class="note">' + esc(D.amcs[s[0]]) + " · " + esc(D.cats[s[2]]) + " · net assets " + crs(na1) + (s[5] && !s[5][cur] ? " (est.)" : "") + "</div></div>" +
        '<div class="chip" style="font-size:12.5px">' + ml(M[prv]) + " → " + ml(M[cur]) + "</div></div>" +
        (s[4] ? '<div class="note dn" style="margin-top:6px">Source is the AMC factsheet, which gives % of NAV but not share counts. Shares here are estimated from % NAV × net assets ÷ NSE price, so only moves larger than the rounding error (at least ±3%) count as Inc/Dec. If the factsheet lists only top holdings, a stock leaving the list is not necessarily an exit.</div>' : "") +
        (!have1 || !have0 ? '<div class="note dn" style="margin-top:6px">No portfolio for ' + (!have1 ? ml(M[cur]) : ml(M[prv])) + " from this AMC yet, so moves can't be shown for this pair (shown as n/a, never as exits).</div>" : "") +
        '<div class="pulse" style="grid-template-columns:repeat(6,minmax(0,1fr));margin:10px 0">' + kp.map(function (k) { return '<div class="pk"><div class="v ' + k[2] + '">' + k[1] + '</div><div class="l">' + k[0] + "</div></div>"; }).join("") + "</div>" +
        '<div class="split"><div><h4 style="margin:4px 0">Asset allocation <small>listed equity · cash & equivalents · other</small></h4>' + allocBar(ml(M[prv]), eq0, cashP(i, prv)) + allocBar(ml(M[cur]), eq1, cashP(i, cur)) +
        '<h4 style="margin:12px 0 4px">Top sectors <small>% of NAV · change in pp</small></h4>' + secHtml + "</div><div>" + metricBox(m0, m1, turn) + "</div></div></div>" +
        '<div class="tablewrap" style="max-height:70vh;margin-top:10px"><table><thead><tr><th>#</th><th class="l">Stock</th><th class="l">Sector</th><th class="l">Status</th><th>Δ shares</th><th>' + ml(M[prv]) + " % NAV (₹)</th><th>" + ml(M[cur]) + " % NAV (₹)</th></tr></thead><tbody>" + body + "</tbody></table></div>" +
        '<div class="note" style="margin-top:6px">Status compares shares on today\'s split/bonus basis: Inc/Dec = more than ±0.5%. ₹ = % of NAV × the scheme\'s net assets that month. Source: the AMC\'s monthly portfolio file (see Sources & Coverage). Click a stock for every fund holding it.</div>';
      $("#evoS").onchange = function (e) { sel = +e.target.value; render(); };
      $("#evoQ").oninput = function (e) { sq = e.target.value.trim().toLowerCase(); clearTimeout(window._evoT); window._evoT = setTimeout(function () { var m = ids().filter(function (j) { return (D.schemes[j][1] + " " + D.amcs[D.schemes[j][0]]).toLowerCase().indexOf(sq) >= 0; }); if (m.length) sel = m[0]; render(); var q = $("#evoQ"); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 250); };
      el.querySelectorAll("[data-si]").forEach(function (tr) { tr.onclick = function () { openStock(+tr.dataset.si); }; });
    });
  }
  window.EVO = { render: render, open: function (i) { sel = i; V2.show("evo"); } };
})();
