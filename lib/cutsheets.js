/**
 * Cut sheets for the Lighting Bid Desk.
 *
 * kind(url)                    'pdf' a cut sheet file, 'doc' some other document (install guide, sell sheet...),
 *                              'page' a web page, '' nothing usable
 * lookup(list, q)              the entry in schedules/cutsheets.json for a product, or null.
 *                              q = { maker, series, codes: [catalog strings] }
 * pick(text, q)                the best cut sheet in a finder answer, or null when nothing in it is
 *                              clearly this maker's product. A wrong sheet is worse than none.
 * key(q)                       the name a found sheet is remembered under
 */
(function (root) {
  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function words(s) { return String(s == null ? '' : s).toLowerCase().replace(/['’]/g, '').split(/[^a-z0-9]+/).filter(Boolean); }
  function code(s) { return String(s == null ? '' : s).toUpperCase().replace(/\s+/g, ' ').trim(); }
  function dec(u) { try { return decodeURIComponent(u); } catch (e) { return u; } }
  var MAKER_FILL = /^(lighting|light|lights|led|architectural|solutions|group|brands?|inc|llc|co|company|the|usa)$/;
  var FILL = /^(the|and|with|for|of|led|light|lighting|system|systems|series|fixture|fixtures|luminaire|mount|mounted|direct|indirect|interior|exterior|linear|round|square|static|white|recessed|surface|wall|pendant|perimeter|continuous|\d)$/;
  function makerName(m) { return words(m).filter(function (w) { return !MAKER_FILL.test(w); }).join('') || norm(m); }

  function kind(url) {
    var u = String(url || '');
    if (!/^https?:\/\//i.test(u)) return '';
    var path = dec(u).toLowerCase().replace(/^https?:\/\/[^/]+/, '');
    var file = path.split(/[?#]/)[0].split('/').pop();
    var isFile = /\.pdf(\/download)?([?#]|$)/.test(path) || /\/(spec-?sheets?)\/[^/]+\/?$/.test(path);
    if (!isFile) return 'page';
    // installation guides, sell sheets and the like are documents, but not a cut sheet
    if (/spec[-_ ]?(sheet)?/.test(file) && !/install(ation)?[-_ ]?(guide|manual|sheet|instruction)/.test(file)) return 'pdf'; // "Install-from-Below spec sheet"
    if (/install|instruction|info_?sheet|tm-?66|warranty|sell[-_ ]?sheet|brochure|declare|wiring|photometr/.test(file)) return 'doc';
    return 'pdf';
  }

  function sameMaker(e, maker) {
    // "Lodes + Tala" is two makers in one cell: a fixture and its bulb. Either one counts.
    var ms = [String(maker || '')].concat(String(maker || '').split(/\s\+\s/)).map(makerName).filter(Boolean);
    return [e.maker].concat(e.aliases || []).some(function (x) { return ms.indexOf(makerName(x)) >= 0; });
  }

  function lookup(list, q) {
    var name = words(q.series), has = {}, best = null, top = 0;
    name.forEach(function (w) { has[w] = 1; });
    // words that also appear joined or split: "OC1-LED", "KURV-X"
    var codes = (q.codes || []).map(code).filter(Boolean);
    codes.forEach(function (c) { has['#' + c] = 1; });
    (list || []).forEach(function (e) {
      if (!sameMaker(e, q.maker)) return;
      if ((e.not || []).some(function (w) { return has[w]; })) return;
      var s = 0;
      (e.match || []).forEach(function (m) {
        // a whole-name match gives way to a catalog number, which says more
        if (m[0] === '=') { if (norm(m) === norm(q.series)) s = Math.max(s, 41); return; }
        var w = words(m);
        if (w.length && w.every(function (x) { return has[x]; })) s = Math.max(s, 60 + m.length);
      });
      (e.prefixes || []).forEach(function (p) {
        p = code(p);
        codes.forEach(function (c) {
          if (c.indexOf(p) !== 0) return;
          // "NLS" must not claim "NLSP-4.527"
          if (/[A-Z]$/.test(p) && /[A-Z]/.test(c[p.length] || '')) return;
          if (/\d$/.test(p) && /\d/.test(c[p.length] || '')) return; // nor "CHAS1" claim "CHAS13"
          s = Math.max(s, 40 + p.length + (s >= 60 ? s - 40 : 0));
        });
      });
      if (s > top) { top = s; best = e; }
    });
    return best;
  }

  /*
   * match(list, q): the sheet for one printed line. q adds { part } = what the line is ("LED module", "Bulb").
   * 1. maker and the first part of the catalog number, e.g. Elco E2LK.
   * 2. only when that finds nothing, maker and series, for the fixture itself. It counts as exact when the line has no
   *    number or its first part is printed on that sheet ("on"); otherwise it has to be confirmed.
   * A bulb, clip, driver or other loose part never borrows the fixture's sheet.
   */
  var LOOSE = /bulb|lamp|tape|strip|fitting|holder|driver|power|psu|control|dimmer|distributor|extension|accessor|canopy|option|assembly|bracket|clip|connector|end cap|stand|louver|special project|channel|enclosure|battery|diff?us|frame \d|\barm\b|\bbar\b/i;
  // Acolyte lines that schedules print wrong or only describe. X is the wattage: 60, 96 or 288, all on one cut sheet. Nothing else is changed
  function trueCode(c, maker) {
    c = String(c || '');
    if (!/acolyte/i.test(maker || '')) return c;
    return c.replace(/^(DRVW243[01]|0-10V DIMMABLE DRIVER|DRVW-24-WATTAGE-10P)$/i, 'DRVW-24-X-TRI010').replace(/^DRVW-24-96-10P$/i, 'DRVW-24-96-TRI010').replace(/^TOTSTAMDST\b/i, 'TILTSTANDST');
  }
  // an Acolyte AT4 channel or Neon Apex line that calls for a remote driver and gives no number uses the same driver. Other products stay blank
  // The KKDC Momo Sauna PSU driver and Kurvxa Aqua remote driver are a TrimLED product; driverMaker says so
  function driverFor(part, maker, series) {
    if (driverMaker(part, maker, series)) return 'SMT-024-096VDSW';
    if (/kkdc/i.test(maker || '') && /momo sauna/i.test(series || '') && /^\+?\s*connection accessories\s*:?$/i.test(String(part || '').trim())) return 'CN67-2P-0300';
    return /acolyte/i.test(maker || '') && /\bAT4 channel|\bneon apex\b/i.test(series || '') && /^\+?\s*remote driver\s*:?$/i.test(String(part || '').trim()) ? 'DRVW-24-X-TRI010' : '';
  }
  function driverMaker(part, maker, series) {
    if (!/kkdc/i.test(maker || '')) return '';
    var p = String(part || '').trim();
    return /momo sauna/i.test(series || '') && /^\+?\s*psu driver\s*:?$/i.test(p) || /kurvxa aqua/i.test(series || '') && /^\+?\s*remote driver\s*:?$/i.test(p) ? 'TrimLED' : '';
  }
  // accessories with no standard cut sheet: never linked and never searched for
  function noSheet(maker, c) { return /kkdc/i.test(maker || '') && /^(KKCP-?0[39]|CN67-?2P-?0300)\b/i.test(String(c || '').replace(/^\(\d+\)\s*/, '').replace(/^KKDC\s+/i, '')); }
  // KKDC quotes its fixtures under its own numbering, with dots (MSSAC.KR00000.I0000.000000X00X.X). It is the fixture on the
  // schedule at the same price, not a substitution, so it keeps that type's cut sheet
  function quoteNumber(maker, c) { return /kkdc/i.test(maker || '') && /^[A-Z][A-Z0-9]*(\.[A-Z0-9]+){2,}$/i.test(String(c || '').trim().replace(/^KKDC\s+/i, '')); }
  function match(list, q) {
    if (noSheet(q.maker, (q.codes || [])[0])) return null;
    var c = (q.codes || []).filter(Boolean).slice(0, 1);
    var e = c.length ? lookup(list, { maker: q.maker, series: '', codes: c }) : null;
    if (e) return { e: e, conf: e.conf === 'check' ? 'check' : 'exact' };
    if (!q.series) return null;
    e = lookup(list, { maker: q.maker, series: q.series, codes: [] });
    if (!e) return null;
    var h = !!c.length && (e.on || []).some(function (p) { return code(c[0]).replace(/^\(\d+\)\s*/, '').indexOf(p) === 0; });
    if (!h && (LOOSE.test(q.part || '') || (e.strict && c.length))) return null;
    return { e: e, conf: e.conf !== 'check' && (h || !c.length || quoteNumber(q.maker, c[0])) ? 'exact' : 'check' };
  }

  function parse(text) {
    var m = String(text || '').match(/RESULTS\s*([\s\S]*?)\s*TITLES\s*([\s\S]*)$/);
    if (!m) return [];
    var L = m[1].split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
    var T = m[2].split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
    return L.map(function (u, i) { return { url: u, title: T.length === L.length ? T[i] : '' }; });
  }

  function pick(text, q) {
    var mk = makerName(q.maker), sw = words(q.series).filter(function (w) { return !FILL.test(w) && w.length > 1; });
    var makerWords = words(q.maker);
    sw = sw.filter(function (w) { return makerWords.indexOf(w) < 0; });
    // the leading part of a catalog number, such as FM43522 or CRD3
    var parts = (q.codes || []).map(function (c) { return norm(code(c).split(/[\s\-+/]/)[0]); })
      .filter(function (c) { return c.length >= 4 && /\d/.test(c); });
    if (!mk || (!sw.length && !parts.length)) return null;
    var best = null;
    parse(text).forEach(function (r, i) {
      var k = kind(r.url);
      if (!k || k === 'doc' || !/^https?:/i.test(r.url)) return;
      if (/scribd\.|youtube\.|instagram\.|facebook\.|linkedin\.|pinterest\.|ebay\.|amazon\.|issuu\./i.test(r.url)) return;
      var host = norm((r.url.match(/^https?:\/\/([^/]+)/i) || ['', ''])[1]), all = norm(dec(r.url) + ' ' + r.title), aw = words(dec(r.url) + ' ' + r.title);
      var own = mk.length >= 3 && host.indexOf(mk) >= 0, named = own || (mk.length >= 3 && all.indexOf(mk) >= 0);
      var part = parts.some(function (p) { return all.indexOf(p) >= 0; });
      var n = sw.filter(function (w) { return w.length > 3 ? all.indexOf(w) >= 0 : aw.indexOf(w) >= 0; }).length;
      var full = sw.length > 0 && n === sw.length;
      if (!named || !(part || full)) return;
      var s = (k === 'pdf' ? 40 : 0) + (own ? 30 : 0) + (part ? 25 : 0) + (full ? 20 : 0) - i;
      if (!best || s > best.s) best = { url: r.url, title: r.title, kind: k, conf: own && k === 'pdf' ? 'exact' : 'check', s: s };
    });
    if (best) delete best.s;
    return best;
  }

  function key(q) {
    var c = (q.codes || [])[0] || '';
    return makerName(q.maker) + ':' + (norm(q.series) || norm(code(c).split(/[\s\-+/]/)[0]));
  }

  var api = { kind: kind, lookup: lookup, match: match, trueCode: trueCode, driverFor: driverFor, noSheet: noSheet, quoteNumber: quoteNumber, driverMaker: driverMaker, pick: pick, key: key, parse: parse, makerName: makerName };
  root.cutSheets = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : this);
