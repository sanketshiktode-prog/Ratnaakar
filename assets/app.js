/* Bird Song by Ratnaakar - dashboard UI */
(function () {
  'use strict';
  var C = window.BSCore;
  var CHANNELS = C.CHANNELS, CH = C.CH;
  var COLORS = { gsearch: '#257de0', gdg: '#00b894', meta: '#6a4ce2', other: '#a39e93' };
  var STATUS_ORDER = ['Following', 'Attempted to Contact', 'Call Back Today', 'Site Visit Planned', 'Site Visit Done', 'Visited', 'EOI', 'Booked', 'Broker', 'Dead'];

  // Login check. Hashes are sha256("username:password"); plain passwords are not stored in the code.
  var USERS = {
    teampistol: { hash: '1640908f5eb7c3aecd51c200b2153e67ff78587c8a5bb6e0a7c0920429a1cb5e', role: 'admin' },
    teamratnaakar: { hash: '73e272e8a506c0e8d600b9f797b380dcc65fa2bf75336f7711d1e2f5f26644ad', role: 'client' },
    pistolsales: { hash: 'bf9e63b09641e744d9cf10ba9cd62ad46abaabec7937c6384de81d7fbd5c2692', role: 'sales' }
  };
  var DATA_URL = 'data/data.json';

  var S = {
    role: null, data: null, published: null, loadError: null,
    tab: 'overall',
    filter: { preset: 'all', from: '', to: '', ch: 'all' },
    sel: { day: null, week: null, month: null },
    metric: { day: 'spend', week: 'spend', month: 'spend' },
    charts: [], uploadMsg: {}, publishMsg: null,
    pending: { events: [], removed: [], file: '', issues: [] }, salesMsg: null
  };

  /* ---------------- utilities ---------------- */
  var $ = function (s, el) { return (el || document).querySelector(s); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  var store = {
    get: function (k, session) { try { var v = (session ? sessionStorage : localStorage).getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
    set: function (k, v, session) { try { (session ? sessionStorage : localStorage).setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del: function (k, session) { try { (session ? sessionStorage : localStorage).removeItem(k); } catch (e) { /* ignore */ } }
  };
  function inr(v) { return v == null || !isFinite(v) ? '–' : '₹' + Math.round(v).toLocaleString('en-IN'); }
  function num(v) { return v == null || !isFinite(v) ? '–' : Math.round(v).toLocaleString('en-IN'); }
  function pct(v, dp) { return v == null || !isFinite(v) ? '–' : (v * 100).toFixed(dp == null ? 1 : dp) + '%'; }
  function todayIST() {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
    catch (e) { var d = new Date(Date.now() + 19800000); return d.toISOString().slice(0, 10); }
  }
  function stamp(isoTs) {
    if (!isoTs) return 'never';
    try {
      return new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(isoTs));
    } catch (e) { return isoTs.slice(0, 16).replace('T', ' '); }
  }

  function sha256(str) {
    var K = [], H = [], primes = [], n = 2;
    while (primes.length < 64) { var ok = true; for (var i = 0; i < primes.length && primes[i] * primes[i] <= n; i++) if (n % primes[i] === 0) { ok = false; break; } if (ok) primes.push(n); n++; }
    var frac = function (x) { return ((x - Math.floor(x)) * 4294967296) >>> 0; };
    for (var p = 0; p < 64; p++) { K[p] = frac(Math.cbrt(primes[p])); if (p < 8) H[p] = frac(Math.sqrt(primes[p])); }
    var bytes = new TextEncoder().encode(str), l = bytes.length;
    var len = ((l + 9 + 63) >> 6) << 6, buf = new Uint8Array(len);
    buf.set(bytes); buf[l] = 0x80;
    var dv = new DataView(buf.buffer);
    dv.setUint32(len - 4, (l * 8) >>> 0); dv.setUint32(len - 8, Math.floor(l / 536870912));
    var W = new Uint32Array(64), r = function (x, k) { return (x >>> k) | (x << (32 - k)); };
    for (var o = 0; o < len; o += 64) {
      for (var t = 0; t < 16; t++) W[t] = dv.getUint32(o + t * 4);
      for (t = 16; t < 64; t++) {
        var s0 = r(W[t - 15], 7) ^ r(W[t - 15], 18) ^ (W[t - 15] >>> 3);
        var s1 = r(W[t - 2], 17) ^ r(W[t - 2], 19) ^ (W[t - 2] >>> 10);
        W[t] = (W[t - 16] + s0 + W[t - 7] + s1) | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (t = 0; t < 64; t++) {
        var t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + W[t]) | 0;
        var t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    return H.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
  }

  var xlsxPromise = null;
  function loadXLSX() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    if (xlsxPromise) return xlsxPromise;
    xlsxPromise = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = 'assets/vendor/xlsx.full.min.js';
      s.onload = function () { res(window.XLSX); };
      s.onerror = function () { xlsxPromise = null; rej(new Error('Could not load the Excel reader.')); };
      document.head.appendChild(s);
    });
    return xlsxPromise;
  }

  /* ---------------- data loading ---------------- */
  function normalise(d) {
    var base = C.defaultData();
    d = d || {};
    var ver = d.settingsVersion || 1;
    Object.keys(base).forEach(function (k) { if (d[k] == null) d[k] = base[k]; });
    d.settings = Object.assign({}, base.settings, d.settings || {});
    d.settings.mapping = Object.assign({}, d.settings.mapping || base.settings.mapping);
    d.plan = Object.assign({}, base.plan, d.plan || {});
    d.creativeLib = d.creativeLib || {}; d.adCreative = d.adCreative || {};
    Object.keys(d.creatives || {}).forEach(function (ad) {
      var o = d.creatives[ad], cid = 'ad' + ad;
      if (!o || d.creativeLib[cid] || d.adCreative[ad] !== undefined) return;
      d.creativeLib[cid] = { name: o.name || 'Creative ' + ad.slice(-6), img: o.img, v: o.v };
      d.adCreative[ad] = cid;
    });
    if (ver < 2) {
      // v2: only performance-marketing sources are reported; telecalling "- FB" entries are no longer pulled into Meta.
      d.settings.fbEnquiryToMeta = false;
      delete d.settings.paidOnly;
      d.settingsVersion = 2;
    }
    return d;
  }
  function fetchPublished() {
    return fetch(DATA_URL + '?v=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(normalise);
  }
  function saveDraft() {
    if (S.role !== 'admin') return;
    var ok = store.set('bs.draft', { data: S.data, base: S.published && S.published.updatedAt, savedAt: new Date().toISOString() });
    if (!ok) toast('Could not save on this browser (storage blocked). Publish or download before closing.');
    renderDraftBar();
  }
  function hasDraft() { return !!store.get('bs.draft'); }

  /* ---------------- login ---------------- */
  function showLogin(err) {
    $('#app').hidden = true;
    var l = $('#login'); l.hidden = false;
    $('#loginErr').textContent = err || '';
    setTimeout(function () { var u = $('#user'); if (u) u.focus(); }, 30);
  }
  function onLogin(ev) {
    ev.preventDefault();
    var u = $('#user').value.trim().toLowerCase(), p = $('#pass').value;
    var rec = USERS[u];
    if (!rec || sha256(u + ':' + p) !== rec.hash) { $('#loginErr').textContent = 'That username and password did not match.'; return; }
    store.set('bs.role', rec.role, true);
    $('#pass').value = '';
    start(rec.role);
  }
  function logout() {
    store.del('bs.role', true);
    S.role = null; S.data = null;
    destroyCharts();
    showLogin('');
  }

  function start(role) {
    S.role = role;
    $('#login').hidden = true;
    $('#app').hidden = false;
    $('#roleTag').textContent = role === 'admin' ? 'PropertyPistol team' : role === 'sales' ? 'PropertyPistol sales' : 'Ratnaakar team';
    document.body.classList.toggle('is-admin', role === 'admin');
    if (role === 'admin' || role === 'sales') loadXLSX().catch(function () { /* reported when a file needs it */ });
    if (role === 'sales') S.tab = 'sales';
    $('#view').innerHTML = '<p class="muted pad">Loading data…</p>';
    fetchPublished().then(function (d) { S.published = d; }, function (e) { S.loadError = e; S.published = null; })
      .then(function () {
        var draft = role === 'admin' ? store.get('bs.draft') : null;
        if (draft && draft.data) S.data = normalise(draft.data);
        else if (S.published) S.data = clone(S.published);
        else S.data = normalise(null);
        var span = C.dataSpan(S.data);
        if (span.to) { S.sel.day = span.to; S.sel.week = C.weekStart(span.to); S.sel.month = C.monthKey(span.to); }
        if (!tabAllowed(S.tab)) S.tab = role === 'sales' ? 'sales' : 'overall';
        renderShell();
        render();
      });
  }

  /* ---------------- shell ---------------- */
  var TABS = [
    { id: 'overall', label: 'Overall' },
    { id: 'daily', label: 'Daily' },
    { id: 'weekly', label: 'Weekly' },
    { id: 'monthly', label: 'Monthly' },
    { id: 'campaigns', label: 'Campaigns' },
    { id: 'creatives', label: 'Creatives' },
    { id: 'sales', label: 'Sales upload', admin: true, roles: ['admin', 'sales'] },
    { id: 'uploads', label: 'Data & publish', admin: true, roles: ['admin'] },
    { id: 'visits', label: 'Manual adjustments', admin: true, roles: ['admin'] },
    { id: 'targets', label: 'Targets & settings', admin: true, roles: ['admin'] }
  ];
  function tabAllowed(id) {
    var t = TABS.filter(function (x) { return x.id === id; })[0];
    return !!t && (!t.roles || t.roles.indexOf(S.role) >= 0);
  }
  function renderShell() {
    var html = '', addedSep = false;
    TABS.forEach(function (t) {
      if (!tabAllowed(t.id)) return;
      if (t.admin && !addedSep) { html += '<span class="tab-sep" aria-hidden="true"></span>'; addedSep = true; }
      html += '<button class="tab' + (S.tab === t.id ? ' on' : '') + '" data-tab="' + t.id + '">' + t.label + '</button>';
    });
    $('#tabs').innerHTML = html;
    renderDraftBar();
  }
  function renderDraftBar() {
    var bar = $('#draftBar');
    if (!bar) return;
    if (S.role !== 'admin' || !hasDraft()) { bar.hidden = true; return; }
    var d = store.get('bs.draft');
    var moved = S.published && d && d.base && d.base !== S.published.updatedAt;
    bar.hidden = false;
    bar.innerHTML = '<span><strong>Unpublished changes.</strong> The Ratnaakar view still shows data from ' + esc(stamp(S.published && S.published.updatedAt)) + '.' +
      (moved ? ' The published file has changed since these edits began.' : '') + '</span>' +
      '<span class="draft-actions"><button class="btn btn-ink" data-act="goPublish">Publish</button><button class="btn" data-act="discard">Discard changes</button></span>';
  }
  function setUpdated() {
    var u = S.data && S.data.updatedAt;
    $('#updated').textContent = u ? 'Data as of ' + stamp(u) : 'No data published yet';
  }

  function range() {
    var span = C.dataSpan(S.data), t = todayIST(), f = S.filter;
    if (!span.from) return { from: null, to: null };
    switch (f.preset) {
      case 'today': return { from: t, to: t };
      case 'yesterday': var y = C.addDays(t, -1); return { from: y, to: y };
      case 'last7': return { from: C.addDays(t, -6), to: t };
      case 'month': return { from: t.slice(0, 8) + '01', to: t };
      case 'custom': return { from: f.from || span.from, to: f.to || span.to };
      default: return { from: span.from, to: span.to };
    }
  }

  function filterBar(opts) {
    var f = S.filter, r = range();
    var presets = [['all', 'All time'], ['month', 'This month'], ['last7', 'Last 7 days'], ['yesterday', 'Yesterday'], ['today', 'Today'], ['custom', 'Custom']];
    var h = '<div class="filters"><div class="seg" role="group" aria-label="Date range">';
    presets.forEach(function (p) { h += '<button class="' + (f.preset === p[0] ? 'on' : '') + '" data-preset="' + p[0] + '">' + p[1] + '</button>'; });
    h += '</div><label class="field-inline"><span>From</span><input type="date" id="fFrom" value="' + esc(r.from || '') + '"></label>' +
      '<label class="field-inline"><span>To</span><input type="date" id="fTo" value="' + esc(r.to || '') + '"></label>';
    if (!opts || !opts.noChannel) {
      h += '<label class="field-inline"><span>Channel</span><select id="fCh"><option value="all">All channels</option>';
      CHANNELS.forEach(function (c) { h += '<option value="' + c.id + '"' + (f.ch === c.id ? ' selected' : '') + '>' + c.label + '</option>'; });
      h += '</select></label>';
    }
    h += '<span class="filters-note">' + (r.from ? esc(C.fmtDayY(r.from)) + ' to ' + esc(C.fmtDayY(r.to)) : '') + '</span></div>';
    return h;
  }

  /* ---------------- charts ---------------- */
  function destroyCharts() { S.charts.forEach(function (c) { try { c.destroy(); } catch (e) { /* ignore */ } }); S.charts = []; }
  function chartBase(yFmt) {
    return {
      responsive: true, maintainAspectRatio: false, animation: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#ffffff', titleColor: '#16140f', bodyColor: '#16140f', borderColor: '#d8d4cb', borderWidth: 1,
          padding: 10, usePointStyle: true, boxWidth: 14, boxHeight: 2, titleFont: { weight: '600' },
          callbacks: { label: function (ctx) { var v = ctx.parsed.y; return ' ' + yFmt(v) + '  ' + ctx.dataset.label; } }
        }
      },
      scales: {
        x: { grid: { display: false }, border: { color: '#d8d4cb' }, ticks: { color: '#6d6960', maxRotation: 0, autoSkipPadding: 14 } },
        y: { beginAtZero: true, grid: { color: '#eeece7' }, border: { display: false }, ticks: { color: '#6d6960', callback: function (v) { return yFmt(v, true); }, maxTicksLimit: 6 } }
      }
    };
  }
  function shortMoney(v, axis) {
    if (v == null) return '–';
    if (axis && Math.abs(v) >= 100000) return '₹' + (v / 100000).toFixed(1).replace(/\.0$/, '') + 'L';
    if (axis && Math.abs(v) >= 1000) return '₹' + (v / 1000).toFixed(v >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'k';
    return inr(v);
  }
  function legendHTML(items, kind) {
    return '<div class="legend">' + items.map(function (it) {
      return '<span class="lg"><i class="sw ' + (kind || 'rect') + (it.dash ? ' dash' : '') + '" style="--c:' + it.color + '"></i>' + esc(it.label) + '</span>';
    }).join('') + '</div>';
  }
  function stackedBars(canvasId, labels, series, yFmt, onPick) {
    var el = document.getElementById(canvasId);
    if (!el || !window.Chart) return;
    var cfg = chartBase(yFmt);
    cfg.scales.x.stacked = true; cfg.scales.y.stacked = true;
    cfg.plugins.tooltip.callbacks.footer = function (items) {
      var t = 0; items.forEach(function (i) { t += i.parsed.y || 0; });
      return items.length > 1 ? 'Total ' + yFmt(t) : '';
    };
    cfg.plugins.tooltip.footerColor = '#16140f';
    if (onPick) cfg.onClick = function (e, els, chart) {
      var pts = chart.getElementsAtEventForMode(e, 'index', { intersect: false }, false);
      if (pts.length) onPick(pts[0].index);
    };
    var ds = series.map(function (s, i) {
      return {
        label: s.label, data: s.data, backgroundColor: s.color, borderColor: '#ffffff',
        borderWidth: { top: i ? 2 : 0, bottom: 0, left: 0, right: 0 }, borderSkipped: false,
        borderRadius: 2, maxBarThickness: 36, categoryPercentage: 0.72, barPercentage: 0.9,
        pointStyle: 'line'
      };
    });
    S.charts.push(new window.Chart(el, { type: 'bar', data: { labels: labels, datasets: ds }, options: cfg }));
  }
  function lines(canvasId, labels, series, yFmt, onPick) {
    var el = document.getElementById(canvasId);
    if (!el || !window.Chart) return;
    var cfg = chartBase(yFmt);
    if (onPick) cfg.onClick = function (e, els, chart) {
      var pts = chart.getElementsAtEventForMode(e, 'index', { intersect: false }, false);
      if (pts.length) onPick(pts[0].index);
    };
    var ds = series.map(function (s) {
      return {
        label: s.label, data: s.data, borderColor: s.color, backgroundColor: s.color, borderWidth: s.width || 2,
        borderDash: s.dash ? [5, 4] : [], pointRadius: s.points === false ? 0 : 3, pointHoverRadius: 5, tension: 0, spanGaps: true,
        pointStyle: 'line', pointBorderColor: '#fff'
      };
    });
    S.charts.push(new window.Chart(el, { type: 'line', data: { labels: labels, datasets: ds }, options: cfg }));
  }

  /* ---------------- metric tables ---------------- */
  var COLS = [
    { k: 'spend', label: 'Spend', f: inr },
    { k: 'leads', label: 'Leads', f: num },
    { k: 'ql', label: 'QL', f: num },
    { k: 'qlp', label: 'QL %', f: pct },
    { k: 'cpl', label: 'CPL', f: inr },
    { k: 'cpql', label: 'CPQL', f: inr },
    { k: 'sv', label: 'Site visits', f: num },
    { k: 'vcm', label: 'VCM', f: num },
    { k: 'cpsv', label: 'CPSV', f: inr },
    { k: 'eoi', label: 'EOI', f: num },
    { k: 'bk', label: 'Bookings', f: num }
  ];
  function metricCells(m, cls) {
    return COLS.map(function (c) { return '<td class="n' + (cls ? ' ' + cls : '') + '">' + c.f(m[c.k]) + '</td>'; }).join('');
  }
  function metricHead(first) {
    return '<tr><th>' + first + '</th>' + COLS.map(function (c) { return '<th class="n">' + c.label + '</th>'; }).join('') + '</tr>';
  }
  function chDot(id) { return '<i class="dot" style="--c:' + COLORS[id] + '"></i>'; }

  function channelRows(F) {
    var by = C.group(F, function (r) { return r.ch; });
    var out = [];
    CHANNELS.forEach(function (c) { if (by[c.id]) out.push({ id: c.id, label: c.label, m: by[c.id] }); });
    return out;
  }

  /* ---------------- views ---------------- */
  function emptyState() {
    return '<div class="empty"><h2>No data yet</h2><p>' + (S.role === 'admin' || S.role === 'sales'
      ? 'Upload the Google Ads report, the Meta report and the CRM lead dump under <a href="#" data-tab="uploads">Data &amp; publish</a>.'
      : 'The PropertyPistol team has not published data for this mandate yet.') + '</p>' +
      (S.loadError ? '<p class="muted small">data/data.json could not be loaded (' + esc(S.loadError.message) + '). If you opened index.html straight from your computer, open it through GitHub Pages instead.</p>' : '') + '</div>';
  }

  function viewOverall() {
    var r = range(), F = C.facts(S.data, { from: r.from, to: r.to, ch: S.filter.ch });
    var t = C.total(F);
    var h = filterBar();
    var qlNote = t.leads ? pct(t.qlp) + ' of leads' : '';
    var tbdNote = t.tbd ? num(t.tbd) + ' TBD (to be decided)' : '';
    h += '<section class="kpis">' +
      kpi('Spend', inr(t.spend), F.spend.length ? 'Google + Meta ads' : 'No spend in range') +
      kpi('Leads', num(t.leads), tbdNote) +
      kpi('Qualified leads', num(t.ql), qlNote) +
      kpi('CPL', inr(t.cpl), 'Cost per lead') +
      kpi('CPQL', inr(t.cpql), 'Cost per qualified lead') +
      kpi('Site visits', num(t.sv), (t.vcm ? num(t.vcm) + ' VCM · ' : '') + (t.sv ? 'CPSV ' + inr(t.cpsv) : 'From the sales team')) +
      kpi('EOI / bookings', num(t.eoi) + ' / ' + num(t.bk), t.bk ? 'Cost per booking ' + inr(t.cpb) : '') +
      '</section>';
    h += '<div class="grid-2">' + targetBlock() + pacingBlock() + '</div>';

    var rows = channelRows(F);
    h += '<section class="panel"><header class="ph"><h2>By channel</h2><span class="ph-note">Performance-marketing leads only. Website, incoming call and WhatsApp count as Google Search; Google-Discovery as Demand Gen; Facebook as Meta.</span></header>' +
      '<div class="tw"><table class="t"><thead>' + metricHead('Channel') + '</thead><tbody>';
    rows.forEach(function (row) {
      h += '<tr><td>' + chDot(row.id) + esc(row.label) + '</td>' + metricCells(row.m) + '</tr>';
    });
    h += '</tbody><tfoot><tr><td>Total</td>' + metricCells(t) + '</tr></tfoot></table></div></section>';

    var days = r.from ? C.dateRange(r.from, r.to) : [];
    h += '<div class="grid-2">' +
      '<section class="panel"><header class="ph"><h2>Spend per day</h2></header>' + legendHTML(paidLegend()) + '<div class="chart"><canvas id="cSpend"></canvas></div></section>' +
      '<section class="panel"><header class="ph"><h2>Leads per day</h2></header>' + legendHTML(paidLegend(true)) + '<div class="chart"><canvas id="cLeads"></canvas></div></section>' +
      '</div>';
    h += statusBlock(F);
    $('#view').innerHTML = h;

    var byDay = C.group(F, function (x) { return x.d + '|' + x.ch; });
    var labels = days.map(function (d) { return C.fmtDay(d); });
    var spendSeries = ['gsearch', 'gdg', 'meta'].filter(chOn).map(function (ch) {
      return { label: CH[ch].label, color: COLORS[ch], data: days.map(function (d) { var m = byDay[d + '|' + ch]; return m ? Math.round(m.spend) : 0; }) };
    });
    stackedBars('cSpend', labels, spendSeries, shortMoney);
    var leadSeries = ['gsearch', 'gdg', 'meta'].filter(chOn).map(function (ch) {
      return { label: CH[ch].label, color: COLORS[ch], data: days.map(function (d) { var m = byDay[d + '|' + ch]; return m ? m.leads : 0; }) };
    });
    stackedBars('cLeads', labels, leadSeries, function (v) { return num(v); });
    drawPacing();
  }
  function chOn(ch) { return S.filter.ch === 'all' || S.filter.ch === ch; }
  function paidLegend(withOther) {
    return ['gsearch', 'gdg', 'meta'].filter(chOn)
      .map(function (ch) { return { label: CH[ch].label, color: COLORS[ch] }; });
  }
  function kpi(label, value, sub) {
    return '<div class="kpi"><div class="kpi-l">' + esc(label) + '</div><div class="kpi-v">' + value + '</div><div class="kpi-s">' + esc(sub || '') + '</div></div>';
  }

  function planContext() {
    var p = S.data.plan, t = todayIST();
    var totalDays = C.dayDiff(p.start, p.end) + 1;
    var upto = t < p.end ? t : p.end;
    var elapsed = t < p.start ? 0 : Math.min(totalDays, C.dayDiff(p.start, upto) + 1);
    return { start: p.start, end: p.end, totalDays: totalDays, elapsed: elapsed, frac: totalDays > 0 ? elapsed / totalDays : 0, upto: upto };
  }

  function targetBlock() {
    var ch = S.filter.ch;
    var pc = planContext();
    var head = '<header class="ph"><h2>Target vs achieved</h2><span class="ph-note">Media plan, ' + esc(C.fmtDay(pc.start)) + ' to ' + esc(C.fmtDayY(pc.end)) + '</span></header>';
    var tg = C.planTotals(S.data.plan, ch);
    var F = C.facts(S.data, { from: pc.start, to: pc.end, ch: ch });
    var a = C.total(F);
    var rows = [
      ['Spends', tg.spend, a.spend, inr, 'vol'],
      ['Leads', tg.leads, a.leads, num, 'vol'],
      ['QL', tg.ql, a.ql, num, 'vol'],
      ['CPL', tg.cpl, a.cpl, inr, 'cost'],
      ['CPQL', tg.cpql, a.cpql, inr, 'cost'],
      ['QL (%)', tg.qlp, a.qlp, function (v) { return pct(v, 0); }, 'rate'],
      ['Site visits', tg.sv, a.sv, num, 'vol'],
      ['CPSV', tg.cpsv, a.cpsv, inr, 'cost'],
      ['Bookings', tg.bk, a.bk, num, 'vol'],
      ['EOI', null, a.eoi, num, 'none']
    ];
    var h = '<section class="panel">' + head + '<div class="tw"><table class="t t-target"><thead><tr><th>Matrix</th><th class="n">Target</th><th class="n">Achieved</th><th>Against target</th></tr></thead><tbody>';
    rows.forEach(function (row) {
      var target = row[1], got = row[2], f = row[3], kind = row[4];
      h += '<tr><td>' + row[0] + '</td><td class="n">' + (target == null ? '–' : f(target)) + '</td><td class="n strong">' + f(got) + '</td><td>' + statusOf(kind, got, target) + '</td></tr>';
    });
    h += '</tbody></table></div></section>';
    return h;
  }
  function statusOf(kind, got, target) {
    if (kind === 'none' || target == null || !target) return '<span class="muted">No target</span>';
    if (got == null || !isFinite(got)) return '<span class="muted">Not enough data</span>';
    if (kind === 'vol') return '<span class="ach"><span class="ach-bar"><i style="width:' + Math.min(100, got / target * 100).toFixed(1) + '%"></i></span>' + pct(got / target) + ' achieved</span>';
    var cls, txt;
    if (kind === 'cost') {
      var d = (got - target) / target;
      cls = d <= 0 ? 'good' : d <= 0.15 ? 'warn' : 'bad';
      txt = d <= 0 ? Math.round(-d * 100) + '% under target' : Math.round(d * 100) + '% over target';
    } else {
      var pts = (got - target) * 100;
      cls = pts >= 0 ? 'good' : pts > -5 ? 'warn' : 'bad';
      txt = (pts >= 0 ? '+' : '') + pts.toFixed(1) + ' pts vs target';
    }
    return '<span class="st st-' + cls + '"><i></i>' + txt + '</span>';
  }

  function pacingBlock() {
    var pc = planContext();
    var tg = C.planTotals(S.data.plan, S.filter.ch);
    var F = C.facts(S.data, { from: pc.start, to: pc.end, ch: S.filter.ch });
    var a = C.total(F);
    var sentence = '';
    if (tg.spend && pc.elapsed) {
      sentence = 'Spend is at ' + pct(a.spend / tg.spend) + ' of the plan budget with ' + pct(pc.frac, 0) + ' of the plan period gone. ' +
        'At the current daily rate of ' + inr(a.spend / pc.elapsed) + ', the period would close near ' + inr(a.spend / pc.elapsed * pc.totalDays) + ' against ' + inr(tg.spend) + ' planned.';
    }
    return '<section class="panel"><header class="ph"><h2>Budget pacing</h2><span class="ph-note">Cumulative spend against an even daily plan</span></header>' +
      (sentence ? '<p class="pad lead-in">' + esc(sentence) + '</p>' : '') +
      legendHTML([{ label: 'Actual spend', color: '#16140f' }, { label: 'Plan', color: '#9a958b', dash: true }], 'line') +
      '<div class="chart"><canvas id="cPace"></canvas></div></section>';
  }
  function drawPacing() {
    var pc = planContext();
    var tg = C.planTotals(S.data.plan, S.filter.ch);
    var F = C.facts(S.data, { from: pc.start, to: pc.end, ch: S.filter.ch });
    var byDay = C.group(F, function (r) { return r.d; });
    var days = C.dateRange(pc.start, pc.end);
    var cum = 0, last = C.dataSpan(S.data).to || pc.upto;
    var actual = days.map(function (d) { if (d > last) return null; cum += byDay[d] ? byDay[d].spend : 0; return Math.round(cum); });
    var plan = days.map(function (d, i) { return Math.round(tg.spend * (i + 1) / days.length); });
    lines('cPace', days.map(function (d) { return C.fmtDay(d); }), [
      { label: 'Actual spend', color: '#16140f', data: actual, points: false, width: 2 },
      { label: 'Plan', color: '#9a958b', data: plan, dash: true, points: false, width: 1.5 }
    ], shortMoney);
  }

  function statusBlock(F) {
    var stCount = {}, byCh = {}, dead = {};
    var countable = function () { return true; };
    F.leads.forEach(function (r) {
      if (!countable(r)) return;
      stCount[r.st] = (stCount[r.st] || 0) + r.n;
      var k = r.ch + '|' + r.st; byCh[k] = (byCh[k] || 0) + r.n;
      if (r.st === 'Dead') { var why = r.dr || 'No reason given'; dead[why] = (dead[why] || 0) + r.n; }
    });
    var sts = Object.keys(stCount).sort(function (a, b) {
      var ia = STATUS_ORDER.indexOf(a), ib = STATUS_ORDER.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || stCount[b] - stCount[a];
    });
    if (!sts.length) return '';
    var chs = ['gsearch', 'gdg', 'meta'].filter(function (c) { return sts.some(function (s) { return byCh[c + '|' + s]; }); });
    var h = '<div class="grid-2 wide-left"><section class="panel"><header class="ph"><h2>Where the leads are now</h2><span class="ph-note">Current CRM status of leads created in the selected range</span></header><div class="tw"><table class="t"><thead><tr><th>Status</th>';
    chs.forEach(function (c) { h += '<th class="n">' + chDot(c) + esc(CH[c].short) + '</th>'; });
    h += '<th class="n">Total</th><th class="n">Share</th></tr></thead><tbody>';
    var tot = 0; sts.forEach(function (s) { tot += stCount[s]; });
    sts.forEach(function (s) {
      h += '<tr><td>' + esc(s) + '</td>';
      chs.forEach(function (c) { h += '<td class="n">' + num(byCh[c + '|' + s] || 0) + '</td>'; });
      h += '<td class="n strong">' + num(stCount[s]) + '</td><td class="n muted">' + pct(stCount[s] / tot, 0) + '</td></tr>';
    });
    h += '</tbody></table></div></section>';
    var reasons = Object.keys(dead).sort(function (a, b) { return dead[b] - dead[a]; });
    var max = reasons.length ? dead[reasons[0]] : 1;
    h += '<section class="panel"><header class="ph"><h2>Why leads were closed</h2><span class="ph-note">Dead reasons from the CRM</span></header>';
    if (!reasons.length) h += '<p class="pad muted">No dead leads in this range.</p>';
    else {
      h += '<ul class="bars">';
      reasons.forEach(function (k) {
        h += '<li><span class="bl">' + esc(k.replace(/\*$/, '')) + '</span><span class="bt"><i style="width:' + (dead[k] / max * 100).toFixed(1) + '%"></i></span><span class="bv">' + dead[k] + '</span></li>';
      });
      h += '</ul>';
    }
    h += '</section></div>';
    return h;
  }

  /* ---- daily / weekly / monthly ---- */
  var GRAN = { daily: 'day', weekly: 'week', monthly: 'month' };
  var GRAN_NAME = { day: 'day', week: 'week', month: 'month' };
  var METRICS = [
    { k: 'spend', label: 'Spend', add: true, f: shortMoney },
    { k: 'leads', label: 'Leads', add: true, f: function (v) { return num(v); } },
    { k: 'ql', label: 'QL', add: true, f: function (v) { return num(v); } },
    { k: 'cpl', label: 'CPL', f: shortMoney },
    { k: 'cpql', label: 'CPQL', f: shortMoney },
    { k: 'qlp', label: 'QL %', f: function (v) { return v == null ? '–' : Math.round(v * 100) + '%'; } }
  ];

  function viewPeriod(tab) {
    var gran = GRAN[tab];
    var r = range();
    var h = filterBar();
    var periods = C.periodsBetween(r.from, r.to, gran);
    var pk = C.periodKey(gran);
    var F = C.facts(S.data, { from: r.from, to: r.to, ch: S.filter.ch });
    var byP = C.group(F, function (x) { return pk(x); });
    var byPC = C.group(F, function (x) { return pk(x) + '|' + x.ch; });
    if (!periods.length) { $('#view').innerHTML = h + emptyState(); return; }

    var sel = S.sel[gran];
    if (!sel || periods.indexOf(sel) < 0) sel = periods[periods.length - 1];
    S.sel[gran] = sel;
    var i = periods.indexOf(sel);

    // Selected period report (full period bounds, channel filter applied)
    var b = C.periodBounds(sel, gran);
    var prevKey = gran === 'day' ? C.addDays(sel, -1) : gran === 'week' ? C.addDays(sel, -7) : C.monthKey(C.addDays(sel + '-01', -1));
    var pb = C.periodBounds(prevKey, gran);
    var Fs = C.facts(S.data, { from: b.from, to: b.to, ch: S.filter.ch });
    var Fp = C.facts(S.data, { from: pb.from, to: pb.to, ch: S.filter.ch });
    var ts = C.total(Fs), tp = C.total(Fp);
    var word = GRAN_NAME[gran];

    h += '<section class="panel report"><header class="ph ph-stepper">' +
      '<button class="step" data-act="stepPeriod" data-dir="-1"' + (i <= 0 ? ' disabled' : '') + ' aria-label="Previous ' + word + '">&#8249;</button>' +
      '<div><div class="eyebrow">' + (gran === 'day' ? 'Day report' : gran === 'week' ? 'Week report, Monday to Sunday' : 'Month report') + '</div><h2>' + esc(C.periodLabel(sel, gran, true)) + '</h2></div>' +
      '<button class="step" data-act="stepPeriod" data-dir="1"' + (i >= periods.length - 1 ? ' disabled' : '') + ' aria-label="Next ' + word + '">&#8250;</button>' +
      '<label class="field-inline push"><span>Jump to</span><select id="pSel">' + periods.slice().reverse().map(function (p) { return '<option value="' + p + '"' + (p === sel ? ' selected' : '') + '>' + esc(C.periodLabel(p, gran, true)) + '</option>'; }).join('') + '</select></label>' +
      '</header>';
    h += '<div class="tw"><table class="t"><thead>' + metricHead('Channel') + '</thead><tbody>';
    channelRows(Fs).forEach(function (row) {
      h += '<tr><td>' + chDot(row.id) + esc(row.label) + '</td>' + metricCells(row.m) + '</tr>';
    });
    h += '</tbody><tfoot><tr><td>Total</td>' + metricCells(ts) + '</tr>' +
      '<tr class="prev"><td>Previous ' + word + ' (' + esc(C.periodLabel(prevKey, gran)) + ')</td>' + metricCells(tp, 'muted') + '</tr>' +
      '<tr class="chg"><td>Change</td>' + COLS.map(function (c) { return '<td class="n">' + change(c.k, ts[c.k], tp[c.k]) + '</td>'; }).join('') + '</tr>' +
      '</tfoot></table></div></section>';

    // Trend chart
    var mk = S.metric[gran];
    var M = METRICS.filter(function (m) { return m.k === mk; })[0] || METRICS[0];
    h += '<section class="panel"><header class="ph"><h2>' + esc(M.label) + ' by ' + word + '</h2><div class="seg seg-sm push" role="group" aria-label="Metric">' +
      METRICS.map(function (m) { return '<button class="' + (m.k === M.k ? 'on' : '') + '" data-metric="' + m.k + '">' + m.label + '</button>'; }).join('') + '</div></header>' +
      (M.add ? legendHTML(paidLegend(M.k !== 'spend')) : legendHTML([{ label: 'All selected channels', color: '#16140f' }], 'line')) +
      '<div class="chart"><canvas id="cPeriod"></canvas></div><p class="hint">Click a ' + word + ' in the chart or the table to open its report above.</p></section>';

    // Full table
    var leadChs = ['gsearch', 'gdg', 'meta'].filter(chOn);
    h += '<section class="panel"><header class="ph"><h2>' + (gran === 'day' ? 'Day-wise' : gran === 'week' ? 'Week-wise' : 'Month-wise') + ' performance</h2><span class="ph-note">' + esc(C.fmtDayY(r.from)) + ' to ' + esc(C.fmtDayY(r.to)) + '</span><button class="btn btn-sm push" data-act="exportPeriods">Download CSV</button></header>' +
      '<div class="tw"><table class="t t-click"><thead><tr><th>' + (gran === 'day' ? 'Date' : gran === 'week' ? 'Week' : 'Month') + '</th><th class="n">Spend</th><th class="n">Leads</th>' +
      leadChs.map(function (c) { return '<th class="n sub">' + chDot(c) + esc(CH[c].short) + '</th>'; }).join('') +
      '<th class="n">QL</th><th class="n">QL %</th><th class="n">CPL</th><th class="n">CPQL</th><th class="n">Site visits</th><th class="n">VCM</th><th class="n">CPSV</th><th class="n">EOI</th><th class="n">Bookings</th></tr></thead><tbody>';
    var exportRows = [];
    periods.slice().reverse().forEach(function (p) {
      var m = byP[p] || C.derive(C.emptyM());
      var cells = leadChs.map(function (c) { var x = byPC[p + '|' + c]; return x ? x.leads : 0; });
      exportRows.push([C.periodLabel(p, gran, true), Math.round(m.spend), m.leads].concat(cells, [m.ql, m.qlp == null ? '' : (m.qlp * 100).toFixed(1), m.cpl == null ? '' : Math.round(m.cpl), m.cpql == null ? '' : Math.round(m.cpql), m.sv, m.vcm, m.cpsv == null ? '' : Math.round(m.cpsv), m.eoi, m.bk]));
      h += '<tr data-period="' + p + '"' + (p === sel ? ' class="sel"' : '') + '><td>' + esc(C.periodLabel(p, gran)) + '</td><td class="n">' + inr(m.spend) + '</td><td class="n strong">' + num(m.leads) + '</td>' +
        cells.map(function (v) { return '<td class="n sub">' + num(v) + '</td>'; }).join('') +
        '<td class="n">' + num(m.ql) + '</td><td class="n">' + pct(m.qlp) + '</td><td class="n">' + inr(m.cpl) + '</td><td class="n">' + inr(m.cpql) + '</td><td class="n">' + num(m.sv) + '</td><td class="n">' + num(m.vcm) + '</td><td class="n">' + inr(m.cpsv) + '</td><td class="n">' + num(m.eoi) + '</td><td class="n">' + num(m.bk) + '</td></tr>';
    });
    var T = C.total(F);
    var tcells = leadChs.map(function (c) { var s = 0; Object.keys(byPC).forEach(function (k) { if (k.split('|')[1] === c) s += byPC[k].leads; }); return s; });
    h += '</tbody><tfoot><tr><td>Total</td><td class="n">' + inr(T.spend) + '</td><td class="n">' + num(T.leads) + '</td>' + tcells.map(function (v) { return '<td class="n sub">' + num(v) + '</td>'; }).join('') +
      '<td class="n">' + num(T.ql) + '</td><td class="n">' + pct(T.qlp) + '</td><td class="n">' + inr(T.cpl) + '</td><td class="n">' + inr(T.cpql) + '</td><td class="n">' + num(T.sv) + '</td><td class="n">' + num(T.vcm) + '</td><td class="n">' + inr(T.cpsv) + '</td><td class="n">' + num(T.eoi) + '</td><td class="n">' + num(T.bk) + '</td></tr></tfoot></table></div></section>';
    $('#view').innerHTML = h;
    S._export = { head: ['Period', 'Spend', 'Leads'].concat(leadChs.map(function (c) { return 'Leads ' + CH[c].short; }), ['QL', 'QL %', 'CPL', 'CPQL', 'Site visits', 'VCM', 'CPSV', 'EOI', 'Bookings']), rows: exportRows, name: 'bird-song-' + gran + '-report.csv' };
    S._periods = periods;

    var labels = periods.map(function (p) { return gran === 'week' ? C.fmtDay(p) : C.periodLabel(p, gran); });
    var pick = function (ix) { S.sel[gran] = periods[ix]; render(); };
    if (M.add) {
      var chs = ['gsearch', 'gdg', 'meta'].filter(chOn);
      stackedBars('cPeriod', labels, chs.map(function (c) {
        return { label: CH[c].label, color: COLORS[c], data: periods.map(function (p) { var x = byPC[p + '|' + c]; return x ? Math.round(x[M.k]) : 0; }) };
      }), M.f, pick);
    } else {
      lines('cPeriod', labels, [{ label: M.label, color: '#16140f', data: periods.map(function (p) { var x = byP[p]; return x && x[M.k] != null ? (M.k === 'qlp' ? x[M.k] : Math.round(x[M.k])) : null; }) }], M.f, pick);
    }
  }
  function change(k, a, b) {
    if (a == null || b == null || !isFinite(a) || !isFinite(b)) return '<span class="muted">–</span>';
    var lowerBetter = ['cpl', 'cpql', 'cpsv'].indexOf(k) >= 0;
    if (k === 'qlp') {
      var pts = (a - b) * 100;
      return '<span class="' + (pts > 0 ? 'up' : pts < 0 ? 'down' : '') + '">' + (pts > 0 ? '+' : '') + pts.toFixed(1) + ' pts</span>';
    }
    if (b === 0) return a === 0 ? '<span class="muted">0</span>' : '<span class="muted">new</span>';
    var d = (a - b) / b;
    var good = lowerBetter ? d < 0 : d > 0;
    var cls = k === 'spend' ? '' : (d === 0 ? '' : good ? 'up' : 'down');
    return '<span class="' + cls + '">' + (d > 0 ? '+' : '') + Math.round(d * 100) + '%</span>';
  }

  /* ---- campaigns ---- */
  function campLabel(key) {
    var pre = C.campaignKey(S.data.settings.campaignPrefix || '');
    var c = S.data.campaigns[key];
    var k = key;
    if (pre && k.indexOf(pre) === 0) k = k.slice(pre.length).replace(/^-/, '');
    return { short: k || key, full: c ? c.name : key };
  }
  function viewCampaigns() {
    var r = range();
    var F = C.facts(S.data, { from: r.from, to: r.to, ch: S.filter.ch });
    var h = filterBar();
    var rows = C.group(F, function (x, kind) {
      if (kind === 'manual' && !x.fromSales) return null;
      return (x.c || '(untagged)') + '|' + x.ch;
    });
    var list = Object.keys(rows).map(function (k) { var p = k.split('|'); return { key: p[0], ch: p[1], m: rows[k] }; });
    var order = { gsearch: 0, gdg: 1, meta: 2, other: 3 };
    list.sort(function (a, b) { return (order[a.ch] - order[b.ch]) || (b.m.spend - a.m.spend) || (b.m.leads - a.m.leads); });
    h += '<section class="panel"><header class="ph"><h2>Campaign performance</h2><span class="ph-note">Google campaigns are matched to CRM leads by campaign name; visits and EOI follow the lead. Meta leads arrive without a campaign tag, so Meta campaigns show spend only and Meta leads sit on one line. Manual adjustments are not split by campaign.</span></header>' +
      '<div class="tw"><table class="t"><thead><tr><th>Campaign</th><th>Channel</th><th>Type</th><th class="n">Spend</th><th class="n">Share of spend</th><th class="n">Leads</th><th class="n">QL</th><th class="n">QL %</th><th class="n">CPL</th><th class="n">CPQL</th><th class="n">Site visits</th><th class="n">VCM</th><th class="n">EOI</th></tr></thead><tbody>';
    var tot = C.total(F);
    list.forEach(function (x) {
      var lab = x.key === '(untagged)' ? { short: x.ch === 'meta' ? 'Meta leads (no campaign tag in CRM)' : 'Leads with no campaign tag', full: '' } : campLabel(x.key);
      var c = S.data.campaigns[x.key];
      var noSpend = !x.m.spend;
      h += '<tr><td title="' + esc(lab.full) + '">' + (x.key === '(untagged)' ? '<span class="muted">' + esc(lab.short) + '</span>' : '<span class="mono">' + esc(lab.short) + '</span>') + (noSpend && x.key !== '(untagged)' ? ' <span class="tag">not in spend report</span>' : '') + '</td><td>' + chDot(x.ch) + esc(CH[x.ch].short) + '</td><td class="muted">' + esc(c ? c.type : '') + '</td>' +
        '<td class="n">' + (noSpend ? '–' : inr(x.m.spend)) + '</td><td class="n muted">' + (noSpend || !tot.spend ? '–' : pct(x.m.spend / tot.spend)) + '</td>' +
        '<td class="n strong">' + (x.ch === 'meta' && x.key !== '(untagged)' && !x.m.leads ? '<span class="muted">n/a</span>' : num(x.m.leads)) + '</td><td class="n">' + (x.ch === 'meta' && x.key !== '(untagged)' && !x.m.leads ? '<span class="muted">n/a</span>' : num(x.m.ql)) + '</td><td class="n">' + pct(x.m.qlp) + '</td>' +
        '<td class="n">' + (x.m.leads && x.m.spend ? inr(x.m.cpl) : '–') + '</td><td class="n">' + (x.m.ql && x.m.spend ? inr(x.m.cpql) : '–') + '</td>' +
        '<td class="n">' + num(x.m.sv) + '</td><td class="n">' + num(x.m.vcm) + '</td><td class="n">' + num(x.m.eoi) + '</td></tr>';
    });
    h += '</tbody><tfoot><tr><td colspan="3">Total</td><td class="n">' + inr(tot.spend) + '</td><td class="n">100%</td><td class="n">' + num(tot.leads) + '</td><td class="n">' + num(tot.ql) + '</td><td class="n">' + pct(tot.qlp) + '</td><td class="n">' + inr(tot.cpl) + '</td><td class="n">' + inr(tot.cpql) + '</td><td class="n">' + num(tot.sv) + '</td><td class="n">' + num(tot.vcm) + '</td><td class="n">' + num(tot.eoi) + '</td></tr></tfoot></table></div></section>';

    // day-wise campaign spend grid
    var days = r.from ? C.dateRange(r.from, r.to) : [];
    if (days.length > 31) days = days.slice(-31);
    var bySpend = {};
    F.spend.forEach(function (s) { var k = s.c + '|' + s.d; bySpend[k] = (bySpend[k] || 0) + s.v; });
    var camps = list.filter(function (x) { return x.m.spend; });
    if (camps.length) {
      h += '<section class="panel"><header class="ph"><h2>Day-wise spend by campaign</h2><span class="ph-note">' + (days.length === 31 ? 'Last 31 days of the range' : 'Selected range') + '</span></header><div class="tw"><table class="t t-grid"><thead><tr><th>Campaign</th>' +
        days.map(function (d) { return '<th class="n">' + esc(C.fmtDay(d)) + '</th>'; }).join('') + '<th class="n">Total</th></tr></thead><tbody>';
      camps.forEach(function (x) {
        var lab = campLabel(x.key), s = 0;
        h += '<tr><td title="' + esc(lab.full) + '">' + chDot(x.ch) + '<span class="mono">' + esc(lab.short) + '</span></td>' + days.map(function (d) {
          var v = bySpend[x.key + '|' + d] || 0; s += v; return '<td class="n' + (v ? '' : ' muted') + '">' + (v ? num(v) : '·') + '</td>';
        }).join('') + '<td class="n strong">' + num(s) + '</td></tr>';
      });
      h += '</tbody></table></div></section>';
    }
    $('#view').innerHTML = h;
  }

  /* ---------------- admin: uploads & publish ---------------- */
  var UPLOADS = [
    { id: 'google', title: 'Google Ads report', hint: 'Google Ads, Reports, "Ratnaakar Daily Spends Report", Download as CSV. The UTF-16 CSV, a normal CSV or an Excel file all work.', accept: '.csv,.tsv,.txt,.xlsx,.xls' },
    { id: 'meta', title: 'Meta Ads report', hint: 'Ads Manager, Reports, "Ratnaakar Daily Report", Export as .xlsx or .csv.', accept: '.csv,.xlsx,.xls' },
    { id: 'crm', title: 'CRM lead dump', hint: 'The full lead export for the project (CSV or Excel). Test leads and other projects are filtered out automatically.', accept: '.csv,.xlsx,.xls' }
  ];
  function viewUploads() {
    var src = S.data.sources || {};
    var h = '<div class="intro"><h2>Data &amp; publish</h2><p>Upload the three files, check the numbers in the other tabs, then publish. Publishing writes <span class="mono">data/data.json</span> to the GitHub repo, and the Ratnaakar login shows the new numbers within about a minute. Re-uploading a file replaces the dates it covers and keeps everything else.</p></div>';
    h += '<div class="uploads">';
    UPLOADS.forEach(function (u) {
      var s = src[u.id], msg = S.uploadMsg[u.id];
      h += '<section class="panel upl" data-drop="' + u.id + '"><header class="ph"><h3>' + u.title + '</h3></header>' +
        '<div class="up-body"><p class="small muted">' + esc(u.hint) + '</p>' +
        '<div class="up-drop"><button class="btn btn-ink" data-act="pick" data-kind="' + u.id + '">Choose file</button><span class="small muted">or drop it here</span></div>' +
        (msg ? '<p class="up-msg ' + (msg.err ? 'err' : 'ok') + '">' + esc(msg.text) + '</p>' : '') +
        '<dl class="up-state"><dt>In the data</dt><dd>' + (s ? esc(s.file) : '<span class="muted">Nothing loaded</span>') + '</dd>' +
        (s ? '<dt>Dates</dt><dd>' + esc(C.fmtDay(s.from)) + ' to ' + esc(C.fmtDayY(s.to)) + '</dd>' +
          (s.total != null ? '<dt>Spend in file</dt><dd>' + inr(s.total) + (s.costColumn ? ' <span class="muted">from "' + esc(s.costColumn) + '"</span>' : '') + '</dd>' : '<dt>Leads in file</dt><dd>' + num(s.rows) + '</dd>') +
          '<dt>Loaded</dt><dd>' + esc(stamp(s.at)) + '</dd>' : '') + '</dl></div></section>';
    });
    h += '</div>';

    var gh = ghConfig();
    var pm = S.publishMsg;
    h += '<div class="grid-2"><section class="panel"><header class="ph"><h2>Publish to GitHub</h2><span class="ph-note">Your uploads sit only in this browser until you publish</span></header><div class="form pad">' +
      '<p class="small help">This sends the numbers to the repo so the Ratnaakar login sees them. It needs a GitHub token, made once: sign in to GitHub as the account that owns the repo, open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">New fine-grained token</a>, choose <em>Only select repositories</em> → this repo, set <em>Contents</em> to <em>Read and write</em>, generate, paste it below and tick Remember.</p>' +
      '' +
      ghFields(gh) +
      '<div class="actions"><button class="btn btn-ink" data-act="publish">Publish now</button>' + (pm ? '<span class="pub-msg ' + (pm.err ? 'err' : 'ok') + '">' + esc(pm.text) + '</span>' : '') + '</div></div></section>' +
      '<section class="panel"><header class="ph"><h2>Without a token</h2></header><div class="pad"><p class="small">Download the data file and upload it to the repo\'s <span class="mono">data</span> folder from the GitHub website (Add file, Upload files). The result is the same.</p>' +
      '<div class="actions"><button class="btn" data-act="download">Download data.json</button><button class="btn" data-act="pick" data-kind="json">Load a data.json</button>' + (hasDraft() ? '<button class="btn btn-quiet" data-act="discard">Discard unpublished changes</button>' : '') + '</div>' +
      '<p class="small muted">Last published: ' + esc(stamp(S.published && S.published.updatedAt)) + '.</p></div></section></div>';
    $('#view').innerHTML = h;
  }
  function ghFields(gh) {
    return '<div class="row3"><label><span>Owner</span><input id="ghOwner" value="' + esc(gh.owner) + '" placeholder="github-username"></label><label><span>Repository</span><input id="ghRepo" value="' + esc(gh.repo) + '" placeholder="repo-name"></label><label><span>Branch</span><input id="ghBranch" value="' + esc(gh.branch) + '"></label></div>' +
      '<label><span>Token</span><input id="ghToken" type="password" value="' + esc(gh.token) + '" placeholder="github_pat_…" autocomplete="off"></label>' +
      '<label class="check"><input type="checkbox" id="ghRemember"' + (gh.remember ? ' checked' : '') + '> Remember the token on this browser</label>';
  }
  function ghConfig() {
    var saved = store.get('bs.gh') || {}, sess = store.get('bs.ghtoken', true);
    var owner = saved.owner, repo = saved.repo;
    if (!owner && /\.github\.io$/i.test(location.hostname)) {
      owner = location.hostname.split('.')[0];
      var seg = location.pathname.split('/').filter(Boolean)[0];
      repo = seg && !/\.html?$/.test(seg) ? seg : owner + '.github.io';
    }
    return { owner: owner || '', repo: repo || '', branch: saved.branch || 'main', token: saved.token || sess || '', remember: !!saved.token };
  }
  function readGhForm() {
    if (!$('#ghOwner')) return ghConfig();
    var g = { owner: $('#ghOwner').value.trim(), repo: $('#ghRepo').value.trim(), branch: $('#ghBranch').value.trim() || 'main', token: $('#ghToken').value.trim(), remember: $('#ghRemember').checked };
    store.set('bs.gh', { owner: g.owner, repo: g.repo, branch: g.branch, token: g.remember ? g.token : '' });
    store.set('bs.ghtoken', g.token, true);
    return g;
  }
  function b64utf8(s) {
    var bytes = new TextEncoder().encode(s), bin = '';
    for (var i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function b64decodeUtf8(b64) {
    var bin = atob(String(b64 || '').replace(/\s/g, '')), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes);
  }
  // Reads the live data.json from GitHub, lets `build(remote)` produce the new file, writes it back.
  // Retries once if someone else published in between.
  function pushData(build, setMsg) {
    var g = readGhForm();
    if (!g.owner || !g.repo || !g.token) return Promise.reject(new Error('Fill in owner, repository and token first.'));
    var url = 'https://api.github.com/repos/' + encodeURIComponent(g.owner) + '/' + encodeURIComponent(g.repo) + '/contents/' + DATA_URL;
    var headers = { Authorization: 'Bearer ' + g.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
    var attempt = function (n) {
      return fetch(url + '?ref=' + encodeURIComponent(g.branch) + '&t=' + Date.now(), { headers: headers, cache: 'no-store' })
        .then(function (r) {
          if (r.status === 404) return null;
          if (r.status === 401) throw new Error('GitHub rejected the token (401). Check that it has not expired.');
          if (!r.ok) throw new Error('GitHub answered ' + r.status + ' when reading the current file.');
          return r.json();
        })
        .then(function (cur) {
          if (!cur || cur.content) return cur;
          // Files over 1 MB come back without content: fetch the raw file.
          return fetch(url + '?ref=' + encodeURIComponent(g.branch), { headers: Object.assign({}, headers, { Accept: 'application/vnd.github.raw+json' }), cache: 'no-store' })
            .then(function (r) { return r.text(); }).then(function (t) { cur.rawText = t; return cur; });
        })
        .then(function (cur) {
          var remote = null;
          if (cur) { try { remote = normalise(JSON.parse(cur.rawText != null ? cur.rawText : b64decodeUtf8(cur.content))); } catch (e) { remote = null; } }
          var out = build(remote);
          out.updatedAt = new Date().toISOString();
          var body = { message: 'Update Bird Song dashboard data (' + todayIST() + ')', content: b64utf8(JSON.stringify(out)), branch: g.branch };
          if (cur && cur.sha) body.sha = cur.sha;
          return fetch(url, { method: 'PUT', headers: headers, body: JSON.stringify(body) }).then(function (r) {
            if (r.ok) return out;
            if ((r.status === 409 || r.status === 422) && n < 1) return attempt(n + 1);
            return r.json().catch(function () { return {}; }).then(function (j) {
              var why = j && j.message ? j.message : 'HTTP ' + r.status;
              if (r.status === 403 || r.status === 404) why += '. The token needs Contents: read and write on ' + g.owner + '/' + g.repo + '.';
              throw new Error('Publish failed: ' + why);
            });
          });
        });
    };
    if (setMsg) setMsg({ text: 'Publishing…' });
    return attempt(0);
  }
  function publish() {
    readGhForm();
    S.publishMsg = { text: 'Publishing…' }; render();
    // Keep visits/EOI that the sales team published after this browser's draft began.
    pushData(function (remote) {
      var out = clone(S.data);
      if (!remote) return out;
      out.creatives = Object.assign({}, remote.creatives || {}, out.creatives || {});
      out.creativeLib = Object.assign({}, remote.creativeLib || {}, out.creativeLib || {});
      out.adCreative = Object.assign({}, remote.adCreative || {}, out.adCreative || {});
      return C.unionSales(out, remote);
    })
      .then(function (out) {
        S.data = out; S.published = clone(out);
        store.del('bs.draft');
        S.publishMsg = { text: 'Published at ' + stamp(out.updatedAt) + '. GitHub Pages refreshes in about a minute.' };
        setUpdated(); renderDraftBar(); render();
      })
      .catch(function (e) { S.publishMsg = { err: true, text: e.message || String(e) }; render(); });
  }

  function download(name, text, type) {
    var blob = new Blob([text], { type: type || 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function pickFile(kind) {
    var inp = document.createElement('input');
    inp.type = 'file';
    var u = UPLOADS.filter(function (x) { return x.id === kind; })[0];
    inp.accept = kind === 'json' ? '.json,application/json' : kind === 'sales' ? '.xlsx,.xls,.csv' : (u ? u.accept : '');
    inp.style.display = 'none';
    inp.addEventListener('change', function () { if (inp.files && inp.files[0]) handleFile(kind, inp.files[0]); inp.remove(); });
    document.body.appendChild(inp);
    inp.click();
  }
  function handleFile(kind, file) {
    var reader = new FileReader();
    reader.onerror = function () { S.uploadMsg[kind] = { err: true, text: 'Could not read the file.' }; render(); };
    reader.onload = function () {
      var buf = reader.result;
      var needX = /\.(xlsx|xls|xlsm)$/i.test(file.name) || (new Uint8Array(buf)[0] === 0x50 && new Uint8Array(buf)[1] === 0x4B);
      (needX ? loadXLSX() : Promise.resolve(window.XLSX)).then(function (X) {
        if (kind === 'json') {
          var d = normalise(JSON.parse(C.decodeBytes(buf)));
          if (!Array.isArray(d.spend) || !Array.isArray(d.leads)) throw new Error('That JSON is not a dashboard data file.');
          S.data = d; saveDraft();
          toast('Loaded ' + file.name + '. Publish to make it live.');
          return;
        }
        if (kind === 'sales') {
          var p0 = C.parseSales(C.readSheets(buf, file.name, X), salesWindow());
          S.pending = { events: p0.events, removed: S.pending.removed || [], file: file.name, issues: p0.issues, counts: p0.counts };
          S.salesMsg = null;
          return;
        }
        var table = C.readTable(buf, file.name, X);
        if (kind === 'crm') {
          var p = C.parseCRM(table, S.data.settings);
          C.mergeLeads(S.data, p, file.name);
          var drop = [];
          if (p.dropped.otherProject) drop.push(p.dropped.otherProject + ' from other projects skipped');
          if (p.dropped.duplicate) drop.push(p.dropped.duplicate + ' duplicate lead numbers skipped');
          var unmapped = Object.keys(p.sources).filter(function (s) { return !S.data.settings.mapping[s.toLowerCase()]; });
          S.uploadMsg.crm = { text: 'Read ' + p.total + ' leads, ' + C.fmtDay(p.from) + ' to ' + C.fmtDayY(p.to) + '.' + (drop.length ? ' ' + drop.join(', ') + '.' : '') + (unmapped.length ? ' Not counted (not performance marketing): ' + unmapped.join(', ') + '.' : '') };
        } else {
          var sp = C.parseSpend(table, kind);
          var kept = C.mergeSpend(S.data, sp, kind, file.name);
          var perDay = sp.total / (C.dayDiff(sp.from, sp.to) + 1);
          S.uploadMsg[kind] = { text: 'Read ' + sp.rows.length + ' rows' + (sp.adCount ? ' across ' + sp.adCount + ' ads' : ', no Ad ID column (Creatives tab will not get this spend)') + ', ' + C.fmtDay(sp.from) + ' to ' + C.fmtDayY(sp.to) + ', ' + inr(sp.total) + ' (money read from "' + sp.mapping.cost + '").' + (perDay > 500000 ? ' Check this: that is over ₹5 L a day.' : '') +
            (kept.length ? ' WARNING: ' + kept.length + ' campaign(s) are missing from this file, so their earlier spend was kept and is not updated: ' + kept.map(function (k) { return campLabel(k.key).short + ' (' + inr(k.total) + ', up to ' + C.fmtDay(k.to) + ')'; }).join(', ') + '. Download the report with all campaigns and accounts, then upload it again.' : '') };
        }
        S.data.updatedAt = new Date().toISOString();
        var span = C.dataSpan(S.data);
        if (span.to) { S.sel.day = span.to; S.sel.week = C.weekStart(span.to); S.sel.month = C.monthKey(span.to); }
        saveDraft();
      }).catch(function (e) {
        if (kind === 'sales') { S.pending = { events: [], removed: S.pending.removed || [], file: '', issues: [] }; S.salesMsg = { err: true, text: e.message || String(e) }; return; }
        S.uploadMsg[kind] = { err: true, text: e.message || String(e) };
      }).then(function () { setUpdated(); render(); });
    };
    reader.readAsArrayBuffer(file);
  }

  /* ---------------- creatives ---------------- */
  // A creative is one image/idea; it can run as many ads (different Ad IDs) across campaigns and platforms.
  // data.creativeLib = { cid: { name, img, v, deleted } }, data.adCreative = { adId: cid or '' }.
  S.imgCache = {}; S.crMode = 'creative'; S.selCreative = null; S.crBreak = 'c'; S.crChecked = {};
  var NONE = '__none';
  function lib() { return S.data.creativeLib || {}; }
  function liveCreatives() { var L = lib(); return Object.keys(L).filter(function (k) { return !L[k].deleted; }); }
  function cidOf(ad) { var c = (S.data.adCreative || {})[ad]; return c && lib()[c] && !lib()[c].deleted ? c : ''; }
  function crName(cid) { return cid === NONE ? 'Not assigned to a creative' : ((lib()[cid] || {}).name || 'Untitled creative'); }
  function crImg(cid) {
    if (S.imgCache[cid]) return S.imgCache[cid];
    var cr = lib()[cid];
    return cr && cr.img ? cr.img + '?v=' + encodeURIComponent(cr.v || '') : '';
  }
  function adMeta(ad) {
    var m = (S.data.ads || {})[ad] || {};
    return { ch: m.ch || (ad.length > 14 ? 'meta' : 'gdg'), c: m.c || '', set: C.adSet(S.data, ad), name: m.name || m.crmName || '' };
  }
  var MCOLS = [['spend', 'Spend', inr], ['leads', 'Leads', num], ['ql', 'QL', num], ['qlp', 'QL %', pct], ['cpl', 'CPL', inr], ['cpql', 'CPQL', inr], ['sv', 'Site visits', num], ['vcm', 'VCM', num], ['eoi', 'EOI', num]];
  function mHead() { return MCOLS.map(function (c) { return '<th class="n">' + c[1] + '</th>'; }).join(''); }
  function mCells(m) { return MCOLS.map(function (c) { return '<td class="n' + (c[0] === 'leads' ? ' strong' : '') + '">' + (c[0] === 'spend' && !m.spend ? '–' : c[2](m[c[0]])) + '</td>'; }).join(''); }
  function sumInto(T, m) { ['spend', 'leads', 'ql', 'uq', 'tbd', 'sv', 'vcm', 'eoi', 'bk'].forEach(function (f) { T[f] += m[f] || 0; }); return T; }

  function creativeFacts() {
    var r = range(), chF = S.filter.ch;
    var F = C.facts(S.data, { from: r.from, to: r.to, ch: chF });
    var showSearch = chF === 'gsearch';
    F.keep = function (ch) { return showSearch ? ch === 'gsearch' : ch !== 'gsearch'; };
    F.showSearch = showSearch;
    return F;
  }
  // rows: every ad seen in spend or leads, with metrics
  function adRows(F) {
    var by = C.group(F, function (x, kind) {
      if (!F.keep(x.ch)) return null;
      if (kind === 'manual' && !x.fromSales) return null;
      return x.ad ? 'ad|' + x.ad : 'na|' + x.ch + '|' + (x.c || '');
    });
    var ads = [], loose = [];
    Object.keys(by).forEach(function (k) {
      var p = k.split('|'), m = by[k];
      if (p[0] === 'ad') { var am = adMeta(p[1]); ads.push({ ad: p[1], ch: am.ch, c: am.c, set: am.set, cid: cidOf(p[1]), m: m }); }
      else if (m.leads || m.spend || m.sv) loose.push({ ch: p[1], c: p[2], m: m });
    });
    ads = ads.filter(function (x) { return x.m.spend || x.m.leads || x.m.sv; });
    ads.sort(function (x, y) { return (y.m.spend - x.m.spend) || (y.m.leads - x.m.leads); });
    return { ads: ads, loose: loose };
  }

  function viewCreatives() {
    var F = creativeFacts(), R = adRows(F), isAdmin = S.role === 'admin';
    var h = filterBar();
    h += '<div class="cr-bar"><div class="seg" role="group" aria-label="View"><button class="' + (S.crMode === 'creative' ? 'on' : '') + '" data-crmode="creative">By creative</button><button class="' + (S.crMode === 'ad' ? 'on' : '') + '" data-crmode="ad">By ad ID' + (isAdmin ? ' (assign)' : '') + '</button></div>' +
      '<p class="small muted">' + (F.showSearch ? 'Search ads. Leads are matched to their ad through the CRM ad group ID.' : 'Demand Gen and Meta. One creative can run as many ads across campaigns and platforms; its numbers add up all of them. Leads match to ads by CRM ad ID, else by ad group / ad set ID.') + '</p></div>';
    if (!R.ads.length) { $('#view').innerHTML = h + '<div class="empty"><h2>No ad-level data in this range</h2><p>Upload Google and Meta reports that include the Ad ID column.</p></div>'; return; }
    h += S.crMode === 'ad' ? adView(R, isAdmin) : creativeView(R, isAdmin);
    $('#view').innerHTML = h;
  }

  function creativeView(R, isAdmin) {
    var groups = {};
    R.ads.forEach(function (x) { var k = x.cid || NONE; (groups[k] = groups[k] || { cid: k, ads: [], m: C.emptyM(), chs: {} }); var g = groups[k]; g.ads.push(x); sumInto(g.m, x.m); g.chs[x.ch] = 1; });
    liveCreatives().forEach(function (cid) { if (!groups[cid]) groups[cid] = { cid: cid, ads: [], m: C.emptyM(), chs: {} }; });
    var list = Object.keys(groups).map(function (k) { C.derive(groups[k].m); return groups[k]; });
    list.sort(function (a, b) { return (a.cid === NONE) - (b.cid === NONE) || (b.m.spend - a.m.spend) || crName(a.cid).localeCompare(crName(b.cid)); });
    var best = null;
    list.forEach(function (g) { if (g.cid !== NONE && g.m.ql >= 3 && g.m.cpql != null && (!best || g.m.cpql < best.m.cpql)) best = g; });
    var h = '';
    if (isAdmin) {
      h += '<form class="panel cr-new" id="crNewForm"><span class="strong">New creative</span><input name="name" placeholder="Name, e.g. Plot aerial static" maxlength="80" required><label class="btn btn-sm"><input type="file" name="img" accept="image/*" hidden><span>Choose image</span></label><button class="btn btn-ink btn-sm" type="submit">Create</button><span class="small muted">Then tick its ads under "By ad ID" and assign them.</span></form>';
    }
    h += '<div class="cr-grid">';
    list.forEach(function (g) {
      var img = g.cid === NONE ? '' : crImg(g.cid), on = S.selCreative === g.cid;
      var tags = '';
      if (best && best.cid === g.cid) tags += '<span class="tag tag-good">Lowest CPQL</span>';
      if (g.m.spend > 0 && !g.m.leads) tags += '<span class="tag">No leads yet</span>';
      h += '<article class="cr' + (on ? ' on' : '') + (g.cid === NONE ? ' cr-none' : '') + '">' +
        '<button class="cr-img' + (img ? '' : ' none') + '" data-act="crSel" data-cid="' + g.cid + '">' +
        (img ? '<img src="' + esc(img) + '" alt="" loading="lazy">' : '<span>' + (g.cid === NONE ? g.ads.length + ' ads not assigned yet' : 'No image yet') + '</span>') + '</button>' +
        '<div class="cr-body"><div class="cr-top">' + Object.keys(g.chs).map(function (c) { return chDot(c) + esc(CH[c].short); }).join(' &nbsp;') + (g.ads.length ? ' <span class="muted">· ' + g.ads.length + ' ad' + (g.ads.length > 1 ? 's' : '') + '</span>' : '<span class="muted">No ads assigned</span>') + '</div>' +
        (isAdmin && g.cid !== NONE ? '<input class="cr-name-in" data-crname="' + g.cid + '" value="' + esc(crName(g.cid)) + '">' : '<div class="cr-name">' + esc(crName(g.cid)) + '</div>') +
        (tags ? '<div class="cr-tags">' + tags + '</div>' : '') +
        '<dl class="cr-m"><div><dt>Spend</dt><dd>' + inr(g.m.spend) + '</dd></div><div><dt>Leads</dt><dd>' + num(g.m.leads) + '</dd></div><div><dt>QL</dt><dd>' + num(g.m.ql) + '</dd></div>' +
        '<div><dt>CPL</dt><dd>' + inr(g.m.cpl) + '</dd></div><div><dt>CPQL</dt><dd>' + inr(g.m.cpql) + '</dd></div><div><dt>Site visits</dt><dd>' + num(g.m.sv) + '</dd></div></dl>' +
        '<div class="cr-actions"><button class="btn btn-sm' + (on ? ' btn-ink' : '') + '" data-act="crSel" data-cid="' + g.cid + '">' + (on ? 'Showing breakdown' : 'Breakdown') + '</button>' +
        (isAdmin && g.cid !== NONE ? '<button class="btn btn-sm btn-quiet" data-act="crImg" data-cid="' + g.cid + '">' + (img ? 'Replace image' : 'Add image') + '</button><button class="btn btn-sm btn-quiet" data-act="crDel" data-cid="' + g.cid + '">Delete</button>' : '') +
        '</div></div></article>';
    });
    h += '</div>';

    // comparison table
    h += '<section class="panel"><header class="ph"><h2>Creative comparison</h2><button class="btn btn-sm push" data-act="exportCr">Download CSV</button></header><div class="tw"><table class="t t-click"><thead><tr><th></th><th>Creative</th><th class="n">Ads</th><th>Platforms</th>' + mHead() + '</tr></thead><tbody>';
    var exp = [];
    list.forEach(function (g) {
      if (!g.ads.length) return;
      var img = g.cid === NONE ? '' : crImg(g.cid);
      exp.push([crName(g.cid), g.ads.length, Object.keys(g.chs).map(function (c) { return CH[c].short; }).join(' + ')].concat(MCOLS.map(function (c) { var v = g.m[c[0]]; return v == null ? '' : c[0] === 'qlp' ? (v * 100).toFixed(1) : Math.round(v); })));
      h += '<tr data-cidrow="' + g.cid + '"' + (S.selCreative === g.cid ? ' class="sel"' : g.cid === NONE ? ' class="dim"' : '') + '><td class="thumb-td">' + (img ? '<span class="thumb"><img src="' + esc(img) + '" alt=""></span>' : '') + '</td><td>' + esc(crName(g.cid)) + '</td><td class="n">' + g.ads.length + '</td><td>' + Object.keys(g.chs).map(function (c) { return chDot(c) + esc(CH[c].short); }).join(' ') + '</td>' + mCells(g.m) + '</tr>';
    });
    var lm = C.emptyM(); R.loose.forEach(function (x) { sumInto(lm, x.m); }); C.derive(lm);
    if (lm.leads || lm.spend) h += '<tr class="dim"><td></td><td>Not tied to any ad</td><td class="n">–</td><td></td>' + mCells(lm) + '</tr>';
    h += '</tbody></table></div></section>';
    S._exportCr = { head: ['Creative', 'Ads', 'Platforms'].concat(MCOLS.map(function (c) { return c[1]; })), rows: exp };

    // breakdown of the selected creative
    var sel = S.selCreative && groups[S.selCreative] ? groups[S.selCreative] : null;
    if (sel && sel.ads.length) {
      var key = { ch: function (x) { return x.ch; }, c: function (x) { return x.ch + '|' + x.c; }, set: function (x) { return x.ch + '|' + x.c + '|' + (x.set || ''); }, ad: function (x) { return x.ad; } }[S.crBreak];
      var rows = {};
      sel.ads.forEach(function (x) { var k = key(x); var rr = rows[k] || (rows[k] = { x: x, m: C.emptyM(), n: 0 }); sumInto(rr.m, x.m); rr.n++; });
      var labels = { ch: 'Platform', c: 'Campaign', set: 'Ad set / ad group', ad: 'Ad' };
      h += '<section class="panel" id="crBreak"><header class="ph"><h2>' + esc(crName(sel.cid)) + ': breakdown</h2><div class="seg seg-sm push" role="group" aria-label="Breakdown">' +
        ['ch', 'c', 'set', 'ad'].map(function (b) { return '<button class="' + (S.crBreak === b ? 'on' : '') + '" data-crbreak="' + b + '">' + { ch: 'Platform', c: 'Campaign', set: 'Ad set', ad: 'Ad ID' }[b] + '</button>'; }).join('') + '</div></header>' +
        '<div class="tw"><table class="t"><thead><tr><th>' + labels[S.crBreak] + '</th>' + (S.crBreak !== 'ch' ? '<th>Platform</th>' : '') + (S.crBreak === 'set' || S.crBreak === 'ad' ? '<th>Campaign</th>' : '') + (S.crBreak === 'ad' ? '<th>Ad set</th>' : '') + '<th class="n">Ads</th>' + mHead() + '</tr></thead><tbody>';
      Object.keys(rows).map(function (k) { C.derive(rows[k].m); return rows[k]; }).sort(function (a, b) { return b.m.spend - a.m.spend; }).forEach(function (rr) {
        var x = rr.x, camp = x.c ? campLabel(x.c).short : '–';
        var first = S.crBreak === 'ch' ? chDot(x.ch) + esc(CH[x.ch].label) : S.crBreak === 'c' ? '<span class="mono">' + esc(camp) + '</span>' : S.crBreak === 'set' ? esc(x.set || 'Not in report') : '<span class="mono">' + esc(x.ad) + '</span>';
        h += '<tr><td>' + first + '</td>' + (S.crBreak !== 'ch' ? '<td>' + chDot(x.ch) + esc(CH[x.ch].short) + '</td>' : '') + (S.crBreak === 'set' || S.crBreak === 'ad' ? '<td class="mono small">' + esc(camp) + '</td>' : '') + (S.crBreak === 'ad' ? '<td class="small">' + esc(x.set || '–') + '</td>' : '') + '<td class="n">' + rr.n + '</td>' + mCells(rr.m) + '</tr>';
      });
      h += '</tbody><tfoot><tr><td colspan="' + (S.crBreak === 'ch' ? 1 : S.crBreak === 'c' ? 2 : S.crBreak === 'set' ? 3 : 4) + '">Total</td><td class="n">' + sel.ads.length + '</td>' + mCells(sel.m) + '</tr></tfoot></table></div></section>';
    } else if (sel) {
      h += '<p class="note">No ads are assigned to ' + esc(crName(sel.cid)) + ' yet.' + (isAdmin ? ' Switch to "By ad ID", tick its ads and assign them.' : '') + '</p>';
    }
    return h;
  }

  function adView(R, isAdmin) {
    var h = '';
    var opts = liveCreatives().sort(function (a, b) { return crName(a).localeCompare(crName(b)); });
    if (isAdmin) {
      h += '<div class="panel cr-assign"><span class="strong">Assign ticked ads to</span><select id="crAssignTo"><option value="">Choose a creative…</option>' + opts.map(function (c) { return '<option value="' + c + '">' + esc(crName(c)) + '</option>'; }).join('') + '<option value="">— Not assigned —</option></select>' +
        '<button class="btn btn-ink btn-sm" data-act="crAssign">Assign</button><button class="btn btn-sm btn-quiet" data-act="crUnassign">Unassign ticked</button>' +
        '<span class="small muted">' + Object.keys(S.crChecked).filter(function (k) { return S.crChecked[k]; }).length + ' ticked' + (opts.length ? '' : '. Create a creative first under "By creative".') + '</span></div>';
    }
    h += '<section class="panel"><header class="ph"><h2>Ad-level performance</h2><span class="ph-note">Every Ad ID from the Google and Meta reports</span><button class="btn btn-sm push" data-act="exportAds">Download CSV</button></header><div class="tw"><table class="t"><thead><tr>' + (isAdmin ? '<th class="chk"><input type="checkbox" id="crAll" aria-label="Tick all"></th>' : '') + '<th></th><th>Creative</th><th>Ad ID</th><th>Platform</th><th>Campaign</th><th>Ad set / ad group</th>' + mHead() + '</tr></thead><tbody>';
    var exp = [];
    R.ads.forEach(function (x) {
      var img = x.cid ? crImg(x.cid) : '', camp = x.c ? campLabel(x.c).short : '';
      exp.push([x.cid ? crName(x.cid) : '', x.ad, CH[x.ch].label, camp, x.set].concat(MCOLS.map(function (c) { var v = x.m[c[0]]; return v == null ? '' : c[0] === 'qlp' ? (v * 100).toFixed(1) : Math.round(v); })));
      h += '<tr>' + (isAdmin ? '<td class="chk"><input type="checkbox" data-crchk="' + x.ad + '"' + (S.crChecked[x.ad] ? ' checked' : '') + '></td>' : '') +
        '<td class="thumb-td">' + (img ? '<span class="thumb"><img src="' + esc(img) + '" alt=""></span>' : '') + '</td><td>' + (x.cid ? esc(crName(x.cid)) : '<span class="muted">Not assigned</span>') + '</td><td class="mono small">' + x.ad + '</td><td>' + chDot(x.ch) + esc(CH[x.ch].short) + '</td><td class="mono small">' + esc(camp) + '</td><td class="small">' + esc(x.set || '–') + '</td>' + mCells(x.m) + '</tr>';
    });
    R.loose.forEach(function (x) {
      h += '<tr class="dim">' + (isAdmin ? '<td></td>' : '') + '<td></td><td>' + (x.m.spend ? 'Spend from a report without the Ad ID column' : 'Ad not identified') + '</td><td></td><td>' + chDot(x.ch) + esc(CH[x.ch].short) + '</td><td class="mono small">' + esc(x.c ? campLabel(x.c).short : '') + '</td><td></td>' + mCells(x.m) + '</tr>';
    });
    h += '</tbody></table></div></section>';
    S._exportAds = { head: ['Creative', 'Ad ID', 'Platform', 'Campaign', 'Ad set'].concat(MCOLS.map(function (c) { return c[1]; })), rows: exp };
    return h;
  }

  function zoom(cid) {
    var img = crImg(cid); if (!img) return;
    var lb = $('#lightbox');
    lb.innerHTML = '<figure><img src="' + esc(img) + '" alt=""><figcaption><strong>' + esc(crName(cid)) + '</strong></figcaption></figure>';
    lb.hidden = false;
  }
  function resizeImage(file) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onerror = function () { rej(new Error('Could not read the image.')); };
      fr.onload = function () {
        var im = new Image();
        im.onerror = function () { rej(new Error('That file is not an image the browser can open (use JPG or PNG).')); };
        im.onload = function () {
          var max = 1080, w = im.naturalWidth, h = im.naturalHeight, k = Math.min(1, max / Math.max(w, h));
          var cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
          var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height);
          res(cv.toDataURL('image/jpeg', 0.85));
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  function ghHeaders(g) { return { Authorization: 'Bearer ' + g.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }; }
  function putFile(path, b64, message) {
    var g = readGhForm();
    if (!g.owner || !g.repo || !g.token) return Promise.reject(new Error('Save the GitHub token under Data & publish first.'));
    var url = 'https://api.github.com/repos/' + encodeURIComponent(g.owner) + '/' + encodeURIComponent(g.repo) + '/contents/' + path;
    return fetch(url + '?ref=' + encodeURIComponent(g.branch) + '&t=' + Date.now(), { headers: ghHeaders(g), cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (cur) {
        var body = { message: message, content: b64, branch: g.branch };
        if (cur && cur.sha) body.sha = cur.sha;
        return fetch(url, { method: 'PUT', headers: ghHeaders(g), body: JSON.stringify(body) });
      })
      .then(function (r) { if (!r.ok) throw new Error('Image upload failed (GitHub ' + r.status + '). Check the token.'); return r.json(); });
  }
  // Applies one creative change straight to the live data.json (not the draft) and mirrors it locally.
  function crOp(fn) {
    var apply = function (d) { if (!d) return; d.creativeLib = d.creativeLib || {}; d.adCreative = d.adCreative || {}; fn(d); };
    return pushData(function (remote) { var base = remote || clone(S.published || S.data); apply(base); return base; })
      .then(function (out) {
        apply(S.data);
        if (S.published) { apply(S.published); S.published.updatedAt = out.updatedAt; }
        if (hasDraft()) saveDraft();
        return out;
      });
  }
  function withImage(cid, file) {
    return resizeImage(file).then(function (dataUrl) {
      S.imgCache[cid] = dataUrl; render();
      var path = 'creatives/' + cid + '.jpg';
      return putFile(path, dataUrl.split(',')[1], 'Creative image: ' + crName(cid)).then(function () { return { img: path, v: Date.now().toString(36) }; });
    });
  }
  function pickImage(cid) {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*'; inp.style.display = 'none';
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0]; inp.remove();
      if (!f) return;
      toast('Uploading image…');
      withImage(cid, f).then(function (p) { return crOp(function (d) { d.creativeLib[cid] = Object.assign({}, d.creativeLib[cid] || {}, p); }); })
        .then(function () { toast('Image saved. Everyone sees it within about a minute.'); render(); })
        .catch(function (e) { delete S.imgCache[cid]; toast(e.message || String(e)); render(); });
    });
    document.body.appendChild(inp); inp.click();
  }
  function createCreative(form) {
    var name = String(form.name.value || '').trim(), file = form.img.files && form.img.files[0];
    if (!name) return;
    var cid = 'cr' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    toast('Saving creative…');
    (file ? withImage(cid, file) : Promise.resolve({}))
      .then(function (p) { return crOp(function (d) { d.creativeLib[cid] = Object.assign({ name: name, at: new Date().toISOString() }, p); }); })
      .then(function () { S.selCreative = cid; toast('Creative "' + name + '" saved. Assign its ads under "By ad ID".'); render(); })
      .catch(function (e) { delete S.imgCache[cid]; toast(e.message || String(e)); render(); });
  }
  function assignTicked(cid) {
    var ads = Object.keys(S.crChecked).filter(function (k) { return S.crChecked[k]; });
    if (!ads.length) { toast('Tick the ads to assign first.'); return; }
    crOp(function (d) { ads.forEach(function (a) { d.adCreative[a] = cid; }); })
      .then(function () { S.crChecked = {}; toast(ads.length + ' ad(s) ' + (cid ? 'assigned to ' + crName(cid) : 'unassigned') + '.'); render(); })
      .catch(function (e) { toast(e.message || String(e)); });
  }

  /* ---------------- sales team upload ---------------- */
  function salesWindow() {
    var span = C.dataSpan(S.data), p = S.data.plan || {};
    var from = [p.start, span.from].filter(Boolean).sort()[0] || '2026-01-01';
    return { from: C.addDays(from, -30), to: C.addDays(todayIST(), 1) };
  }
  var TYPE_LABEL = { sv: 'Site visit', vcm: 'VCM', eoi: 'EOI', bk: 'Booking' };
  function mapCell(e) {
    var m = C.salesChannel(S.data, e);
    if (m.ch === 'other') return '<span class="muted">Not counted' + (m.via === 'test' ? ' (test lead)' : m.src ? ' (' + esc(m.src) + ')' : '') + '</span>';
    var camp = m.c ? ' <span class="mono muted">' + esc(campLabel(m.c).short) + '</span>' : '';
    return chDot(m.ch) + esc(CH[m.ch].short) + camp + (m.via === 'sheet' ? ' <span class="tag" title="Lead number not in the CRM dump yet, so the Source column of the sales file was used">from sheet</span>' : '');
  }
  function viewSales() {
    var P = S.pending, isAdmin = S.role === 'admin';
    var h = '<div class="intro"><h2>Sales upload: visits, VCM, EOI, bookings</h2><p>Upload the Ratnaakar sales sheet (Visits and EOI tabs; a Booking tab works the same way). Each row is matched to its campaign and platform by Lead Number from the CRM dump. Only Google Search, Demand Gen and Meta leads are counted on the dashboard. Uploading the same sheet again is safe: a lead counts once per type per date.</p></div>';
    h += '<section class="panel upl" data-drop="sales"><header class="ph"><h2>1. Upload the sales sheet</h2></header><div class="up-body">' +
      '<div class="up-drop"><button class="btn btn-ink" data-act="pick" data-kind="sales">Choose file</button><span class="small muted">or drop the .xlsx here</span></div>' +
      (S.salesMsg ? '<p class="up-msg ' + (S.salesMsg.err ? 'err' : 'ok') + '">' + esc(S.salesMsg.text) + '</p>' : '') + '</div></section>';

    if (P.events.length || (P.removed && P.removed.length)) {
      var cnt = P.counts || {};
      h += '<section class="panel"><header class="ph"><h2>2. Check and publish</h2><span class="ph-note">' + esc(P.file || '') + (P.events.length ? ': ' + [cnt.sv ? cnt.sv + ' site visits' : '', cnt.vcm ? cnt.vcm + ' VCM' : '', cnt.eoi ? cnt.eoi + ' EOI' : '', cnt.bk ? cnt.bk + ' bookings' : ''].filter(Boolean).join(', ') : '') + (P.removed.length ? '; ' + P.removed.length + ' row(s) to remove' : '') + '</span></header>';
      if (P.issues && P.issues.length) h += '<ul class="issues">' + P.issues.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
      if (P.events.length) {
        h += '<div class="tw"><table class="t"><thead><tr><th>Lead number</th><th>Type</th><th>Date</th><th>Source in sheet</th><th>Counts as</th></tr></thead><tbody>';
        P.events.forEach(function (e) {
          h += '<tr><td class="mono">' + esc(e.lead) + '</td><td>' + TYPE_LABEL[e.t] + '</td><td>' + esc(C.fmtDayY(e.d)) + (e.was ? ' <span class="tag" title="Excel had this as ' + esc(C.fmtDayY(e.was)) + '">fixed from ' + esc(C.fmtDay(e.was)) + '</span>' : '') + '</td><td class="muted">' + esc(e.src) + '</td><td>' + mapCell(e) + '</td></tr>';
        });
        h += '</tbody></table></div>';
      }
      h += '<div class="pad">';
      if (isAdmin) {
        h += '<div class="actions"><button class="btn btn-ink" data-act="salesApply">Add to dashboard data</button><button class="btn btn-quiet" data-act="salesCancel">Cancel</button><span class="small muted">Then publish from the yellow bar.</span></div>';
      } else {
        var gh = ghConfig();
        h += '<div class="form">' + (gh.token ? '<details class="ghbox"><summary>GitHub settings (saved)</summary>' + ghFields(gh) + '</details>' : '<p class="small help">First time on this computer: paste the GitHub token the PropertyPistol team gave you and tick Remember. You will not be asked again on this browser.</p>' + ghFields(gh)) +
          '<div class="actions"><button class="btn btn-ink" data-act="salesPublish">Publish to dashboard</button><button class="btn btn-quiet" data-act="salesCancel">Cancel</button>' +
          (S.salesPubMsg ? '<span class="pub-msg ' + (S.salesPubMsg.err ? 'err' : 'ok') + '">' + esc(S.salesPubMsg.text) + '</span>' : '') + '</div></div>';
      }
      h += '</div></section>';
    } else if (S.salesPubMsg && !S.salesPubMsg.err) {
      h += '<p class="up-msg ok pad">' + esc(S.salesPubMsg.text) + '</p>';
    }

    var list = (S.data.sales || []).slice().sort(function (x, y) { return x.d < y.d ? 1 : x.d > y.d ? -1 : x.t < y.t ? -1 : 1; });
    var tot = { sv: 0, vcm: 0, eoi: 0, bk: 0 }, counted = { sv: 0, vcm: 0, eoi: 0, bk: 0 };
    list.forEach(function (e) { tot[e.t]++; if (C.salesChannel(S.data, e).ch !== 'other') counted[e.t]++; });
    h += '<section class="panel"><header class="ph"><h2>Uploaded so far</h2><span class="ph-note">Counted on the dashboard: ' + counted.sv + ' site visits, ' + counted.vcm + ' VCM, ' + counted.eoi + ' EOI, ' + counted.bk + ' bookings (of ' + list.length + ' rows uploaded)</span></header>' +
      '<div class="tw"><table class="t"><thead><tr><th>Date</th><th>Type</th><th>Lead number</th><th>Counts as</th><th>File</th><th></th></tr></thead><tbody>';
    if (!list.length) h += '<tr><td colspan="6" class="muted">Nothing uploaded yet.</td></tr>';
    list.forEach(function (e) {
      var gone = P.removed && P.removed.indexOf(e.k) >= 0;
      h += '<tr' + (gone ? ' class="dim"' : '') + ' data-key="' + esc(e.k) + '"><td>' + esc(C.fmtDay(e.d, true) + ' ' + e.d.slice(0, 4)) + '</td><td>' + TYPE_LABEL[e.t] + '</td><td class="mono">' + esc(e.lead) + '</td><td>' + mapCell(e) + '</td><td class="muted small">' + esc(e.file || '') + '</td><td class="n">' +
        (gone ? '<span class="small muted">will be removed</span>' : '<button class="btn btn-sm btn-quiet" data-act="salesRemove">Remove</button>') + '</td></tr>';
    });
    h += '</tbody></table></div></section>';
    $('#view').innerHTML = h;
  }
  function salesPublish() {
    var P = S.pending;
    readGhForm();
    S.salesPubMsg = { text: 'Publishing…' }; render();
    pushData(function (remote) {
      var base = remote || clone(S.data);
      C.mergeSales(base, P.events, P.removed, P.file);
      return base;
    }).then(function (out) {
      S.data = out; S.published = clone(out);
      var n = P.events.length, r = P.removed.length;
      S.pending = { events: [], removed: [], file: '', issues: [] };
      S.salesPubMsg = { text: 'Published ' + (n ? n + ' row(s)' : '') + (n && r ? ' and ' : '') + (r ? 'removed ' + r + ' row(s)' : '') + ' at ' + stamp(out.updatedAt) + '. The dashboard updates in about a minute.' };
      setUpdated(); render();
    }).catch(function (e) { S.salesPubMsg = { err: true, text: e.message || String(e) }; render(); });
  }

  /* ---------------- admin: visits & EOI ---------------- */
  function viewVisits() {
    var t = todayIST();
    var list = (S.data.manual || []).slice().sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; });
    var F = C.facts(S.data, { ch: 'all' });
    var planned = {}, crmVis = 0;
    F.leads.forEach(function (r) { if (/site visit/i.test(r.st)) planned[r.ch] = (planned[r.ch] || 0) + r.n; if (r.vis) crmVis += r.n; });
    var plannedTxt = Object.keys(planned).map(function (c) { return CH[c].short + ' ' + planned[c]; }).join(', ');
    var h = '<div class="intro"><h2>Manual adjustments</h2><p>Site visits, VCM, EOI and bookings now come from the sales team\'s upload (Sales upload tab). Use this page only for corrections the sales sheet does not cover; numbers here are added on top of it.' +
      (plannedTxt ? ' The CRM currently shows leads in "Site Visit Planned": ' + esc(plannedTxt) + '.' : '') + (crmVis ? ' ' + crmVis + ' leads are marked Visited in the CRM.' : '') + '</p></div>';
    h += '<section class="panel"><header class="ph"><h2>Add or update</h2></header><form class="form pad entry" id="entryForm">' +
      '<label><span>Date</span><input type="date" name="d" value="' + t + '" required></label>' +
      '<label><span>Channel</span><select name="ch">' + CHANNELS.map(function (c) { return '<option value="' + c.id + '">' + c.label + '</option>'; }).join('') + '</select></label>' +
      '<label><span>Site visits</span><input type="number" name="sv" min="0" step="1" value="0"></label>' +
      '<label><span>EOI</span><input type="number" name="eoi" min="0" step="1" value="0"></label>' +
      '<label><span>Bookings</span><input type="number" name="bk" min="0" step="1" value="0"></label>' +
      '<label class="grow"><span>Note (optional)</span><input name="note" maxlength="140" placeholder="e.g. 2 visits from Rajkot"></label>' +
      '<button class="btn btn-ink" type="submit">Save line</button></form></section>';
    var tot = { sv: 0, eoi: 0, bk: 0 };
    h += '<section class="panel"><header class="ph"><h2>Entries</h2><span class="ph-note">Edit a number and it saves. Remember to publish.</span></header><div class="tw"><table class="t"><thead><tr><th>Date</th><th>Channel</th><th class="n">Site visits</th><th class="n">EOI</th><th class="n">Bookings</th><th>Note</th><th></th></tr></thead><tbody>';
    if (!list.length) h += '<tr><td colspan="7" class="muted">No entries yet.</td></tr>';
    list.forEach(function (e) {
      tot.sv += +e.sv || 0; tot.eoi += +e.eoi || 0; tot.bk += +e.bk || 0;
      h += '<tr data-id="' + esc(e.id) + '"><td>' + esc(C.fmtDay(e.d, true) + ' ' + e.d.slice(0, 4)) + '</td><td>' + chDot(e.ch) + esc(CH[e.ch] ? CH[e.ch].label : e.ch) + '</td>' +
        ['sv', 'eoi', 'bk'].map(function (k) { return '<td class="n"><input class="cell" type="number" min="0" step="1" data-edit="' + k + '" value="' + (+e[k] || 0) + '"></td>'; }).join('') +
        '<td><input class="cell wide" data-edit="note" value="' + esc(e.note || '') + '" maxlength="140"></td><td class="n"><button class="btn btn-sm btn-quiet" data-act="delEntry">Remove</button></td></tr>';
    });
    h += '</tbody>' + (list.length ? '<tfoot><tr><td colspan="2">Total</td><td class="n">' + tot.sv + '</td><td class="n">' + tot.eoi + '</td><td class="n">' + tot.bk + '</td><td colspan="2"></td></tr></tfoot>' : '') + '</table></div></section>';
    $('#view').innerHTML = h;
  }

  /* ---------------- admin: targets & settings ---------------- */
  function viewTargets() {
    var p = S.data.plan, s = S.data.settings;
    var h = '<div class="intro"><h2>Targets and settings</h2><p>Targets come from the media plan sent to Ratnaakar. The plan period sets which dates count towards "Target vs achieved" and the budget pacing chart.</p></div>';
    h += '<section class="panel"><header class="ph"><h2>Media plan targets</h2><button class="btn btn-sm push" data-act="resetPlan">Reset to media plan</button></header><div class="pad form">' +
      '<div class="row3"><label><span>Plan starts</span><input type="date" data-plan="start" value="' + esc(p.start) + '"></label><label><span>Plan ends</span><input type="date" data-plan="end" value="' + esc(p.end) + '"></label><span></span></div></div>' +
      '<div class="tw"><table class="t"><thead><tr><th>Channel</th><th class="n">Budget (₹)</th><th class="n">Leads</th><th class="n">QL</th><th class="n">Site visits</th><th class="n">Bookings</th><th class="n">CPL</th><th class="n">CPQL</th><th class="n">QL %</th><th class="n">CPSV</th></tr></thead><tbody>';
    ['gsearch', 'gdg', 'meta'].forEach(function (c) {
      var r = p.rows[c] || (p.rows[c] = { spend: 0, leads: 0, ql: 0, sv: 0, bk: 0 });
      h += '<tr><td>' + chDot(c) + CH[c].label + '</td>' + ['spend', 'leads', 'ql', 'sv', 'bk'].map(function (k) {
        return '<td class="n"><input class="cell" type="number" min="0" step="any" data-target="' + c + '|' + k + '" value="' + (Math.round((+r[k] || 0) * 100) / 100) + '"></td>';
      }).join('') + '<td class="n">' + inr(r.leads ? r.spend / r.leads : null) + '</td><td class="n">' + inr(r.ql ? r.spend / r.ql : null) + '</td><td class="n">' + pct(r.leads ? r.ql / r.leads : null, 0) + '</td><td class="n">' + inr(r.sv ? r.spend / r.sv : null) + '</td></tr>';
    });
    var T = C.planTotals(p, 'all');
    h += '</tbody><tfoot><tr><td>Total</td><td class="n">' + inr(T.spend) + '</td><td class="n">' + num(T.leads) + '</td><td class="n">' + num(T.ql) + '</td><td class="n">' + num(T.sv) + '</td><td class="n">' + num(T.bk) + '</td><td class="n">' + inr(T.cpl) + '</td><td class="n">' + inr(T.cpql) + '</td><td class="n">' + pct(T.qlp, 0) + '</td><td class="n">' + inr(T.cpsv) + '</td></tr></tfoot></table></div></section>';

    var srcs = {};
    S.data.leads.forEach(function (r) { srcs[r.src] = (srcs[r.src] || 0) + r.n; });
    Object.keys(s.mapping).forEach(function (k) { if (!Object.keys(srcs).some(function (x) { return x.toLowerCase() === k; })) srcs[k] = srcs[k] || 0; });
    h += '<div class="grid-2"><section class="panel"><header class="ph"><h2>CRM source to channel</h2><span class="ph-note">Only Google Search, Demand Gen and Meta are reported. "Not counted" sources stay out of every number.</span></header><div class="tw"><table class="t"><thead><tr><th>CRM source</th><th class="n">Leads</th><th>Counts as</th></tr></thead><tbody>';
    Object.keys(srcs).sort(function (a, b) { return srcs[b] - srcs[a]; }).forEach(function (src) {
      var cur = s.mapping[src.toLowerCase()] || 'other';
      h += '<tr><td>' + esc(src) + '</td><td class="n">' + srcs[src] + '</td><td><select data-map="' + esc(src.toLowerCase()) + '">' + CHANNELS.concat([CH.other]).map(function (c) { return '<option value="' + c.id + '"' + (c.id === cur ? ' selected' : '') + '>' + c.label + '</option>'; }).join('') + '</select></td></tr>';
    });
    h += '</tbody></table></div></section>';
    h += '<section class="panel"><header class="ph"><h2>Lead rules</h2></header><div class="pad form">' +
      check('excludeTest', s.excludeTest, 'Leave out test leads', 'Status "Test Lead", or "test" in the customer name or dead-reason comment.') +
      check('excludeBroker', s.excludeBroker, 'Leave out broker leads', 'Status "Broker".') +
      check('fbEnquiryToMeta', s.fbEnquiryToMeta, 'Count telecalling "- FB" enquiries as Meta', 'Off by default: telecalling is not a performance-marketing source. Turn on to count Telecalling leads logged against "Bird Song … - FB" as Meta.') +
      '<label><span>CRM project filter (text in Project Name or Enquiry)</span><input data-setting="projectKeyword" value="' + esc(s.projectKeyword) + '"></label>' +
      '<p class="small muted">Rule and mapping changes apply straight away. The project filter applies to the next CRM upload.</p></div></section></div>';
    $('#view').innerHTML = h;
  }
  function check(key, on, label, help) {
    return '<label class="check"><input type="checkbox" data-setting="' + key + '"' + (on ? ' checked' : '') + '><span><strong>' + esc(label) + '</strong><br><span class="small muted">' + esc(help) + '</span></span></label>';
  }

  /* ---------------- render & events ---------------- */
  function render() {
    destroyCharts();
    setUpdated();
    renderShell();
    var t = S.tab;
    var hasData = S.data && (S.data.spend.length || S.data.leads.length);
    if (!tabAllowed(t)) { t = S.tab = S.role === 'sales' ? 'sales' : 'overall'; }
    if (['sales', 'uploads', 'visits', 'targets'].indexOf(t) >= 0) {
      if (t === 'sales') viewSales(); else if (t === 'uploads') viewUploads(); else if (t === 'visits') viewVisits(); else viewTargets();
      return;
    }
    if (!hasData) { $('#view').innerHTML = emptyState(); return; }
    if (t === 'overall') viewOverall();
    else if (GRAN[t]) viewPeriod(t);
    else if (t === 'campaigns') viewCampaigns();
    else if (t === 'creatives') viewCreatives();
    else { S.tab = 'overall'; viewOverall(); }
  }

  var toastTimer;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg; el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 4200);
  }

  function bind() {
    $('#loginForm').addEventListener('submit', onLogin);
    $('#logout').addEventListener('click', logout);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') $('#lightbox').hidden = true; });
    document.addEventListener('click', function (e) {
      if (e.target.closest('#lightbox')) { $('#lightbox').hidden = true; return; }
      var tb = e.target.closest('[data-tab]');
      if (tb) { e.preventDefault(); S.tab = tb.getAttribute('data-tab'); render(); window.scrollTo(0, 0); return; }
      var pr = e.target.closest('[data-preset]');
      if (pr) { S.filter.preset = pr.getAttribute('data-preset'); if (S.filter.preset === 'custom') { var r = range(); S.filter.from = S.filter.from || r.from; S.filter.to = S.filter.to || r.to; } render(); return; }
      var cm = e.target.closest('[data-crmode]');
      if (cm) { S.crMode = cm.getAttribute('data-crmode'); render(); return; }
      var cb = e.target.closest('[data-crbreak]');
      if (cb) { S.crBreak = cb.getAttribute('data-crbreak'); render(); return; }
      var cr = e.target.closest('tr[data-cidrow]');
      if (cr) { S.selCreative = cr.getAttribute('data-cidrow'); render(); var bb = $('#crBreak'); if (bb) bb.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      var mt = e.target.closest('[data-metric]');
      if (mt) { S.metric[GRAN[S.tab]] = mt.getAttribute('data-metric'); render(); return; }
      var row = e.target.closest('tr[data-period]');
      if (row) { S.sel[GRAN[S.tab]] = row.getAttribute('data-period'); render(); var rp = $('.report'); if (rp) rp.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      var a = e.target.closest('[data-act]');
      if (!a) return;
      var act = a.getAttribute('data-act');
      if (act === 'stepPeriod') {
        var g = GRAN[S.tab], ps = S._periods || [], i = ps.indexOf(S.sel[g]) + (+a.getAttribute('data-dir'));
        if (i >= 0 && i < ps.length) { S.sel[g] = ps[i]; render(); }
      } else if (act === 'exportPeriods' && S._export) {
        var lines = [S._export.head].concat(S._export.rows).map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); });
        download(S._export.name, '﻿' + lines.join('\n'), 'text/csv');
      } else if (act === 'pick') pickFile(a.getAttribute('data-kind'));
      else if (act === 'publish') publish();
      else if (act === 'crSel') {
        var cs = a.getAttribute('data-cid');
        if (a.classList.contains('cr-img') && cs !== NONE && crImg(cs) && S.selCreative === cs) { zoom(cs); return; }
        S.selCreative = S.selCreative === cs && !a.classList.contains('cr-img') ? null : cs; render();
        var bk = $('#crBreak'); if (bk && S.selCreative) bk.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      else if (act === 'crImg') pickImage(a.getAttribute('data-cid'));
      else if (act === 'crDel') {
        var dc = a.getAttribute('data-cid');
        if (!window.confirm('Delete "' + crName(dc) + '"? Its ads become unassigned.')) return;
        crOp(function (d) { d.creativeLib[dc] = Object.assign({}, d.creativeLib[dc] || {}, { deleted: true }); Object.keys(d.adCreative).forEach(function (k) { if (d.adCreative[k] === dc) d.adCreative[k] = ''; }); })
          .then(function () { if (S.selCreative === dc) S.selCreative = null; render(); }, function (e) { toast(e.message || String(e)); });
      }
      else if (act === 'crAssign') { var to = $('#crAssignTo').value; if (!to) { toast('Choose a creative to assign to.'); return; } assignTicked(to); }
      else if (act === 'crUnassign') assignTicked('');
      else if (act === 'exportCr' && S._exportCr) {
        var lc = [S._exportCr.head].concat(S._exportCr.rows).map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); });
        download('bird-song-creatives.csv', '\uFEFF' + lc.join('\n'), 'text/csv');
      }
      else if (act === 'exportAds' && S._exportAds) {
        var ln = [S._exportAds.head].concat(S._exportAds.rows).map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); });
        download('bird-song-ads.csv', '\uFEFF' + ln.join('\n'), 'text/csv');
      }
      else if (act === 'salesPublish') salesPublish();
      else if (act === 'salesCancel') { S.pending = { events: [], removed: [], file: '', issues: [] }; S.salesPubMsg = null; render(); }
      else if (act === 'salesApply') {
        C.mergeSales(S.data, S.pending.events, S.pending.removed, S.pending.file);
        S.pending = { events: [], removed: [], file: '', issues: [] };
        saveDraft(); toast('Added. Publish to make it live.'); render();
      } else if (act === 'salesRemove') {
        var key = a.closest('tr').getAttribute('data-key');
        if (S.role === 'admin') { C.mergeSales(S.data, [], [key], ''); saveDraft(); render(); }
        else { if (S.pending.removed.indexOf(key) < 0) S.pending.removed.push(key); render(); }
      }
      else if (act === 'goPublish') { S.tab = 'uploads'; render(); var b = $('[data-act="publish"]'); if (b) b.scrollIntoView({ block: 'center' }); }
      else if (act === 'download') { var out = clone(S.data); out.updatedAt = new Date().toISOString(); download('data.json', JSON.stringify(out)); }
      else if (act === 'discard') {
        if (!window.confirm('Discard all unpublished changes on this browser?')) return;
        store.del('bs.draft'); S.data = S.published ? clone(S.published) : normalise(null); S.uploadMsg = {}; render();
      } else if (act === 'delEntry') {
        var id = a.closest('tr').getAttribute('data-id');
        S.data.manual = S.data.manual.filter(function (x) { return String(x.id) !== id; }); saveDraft(); render();
      } else if (act === 'resetPlan') {
        S.data.plan = C.defaultData().plan; saveDraft(); render();
      }
    });
    document.addEventListener('change', function (e) {
      var t = e.target;
      if (t.id === 'fFrom' || t.id === 'fTo') { S.filter.preset = 'custom'; S.filter.from = $('#fFrom').value; S.filter.to = $('#fTo').value; if (S.filter.from && S.filter.to && S.filter.from > S.filter.to) { var x = S.filter.from; S.filter.from = S.filter.to; S.filter.to = x; } render(); return; }
      if (t.id === 'fCh') { S.filter.ch = t.value; render(); return; }
      if (t.id === 'pSel') { S.sel[GRAN[S.tab]] = t.value; render(); return; }
      if (t.matches('[data-edit]')) {
        var id = t.closest('tr').getAttribute('data-id'), k = t.getAttribute('data-edit');
        S.data.manual.forEach(function (m) { if (String(m.id) === id) m[k] = k === 'note' ? t.value : Math.max(0, Math.round(+t.value || 0)); });
        saveDraft(); return;
      }
      if (t.matches('[data-target]')) {
        var p = t.getAttribute('data-target').split('|');
        S.data.plan.rows[p[0]][p[1]] = Math.max(0, +t.value || 0); saveDraft(); render(); return;
      }
      if (t.matches('[data-plan]')) {
        var key = t.getAttribute('data-plan');
        if (t.value) S.data.plan[key] = t.value;
        if (S.data.plan.end < S.data.plan.start) { var y = S.data.plan.start; S.data.plan.start = S.data.plan.end; S.data.plan.end = y; }
        saveDraft(); render(); return;
      }
      if (t.matches('[data-crname]')) {
        var ck = t.getAttribute('data-crname'), nm = t.value.trim();
        if (!nm) return;
        crOp(function (d) { d.creativeLib[ck] = Object.assign({}, d.creativeLib[ck] || {}, { name: nm }); }).then(function () { toast('Name saved.'); }, function (e) { toast(e.message || String(e)); });
        return;
      }
      if (t.matches('[data-crchk]')) { S.crChecked[t.getAttribute('data-crchk')] = t.checked; var cnt = document.querySelector('.cr-assign .small'); if (cnt) cnt.textContent = Object.keys(S.crChecked).filter(function (k) { return S.crChecked[k]; }).length + ' ticked'; return; }
      if (t.id === 'crAll') { document.querySelectorAll('[data-crchk]').forEach(function (b) { b.checked = t.checked; S.crChecked[b.getAttribute('data-crchk')] = t.checked; }); var c2 = document.querySelector('.cr-assign .small'); if (c2) c2.textContent = Object.keys(S.crChecked).filter(function (k) { return S.crChecked[k]; }).length + ' ticked'; return; }
      if (t.matches('#crNewForm input[type=file]')) { var lb2 = t.closest('label').querySelector('span'); if (lb2) lb2.textContent = t.files[0] ? t.files[0].name.slice(0, 24) : 'Choose image'; return; }
      if (t.matches('[data-map]')) { S.data.settings.mapping[t.getAttribute('data-map')] = t.value; saveDraft(); toast('Mapping saved.'); render(); return; }
      if (t.matches('[data-setting]')) {
        var sk = t.getAttribute('data-setting');
        if (t.type === 'checkbox') S.data.settings[sk] = t.checked;
        else S.data.settings[sk] = t.value.trim();
        saveDraft(); toast('Setting saved.'); render();
      }
    });
    document.addEventListener('submit', function (e) {
      if (e.target.id === 'crNewForm') { e.preventDefault(); createCreative(e.target); return; }
      if (e.target.id !== 'entryForm') return;
      e.preventDefault();
      var f = new FormData(e.target);
      var d = f.get('d'), ch = f.get('ch');
      if (!d) return;
      var rec = { d: d, ch: ch, sv: Math.max(0, Math.round(+f.get('sv') || 0)), eoi: Math.max(0, Math.round(+f.get('eoi') || 0)), bk: Math.max(0, Math.round(+f.get('bk') || 0)), note: String(f.get('note') || '').trim() };
      var ex = S.data.manual.filter(function (m) { return m.d === d && m.ch === ch; })[0];
      if (ex) { Object.assign(ex, rec); toast('Updated ' + C.fmtDay(d) + ', ' + CH[ch].label + '.'); }
      else { rec.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); S.data.manual.push(rec); toast('Saved ' + C.fmtDay(d) + ', ' + CH[ch].label + '.'); }
      saveDraft(); render();
    });
    ['dragover', 'drop'].forEach(function (ev) {
      document.addEventListener(ev, function (e) {
        var z = e.target.closest && e.target.closest('[data-drop]');
        if (!z) { if (ev === 'drop' || ev === 'dragover') e.preventDefault(); return; }
        e.preventDefault();
        if (ev === 'dragover') { z.classList.add('over'); return; }
        z.classList.remove('over');
        var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) handleFile(z.getAttribute('data-drop'), f);
      });
    });
    document.addEventListener('dragleave', function (e) { var z = e.target.closest && e.target.closest('[data-drop]'); if (z && !z.contains(e.relatedTarget)) z.classList.remove('over'); });
  }

  function init() {
    if (window.Chart) {
      window.Chart.defaults.font.family = '"IBM Plex Sans", system-ui, sans-serif';
      window.Chart.defaults.font.size = 12;
      window.Chart.defaults.color = '#6d6960';
    }
    bind();
    var role = store.get('bs.role', true);
    if (role === 'admin' || role === 'client' || role === 'sales') start(role); else showLogin('');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.__bs = { S: S, sha256: sha256, render: render };
})();
