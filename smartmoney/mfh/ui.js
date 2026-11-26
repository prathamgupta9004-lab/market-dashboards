/* "MF holdings" tab for Smart Money: every mutual fund scheme holding a stock, grouped by fund house, plus the month's most bought / sold stocks.
   Data: mfh/index.js (window.MFHI: one row per stock, built by SmartMoney/mfh_build.py) and mfh/s/<SYMBOL>.js (window.MFH[sym]: fund houses -> schemes),
   both loaded lazily the first time the tab opens / a stock is picked. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var HAS = !!window.PK;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var ml = function (ym) { return ym ? MON[+ym.slice(5, 7) - 1] + " " + ym.slice(0, 4) : "–"; };
  var ok = function (v) { return v != null && isFinite(v); };
  var num = function (v, d) { return !ok(v) ? "–" : Number(v).toLocaleString("en-IN", { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 }); };
  var sgn = function (v, d) { return !ok(v) ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + num(Math.abs(v), d); };
  var crf = function (v) { if (!ok(v)) return "–"; var a = Math.abs(v); return (v < 0 ? "−" : "") + "₹" + num(a, a < 100 ? 1 : 0) + " Cr"; };
  var sh = function (v) { if (!ok(v)) return "–"; var a = Math.abs(v), s = v < 0 ? "−" : ""; return s + (a >= 1e7 ? num(a / 1e7, 2) + " Cr" : a >= 1e5 ? num(a / 1e5, 2) + " L" : num(a)); };
  var ssh = function (v) { return !ok(v) ? "–" : (v > 0 ? "+" : "") + sh(v); };
  var cls = function (v) { return !ok(v) || v === 0 ? "" : v > 0 ? "up" : "dn"; };
  var REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var ST = { built: false, view: "A", sub: "look", sym: null, shard: null, mode: "house", sortKey: "val", sortDir: "desc", open: {}, q: "" };
  var IDX, BY = {}, mt = null, mt2 = null;
  var STAT = { N: ["New", "up"], A: ["Added", "up"], T: ["Trimmed", "dn"], X: ["Exited", "dn"], S: ["Same", "dim"] };

  function load(src, cacheKey) {
    return new Promise(function (res, rej) {
      var s = document.createElement("script"); s.src = src + (cacheKey ? "?v=" + cacheKey : ""); s.onload = res; s.onerror = rej; document.head.appendChild(s);
    });
  }
  var idxP = null;
  function needIdx() { if (!idxP) idxP = load("mfh/index.js", Math.floor(Date.now() / 3600000)); return idxP; }
  function shardP(sym) {
    window.MFH = window.MFH || {};
    if (MFH[sym]) return Promise.resolve(MFH[sym]);
    return load("mfh/s/" + encodeURIComponent(sym.replace(/[^A-Za-z0-9_-]/g, "_")) + ".js", IDX.built.replace(/\W/g, "")).then(function () { return MFH[sym] || null; });
  }
  function howto(t) { return '<details class="aum-how"><summary>How to read this</summary><div class="note">' + t + "</div></details>"; }
  function foot(t) { return '<div class="aum-src">' + t + "</div>"; }
  function kpis(el, items) {
    el.innerHTML = items.map(function (k, i) {
      return '<div class="pk" style="animation-delay:' + i * 45 + 'ms"><div class="l">' + esc(k[0]) + '</div><div class="v ' + (k[3] || "") + '" data-k="' + i + '">–</div><div class="s">' + esc(k[2]) + "</div></div>";
    }).join("");
    items.forEach(function (k, i) {
      var e = el.querySelector('[data-k="' + i + '"]'), f = k[4] || function (v) { return num(v); };
      if (HAS && PK.countUp && !REDUCED && ok(k[1]) && k[5] !== false) { try { PK.countUp(e, k[1], { fmt: f }); return; } catch (x) { } }
      e.textContent = ok(k[1]) ? f(k[1]) : "–";
    });
  }

  // ---------------------------------------------------------------- index helpers
  var C = {};
  function field(r, k, view) {
    if (view === "A") return r[C[k + "A"]]; if (view === "P") return r[C[k + "P"]];
    var a = r[C[k + "A"]], p = r[C[k + "P"]]; return (a || 0) + (p || 0);
  }
  function viewName(v) { return v === "A" ? "active funds" : v === "P" ? "index funds, ETFs and FoFs" : "all funds"; }

  // ---------------------------------------------------------------- stock lookup
  function suggest(q) {
    q = q.trim().toLowerCase(); if (!q) return [];
    var out = [];
    IDX.stocks.forEach(function (r) {
      var s = r[0].toLowerCase(), n = r[1].toLowerCase(), sc = s === q ? 0 : s.indexOf(q) === 0 ? 1 : n.indexOf(q) === 0 ? 2 : s.indexOf(q) >= 0 ? 3 : n.indexOf(q) >= 0 ? 4 : 9;
      if (sc < 9) out.push([sc, -(r[3] || 0), r]);
    });
    out.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    return out.slice(0, 8).map(function (x) { return x[2]; });
  }
  function drawSuggest() {
    var box = $("#mfhSug"), q = $("#mfhQ").value, L = suggest(q);
    if (!q.trim()) { box.innerHTML = ""; box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = L.length ? L.map(function (r) {
      return '<button type="button" class="mfh-sg" data-s="' + esc(r[0]) + '"><b>' + esc(r[0]) + "</b> <span>" + esc(r[1]) + "</span><i>" + num(r[4]) + " fund houses</i></button>";
    }).join("") : '<div class="mfh-none">No mutual fund in the tracked fund houses holds a stock matching “' + esc(q) + "”.</div>";
  }
  function pick(sym, noHash) {
    ST.sym = sym; ST.open = {}; ST.shard = null;
    var r = BY[sym]; $("#mfhQ").value = r ? r[1] + " (" + sym + ")" : sym; $("#mfhSug").hidden = true;
    if (HAS && PK.haptic) PK.haptic("select");
    if (!noHash) { try { history.replaceState(null, "", "#tab=mfh&s=" + encodeURIComponent(sym)); } catch (e) { } }
    $("#mfhOut").innerHTML = '<div class="skel" style="height:90px;margin-bottom:12px"></div><div class="skel"></div>';
    shardP(sym).then(function (d) { if (ST.sym !== sym) return; ST.shard = d; drawStock(); }).catch(function () { if (ST.sym !== sym) return; ST.shard = null; drawStock(); });
  }

  // rows of the shard under the Active/Passive/All switch
  function houses() {
    var d = ST.shard, V = ST.view, out = [];
    d.a.forEach(function (a) {
      var rows = a[3].filter(function (r) { return V === "all" ? true : r[1] === V; }).map(function (r) {
        return { sch: r[0], typ: r[1], cat: r[2], sh: r[3], val: r[4], pct: r[5], dq: r[6], st: r[7], prev: r[8], amc: a[0], asof: a[1], part: a[2] };
      });
      if (!rows.length) return;
      var live = rows.filter(function (x) { return x.sh > 0; }), cmp = rows.filter(function (x) { return x.st; });
      var h = { amc: a[0], asof: a[1], part: a[2], rows: rows, n: live.length, sh: 0, val: 0, dq: null, maxpct: null, prev: 0 };
      live.forEach(function (x) { h.sh += x.sh; h.val += x.val || 0; if (ok(x.pct) && (h.maxpct == null || x.pct > h.maxpct)) h.maxpct = x.pct; });
      if (cmp.length) { h.dq = 0; cmp.forEach(function (x) { h.dq += x.dq || 0; h.prev += x.sh - (x.dq || 0); }); }
      if (h.n || cmp.some(function (x) { return x.st === "X"; })) out.push(h);
    });
    return out;
  }
  function V(v) { return v === "A" ? "A" : v === "P" ? "P" : "all"; }

  function drawStock() {
    var el = $("#mfhOut"), d = ST.shard, sym = ST.sym, r = BY[sym];
    if (!d) { el.innerHTML = '<div class="box"><div class="note">No mutual fund scheme in the tracked fund houses holds <b>' + esc(sym) + "</b> in its latest monthly portfolio, or the data could not be loaded.</div></div>"; return; }
    var H = houses(), tot = { sh: 0, val: 0, dq: 0, prev: 0, ns: 0, cmp: 0 };
    H.forEach(function (h) { tot.sh += h.sh; tot.val += h.val; tot.ns += h.n; if (h.dq != null) { tot.dq += h.dq; tot.prev += h.prev; tot.cmp++; } });
    var pe = ok(d.so) && d.so > 0 ? tot.sh / d.so * 100 : null, mom = tot.prev > 0 ? tot.dq / tot.prev * 100 : null;
    var dv = ok(d.px) ? tot.dq * d.px / 1e7 : null;
    var vt;
    if (!H.length) vt = esc(d.n) + " has no " + (ST.view === "A" ? "active" : ST.view === "P" ? "passive" : "") + " mutual fund holders in the latest portfolios";
    else vt = esc(d.n) + " is held by <b>" + H.length + " fund houses</b> across <b>" + num(tot.ns) + " schemes</b>" + (pe != null ? ", owning " + pe.toFixed(2) + "% of the company" : "") +
      (mom != null ? "; funds " + (mom > 0.05 ? "added " : mom < -0.05 ? "trimmed " : "held steady, net ") + (Math.abs(mom) > 0.05 ? Math.abs(mom).toFixed(1) + "% " : "") + "versus last month" : "");
    el.innerHTML = '<div class="pulse" id="mfhK"></div><div class="box"><h4><span class="mfh-vt">' + vt + '</span><small>' + esc(d.s) + (r && r[2] ? " · " + esc(r[2]) : "") + (HAS && PK.badges ? " " + PK.badges(d.s) : "") + "</small></h4>" +
      '<div class="mfh-bar"><div class="pk-chips" id="mfhMode"><button type="button" class="pk-chip' + (ST.mode === "house" ? " on" : "") + '" data-m="house">By fund house</button><button type="button" class="pk-chip' + (ST.mode === "flat" ? " on" : "") + '" data-m="flat">All schemes</button></div>' +
      '<button type="button" class="pk-btn" id="mfhCsv">Download CSV</button></div><div id="mfhTbl"></div>' +
      howto("Each row is a fund house; tap it to open the individual schemes. <b>% of fund</b> is the stock's weight in that scheme's net assets (the fund-house row shows its largest scheme). <b>Change</b> compares each scheme's shares with its own previous month-end portfolio (split and bonus adjusted): <b>New</b> = not held last month, <b>Added/Trimmed</b> = share count moved by more than 0.5%, <b>Exited</b> = sold out, <b>Same</b> = unchanged. Funds that publish top holdings only (marked *) do not show a change. Active = actively managed schemes (arbitrage funds included); passive = index funds, ETFs and fund-of-funds. Each fund house shows its latest month-end file, so the as-on month can differ between fund houses.") +
      foot("Source: official AMC monthly portfolio disclosures (month-end), ISIN mapped to NSE symbols. Shares outstanding and price: NSE. Educational only, not investment advice. Total value " + crf(tot.val) + ".") + "</div>";
    kpis($("#mfhK"), [
      ["Fund houses", H.length, "holding " + esc(d.s) + " · " + viewName(ST.view), "", null],
      ["Schemes", tot.ns, "separate mutual fund schemes", "", null],
      ["Shares held", tot.sh, ok(pe) ? pe.toFixed(2) + "% of shares outstanding" : "shares outstanding n/a", "", sh],
      ["Market value", tot.val, "at month-end prices", "", crf],
      ["Change vs last month", mom, ok(dv) ? ssh(tot.dq) + " shares · " + (dv >= 0 ? "+" : "−") + crf(Math.abs(dv)).replace("−", "") : "no comparable schemes", cls(mom), function (v) { return sgn(v, 1) + "%"; }]
    ]);
    $$("#mfhMode button").forEach(function (b) { b.onclick = function () { ST.mode = b.dataset.m; ST.sortKey = ST.mode === "house" ? "val" : "val"; ST.sortDir = "desc"; drawStock(); if (HAS && PK.haptic) PK.haptic("select"); }; });
    $("#mfhCsv").onclick = function () { csv(H); };
    drawTable(H);
  }

  // ---------------------------------------------------------------- table (fund houses expandable)
  function sortRows(a, key, dir, num_) {
    var m = dir === "asc" ? 1 : -1;
    return a.slice().sort(function (x, y) {
      var p = x[key], q = y[key];
      if (typeof p === "string" || typeof q === "string") { return m * String(p || "").localeCompare(String(q || "")); }
      if (!ok(p) && !ok(q)) return 0; if (!ok(p)) return 1; if (!ok(q)) return -1; return m * (p - q);
    });
  }
  function chg(x) {
    if (x.st === "") return '<span class="dim">–</span>';
    var s = STAT[x.st];
    return '<span class="mfh-st ' + s[1] + '">' + s[0] + "</span>" + (x.st === "S" ? "" : '<span class="sub ' + cls(x.dq) + '">' + ssh(x.dq) + "</span>");
  }
  function drawTable(H) {
    var el = $("#mfhTbl"); if (!el) return;
    if (!H.length) { el.innerHTML = '<div class="note" style="padding:8px 0">Nothing to show for this selection.</div>'; return; }
    var key = ST.sortKey, dir = ST.sortDir;
    var heads = ST.mode === "house" ?
      [["amc", "Fund house", "l"], ["n", "Schemes", ""], ["maxpct", "% of fund (max)", ""], ["sh", "Shares", "c-sh"], ["val", "Value", ""], ["dq", "Change", ""]] :
      [["sch", "Scheme", "l"], ["pct", "% of fund", ""], ["sh", "Shares", "c-sh"], ["val", "Value", ""], ["dq", "Change", ""]];
    var th = heads.map(function (h) {
      return '<th class="' + (h[2] || "") + (key === h[0] ? " on" : "") + '" data-k="' + h[0] + '" role="button" tabindex="0">' + h[1] + (key === h[0] ? (dir === "asc" ? " ▲" : " ▼") : "") + "</th>";
    }).join("");
    var body = "";
    if (ST.mode === "house") {
      sortRows(H, key, dir).forEach(function (h) {
        var o = ST.open[h.amc];
        body += '<tr class="mfh-h' + (o ? " open" : "") + '" data-a="' + esc(h.amc) + '" tabindex="0" role="button" aria-expanded="' + (o ? "true" : "false") + '"><td class="l"><span class="mfh-car">' + (o ? "▾" : "▸") + "</span> " + esc(h.amc) + (h.part ? ' <span class="dim" title="This fund house publishes top holdings only">*</span>' : "") + '<span class="sub">as on ' + esc(ml(h.asof)) + "</span></td><td>" + h.n + "</td><td>" + (ok(h.maxpct) ? h.maxpct.toFixed(2) + "%" : "–") + '</td><td class="c-sh">' + sh(h.sh) + "</td><td>" + crf(h.val) + '<span class="sub mob">' + sh(h.sh) + " shares</span></td><td>" +
          (h.dq == null ? '<span class="dim">–</span>' : '<span class="' + cls(h.dq) + '">' + ssh(h.dq) + "</span>") + "</td></tr>";
        if (o) {
          var rk = key === "amc" || key === "n" || key === "maxpct" ? "val" : key === "sh" ? "sh" : key === "dq" ? "dq" : "val";
          sortRows(h.rows.map(function (x) { return x; }), rk === "dq" ? "dq" : rk, dir).forEach(function (x) { body += schemeRow(x, false); });
        }
      });
    } else {
      var flat = [];
      H.forEach(function (h) { h.rows.forEach(function (x) { flat.push(x); }); });
      sortRows(flat, key === "amc" || key === "n" || key === "maxpct" ? "val" : key, dir).slice(0, 600).forEach(function (x) { body += schemeRow(x, true); });
    }
    el.innerHTML = '<div class="mfh-wrap"><table class="mfh-t"><thead><tr>' + th + "</tr></thead><tbody>" + body + "</tbody></table></div>" +
      (ST.mode === "flat" ? '<div class="dim" style="font-size:11.5px;margin-top:6px">Showing up to 600 schemes; the CSV has all of them.</div>' : "");
    $$("th[data-k]", el).forEach(function (t) {
      var go = function () { var k = t.dataset.k; if (ST.sortKey === k) ST.sortDir = ST.sortDir === "desc" ? "asc" : "desc"; else { ST.sortKey = k; ST.sortDir = k === "amc" || k === "sch" ? "asc" : "desc"; } if (HAS && PK.haptic) PK.haptic("select"); drawTable(H); };
      t.onclick = go; t.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } };
    });
    $$("tr.mfh-h", el).forEach(function (t) {
      var go = function () { ST.open[t.dataset.a] = !ST.open[t.dataset.a]; if (HAS && PK.haptic) PK.haptic("tap"); drawTable(H); };
      t.onclick = go; t.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } };
    });
  }
  function schemeRow(x, flat) {
    return '<tr class="mfh-s' + (x.sh <= 0 ? " gone" : "") + '"><td class="l">' + (flat ? "" : '<span class="mfh-ind"></span>') + esc(x.sch) + ' <span class="mfh-tag ' + (x.typ === "P" ? "p" : "a") + '">' + (x.typ === "P" ? "Passive" : "Active") + '</span><span class="sub">' + (flat ? esc(x.amc) + " · " : "") + esc(x.cat) + "</span></td>" +
      (flat ? "" : "<td></td>") + "<td>" + (x.sh > 0 && ok(x.pct) ? x.pct.toFixed(2) + "%" : "–") + '</td><td class="c-sh">' + (x.sh > 0 ? sh(x.sh) : "–") + "</td><td>" + (x.sh > 0 ? crf(x.val) : "–") + (x.sh > 0 ? '<span class="sub mob">' + sh(x.sh) + " shares</span>" : "") + "</td><td>" + chg(x) + "</td></tr>";
  }
  function csv(H) {
    var d = ST.shard, rows = [["Symbol", "Company", "Fund house", "Scheme", "Type", "Category", "As on (month)", "Shares", "Value (Rs Cr)", "% of fund", "Change in shares", "Status", "Previous shares (split adj.)"]];
    H.forEach(function (h) { h.rows.forEach(function (x) { rows.push([d.s, d.n, x.amc, x.sch, x.typ === "P" ? "Passive" : "Active", x.cat, x.asof, x.sh, x.val, x.pct, x.dq == null ? "" : x.dq, x.st ? STAT[x.st][0] : "", x.prev]); }); });
    var text = "﻿" + rows.map(function (r) { return r.map(function (c) { c = c == null ? "" : String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(","); }).join("\r\n");
    if (HAS && PK.download) PK.download("mf_holdings_" + d.s + ".csv", text, "text/csv;charset=utf-8"); else { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" })); a.download = "mf_holdings_" + d.s + ".csv"; a.click(); }
  }

  // ---------------------------------------------------------------- most bought / sold
  function moverRows() {
    return IDX.stocks.map(function (r) {
      var dq = field(r, "dq", ST.view), dv = field(r, "dv", ST.view), s0 = field(r, "sh", ST.view), v0 = field(r, "val", ST.view);
      return { sym: r[0], name: r[1], sector: r[2], mcap: r[3], held: r[4], sh: s0, val: v0, pctEq: r[8], dq: dq, dv: dv, buy: field(r, "buy", ST.view), sell: field(r, "sell", ST.view),
        chgp: s0 - dq > 0.02 * s0 ? dq / (s0 - dq) * 100 : null, isnew: s0 > 0 && s0 - dq <= 0.02 * s0 };
    }).filter(function (x) { return x.sh > 0 || x.dq; });
  }
  function drawMovers() {
    var el = $("#mfhM"); if (!el) return;
    var rows = moverRows(), bt = rows.filter(function (x) { return x.dv > 0; }).sort(function (a, b) { return b.dv - a.dv; }), st = rows.filter(function (x) { return x.dv < 0; }).sort(function (a, b) { return a.dv - b.dv; });
    var fb = bt.filter(function (x) { return !HAS || !window.PK_UNIVERSE || PK.capOK(x.sym); }), fs = st.filter(function (x) { return !HAS || !window.PK_UNIVERSE || PK.capOK(x.sym); });
    var T = function (L, nm) { return L.length ? '<b>' + esc(L[0].name) + "</b> led (" + crf(Math.abs(L[0].dv)) + ")" : "no " + nm; };
    $("#mfhMV").innerHTML = "Funds' biggest " + (fb.length ? "net buy" : "move") + ": " + T(fb, "net buying") + (fs.length ? "; biggest net sell: <b>" + esc(fs[0].name) + "</b> (" + crf(Math.abs(fs[0].dv)) + ")" : "");
    var cols = [
      { key: "name", label: "Stock", align: "l", fmt: function (v, r) { return '<b class="mfh-link" data-s="' + esc(r.sym) + '">' + esc(r.name) + "</b>" + (HAS && PK.badges ? " " + PK.badges(r.sym, { max: 2 }) : "") + '<span class="sub">' + esc(r.sym) + (r.sector ? " · " + esc(r.sector) : "") + "</span>"; }, csvVal: function (r) { return r.sym; } },
      { key: "dv", label: "Net buying ₹ Cr", num: true, fmt: function (v) { return '<span class="' + cls(v) + '">' + sgn(v, v && Math.abs(v) < 100 ? 1 : 0) + "</span>"; } },
      { key: "dq", label: "Δ shares", num: true, fmt: function (v) { return '<span class="' + cls(v) + '">' + ssh(v) + "</span>"; } },
      { key: "chgp", label: "Δ %", num: true, fmt: function (v, r) { return ok(v) ? '<span class="' + cls(v) + '">' + sgn(v, 1) + "%</span>" : r.isnew ? '<span class="up">new</span>' : "–"; } },
      { key: "buy", label: "Schemes buying", num: true, fmt: function (v) { return v ? '<span class="up">' + v + "</span>" : "0"; } },
      { key: "sell", label: "Schemes selling", num: true, fmt: function (v) { return v ? '<span class="dn">' + v + "</span>" : "0"; } },
      { key: "held", label: "Fund houses", num: true },
      { key: "val", label: "MF value ₹ Cr", num: true, fmt: function (v) { return num(v, 0); } },
      { key: "pctEq", label: "MF % of co.", num: true, fmt: function (v) { return ok(v) ? v.toFixed(2) + "%" : "–"; } }
    ];
    var sub = ST.moveSide === "sold";
    var data = sub ? st : bt;
    if (HAS && PK.table) {
      if (mt) { try { mt.destroy(); } catch (e) { } mt = null; }
      el.innerHTML = "";
      mt = PK.table(el, { columns: cols, rows: data, sortKey: "dv", sortDir: sub ? "asc" : "desc", search: true, pageSize: 25, csvName: "mf_" + (sub ? "most_sold" : "most_bought"), tvExport: true, symbolKey: "sym",
        capKey: window.PK_UNIVERSE ? "sym" : undefined, countLabel: "stocks", placeholder: "Search a stock", rowClick: function (r) { openStock(r.sym); } });
      $$(".mfh-link", el).forEach(function (a) { a.onclick = function (e) { e.stopPropagation(); openStock(a.dataset.s); }; });
    } else {
      el.innerHTML = '<div class="note">Table kit unavailable.</div>';
    }
  }
  function openStock(sym) { ST.sub = "look"; if (mt2) mt2.set("look"); pick(sym); window.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" }); }

  // ---------------------------------------------------------------- build
  function build(el) {
    var A = IDX.amcs, newest = IDX.months[IDX.months.length - 1], npart = A.filter(function (a) { return a[2]; }).length;
    el.innerHTML =
      '<div class="hero"><div><div class="eb">Mutual funds · holdings by scheme</div><h1>Which funds own a stock, <em>scheme by scheme.</em></h1>' +
      '<div class="asof">Latest month-end portfolios to <b>' + esc(ml(newest)) + "</b> · " + A.length + " fund houses · " + num(IDX.stocks.length) + " stocks held" + (npart ? " · " + npart + " publish top holdings only" : "") + '</div></div></div>' +
      '<div class="mfh-bar" style="margin:0 0 12px"><div class="pk-chips" id="mfhView"><button type="button" class="pk-chip on" data-v="A">Active</button><button type="button" class="pk-chip" data-v="P">Passive</button><button type="button" class="pk-chip" data-v="all">All</button></div>' +
      '<span class="dim" style="font-size:12px">Passive = index funds, ETFs, fund-of-funds</span></div>' +
      '<div class="pk-tabs" id="mfhSub" style="margin:2px 0 14px"><button data-tab="look">Stock lookup</button><button data-tab="move">Most bought / sold</button><button data-tab="cov">Coverage</button></div>' +
      '<section data-panel="look"><div class="box mfh-find"><label for="mfhQ" class="lbl">Find a stock</label><div class="mfh-sw"><input id="mfhQ" type="search" autocomplete="off" placeholder="Company name or NSE symbol, e.g. Reliance" aria-label="Search a stock"><div id="mfhSug" class="mfh-sug" hidden></div></div></div>' +
      '<div id="mfhOut"><div class="box"><div class="note">Pick a stock to see every fund house and scheme that holds it, how much of each fund it makes up, and whether they bought or sold last month.</div><div class="mfh-quick" id="mfhQuick"></div></div></div></section>' +
      '<section data-panel="move" hidden><div class="box"><h4><span id="mfhMV">Most bought and sold</span><small>net share change vs the previous month-end, valued at month-end price</small></h4>' +
      '<div class="mfh-bar"><div class="pk-chips" id="mfhSide"><button type="button" class="pk-chip on" data-s="bought">Most bought</button><button type="button" class="pk-chip" data-s="sold">Most sold</button></div><span class="dim" id="mfhMN" style="font-size:12px"></span></div><div id="mfhM"></div>' +
      howto("Net buying adds up, for every scheme that filed a portfolio in both months, the change in shares held, valued at the latest month-end price. It is not the same as fund flows: schemes also buy and sell because investors put money in or take it out. Arbitrage funds are counted under Active but their buying is hedged with futures. Tap a stock to see which schemes did it. Use the market-cap filter in the header to narrow the list; fund houses that publish top holdings only are left out of the change figures.") +
      foot("Source: official AMC monthly portfolio disclosures, month-end. Each fund house uses its latest file, so the comparison month can differ slightly between fund houses. Educational only, not investment advice.") + "</div></section>" +
      '<section data-panel="cov" hidden><div class="box"><h4><span>Fund-house coverage</span><small>' + A.length + " fund houses parsed</small></h4><div id=\"mfhCov\"></div></div></section>";
    var cov = IDX.coverage || {};
    $("#mfhCov").innerHTML = '<div class="mfh-wrap"><table class="mfh-t"><thead><tr><th class="l">Fund house</th><th>Latest month</th><th>Schemes</th><th class="l">Note</th></tr></thead><tbody>' +
      A.map(function (a) { return '<tr><td class="l">' + esc(a[0]) + "</td><td>" + esc(ml(a[1])) + "</td><td>" + a[3] + '</td><td class="l dim">' + (a[2] ? "Top holdings only (factsheet): no change shown" : "Full portfolio") + "</td></tr>"; }).join("") + "</tbody></table></div>" +
      ((cov.skipped && cov.skipped.length) ? '<h4 style="margin:14px 0 6px;font-size:13px">Not covered yet</h4><div class="mfh-wrap"><table class="mfh-t"><tbody>' + cov.skipped.map(function (s) { return '<tr><td class="l">' + esc(s[0]) + '</td><td class="l dim">' + esc(s[1]) + "</td></tr>"; }).join("") + "</tbody></table></div>" : "") +
      foot("Fund houses are added one at a time from each AMC's own disclosure page; a file that is blocked or cannot be parsed is skipped and listed here. Fortnightly files are not used.");
    // quick picks: biggest MF holdings
    $("#mfhQuick").innerHTML = '<span class="dim" style="font-size:12px">Popular:</span> ' + IDX.stocks.slice().sort(function (a, b) { return (b[7] || 0) - (a[7] || 0); }).slice(0, 8).map(function (r) { return '<button type="button" class="pk-chip" data-s="' + esc(r[0]) + '">' + esc(r[0]) + "</button>"; }).join(" ");
    $$("#mfhQuick button").forEach(function (b) { b.onclick = function () { pick(b.dataset.s); }; });
    $$("#mfhView button").forEach(function (b) { b.onclick = function () { ST.view = b.dataset.v; $$("#mfhView button").forEach(function (x) { x.classList.toggle("on", x === b); }); if (HAS && PK.haptic) PK.haptic("select"); if (ST.sub === "look" && ST.shard) drawStock(); else if (ST.sub === "move") drawMovers(); }; });
    $$("#mfhSide button").forEach(function (b) { b.onclick = function () { ST.moveSide = b.dataset.s; $$("#mfhSide button").forEach(function (x) { x.classList.toggle("on", x === b); }); if (HAS && PK.haptic) PK.haptic("select"); drawMovers(); }; });
    var q = $("#mfhQ");
    q.oninput = drawSuggest; q.onfocus = function () { q.select(); drawSuggest(); };
    q.onkeydown = function (e) { if (e.key === "Enter") { var L = suggest(q.value); if (L.length) pick(L[0][0]); } else if (e.key === "Escape") { $("#mfhSug").hidden = true; } };
    $("#mfhSug").onclick = function (e) { var b = e.target.closest("[data-s]"); if (b) pick(b.dataset.s); };
    document.addEventListener("click", function (e) { var s = $("#mfhSug"); if (s && !e.target.closest(".mfh-sw")) s.hidden = true; });
    ST.moveSide = "bought";
    if (HAS && PK.tabs) mt2 = PK.tabs($("#mfhSub"), { root: $("#t-mfh"), initial: "look", hash: false, onChange: function (n) { ST.sub = n; if (n === "move") drawMovers(); } });
    var hs = (location.hash.match(/[#&]s=([^&]+)/) || [])[1];
    if (hs) { hs = decodeURIComponent(hs); if (BY[hs]) pick(hs, true); }
    document.addEventListener("pk:cap", function () { if (ST.sub === "move" && $("#t-mfh").classList.contains("on")) drawMovers(); });
  }

  var css = document.createElement("style");
  css.textContent = ".aum-how{margin-top:10px}.aum-how summary{cursor:pointer;color:var(--acc);font-size:12px;min-height:32px;display:flex;align-items:center}.aum-how .note{line-height:1.6;padding:4px 0 2px}" +
    ".aum-src{font-size:11px;color:var(--dim);margin-top:8px}#t-mfh .hero{display:flex}#t-mfh .pk-tabs{max-width:100%;overflow-x:auto}" +
    ".mfh-bar{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:space-between;margin:6px 0 10px}.mfh-bar .pk-chips{display:flex;flex-wrap:wrap;gap:6px}" +
    ".mfh-find .lbl{display:block;font-size:12px;color:var(--muted);margin-bottom:6px}.mfh-sw{position:relative}" +
    "#mfhQ{width:100%;box-sizing:border-box;min-height:44px;border-radius:12px;border:1px solid var(--line2);background:var(--card);color:var(--text);padding:0 14px;font:inherit;font-size:16px}#mfhQ:focus{outline:2px solid var(--acc);outline-offset:1px}" +
    ".mfh-sug{position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:30;background:#08130F;border:1px solid var(--line2);border-radius:12px;box-shadow:0 12px 30px rgba(0,0,0,.5);overflow:hidden}" +
    ".mfh-sg{display:flex;align-items:baseline;gap:8px;width:100%;text-align:left;border:0;border-bottom:1px solid var(--line);background:transparent;color:var(--text);padding:10px 14px;min-height:44px;font:inherit;cursor:pointer}.mfh-sg:hover,.mfh-sg:focus{background:rgba(47,227,181,.08)}" +
    ".mfh-sg span{color:var(--muted);font-size:12.5px;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mfh-sg i{font-style:normal;color:var(--dim);font-size:11.5px;white-space:nowrap}.mfh-none{padding:12px 14px;color:var(--muted);font-size:13px}" +
    ".mfh-quick{margin-top:10px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}#mfhOut .box{margin-bottom:12px}.mfh-vt{font-size:15px;line-height:1.35}" +
    ".mfh-wrap{width:100%;overflow-x:auto;max-height:70vh;overflow-y:auto;-webkit-overflow-scrolling:touch}.mfh-t{width:100%;border-collapse:collapse;font-size:13px}" +
    ".mfh-t th,.mfh-t td{padding:9px 8px;border-bottom:1px solid var(--line);text-align:right;vertical-align:top}.mfh-t th.l,.mfh-t td.l{text-align:left}" +
    ".mfh-t th{position:sticky;top:0;background:#08130F;color:var(--muted);font-weight:500;font-size:11px;text-transform:uppercase;letter-spacing:.04em;cursor:pointer;white-space:nowrap;z-index:1}.mfh-t th.on{color:var(--acc)}" +
    ".mfh-t td .sub{display:block;font-size:11px;color:var(--dim);margin-top:2px;font-weight:400}.mfh-t .sub.mob{display:none}.mfh-h{cursor:pointer}.mfh-h:hover{background:rgba(47,227,181,.06)}.mfh-h.open{background:rgba(47,227,181,.05)}" +
    ".mfh-car{color:var(--acc);display:inline-block;width:14px}.mfh-s td{background:rgba(255,255,255,.02)}.mfh-s.gone td{opacity:.6}.mfh-ind{display:inline-block;width:16px}" +
    ".mfh-tag{font-size:10px;border-radius:999px;padding:1px 7px;border:1px solid var(--line2);color:var(--muted);vertical-align:1px}.mfh-tag.p{color:#5AA9F0;border-color:rgba(90,169,240,.5)}.mfh-tag.a{color:var(--acc);border-color:rgba(47,227,181,.4)}" +
    ".mfh-st{font-size:11.5px;font-weight:600}.mfh-st.up,.mfh-t .up{color:var(--acc)}.mfh-st.dn,.mfh-t .dn{color:var(--dn,#FF5C6C)}.mfh-t .dim,.mfh-st.dim{color:var(--dim)}" +
    ".mfh-link{cursor:pointer}.mfh-link:hover{color:var(--acc)}" +
    "@media (max-width:760px){#t-mfh .pulse{grid-template-columns:repeat(2,minmax(0,1fr))}#t-mfh .pk-chip,#t-mfh button{min-height:40px}.mfh-t .c-sh{display:none}.mfh-t .sub.mob{display:block}.mfh-t{font-size:12.5px}.mfh-t th,.mfh-t td{padding:9px 5px}}";
  document.head.appendChild(css);

  window.MFHUI = {
    render: function () {
      var el = $("#t-mfh"), ft = $("footer.ft span:last-child");
      if (ft) ft.textContent = "Source: official AMC monthly portfolio disclosures (month-end), AMFI scheme categories, NSE prices and shares outstanding";
      if (ST.built) { if (ST.sub === "move") drawMovers(); return; }
      if (!window.MFHI) el.innerHTML = '<div class="skel" style="height:90px;margin-bottom:14px"></div><div class="skel"></div>';
      needIdx().then(function () {
        IDX = window.MFHI; if (!IDX || !IDX.stocks) throw 0;
        IDX.cols.forEach(function (c, i) { C[c] = i; });
        IDX.stocks.forEach(function (r) { BY[r[0]] = r; });
        ST.built = true; build(el);
      }).catch(function () { el.innerHTML = '<div class="box"><div class="note">MF holdings data could not be loaded right now. It will be back after the next nightly update.</div></div>'; });
    },
    open: function (sym) { if (ST.built) pick(sym); }
  };
})();
