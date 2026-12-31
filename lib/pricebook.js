/**
 * Manufacturer price lists (Excel), any maker. Finds the part number and net cost columns by their
 * headings and looks parts up by number. The lists stay in the browser; none is in this repository.
 */
(function (root) {
  function key(s) { return String(s == null ? '' : s).toUpperCase().replace(/\s+/g, ''); }
  function word(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').trim().split(/\s+/)[0] || ''; }
  function num(v) { var n = typeof v === 'number' ? v : parseFloat(String(v == null ? '' : v).replace(/[$,\s]/g, '')); return n > 0 && isFinite(n) ? n : NaN; }
  var PART = /^(material|model|part|item|sku|catalog|product|order(ing)?)\s*(no\.?|number|#|code|id)?$/i,
    COST = [/\b(pdn|net|dealer|my price|your price|cost|distributor)\b/i, /^(unit )?price\b/i],
    NOT = /\b(umap|map|imap|msrp|list|retail|suggested|upc)\b/i;
  // rows: arrays of cells. Returns null when there is no such table
  function read(rows) {
    for (var i = 0; i < Math.min(rows.length, 40); i++) {
      var h = (rows[i] || []).map(function (c) { return String(c == null ? '' : c).trim(); });
      var at = function (t) { return h.findIndex(t); };
      var c = at(function (x) { return PART.test(x); }), p = -1;
      for (var k = 0; k < COST.length && p < 0; k++) p = at(function (x) { return COST[k].test(x) && !NOT.test(x); });
      if (c < 0 || p < 0 || p === c) continue;
      var d = at(function (x) { return /desc/i.test(x); }), s = at(function (x) { return /status|availab/i.test(x); }), l = at(function (x) { return /lead/i.test(x); });
      var seen = {}, items = [], bad = 0, dup = 0;
      rows.slice(i + 1).forEach(function (r) {
        var code = String(r[c] == null ? '' : r[c]).trim(); if (!code) return;
        var cost = num(r[p]); if (!(cost > 0)) { bad++; return; }
        var K = key(code), t = function (j) { return j < 0 || r[j] == null ? '' : String(r[j]).trim(); };
        if (seen[K]) { dup++; if (seen[K][2] !== cost) seen[K][5] = 1; return; }
        items.push(seen[K] = [code, t(d), cost, t(s), t(l), 0]);
      });
      if (items.length) return { items: items, bad: bad, dup: dup, partCol: h[c], costCol: h[p] };
    }
    return null;
  }
  function flat(s) { return key(s).replace(/[^A-Z0-9]/g, ''); }
  // m: exact numbers. m.flat: the same without dashes and slashes, null when two parts look alike that way.
  // m.pre: every number cut short at a dash or slash (WS-100 for WS-100-BK), with how many parts it covers and their costs
  function index(items) {
    var m = new Map(), f = m.flat = new Map(), pre = m.pre = new Map();
    items.forEach(function (x) {
      var K = key(x[0]), F = flat(K); m.set(K, x); f.set(F, f.has(F) ? null : x);
      for (var i = 1; i < K.length; i++) if (/[-\/]/.test(K[i])) {
        var k = K.slice(0, i), g = pre.get(k);
        if (!g) pre.set(k, g = { n: 0, lo: x[2], hi: x[2], two: false, first: x, limited: 0, lead: x[4] });
        g.n++; g.lo = Math.min(g.lo, x[2]); g.hi = Math.max(g.hi, x[2]); g.two = g.two || !!x[5]; if (g.lead !== x[4]) g.lead = ''; if (/limited/i.test(x[3])) g.limited++;
      }
    });
    return m;
  }
  // the maker on the schedule and on the list start with the same word: WAC, WAC Lighting
  function same(a, b) { return !!word(a) && word(a) === word(b); }
  // brands sold on another maker's list, under that maker's part numbers
  var SOLD = { dweled: 'wac' };
  function parent(maker) { return SOLD[word(maker)] || ''; }
  function covers(list, maker) { return same(list, maker) || !!parent(maker) && word(list) === parent(maker); }
  function item(x) { return x && { code: x[0], desc: x[1], cost: x[2], status: x[3], lead: x[4], twoPrices: !!x[5] }; }
  function find(books, maker, code) {
    for (var i = 0; i < books.length; i++) if (covers(books[i].maker, maker)) {
      var m = books[i].map, x = item(m.get(key(code)) || m.flat && m.flat.get(flat(code))); if (x) return x;
    }
    return null;
  }
  // a number that stops before its last options, usually the finish: how many parts on the list start with it, and what they cost.
  // cost is NaN when they differ. A short start such as "WS" says too little and finds nothing. The lead time is given when every version has the same
  function family(books, maker, code) {
    var k = key(code).replace(/[-\/]+$/, ''); if (k.length < 5 || !/[\d-]/.test(k)) return null;
    for (var i = 0; i < books.length; i++) if (covers(books[i].maker, maker)) {
      var g = books[i].map.pre && books[i].map.pre.get(k);
      if (g) return { n: g.n, lo: g.lo, hi: g.hi, cost: g.lo === g.hi && !g.two ? g.lo : NaN, eg: g.first[0], limited: g.limited, lead: g.lead || '' };
    }
    return null;
  }
  // a newer list against the one before. Parts with two costs on either list are left out
  function compare(a, b) {
    var A = index(a), B = index(b), o = { up: [], down: [], added: 0, gone: 0, map: new Map() };
    B.forEach(function (x, k) { var w = A.get(k); if (!w) { o.added++; return; } if (w[5] || x[5] || w[2] === x[2]) return; var c = { code: x[0], was: w[2], cost: x[2] }; (x[2] > w[2] ? o.up : o.down).push(c); o.map.set(k, c); });
    A.forEach(function (x, k) { if (!B.has(k)) o.gone++; });
    return o;
  }
  // the short forms price lists use
  var SHORT = { LIGHT: ['LGT', ' LT'], LIGHTS: ['LGT', 'LIGHT'], ROUND: ['RND', ' RD'], SQUARE: ['SQR', ' SQ'], WHITE: ['WHT', '-WT'], BLACK: ['BLK', '-BK'], BRONZE: ['BRZ', '-BZ'], RECTANGULAR: ['RECT'], RECTANGLE: ['RECT'], RECESSED: ['REC'], DOWNLIGHT: ['DNLGT', 'DOWNLGT', 'DWNLGT'], UNDERCABINET: ['UNDER CAB', 'UC '], TRANSFORMER: ['XFMR', 'TRANS'], ADJUSTABLE: ['ADJ'] };
  // every word typed must be in the number or description; numbers that start with it come first
  function search(books, q, max) {
    var w = String(q || '').toUpperCase().trim().split(/\s+/).filter(Boolean), a = [], b = [], n = 0; if (!w.length) return { n: 0, list: [] };
    books.forEach(function (B) { B.items.forEach(function (x) {
      var t = (x[0] + ' ' + x[1]).toUpperCase(); if (!w.every(function (y) { return t.indexOf(y) >= 0 || (SHORT[y] || []).some(function (z) { return t.indexOf(z) >= 0; }); })) return; n++;
      var o = item(x); o.maker = B.maker; (x[0].toUpperCase().indexOf(w[0]) === 0 ? a : b).push(o);
    }); });
    return { n: n, list: a.concat(b).slice(0, max || 30) };
  }
  var api = { read: read, index: index, same: same, covers: covers, parent: parent, find: find, family: family, search: search, compare: compare };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PRICEBOOK = api;
})(typeof window !== 'undefined' ? window : this);
