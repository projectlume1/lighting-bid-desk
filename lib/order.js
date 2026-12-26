// Plan an order: price estimates, order quantities and order-by dates. No page code in here, so tests can run it.
(function (root) {
  'use strict';
  var norm = function (s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, ''); };
  var r2 = function (n) { return Math.round(n * 100) / 100; };
  var has = function (n) { return typeof n === 'number' && isFinite(n) && n > 0; };

  var OPT = root.priceOptions || require('./options.js'), ALLOW = OPT.ALLOW;

  function median(a) {
    a = a.slice().sort(function (x, y) { return x - y; });
    var m = a.length >> 1;
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }

  // what a set of options adds to a base price: percentages of the base, then dollars
  function extras(keys, lo, hi, unit, own) {
    var A = keys.map(function (k) {
      var r = OPT.rate(k, unit, own); if (!r) return null;
      return r.pct ? { k: k, pct: r.pct, low: r2(lo * r.pct[0] / 100), high: r2(hi * r.pct[1] / 100) } : r.add ? { k: k, low: r.add[0], high: r.add[1] } : null;
    }).filter(Boolean);
    return { list: A, low: A.reduce(function (a, x) { return a + x.low; }, 0), high: A.reduce(function (a, x) { return a + x.high; }, 0) };
  }

  // q: {mfr, family, code, cat, unit, mods}; hist: priced lines {project, tag, mfr, family, code, cat, unit, mods, price}
  // Closest comparison first. Lines sold in another unit (each or foot) are never compared. An earlier price is raised by the
  // options this fixture has and that one did not; a price that carries options this one lacks is not used, except for the same part.
  function estimate(q, hist, allow) {
    var H = (hist || []).filter(function (h) { return has(h.price) && h.unit === q.unit; }), M = q.mods || [], mods = function (h) { return h.mods || []; };
    var from = function (level, F, spread) {
      var C = F.map(function (h) {
        var x = extras(M.filter(function (k) { return mods(h).indexOf(k) < 0; }), h.price, h.price, q.unit, allow);
        return { low: h.price + x.low, high: h.price + x.high, mid: h.price + (x.low + x.high) / 2 };
      }), m = median(C.map(function (c) { return c.mid; })), base = median(F.map(function (h) { return h.price; }));
      var added = M.filter(function (k) { return F.some(function (h) { return mods(h).indexOf(k) < 0; }); });
      return { level: level, low: r2(Math.min(Math.min.apply(null, C.map(function (c) { return c.low; })), m * (1 - spread))), likely: r2(m),
        high: r2(Math.max(Math.max.apply(null, C.map(function (c) { return c.high; })), m * (1 + spread))), n: F.length,
        from: F.slice(0, 3).map(function (h) { return h.project + ' ' + h.tag; }), base: [r2(base), r2(base)], adds: extras(added, base, base, q.unit, allow).list };
    };
    var mk = norm(q.mfr), code = norm(q.code), fam = norm(q.family), F;
    var firm = code.length > 3 && /\d/.test(code) && !/toconfirm/.test(code);
    if (mk && firm) {
      F = H.filter(function (h) { return norm(h.mfr) === mk && norm(h.code) === code; });
      if (F.length) return from('same', F, 0.05);
    }
    H = H.filter(function (h) { return mods(h).every(function (k) { return M.indexOf(k) >= 0; }); });
    if (mk && fam) {
      F = H.filter(function (h) { return norm(h.mfr) === mk && norm(h.family) === fam; });
      if (F.length) return from('family', F, 0.2);
    }
    // a kind of fixture says little about one product, so it takes at least three of them
    if (q.cat && q.cat !== 'other') {
      F = H.filter(function (h) { return h.cat === q.cat; });
      if (F.length >= 3) return from('category', F, 0.35);
    }
    var a = OPT.pair((q.cat || 'other') + '|' + q.unit, allow) || OPT.pair('other|' + q.unit, allow);
    if (!a) return null;
    var x = extras(M, a[0], a[1], q.unit, allow), lo = a[0] + x.low, hi = a[1] + x.high;
    return { level: 'allowance', low: r2(lo), likely: r2((lo + hi) / 2), high: r2(hi), n: 0, from: [], base: a, adds: x.list };
  }

  // the walker's eye narrows a range: basic is its lower half, high end its upper half, standard the middle
  function grade(e, g) {
    if (!e) return null;
    var w = e.high - e.low, r = g === 'basic' ? [0, 0.5] : g === 'high' ? [0.5, 1] : [0.25, 0.75], lo = e.low + w * r[0], hi = e.low + w * r[1];
    var o = {}; for (var k in e) o[k] = e[k];
    o.low = r2(lo); o.high = r2(hi); o.likely = r2((lo + hi) / 2);
    return o;
  }

  // Plain verdict on a job. f: {sell:{low,likely,high}, budget, slack (days between arrival and need, or null), none, any, quoted, est}
  // Each reason is [level, headline, detail]; the worst of money, time and missing lines decides. A rough price is said, never hidden.
  function judge(f) {
    var R = [], usd = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); }, s = f.sell, b = f.budget;
    if (!(b > 0)) R.push(['look', 'No budget to compare with', 'Ask the client what they have for fixtures']);
    else if (s.likely > b) R.push(['bad', 'Over budget by about ' + usd(s.likely - b), 'Budget is ' + usd(b)]);
    else if (s.high > b) R.push(['look', 'Fits the budget, but not at the high end', 'Could run ' + usd(s.high - b) + ' over']);
    else R.push(['good', 'Fits the budget', usd(b - s.high) + ' to spare even at the high end']);
    var d = function (n) { return n + ' day' + (n === 1 ? '' : 's'); };
    if (f.slack == null) R.push(['look', 'No date to check', 'Set when fixtures are needed on site']);
    else if (f.slack < 0) R.push(['bad', 'Fixtures arrive ' + d(-f.slack) + ' late', 'Even if started today']);
    else if (f.slack < 14) R.push(['look', 'Timing is tight', d(f.slack) + ' between arrival and the on-site date']);
    else R.push(['good', 'Time is fine', d(f.slack) + ' to spare']);
    if (f.none) R.push(['look', f.none + ' line' + (f.none === 1 ? ' is' : 's are') + ' not in this price', 'No product, quantity or price yet']);
    var q = f.quoted + f.est > 0 ? Math.round(f.quoted / (f.quoted + f.est) * 100) : 0;
    if (q < 100) R.push(['note', q ? q + '% of the cost is quoted' : 'Rough numbers, nothing is quoted', 'Get manufacturer quotes before committing']);
    var has1 = function (l) { return R.some(function (r) { return r[0] === l; }); }, level = has1('bad') ? 'bad' : has1('look') ? 'look' : 'good';
    var open = !(b > 0) || f.slack == null;
    return { level: level, reasons: R, title: level === 'bad' ? 'Not as it stands' : level === 'good' ? 'Looks good' + (q < 50 ? ', on rough numbers' : '') : open ? 'Need a bit more' : 'Look closer' };
  }

  // "4-6 wks" -> 42 days: always the long end. null when no time is given.
  function leadDays(t) {
    t = String(t == null ? '' : t).toLowerCase().trim();
    if (!t) return null;
    var n = (t.match(/\d+(?:\.\d+)?/g) || []).map(Number);
    if (!n.length) return /stock|quick ?ship/.test(t) ? 7 : null;
    if (/\d{4}-\d\d?-\d\d?|\d\/\d/.test(t)) return null; // a date, not a length of time
    var x = Math.max.apply(null, n);
    return Math.ceil(x * (/month|\bmos?\b/.test(t) ? 30.5 : /day|\bd\b/.test(t) ? (/business|working/.test(t) ? 1.4 : 1) : 7));
  }

  // dates are YYYY-MM-DD, counted in UTC so clock changes never move a day
  var toN = function (d) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d || ''); return m ? Date.UTC(+m[1], m[2] - 1, +m[3]) / 864e5 : NaN; };
  var toD = function (n) { return new Date(n * 864e5).toISOString().slice(0, 10); };
  function add(d, days) { var n = toN(d); return isFinite(n) ? toD(n + days) : ''; }
  function diff(a, b) { return toN(a) - toN(b); }
  // a deadline on a weekend moves back to Friday
  function workday(d) { var n = toN(d); if (!isFinite(n)) return ''; var w = new Date(n * 864e5).getUTCDay(); return toD(n - (w === 6 ? 1 : w === 0 ? 2 : 0)); }

  function orderQty(qty, spare, own) {
    if (own !== '' && own != null && isFinite(+own) && +own >= 0) return +own;
    return has(+qty) ? Math.ceil(r2(+qty * (1 + (+spare || 0) / 100))) : 0;
  }

  // p: {need, buffer, approval, lead, submitted, approved, ordered, eta, received}, lead in days
  function schedule(p, today) {
    if (p.received) return { state: 'received', text: 'Received', hot: false };
    if (!isFinite(toN(p.need))) return { state: 'nodate', text: 'Set the on-site date', hot: false };
    var due = add(p.need, -(p.buffer || 0)), release = workday(add(due, -p.lead)), submit = workday(add(release, -(p.approval || 0)));
    var o = { due: due, release: release, submit: submit }, wait = 0;
    if (p.ordered) o.arrive = p.eta || add(p.ordered, p.lead);
    else {
      if (!p.approved) wait = p.submitted ? Math.max(0, (p.approval || 0) - Math.max(0, diff(today, p.submitted))) : (p.approval || 0);
      o.arrive = add(today, wait + p.lead);
    }
    var late = diff(o.arrive, p.need), d = function (n) { return n + ' day' + (n === 1 ? '' : 's'); };
    var set = function (s, t, h) { o.state = s; o.text = t; o.hot = h; return o; };
    if (p.ordered) {
      if (diff(today, o.arrive) > 0) return set('overdue', 'Ordered, delivery ' + d(diff(today, o.arrive)) + ' overdue', true);
      return late > 0 ? set('late', 'Ordered, arrives ' + d(late) + ' late', true) : set('ordered', 'Ordered, on time', false);
    }
    if (late > 0) return set('late', 'Late by ' + d(late) + ' if started today', true);
    if (p.approved || !p.approval) return diff(release, today) <= 7 ? set('order', 'Order now', true) : set('ok', 'On track', false);
    if (p.submitted) return diff(release, today) <= 7 ? set('approve', 'Approval needed now', true) : set('ok', 'Waiting on approval', false);
    return diff(submit, today) <= 7 ? set('submit', 'Send submittals now', true) : set('ok', 'On track', false);
  }

  // rows: {on, qty, price, est}; quoted cost and estimated range stay apart all the way to the total
  function budget(rows, o) {
    var b = { quoted: 0, low: 0, likely: 0, high: 0, nq: 0, ne: 0, none: 0 };
    rows.forEach(function (r) {
      if (!r.on) return;
      if (!r.qty) { b.none++; return; }
      if (has(r.price)) { b.quoted += r.price * r.qty; b.nq++; }
      else if (r.est) { b.low += r.est.low * r.qty; b.likely += r.est.likely * r.qty; b.high += r.est.high * r.qty; b.ne++; }
      else b.none++;
    });
    var cont = (+o.cont || 0) / 100, tax = (+o.tax || 0) / 100, fr = +o.freight || 0;
    var tot = function (e) { return r2((b.quoted + e * (1 + cont)) * (1 + tax) + fr); };
    b.quoted = r2(b.quoted); b.freight = fr; b.conting = r2(b.likely * cont);
    b.taxAmt = r2((b.quoted + b.likely * (1 + cont)) * tax);
    b.total = { low: tot(b.low), likely: tot(b.likely), high: tot(b.high) };
    return b;
  }

  var api = { ALLOW: ALLOW, estimate: estimate, grade: grade, judge: judge, leadDays: leadDays, add: add, diff: diff, workday: workday, orderQty: orderQty, schedule: schedule, budget: budget };
  root.orderPlan = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : this);
