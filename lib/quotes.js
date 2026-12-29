// Prices read from manufacturers' email replies (Register tab Quotes), matched to one project's fixture types.
// Nothing here changes a bid: it lines each price up with its type and says what to check before using it.
(function (root) {
  var norm = function (s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, ''); };
  var str = function (s) { return String(s == null ? '' : s).trim(); };
  var num = function (v) { var t = str(v).replace(/[$,\s]/g, ''); return /^\d*\.?\d+$/.test(t) && +t > 0 ? +t : NaN; };
  function iso(v) { // '2027-01-31' or a date as the sheet shows it; '' when it is not a date
    var s = str(v), m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return m[0];
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s); return m ? m[3] + '-' + m[1].padStart(2, '0') + '-' + m[2].padStart(2, '0') : '';
  }
  var FT = /\s*[,;(]?\s*\b(per|\/)\s*(linear )?(ft|foot)\b\.?\)?/i;

  // A second upload of a project is named 'Name (2)'; replies name it 'Name'.
  // rows: Quotes tab. types: [{tag, unit: 'ea'|'ft'|'sq ft', mfr, code}]. today: YYYY-MM-DD. same(a, b): is it one maker
  // -> {rows: [{tag, price, perFt, lead, code, maker, from, link, got, valid, block, check: []}], loose: rows of this project with no matching type}
  function match(rows, project, types, today, same) {
    var by = {}, P = norm(str(project).replace(/ \(\d+\)$/, '')), out = [], loose = [];
    types.forEach(function (t) { by[norm(t.tag)] = t; });
    (rows || []).filter(function (r) { return P && norm(r.project) === P; }).forEach(function (r) {
      var t = by[norm(r.fixture_type)], lead = str(r.lead_time), q = { type: str(r.fixture_type), mail: str(r.email_id), price: num(r.unit_price), perFt: FT.test(lead), lead: lead.replace(FT, '').trim(),
        code: str(r.catalog_no), maker: str(r.manufacturer), from: str(r.from), link: /^https:\/\//i.test(str(r.attachment_link)) ? str(r.attachment_link) : '', got: iso(r.received_at), valid: iso(r.valid_until), note: str(r.notes), block: '', check: [] };
      if (!t || !norm(r.fixture_type)) { loose.push(q); return; }
      q.tag = t.tag; out.push(q);
      if (!isFinite(q.price)) q.block = 'No price could be read. Open the reply';
      else if (t.unit !== 'ea' && t.unit !== 'ft') q.block = 'This type is priced by the ' + t.unit + '. Enter it by hand';
      else if (q.perFt !== (t.unit === 'ft')) q.block = q.perFt ? 'Priced per foot, and this type is counted each' : 'Not marked as per foot, and this type is counted in feet';
      if (q.valid && q.valid < today) q.check.push('the price expired ' + q.valid);
      if (/^review$/i.test(str(r.status))) q.check.push('marked for review in the Register');
      if (q.maker && t.mfr && !same(q.maker, t.mfr)) q.check.push('the reply is from ' + q.maker + ', and the bid has ' + t.mfr);
      if (q.code && t.code && norm(q.code) !== norm(t.code)) q.check.push('the part number is not the one on the bid');
    });
    // one reply, several items for one type: housing and trim, or options. One of them alone may not be the whole fixture
    out.forEach(function (q) {
      var n = q.mail && q.mail !== 'from schedule' ? out.filter(function (x) { return x.mail === q.mail && x.tag === q.tag; }).length : 1;
      if (n > 1) q.check.push('the reply lists ' + n + ' items for this type, so one price may not be the whole fixture');
    });
    var at = {}; types.forEach(function (t, i) { at[t.tag] = i; });
    out.sort(function (a, b) { return at[a.tag] - at[b.tag] || (a.got < b.got ? 1 : a.got > b.got ? -1 : 0); });
    return { rows: out, loose: loose };
  }

  var api = { match: match };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.QUOTES = api;
})(this);
