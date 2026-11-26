/* Market Cycles page. Data: window.MC (data.js), lazy window.MC_H (hist.js) and window.MC_S (stocks.js). */
(function () {
  'use strict';
  var D = window.MC, HAS = !!window.PK, PKx = window.PK || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var DASH = '–';
  function pct(v, dp) { if (v == null || !isFinite(v)) return DASH; dp = dp == null ? 1 : dp; var s = Math.abs(v).toFixed(dp); return (v > 0 && +s ? '+' : v < 0 && +s ? '−' : '') + s + '%'; }
  function pl(v) { return v == null || !isFinite(v) ? DASH : Math.round(v) + '%'; }
  function cls(v) { return v == null ? 'dimc' : v > 0 ? 'up' : v < 0 ? 'dn' : ''; }
  function num(v, dp) { return v == null ? DASH : (HAS && PKx.fmt ? PKx.fmt.num(v, dp) : (+v).toFixed(dp || 0)); }
  function fd(s) { if (!s) return DASH; var d = new Date(s + 'T00:00:00'); return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function my(s) { if (!s) return DASH; var d = new Date(s + 'T00:00:00'); return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }); }
  function dur(days) { if (days == null) return DASH; if (days < 60) return days + ' days'; var m = days / 30.44; return m < 24 ? Math.round(m) + ' months' : (days / 365.25).toFixed(1) + ' years'; }
  function haptic(k) { try { HAS && PKx.haptic && PKx.haptic(k || 'select'); } catch (e) { } }
  function countUp(el, v, fmt) { el.textContent = fmt(v); if (HAS && PKx.countUp) PKx.countUp(el, v, { fmt: fmt }); else el.textContent = fmt(v); }
  function tip(el, html) { el.setAttribute('data-pk-tip', '1'); el.addEventListener('click', function (e) { if (HAS && PKx.tip) PKx.tip.show(html, e.clientX, e.clientY); }); el.addEventListener('mouseenter', function (e) { if (HAS && PKx.tip) PKx.tip.show(html, e.clientX, e.clientY); }); el.addEventListener('mouseleave', function () { if (HAS && PKx.tip) PKx.tip.hide(); }); }
  function chips(el, cb) {
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || !el.contains(b)) return;
      $$('button', el).forEach(function (x) { x.classList.toggle('on', x === b); }); haptic('select'); cb(b.getAttribute('data-v'));
    });
  }
  function chipVal(el) { var b = $('button.on', el); return b ? b.getAttribute('data-v') : null; }
  function loadScript(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.body.appendChild(s); }); }

  if (!D) { $('#asof').textContent = 'Data unavailable: the data file did not load.'; return; }
  var SH = D.short || {};
  var nm = function (k) { return SH[k] || k; };
  var GRP = {}; (D.sectors || []).forEach(function (s) { GRP[s.k] = s.group; });
  var SEC_KEYS = (D.sectors || []).filter(function (s) { return s.group !== 'broad'; }).map(function (s) { return s.k; });
  var PAL = ['#2FE3B5', '#5AA9F0', '#A78BFA', '#E0A64A', '#F28CB1', '#7DD3FC', '#FBBF24', '#34D399', '#C4B5FD', '#FCA5A5', '#93C5FD', '#FDE68A', '#6EE7B7', '#F9A8D4', '#A3E635', '#FDBA74', '#67E8F9', '#D8B4FE', '#BEF264', '#FCD34D', '#86EFAC', '#A5B4FC', '#FDA4AF', '#99F6E4', '#E9D5FF', '#8A9690', '#3E6B5E', '#CBD5E1'];
  var COL = {}; (D.sectors || []).forEach(function (s, i) { COL[s.k] = PAL[i % PAL.length]; });

  // ------------------------------------------------------------------ header + KPIs
  if (HAS && PKx.press) PKx.press(document);
  if (HAS && PKx.capFilter) { try { PKx.capFilter($('#capf')); } catch (e) { } }
  var cur = D.current || {};
  $('#asof').innerHTML = 'Data to <b>' + fd(D.asof) + '</b> · Nifty 50 history from ' + fd(D.nifty.first) + ' · built ' + esc(D.built);
  (function kpis() {
    var k = D.kpi || {};
    var items = [
      { l: 'Bull runs since 1990', v: k.bulls, f: function (x) { return Math.round(x); }, s: 'median gain ' + pct(k.med_bull, 0) },
      { l: 'Busts (20%+ falls)', v: k.busts, f: function (x) { return Math.round(x); }, s: 'median fall ' + pct(k.med_bust, 0) },
      { l: 'Shakeouts (10–20%)', v: k.shakeouts, f: function (x) { return Math.round(x); }, s: 'inside bull runs' },
      { l: cur.type === 'bull' ? 'Current bull run' : 'Current bust', v: cur.chg, f: function (x) { return pct(x, 0); }, s: 'since ' + my(cur.start) + ' · ' + dur(cur.days) },
      { l: 'Nifty 50 vs all-time high', v: (D.prob && D.prob.now) ? D.prob.now.dd : null, f: function (x) { return pct(x, 1); }, s: 'high ' + num(D.nifty.ath, 0) + ' on ' + fd(D.nifty.ath_d) }
    ];
    $('#kpis').innerHTML = items.map(function (it, i) { return '<div class="pk" style="animation-delay:' + i * 45 + 'ms"><div class="l">' + esc(it.l) + '</div><div class="v" data-i="' + i + '">' + DASH + '</div><div class="s">' + esc(it.s) + '</div></div>'; }).join('');
    items.forEach(function (it, i) { var el = $('.v[data-i="' + i + '"]'); if (it.v != null) countUp(el, it.v, it.f); });
  })();

  // ------------------------------------------------------------------ tabs
  var rendered = {};
  var RENDER = { runs: renderRuns, rotation: renderRotation, years: renderYears, prob: renderProb, value: renderValue, mr: renderMR };
  function show(name) { if (!rendered[name] && RENDER[name]) { rendered[name] = true; try { RENDER[name](); } catch (e) { console.warn('render ' + name, e); } } }
  if (HAS && PKx.tabs) { PKx.tabs($('#tabs'), { storeKey: 'mc_tab', onChange: function (n) { show(n); } }); var a = $('#tabs button.on'); show(a ? a.getAttribute('data-tab') : 'runs'); }
  else {
    $('#tabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-tab]'); if (!b) return; var n = b.getAttribute('data-tab'); $$('#tabs button').forEach(function (x) { x.classList.toggle('on', x === b); }); $$('[data-panel]').forEach(function (p) { p.hidden = p.getAttribute('data-panel') !== n; }); show(n); });
    show('runs');
  }

  // ------------------------------------------------------------------ 1. BULL RUNS
  function renderRuns() {
    var R = D.rule;
    var busts = D.phases.filter(function (p) { return p.type === 'bust' && !p.partial; });
    var worst = busts.slice().sort(function (a, b) { return a.chg - b.chg; })[0];
    var bulls = D.phases.filter(function (p) { return p.type === 'bull' && !p.partial && !p.ongoing; });
    var v = 'The Nifty 50 has had <b>' + busts.length + ' busts</b> of 20%+ since ' + D.nifty.first.slice(0, 4) + '; the deepest was <b>' + pct(worst.chg, 1) + '</b> (' + my(worst.start) + ' to ' + my(worst.end) + ').';
    if (cur.type === 'bull') v += ' The current bull run is <b>' + dur(cur.days) + '</b> old and up <b>' + pct(cur.chg, 0) + '</b>: longer than ' + cur.longer_than + ' of ' + cur.past_n + ' past runs.';
    $('#r-verdict').innerHTML = v;
    $('#r-rule').innerHTML = '<b>The rule.</b> <b>Bust</b>: the Nifty 50 closes ' + R.bust + '% or more below its previous closing high; it ends at the lowest close before the next bull run. <b>Bull run</b>: the advance from a bust low to the high before the next bust, so it is never interrupted by a ' + R.bust + '% fall. A rebound of less than ' + R.rally + '% that fails and makes a lower low is treated as a relief rally inside the same bust. <b>Shakeout</b>: a fall of ' + R.shake + '–' + R.bust + '% from a high inside a bull run. All on daily closes.';
    drawRunsChart('px');
    chips($('#r-series'), function (v) { drawRunsChart(v); });
    chips($('#r-filter'), drawCards);
    drawCards('all');
  }
  var runsChart = null;
  function bandData(times) {
    // colour each week by phase; shakeouts override bull
    var ph = D.phases, out = [], j = 0, sh = [];
    ph.forEach(function (p) { (p.shakeouts || []).forEach(function (s) { sh.push(s); }); });
    times.forEach(function (t) {
      while (j < ph.length - 1 && t > ph[j].end) j++;
      var p = ph[j], c = p.type === 'bull' ? 'rgba(47,227,181,.13)' : 'rgba(255,92,108,.22)';
      for (var i = 0; i < sh.length; i++) if (t >= sh[i].start && t <= sh[i].end) { c = 'rgba(224,166,74,.28)'; break; }
      out.push({ time: t, value: 1, color: c });
    });
    return out;
  }
  function drawRunsChart(which) {
    var el = $('#r-chart');
    if (!HAS || !PKx.chart) { el.innerHTML = '<div class="unavail">Chart library unavailable.</div>'; return; }
    var src = which === 'tri' && D.tri ? D.tri : D.nifty;
    if (runsChart) { try { runsChart.remove(); } catch (e) { } runsChart = null; }
    el.innerHTML = '';
    PKx.chart(el, { priceFormatter: function (v) { return Math.round(v).toLocaleString('en-IN'); } }).then(function (ch) {
      runsChart = ch;
      var L = window.LightweightCharts;
      var bs = ch.addSeries(L.HistogramSeries, { priceScaleId: 'bands', priceLineVisible: false, lastValueVisible: false, base: 0 }, 0);
      bs.priceScale().applyOptions({ scaleMargins: { top: 0, bottom: 0 }, visible: false });
      bs.setData(bandData(src.t));
      var data = src.t.map(function (t, i) { return { time: t, value: src.c[i] }; });
      var ls = PKx.lineSeries(ch, data, { color: '#2FE3B5', title: which === 'tri' ? 'Nifty 50 TRI' : 'Nifty 50', area: false, width: 2 });
      ch.priceScale('right').applyOptions({ mode: 1 });
      // markers for bust lows via price lines would clutter; legend instead
      PKx.legend(el, ch, [{ series: ls, label: which === 'tri' ? 'Nifty 50 TRI' : 'Nifty 50', color: '#2FE3B5' }], function (v) { return Math.round(v).toLocaleString('en-IN'); });
      if (PKx.rangeChips) PKx.rangeChips($('#r-range'), ch, ['5Y', '10Y', { label: 'Since 2003', days: Math.round((Date.now() - new Date('2003-01-01')) / 864e5) }, 'Max'], { active: 'Max' });
      ch.timeScale().fitContent();
    }).catch(function () { el.innerHTML = '<div class="unavail">Chart library could not load. Phase cards below still list every cycle.</div>'; });
  }
  function drawCards(f) {
    var ph = D.phases.slice().reverse().filter(function (p) {
      if (f === 'bull' || f === 'bust') return p.type === f;
      if (f === '1999') return p.end >= '1999-01-01';
      return true;
    });
    $('#r-cards').innerHTML = ph.map(function (p, i) {
      var h = '<div class="cc ' + p.type + '" style="animation-delay:' + Math.min(i, 12) * 45 + 'ms"><div class="top"><span class="ty ' + (p.type === 'bull' ? 'up' : 'dn') + '">' + (p.type === 'bull' ? 'Bull run' : 'Bust') + (p.ongoing ? ' · ongoing' : '') + (p.partial ? ' · from data start' : '') + '</span><span class="dt">' + dur(p.days) + '</span></div>';
      h += '<div class="big ' + (p.chg >= 0 ? 'up' : 'dn') + '">' + pct(p.chg, 1) + '</div>';
      h += '<div class="dt">' + fd(p.start) + ' → ' + (p.ongoing ? 'today' : fd(p.end)) + ' · ' + num(p.v0, 0) + ' → ' + num(p.v1, 0) + '</div>';
      if (p.type === 'bull') {
        if (p.leaders && p.leaders.length) h += '<div class="ld"><span class="lbl">Led by</span> ' + p.leaders.map(function (l) { return '<span title="' + esc(l.k) + ': ' + pct(l.ret, 0) + ' vs Nifty ' + pct(l.rel, 0) + '">' + esc(nm(l.k)) + ' ' + pct(l.ret, 0) + '</span>'; }).join('') + '</div>';
        else h += '<div class="ld dimc">No sector index history yet</div>';
        var so = p.shakeouts || [];
        if (so.length) h += '<div class="so">' + so.length + ' shakeout' + (so.length > 1 ? 's' : '') + ': ' + so.map(function (s) { return my(s.start) + ' ' + pct(s.chg, 0); }).join(', ') + '</div>';
        if (p.ongoing && p.dd_now != null) h += '<div class="dt" style="margin-top:6px">Now ' + pct(p.dd_now, 1) + ' from the run high of ' + num(p.peak_v, 0) + ' (' + fd(p.peak) + ')</div>';
      } else {
        if (p.cause) h += '<div class="cause">' + esc(p.cause) + '</div>';
        h += '<div class="dt" style="margin-top:6px">' + (p.recovered ? 'Back above the old high on ' + fd(p.recovered) + ' (' + dur(p.rec_days) + ' after the low)' : (p.ongoing ? '' : 'Not yet back above the old high')) + '</div>';
      }
      return h + '</div>';
    }).join('');
  }

  // ------------------------------------------------------------------ 2. ROTATION
  function renderRotation() {
    var rot = D.rotation, agg = rot.agg.slice(), done = rot.runs.filter(function (r) { return !r.ongoing; });
    $('#ro-min').textContent = D.rule.min_sectors;
    // where are we now
    var bulls = D.phases.filter(function (p) { return p.type === 'bull' && !p.partial; });
    var maxd = Math.max.apply(null, bulls.map(function (p) { return p.days; }));
    if (cur.type === 'bull') {
      $('#w-verdict').innerHTML = 'The current run (from ' + fd(cur.start) + ') is <b>' + dur(cur.days) + '</b> old and up <b>' + pct(cur.chg, 0) + '</b>. Past runs lasted a median <b>' + dur(cur.past_med_days) + '</b> and gained a median <b>' + pct(cur.past_med_chg, 0) + '</b>. Its length is longer than ' + cur.longer_than + ' of ' + cur.past_n + ' past runs, which says nothing certain about how long it can last.';
    } else {
      $('#w-verdict').innerHTML = 'The Nifty 50 is in a bust that began ' + fd(cur.start) + ' (' + pct(cur.chg, 1) + ').';
    }
    $('#w-bars').innerHTML = bulls.slice().reverse().map(function (p, i) {
      return '<div class="hb"><span>' + my(p.start).replace(' ', '&nbsp;') + '</span><span class="t"><span class="f' + (p.ongoing ? ' cur' : '') + '" style="width:' + (100 * p.days / maxd).toFixed(1) + '%;animation-delay:' + i * 40 + 'ms"></span></span><span class="' + (p.ongoing ? 'am' : 'mut') + '">' + dur(p.days).replace(' years', 'y').replace(' months', 'm') + '</span></div>';
    }).join('');
    if (cur.recent && HAS && PKx.svgBars) {
      $('#w-rec-l').textContent = 'Sector indices vs Nifty 50 since ' + fd(cur.recent_from);
      PKx.svgBars($('#w-recent'), cur.recent.map(function (r) { return { label: nm(r.k), value: r.rel, tip: esc(r.k) + ': ' + pct(r.rel, 1) + ' vs Nifty 50' }; }), { fmt: function (v) { return pct(v, 1); }, labelW: 96, barH: 14, gap: 4 });
    }
    $('#w-src').textContent = 'Run lengths from the bull-run rule on the first tab. Relative returns = (1 + sector) ÷ (1 + Nifty 50) − 1 over the window shown.';
    // aggregate verdict
    function best(p) { return agg.slice().sort(function (a, b) { return (b.hits[p] / b.n) - (a.hits[p] / a.n) || b.hits[p] - a.hits[p]; }).filter(function (a) { return a.n >= 3; })[0]; }
    var e = best(0), l = best(2), m = best(1);
    $('#ro-verdict').innerHTML = 'Across ' + done.length + ' finished bull runs since ' + done[0].start.slice(0, 4) + ', <b>' + esc(nm(e.k)) + '</b> was a top-3 early leader in ' + e.hits[0] + ' of ' + e.n + ' runs; <b>' + esc(nm(m.k)) + '</b> led mid-run in ' + m.hits[1] + ' of ' + m.n + '; <b>' + esc(nm(l.k)) + '</b> led late in ' + l.hits[2] + ' of ' + l.n + '.';
    var sortP = 0;
    function draw() {
      var rows = agg.slice().sort(function (a, b) { return (b.hits[sortP] / b.n) - (a.hits[sortP] / a.n) || (b.avg[sortP] || -99) - (a.avg[sortP] || -99); });
      var cell = function (r, p) {
        var a = r.avg[p], c = a == null ? '' : a > 0 ? 'rgba(47,227,181,' + Math.min(.5, Math.abs(a) / 40 + .08) + ')' : 'rgba(255,92,108,' + Math.min(.5, Math.abs(a) / 40 + .08) + ')';
        return '<td><b>' + r.hits[p] + '</b><span class="dimc">/' + r.n + '</span></td><td class="dimc">' + r.beat[p] + '/' + r.n + '</td><td><span style="background:' + c + ';border-radius:6px;padding:2px 6px">' + pct(a, 0) + '</span></td>';
      };
      $('#ro-table').innerHTML = '<thead><tr><th rowspan="2">Sector</th><th colspan="3" style="text-align:center">Early third</th><th colspan="3" style="text-align:center">Mid third</th><th colspan="3" style="text-align:center">Late third</th></tr><tr>' + [0, 1, 2].map(function () { return '<th>Top 3</th><th>Beat</th><th>Median vs Nifty</th>'; }).join('') + '</tr></thead><tbody>' +
        rows.map(function (r) { return '<tr><td>' + esc(nm(r.k)) + '</td>' + cell(r, 0) + cell(r, 1) + cell(r, 2) + '</tr>'; }).join('') + '</tbody>';
    }
    chips($('#ro-sort'), function (v) { sortP = +v; draw(); });
    draw();
    // per-run
    $('#ro-runs').innerHTML = rot.runs.slice().reverse().map(function (r) {
      var lab = ['Early', 'Mid', 'Late'];
      return '<div class="run"><div class="rh">' + my(r.start) + ' → ' + (r.ongoing ? 'today (ongoing, thirds of time so far)' : my(r.end)) + ' <span>· Nifty ' + pct(r.chg, 0) + ' · ' + r.n + ' sector indices</span></div><div class="ph">' +
        r.parts.map(function (p, i) {
          return '<div><div class="pl">' + lab[i] + ' · ' + my(p.start) + '–' + my(p.end) + ' · Nifty ' + pct(p.nifty, 0) + '</div>' + p.top.map(function (k) { return '<div class="it"><span>' + esc(nm(k)) + '</span><span class="' + cls(p.rel[k]) + '">' + pct(p.rel[k], 0) + '</span></div>'; }).join('') + '</div>';
        }).join('') + '</div></div>';
    }).join('');
    renderEngines();
  }
  function renderEngines() {
    var E = D.engines || [], M = D.emeta || {};
    var full = E.filter(function (r) { return r.known === 4 && r.score === 4; });
    $('#e-verdict').innerHTML = full.length ? 'All four engines are on today for <b>' + full.map(function (r) { return esc(nm(r.k)); }).join(', ') + '</b>; ' + E.filter(function (r) { return r.score <= 1; }).length + ' indices score 1 or less.' : 'No sector index has all four engines on today.';
    var en = function (on, txt) { return on == null ? '<span class="eng na">–</span>' : '<span class="eng ' + (on ? 'on' : 'off') + '">' + txt + '</span>'; };
    $('#e-table').innerHTML = '<thead><tr><th>Sector</th><th>Score</th><th title="Share of members with RS rating 75+">RS 75+</th><th title="P/E percentile vs own history">P/E pctile</th><th title="Share of members with rising TTM profit">Profit rising</th><th title="6-month return vs Nifty 50">6M vs Nifty</th><th>vs 200D</th></tr></thead><tbody>' +
      E.map(function (r) {
        var dots = '<span class="dots">' + [0, 1, 2, 3].map(function (i) { return '<i class="' + (i < r.score ? 'on' : '') + '"></i>'; }).join('') + '</span> <span class="dimc">' + r.score + '/' + r.known + '</span>';
        return '<tr><td>' + esc(nm(r.k)) + '</td><td>' + dots + '</td><td>' + en(r.rs == null ? null : r.rs, pl(r.rs75)) + '</td><td>' + en(r.val == null ? null : r.val, r.pepct == null ? DASH : Math.round(r.pepct) + 'th') + '</td><td>' + en(r.earn == null ? null : r.earn, pl(r.eb)) + '</td><td>' + en(r.mom, pct(r.rel6, 1)) + '</td><td class="' + cls(r.dma) + '">' + pct(r.dma, 1) + '</td></tr>';
      }).join('') + '</tbody>';
    $('#e-src').textContent = 'RS ratings: Stage 2 scanner (' + (M.rs_asof || DASH) + '). P/E: NSE Indices via Market Pulse. Profit: quarterly results to ' + (M.eb_q || DASH) + ' (NSE XBRL, Earnings Centre). Momentum: niftyindices closes. Member lists: NSE index constituent files. Totals use all member stocks (the market-cap filter does not apply).';
  }

  // ------------------------------------------------------------------ 3. YEARS
  function renderYears() {
    var Y = D.years, cols = Y.cols, rows = Y.rows;
    var yi = function (y) { return cols.indexOf(y); };
    // leader strip
    var strip = [];
    cols.forEach(function (y, i) {
      var c = SEC_KEYS.filter(function (k) { return rows[k] && rows[k][i] != null; });
      if (c.length < 4) return;
      c.sort(function (a, b) { return rows[b][i] - rows[a][i]; });
      var n = rows['NIFTY 50'] ? rows['NIFTY 50'][i] : null;
      var beat = c.filter(function (k) { return n != null && rows[k][i] > n; }).length;
      strip.push({ y: y, best: c[0], bv: rows[c[0]][i], second: c[1], sv: rows[c[1]][i], worst: c[c.length - 1], wv: rows[c[c.length - 1]][i], n: n, beat: beat, N: c.length });
    });
    var lastY = cols[cols.length - 1];
    var counts = {}; strip.forEach(function (s) { counts[s.best] = (counts[s.best] || 0) + 1; });
    var most = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; })[0];
    $('#y-verdict').innerHTML = '<b>' + esc(nm(most)) + '</b> topped the table most often (' + counts[most] + ' of ' + strip.length + ' years). The leader changed hands in ' + strip.filter(function (s, i) { return i && s.best !== strip[i - 1].best; }).length + ' of ' + (strip.length - 1) + ' year-to-year handovers.';
    function note(s) {
      var t = esc(nm(s.best)) + ' led as the Nifty ' + (s.n == null ? 'moved' : s.n >= 0 ? 'rose ' + Math.abs(s.n).toFixed(0) + '%' : 'fell ' + Math.abs(s.n).toFixed(0) + '%') + '; ';
      t += s.beat + ' of ' + s.N + ' sector indices beat it. ' + esc(nm(s.worst)) + ' was last (' + pct(s.wv, 0) + ').';
      return t;
    }
    $('#y-strip').innerHTML = strip.slice().reverse().map(function (s, i) {
      return '<div class="yr" style="animation-delay:' + Math.min(i, 14) * 35 + 'ms;border-top:3px solid ' + COL[s.best] + '"><div class="y">' + s.y + (s.y === lastY ? '<span>year to date</span>' : '') + '</div><div class="w"><b>' + esc(nm(s.best)) + '</b> ' + pct(s.bv, 1) + ' <span class="dimc">· 2nd ' + esc(nm(s.second)) + ' ' + pct(s.sv, 0) + '</span></div><div class="n">' + note(s) + '</div></div>';
    }).join('');
    // heatmap
    var mode = 'sec', span = '15', sortCol = -1, sortDir = -1;
    function draw() {
      var keys = (mode === 'sec' ? SEC_KEYS : (D.sectors || []).map(function (s) { return s.k; })).filter(function (k) { return rows[k]; });
      var ys = span === 'all' ? cols.slice() : cols.slice(-(+span));
      ys = ys.slice().reverse();
      var best = {}, worst = {};
      ys.forEach(function (y) { var i = yi(y); var c = SEC_KEYS.filter(function (k) { return rows[k] && rows[k][i] != null; }); if (c.length < 4) return; c.sort(function (a, b) { return rows[b][yi(y)] - rows[a][yi(y)]; }); best[y] = c[0]; worst[y] = c[c.length - 1]; });
      if (sortCol >= 0) keys.sort(function (a, b) { var va = rows[a][sortCol], vb = rows[b][sortCol]; if (va == null) return 1; if (vb == null) return -1; return sortDir * (vb - va); });
      else if (sortCol === -2) keys.sort(function (a, b) { return nm(a).localeCompare(nm(b)); });
      var bg = function (v) { if (v == null) return ''; var a = Math.min(.75, Math.abs(v) / 80 + .06); return 'background:' + (v >= 0 ? 'rgba(47,227,181,' + a + ')' : 'rgba(255,92,108,' + a + ')') + (Math.abs(v) > 45 ? ';color:#03140E' : ''); };
      $('#h-table').innerHTML = '<thead><tr><th class="s" data-c="-2">Sector</th>' + ys.map(function (y) { return '<th class="s" data-c="' + yi(y) + '">' + y + (y === lastY ? '*' : '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
        keys.map(function (k) {
          return '<tr><td>' + esc(nm(k)) + (GRP[k] === 'broad' ? ' <span class="dimc">·broad</span>' : '') + '</td>' + ys.map(function (y) { var v = rows[k][yi(y)]; var c = best[y] === k ? 'best' : worst[y] === k ? 'worst' : ''; return '<td class="' + c + '" style="' + bg(v) + '" title="' + esc(nm(k)) + ' ' + y + ': ' + pct(v, 1) + '">' + (v == null ? '' : Math.round(v)) + '</td>'; }).join('') + '</tr>';
        }).join('') + '</tbody>';
      $$('#h-table th.s').forEach(function (th) { th.addEventListener('click', function () { var c = +th.getAttribute('data-c'); if (sortCol === c) sortDir = -sortDir; else { sortCol = c; sortDir = -1; } haptic('select'); draw(); }); });
      var ly = ys[0]; var i = yi(ly);
      $('#h-verdict').innerHTML = (ly === lastY ? 'Year to date: ' : ly + ': ') + '<b>' + esc(nm(best[ly])) + '</b> leads at ' + pct(rows[best[ly]][i], 1) + ', <b>' + esc(nm(worst[ly])) + '</b> trails at ' + pct(rows[worst[ly]][i], 1) + '. * = year to date.';
    }
    chips($('#h-rows'), function (v) { mode = v; draw(); });
    chips($('#h-years'), function (v) { span = v; draw(); });
    draw();
    // quilt
    var follow = null;
    function quilt() {
      var ys = cols.slice(-15);
      $('#q-quilt').innerHTML = ys.map(function (y) {
        var i = yi(y); var c = SEC_KEYS.filter(function (k) { return rows[k] && rows[k][i] != null; }).sort(function (a, b) { return rows[b][i] - rows[a][i]; });
        return '<div class="col"><div class="yh">' + y + (y === lastY ? '*' : '') + '</div>' + c.map(function (k) { return '<div class="q' + (follow && follow !== k ? ' dim' : '') + '" data-k="' + esc(k) + '" style="background:' + COL[k] + '" title="' + esc(nm(k)) + ' ' + y + ': ' + pct(rows[k][i], 1) + '">' + esc(nm(k)) + '<small>' + pct(rows[k][i], 0) + '</small></div>'; }).join('') + '</div>';
      }).join('');
    }
    $('#q-quilt').addEventListener('click', function (e) { var q = e.target.closest('.q'); if (!q) return; var k = q.getAttribute('data-k'); follow = follow === k ? null : k; haptic('select'); quilt(); });
    quilt();
  }

  // ------------------------------------------------------------------ 4. PROBABILITY
  function renderProb() {
    var P = D.prob;
    $('#p-span').textContent = fd(P.span[0]);
    function draw(h) {
      var all = P.rows[0].h[h];
      $('#p-table').innerHTML = '<thead><tr><th>Starting condition</th><th>Windows (n)</th><th>≈ independent</th><th>P(up)</th><th>Median</th><th>Worst</th><th>Best</th></tr></thead><tbody>' +
        P.rows.map(function (r) {
          var s = r.h[h];
          if (!s || !s.n) return '<tr><td>' + esc(r.label) + '</td><td colspan="6" class="dimc">no cases</td></tr>';
          var bar = '<span style="display:inline-block;width:46px;height:6px;border-radius:4px;background:rgba(47,227,181,.12);vertical-align:middle;margin-right:6px;overflow:hidden"><span style="display:block;height:100%;width:' + s.up + '%;background:' + (s.up >= all.up ? '#2FE3B5' : '#E0A64A') + '"></span></span>';
          return '<tr class="' + (r.now ? 'now' : '') + '"><td>' + esc(r.label) + (r.now ? ' <span class="eng on">now</span>' : '') + '</td><td>' + s.n + '</td><td class="' + (s.indep < 10 ? 'am' : '') + '">' + s.indep + '</td><td>' + bar + pl(s.up) + '</td><td class="' + cls(s.med) + '">' + pct(s.med, 1) + '</td><td class="dn">' + pct(s.worst, 0) + '</td><td class="up">' + pct(s.best, 0) + '</td></tr>';
        }).join('') + '</tbody>';
      var nowRows = P.rows.filter(function (r) { return r.now && r.key !== 'all'; });
      var hx = { '3M': '3 months', '6M': '6 months', '12M': '12 months', '24M': '24 months' }[h];
      $('#p-verdict').innerHTML = 'Over any ' + hx + ' since ' + P.span[0].slice(0, 4) + ', the Nifty 50 ended higher in <b>' + pl(all.up) + '</b> of ' + all.n + ' windows (median ' + pct(all.med, 1) + ').' +
        (nowRows.length ? ' Conditions true today: ' + nowRows.map(function (r) { return esc(r.label) + ' → ' + pl(r.h[h].up) + ' up (n=' + r.h[h].n + ')'; }).join('; ') + '.' : '');
    }
    chips($('#p-h'), draw);
    draw(chipVal($('#p-h')) || '12M');
    var C = P.cal;
    $('#c-verdict').innerHTML = 'After a down year the Nifty 50 rose the next year <b>' + C.after_down.up + ' of ' + C.after_down.n + '</b> times; after an up year, ' + C.after_up.up + ' of ' + C.after_up.n + '.';
    var cb = [['After a down year', C.after_down], ['After an up year', C.after_up], ['After a 30%+ year', C.after_big]];
    $('#c-bars').innerHTML = cb.map(function (x, i) { var s = x[1], p = s.n ? 100 * s.up / s.n : 0; return '<div class="hb"><span>' + x[0] + '</span><span class="t"><span class="f" style="width:' + p.toFixed(0) + '%;animation-delay:' + i * 60 + 'ms"></span></span><span>' + s.up + '/' + s.n + ' up</span></div><div class="dimc" style="font-size:11.5px;margin:-2px 0 6px">median next-year return ' + pct(s.med, 1) + '</div>'; }).join('');
    var S = P.sec;
    $('#s-verdict').innerHTML = 'The best sector of a year finished in the top half the next year <b>' + pl(S.best.tophalf) + '</b> of the time (n=' + S.best.n + '); the worst sector did so ' + pl(S.worst.tophalf) + ' (n=' + S.worst.n + '). Close to a coin flip either way.';
    var sb = [['Best sector of the year', S.best], ['Top 3 of the year', S.top3], ['Worst sector of the year', S.worst], ['Bottom 3 of the year', S.bot3]];
    $('#s-bars').innerHTML = sb.map(function (x, i) { var s = x[1]; return '<div class="hb"><span>' + x[0] + '</span><span class="t"><span class="f" style="width:' + (s.tophalf || 0) + '%;animation-delay:' + i * 60 + 'ms"></span></span><span>' + pl(s.tophalf) + ' · n=' + s.n + '</span></div>'; }).join('') + '<div class="dimc" style="font-size:11.5px">Bar = share in the top half next year.</div>';
  }

  // ------------------------------------------------------------------ 5. VALUATION -> RETURNS
  function renderValue() {
    var V = (D.val || []).filter(function (r) { return r.m && (r.m.pe || r.m.pb); });
    if (!V.length) { $('#v-verdict').textContent = 'Valuation history unavailable.'; return; }
    var sel = $('#v-sel');
    sel.innerHTML = V.map(function (r) { return '<option value="' + esc(r.k) + '">' + esc(r.k) + '</option>'; }).join('');
    var key = V[0].k, met = 'pe', hz = '3Y';
    var MN = { pe: 'P/E', pb: 'P/B' };
    function one() {
      var r = V.filter(function (x) { return x.k === key; })[0], m = r.m[met];
      if (!m) { $('#v-bk').innerHTML = '<div class="unavail" style="grid-column:1/-1">No ' + MN[met] + ' history for this index.</div>'; $('#v-verdict').textContent = ''; $('#v-corr').textContent = ''; return; }
      var hi = m.buckets[4][hz], lo = m.buckets[0][hz], nowb = m.buckets[m.bnow][hz];
      var yrs = { '1Y': '1-year', '2Y': '2-year', '3Y': '3-year' }[hz];
      var t = 'When ' + esc(r.k) + "'s " + MN[met] + ' was above its 80th percentile, its median ' + yrs + ' return was <b class="' + cls(hi.med) + '">' + pct(hi.med, 1) + '</b> (n=' + hi.n + ' weeks, ≈' + hi.indep + ' independent); below its 20th percentile, <b class="' + cls(lo.med) + '">' + pct(lo.med, 1) + '</b> (n=' + lo.n + ', ≈' + lo.indep + ').';
      t += ' Today: ' + MN[met] + ' ' + num(m.now, 1) + ', ' + Math.round(m.pct) + 'th percentile (bucket ' + m.buckets[m.bnow].b + '), which historically led to a median ' + pct(nowb.med, 1) + ' over ' + hz + ' (hit rate ' + pl(nowb.hit) + ').';
      $('#v-verdict').innerHTML = t;
      $('#v-bk').innerHTML = m.buckets.map(function (b, i) {
        var s = b[hz];
        return '<div class="b' + (i === m.bnow ? ' now' : '') + '" data-i="' + i + '"><div class="bl">Pctile ' + b.b + '</div><div class="bm ' + cls(s.med) + '">' + (s.n ? pct(s.med, 0) : DASH) + '</div><div class="bs">hit ' + pl(s.hit) + ' · n=' + (s.n || 0) + '</div><div class="bs">≈' + (s.indep || 0) + ' independent</div>' + (i === m.bnow ? '<span class="tag">today</span>' : '') + '</div>';
      }).join('');
      $$('#v-bk .b').forEach(function (el) { var b = m.buckets[+el.getAttribute('data-i')]; tip(el, '<b>' + esc(r.k) + ' · ' + MN[met] + ' pctile ' + b.b + '</b><br>' + ['1Y', '2Y', '3Y'].map(function (h) { var s = b[h]; return h + ': median ' + pct(s.med, 1) + ', hit ' + pl(s.hit) + ', n=' + (s.n || 0); }).join('<br>')); });
      var c = m.corr || {};
      $('#v-corr').innerHTML = 'Rank correlation between starting ' + MN[met] + ' and forward return: 2Y ρ = <b>' + (c['2Y'] ? c['2Y'].rho : DASH) + '</b>' + (c['2Y'] ? ' (≈' + c['2Y'].indep + ' independent)' : '') + ', 3Y ρ = <b>' + (c['3Y'] ? c['3Y'].rho : DASH) + '</b>' + (c['3Y'] ? ' (≈' + c['3Y'].indep + ')' : '') + '. ' + MN[met] + ' history from ' + fd(m.from) + '.';
    }
    sel.addEventListener('change', function () { key = sel.value; haptic('select'); one(); });
    chips($('#v-m'), function (v) { met = v; one(); table(); });
    chips($('#v-h'), function (v) { hz = v; one(); table(); });
    function table() {
      var rows = V.filter(function (r) { return r.m[met]; });
      var neg = rows.filter(function (r) { var c = r.m[met].corr['3Y']; return c && c.rho < -0.3; }).length;
      $('#vt-verdict').innerHTML = 'For <b>' + neg + ' of ' + rows.length + '</b> indices, cheaper starting ' + MN[met] + ' went with better 3-year returns (ρ below −0.3). The amber column is what today\'s bucket led to over ' + hz + '.';
      $('#v-table').innerHTML = '<thead><tr><th>Index</th><th>' + MN[met] + ' now</th><th>Pctile</th><th>Today\'s bucket → ' + hz + ' median</th><th>Hit</th><th>n (≈indep)</th><th>Cheapest 20% → ' + hz + '</th><th>Dearest 20% → ' + hz + '</th><th>ρ 2Y</th><th>ρ 3Y</th></tr></thead><tbody>' +
        rows.map(function (r) {
          var m = r.m[met], b = m.buckets[m.bnow][hz], c = m.corr;
          return '<tr data-k="' + esc(r.k) + '" style="cursor:pointer"><td>' + esc(nm(r.k)) + '</td><td>' + num(m.now, 1) + '</td><td>' + Math.round(m.pct) + '</td><td class="am">' + pct(b.med, 1) + '</td><td>' + pl(b.hit) + '</td><td>' + (b.n || 0) + ' (≈' + (b.indep || 0) + ')</td><td class="' + cls(m.buckets[0][hz].med) + '">' + pct(m.buckets[0][hz].med, 0) + '</td><td class="' + cls(m.buckets[4][hz].med) + '">' + pct(m.buckets[4][hz].med, 0) + '</td><td>' + (c['2Y'] ? c['2Y'].rho : DASH) + '</td><td>' + (c['3Y'] ? c['3Y'].rho : DASH) + '</td></tr>';
        }).join('') + '</tbody>';
    }
    $('#v-table').addEventListener('click', function (e) { var tr = e.target.closest('tr[data-k]'); if (!tr) return; key = tr.getAttribute('data-k'); sel.value = key; haptic('select'); one(); $('#v-sel').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    one(); table();
  }

  // ------------------------------------------------------------------ 6. MEAN REVERSION
  function renderMR() {
    var M = D.mr, ck = M.check || {};
    var lows = M.rows.filter(function (r) { return r.zone === 'low'; }), highs = M.rows.filter(function (r) { return r.zone === 'high'; });
    $('#m-verdict').innerHTML = 'Furthest below its 200-week average: <b>' + esc(nm(M.rows[0].k)) + '</b> (' + pct(M.rows[0].dev, 1) + '); furthest above: <b>' + esc(nm(M.rows[M.rows.length - 1].k)) + '</b> (' + pct(M.rows[M.rows.length - 1].dev, 1) + '). ' + (lows.length ? lows.length + ' in the historical bottom-10% zone.' : 'None is in the historical bottom-10% zone (gap ≤ ' + pct(ck.lo, 0) + ').');
    $('#m-table').innerHTML = '<thead><tr><th>Index</th><th>Gap vs 200W</th><th>Pctile</th><th>z 1Y</th><th>z 3Y</th><th>1Y</th></tr></thead><tbody>' + M.rows.map(function (r) {
      return '<tr data-k="' + esc(r.k) + '" style="cursor:pointer"><td>' + esc(nm(r.k)) + (r.zone ? ' <span class="eng ' + (r.zone === 'low' ? 'on' : 'off') + '">' + (r.zone === 'low' ? 'low 10%' : 'high 10%') + '</span>' : '') + '</td><td class="' + cls(r.dev) + '">' + pct(r.dev, 1) + '</td><td>' + Math.round(r.pct) + '</td><td class="' + cls(r.z1) + '">' + (r.z1 == null ? DASH : r.z1.toFixed(1)) + '</td><td class="' + cls(r.z3) + '">' + (r.z3 == null ? DASH : r.z3.toFixed(1)) + '</td><td class="' + cls(r.r1) + '">' + pct(r.r1, 0) + '</td></tr>';
    }).join('') + '</tbody>';
    var sel = $('#m-sel');
    sel.innerHTML = M.rows.map(function (r) { return '<option value="' + esc(r.k) + '">' + esc(r.k) + '</option>'; }).join('');
    sel.value = M.rows[0].k;
    if (ck.low) $('#m-chk').innerHTML = '<b>Historical check</b> (all sector indices, every 4 weeks): when the gap was in the lowest 10% (≤ ' + pct(ck.lo, 0) + '), the index beat the Nifty 50 over the next 12 months <b>' + pl(ck.low.beat) + '</b> of the time (median ' + pct(ck.low.relmed, 1) + ', n=' + ck.low.n + '); in the highest 10% (≥ ' + pct(ck.hi, 0) + '), only ' + pl(ck.high.beat) + ' (median ' + pct(ck.high.relmed, 1) + ', n=' + ck.high.n + '). All readings: ' + pl(ck.all.beat) + '. Samples overlap and cluster in a few episodes.';
    var mch = null;
    function hist() {
      var el = $('#m-chart');
      var H = window.MC_H && window.MC_H.sec && window.MC_H.sec[sel.value];
      if (!H) { el.innerHTML = '<div class="unavail">History unavailable.</div>'; return; }
      if (!HAS || !PKx.chart) { el.innerHTML = '<div class="unavail">Chart library unavailable.</div>'; return; }
      if (mch) { try { mch.remove(); } catch (e) { } mch = null; }
      el.innerHTML = '';
      PKx.chart(el, { priceFormatter: function (v) { return pct(v, 0); } }).then(function (ch) {
        mch = ch;
        var s = PKx.lineSeries(ch, H.t.map(function (t, i) { return { time: t, value: H.dev[i] }; }).filter(function (d) { return d.value != null; }), { color: '#2FE3B5', area: true, title: 'Gap vs 200W' });
        s.createPriceLine({ price: 0, color: 'rgba(238,245,242,.35)', lineStyle: 2, lineWidth: 1, axisLabelVisible: false });
        if (ck.lo != null) { s.createPriceLine({ price: ck.lo, color: '#2FE3B5', lineStyle: 1, lineWidth: 1, title: 'low 10%' }); s.createPriceLine({ price: ck.hi, color: '#FF5C6C', lineStyle: 1, lineWidth: 1, title: 'high 10%' }); }
        PKx.legend(el, ch, [{ series: s, label: nm(sel.value) + ' gap vs 200-week avg', color: '#2FE3B5' }], function (v) { return pct(v, 1); });
        ch.timeScale().fitContent();
      }).catch(function () { el.innerHTML = '<div class="unavail">Chart library could not load.</div>'; });
    }
    sel.addEventListener('change', function () { haptic('select'); hist(); });
    $('#m-table').addEventListener('click', function (e) { var tr = e.target.closest('tr[data-k]'); if (!tr) return; sel.value = tr.getAttribute('data-k'); haptic('select'); hist(); });
    (window.MC_H ? Promise.resolve() : loadScript('hist.js')).then(hist).catch(function () { $('#m-chart').innerHTML = '<div class="unavail">History file unavailable.</div>'; });
    (window.MC_S ? Promise.resolve() : loadScript('stocks.js')).then(stocks).catch(function () { $('#ms-table').innerHTML = '<div class="unavail">Stock list unavailable.</div>'; });
  }
  function stocks() {
    var S = window.MC_S;
    if (!S || !S.rows || !S.rows.length) { $('#ms-table').innerHTML = '<div class="unavail">Stock list unavailable (source unavailable).</div>'; return; }
    var c = S.check || {};
    $('#ms-src').textContent = 'Source: NSE end-of-day prices ' + fd(S.from) + ' to ' + fd(S.asof) + ', adjusted for splits and bonuses. Market-cap filter from the site-wide universe file. History includes stocks that later delisted.';
    if (c.low) {
      $('#ms-chk').innerHTML = ['low', 'high', 'all'].map(function (k) { var s = c[k]; var lab = { low: 'Lowest 10% gap', high: 'Highest 10% gap', all: 'All liquid stocks' }[k]; return '<div class="box" style="flex:1 1 200px;padding:12px"><div class="k">' + lab + ' → next 6M</div><div style="font-size:18px;font-weight:700" class="' + cls(s.med) + '">' + pct(s.med, 1) + ' <span class="dimc" style="font-size:12px;font-weight:500">median</span></div><div class="dimc" style="font-size:12px">up ' + pl(s.up) + ' · beat median stock ' + pl(s.beat) + ' · n=' + s.n.toLocaleString('en-IN') + '</div></div>'; }).join('');
    }
    function verdict() {
      var rows = S.rows.filter(function (r) { return !HAS || !PKx.capOK || PKx.capOK(r.s); });
      var below = rows.filter(function (r) { return r.dev <= -25; }).length, above = rows.filter(function (r) { return r.dev >= 40; }).length;
      var flt = HAS && PKx.capIsDefault && !PKx.capIsDefault() ? ' (filtered to ' + esc(PKx.capSummary()) + ')' : '';
      $('#ms-verdict').innerHTML = '<b>' + below + '</b> liquid stocks' + flt + ' are 25%+ below their 200-day average and <b>' + above + '</b> are 40%+ above it.' + (c.low ? ' Since 2021, the most stretched-down stocks did <b>' + (c.low.beat < 50 ? 'worse' : 'better') + '</b> than the median stock over the next 6 months (' + pl(c.low.beat) + ' beat it, n=' + c.low.n.toLocaleString('en-IN') + '): falling stocks tended to keep falling.' : '');
    }
    if (!HAS || !PKx.table) { $('#ms-table').innerHTML = '<div class="unavail">Table component unavailable.</div>'; return; }
    $('#ms-table').innerHTML = '';
    PKx.table($('#ms-table'), {
      columns: [
        { key: 's', label: 'Stock', fmt: function (v, r) { return '<span class="sym"><a href="../stock/#' + encodeURIComponent(v) + '"><b>' + esc(v) + '</b></a> ' + (PKx.badges ? PKx.badges(v, { max: 2 }) : '') + '<span class="nm2">' + esc(r.n || '') + '</span></span>'; }, align: 'l' },
        { key: 'sec', label: 'Sub-sector', align: 'l', fmt: function (v) { return '<span class="dimc">' + esc(v || DASH) + '</span>'; } },
        { key: 'p', label: 'Price', num: true, fmt: function (v) { return num(v, 1); } },
        { key: 'dev', label: 'Gap vs 200D', num: true, fmt: function (v) { return pct(v, 1); }, cls: function (v) { return cls(v); } },
        { key: 'h52', label: 'From 52W high', num: true, fmt: function (v) { return pct(v, 1); }, cls: function (v) { return cls(v); } },
        { key: 'r1', label: '1Y', num: true, fmt: function (v) { return pct(v, 0); }, cls: function (v) { return cls(v); } },
        { key: 'lq', label: 'Turnover ₹ Cr', num: true, fmt: function (v) { return num(v, 1); }, title: 'Median daily traded value, last 60 sessions' }
      ],
      rows: S.rows, sortKey: 'dev', sortDir: 'asc', search: true, pageSize: 50, csvName: 'mean_reversion', tvExport: true, symbolKey: 's', capKey: 's', countLabel: 'stocks',
      presets: [{ label: '25%+ below 200D', filter: function (r) { return r.dev <= -25; } }, { label: '40%+ above 200D', filter: function (r) { return r.dev >= 40; } }, { label: 'Within 5% of 52W high', filter: function (r) { return r.h52 >= -5; } }],
      rowClick: function (r) { location.href = '../stock/#' + encodeURIComponent(r.s); }
    });
    verdict();
    document.addEventListener('pk:cap', verdict);
  }
})();
