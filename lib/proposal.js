// Pricing proposals (Excel): one line per part, several lines per fixture type. Rolled up here to a cost, quantity
// and lead time per type. The type total always equals the proposal's own lines; nothing is guessed or rounded away.
(function (root) {
  var norm = function (s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, ''); };
  var num = function (v) { var n = parseFloat(String(v == null ? '' : v).replace(/[$,\s]/g, '')); return isFinite(n) ? n : NaN; };
  var r2 = function (n) { return Math.round((n + 1e-9) * 100) / 100; };

  // header row: a type column, a quantity column and a unit cost or price column
  function cols(grid) {
    for (var i = 0; i < Math.min(grid.length, 60); i++) {
      var h = grid[i].map(function (c) { return String(c == null ? '' : c).trim().toLowerCase(); });
      var at = function (re) { return h.findIndex(function (c) { return re.test(c); }); };
      var c = { type: at(/^(fixture )?(type|mark|tag)$/), qty: at(/^(qty|quantity|count)\b/), unit: at(/^(unit|each)( (net|your))? ?(cost|price|\$)?$|^(cost|price)( each|\/ea)?$/), desc: at(/desc|product|catalog|part|model/), lead: at(/lead/), total: at(/total|ext/) };
      if (c.type >= 0 && c.qty >= 0 && c.unit >= 0) { c.row = i; return c; }
    }
    return null;
  }

  function read(grid) {
    var c = cols(grid); if (!c) return null;
    var out = [], bad = [], sum = 0, printed = NaN;
    for (var i = c.row + 1; i < grid.length; i++) {
      var g = grid[i] || [], label = String(g[c.type] == null ? '' : g[c.type]).trim(), q = num(g[c.qty]), u = num(g[c.unit]);
      if (/fixture sub ?total/i.test(g.join(' '))) { printed = g.map(num).filter(isFinite)[0]; break; }
      if (/^(sub ?total|total|estimated freight|freight|sales tax|state sales? tax)/i.test(label)) break;
      if (!isFinite(q) && !isFinite(u)) continue;
      var desc = c.desc < 0 ? '' : String(g[c.desc] == null ? '' : g[c.desc]).replace(/\s+/g, ' ').trim();
      if (!label && !desc) continue;
      if (!isFinite(q) || !isFinite(u)) { bad.push((label || desc) + ': no ' + (isFinite(q) ? 'unit cost' : 'quantity')); continue; }
      var t = r2(q * u), p = c.total < 0 ? NaN : num(g[c.total]);
      if (isFinite(p) && Math.abs(p - t) > 0.011) bad.push((label || desc) + ': line total ' + p + ' is not quantity x unit cost, ' + t);
      out.push({ label: label, desc: desc, qty: q, unit: u, total: t, lead: c.lead < 0 ? '' : String(g[c.lead] == null ? '' : g[c.lead]).trim().toLowerCase() }); sum += t;
    }
    if (isFinite(printed) && Math.abs(printed - sum) > 0.02) bad.push('Lines add up to ' + r2(sum) + '; the printed subtotal is ' + printed);
    return { lines: out, bad: bad, total: r2(sum) };
  }

  // "L2K-5x13x11" is type L2-K, 29 ft of it. Longest match wins, so L14-4 stays its own type.
  function base(label, tags) {
    var p = label.split('-');
    for (var i = p.length; i > 0; i--) {
      var b = norm(p.slice(0, i).join('-')), em = /em$/.test(b);
      if (tags[b]) return { tag: tags[b], rest: p.slice(i).join('-').trim() };
      if (em && tags[b.slice(0, -2)]) return { tag: tags[b.slice(0, -2)], rest: p.slice(i).join('-').trim() };
    }
    return null;
  }
  // feet in a label: 8, 5x13x11, or 23x12 REC (all four sides); null when the label names a part (DRIVER, TRIM)
  function feet(rest) {
    var m = /^(\d+(?:\.\d+)?(?:\s*x\s*\d+(?:\.\d+)?)*)\s*(rec\w*)?$/i.exec(rest); if (!m) return null;
    var n = m[1].split(/x/i).map(Number), s = n.reduce(function (a, b) { return a + b; }, 0);
    return m[2] && n.length === 2 ? s * 2 : s;
  }
  function maker(desc) { var w = desc.split(' '), o = []; for (var i = 0; i < w.length && !/\d/.test(w[i].replace(/^i2$/i, 'i')) && !/-/.test(w[i]); i++) o.push(w[i]); return o.join(' '); }
  function sameMaker(a, b) {
    if (!a || !b) return true;
    var one = function (s) { return norm(s).replace(/(.)\1+/g, '$1'); }, A = one(a.split(' ')[0]), B = one(b);
    return B.indexOf(A) >= 0 || b.split(/[^A-Za-z0-9]+/).map(function (w) { return w[0] || ''; }).join('').toLowerCase().indexOf(norm(a.split(' ')[0])) >= 0;
  }
  function kelvin(desc) { var o = [], m, re = /(?:^|[-\s\/])(27|30|40|35(?=0?0?K))(?:00)?(?:KS?|D)?(?=$|[-\s\/])/gi; while ((m = re.exec(desc))) { o.push(+m[1] * 100); re.lastIndex--; } return o; }

  // types: [{tag, qty, perFt, mfr, cct, omit}] from the schedule
  function group(P, types) {
    var tags = {}, by = {}, order = [], last = null;
    types.forEach(function (t) { tags[norm(t.tag)] = t.tag; var s = norm(String(t.tag).replace(/\s*\(.*$/, '')); if (!tags[s]) tags[s] = t.tag; });
    P.lines.forEach(function (l) {
      var b = l.label ? base(l.label, tags) : null, tag = l.label ? (b ? b.tag : l.label) : last;
      if (!tag) return; last = tag;
      if (!by[tag]) { by[tag] = { tag: tag, known: !!b, lines: [], total: 0, raw: 0, len: 0, whole: true, main: null, lead: '' }; order.push(by[tag]); }
      var g = by[tag], rest = b ? b.rest : '', ft = rest ? feet(rest) : null;
      g.lines.push(l); g.total = r2(g.total + l.total); g.lead = g.lead || l.lead;
      if (l.label && (!rest || ft)) { g.main = g.main || l; g.raw += l.qty; if (ft) { g.len += l.qty * ft; if (l.qty % ft) g.whole = false; } else g.len = NaN; }
    });
    return order.map(function (g) {
      var t = types.find(function (x) { return x.tag === g.tag; }) || {}, s = +t.qty || 0, q, note = [];
      var raw = g.raw || Math.max.apply(null, g.lines.map(function (l) { return l.qty; })), len = g.len > 0 ? g.len : NaN;
      if (s) {
        var c = [raw, len].filter(function (x) { return x >= s * .5 && x <= s * 2.5; }).sort(function (a, b) { return Math.abs(Math.log(a / s)) - Math.abs(Math.log(b / s)); });
        q = c.length ? c[0] : s;
        if (!c.length) note.push('priced as a lot, spread over the schedule quantity of ' + s);
        else if (q !== s) note.push('quantity ' + q + ', schedule shows ' + s);
      } else q = t.perFt && isFinite(len) && !g.whole ? len : raw;
      if (t.omit && g.total) note.push('marked not used on the schedule');
      var first = g.main || g.lines[0], mk = maker(first.desc), K = [];
      g.lines.forEach(function (l) { K = K.concat(kelvin(l.desc)); });
      var other = g.known && g.total > 0 && !sameMaker(mk, t.mfr || '');
      if (other) note.push('priced as ' + first.desc + ', schedule names ' + t.mfr);
      if (g.total && t.cct && K.length && K.indexOf(+t.cct) < 0) note.push('part number reads ' + K[0] + 'K, schedule wants ' + t.cct + 'K');
      return { tag: g.tag, known: g.known, total: g.total, qty: q, unit: g.total && q ? Math.round(g.total / q * 1e6) / 1e6 : NaN, lead: g.lead, desc: first.desc, maker: mk, code: mk ? first.desc.slice(mk.length).trim() : first.desc, other: other, lines: g.lines.length, note: note };
    });
  }

  var api = { read: read, group: group, isProposal: function (g) { return !!cols(g); } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PROP = api;
})(this);
