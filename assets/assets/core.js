/* Bird Song by Ratnaakar - performance dashboard core
   File parsing, data merging and metric maths. No DOM access here.
   All dates are ISO strings (YYYY-MM-DD); date maths is done in UTC so the
   browser's time zone can never shift a day. */
(function (root) {
  'use strict';

  var CHANNELS = [
    { id: 'gsearch', label: 'Google Search', short: 'Search', paid: true },
    { id: 'gdg', label: 'Google Demand Gen', short: 'Demand Gen', paid: true },
    { id: 'meta', label: 'Meta', short: 'Meta', paid: true }
  ];
  var CH = {};
  CHANNELS.forEach(function (c) { CH[c.id] = c; });
  // Sources not mapped to a performance-marketing channel are dropped from every report.
  CH.other = { id: 'other', label: 'Not counted', short: 'Not counted', paid: false };

  function defaultData() {
    return {
      version: 1,
      settingsVersion: 2,
      project: 'Bird Song by Ratnaakar, Ahmedabad',
      updatedAt: null,
      sources: {},
      campaigns: {},
      spend: [],
      leads: [],
      manual: [],
      leadIndex: {},
      ads: {},
      creatives: {},
      creativeLib: {},
      adCreative: {},
      campSets: {},
      setNames: {},
      sales: [],
      salesRemoved: [],
      plan: {
        start: '2026-11-26',
        end: '2026-12-25',
        rows: {
          gsearch: { spend: 300000, leads: 150, ql: 67.5, sv: 30.375, bk: 13.66875 },
          gdg: { spend: 500000, leads: 333.333, ql: 133.333, sv: 53.333, bk: 21.333 },
          meta: { spend: 500000, leads: 500, ql: 185, sv: 68.45, bk: 24.642 }
        }
      },
      settings: {
        mapping: {
          'website': 'gsearch',
          'incoming_call_whatsapp': 'gsearch',
          'whatsapp': 'gsearch',
          'google-discovery': 'gdg',
          'facebook': 'meta'
        },
        fbEnquiryToMeta: false,
        excludeTest: true,
        excludeBroker: false,
        projectKeyword: 'bird song',
        campaignPrefix: 'mandate-bird-song-by-ratnaakar-ahmedabad-'
      }
    };
  }

  /* ---------- dates ---------- */
  var MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  var MON_LABEL = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(y, m, d) {
    if (!(y > 1990 && y < 2200 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
    return y + '-' + pad(m) + '-' + pad(d);
  }
  function toUTC(isoStr) { return Date.UTC(+isoStr.slice(0, 4), +isoStr.slice(5, 7) - 1, +isoStr.slice(8, 10)); }
  function fromUTC(ms) { var t = new Date(ms); return iso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); }
  function addDays(isoStr, n) { return fromUTC(toUTC(isoStr) + n * 86400000); }
  function dayDiff(a, b) { return Math.round((toUTC(b) - toUTC(a)) / 86400000); }
  function dow(isoStr) { return new Date(toUTC(isoStr)).getUTCDay(); }
  function weekStart(isoStr) { var w = dow(isoStr); return addDays(isoStr, -((w + 6) % 7)); }
  function monthKey(isoStr) { return isoStr.slice(0, 7); }
  function dateRange(a, b) {
    var out = [], cur = a, guard = 0;
    while (cur <= b && guard < 5000) { out.push(cur); var nx = addDays(cur, 1); if (nx <= cur) break; cur = nx; guard++; }
    return out;
  }
  function excelSerial(n) { return fromUTC(Math.round((n - 25569) * 86400000)); }

  function parseDate(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return (v > 20000 && v < 80000) ? excelSerial(v) : null;
    if (v instanceof Date && !isNaN(v)) return iso(v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate());
    var s = String(v).trim();
    var m;
    if ((m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/))) return iso(+m[1], +m[2], +m[3]);
    if ((m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/))) {
      var a = +m[1], b = +m[2], y = +m[3];
      if (y < 100) y += 2000;
      if (b > 12 && a <= 12) return iso(y, a, b); // clearly MM/DD
      return iso(y, b, a); // India: DD-MM-YYYY
    }
    if ((m = s.match(/^([A-Za-z]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})/))) {
      var mi = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase());
      if (mi >= 0) return iso(+m[3], mi + 1, +m[2]);
    }
    if ((m = s.match(/^(\d{1,2})\s+([A-Za-z]{3,})\.?,?\s+(\d{4})/))) {
      var mj = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase());
      if (mj >= 0) return iso(+m[3], mj + 1, +m[1]);
    }
    if (/^\d{5}(\.\d+)?$/.test(s)) return parseDate(+s);
    return null;
  }

  function fmtDay(d, withDow) {
    if (!d) return '';
    var s = (+d.slice(8, 10)) + ' ' + MON_LABEL[+d.slice(5, 7) - 1];
    return withDow ? DOW[dow(d)] + ' ' + s : s;
  }
  function fmtDayY(d) { return fmtDay(d) + ' ' + d.slice(0, 4); }
  function fmtMonth(mk) { return MON_LABEL[+mk.slice(5, 7) - 1] + ' ' + mk.slice(0, 4); }
  function fmtWeek(ws) { var we = addDays(ws, 6); return fmtDay(ws) + ' to ' + fmtDay(we); }

  /* ---------- text / table reading ---------- */
  function decodeBytes(buf) {
    var b = new Uint8Array(buf);
    var enc = 'utf-8', start = 0;
    if (b[0] === 0xFF && b[1] === 0xFE) { enc = 'utf-16le'; start = 2; }
    else if (b[0] === 0xFE && b[1] === 0xFF) { enc = 'utf-16be'; start = 2; }
    else if (b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF) { start = 3; }
    else {
      var zeros = 0, n = Math.min(b.length, 400);
      for (var i = 1; i < n; i += 2) if (b[i] === 0) zeros++;
      if (n > 10 && zeros > n / 4) enc = 'utf-16le';
    }
    return new TextDecoder(enc).decode(b.subarray(start));
  }

  function detectDelimiter(text) {
    var lines = text.split(/\r?\n/).slice(0, 12);
    var best = ',', bestN = -1;
    [',', '\t', ';'].forEach(function (d) {
      var mx = 0;
      lines.forEach(function (l) { var c = l.split(d).length - 1; if (c > mx) mx = c; });
      if (mx > bestN) { bestN = mx; best = d; }
    });
    return best;
  }

  function parseDelimited(text, delim) {
    delim = delim || detectDelimiter(text);
    var rows = [], row = [], field = '', q = false, i = 0, n = text.length;
    while (i < n) {
      var c = text[i];
      if (q) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
          q = false; i++; continue;
        }
        field += c; i++; continue;
      }
      if (c === '"' && field === '') { q = true; i++; continue; }
      if (c === delim) { row.push(field); field = ''; i++; continue; }
      if (c === '\r') { i++; continue; }
      if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; i++; continue; }
      field += c; i++;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  // Reads a File/ArrayBuffer into a 2D array. xlsxLib is SheetJS (window.XLSX or require('xlsx')).
  function readTable(buf, name, xlsxLib) {
    var lower = (name || '').toLowerCase();
    var b = new Uint8Array(buf);
    var isZip = b[0] === 0x50 && b[1] === 0x4B;
    if (/\.(xlsx|xlsm|xls)$/.test(lower) || isZip) {
      if (!xlsxLib) throw new Error('Excel reader did not load. Refresh the page and try again.');
      var wb = xlsxLib.read(b, { type: 'array' });
      var names = wb.SheetNames.slice();
      var pick = names.filter(function (s) { return /raw/i.test(s); })[0] || names[0];
      var sheets = [pick].concat(names.filter(function (s) { return s !== pick; }));
      return { rows: xlsxLib.utils.sheet_to_json(wb.Sheets[pick], { header: 1, raw: true, defval: '' }), sheet: pick, sheets: sheets, wb: wb, xlsx: xlsxLib };
    }
    return { rows: parseDelimited(decodeBytes(buf)) };
  }

  // Ad IDs are long digit strings (Google 12, Meta 18). Anything else ("TBD", blanks) is not an ad.
  function adId(v) {
    var s = String(v == null ? '' : v).trim();
    return /^\d{6,24}$/.test(s) ? s : '';
  }
  function norm(h) { return String(h == null ? '' : h).replace(/﻿/g, '').trim().toLowerCase().replace(/\s+/g, ' '); }
  function campaignKey(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }

  function findHeader(rows, test) {
    for (var i = 0; i < Math.min(rows.length, 25); i++) {
      var h = rows[i].map(norm);
      var res = test(h);
      if (res) { res.headerRow = i; return res; }
    }
    return null;
  }
  function idx(h, names) {
    for (var k = 0; k < names.length; k++) { var j = h.indexOf(names[k]); if (j >= 0) return j; }
    return -1;
  }
  function money(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    var s = String(v == null ? '' : v).replace(/[₹,\s]|INR|Rs\.?/gi, '');
    if (s === '' || s === '--' || s === '-') return 0;
    var n = parseFloat(s);
    return isFinite(n) ? n : 0;
  }

  var DATE_COLS = ['day', 'date', 'reporting starts'];
  var COST_COLS = ['cost', 'amount spent (inr)', 'amount spent', 'spend', 'cost (inr)', 'amount spent (₹)'];
  var CAMP_COLS = ['campaign', 'campaign name'];

  /* ---------- spend reports ---------- */
  function googleChannel(type, name) {
    var t = norm(type), k = campaignKey(name);
    if (/search/.test(t)) return 'gsearch';
    if (/demand|discovery/.test(t)) return 'gdg';
    if (/-s-[a-z]/.test(k)) return 'gsearch';
    return 'gdg';
  }

  function parseSpend(table, platform) {
    var rows = table.rows;
    var allHeads = rows.slice(0, 25).map(function (r) { return r.map(norm).join('|'); }).join('|');
    if (/lead number/.test(allHeads)) throw new Error('This is the CRM lead dump. Drop it in the CRM box.');
    var h = findHeader(rows, function (h) {
      var d = idx(h, DATE_COLS), c = idx(h, COST_COLS);
      return (d >= 0 && c >= 0) ? { date: d, cost: c, camp: idx(h, CAMP_COLS), type: idx(h, ['campaign type']), ad: idx(h, ['ad id', 'ad_id', 'ads id']), adName: idx(h, ['ad name', 'ad_name']), adSet: idx(h, ['ad set name', 'ad set', 'ad group', 'ad group name']), adGid: idx(h, ['ad set id', 'ad group id', 'adset id', 'ad_set_id', 'ad_group_id']), heads: h } : null;
    });
    if (!h) throw new Error('Could not find a Day column and a Cost / Amount spent column in this file.');
    var isMetaShape = h.heads[h.cost].indexOf('amount spent') === 0 && h.type < 0;
    if (platform === 'google' && isMetaShape) throw new Error('This looks like the Meta report (it has "Amount spent"). Drop it in the Meta box.');
    if (platform === 'meta' && h.type >= 0) throw new Error('This looks like the Google Ads report (it has "Campaign type"). Drop it in the Google box.');

    var agg = {}, campaigns = {}, ads = {}, lastCamp = '', skipped = 0;
    for (var i = h.headerRow + 1; i < rows.length; i++) {
      var r = rows[i];
      if (!r || !r.length) continue;
      var camp = h.camp >= 0 ? String(r[h.camp] == null ? '' : r[h.camp]).trim() : '';
      if (camp) lastCamp = camp; else camp = lastCamp; // Meta formatted sheet leaves campaign blank on child rows
      if (/^total/i.test(camp)) { skipped++; continue; }
      var d = parseDate(r[h.date]);
      if (!d) { skipped++; continue; }
      var v = money(r[h.cost]);
      var name = camp || (platform === 'meta' ? 'Meta (no campaign name)' : 'Google (no campaign name)');
      var key = campaignKey(name);
      var ch = platform === 'meta' ? 'meta' : googleChannel(h.type >= 0 ? r[h.type] : '', name);
      if (!campaigns[key]) campaigns[key] = { name: name, ch: ch, type: platform === 'meta' ? 'Meta Ads' : String(h.type >= 0 ? r[h.type] : '') };
      var ad = h.ad >= 0 ? adId(r[h.ad]) : '';
      if (ad) {
        if (!ads[ad]) ads[ad] = { c: key, ch: ch };
        if (h.adName >= 0 && r[h.adName]) ads[ad].name = String(r[h.adName]).trim();
        if (h.adSet >= 0 && r[h.adSet]) ads[ad].set = String(r[h.adSet]).trim();
        if (h.adGid >= 0 && adId(r[h.adGid])) ads[ad].gid = adId(r[h.adGid]);
      }
      var ak = d + '|' + key + '|' + ad;
      agg[ak] = (agg[ak] || 0) + v;
    }
    var out = [], from = null, to = null, total = 0;
    Object.keys(agg).forEach(function (k) {
      var p = k.split('|');
      var v = Math.round(agg[k] * 100) / 100;
      var row = { d: p[0], c: p[1], v: v };
      if (p[2]) row.a = p[2];
      out.push(row);
      total += v;
      if (!from || p[0] < from) from = p[0];
      if (!to || p[0] > to) to = p[0];
    });
    if (!out.length) throw new Error('No dated spend rows were found in this file.');
    out.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : a.c < b.c ? -1 : 1; });
    return {
      rows: out, campaigns: campaigns, ads: ads, adCount: Object.keys(ads).length, from: from, to: to, total: Math.round(total * 100) / 100,
      mapping: { date: h.heads[h.date], cost: h.heads[h.cost], campaign: h.camp >= 0 ? h.heads[h.camp] : '(none)' },
      skipped: skipped
    };
  }

  // Meta exports sometimes split into "Formatted" and "Raw" sheets; try the others if the first fails.
  function parseSpendAnySheet(table, platform) {
    try { return parseSpend(table, platform); }
    catch (e) {
      if (!table.wb || !table.sheets || table.sheets.length < 2) throw e;
      for (var i = 1; i < table.sheets.length; i++) {
        try {
          var rows = table.xlsx.utils.sheet_to_json(table.wb.Sheets[table.sheets[i]], { header: 1, raw: true, defval: '' });
          return parseSpend({ rows: rows }, platform);
        } catch (e2) { /* keep trying */ }
      }
      throw e;
    }
  }

  /* ---------- CRM dump ---------- */
  function parseCRM(table, settings) {
    var rows = table.rows;
    var h = findHeader(rows, function (h) {
      return (h.indexOf('lead number') >= 0 && h.indexOf('source') >= 0) ? { heads: h } : null;
    });
    if (!h) {
      var heads = rows.slice(0, 25).map(function (r) { return r.map(norm).join('|'); }).join('|');
      if (/amount spent|campaign type|cost/.test(heads)) throw new Error('This is an ads spend report, not the CRM dump.');
      throw new Error('Could not find the "Lead Number" and "Source" columns. Is this the CRM lead export?');
    }
    var H = h.heads;
    var col = function (n) { return H.indexOf(n); };
    var C = {
      id: col('lead number'), src: col('source'), st: col('lead status'), q: col('lead qualifying status'),
      created: col('created at date'), camp: col('campaign_name'), enq: col('enquiry'), proj: col('project name'),
      cust: col('customer'), dr: col('dead reason'), drc: col('dead reason comments'), vis: col('visited'),
      strat: col('ad strategy'), adid: col('ads_id'), adname: col('ads_name'), utmc: col('utm_content'), adset: col('ads_set_name'), gid: col('ads_group_id'), utmt: col('utm_term')
    };
    if (C.created < 0) throw new Error('The CRM file has no "Created At Date" column.');
    var kw = norm(settings.projectKeyword || '');
    var seen = {}, agg = {}, index = {}, adNames = {}, adSets = {}, campSetN = {}, setNames = {}, n = 0, dropped = { otherProject: 0, noDate: 0, duplicate: 0 }, sources = {};
    var get = function (r, i) { return i >= 0 && r[i] != null ? String(r[i]).trim() : ''; };
    for (var i = h.headerRow + 1; i < rows.length; i++) {
      var r = rows[i];
      if (!r || r.length < 3) continue;
      var id = get(r, C.id);
      if (!id) continue;
      if (seen[id]) { dropped.duplicate++; continue; }
      seen[id] = 1;
      if (kw) {
        var hay = (get(r, C.proj) + ' ' + get(r, C.enq)).toLowerCase();
        if (hay.replace(/\s+/g, ' ').indexOf(kw) < 0) { dropped.otherProject++; continue; }
      }
      var d = parseDate(get(r, C.created));
      if (!d) { dropped.noDate++; continue; }
      var src = get(r, C.src) || '(blank)';
      var status = get(r, C.st) || '(blank)';
      var q = (get(r, C.q) || 'TBD').toUpperCase();
      if (q !== 'Q' && q !== 'UQ') q = 'TBD';
      var fb = /-\s*fb\s*$/i.test(get(r, C.enq)) ? 1 : 0;
      var ck = campaignKey(get(r, C.camp));
      if (!ck && get(r, C.strat)) ck = campaignKey((settings.campaignPrefix || '') + get(r, C.strat));
      var isTest = status.toLowerCase() === 'test lead' || /\btest\b/i.test(get(r, C.drc)) || /\btest\b/i.test(get(r, C.cust));
      var isBroker = status.toLowerCase() === 'broker';
      var flags = (isTest ? 1 : 0) | (isBroker ? 2 : 0);
      var vis = get(r, C.vis).toLowerCase() === 'yes' ? 1 : 0;
      var dr = get(r, C.dr);
      var ad = adId(get(r, C.adid)) || adId(get(r, C.utmc));
      if (ad && get(r, C.adname)) adNames[ad] = get(r, C.adname);
      var aset = get(r, C.adset);
      var gid = adId(get(r, C.gid)) || adId(get(r, C.utmt));
      if (gid && aset) setNames[gid] = aset;
      if (aset) {
        if (ad) adSets[ad] = aset;
        if (ck) { var cs = campSetN[ck] || (campSetN[ck] = {}); cs[aset] = (cs[aset] || 0) + 1; }
      }
      index[id] = [d, src, fb, ck, flags, ad, gid];
      var k = [d, src, fb, ck, status, q, dr, flags, vis, ad, gid].join('\u0001');
      agg[k] = (agg[k] || 0) + 1;
      sources[src] = (sources[src] || 0) + 1;
      n++;
    }
    if (!n) throw new Error('No leads for "' + settings.projectKeyword + '" were found in this file.');
    var out = [], from = null, to = null;
    Object.keys(agg).forEach(function (k) {
      var p = k.split('\u0001');
      var row = { d: p[0], src: p[1], fb: +p[2], c: p[3], st: p[4], q: p[5], dr: p[6], f: +p[7], vis: +p[8], n: agg[k] };
      if (p[9]) row.ad = p[9];
      if (p[10]) row.g = p[10];
      out.push(row);
      if (!from || p[0] < from) from = p[0];
      if (!to || p[0] > to) to = p[0];
    });
    out.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
    var campSets = {};
    Object.keys(campSetN).forEach(function (ck) {
      var best = null; Object.keys(campSetN[ck]).forEach(function (s) { if (!best || campSetN[ck][s] > campSetN[ck][best]) best = s; });
      campSets[ck] = best;
    });
    return { rows: out, from: from, to: to, total: n, dropped: dropped, sources: sources, index: index, adNames: adNames, adSets: adSets, campSets: campSets, setNames: setNames };
  }

  /* ---------- merging ---------- */
  function mergeSpend(data, parsed, platform, fileName) {
    var chs = platform === 'meta' ? ['meta'] : ['gsearch', 'gdg'];
    var chOf = function (row) { var c = data.campaigns[row.c] || parsed.campaigns[row.c]; return c ? c.ch : null; };
    // Only campaigns present in the new file are replaced. A campaign the file leaves out (filtered report,
    // other ads account) keeps its earlier spend and is reported back, so spend never disappears silently.
    var kept = {};
    data.spend = data.spend.filter(function (r) {
      if (!(r.d >= parsed.from && r.d <= parsed.to && chs.indexOf(chOf(r)) >= 0)) return true;
      if (parsed.campaigns[r.c]) return false;
      if (r.v) {
        var k = kept[r.c] || (kept[r.c] = { key: r.c, name: (data.campaigns[r.c] || {}).name || r.c, total: 0, to: r.d });
        k.total += r.v; if (r.d > k.to) k.to = r.d;
      }
      return true;
    });
    Object.keys(parsed.campaigns).forEach(function (k) { data.campaigns[k] = parsed.campaigns[k]; });
    data.ads = data.ads || {};
    Object.keys(parsed.ads || {}).forEach(function (k) { data.ads[k] = Object.assign({}, data.ads[k] || {}, parsed.ads[k]); });
    data.spend = data.spend.concat(parsed.rows);
    data.spend.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
    data.sources[platform] = { file: fileName, rows: parsed.rows.length, from: parsed.from, to: parsed.to, total: parsed.total, at: new Date().toISOString(), costColumn: parsed.mapping.cost };
    return Object.keys(kept).map(function (k) { return kept[k]; });
  }
  function mergeLeads(data, parsed, fileName) {
    data.leads = data.leads.filter(function (r) { return r.d < parsed.from || r.d > parsed.to; }).concat(parsed.rows);
    data.leadIndex = data.leadIndex || {};
    Object.keys(parsed.index || {}).forEach(function (k) { data.leadIndex[k] = parsed.index[k]; });
    data.ads = data.ads || {};
    Object.keys(parsed.adNames || {}).forEach(function (a) { data.ads[a] = Object.assign({}, data.ads[a] || {}, { crmName: parsed.adNames[a] }); });
    Object.keys(parsed.adSets || {}).forEach(function (a) { data.ads[a] = Object.assign({}, data.ads[a] || {}, { crmSet: parsed.adSets[a] }); });
    data.campSets = Object.assign({}, data.campSets || {}, parsed.campSets || {});
    data.setNames = Object.assign({}, data.setNames || {}, parsed.setNames || {});
    data.leads.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
    data.sources.crm = { file: fileName, rows: parsed.total, from: parsed.from, to: parsed.to, at: new Date().toISOString() };
  }

  /* ---------- sales team visits / EOI / booking file ---------- */
  // All sheets of a workbook (or the single table of a CSV) as [{ name, rows }].
  function readSheets(buf, name, xlsxLib) {
    var t = readTable(buf, name, xlsxLib);
    if (!t.wb) return [{ name: name || 'Sheet1', rows: t.rows }];
    return t.wb.SheetNames.map(function (s) {
      return { name: s, rows: xlsxLib.utils.sheet_to_json(t.wb.Sheets[s], { header: 1, raw: true, defval: '' }) };
    });
  }
  function swapDM(isoStr) { return iso(+isoStr.slice(0, 4), +isoStr.slice(8, 10), +isoStr.slice(5, 7)); }
  // Excel often stores 04/12/2026 (4 Dec) as 12 April. If a date falls outside the campaign window
  // and its day/month swap falls inside, use the swap.
  function fixDate(d, win) {
    if (!d || !win) return { d: d, fixed: false };
    var inWin = function (x) { return x && x >= win.from && x <= win.to; };
    if (inWin(d)) return { d: d, fixed: false };
    var s = +d.slice(8, 10) <= 12 ? swapDM(d) : null;
    if (inWin(s)) return { d: s, fixed: true, was: d };
    return { d: d, fixed: false, outside: true };
  }
  var SALES_DATE_COLS = ['d.o.v.', 'd.o.v', 'dov', 'date of visit', 'visit date', 'eoi date', 'date of eoi', 'booking date', 'date of booking', 'date'];
  function parseSales(sheets, win) {
    var events = [], issues = [], counts = { sv: 0, vcm: 0, eoi: 0, bk: 0 }, used = [];
    sheets.forEach(function (sh) {
      var h = findHeader(sh.rows, function (h) {
        var l = idx(h, ['lead number', 'lead no', 'lead no.', 'lead id']);
        var d = idx(h, SALES_DATE_COLS);
        return (l >= 0 && d >= 0) ? { lead: l, date: d, src: idx(h, ['source']), vs: idx(h, ['visit status']), heads: h } : null;
      });
      if (!h) return;
      var nm = String(sh.name).toLowerCase();
      var kind = /book/.test(nm) ? 'bk' : /eoi/.test(nm) ? 'eoi' : (/visit/.test(nm) || h.vs >= 0) ? 'visit' : null;
      if (!kind) { issues.push('Skipped sheet "' + sh.name + '": could not tell if it holds visits, EOI or bookings.'); return; }
      used.push(sh.name);
      for (var i = h.headerRow + 1; i < sh.rows.length; i++) {
        var r = sh.rows[i];
        if (!r) continue;
        var lead = String(r[h.lead] == null ? '' : r[h.lead]).trim().toUpperCase();
        if (!lead) continue;
        var raw = parseDate(r[h.date]);
        if (!raw) { issues.push(sh.name + ' row ' + (i + 1) + ' (' + lead + '): no readable date, skipped.'); continue; }
        var fd = fixDate(raw, win);
        var t = kind;
        if (kind === 'visit') {
          var vs = norm(h.vs >= 0 ? r[h.vs] : '');
          t = /vcm|video|virtual/.test(vs) ? 'vcm' : 'sv';
        }
        var src = h.src >= 0 ? String(r[h.src] == null ? '' : r[h.src]).trim() : '';
        var ev = { k: lead + '|' + t + '|' + fd.d, lead: lead, d: fd.d, t: t, src: src };
        if (fd.fixed) ev.was = fd.was;
        if (fd.outside) issues.push(sh.name + ' row ' + (i + 1) + ' (' + lead + '): date ' + fd.d + ' is outside the campaign dates. Kept as is; check it.');
        events.push(ev);
      }
    });
    if (!used.length) throw new Error('No sheet with "Lead Number" and "D.O.V." columns was found. Use the Ratnaakar sales format (Visits / EOI sheets).');
    var seen = {}, out = [];
    events.forEach(function (e) { if (!seen[e.k]) { seen[e.k] = 1; out.push(e); counts[e.t]++; } });
    return { events: out, issues: issues, counts: counts, sheets: used };
  }
  function mergeSales(data, events, removed, fileName) {
    data.sales = data.sales || []; data.salesRemoved = data.salesRemoved || [];
    var byK = {};
    data.sales.forEach(function (e) { byK[e.k] = e; });
    var now = new Date().toISOString();
    (events || []).forEach(function (e) {
      var x = Object.assign({}, e, { file: fileName || e.file || '', at: e.at || now });
      byK[e.k] = x;
      data.salesRemoved = data.salesRemoved.filter(function (k) { return k !== e.k; });
    });
    (removed || []).forEach(function (k) { delete byK[k]; if (data.salesRemoved.indexOf(k) < 0) data.salesRemoved.push(k); });
    data.sales = Object.keys(byK).map(function (k) { return byK[k]; }).sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
    if (events && events.length) data.sources.sales = { file: fileName, rows: events.length, at: now };
  }
  // Union of sales events from two copies of the data (used when publishing over a newer remote file).
  function unionSales(local, remote) {
    var gone = {};
    (local.salesRemoved || []).concat(remote.salesRemoved || []).forEach(function (k) { gone[k] = 1; });
    var byK = {};
    (remote.sales || []).concat(local.sales || []).forEach(function (e) { if (!gone[e.k]) byK[e.k] = e; });
    local.sales = Object.keys(byK).map(function (k) { return byK[k]; }).sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
    local.salesRemoved = Object.keys(gone);
    if (remote.sources && remote.sources.sales && (!local.sources.sales || remote.sources.sales.at > local.sources.sales.at)) local.sources.sales = remote.sources.sales;
    return local;
  }
  // Where a sales event lands: CRM lead index first, the sheet's own Source as fallback.
  function salesChannel(data, e) {
    var s = data.settings, ix = (data.leadIndex || {})[e.lead];
    if (ix) {
      if (s.excludeTest && (ix[4] & 1)) return { ch: 'other', c: '', via: 'test' };
      return { ch: leadChannel({ src: ix[1], fb: ix[2] }, s), c: ix[3] || '', ad: ix[5] || '', g: ix[6] || '', via: 'crm', src: ix[1] };
    }
    return { ch: leadChannel({ src: e.src || '', fb: 0 }, s), c: '', via: 'sheet', src: e.src };
  }

  /* ---------- metrics ---------- */
  function leadChannel(row, settings) {
    if (settings.fbEnquiryToMeta && row.fb) return 'meta';
    var m = settings.mapping[String(row.src).toLowerCase()];
    return m || 'other';
  }
  function emptyM() { return { spend: 0, leads: 0, ql: 0, uq: 0, tbd: 0, sv: 0, vcm: 0, eoi: 0, bk: 0, other: 0, crmVis: 0 }; }
  function derive(m) {
    var hasSpend = m.spend > 0;
    m.cpl = m.leads && hasSpend ? m.spend / m.leads : null;
    m.cpql = m.ql && hasSpend ? m.spend / m.ql : null;
    m.qlp = m.leads ? m.ql / m.leads : null;
    m.cpsv = m.sv && hasSpend ? m.spend / m.sv : null;
    m.cpb = m.bk && hasSpend ? m.spend / m.bk : null;
    return m;
  }

  // Builds a filtered fact set. f = { from, to, ch: 'all'|channel id }
  // Campaign -> the single ad it ran, when it ran exactly one. Lets untagged Google leads land on an ad.
  function campaignAds(data) {
    var m = { byC: {}, byG: {} };
    Object.keys(data.ads || {}).forEach(function (a) {
      var x = data.ads[a];
      if (x.c) (m.byC[x.c] = m.byC[x.c] || []).push(a);
      if (x.gid) (m.byG[x.gid] = m.byG[x.gid] || []).push(a);
    });
    return m;
  }
  // A lead's ad: its own ad ID, else the only ad in its ad group / ad set, else (Google) the only ad in its campaign.
  function resolveAd(ad, g, c, ch, campAds) {
    if (ad) return ad;
    if (g && campAds.byG[g] && campAds.byG[g].length === 1) return campAds.byG[g][0];
    if (ch !== 'meta' && c && campAds.byC[c] && campAds.byC[c].length === 1) return campAds.byC[c][0];
    return '';
  }
  // Ad set (Meta) / ad group (Google) of an ad: from the ads report, else the CRM.
  function adSet(data, ad) {
    var a = (data.ads || {})[ad] || {};
    return a.set || (a.gid && (data.setNames || {})[a.gid]) || a.crmSet || (a.gid ? (a.ch === 'meta' ? 'Ad set ' : 'Ad group ') + a.gid : '') || (a.c && (data.campSets || {})[a.c]) || '';
  }
  function facts(data, f) {
    var s = data.settings;
    var campAds = campaignAds(data);
    var inR = function (d) { return (!f.from || d >= f.from) && (!f.to || d <= f.to); };
    var chOk = function (ch) { return !f.ch || f.ch === 'all' || f.ch === ch; };
    var spend = [], leads = [], manual = [];
    data.spend.forEach(function (r) {
      var c = data.campaigns[r.c]; var ch = c ? c.ch : 'gsearch';
      if (inR(r.d) && chOk(ch)) spend.push({ d: r.d, c: r.c, ch: ch, v: r.v, ad: r.a || '' });
    });
    data.leads.forEach(function (r) {
      if (!inR(r.d)) return;
      if (s.excludeTest && (r.f & 1)) return;
      if (s.excludeBroker && (r.f & 2)) return;
      var ch = leadChannel(r, s);
      if (ch === 'other' || !chOk(ch)) return;
      leads.push({ d: r.d, ch: ch, c: r.c, st: r.st, q: r.q, dr: r.dr, src: r.src, vis: r.vis, n: r.n, ad: resolveAd(r.ad, r.g, r.c, ch, campAds) });
    });
    (data.manual || []).forEach(function (r) {
      if (inR(r.d) && CH[r.ch] && r.ch !== 'other' && chOk(r.ch)) manual.push(r);
    });
    (data.sales || []).forEach(function (e) {
      if (!inR(e.d)) return;
      var m = salesChannel(data, e);
      if (m.ch === 'other' || !chOk(m.ch)) return;
      var row = { d: e.d, ch: m.ch, c: m.c, ad: resolveAd(m.ad, m.g, m.c, m.ch, campAds), sv: 0, vcm: 0, eoi: 0, bk: 0, fromSales: true };
      row[e.t] = 1;
      manual.push(row);
    });
    return { spend: spend, leads: leads, manual: manual, paidOnly: false, ch: f.ch || 'all' };
  }

  // Groups facts by keyFn(row, kind) -> key. Returns { key: metrics }
  function group(F, keyFn) {
    var out = {};
    var get = function (k) { return out[k] || (out[k] = emptyM()); };
    var countLead = function (ch) { return !F.paidOnly || ch !== 'other' || F.ch === 'other'; };
    F.spend.forEach(function (r) { var k = keyFn(r, 'spend'); if (k != null) get(k).spend += r.v; });
    F.leads.forEach(function (r) {
      var k = keyFn(r, 'lead'); if (k == null) return;
      var m = get(k);
      if (!countLead(r.ch)) { m.other += r.n; return; }
      m.leads += r.n;
      if (r.q === 'Q') m.ql += r.n; else if (r.q === 'UQ') m.uq += r.n; else m.tbd += r.n;
      m.crmVis += r.vis ? r.n : 0;
    });
    F.manual.forEach(function (r) {
      var k = keyFn(r, 'manual'); if (k == null) return;
      var m = get(k);
      m.sv += +r.sv || 0; m.vcm += +r.vcm || 0; m.eoi += +r.eoi || 0; m.bk += +r.bk || 0;
    });
    Object.keys(out).forEach(function (k) { derive(out[k]); });
    return out;
  }
  function total(F) { return group(F, function () { return 'all'; }).all || derive(emptyM()); }

  function periodKey(gran) {
    if (gran === 'week') return function (r) { return weekStart(r.d); };
    if (gran === 'month') return function (r) { return monthKey(r.d); };
    return function (r) { return r.d; };
  }
  function periodsBetween(from, to, gran) {
    var out = [], seen = {};
    dateRange(from, to).forEach(function (d) {
      var k = gran === 'week' ? weekStart(d) : gran === 'month' ? monthKey(d) : d;
      if (!seen[k]) { seen[k] = 1; out.push(k); }
    });
    return out;
  }
  function periodBounds(key, gran) {
    if (gran === 'week') return { from: key, to: addDays(key, 6) };
    if (gran === 'month') {
      var y = +key.slice(0, 4), m = +key.slice(5, 7);
      var last = fromUTC(Date.UTC(y, m, 1) - 86400000);
      return { from: key + '-01', to: last };
    }
    return { from: key, to: key };
  }
  function periodLabel(key, gran, long) {
    if (gran === 'week') return fmtWeek(key);
    if (gran === 'month') return fmtMonth(key);
    return long ? fmtDay(key, true) + ' ' + key.slice(0, 4) : fmtDay(key, true);
  }

  function dataSpan(data) {
    var from = null, to = null;
    data.spend.concat(data.leads).forEach(function (r) { if (!from || r.d < from) from = r.d; if (!to || r.d > to) to = r.d; });
    (data.manual || []).concat(data.sales || []).forEach(function (r) { if (!from || r.d < from) from = r.d; if (!to || r.d > to) to = r.d; });
    return { from: from, to: to };
  }

  function planTotals(plan, ch) {
    var t = { spend: 0, leads: 0, ql: 0, sv: 0, bk: 0 };
    Object.keys(plan.rows || {}).forEach(function (k) {
      if (ch && ch !== 'all' && ch !== k) return;
      var r = plan.rows[k];
      t.spend += +r.spend || 0; t.leads += +r.leads || 0; t.ql += +r.ql || 0; t.sv += +r.sv || 0; t.bk += +r.bk || 0;
    });
    t.cpl = t.leads ? t.spend / t.leads : null;
    t.cpql = t.ql ? t.spend / t.ql : null;
    t.qlp = t.leads ? t.ql / t.leads : null;
    t.cpsv = t.sv ? t.spend / t.sv : null;
    t.cpb = t.bk ? t.spend / t.bk : null;
    return t;
  }

  var api = {
    CHANNELS: CHANNELS, CH: CH, defaultData: defaultData,
    parseDate: parseDate, addDays: addDays, dayDiff: dayDiff, dateRange: dateRange, weekStart: weekStart, monthKey: monthKey,
    fmtDay: fmtDay, fmtDayY: fmtDayY, fmtMonth: fmtMonth, fmtWeek: fmtWeek,
    readTable: readTable, parseDelimited: parseDelimited, decodeBytes: decodeBytes,
    parseSpend: parseSpendAnySheet, parseCRM: parseCRM, mergeSpend: mergeSpend, mergeLeads: mergeLeads,
    readSheets: readSheets, adId: adId, adSet: adSet, parseSales: parseSales, mergeSales: mergeSales, unionSales: unionSales, salesChannel: salesChannel, fixDate: fixDate,
    campaignKey: campaignKey, leadChannel: leadChannel, facts: facts, group: group, total: total,
    periodKey: periodKey, periodsBetween: periodsBetween, periodBounds: periodBounds, periodLabel: periodLabel,
    dataSpan: dataSpan, planTotals: planTotals, emptyM: emptyM, derive: derive
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BSCore = api;
})(typeof window !== 'undefined' ? window : this);
