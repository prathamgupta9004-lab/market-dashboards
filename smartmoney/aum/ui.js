/* AUM tab for Smart Money: mutual-fund industry AUM, category flows and fund-house league table.
   Data: aum/data.js (window.AUM), built by SmartMoney/aum_build.py from AMFI's monthly report (category AUM, flows, folios)
   and AMFI's quarterly fund-wise average AUM. Loaded lazily the first time the tab opens. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var HAS = !!window.PK;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var MONL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var ml = function (ym) { return MON[+ym.slice(5, 7) - 1] + " " + ym.slice(2, 4); };
  var mlong = function (ym) { return MONL[+ym.slice(5, 7) - 1]; };
  var num = function (v, d) { return v == null || !isFinite(v) ? "–" : Number(v).toLocaleString("en-IN", { maximumFractionDigits: d == null ? 0 : d, minimumFractionDigits: d || 0 }); };
  var crf = function (v) { if (v == null || !isFinite(v)) return "–"; return "₹" + num(v, Math.abs(v) < 100 ? 1 : 0) + " Cr"; };
  var lk = function (v) { return v == null ? "–" : Math.abs(v) >= 1e5 ? "₹" + (v / 1e5).toFixed(2) + " lakh Cr" : crf(v); };
  var pct = function (v, d) { if (v == null || !isFinite(v)) return "–"; d = d == null ? 1 : d; var s = v.toFixed(d); return (v > 0 && +s !== 0 ? "+" : "") + s + "%"; };
  var pp = function (v, d) { if (v == null || !isFinite(v)) return "–"; d = d == null ? 1 : d; var s = v.toFixed(d); return (v > 0 && +s !== 0 ? "+" : "") + s + " pp"; };
  var cls = function (v) { return v > 0 ? "up" : v < 0 ? "dn" : ""; };
  var ord = function (n) { var s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  var monthEnd = function (ym) { var y = +ym.slice(0, 4), m = +ym.slice(5, 7); return ym + "-" + String(new Date(y, m, 0).getDate()).padStart(2, "0"); };
  var GC = { "Equity": "#2FE3B5", "Debt": "#5AA9F0", "Hybrid": "#A78BFA", "Index & ETFs": "#E0A64A", "Other": "#8A9690" };
  var EQC = ["#2FE3B5", "#10B981", "#5AA9F0", "#3B82F6", "#A78BFA", "#C4B5FD", "#E0A64A", "#F59E0B", "#FF8A5C", "#8A9690", "#3E6B5E"];
  var D, ST = { built: false, sub: "ind", flowSel: "g:Equity", flowMon: null, share: "Y1", mix: "g" };
  var REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function load(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement("script"); s.src = src + "?v=" + Math.floor(Date.now() / 3600000);
      s.onload = res; s.onerror = rej; document.head.appendChild(s);
    });
  }
  var dataP = null;
  function needData() { if (!dataP) dataP = load("aum/data.js"); return dataP; }

  function kpis(el, items) {
    el.innerHTML = items.map(function (k, i) {
      return '<div class="pk" style="animation-delay:' + i * 45 + 'ms"><div class="l">' + esc(k[0]) + '</div><div class="v ' + (k[4] || "") + '" data-k="' + i + '">–</div><div class="s" title="' + esc(k[3]) + '">' + esc(k[3]) + '</div></div>';
    }).join("");
    items.forEach(function (k, i) {
      var e = el.querySelector('[data-k="' + i + '"]');
      if (HAS && PK.countUp && !REDUCED && k[5] !== false) { try { PK.countUp(e, k[1], { fmt: k[2] }); return; } catch (x) { } }
      e.textContent = k[2](k[1]);
    });
  }
  function howto(t) { return '<details class="aum-how"><summary>How to read this</summary><div class="note">' + t + '</div></details>'; }
  function foot(t) { return '<div class="aum-src">' + t + '</div>'; }
  function sum(a) { return a.reduce(function (s, v) { return s + (v || 0); }, 0); }
  function sumLast(a, n) { return sum(a.slice(-n)); }
  function catByName(n) { return D.cats.filter(function (c) { return c.n === n; })[0]; }
  function srcFoot(extra) {
    return foot("Source: AMFI monthly report (month-end AUM, net inflows, folios) as of " + esc(ml(D.months[D.months.length - 1])) + (extra || "") + ". Amounts in ₹ crore.");
  }

  // ---------------------------------------------------------------- verdicts
  function flowVerdict(name, net, months) {
    var t = net.length - 1, v = net[t], parts = [];
    if (v == null) return name + ": no data";
    parts.push(name + (v >= 0 ? " took " : " saw outflows of ") + crf(Math.abs(v)) + " in " + mlong(months[t]));
    var i, rise = 0; for (i = t; i > 0; i--) { if (net[i] > 0 && net[i] > net[i - 1]) rise++; else break; }
    var pos = 0; for (i = t; i >= 0; i--) { if (net[i] > 0) pos++; else break; }
    var neg = 0; for (i = t; i >= 0; i--) { if (net[i] < 0) neg++; else break; }
    var extra = "";
    if (rise >= 2) extra = ord(rise + 1) + " month of rising inflows";
    else if (pos >= 3) extra = ord(pos) + " straight month of net inflows";
    else if (neg >= 2) extra = ord(neg) + " straight month of outflows";
    else if (t > 0 && v > 0 && net[t - 1] <= 0) extra = "back to inflows after an outflow month";
    else if (t > 0 && v < 0 && net[t - 1] >= 0) extra = "first outflow after inflows";
    if (extra) parts.push(extra);
    var j = -1; for (i = t - 1; i >= 0; i--) { if (net[i] >= v) { j = i; break; } }
    if (v > 0 && t >= 12) { if (j < 0) parts.push("the highest in the " + months.length + "-month record"); else if (t - j > 6) parts.push("highest since " + ml(months[j])); }
    return parts.join(", ");
  }

  // ---------------------------------------------------------------- stacked mix (own SVG)
  function stacked(el, labels, series, colors, tipFmt) {
    var W = Math.max(280, el.clientWidth || 600), H = 230, padL = 34, padB = 20, n = labels.length, pw = (W - padL - 6) / n, bw = Math.max(1.5, pw * 0.78);
    var tot = labels.map(function (_, i) { return sum(series.map(function (s) { return Math.max(0, s.v[i] || 0); })); });
    var out = ['<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="' + H + '" role="img" aria-label="Stacked mix over time">'];
    [0, 25, 50, 75, 100].forEach(function (g) {
      var y = (H - padB) - g / 100 * (H - padB - 6);
      out.push('<line x1="' + padL + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" stroke="#16302A" stroke-width="1"/><text x="' + (padL - 5) + '" y="' + (y + 3) + '" text-anchor="end" fill="#8FA39B" font-size="10">' + g + '%</text>');
    });
    labels.forEach(function (lb, i) {
      var y0 = H - padB, x = padL + i * pw + (pw - bw) / 2;
      series.forEach(function (s, k) {
        var h = tot[i] ? Math.max(0, s.v[i] || 0) / tot[i] * (H - padB - 6) : 0;
        if (h <= 0) return; y0 -= h;
        out.push('<rect class="aum-seg" data-i="' + i + '" x="' + x.toFixed(1) + '" y="' + y0.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" fill="' + colors[k] + '"' + (REDUCED ? "" : ' style="animation:aumgrow .7s ease both;animation-delay:' + Math.min(i * 8, 400) + 'ms"') + "/>");
      });
      if (i % Math.ceil(n / 7) === 0 || i === n - 1) out.push('<text x="' + (x + bw / 2) + '" y="' + (H - 5) + '" text-anchor="middle" fill="#8FA39B" font-size="10">' + lb + "</text>");
    });
    out.push("</svg>");
    el.innerHTML = out.join("");
    function show(e) {
      var r = e.target.closest(".aum-seg"); if (!r || !HAS) return;
      var i = +r.dataset.i, t = tot[i], rows = series.map(function (s, k) { return [s, k, (s.v[i] || 0)]; }).filter(function (x) { return x[2] > 0; }).reverse();
      var h = "<b>" + esc(labels[i]) + "</b>" + rows.map(function (x) { return '<div><i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:' + colors[x[1]] + ';margin-right:5px"></i>' + esc(x[0].n) + " " + (x[2] / t * 100).toFixed(1) + "%" + (tipFmt ? " · " + tipFmt(x[2]) : "") + "</div>"; }).join("");
      var p = e.touches ? e.touches[0] : e; PK.tip.show(h, p.clientX, p.clientY);
    }
    el.onpointermove = show; el.onpointerdown = show; el.onpointerleave = function () { HAS && PK.tip.hide(); };
  }
  function legendHtml(names, colors) { return '<div class="aum-leg">' + names.map(function (n, i) { return '<span><i style="background:' + colors[i] + '"></i>' + esc(n) + "</span>"; }).join("") + "</div>"; }

  // ---------------------------------------------------------------- panel: industry
  function renderIndustry() {
    var M = D.months, T = D.tot, n = M.length, t = n - 1, G = D.groups;
    var aum = T.aum[t], mom = (aum / T.aum[t - 1] - 1) * 100, yoy = t >= 12 ? (aum / T.aum[t - 12] - 1) * 100 : null;
    var eq = G["Equity"].aum, share = eq[t] / aum * 100, shareY = t >= 12 ? eq[t - 12] / T.aum[t - 12] * 100 : null;
    var net = T.net[t], net3 = sumLast(T.net, 3), netG = G["Equity"].net[t];
    var fol = T.fol[t], folM = (fol / T.fol[t - 1] - 1) * 100;
    var pas = G["Index & ETFs"].aum[t] / aum * 100, pasY = t >= 12 ? G["Index & ETFs"].aum[t - 12] / T.aum[t - 12] * 100 : null;
    kpis($("#aumK"), [
      ["Industry AUM", aum / 1e5, function (v) { return "₹" + v.toFixed(2) + " lakh Cr"; }, pct(mom) + " MoM" + (yoy != null ? " · " + pct(yoy) + " YoY" : ""), cls(mom)],
      ["Net inflow (" + mlong(M[t]).slice(0, 3) + ")", net, crf, "all schemes · last 3M " + crf(net3), cls(net)],
      ["Equity funds' share", share, function (v) { return v.toFixed(1) + "%"; }, shareY != null ? pp(share - shareY) + " vs a year ago" : "of industry AUM", cls(share - (shareY || share))],
      ["Folios", fol / 1e7, function (v) { return v.toFixed(2) + " Cr"; }, pct(folM, 2) + " MoM · accounts, not people"],
      ["Index funds + ETFs", pas, function (v) { return v.toFixed(1) + "%"; }, pasY != null ? pp(pas - pasY) + " vs a year ago" : "of industry AUM"]
    ]);
    var vt = "Industry AUM is " + lk(aum) + ", " + (yoy != null ? pct(yoy) + " in a year" : pct(mom) + " last month") + "; equity-oriented funds hold " + share.toFixed(0) + "% of it";
    $("#aumV1").textContent = vt;
    var el = $("#aumC1"); el.classList.add("pk-skel");
    if (HAS && PK.chart) PK.chart(el, { height: 300 }).then(function (ch) {
      el.classList.remove("pk-skel");
      var d1 = M.map(function (m, i) { return { time: monthEnd(m), value: T.aum[i] }; });
      var d2 = M.map(function (m, i) { return { time: monthEnd(m), value: eq[i] }; });
      var a = PK.lineSeries(ch, d1, { color: "#2FE3B5", title: "", area: true });
      var b = PK.lineSeries(ch, d2, { color: "#5AA9F0", title: "", width: 2 });
      PK.legend(el, ch, [{ series: a, label: "Total AUM", color: "#2FE3B5" }, { series: b, label: "Equity funds", color: "#5AA9F0" }], function (v) { return lk(v); });
      PK.rangeChips($("#aumR1"), ch, ["1Y", "2Y", "3Y", "5Y", "Max"], { active: "Max" });
    }).catch(function (e) { el.classList.remove("pk-skel"); el.textContent = "Chart unavailable"; });
    else el.textContent = "Chart unavailable";
    drawMix();
  }
  function drawMix() {
    var M = D.months, labels = M.map(ml), host = $("#aumMix");
    if (ST.mix === "g") {
      var names = Object.keys(D.groups), cols = names.map(function (g) { return GC[g]; });
      stacked(host, labels, names.map(function (g) { return { n: g, v: D.groups[g].aum }; }), cols, crf);
      $("#aumMixL").innerHTML = legendHtml(names, cols);
      var t = M.length - 1, i0 = Math.max(0, t - 36), e = D.groups["Equity"].aum, dbt = D.groups["Debt"].aum, T = D.tot.aum;
      var s0 = e[i0] / T[i0] * 100, s1 = e[t] / T[t] * 100, d0 = dbt[i0] / T[i0] * 100, d1 = dbt[t] / T[t] * 100;
      $("#aumV2").textContent = "Equity-oriented funds went from " + s0.toFixed(0) + "% to " + s1.toFixed(0) + "% of AUM since " + ml(M[i0]) + ", while debt " + (d1 < d0 ? "slipped" : "moved") + " from " + d0.toFixed(0) + "% to " + d1.toFixed(0) + "%";
    } else {
      var eqc = D.cats.filter(function (c) { return c.g === "Equity"; }).sort(function (a, b) { return b.aum[b.aum.length - 1] - a.aum[a.aum.length - 1]; });
      var cn = eqc.map(function (c) { return c.n; }), cc = eqc.map(function (c, i) { return EQC[i % EQC.length]; });
      stacked(host, labels, eqc.map(function (c) { return { n: c.n, v: c.aum.map(function (x) { return x || 0; }) }; }), cc, crf);
      $("#aumMixL").innerHTML = legendHtml(cn, cc);
      var tt = M.length - 1, i1 = Math.max(0, tt - 36), tot0 = sum(eqc.map(function (c) { return c.aum[i1]; })), tot1 = sum(eqc.map(function (c) { return c.aum[tt]; }));
      var best = eqc.map(function (c) { return [c.n, (c.aum[tt] / tot1 - c.aum[i1] / tot0) * 100]; }).sort(function (a, b) { return b[1] - a[1]; })[0];
      $("#aumV2").textContent = best[0] + " gained the most share of equity AUM since " + ml(M[i1]) + " (" + pp(best[1]) + "), to " + (catByName(best[0]).aum[tt] / tot1 * 100).toFixed(0) + "%";
    }
    $$("#aumMixCh button").forEach(function (b) { b.classList.toggle("on", b.dataset.m === ST.mix); });
  }

  // ---------------------------------------------------------------- panel: flows
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function flowSeries(sel) {
    var M = D.months;
    if (sel === "g:All") return { name: "All schemes", net: D.tot.net, aum: D.tot.aum };
    if (sel.indexOf("g:") === 0) { var g = sel.slice(2); return { name: g + " funds", net: D.groups[g].net, aum: D.groups[g].aum }; }
    var c = catByName(sel.slice(2)); return { name: c.n + " funds", net: c.net.map(function (x) { return x || 0; }), aum: c.aum.map(function (x) { return x || 0; }) };
  }
  function renderFlows() {
    var M = D.months, t = M.length - 1;
    var opts = [["g:All", "All schemes"]].concat(Object.keys(D.groups).map(function (g) { return ["g:" + g, g]; }));
    var eqc = D.cats.filter(function (c) { return c.g === "Equity"; }).map(function (c) { return ["c:" + c.n, c.n]; });
    var dc = D.cats.filter(function (c) { return c.g === "Debt" || c.g === "Hybrid"; }).map(function (c) { return ["c:" + c.n, c.n]; });
    var oc = D.cats.filter(function (c) { return c.g === "Index & ETFs"; }).map(function (c) { return ["c:" + c.n, c.n]; });
    var sel = $("#aumSel");
    sel.innerHTML = '<optgroup label="Groups">' + opts.map(function (o) { return '<option value="' + o[0] + '">' + esc(o[1]) + "</option>"; }).join("") + '</optgroup>' +
      '<optgroup label="Equity categories">' + eqc.map(function (o) { return '<option value="' + o[0] + '">' + esc(o[1]) + "</option>"; }).join("") + '</optgroup>' +
      '<optgroup label="Debt &amp; hybrid categories">' + dc.map(function (o) { return '<option value="' + o[0] + '">' + esc(o[1]) + "</option>"; }).join("") + '</optgroup>' +
      '<optgroup label="Index &amp; ETFs">' + oc.map(function (o) { return '<option value="' + o[0] + '">' + esc(o[1]) + "</option>"; }).join("") + "</optgroup>";
    sel.value = ST.flowSel;
    sel.onchange = function () { ST.flowSel = sel.value; drawFlowChart(); };
    var ms = $("#aumMon");
    ms.innerHTML = M.slice().reverse().slice(0, 36).map(function (m) { return '<option value="' + m + '">' + mlong(m) + " " + m.slice(0, 4) + "</option>"; }).join("");
    ST.flowMon = ST.flowMon || M[t]; ms.value = ST.flowMon;
    ms.onchange = function () { ST.flowMon = ms.value; drawCatBars(); };
    drawFlowChart(); drawCatBars(); drawCatTable();
  }
  var flowChart = null;
  function drawFlowChart() {
    var s = flowSeries(ST.flowSel), M = D.months, el = $("#aumC2");
    $("#aumV3").textContent = flowVerdict(s.name, s.net, M);
    if (!HAS || !PK.chart) { el.textContent = "Chart unavailable"; return; }
    if (flowChart) { try { flowChart.chart.remove(); } catch (e) { } flowChart = null; el.innerHTML = ""; }
    el.classList.add("pk-skel");
    PK.chart(el, { height: 280 }).then(function (ch) {
      el.classList.remove("pk-skel");
      var h = PK.histSeries(ch, M.map(function (m, i) { return { time: monthEnd(m), value: s.net[i] }; }), { title: "", priceScaleId: "right" });
      flowChart = { chart: ch };
      PK.legend(el, ch, [{ series: h, label: "Net inflow", color: "#2FE3B5" }], function (v) { return crf(v); });
      PK.rangeChips($("#aumR2"), ch, ["1Y", "2Y", "3Y", "5Y", "Max"], { active: "3Y" });
    }).catch(function () { el.classList.remove("pk-skel"); el.textContent = "Chart unavailable"; });
  }
  function drawCatBars() {
    var M = D.months, i = M.indexOf(ST.flowMon); if (i < 0) i = M.length - 1;
    var items = D.cats.filter(function (c) { return c.net[i] != null; }).map(function (c) {
      var base = c.aum[i] - c.net[i];
      return { label: c.n, value: Math.round(c.net[i]), tip: "<b>" + esc(c.n) + "</b><br>Net " + crf(c.net[i]) + "<br>AUM " + crf(c.aum[i]) + "<br>" + c.g };
    }).sort(function (a, b) { return b.value - a.value; });
    var top = items[0], bot = items[items.length - 1], tot = D.tot.net[i];
    $("#aumV4").textContent = top.label + " funds led " + mlong(M[i]) + " with " + crf(top.value) + (bot.value < 0 ? "; " + bot.label + " lost " + crf(-bot.value) : "") + " · industry net " + crf(tot);
    var el = $("#aumB"); el.innerHTML = "";
    if (HAS && PK.svgBars) PK.svgBars(el, items, { fmt: function (v) { return (v > 0 ? "+" : "") + num(v); }, labelW: innerWidth < 500 ? 110 : 190, barH: 15, gap: 6 });
    else el.innerHTML = items.map(function (x) { return "<div>" + esc(x.label) + ": " + x.value + "</div>"; }).join("");
  }
  function drawCatTable() {
    var M = D.months, t = M.length - 1, tot = D.tot.aum[t];
    var rows = D.cats.map(function (c) {
      var a = c.aum[t] || 0, a12 = t >= 12 ? c.aum[t - 12] : null;
      return { n: c.n, g: c.g, aum: a, sh: a / tot * 100, net1: c.net[t], net3: sumLast(c.net.map(function (x) { return x || 0; }), 3), net12: sumLast(c.net.map(function (x) { return x || 0; }), 12),
        g12: a12 ? (a / a12 - 1) * 100 : null, fol: c.fol[t], sch: c.sch[t], spark: c.aum.slice(-24) };
    }).filter(function (r) { return r.aum > 0; });
    if (!HAS || !PK.table) { $("#aumCT").textContent = "Table unavailable"; return; }
    var cn = function (v) { return v == null ? "–" : (v > 0 ? "+" : "") + num(v); };
    PK.table($("#aumCT"), {
      columns: [
        { key: "n", label: "Category", sortable: true, fmt: function (v, r) { return esc(v) + '<span class="sub">' + esc(r.g) + "</span>"; } },
        { key: "aum", label: "AUM ₹ Cr", num: true, fmt: function (v) { return num(v); } },
        { key: "sh", label: "Share", num: true, fmt: function (v) { return v.toFixed(1) + "%"; } },
        { key: "net1", label: mlong(M[t]).slice(0, 3) + " net ₹ Cr", num: true, fmt: cn, cls: function (v) { return cls(v); } },
        { key: "net3", label: "3M net", num: true, fmt: cn, cls: function (v) { return cls(v); } },
        { key: "net12", label: "12M net", num: true, fmt: cn, cls: function (v) { return cls(v); } },
        { key: "g12", label: "AUM 1Y", num: true, fmt: function (v) { return pct(v); }, cls: function (v) { return cls(v); } },
        { key: "fol", label: "Folios", num: true, fmt: function (v) { return v == null ? "–" : num(v / 1e5, 1) + " L"; } },
        { key: "spark", label: "24M AUM", sortable: false, csv: false, fmt: function (v) { return PK.spark ? PK.spark(v, { w: 70, h: 22 }) : ""; } }
      ],
      rows: rows, sortKey: "aum", sortDir: "desc", search: true, pageSize: 60, csvName: "amfi_category_aum", countLabel: "categories", placeholder: "Search category…", tvExport: false
    });
  }

  // ---------------------------------------------------------------- panel: fund houses
  function amcCalc() {
    var Q = D.amc.quarters, F = D.amc.funds, n = Q.length, t = n - 1;
    var rows = F.filter(function (f) { return f.a[t] != null; }).map(function (f) { return { f: f, n: f.n, a: f.a[t], pa: f.a[t - 1], p2: f.a[t - 2], p4: f.a[t - 4] }; });
    rows.sort(function (x, y) { return y.a - x.a; }); rows.forEach(function (r, i) { r.rank = i + 1; });
    var prev = F.filter(function (f) { return f.a[t - 1] != null; }).sort(function (x, y) { return y.a[t - 1] - x.a[t - 1]; }); var pr = {}; prev.forEach(function (f, i) { pr[f.n] = i + 1; });
    var share = function (f, q) { return f.a[q] != null && Q[q].total ? f.a[q] / Q[q].total * 100 : null; };
    rows.forEach(function (r) {
      r.share = share(r.f, t); r.d1 = r.pa ? (r.a / r.pa - 1) * 100 : null; r.d2 = r.p2 ? (r.a / r.p2 - 1) * 100 : null; r.d4 = r.p4 ? (r.a / r.p4 - 1) * 100 : null;
      r.rc = pr[r.n] ? pr[r.n] - r.rank : null; r.isNew = pr[r.n] == null;
      r.spark = r.f.a.filter(function (v) { return v != null; });
      r.sh1 = share(r.f, t - 1); r.sh4 = share(r.f, t - 4); r.sh8 = share(r.f, t - 8);
    });
    return rows;
  }
  function renderAmc() {
    var Q = D.amc.quarters, n = Q.length, t = n - 1, rows = amcCalc();
    var top5 = sum(rows.slice(0, 5).map(function (r) { return r.share; })), top10 = sum(rows.slice(0, 10).map(function (r) { return r.share; }));
    var t4 = t >= 4 ? Q[t - 4].total : null, ind = Q[t].total;
    var lead = rows[0], g = rows.filter(function (r) { return r.d1 != null && r.pa >= 5000; }).sort(function (a, b) { return b.d1 - a.d1; })[0];
    var top5y = null; if (t >= 4) { var F = D.amc.funds; var arr = F.filter(function (f) { return f.a[t - 4] != null; }).sort(function (x, y) { return y.a[t - 4] - x.a[t - 4]; }).slice(0, 5); top5y = sum(arr.map(function (f) { return f.a[t - 4] / t4 * 100; })); }
    kpis($("#aumAK"), [
      ["Industry AAUM", ind / 1e5, function (v) { return "₹" + v.toFixed(2) + " lakh Cr"; }, Q[t].label + " quarterly average" + (t4 ? " · " + pct((ind / t4 - 1) * 100) + " YoY" : "")],
      ["Largest fund house", lead.share, function (v) { return v.toFixed(1) + "%"; }, lead.n + " · " + lk(lead.a)],
      ["Top 5 share", top5, function (v) { return v.toFixed(1) + "%"; }, top5y != null ? pp(top5 - top5y) + " vs a year ago" : "of industry AAUM", cls(top5y != null ? top5 - top5y : 0)],
      ["Top 10 share", top10, function (v) { return v.toFixed(1) + "%"; }, rows.length + " fund houses in " + Q[t].label],
      ["Fastest QoQ (₹5,000 Cr+)", g.d1, function (v) { return pct(v); }, g.n + " (" + lk(g.a) + ")", "up"]
    ]);
    var gain = rows.filter(function (r) { return r.sh4 != null; }).map(function (r) { return [r, r.share - r.sh4]; }).sort(function (a, b) { return b[1] - a[1]; });
    $("#aumV5").textContent = lead.n + " leads with " + lead.share.toFixed(1) + "% of industry AAUM; top 5 hold " + top5.toFixed(0) + "%" + (top5y != null ? (top5 > top5y ? ", up" : ", down") + " from " + top5y.toFixed(0) + "% a year ago" : "") + (gain.length ? ". " + gain[0][0].n + " gained the most share (" + pp(gain[0][1], 2) + ")" : "");
    var cn = function (v) { return v == null ? "–" : pct(v); };
    PK.table($("#aumAT"), {
      columns: [
        { key: "rank", label: "#", num: true, fmt: function (v) { return v; } },
        { key: "n", label: "Fund house", sortable: true, fmt: function (v, r) { return '<span class="nm">' + esc(v) + "</span>" + (r.isNew ? ' <span class="chip am">new</span>' : ""); } },
        { key: "a", label: "AAUM ₹ Cr", num: true, fmt: function (v) { return num(v); } },
        { key: "share", label: "Share", num: true, fmt: function (v) { return v.toFixed(2) + "%"; } },
        { key: "d1", label: "QoQ", num: true, fmt: cn, cls: function (v) { return cls(v); }, title: "Change vs previous quarter's average AUM" },
        { key: "d2", label: "6M", num: true, fmt: cn, cls: function (v) { return cls(v); }, title: "Change vs two quarters ago" },
        { key: "d4", label: "YoY", num: true, fmt: cn, cls: function (v) { return cls(v); }, title: "Change vs the same quarter last year" },
        { key: "rc", label: "Rank Δ", num: true, fmt: function (v) { return v == null ? "–" : v === 0 ? "=" : (v > 0 ? "▲" : "▼") + Math.abs(v); }, cls: function (v) { return cls(v); }, title: "Places gained (▲) or lost (▼) vs the previous quarter" },
        { key: "spark", label: "AAUM trend", sortable: false, csv: false, fmt: function (v) { return PK.spark ? PK.spark(v, { w: 80, h: 22 }) : ""; } }
      ],
      rows: rows, sortKey: "a", sortDir: "desc", search: true, pageSize: 70, csvName: "amfi_fund_house_aaum", countLabel: "fund houses", placeholder: "Search fund house…", tvExport: false
    });
    var ch = $("#aumShareCh");
    ch.innerHTML = [["Q1", "QoQ"], ["Y1", "YoY"], ["Y2", "2 years"]].map(function (x) { return '<button type="button" class="pk-chip' + (ST.share === x[0] ? " on" : "") + '" data-p="' + x[0] + '">' + x[1] + "</button>"; }).join("");
    ch.onclick = function (e) { var b = e.target.closest("button"); if (!b) return; ST.share = b.dataset.p; HAS && PK.haptic && PK.haptic("select"); drawShare(rows); renderShareChips(); };
    drawShare(rows);
    drawTopLines(rows);
    $("#aumAn").textContent = "Fund-house AUM is published by AMFI as a quarterly average (AAUM), not monthly. Latest: " + Q[t].label + ". Shown excluding domestic fund-of-funds, including overseas FoF, as AMFI reports the industry figure.";
  }
  function renderShareChips() { $$("#aumShareCh button").forEach(function (b) { b.classList.toggle("on", b.dataset.p === ST.share); }); }
  function drawShare(rows) {
    var lag = ST.share === "Q1" ? 1 : ST.share === "Y1" ? 4 : 8, Q = D.amc.quarters, t = Q.length - 1;
    if (t - lag < 0) lag = t;
    var ch = rows.filter(function (r) { var o = r.f.a[t - lag]; return o != null; }).map(function (r) { return { n: r.n, d: r.share - r.f.a[t - lag] / Q[t - lag].total * 100, a: r.a }; });
    ch.sort(function (a, b) { return b.d - a.d; });
    var up = ch.slice(0, 7), dn = ch.slice(-7).reverse();
    var lab = Q[t - lag].label;
    var f = function (x) { return { label: x.n, value: +x.d.toFixed(2), tip: "<b>" + esc(x.n) + "</b><br>Share change " + pp(x.d, 2) + " vs " + esc(lab) + "<br>AAUM " + crf(x.a) }; };
    var fmt = function (v) { return (v > 0 ? "+" : "") + v.toFixed(2) + " pp"; };
    PK.svgBars($("#aumGain"), up.map(f), { fmt: fmt, labelW: innerWidth < 500 ? 100 : 150, barH: 15, gap: 6 });
    PK.svgBars($("#aumLose"), dn.map(f), { fmt: fmt, labelW: innerWidth < 500 ? 100 : 150, barH: 15, gap: 6 });
    $("#aumV6").textContent = up[0].n + " gained " + up[0].d.toFixed(2) + " pp of market share since " + lab + (dn[0].d < 0 ? "; " + dn[0].n + " lost " + Math.abs(dn[0].d).toFixed(2) + " pp" : "");
  }
  function drawTopLines(rows) {
    var el = $("#aumC3"), Q = D.amc.quarters; if (!HAS || !PK.chart) { el.textContent = "Chart unavailable"; return; }
    el.classList.add("pk-skel");
    var top = rows.slice(0, 6), cols = ["#2FE3B5", "#5AA9F0", "#A78BFA", "#E0A64A", "#FF8A5C", "#8A9690"];
    PK.chart(el, { height: 280 }).then(function (ch) {
      el.classList.remove("pk-skel");
      var list = top.map(function (r, i) {
        var s = PK.lineSeries(ch, Q.map(function (q, k) { return r.f.a[k] != null ? { time: monthEnd(q.end), value: +(r.f.a[k] / q.total * 100).toFixed(2) } : null; }).filter(Boolean), { color: cols[i], title: "", width: 2 });
        return { series: s, label: r.n, color: cols[i] };
      });
      PK.legend(el, ch, list, function (v) { return v.toFixed(2) + "%"; });
      PK.rangeChips($("#aumR3"), ch, ["2Y", "3Y", "5Y", "Max"], { active: "Max" });
    }).catch(function () { el.classList.remove("pk-skel"); el.textContent = "Chart unavailable"; });
    var a = top[0], t = Q.length - 1;
    var s0 = a.f.a[0] != null ? a.f.a[0] / Q[0].total * 100 : null;
    $("#aumV7").textContent = "Top 6 fund houses by market share (quarterly AAUM). " + a.n + " moved from " + (s0 != null ? s0.toFixed(1) : "–") + "% in " + Q[0].label + " to " + a.share.toFixed(1) + "% in " + Q[t].label;
  }

  // ---------------------------------------------------------------- shell
  function build(el) {
    var M = D.months;
    el.innerHTML =
      '<div class="hero"><div><div class="eb">Mutual fund industry · AMFI monthly data</div><h1>Where India\'s fund money <em>sits and flows.</em></h1>' +
      '<div class="asof">Industry AUM as of <b>' + esc(mlong(M[M.length - 1])) + " " + M[M.length - 1].slice(0, 4) + "</b> month-end · " + M.length + " months from " + esc(ml(M[0])) + " · " + D.cats.length + " categories · " + D.amc.funds.filter(function (f) { return f.a[f.a.length - 1] != null; }).length + " fund houses (quarterly)</div></div><div class='live'><i></i><span>Checked daily</span></div></div>" +
      '<div class="pulse" id="aumK"></div>' +
      '<div class="pk-tabs" id="aumSub" style="margin:2px 0 14px"><button data-tab="ind">Industry AUM</button><button data-tab="flows">Category flows</button><button data-tab="amc">Fund houses</button></div>' +

      '<section data-panel="ind">' +
      '<div class="box"><h4><span id="aumV1">Industry AUM</span></h4><div class="sub">Month-end net assets under management, ₹ crore</div><div class="pk-range" id="aumR1"></div><div id="aumC1" class="aumch"></div>' +
      howto("Mint is the whole mutual fund industry's month-end AUM; blue is the equity-oriented part (large, mid, small, flexi, multi, sectoral/thematic, ELSS and similar). AUM rises with new money <b>and</b> with market prices, so a falling month is not always outflows: see the Category flows tab for the money actually added or withdrawn. Drag or pinch to zoom; long-press to read values.") +
      srcFoot("") + "</div>" +
      '<div class="box" style="margin-top:14px"><h4><span id="aumV2">Mix</span></h4><div class="chips" id="aumMixCh" style="margin:6px 0 8px"><button type="button" class="pk-chip on" data-m="g">By group</button><button type="button" class="pk-chip" data-m="e">Equity categories</button></div><div id="aumMixL"></div><div id="aumMix" class="aummix"></div>' +
      howto("Each column is one month, split into the share of AUM held by each group (or, in the Equity categories view, each category's share of equity AUM). Tap or hover a column for exact shares. Groups follow AMFI's own sections: Index &amp; ETFs combines index funds, equity/debt ETFs, gold and silver ETFs; Other covers solution-oriented, overseas fund-of-funds, close-ended and interval schemes. Categories are harmonised across AMFI's 2026 format change (for example Sectoral and Thematic are added together).") +
      srcFoot("") + "</div>" +
      "</section>" +

      '<section data-panel="flows" hidden>' +
      '<div class="box"><h4><span id="aumV3">Net inflows</span></h4><div class="bar" style="margin:4px 0 8px"><div class="grp"><span class="lbl">Show</span><select id="aumSel"></select></div></div><div class="sub">Monthly net inflow (funds mobilised minus redemptions), ₹ crore. Green is net money in, red is net money out.</div><div class="pk-range" id="aumR2"></div><div id="aumC2" class="aumch"></div>' +
      howto("Net inflow is the money investors put in minus the money they took out, before any change from market prices. It includes SIP, lump sums, switches between schemes and, for passive funds, creation/redemption by institutions. Arbitrage and liquid funds swing with corporate and treasury cash, so quarter-end months often show outflows there. The sentence above compares the latest month with the months before it.") +
      srcFoot("") + "</div>" +
      '<div class="box" style="margin-top:14px"><h4><span id="aumV4">Category flows</span></h4><div class="bar" style="margin:4px 0 8px"><div class="grp"><span class="lbl">Month</span><select id="aumMon"></select></div></div><div class="sub">Net inflow by category, ₹ crore. Tap a bar for AUM.</div><div id="aumB"></div>' +
      howto("Bars point right when a category took in more than it lost that month and left when redemptions won. Bar length compares categories within the chosen month; it does not say anything about a category's size.") +
      srcFoot("") + "</div>" +
      '<div class="box" style="margin-top:14px"><h4><span>Every category</span><small>latest month; sort by any column</small></h4><div id="aumCT"></div>' +
      srcFoot(". 12M net = sum of the last 12 monthly net flows.") + "</div>" +
      "</section>" +

      '<section data-panel="amc" hidden>' +
      '<div class="pulse" id="aumAK" style="margin-top:0"></div>' +
      '<div class="box"><h4><span id="aumV5">Fund houses</span></h4><div class="note" id="aumAn" style="margin-bottom:8px"></div><div id="aumAT"></div>' +
      howto("AAUM is a fund house's <b>average</b> AUM over the quarter, as reported to AMFI, in ₹ crore. Market share = its AAUM ÷ the industry's. QoQ, 6M and YoY compare with the previous quarter, two quarters ago and the same quarter a year ago. Rank Δ is places moved since the previous quarter. Fund houses that merged (L&amp;T into HSBC, IDBI into LIC, BNP Paribas into Baroda BNP Paribas) show reported figures only, so the acquirer's growth includes the merger.") +
      foot("Source: AMFI average AUM, fund-wise (quarterly), latest " + esc(D.amc.quarters[D.amc.quarters.length - 1].label) + ". AMFI publishes fund-house AUM quarterly, so there is no monthly fund-house series. Excludes domestic fund-of-funds.") + "</div>" +
      '<div class="split"><div class="box"><h4><span id="aumV6">Market-share movers</span></h4><div class="chips" id="aumShareCh" style="margin:6px 0 8px"></div><div class="lbl" style="margin-bottom:4px">Gained share</div><div id="aumGain"></div></div>' +
      '<div class="box"><h4><span>&nbsp;</span></h4><div class="lbl" style="margin:30px 0 4px">Lost share</div><div id="aumLose"></div></div></div>' +
      '<div class="box" style="margin-top:14px"><h4><span id="aumV7">Top fund houses</span></h4><div class="sub">Share of industry AAUM, % (quarterly)</div><div class="pk-range" id="aumR3"></div><div id="aumC3" class="aumch"></div>' +
      howto("Each line is one of today's six largest fund houses; a rising line means it is growing faster than the industry. Points are quarterly.") +
      foot("Source: AMFI average AUM, fund-wise (quarterly). Percentages are of the industry total reported by AMFI.") + "</div>" +
      "</section>" +
      '<div class="note" style="margin-top:12px">SIP flows: AMFI publishes monthly SIP contribution as a press release image rather than in the downloadable monthly report, so it is not shown here.</div>';
    $("#aumMixCh").onclick = function (e) { var b = e.target.closest("button"); if (!b) return; ST.mix = b.dataset.m; HAS && PK.haptic && PK.haptic("select"); drawMix(); };
    var done = {};
    var onTab = function (name) {
      ST.sub = name;
      if (done[name]) return; done[name] = 1;
      try { name === "ind" ? renderIndustry() : name === "flows" ? renderFlows() : renderAmc(); } catch (e) { console.warn("aum", name, e); }
    };
    if (HAS && PK.tabs) PK.tabs($("#aumSub"), { root: el, hash: false, storeKey: "sm_aum_sub", initial: "ind", onChange: function (n) { onTab(n); } });
    else { $$("#aumSub button").forEach(function (b) { b.onclick = function () { $$("[data-panel]", el).forEach(function (p) { p.hidden = p.dataset.panel !== b.dataset.tab; }); onTab(b.dataset.tab); }; }); }
    var cur = (HAS && PK.tabs) ? (($("#aumSub button.on, #aumSub [aria-selected=true]") || {}).dataset || {}).tab : "ind";
    onTab(cur || "ind");
  }
  function fail(el) { el.innerHTML = '<div class="box"><div class="empty">AMFI industry data unavailable (source unavailable or not built yet).</div></div>'; }
  var css = document.createElement("style");
  css.textContent = ".aum-how{margin-top:10px}.aum-how summary{cursor:pointer;color:var(--acc);font-size:12px;min-height:32px;display:flex;align-items:center}.aum-how .note{line-height:1.6;padding:4px 0 2px}" +
    ".aum-src{font-size:11px;color:var(--dim);margin-top:8px}.aumch{width:100%;min-height:280px;position:relative}.aummix{width:100%}" +
    ".aum-leg{display:flex;flex-wrap:wrap;gap:6px 12px;font-size:11.5px;color:var(--muted);margin:2px 0 6px}.aum-leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}" +
    "#t-aum .hero{display:flex}#t-aum .pk-tabs{max-width:100%;overflow-x:auto}#t-aum .pk-range{margin:2px 0 8px}#t-aum select{min-height:36px}" +
    "#t-aum .pk-tablewrap{max-height:70vh}@keyframes aumgrow{from{opacity:0}to{opacity:1}}" +
    "@media (max-width:760px){#t-aum .pulse{grid-template-columns:repeat(2,minmax(0,1fr))}#t-aum .pk-chip,#t-aum button{min-height:40px}}";
  document.head.appendChild(css);

  window.AUMUI = {
    render: function () {
      var el = $("#t-aum");
      var ft = $("footer.ft span:last-child");
      if (ft) ft.textContent = "Source: AMFI monthly report (category AUM, net inflows, folios) and AMFI average AUM fund-wise (quarterly)";
      if (ST.built) return;
      if (!window.AUM) el.innerHTML = '<div class="skel" style="height:90px;margin-bottom:14px"></div><div class="skel"></div>';
      needData().then(function () {
        if (!window.AUM || !AUM.months) return fail(el);
        D = window.AUM; ST.built = true;
        try { build(el); } catch (e) { console.warn("aum build", e); fail(el); }
      }).catch(function () { fail(el); });
    }
  };
})();
