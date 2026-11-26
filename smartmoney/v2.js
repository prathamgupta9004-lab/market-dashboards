/* Smart Money v2 layout: tab groups + Overview, Funds & AMCs (scheme pages, cash), Sources & Coverage.
   Uses the page's globals (D, st, M, NM, $, $$, esc, inr, cr, ml, agg, openStock, loadScript, render).
   Data: data.js (window.SM), cash.js (SM_CASH), f/<n>.js (SM_F, per-scheme holdings), audit.js (SM_AUDIT),
   aum/data.js (window.AUM, AMFI). All built by SmartMoney/build.py, audit.py and aum_build.py. */
(function () {
  "use strict";
  var GROUPS = [   // top to bottom: the industry, then funds, then stocks, then where every number comes from
    ["overview", "Industry", [["aum", "Industry AUM & flows"], ["iflows", "Gross inflows & redemptions"], ["overview", "What funds bought & sold"]]],
    ["funds", "Funds & AMCs", [["evo", "Portfolio evolution"], ["funds", "All schemes"], ["cash", "Cash levels"], ["stars", "Star managers"]]],
    ["stock", "Stocks", [["flows", "Adds, trims, entries & exits"], ["sectors", "Sectors"]]],
    ["search", "Stock search", [["mfh", "Which funds hold a stock"]]],
    ["sources", "Sources & Coverage", [["coverage", "Sources & coverage"]]]
  ];
  var FILTER_TABS = { flows: 1, sectors: 1, stars: 1, funds: 1, cash: 1, evo: 1 };   // the shared filter bar applies here
  var KPI_TABS = { flows: 1, sectors: 1 };
  var OWN_CHROME = { mfh: 1, aum: 1, shpchg: 1 };                            // modules with their own hero/KPIs
  var KINDS_L = { treps: "TREPS / tri-party repo", repo: "Reverse repo", tbill: "Treasury bills", cash: "Cash & bank", margin: "Margin money", nca: "Net receivables / payables" };
  var CK = ["treps", "repo", "tbill", "cash", "margin", "nca"];
  var group = "overview";
  function subOf(t) { for (var i = 0; i < GROUPS.length; i++) for (var j = 0; j < GROUPS[i][2].length; j++) if (GROUPS[i][2][j][0] === t) return GROUPS[i]; return null; }
  function sgn2(v, f) { return v == null || !isFinite(v) ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + f(Math.abs(v)); }
  function pp(v) { return v == null || !isFinite(v) ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(2) + " pp"; }
  function pc(v, d) { return v == null || !isFinite(v) ? "–" : v.toFixed(d == null ? 2 : d) + "%"; }
  function rs(v) { return v == null || !isFinite(v) ? "–" : "₹" + cr(v); }
  function na(txt) { return '<span class="chip" title="' + esc(txt) + '" style="opacity:.75">' + esc(txt) + "</span>"; }
  function universeLine() {
    var cats = [...st.cats].map(function (c) { return D.cats[c]; }).join(", ");
    var amc = st.amc === "" ? "all AMCs" : D.amcs[+st.amc];
    return "Month pair <b>" + ml(M[st.mi]) + " vs " + ml(M[st.mi - 1]) + "</b> · " + esc(amc) + " · fund types: " + esc(cats);
  }

  // ------------------------------------------------------------------ lazy data
  var P = {};
  function need(src, test) { if (test()) return Promise.resolve(); if (!P[src]) P[src] = loadScript(src).catch(function () { }); return P[src]; }
  function needCash() { return need("cash.js", function () { return !!window.SM_CASH; }); }
  function needAudit() { return need("audit.js", function () { return !!window.SM_AUDIT; }); }
  function needAum() { return need("aum/data.js", function () { return !!window.AUM; }); }
  function needF(sc) { return need("f/" + (sc % D.nshard) + ".js", function () { return window.SM_F && SM_F[sc]; }); }

  // ------------------------------------------------------------------ navigation
  function buildNav() {
    var t = $(".tabs");
    t.innerHTML = GROUPS.map(function (g) { return '<button data-g="' + g[0] + '">' + esc(g[1]) + "</button>"; }).join("");
    t.onclick = function (e) { var b = e.target.closest("button"); if (b) go(b.dataset.g); };
    $("#subtabs").onclick = function (e) { var b = e.target.closest("button"); if (b) show(b.dataset.s); };
  }
  function go(g, sub) {
    var G = GROUPS.filter(function (x) { return x[0] === g; })[0] || GROUPS[0];
    group = G[0];
    show(sub || G[2][0][0]);
  }
  function show(sub) {
    var G = subOf(sub) || GROUPS[0]; group = G[0];
    window.tab = sub; tab = sub;
    $$(".tabs button").forEach(function (x) { x.classList.toggle("on", x.dataset.g === group); });
    $("#subtabs").innerHTML = G[2].length > 1 ? G[2].map(function (s) { return '<button class="sm' + (s[0] === sub ? " on" : "") + '" data-s="' + s[0] + '">' + esc(s[1]) + "</button>"; }).join("") : "";
    $("#subtabs").style.display = G[2].length > 1 ? "" : "none";
    $$(".tabpane").forEach(function (p) { p.classList.toggle("on", p.id === "t-" + sub); });
    $("#filters").style.display = FILTER_TABS[sub] ? "" : "none";
    $(".hero").style.display = OWN_CHROME[sub] ? "none" : "";
    $("#kpis").style.display = KPI_TABS[sub] ? "" : "none";
    if (!KPI_TABS[sub]) $("#capbar").hidden = true;
    $("footer.ft span:last-child").textContent = sub === "shpchg" ? "Source: NSE shareholding pattern filings (SEBI LODR Reg 31, XBRL, quarterly), NSE market cap"
      : sub === "aum" || sub === "iflows" ? "Source: AMFI monthly report (category-wise AUM, funds mobilised, redemptions) and AMFI average AUM by fund house"
        : "Source: AMC monthly portfolio disclosures (SEBI-mandated), AMFI scheme list and categories, NSE prices, shares outstanding and corporate actions";
    try { history.replaceState(null, "", "#tab=" + sub); } catch (e) { }
    render();
  }

  // ------------------------------------------------------------------ overview
  function cellSums(m) {
    var cells = SM_M[m] || [], o = { fl: 0, v0c: 0, v1c: 0 };
    cells.forEach(function (c) { if (!st.cats.has(c[2])) return; if (!okSi(c[0])) return; o.fl += c[4]; o.v0c += c[11] || 0; o.v1c += c[12] || 0; });
    return o;
  }
  function pairCov(m) {
    var p = D.pairs && D.pairs[m]; if (!p) return null;
    var o = { amc0: 0, amc1: 0, amcb: 0, s0: 0, s1: 0, sb: 0, eb: 0, e1: 0, e0: 0, miss: [], ex: p.excluded || {}, ev: p.events || [] };
    p.amc.forEach(function (r) {
      var a = D.amcs[r[0]];
      if (r[1]) o.amc0++; if (r[2]) o.amc1++; if (r[3]) o.amcb++;
      o.s0 += r[1]; o.s1 += r[2]; o.sb += r[3]; o.eb += r[5] || 0; o.e1 += r[7] || 0; o.e0 += r[6] || 0;
      if ((r[1] > 0) !== (r[2] > 0)) o.miss.push([a, r[1] > 0 ? "no " + ml(m) + " portfolio" : "no prior-month portfolio"]);
    });
    return o;
  }
  function cashRoll(ids, mi) {
    var C = window.SM_CASH; if (!C) return null;
    var o = { c1: 0, n1: 0, c0: 0, n0: 0, k: 0, nAll: 0, nDis: 0, sch: 0 };
    ids.forEach(function (i) {
      var s = D.schemes[i], au = s[3][mi]; if (au == null) return;
      o.nAll += au || 0;
      var row = C.sc[i]; if (!row || !row[mi] || !row[mi - 1] || !row[mi][0] || !row[mi - 1][0]) return;
      if (cashOf(i, mi).cash == null || cashOf(i, mi - 1).cash == null) return;
      var c1 = 0, c0 = 0; for (var k = 1; k < 6; k++) { c1 += row[mi][k] || 0; c0 += row[mi - 1][k] || 0; }
      o.c1 += c1; o.n1 += row[mi][0]; o.c0 += c0; o.n0 += row[mi - 1][0]; o.nDis += au || 0; o.sch++;
    });
    return o;
  }
  function schemeIds() {
    var amc = st.amc === "" ? -1 : +st.amc, out = [];
    D.schemes.forEach(function (s, i) { if ((amc < 0 || s[0] === amc) && st.cats.has(s[2])) out.push(i); });
    return out;
  }
  function card(l, v, s, c, src) {
    return '<div class="pk"><div class="l">' + l + '</div><div class="v ' + (c || "") + '">' + v + '</div><div class="s">' + s + "</div>" +
      (src ? '<div class="s" style="margin-top:4px;opacity:.8">' + src + "</div>" : "") + "</div>";
  }
  function renderOverview() {
    var el = $("#t-overview"), m1 = M[st.mi], A = window.AUM;
    Promise.all([needCash(), needAum()]).then(function () {
      A = window.AUM;
      var s = cellSums(m1), cov = pairCov(m1), ids = schemeIds(), cr_ = cashRoll(ids, st.mi);
      var h = '<div class="note" style="margin:0 0 10px">' + universeLine() + ' · stock figures use the market-cap filter; flows, AUM and cash do not. ' +
        '<a href="#tab=flows" data-go="flows" style="color:var(--acc)">change filters in Stocks</a></div>';
      // investor flows (AMFI)
      var fl = "";
      if (A) {
        var ai = A.months.indexOf(m1), gi = ai >= 0 ? ai : A.months.length - 1, G = A.groups.Equity, am = A.months[gi];
        fl = card("Investor flows · equity funds (AMFI)", sgn2(G.net[gi], rs), "₹" + cr(G.mob[gi]) + " mobilised · ₹" + cr(G.red[gi]) + " redeemed · " + ml(am), G.net[gi] >= 0 ? "up" : "dn",
          '<a href="#tab=iflows" data-go="iflows" style="color:var(--acc)">all categories →</a>') +
          card("Industry AUM (AMFI, month-end)", rs(A.tot.aum[gi]), "all categories · change " + sgn2(A.tot.aum[gi] - A.tot.aum[gi - 1], rs) + " incl. market moves; net inflow " + sgn2(A.tot.net[gi], rs), "",
            '<a href="#tab=aum" data-go="aum" style="color:var(--acc)">industry AUM →</a>');
      } else fl = card("Investor flows (AMFI)", "–", "AMFI data unavailable", "");
      var cash = cr_ && cr_.n1 ? card("Cash in matched schemes", pc(cr_.c1 / cr_.n1 * 100), pp(cr_.c1 / cr_.n1 * 100 - cr_.c0 / cr_.n0 * 100) + " vs " + ml(M[st.mi - 1]) + " · " + inr(cr_.sch) + " schemes, " + pc(cr_.nDis / cr_.nAll * 100, 0) + " of their AUM", "",
        '<a href="#tab=cash" data-go="cash" style="color:var(--acc)">scheme cash →</a>') : card("Cash in matched schemes", "–", "no comparable cash lines for this selection", "");
      var act = card("Estimated net stock buying", sgn2(s.fl, rs), "adjusted share change × NSE close, " + ml(m1) + " · matched schemes only", s.fl >= 0 ? "up" : "dn",
        '<a href="#tab=flows" data-go="flows" style="color:var(--acc)">stock activity →</a>') +
        card("Change in holding market value", sgn2(s.v1c - s.v0c, rs), "same matched schemes, includes price moves · ₹" + cr(s.v0c) + " → ₹" + cr(s.v1c), "");
      var cv = cov ? card("Coverage (matched universe)", inr(cov.sb) + " schemes", cov.amcb + " AMCs with both " + ml(M[st.mi - 1]) + " and " + ml(m1) + " portfolios · " + pc(cov.e1 ? cov.eb / cov.e1 * 100 : null, 0) + " of " + ml(m1) + " equity value disclosed",
        cov.miss.length ? "dn" : "", cov.miss.length ? cov.miss.length + " AMC(s) missing a month: " + cov.miss.map(function (x) { return esc(x[0]); }).join(", ") : "every covered AMC filed both months") : "";
      h += '<div class="pulse" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr))">' + act + fl + cash + cv + "</div>";
      if (D.pending) h += '<div class="note" style="margin-top:10px">' + ml(D.pending.m) + " portfolios: " + D.pending.n + " of " + D.pending.of + " AMCs have published so far; the month is added once at least 75% have (AMCs publish by about the 10th).</div>";
      h += '<div class="box" style="margin-top:14px"><h4>Five questions, where to look</h4><div class="note" style="line-height:1.8">' +
        "1. Which stocks funds added, trimmed, entered or exited → <a data-go=\"flows\" href=\"#tab=flows\" style=\"color:var(--acc)\">Stocks</a><br>" +
        "2. Which schemes, AMCs and categories drove it → filters in Stocks, click a stock for its scheme list, or <a data-go=\"funds\" href=\"#tab=funds\" style=\"color:var(--acc)\">Funds & AMCs</a><br>" +
        "3. Investor gross inflows, redemptions and net flows → <a data-go=\"iflows\" href=\"#tab=iflows\" style=\"color:var(--acc)\">Industry</a> (AMFI; separate from stock activity and from AUM change)<br>" +
        "4. Each scheme's cash and its month-on-month change → <a data-go=\"cash\" href=\"#tab=cash\" style=\"color:var(--acc)\">Cash levels</a><br>" +
        "5. The disclosure behind each number and how complete coverage is → <a data-go=\"coverage\" href=\"#tab=coverage\" style=\"color:var(--acc)\">Sources & Coverage</a></div></div>";
      el.innerHTML = h;
    });
  }

  // ------------------------------------------------------------------ investor flows (AMFI gross)
  function renderIflows() {
    var el = $("#t-iflows");
    needAum().then(function () {
      var A = window.AUM; if (!A) { el.innerHTML = '<div class="box"><div class="empty">AMFI data unavailable.</div></div>'; return; }
      var gs = Object.keys(A.groups), n = A.months.length, from = Math.max(1, n - 12), rows = "";
      for (var i = n - 1; i >= from; i--) {
        var t = A.tot, dA = t.aum[i] - t.aum[i - 1];
        rows += "<tr><td class=\"l\">" + ml(A.months[i]) + "</td><td>" + inr(t.mob[i]) + "</td><td>" + inr(t.red[i]) + '</td><td class="' + (t.net[i] >= 0 ? "up" : "dn") + '">' + inr(t.net[i]) + "</td><td>" + inr(t.aum[i]) + "</td><td>" + inr(dA) + "</td><td>" + inr(dA - t.net[i]) + "</td></tr>";
      }
      var li = n - 1, g = gs.map(function (k) {
        var G = A.groups[k]; return "<tr><td class=\"l\">" + esc(k) + "</td><td>" + inr(G.mob[li]) + "</td><td>" + inr(G.red[li]) + '</td><td class="' + (G.net[li] >= 0 ? "up" : "dn") + '">' + inr(G.net[li]) + "</td><td>" + inr(G.aum[li]) + "</td><td>" + inr(G.aum[li] - G.aum[li - 1]) + "</td></tr>";
      }).join("");
      var cats = A.cats.filter(function (c) { return c.g === "Equity" || c.g === "Hybrid"; }).map(function (c) {
        return "<tr><td class=\"l\">" + esc(c.n) + ' <small class="note">' + esc(c.g) + "</small></td><td>" + inr(c.mob[li]) + "</td><td>" + inr(c.red ? c.red[li] : null) + '</td><td class="' + ((c.net[li] || 0) >= 0 ? "up" : "dn") + '">' + inr(c.net[li]) + "</td><td>" + inr(c.aum[li]) + "</td></tr>";
      }).join("");
      el.innerHTML = '<div class="box"><h4>All mutual funds · last 12 months <small>₹ crore · AMFI monthly report</small></h4><div class="sub">Funds mobilised (gross inflows) and repurchases/redemptions as AMFI publishes them. AUM change = net inflow + market movement and other effects, so the last column is AUM change minus net inflow. Domestic fund-of-funds are excluded by AMFI from the totals.</div>' +
        '<div class="tablewrap"><table><thead><tr><th class="l">Month</th><th>Gross inflows</th><th>Redemptions</th><th>Net flow</th><th>Month-end AUM</th><th>AUM change</th><th>Market & other</th></tr></thead><tbody>' + rows + "</tbody></table></div></div>" +
        '<div class="split" style="margin-top:14px"><div class="box"><h4>By group · ' + ml(A.months[li]) + ' <small>₹ crore</small></h4><div class="tablewrap"><table><thead><tr><th class="l">Group</th><th>Gross inflows</th><th>Redemptions</th><th>Net</th><th>AUM</th><th>AUM change</th></tr></thead><tbody>' + g + "</tbody></table></div><div class=\"note\">Group rows add up to AMFI's Grand Total (checked at build).</div></div>" +
        '<div class="box"><h4>Equity & hybrid categories · ' + ml(A.months[li]) + '</h4><div class="tablewrap" style="max-height:420px"><table><thead><tr><th class="l">Category</th><th>Gross inflows</th><th>Redemptions</th><th>Net</th><th>AUM</th></tr></thead><tbody>' + cats + "</tbody></table></div></div></div>" +
        '<div class="note" style="margin-top:8px">Source: ' + esc(A.src.monthly) + " · as of " + esc(A.asof) + ". AMFI publishes flows by category and in total, not by scheme; SIP flows are not in the downloadable report.</div>";
    });
  }

  // ------------------------------------------------------------------ funds & AMCs
  var fq = "";
  function renderFunds() {
    var el = $("#t-funds");
    needCash().then(function () {
      var mi = st.mi, ids = schemeIds().filter(function (i) { return D.schemes[i][3][mi] != null || D.schemes[i][3][mi - 1] != null; });
      if (fq) ids = ids.filter(function (i) { return D.schemes[i][1].toLowerCase().indexOf(fq) >= 0 || D.amcs[D.schemes[i][0]].toLowerCase().indexOf(fq) >= 0; });
      var C = window.SM_CASH;
      var rows = ids.map(function (i) { var s = D.schemes[i], cp = cashPct(i, mi), cp0 = cashPct(i, mi - 1); return { i: i, s: s, au: s[3][mi], cp: cp, d: cp != null && cp0 != null ? cp - cp0 : null }; })
        .sort(function (a, z) { return (z.au || 0) - (a.au || 0); });
      var body = rows.map(function (r) {
        var s = r.s; return '<tr data-sc="' + r.i + '" style="cursor:pointer"><td class="l">' + esc(s[1]) + (s[4] ? ' <span class="chip am">factsheet</span>' : "") + '</td><td class="l">' + esc(D.amcs[s[0]]) + '</td><td class="l">' + esc(D.cats[s[2]]) + "</td><td>" + (r.au == null ? na("no portfolio") : inr(r.au) + (s[5] && !s[5][mi] ? "*" : "")) + "</td><td>" + (r.cp == null ? "–" : pc(r.cp)) + '</td><td class="' + (r.d > 0 ? "up" : r.d < 0 ? "dn" : "") + '">' + pp(r.d) + "</td></tr>";
      }).join("");
      el.innerHTML = '<div class="note" style="margin-bottom:8px">' + universeLine() + "</div>" +
        '<div class="bar"><input type="search" id="fq" placeholder="Search scheme or AMC…" value="' + esc(fq) + '"><span class="note">' + inr(rows.length) + " schemes · click a scheme for holdings now vs prior month, allocation and cash history. * net assets estimated (no net-assets line in the file).</span></div>" +
        '<div class="tablewrap" style="max-height:70vh"><table><thead><tr><th class="l">Scheme</th><th class="l">AMC</th><th class="l">Category</th><th>Net assets ₹cr ' + ml(M[mi]) + "</th><th>Cash % NAV</th><th>Δ cash</th></tr></thead><tbody>" + body + "</tbody></table></div>";
      $("#fq").oninput = function (e) { fq = e.target.value.trim().toLowerCase(); clearTimeout(window._fqT); window._fqT = setTimeout(renderFunds, 200); };
      el.querySelector("tbody").onclick = function (e) { var t = e.target.closest("[data-sc]"); if (t) EVO.open(+t.dataset.sc); };
      if (fq) { var q = $("#fq"); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
    });
  }
  function cashOf(i, mi) {
    var C = window.SM_CASH, row = C && C.sc[i] && C.sc[i][mi]; if (!row) return null;
    // margin alone is not a cash level: need at least one TREPS / repo / T-bill / cash line
    var c = 0, any = false; for (var k = 1; k < 6; k++) if (row[k] != null) { c += row[k]; if (k < 5) any = true; }
    return { na: row[0], cash: any ? c : null, nca: row[6], row: row };
  }
  function cashPct(i, mi) { var c = cashOf(i, mi); return c && c.na && c.cash != null ? c.cash / c.na * 100 : null; }
  function openScheme(i) {
    var s = D.schemes[i], mi = st.mi;
    $("#mbox").innerHTML = '<div class="skel"></div>'; $("#modal").classList.add("open");
    Promise.all([needF(i), needCash(), needAudit()]).then(function () {
      var H = (window.SM_F && SM_F[i]) || [], cur = mi, prv = mi - 1;
      var have1 = s[3][cur] != null, have0 = s[3][prv] != null;
      var rows = H.map(function (h) {
        var q1 = h[1][cur], q0 = h[1][prv], p1 = h[2][cur], p0 = h[2][prv];
        var stt = !have1 || !have0 ? "n/a" : q0 <= 0 && q1 > 0 ? "New" : q0 > 0 && q1 <= 0 ? "Exit" : q1 > q0 * 1.005 ? "Add" : q1 < q0 * 0.995 ? "Trim" : q1 > 0 ? "Hold" : "";
        return { si: h[0], q1: q1, q0: q0, p1: p1, p0: p0, v: h[3], st: stt };
      }).filter(function (r) { return r.q1 > 0 || r.q0 > 0; }).sort(function (a, z) { return (z.p1 || 0) - (a.p1 || 0) || (z.p0 || 0) - (a.p0 || 0); });
      var body = rows.map(function (r) {
        var stk = D.stocks[r.si], dq = r.q0 > 0 && r.q1 >= 0 ? (r.q1 - r.q0) / r.q0 * 100 : null;
        return '<tr data-si="' + r.si + '" style="cursor:pointer"><td class="l">' + esc(stk[1] || stk[0]) + ' <small class="note">' + esc(stk[0]) + "</small></td><td>" + pc(r.p1) + "</td><td>" + pc(r.p0) + "</td><td>" + pp((r.p1 || 0) - (r.p0 || 0)) + "</td><td>" + (r.q1 >= 0 ? inr(r.q1) : "–") + "</td><td>" + (dq == null ? "–" : (dq > 0 ? "+" : "") + dq.toFixed(1) + "%") + '</td><td class="l ' + (r.st === "New" || r.st === "Add" ? "up" : r.st === "Exit" || r.st === "Trim" ? "dn" : "") + '">' + r.st + "</td></tr>";
      }).join("");
      // allocation by sector (from % NAV)
      var sec = {}; rows.forEach(function (r) { var p = D.stocks[r.si][3]; sec[p] = sec[p] || [0, 0]; sec[p][0] += r.p1 || 0; sec[p][1] += r.p0 || 0; });
      var secRows = Object.keys(sec).sort(function (a, z) { return sec[z][0] - sec[a][0]; }).slice(0, 12).map(function (k) { return "<tr><td class=\"l\">" + esc(k) + "</td><td>" + pc(sec[k][0]) + "</td><td>" + pc(sec[k][1]) + "</td><td>" + pp(sec[k][0] - sec[k][1]) + "</td></tr>"; }).join("");
      // cash + AUM history
      var hist = M.map(function (m, k) {
        var c = cashOf(i, k), au = s[3][k];
        var comp = c ? CK.filter(function (x, j) { return c.row[j + 1] != null; }).map(function (x) { return KINDS_L[x] + " " + inr(c.row[CK.indexOf(x) + 1], 1); }).join(" · ") : "";
        return "<tr><td class=\"l\">" + ml(m) + "</td><td>" + (au == null ? na("no portfolio") : inr(au) + (s[5] && !s[5][k] ? "*" : "")) + "</td><td>" + (c && c.na && c.cash != null ? pc(c.cash / c.na * 100) : "–") + "</td><td>" + (c ? inr(c.cash, 1) : "–") + '</td><td class="l" style="font-size:11px">' + esc(comp) + "</td></tr>";
      }).join("");
      var key = D.hdr && D.hdr.amc_keys ? D.hdr.amc_keys[s[0]] : "", au = window.SM_AUDIT ? SM_AUDIT.amcs.filter(function (a) { return a.key === key; })[0] : null;
      var mrow = au ? au.months.filter(function (x) { return x.month === M[cur]; })[0] : null;
      var files = mrow && mrow.files.length ? mrow.files.map(function (f) { return f.url ? '<a href="' + esc(f.url) + '" target="_blank" rel="noopener" style="color:var(--acc)">' + esc(f.name) + "</a>" : esc(f.name); }).join(", ") : "–";
      $("#mbox").innerHTML = '<button class="sm" style="float:right" onclick="closeM()">Close</button><h3 style="margin:0 0 4px">' + esc(s[1]) + "</h3>" +
        '<div class="note">' + esc(D.amcs[s[0]]) + " · " + esc(D.cats[s[2]]) + (s[4] ? " · factsheet top holdings only (no buy/sell inferred)" : "") + " · " + ml(M[cur]) + " vs " + ml(M[prv]) + "</div>" +
        '<div class="note" style="margin:4px 0 10px">Source: ' + (au ? '<a href="' + esc(au.page) + '" target="_blank" rel="noopener" style="color:var(--acc)">' + esc(au.amc) + " disclosure page / factsheets</a>" : "AMC disclosure") + " · " + ml(M[cur]) + " file: " + files + (mrow && mrow.asof ? " · portfolio as of " + mrow.asof : "") + "</div>" +
        (!have1 || !have0 ? '<div class="note dn">This scheme has no portfolio for ' + (!have1 ? ml(M[cur]) : ml(M[prv])) + ", so adds, trims, entries and exits are not shown for this pair.</div>" : "") +
        '<div class="split"><div class="box"><h4>Net assets & cash by month <small>₹ crore · AMC labels kept</small></h4><div class="tablewrap"><table><thead><tr><th class="l">Month</th><th>Net assets</th><th>Cash % NAV</th><th>Cash ₹cr</th><th class="l">Components</th></tr></thead><tbody>' + hist + '</tbody></table></div><div class="note">Cash = TREPS/tri-party repo + reverse repo + T-bills + cash & bank + margin money. Net receivables/payables are listed but not added (derivative and arbitrage books carry large offsetting NCA). * estimated net assets.</div></div>' +
        '<div class="box"><h4>Allocation change by sector <small>% of NAV, listed equity</small></h4><div class="tablewrap"><table><thead><tr><th class="l">Sector</th><th>' + ml(M[cur]) + "</th><th>" + ml(M[prv]) + "</th><th>Change</th></tr></thead><tbody>" + secRows + "</tbody></table></div></div></div>" +
        '<div class="box" style="margin-top:12px"><h4>Holdings now vs prior month <small>' + rows.length + ' stocks · shares on today\'s split/bonus basis · click a stock for all MF holders</small></h4><div class="tablewrap" style="max-height:48vh"><table><thead><tr><th class="l">Stock</th><th>% NAV ' + ml(M[cur]) + "</th><th>% NAV " + ml(M[prv]) + "</th><th>Change</th><th>Shares</th><th>Δ shares</th><th class=\"l\">Move</th></tr></thead><tbody>" + body + "</tbody></table></div></div>";
      $("#mbox").querySelector("tbody:last-of-type");
      $$("#mbox [data-si]").forEach(function (tr) { tr.onclick = function () { openStock(+tr.dataset.si); }; });
    });
  }

  // ------------------------------------------------------------------ cash levels
  function renderCash() {
    var el = $("#t-cash");
    needCash().then(function () {
      var mi = st.mi, ids = schemeIds(), list = [];
      ids.forEach(function (i) { var c1 = cashOf(i, mi), c0 = cashOf(i, mi - 1); if (!c1 || !c1.na || c1.cash == null) return; list.push({ i: i, c1: c1, p1: c1.cash / c1.na * 100, p0: c0 && c0.na && c0.cash != null ? c0.cash / c0.na * 100 : null }); });
      function roll(keyf, names) {
        var g = {}; ids.forEach(function (i) { var k = keyf(i), s = D.schemes[i]; g[k] = g[k] || { all: 0, n1: 0, c1: 0, n0: 0, c0: 0, sc: 0 }; g[k].all += s[3][mi] || 0; var a = cashOf(i, mi), b = cashOf(i, mi - 1); if (a && a.na && a.cash != null) { g[k].n1 += a.na; g[k].c1 += a.cash; g[k].sc++; if (b && b.na && b.cash != null) { g[k].n0 += b.na; g[k].c0 += b.cash; } } });
        return Object.keys(g).filter(function (k) { return g[k].n1; }).sort(function (a, z) { return g[z].n1 - g[a].n1; }).map(function (k) { var x = g[k]; return "<tr><td class=\"l\">" + esc(names(k)) + "</td><td>" + pc(x.c1 / x.n1 * 100) + "</td><td>" + (x.n0 ? pp(x.c1 / x.n1 * 100 - x.c0 / x.n0 * 100) : "–") + "</td><td>" + x.sc + "</td><td>" + pc(x.all ? x.n1 / x.all * 100 : null, 0) + "</td></tr>"; }).join("");
      }
      var head = "<thead><tr><th class=\"l\">Group</th><th>Cash % NAV</th><th>Δ</th><th>Schemes</th><th>AUM covered</th></tr></thead>";
      list.sort(function (a, z) { return z.p1 - a.p1; });
      var body = list.slice(0, 300).map(function (r) {
        var s = D.schemes[r.i], d = r.p0 == null ? null : r.p1 - r.p0, comp = CK.map(function (k, j) { var v = r.c1.row[j + 1]; return v == null ? null : KINDS_L[k] + " " + inr(v, 1); }).filter(Boolean).join(" · ");
        return '<tr data-sc="' + r.i + '" style="cursor:pointer"><td class="l">' + esc(s[1]) + (r.c1.nca != null && Math.abs(r.c1.nca) > 0.05 * r.c1.na ? ' <span class="chip am" title="Net receivables/payables above 5% of NAV (derivative or arbitrage book): cash level not comparable">NCA&gt;5%</span>' : '') + '</td><td class="l">' + esc(D.amcs[s[0]]) + "</td><td>" + pc(r.p1) + '</td><td class="' + (d > 0 ? "up" : d < 0 ? "dn" : "") + '">' + pp(d) + "</td><td>" + inr(r.c1.cash, 1) + "</td><td>" + inr(r.c1.na) + '</td><td class="l" style="font-size:11px">' + esc(comp) + "</td></tr>";
      }).join("");
      el.innerHTML = '<div class="note" style="margin-bottom:8px">' + universeLine() + "</div>" +
        '<div class="split"><div class="box"><h4>By AMC <small>Σ cash ÷ Σ net assets of schemes with a net-assets line</small></h4><div class="tablewrap" style="max-height:360px"><table>' + head + "<tbody>" + roll(function (i) { return D.schemes[i][0]; }, function (k) { return D.amcs[k]; }) + "</tbody></table></div></div>" +
        '<div class="box"><h4>By fund type</h4><div class="tablewrap" style="max-height:360px"><table>' + head + "<tbody>" + roll(function (i) { return D.schemes[i][2]; }, function (k) { return D.cats[k]; }) + "</tbody></table></div></div></div>" +
        '<div class="box" style="margin-top:12px"><h4>Schemes by cash level · ' + ml(M[mi]) + ' <small>' + list.length + ' schemes with a disclosed net-assets line</small></h4><div class="tablewrap" style="max-height:60vh"><table><thead><tr><th class="l">Scheme</th><th class="l">AMC</th><th>Cash % NAV</th><th>Δ vs ' + ml(M[mi - 1]) + "</th><th>Cash ₹cr</th><th>Net assets ₹cr</th><th class=\"l\">Components (AMC labels grouped)</th></tr></thead><tbody>" + body + "</tbody></table></div>" +
        '<div class="note" style="margin-top:6px;line-height:1.6">Standardised cash = TREPS / tri-party repo / CBLO + reverse repo + Treasury bills + cash & bank balances + margin money, as printed in each AMC\'s monthly portfolio file. Net receivables/payables (net current assets, negatives kept) are shown in the components but not added: schemes with derivative or arbitrage books carry large offsetting NCA, flagged NCA&gt;5%. Where an AMC prints cash only inside one combined "cash and other current assets" line (Franklin Templeton), cash is shown as unavailable, not zero. Certificates of deposit, commercial paper and liquid-fund units are not counted. Arbitrage funds hold cash against hedged positions, so filter them out to read active managers\' cash. Factsheet-only AMCs (HDFC, ICICI Prudential, Mahindra Manulife) have no cash lines: unavailable, not zero. Δ is shown only when the prior month also has a net-assets line.</div></div>';
      el.querySelector(".box:last-child tbody").onclick = function (e) { var t = e.target.closest("[data-sc]"); if (t) openScheme(+t.dataset.sc); };
    });
  }

  // ------------------------------------------------------------------ sources & coverage
  function renderSources() {
    var el = $("#t-coverage");
    needAudit().then(function () {
      var A = window.SM_AUDIT, m1 = M[st.mi], cov = pairCov(m1);
      if (!A) { el.innerHTML = '<div class="box"><div class="empty">Audit file not built yet.</div></div>'; return; }
      var allM = {}; A.amcs.forEach(function (a) { a.months.forEach(function (r) { allM[r.month] = 1; }); });
      var ms = Object.keys(allM).sort().slice(-8);
      var body = A.amcs.slice().sort(function (a, z) { return (z.months.slice(-2)[0] || {}).eq_cr - (a.months.slice(-2)[0] || {}).eq_cr || 0; }).map(function (a, n) {
        var cells = ms.map(function (m) {
          var r = a.months.filter(function (x) { return x.month === m; })[0];
          if (!r) return '<td class="dn" title="no file">–</td>';
          if (!r.parsed) return '<td class="dn" title="' + esc(r.status || (r.files.length ? "downloaded, not complete" : "not published / not found")) + '">' + (r.files.length ? "partial" : "pending") + "</td>";
          return '<td title="' + esc((r.asof ? "as of " + r.asof + " · " : "") + r.schemes_eq + " equity schemes · cash lines in " + (r.cash_schemes || 0)) + '">' + r.schemes_eq + "</td>";
        }).join("");
        return '<tr data-a="' + n + '" style="cursor:pointer"><td class="l">' + esc(a.amc) + (a.method.indexOf("factsheet") >= 0 ? ' <span class="chip am">factsheet</span>' : "") + "</td>" + cells + "<td>" + a.matched + " / " + a.expected + "</td></tr>";
      }).join("");
      var pair = cov ? '<div class="box"><h4>Matched universe · ' + ml(m1) + " vs " + ml(M[st.mi - 1]) + '</h4><div class="note" style="line-height:1.7">Only schemes with a portfolio in both months can show adds, trims, entries or exits. <b>' + inr(cov.sb) + "</b> schemes from <b>" + cov.amcb + "</b> AMCs are matched; equity they hold = ₹" + cr(cov.eb) + " of ₹" + cr(cov.e1) + " in all " + ml(m1) + " files (" + pc(cov.e1 ? cov.eb / cov.e1 * 100 : null, 1) + ")." +
        (cov.miss.length ? "<br><b>Missing a month (left out of this pair, not counted as selling):</b> " + cov.miss.map(function (x) { return esc(x[0]) + " (" + esc(x[1]) + ")"; }).join(", ") : "") +
        (Object.keys(cov.ex).length ? "<br><b>Excluded stocks (corporate events that can't be reconciled):</b> " + Object.keys(cov.ex).map(function (k) { return esc(k) + " – " + esc(cov.ex[k]); }).join("; ") : "") +
        (cov.ev.length ? "<br><b>Corporate actions in the window:</b> " + cov.ev.map(function (e) { return esc(e[0]) + " " + esc(e[1]) + " ×" + e[2] + (e[3] ? " (ex " + esc(e[3]) + ")" : ""); }).join("; ") : "") + "</div></div>" : "";
      var nc = A.not_covered.map(function (x) { return "<tr><td class=\"l\">" + esc(x.amfi_name) + "</td><td>" + x.equity_type_schemes + '</td><td class="l">' + esc(x.reason) + "</td></tr>"; }).join("");
      el.innerHTML = pair +
        '<div class="box" style="margin-top:12px"><h4>AMC × month <small>equity schemes ingested per month-end file · audit built ' + esc(A.built) + '</small></h4><div class="sub">Hover a cell for the as-of date and cash lines; click an AMC for files, links and schemes AMFI lists that were not found. "pending" = not published yet or not found; "partial" = file downloaded but incomplete (kept aside, retried nightly). Last column: AMFI-listed equity-type schemes matched in the latest file.</div>' +
        '<div class="tablewrap"><table><thead><tr><th class="l">AMC</th>' + ms.map(function (m) { return "<th>" + ml(m) + "</th>"; }).join("") + "<th>vs AMFI list</th></tr></thead><tbody id=\"audBody\">" + body + "</tbody></table></div><div id=\"audDet\"></div></div>" +
        '<div class="box" style="margin-top:12px"><h4>Fund houses not covered</h4><div class="tablewrap"><table><thead><tr><th class="l">AMFI fund house</th><th>Equity-type schemes</th><th class="l">Reason</th></tr></thead><tbody>' + nc + "</tbody></table></div></div>" +
        '<div class="box" style="margin-top:12px"><h4>Definitions & method</h4><div class="note" style="line-height:1.7">' +
        "• <b>Scheme</b> = one portfolio. Direct/Regular plans and Growth/IDCW options share one portfolio and are counted once; plan-level NAVs are not used here. ETFs and index funds are listed as Passive; fund-of-funds hold fund units, not shares, so they drop out (a scheme needs 3+ listed equities in some month).<br>" +
        "• <b>Estimated net stock buying</b> = (shares now − prior shares × official split/bonus factor) × NSE month-end close of the later month, summed over schemes with a portfolio in both months. Split/bonus factors come from NSE corporate-action records (ex-date between the two month-ends); a share-count change with no split/bonus on record (QIP, merger allotment) is not adjusted and is listed above.<br>" +
        "• <b>Change in holding market value</b> = value in the later file − value in the earlier file for the same matched schemes and stocks. It includes price moves, so it differs from estimated buying.<br>" +
        "• <b>Entry / exit</b> only when the scheme has both months' portfolios. Factsheet AMCs list top holdings only, so a stock entering or leaving that list is never a buy, sell, entry or exit.<br>" +
        "• <b>Investor flows</b> (gross inflows, redemptions, net) are AMFI's category totals. They are not the same as stock buying (schemes also hold cash, debt and foreign stocks) or AUM change (which includes market moves).<br>" +
        "• <b>Net assets</b> = the AMC's own Net Assets / Grand Total line where printed (official); otherwise estimated from value ÷ % of NAV (marked *). This is month-end net assets, not average AUM.<br>" +
        "• <b>Cash</b>: see Funds & AMCs › Cash levels. • <b>Market-cap filter</b> applies to stock lists and stock totals only.<br>" +
        "• " + esc(A.notes.expected) + "<br>• " + esc(A.notes.url) + "</div></div>";
      $("#audBody").onclick = function (e) {
        var t = e.target.closest("[data-a]"); if (!t) return;
        var a = A.amcs.slice().sort(function (a, z) { return (z.months.slice(-2)[0] || {}).eq_cr - (a.months.slice(-2)[0] || {}).eq_cr || 0; })[+t.dataset.a];
        var fr = a.months.slice().reverse().map(function (r) {
          return "<tr><td class=\"l\">" + ml(r.month) + "</td><td>" + (r.asof || "–") + '</td><td class="l" style="font-size:11px">' + (r.files.map(function (f) { return (f.url ? '<a href="' + esc(f.url) + '" target="_blank" rel="noopener" style="color:var(--acc)">' + esc(f.name) + "</a>" : esc(f.name)) + " (" + f.kb + " KB, " + esc(f.file_time) + (f.last_modified ? ", published " + esc(f.last_modified) : "") + ")"; }).join("<br>") || "–") +
            '</td><td class="l" style="font-size:11px">' + esc(r.status || "") + "</td><td>" + (r.schemes_eq == null ? "–" : r.schemes_eq) + "</td><td>" + (r.eq_cr == null ? "–" : inr(r.eq_cr)) + "</td><td>" + (r.na_schemes == null ? "–" : r.na_schemes) + "</td></tr>";
        }).join("");
        $("#audDet").innerHTML = '<div class="box" style="margin-top:10px"><h4>' + esc(a.amc) + ' <small>' + esc(a.method) + ' · <a href="' + esc(a.page || "") + '" target="_blank" rel="noopener" style="color:var(--acc)">official disclosure page</a> · AMFI: ' + esc(a.amfi_name || "–") + "</small></h4>" +
          '<div class="tablewrap" style="max-height:340px"><table><thead><tr><th class="l">Month</th><th>As of (in file)</th><th class="l">Raw files kept</th><th class="l">Last fetch</th><th>Equity schemes</th><th>Equity ₹cr</th><th>Net-assets lines</th></tr></thead><tbody>' + fr + "</tbody></table></div>" +
          (a.missing.length ? '<div class="note" style="margin-top:6px"><b>On AMFI\'s list, not found in the latest file (' + a.missing.length + "):</b> " + a.missing.map(esc).join(", ") + "</div>" : '<div class="note">Every AMFI-listed equity-type scheme was found.</div>') + "</div>";
        $("#audDet").scrollIntoView({ behavior: "smooth", block: "nearest" });
      };
    });
  }

  document.addEventListener("click", function (e) { var a = e.target.closest("[data-go]"); if (!a) return; e.preventDefault(); show(a.dataset.go); });
  window.V2 = {
    buildNav: buildNav, go: go, show: show, universe: universeLine,
    owns: function (t) { return t === "evo" || t === "overview" || t === "funds" || t === "cash" || t === "coverage" || t === "iflows"; },
    render: function (t) { if (t === "evo") EVO.render(); else if (t === "overview") renderOverview(); else if (t === "funds") renderFunds(); else if (t === "cash") renderCash(); else if (t === "coverage") renderSources(); else if (t === "iflows") renderIflows(); }
  };
})();
