/**
 * Lume catalog-number decoder (reference implementation for the Lighting Bid Desk).
 *
 * decodeCatalog(fixture, catalog) reads an architect's catalog string against one family's
 * "options" (ordering segments, in position order) and returns every option it found:
 *   { ok, parts: [{ key, label, code, meaning, adder }], missing: [labels], leftover: "..." }
 *
 * Works for dashed strings (R6R2-75D-840-UNV-STD-BZ), spaced strings and run-together strings
 * (P3A13R159030DTR E3CA301MW): separators are ignored for matching but used as tie-breakers.
 * Optional segments may be skipped; skipping a required segment costs points; codes like
 * "(blank)" mean "nothing written" and are reported when that segment is skipped.
 */
(function (root) {
  function norm(s) { return String(s || '').toUpperCase().replace(/[‐-―]/g, '-'); }

  function decodeCatalog(fixture, catalog) {
    var segs = (fixture.options || []).slice().sort(function (a, b) { return (a.position || 0) - (b.position || 0); });
    var raw = norm(catalog).trim();
    // Positions in the compact string where the writer put a separator (word/dash boundary).
    var compact = '', bounds = { 0: true };
    for (var i = 0; i < raw.length; i++) {
      var c = raw[i];
      if (c === '-' || c === ' ' || c === '_' || c === ',') { bounds[compact.length] = true; continue; }
      compact += c;
    }
    bounds[compact.length] = true;
    var memo = {};
    function best(pos, si) {
      var k = pos + ':' + si;
      if (memo[k]) return memo[k];
      if (si === segs.length) {
        var left = compact.length - pos;
        return (memo[k] = { score: -2 * left, parts: [], missing: [], leftover: compact.slice(pos) });
      }
      var seg = segs[si];
      var blank = blankMeaning(seg);
      // Option A: skip this segment.
      var skip = best(pos, si + 1);
      var cand = {
        score: skip.score - (seg.required && !blank ? 6 : 0),
        parts: blank ? [{ key: seg.key, label: seg.label, code: '', meaning: blank, adder: false }].concat(skip.parts) : skip.parts,
        missing: seg.required && !blank ? [seg.label].concat(skip.missing) : skip.missing,
        leftover: skip.leftover
      };
      // Option B: match one of its codes here (longest codes first).
      var codes = Object.keys(seg.codes || {}).filter(function (c) { return c && !/^\(|^\[/.test(c); })
        .sort(function (a, b) { return b.length - a.length; });
      for (var j = 0; j < codes.length; j++) {
        var code = norm(codes[j]).replace(/[-\s]/g, '');
        if (!code || compact.substr(pos, code.length) !== code) continue;
        var end = pos + code.length;
        var rest = best(end, si + 1);
        var s = rest.score + 3 * code.length + (bounds[end] ? 2 : 0) + (bounds[pos] ? 1 : 0);
        if (s > cand.score) {
          cand = { score: s, parts: [{ key: seg.key, label: seg.label, code: codes[j], meaning: seg.codes[codes[j]], adder: !!seg.adder }].concat(rest.parts),
            missing: rest.missing, leftover: rest.leftover };
        }
      }
      return (memo[k] = cand);
    }
    var r = best(0, 0);
    // A family can be ordered as separate items (e.g. housing + trim). Only report a missing
    // segment of an item when some part of that item was written.
    var itemOf = {}, seen = {};
    segs.forEach(function (s) { itemOf[s.label] = s.item || 'main'; });
    r.parts.forEach(function (p) { if (p.code) seen[itemOf[p.label]] = true; });
    var missing = r.missing.filter(function (l) { return seen[itemOf[l]]; });
    var notOrdered = Object.keys(segs.reduce(function (a, s) { if (!seen[s.item || 'main']) a[s.item || 'main'] = 1; return a; }, {}));
    return { ok: !r.leftover && !missing.length, parts: r.parts, missing: missing, leftover: r.leftover, items_not_in_string: notOrdered };
  }

  function blankMeaning(seg) {
    var c = seg.codes || {};
    for (var k in c) if (/^\((blank)\)$|^\[blank\]$/i.test(k)) return c[k];
    return '';
  }

  root.decodeCatalog = decodeCatalog;
  if (typeof module !== 'undefined') module.exports = { decodeCatalog: decodeCatalog };
})(typeof window !== 'undefined' ? window : this);
